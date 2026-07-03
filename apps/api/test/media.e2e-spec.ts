import { CourseStatus, EnrollmentStatus, UserRole, UserStatus } from '@gep/types';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { configureApp } from '@/bootstrap/configure-app';
import { PrismaService } from '@/infra/prisma/prisma.service';

/**
 * Media E2E: presigned upload/playback + entitlement. Presigning is a local
 * signing operation, so this runs without a live S3 (dev creds in .env). The
 * DB is real (embedded PG); entitlement ties to ownership + enrollment.
 */
describe('Media (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'Secret123!';
  const instructorEmail = `minst_${stamp}@example.com`;
  const studentEmail = `mstud_${stamp}@example.com`;

  let instructorId: string;
  let studentId: string;
  let courseId: string;
  let moduleId: string;
  let protectedLessonId: string;
  let previewLessonId: string;
  let instructorToken: string;
  let studentToken: string;

  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function login(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    return res.body.data.tokens.accessToken as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { globalPrefix: 'api', apiVersion: 'v1', isProduction: false });
    prisma = app.get(PrismaService);
    await app.init();

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const instructor = await prisma.user.create({
      data: {
        email: instructorEmail,
        passwordHash,
        firstName: 'M',
        lastName: 'Inst',
        emailVerified: true,
        status: UserStatus.ACTIVE,
        roles: [UserRole.INSTRUCTOR],
      },
    });
    instructorId = instructor.id;
    const student = await prisma.user.create({
      data: {
        email: studentEmail,
        passwordHash,
        firstName: 'M',
        lastName: 'Stud',
        emailVerified: true,
        status: UserStatus.ACTIVE,
        roles: [UserRole.STUDENT],
      },
    });
    studentId = student.id;

    const course = await prisma.course.create({
      data: {
        title: `Media Course ${stamp}`,
        slug: `media-course-${stamp}`,
        status: CourseStatus.PUBLISHED,
        publishedAt: new Date(),
        instructorId,
        modules: {
          create: {
            title: 'M1',
            position: 0,
            lessons: {
              create: [
                { title: 'Protected', position: 0, contentKey: 'seed/protected.mp4' },
                { title: 'Preview', position: 1, isPreview: true, contentKey: 'seed/preview.mp4' },
              ],
            },
          },
        },
      },
      include: { modules: { include: { lessons: true } } },
    });
    courseId = course.id;
    moduleId = course.modules[0].id;
    protectedLessonId = course.modules[0].lessons.find((l) => !l.isPreview)!.id;
    previewLessonId = course.modules[0].lessons.find((l) => l.isPreview)!.id;

    instructorToken = await login(instructorEmail);
    studentToken = await login(studentEmail);
  });

  afterAll(async () => {
    await prisma.course.deleteMany({ where: { instructorId } });
    await prisma.user.deleteMany({ where: { id: { in: [instructorId, studentId] } } });
    await app?.close();
  });

  it('issues a presigned upload URL to the course owner', async () => {
    const res = await request(app.getHttpServer())
      .post(
        `/api/v1/courses/${courseId}/modules/${moduleId}/lessons/${protectedLessonId}/upload-url`,
      )
      .set(bearer(instructorToken))
      .send({ filename: 'lecture.mp4', contentType: 'video/mp4' })
      .expect(201);
    expect(res.body.data.uploadUrl).toContain('X-Amz-Signature');
    expect(res.body.data.key).toContain(`courses/${courseId}/lessons/${protectedLessonId}/`);
  });

  it('denies upload URL to a non-owner (403)', async () => {
    await request(app.getHttpServer())
      .post(
        `/api/v1/courses/${courseId}/modules/${moduleId}/lessons/${protectedLessonId}/upload-url`,
      )
      .set(bearer(studentToken))
      .send({ filename: 'x.mp4', contentType: 'video/mp4' })
      .expect(403);
  });

  it('owner can play back a protected lesson', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/lessons/${protectedLessonId}/playback-url`)
      .set(bearer(instructorToken))
      .expect(200);
    expect(res.body.data.url).toContain('X-Amz-Signature');
  });

  it('unenrolled student is denied a protected lesson (403)', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/lessons/${protectedLessonId}/playback-url`)
      .set(bearer(studentToken))
      .expect(403);
  });

  it('anyone entitled can play a preview lesson', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/lessons/${previewLessonId}/playback-url`)
      .set(bearer(studentToken))
      .expect(200);
  });

  it('enrolled student can play a protected lesson', async () => {
    await prisma.enrollment.create({
      data: { userId: studentId, courseId, status: EnrollmentStatus.ACTIVE },
    });
    await request(app.getHttpServer())
      .get(`/api/v1/lessons/${protectedLessonId}/playback-url`)
      .set(bearer(studentToken))
      .expect(200);
  });
});

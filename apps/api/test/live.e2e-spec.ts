import { CourseStatus, EnrollmentStatus, UserRole, UserStatus } from '@gep/types';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { configureApp } from '@/bootstrap/configure-app';
import { PrismaService } from '@/infra/prisma/prisma.service';

/**
 * Live sessions E2E: scheduling, entitlement, lifecycle, and LiveKit join-token
 * minting (local signing, no live LiveKit server needed). Real DB + Redis.
 */
describe('Live sessions (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'Secret123!';
  const instructorEmail = `linst_${stamp}@example.com`;
  const studentEmail = `lstud_${stamp}@example.com`;

  let instructorId: string;
  let studentId: string;
  let courseId: string;
  let sessionId: string;
  let instructorToken: string;
  let studentToken: string;

  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const login = async (email: string): Promise<string> => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    return res.body.data.tokens.accessToken as string;
  };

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
        firstName: 'L',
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
        firstName: 'L',
        lastName: 'Stud',
        emailVerified: true,
        status: UserStatus.ACTIVE,
        roles: [UserRole.STUDENT],
      },
    });
    studentId = student.id;

    const course = await prisma.course.create({
      data: {
        title: `Live Course ${stamp}`,
        slug: `live-course-${stamp}`,
        status: CourseStatus.PUBLISHED,
        publishedAt: new Date(),
        instructorId,
      },
    });
    courseId = course.id;

    instructorToken = await login(instructorEmail);
    studentToken = await login(studentEmail);
  });

  afterAll(async () => {
    await prisma.course.deleteMany({ where: { instructorId } });
    await prisma.user.deleteMany({ where: { id: { in: [instructorId, studentId] } } });
    await app?.close();
  });

  it('host schedules a session', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/live/courses/${courseId}/sessions`)
      .set(bearer(instructorToken))
      .send({ title: 'Kickoff Q&A', scheduledAt: '2026-08-01T18:00:00.000Z' })
      .expect(201);
    expect(res.body.data).toMatchObject({ status: 'SCHEDULED', title: 'Kickoff Q&A' });
    sessionId = res.body.data.id as string;
  });

  it('denies session listing to a non-enrolled student (403)', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/live/courses/${courseId}/sessions`)
      .set(bearer(studentToken))
      .expect(403);
  });

  it('host can join a scheduled session and receives a LiveKit token', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/live/sessions/${sessionId}/join`)
      .set(bearer(instructorToken))
      .expect(201);
    expect(res.body.data.role).toBe('host');
    expect(res.body.data.token.split('.')).toHaveLength(3);
    expect(res.body.data.url).toContain('7880');
  });

  it('non-host cannot start a session (403 — lacks permission)', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/live/sessions/${sessionId}/start`)
      .set(bearer(studentToken))
      .expect(403);
  });

  it('host starts the session', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/live/sessions/${sessionId}/start`)
      .set(bearer(instructorToken))
      .expect(201);
    expect(res.body.data.status).toBe('LIVE');
    expect(res.body.data.startedAt).not.toBeNull();
  });

  it('unenrolled student cannot join (403)', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/live/sessions/${sessionId}/join`)
      .set(bearer(studentToken))
      .expect(403);
  });

  it('enrolled student can join the live session', async () => {
    await prisma.enrollment.create({
      data: { userId: studentId, courseId, status: EnrollmentStatus.ACTIVE },
    });
    const res = await request(app.getHttpServer())
      .post(`/api/v1/live/sessions/${sessionId}/join`)
      .set(bearer(studentToken))
      .expect(201);
    expect(res.body.data.role).toBe('participant');
    expect(res.body.data.token.split('.')).toHaveLength(3);
  });

  it('host ends the session', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/live/sessions/${sessionId}/end`)
      .set(bearer(instructorToken))
      .expect(201);
    expect(res.body.data.status).toBe('ENDED');
  });
});

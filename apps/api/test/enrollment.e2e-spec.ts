import { CourseStatus, UserRole, UserStatus } from '@gep/types';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { configureApp } from '@/bootstrap/configure-app';
import { PrismaService } from '@/infra/prisma/prisma.service';

/**
 * Enrollment + progress E2E: a student enrolls in a published single-lesson
 * course, records lesson completion, and the course progress reaches 100% with
 * a COMPLETED status. Runs against real Postgres + Redis.
 */
describe('Enrollment (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let studentId: string;
  let instructorId: string;
  let courseId: string;
  let lessonId: string;

  const stamp = Date.now();
  const studentEmail = `student_${stamp}@example.com`;
  const password = 'Secret123!';

  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { globalPrefix: 'api', apiVersion: 'v1', isProduction: false });
    prisma = app.get(PrismaService);
    await app.init();

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const student = await prisma.user.create({
      data: {
        email: studentEmail,
        passwordHash,
        firstName: 'Stu',
        lastName: 'Dent',
        emailVerified: true,
        status: UserStatus.ACTIVE,
        roles: [UserRole.STUDENT],
      },
    });
    studentId = student.id;

    const instructor = await prisma.user.create({
      data: {
        email: `inst_${stamp}@example.com`,
        firstName: 'In',
        lastName: 'Str',
        status: UserStatus.ACTIVE,
        roles: [UserRole.INSTRUCTOR],
      },
    });
    instructorId = instructor.id;

    const course = await prisma.course.create({
      data: {
        title: `Enrollable ${stamp}`,
        slug: `enrollable-${stamp}`,
        status: CourseStatus.PUBLISHED,
        publishedAt: new Date(),
        instructorId,
        modules: {
          create: {
            title: 'Only Module',
            position: 0,
            lessons: { create: { title: 'Only Lesson', position: 0, durationSeconds: 100 } },
          },
        },
      },
      include: { modules: { include: { lessons: true } } },
    });
    courseId = course.id;
    lessonId = course.modules[0].lessons[0].id;

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: studentEmail, password })
      .expect(200);
    token = res.body.data.tokens.accessToken as string;
  });

  afterAll(async () => {
    await prisma.course.deleteMany({ where: { instructorId } });
    await prisma.user.deleteMany({ where: { id: { in: [studentId, instructorId] } } });
    await app?.close();
  });

  it('enrolls the student (idempotently)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/enrollments')
      .set(auth())
      .send({ courseId })
      .expect(201);
    expect(res.body.data).toMatchObject({ status: 'ACTIVE', progressPct: 0 });
    expect(res.body.data.course.id).toBe(courseId);

    // Enrolling again must not create a duplicate.
    await request(app.getHttpServer())
      .post('/api/v1/enrollments')
      .set(auth())
      .send({ courseId })
      .expect(201);
    const count = await prisma.enrollment.count({ where: { userId: studentId, courseId } });
    expect(count).toBe(1);
  });

  it('lists my enrollments', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/enrollments')
      .set(auth())
      .expect(200);
    expect(res.body.meta.pagination.totalItems).toBeGreaterThanOrEqual(1);
  });

  it('records lesson completion → 100% and COMPLETED', async () => {
    const res = await request(app.getHttpServer())
      .put(`/api/v1/enrollments/${courseId}/lessons/${lessonId}/progress`)
      .set(auth())
      .send({ completed: true, secondsWatched: 100 })
      .expect(200);
    expect(res.body.data.enrollment).toMatchObject({ progressPct: 100, status: 'COMPLETED' });
    expect(res.body.data.enrollment.completedAt).not.toBeNull();
  });

  it('reflects progress on read', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/enrollments/${courseId}/progress`)
      .set(auth())
      .expect(200);
    expect(res.body.data.lessons).toHaveLength(1);
    expect(res.body.data.lessons[0]).toMatchObject({ lessonId, completed: true });
  });

  it('rejects progress when not enrolled (404)', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/enrollments/${courseId}`)
      .set(auth())
      .expect(204);
    await request(app.getHttpServer())
      .get(`/api/v1/enrollments/${courseId}/progress`)
      .set(auth())
      .expect(404);
  });
});

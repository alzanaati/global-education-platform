import { UserRole, UserStatus } from '@gep/types';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { configureApp } from '@/bootstrap/configure-app';
import { PrismaService } from '@/infra/prisma/prisma.service';

/**
 * Catalog E2E: an instructor authors a course (module + lesson), publishes it
 * through the workflow, and it then appears in the public catalog and is
 * fetchable by slug. Runs against real Postgres + Redis.
 */
describe('Catalog (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let instructorId: string;
  let courseId: string;
  let slug: string;

  const stamp = Date.now();
  const email = `instructor_${stamp}@example.com`;
  const password = 'Secret123!';
  const title = `E2E PostgreSQL Deep Dive ${stamp}`;

  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { globalPrefix: 'api', apiVersion: 'v1', isProduction: false });
    prisma = app.get(PrismaService);
    await app.init();

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const instructor = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: 'Inst',
        lastName: 'Ructor',
        emailVerified: true,
        status: UserStatus.ACTIVE,
        roles: [UserRole.INSTRUCTOR],
      },
    });
    instructorId = instructor.id;

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    token = res.body.data.tokens.accessToken as string;
  });

  afterAll(async () => {
    await prisma.course.deleteMany({ where: { instructorId } });
    await prisma.user.deleteMany({ where: { id: instructorId } });
    await app?.close();
  });

  it('creates a DRAFT course', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/courses')
      .set(auth())
      .send({ title, subtitle: 'From indexes to replication' })
      .expect(201);
    expect(res.body.data.status).toBe('DRAFT');
    courseId = res.body.data.id as string;
    slug = res.body.data.slug as string;
  });

  it('refuses to publish a course with no lessons (400)', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/courses/${courseId}/status`)
      .set(auth())
      .send({ status: 'PUBLISHED' })
      .expect(400);
  });

  it('adds a module and a lesson, then publishes', async () => {
    const moduleRes = await request(app.getHttpServer())
      .post(`/api/v1/courses/${courseId}/modules`)
      .set(auth())
      .send({ title: 'Fundamentals' })
      .expect(201);
    const moduleId = moduleRes.body.data.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/courses/${courseId}/modules/${moduleId}/lessons`)
      .set(auth())
      .send({ title: 'What is MVCC?', durationSeconds: 420, isPreview: true })
      .expect(201);

    const pubRes = await request(app.getHttpServer())
      .patch(`/api/v1/courses/${courseId}/status`)
      .set(auth())
      .send({ status: 'PUBLISHED' })
      .expect(200);
    expect(pubRes.body.data.status).toBe('PUBLISHED');
    expect(pubRes.body.data.publishedAt).not.toBeNull();
  });

  it('appears in the public catalog (no auth)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/courses?search=${encodeURIComponent(String(stamp))}`)
      .expect(200);
    const found = (res.body.data as { id: string }[]).some((c) => c.id === courseId);
    expect(found).toBe(true);
    expect(res.body.meta.pagination.totalItems).toBeGreaterThanOrEqual(1);
  });

  it('is fetchable by slug with its curriculum (no auth)', async () => {
    const res = await request(app.getHttpServer()).get(`/api/v1/courses/slug/${slug}`).expect(200);
    expect(res.body.data).toMatchObject({ id: courseId, lessonCount: 1 });
    expect(res.body.data.modules).toHaveLength(1);
    expect(res.body.data.totalDurationSeconds).toBe(420);
  });

  it('rejects course creation without a token (401)', async () => {
    await request(app.getHttpServer()).post('/api/v1/courses').send({ title: 'Nope' }).expect(401);
  });
});

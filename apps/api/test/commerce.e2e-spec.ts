import { CourseStatus, UserRole, UserStatus } from '@gep/types';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { configureApp } from '@/bootstrap/configure-app';
import { PrismaService } from '@/infra/prisma/prisma.service';

/**
 * Commerce + notifications + analytics E2E. A student buys a paid course (manual
 * provider → PENDING order → admin/webhook confirm → PAID → auto-enroll), which
 * fires a payment notification and an enrollment notification (via the domain
 * event). Admin reads platform analytics. Real Postgres + Redis.
 */
describe('Commerce & notifications (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'Secret123!';
  const adminEmail = `cadmin_${stamp}@example.com`;
  const instructorEmail = `cinst_${stamp}@example.com`;
  const studentEmail = `cstud_${stamp}@example.com`;

  let adminId: string;
  let instructorId: string;
  let studentId: string;
  let freeCourseId: string;
  let paidCourseId: string;
  let adminToken: string;
  let studentToken: string;
  let pendingOrderId: string;

  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const login = async (email: string): Promise<string> => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    return res.body.data.tokens.accessToken as string;
  };

  async function makeUser(email: string, roles: UserRole[]): Promise<string> {
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: 'C',
        lastName: 'User',
        emailVerified: true,
        status: UserStatus.ACTIVE,
        roles,
      },
    });
    return user.id;
  }

  async function makeCourse(title: string, priceCents: number): Promise<string> {
    const course = await prisma.course.create({
      data: {
        title,
        slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${stamp}`,
        status: CourseStatus.PUBLISHED,
        publishedAt: new Date(),
        priceCents,
        instructorId,
        modules: {
          create: {
            title: 'M',
            position: 0,
            lessons: { create: { title: 'L', position: 0, durationSeconds: 60 } },
          },
        },
      },
    });
    return course.id;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { globalPrefix: 'api', apiVersion: 'v1', isProduction: false });
    prisma = app.get(PrismaService);
    await app.init();

    adminId = await makeUser(adminEmail, [UserRole.SUPER_ADMIN]);
    instructorId = await makeUser(instructorEmail, [UserRole.INSTRUCTOR]);
    studentId = await makeUser(studentEmail, [UserRole.STUDENT]);
    freeCourseId = await makeCourse('Free Course', 0);
    paidCourseId = await makeCourse('Paid Course', 4999);

    adminToken = await login(adminEmail);
    studentToken = await login(studentEmail);
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { userId: studentId } });
    await prisma.course.deleteMany({ where: { instructorId } });
    await prisma.user.deleteMany({ where: { id: { in: [adminId, instructorId, studentId] } } });
    await app?.close();
  });

  it('free checkout enrolls immediately (no order)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set(bearer(studentToken))
      .send({ courseId: freeCourseId })
      .expect(201);
    expect(res.body.data).toMatchObject({ enrolled: true, order: null });
  });

  it('paid checkout creates a PENDING order with a payment ref', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set(bearer(studentToken))
      .send({ courseId: paidCourseId })
      .expect(201);
    expect(res.body.data.enrolled).toBe(false);
    expect(res.body.data.order).toMatchObject({ status: 'PENDING', amountCents: 4999 });
    expect(res.body.data.payment.ref).toContain('manual_');
    pendingOrderId = res.body.data.order.id as string;
  });

  it('non-admin cannot confirm an order (403)', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/orders/${pendingOrderId}/confirm`)
      .set(bearer(studentToken))
      .send({})
      .expect(403);
  });

  it('admin confirms payment → PAID and student is enrolled', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/orders/${pendingOrderId}/confirm`)
      .set(bearer(adminToken))
      .send({ providerRef: 'test_txn_123' })
      .expect(201);
    expect(res.body.data.status).toBe('PAID');

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: studentId, courseId: paidCourseId } },
    });
    expect(enrollment?.status).toBe('ACTIVE');
  });

  it('confirm is idempotent (already PAID)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/orders/${pendingOrderId}/confirm`)
      .set(bearer(adminToken))
      .send({})
      .expect(201);
    expect(res.body.data.status).toBe('PAID');
  });

  it('student received enrollment + payment notifications', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set(bearer(studentToken))
      .expect(200);
    const types = (res.body.data as { type: string }[]).map((n) => n.type);
    expect(types).toContain('ENROLLMENT_CONFIRMED');
    expect(types).toContain('PAYMENT_RECEIVED');

    const unread = await request(app.getHttpServer())
      .get('/api/v1/notifications/unread-count')
      .set(bearer(studentToken))
      .expect(200);
    expect(unread.body.data.unread).toBeGreaterThanOrEqual(2);
  });

  it('student can mark all notifications read', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/notifications/read-all')
      .set(bearer(studentToken))
      .expect(201);
    const unread = await request(app.getHttpServer())
      .get('/api/v1/notifications/unread-count')
      .set(bearer(studentToken))
      .expect(200);
    expect(unread.body.data.unread).toBe(0);
  });

  it('admin reads platform analytics including revenue', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/analytics/platform')
      .set(bearer(adminToken))
      .expect(200);
    expect(res.body.data.totalUsers).toBeGreaterThanOrEqual(3);
    expect(res.body.data.publishedCourses).toBeGreaterThanOrEqual(2);
    expect(res.body.data.revenueCents).toBeGreaterThanOrEqual(4999);
  });

  it('non-admin cannot read platform analytics (403)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/analytics/platform')
      .set(bearer(studentToken))
      .expect(403);
  });
});

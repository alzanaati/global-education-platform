import { UserRole, UserStatus } from '@gep/types';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { configureApp } from '@/bootstrap/configure-app';
import { PrismaService } from '@/infra/prisma/prisma.service';

/**
 * Users profile + admin E2E against real Postgres + Redis. Creates an ACTIVE
 * admin directly (bypassing OTP), logs in for a token, and exercises the
 * self-service and RBAC-protected admin endpoints end-to-end.
 */
describe('Users (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let accessToken: string;
  let targetId: string;

  const stamp = Date.now();
  const adminEmail = `admin_${stamp}@example.com`;
  const targetEmail = `target_${stamp}@example.com`;
  const password = 'Secret123!';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { globalPrefix: 'api', apiVersion: 'v1', isProduction: false });
    prisma = app.get(PrismaService);
    await app.init();

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        firstName: 'Admin',
        lastName: 'User',
        emailVerified: true,
        status: UserStatus.ACTIVE,
        roles: [UserRole.SUPER_ADMIN],
      },
    });
    const target = await prisma.user.create({
      data: {
        email: targetEmail,
        firstName: 'Target',
        lastName: 'User',
        status: UserStatus.ACTIVE,
        roles: [UserRole.STUDENT],
      },
    });
    targetId = target.id;

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password })
      .expect(200);
    accessToken = res.body.data.tokens.accessToken as string;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: [adminEmail, targetEmail] } } });
    await app?.close();
  });

  const auth = () => ({ Authorization: `Bearer ${accessToken}` });

  it('rejects /users/me without a token (401)', async () => {
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
  });

  it('returns my profile with extended fields', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/users/me').set(auth()).expect(200);
    expect(res.body.data).toMatchObject({ email: adminEmail, locale: 'en', timezone: 'UTC' });
  });

  it('updates my profile', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set(auth())
      .send({ firstName: 'Renamed', timezone: 'Europe/Berlin' })
      .expect(200);
    expect(res.body.data).toMatchObject({ firstName: 'Renamed', timezone: 'Europe/Berlin' });
  });

  it('lists users with pagination metadata (admin)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/users?pageSize=5&page=1')
      .set(auth())
      .expect(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta.pagination).toMatchObject({ page: 1, pageSize: 5 });
  });

  it('assigns roles to another user and writes an audit log', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${targetId}/roles`)
      .set(auth())
      .send({ roles: [UserRole.INSTRUCTOR] })
      .expect(200);

    const target = await prisma.user.findUnique({ where: { id: targetId } });
    expect(target?.roles).toEqual([UserRole.INSTRUCTOR]);

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: targetId, action: 'user.roles.change' },
    });
    expect(audit).not.toBeNull();
  });

  it('forbids changing my own roles (400)', async () => {
    const meRes = await request(app.getHttpServer()).get('/api/v1/users/me').set(auth());
    const myId = meRes.body.data.id as string;
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${myId}/roles`)
      .set(auth())
      .send({ roles: [UserRole.STUDENT] })
      .expect(400);
  });
});

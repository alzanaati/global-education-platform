import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '@/app.module';
import { configureApp } from '@/bootstrap/configure-app';

/**
 * Smoke E2E: verifies the app boots and public endpoints respond with the
 * canonical envelope. Requires PostgreSQL + Redis (provided by CI services or
 * `npm run docker:up`). The liveness probe is dependency-free.
 */
describe('Health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app, { globalPrefix: 'api', apiVersion: 'v1', isProduction: false });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/health/live returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/health/live').expect(200);
    expect(res.body).toHaveProperty('data.status', 'ok');
  });

  it('GET /api/metrics exposes Prometheus metrics', async () => {
    const res = await request(app.getHttpServer()).get('/api/metrics').expect(200);
    expect(res.text).toContain('process_start_time_seconds');
    expect(res.text).toContain('http_request_duration_seconds');
  });
});

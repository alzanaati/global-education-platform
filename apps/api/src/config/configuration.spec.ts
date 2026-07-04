import { buildConfig } from './configuration';

const BASE_ENV = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db?schema=public',
  JWT_ACCESS_SECRET: 'a-sufficiently-long-secret',
  JWT_REFRESH_SECRET: 'another-sufficiently-long-secret',
};

describe('buildConfig', () => {
  const original = process.env;

  beforeEach(() => {
    process.env = { NODE_ENV: 'test', ...BASE_ENV };
  });

  afterEach(() => {
    process.env = original;
  });

  it('binds the platform-injected PORT when present (Railway/Render/etc.)', () => {
    process.env.PORT = '8080';
    process.env.API_PORT = '4000';
    expect(buildConfig().app.http.port).toBe(8080);
  });

  it('falls back to API_PORT when PORT is not set', () => {
    process.env.API_PORT = '5000';
    expect(buildConfig().app.http.port).toBe(5000);
  });

  it('defaults the port to 4000 when neither PORT nor API_PORT is set', () => {
    expect(buildConfig().app.http.port).toBe(4000);
  });

  it('defaults the host to 0.0.0.0 for container networking', () => {
    expect(buildConfig().app.http.host).toBe('0.0.0.0');
  });

  it('coerces boolean env vars correctly ("false" is not truthy)', () => {
    process.env.REDIS_TLS = 'false';
    process.env.S3_FORCE_PATH_STYLE = 'false';
    const { redis, storage } = buildConfig().app;
    expect(redis.tls).toBe(false);
    expect(storage.forcePathStyle).toBe(false);
  });

  it('applies numeric defaults instead of NaN when optional vars are unset', () => {
    const { throttle, auth } = buildConfig().app;
    expect(throttle.ttl).toBe(60);
    expect(throttle.limit).toBe(120);
    expect(auth.accessTtl).toBe(900);
    expect(Number.isNaN(throttle.ttl)).toBe(false);
  });
});

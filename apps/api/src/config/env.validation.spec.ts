import { validateEnv } from './env.validation';

const base = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db?schema=public',
  JWT_ACCESS_SECRET: 'a-sufficiently-long-secret',
  JWT_REFRESH_SECRET: 'another-sufficiently-long-secret',
};

describe('validateEnv', () => {
  it('accepts a valid environment and applies defaults', () => {
    const env = validateEnv(base);
    expect(env.API_PORT).toBe(4000);
    expect(env.JWT_ACCESS_TTL).toBe(900);
    expect(env.LOG_LEVEL).toBe('info');
  });

  it('throws when a required secret is missing', () => {
    const { JWT_ACCESS_SECRET, ...withoutSecret } = base;
    void JWT_ACCESS_SECRET;
    expect(() => validateEnv(withoutSecret)).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('throws when a secret is too short', () => {
    expect(() => validateEnv({ ...base, JWT_REFRESH_SECRET: 'short' })).toThrow(
      /JWT_REFRESH_SECRET/,
    );
  });

  it('coerces numeric strings', () => {
    const env = validateEnv({ ...base, API_PORT: '8080' });
    expect(env.API_PORT).toBe(8080);
  });
});

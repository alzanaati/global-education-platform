import { type Env, envSchema } from './env.validation';

/**
 * Strongly-typed configuration tree. Grouping raw env vars into cohesive
 * namespaces keeps feature modules decoupled from individual variable names.
 */
export interface AppConfig {
  env: Env['NODE_ENV'];
  isProduction: boolean;
  isDevelopment: boolean;
  isTest: boolean;
  http: {
    host: string;
    port: number;
    globalPrefix: string;
    apiVersion: string;
    corsOrigins: string[];
  };
  database: {
    url: string;
    directUrl?: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
    url?: string;
    tls: boolean;
  };
  auth: {
    accessSecret: string;
    refreshSecret: string;
    accessTtl: number;
    refreshTtl: number;
    issuer: string;
    audience: string;
    otp: { ttlSeconds: number; length: number; maxAttempts: number };
  };
  throttle: { ttl: number; limit: number };
  storage: {
    driver: 's3' | 'local';
    localDir?: string;
    endpoint?: string;
    region: string;
    accessKey?: string;
    secretKey?: string;
    bucket: string;
    forcePathStyle: boolean;
    publicUrl?: string;
  };
  livekit: { url?: string; apiKey?: string; apiSecret?: string };
  mail: {
    host: string;
    port: number;
    user?: string;
    password?: string;
    from: string;
    secure: boolean;
  };
  observability: {
    logLevel: Env['LOG_LEVEL'];
    otlpEndpoint?: string;
    serviceName: string;
  };
}

/**
 * Factory consumed by `ConfigModule.forRoot({ load: [buildConfig] })`.
 *
 * Re-parses `process.env` through the zod schema so the config tree gets fully
 * coerced, typed, and defaulted values (numbers as numbers, booleans as real
 * booleans) instead of raw strings — otherwise unset optional vars would become
 * `NaN` and `"false"` would be truthy.
 */
export function buildConfig(): { app: AppConfig } {
  const env: Env = envSchema.parse(process.env);
  const nodeEnv = env.NODE_ENV;

  const app: AppConfig = {
    env: nodeEnv,
    isProduction: nodeEnv === 'production',
    isDevelopment: nodeEnv === 'development',
    isTest: nodeEnv === 'test',
    http: {
      host: env.API_HOST,
      // Prefer the platform-injected PORT (Railway/Render/Cloud Run/Heroku).
      // Fall back to API_PORT for local/Docker. Binding the right port is what
      // lets the platform's health check reach the app.
      port: process.env.PORT ? Number(process.env.PORT) : env.API_PORT,
      globalPrefix: env.API_GLOBAL_PREFIX,
      apiVersion: env.API_VERSION,
      corsOrigins: env.CORS_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    },
    database: {
      url: env.DATABASE_URL,
      directUrl: env.DIRECT_URL,
    },
    redis: {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      url: env.REDIS_URL,
      tls: env.REDIS_TLS,
    },
    auth: {
      accessSecret: env.JWT_ACCESS_SECRET,
      refreshSecret: env.JWT_REFRESH_SECRET,
      accessTtl: env.JWT_ACCESS_TTL,
      refreshTtl: env.JWT_REFRESH_TTL,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      otp: {
        ttlSeconds: env.OTP_TTL_SECONDS,
        length: env.OTP_LENGTH,
        maxAttempts: env.OTP_MAX_ATTEMPTS,
      },
    },
    throttle: {
      ttl: env.THROTTLE_TTL,
      limit: env.THROTTLE_LIMIT,
    },
    storage: {
      driver: env.STORAGE_DRIVER,
      localDir: env.LOCAL_STORAGE_DIR,
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      accessKey: env.S3_ACCESS_KEY,
      secretKey: env.S3_SECRET_KEY,
      bucket: env.S3_BUCKET,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      publicUrl: env.S3_PUBLIC_URL,
    },
    livekit: {
      url: env.LIVEKIT_URL,
      apiKey: env.LIVEKIT_API_KEY,
      apiSecret: env.LIVEKIT_API_SECRET,
    },
    mail: {
      host: env.MAIL_HOST,
      port: env.MAIL_PORT,
      user: env.MAIL_USER || undefined,
      password: env.MAIL_PASSWORD || undefined,
      from: env.MAIL_FROM,
      secure: env.MAIL_SECURE,
    },
    observability: {
      logLevel: env.LOG_LEVEL,
      otlpEndpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT || undefined,
      serviceName: env.OTEL_SERVICE_NAME,
    },
  };

  return { app };
}

export type ConfigTree = ReturnType<typeof buildConfig>;

import { type Env } from './env.validation';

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
 * Receives the already-validated env (validation runs first) via process.env.
 */
export function buildConfig(): { app: AppConfig } {
  const env = process.env as unknown as Env;
  const nodeEnv = env.NODE_ENV;

  const app: AppConfig = {
    env: nodeEnv,
    isProduction: nodeEnv === 'production',
    isDevelopment: nodeEnv === 'development',
    isTest: nodeEnv === 'test',
    http: {
      host: env.API_HOST,
      port: Number(env.API_PORT),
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
      port: Number(env.REDIS_PORT),
      password: env.REDIS_PASSWORD || undefined,
      url: env.REDIS_URL,
      tls: Boolean(env.REDIS_TLS),
    },
    auth: {
      accessSecret: env.JWT_ACCESS_SECRET,
      refreshSecret: env.JWT_REFRESH_SECRET,
      accessTtl: Number(env.JWT_ACCESS_TTL),
      refreshTtl: Number(env.JWT_REFRESH_TTL),
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      otp: {
        ttlSeconds: Number(env.OTP_TTL_SECONDS),
        length: Number(env.OTP_LENGTH),
        maxAttempts: Number(env.OTP_MAX_ATTEMPTS),
      },
    },
    throttle: {
      ttl: Number(env.THROTTLE_TTL),
      limit: Number(env.THROTTLE_LIMIT),
    },
    storage: {
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      accessKey: env.S3_ACCESS_KEY,
      secretKey: env.S3_SECRET_KEY,
      bucket: env.S3_BUCKET,
      forcePathStyle: Boolean(env.S3_FORCE_PATH_STYLE),
      publicUrl: env.S3_PUBLIC_URL,
    },
    livekit: {
      url: env.LIVEKIT_URL,
      apiKey: env.LIVEKIT_API_KEY,
      apiSecret: env.LIVEKIT_API_SECRET,
    },
    mail: {
      host: env.MAIL_HOST,
      port: Number(env.MAIL_PORT),
      user: env.MAIL_USER || undefined,
      password: env.MAIL_PASSWORD || undefined,
      from: env.MAIL_FROM,
      secure: Boolean(env.MAIL_SECURE),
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

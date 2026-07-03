import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { configureApp } from './bootstrap/configure-app';
import { setupSwagger } from './bootstrap/swagger';
import { AppConfigService } from './config/app-config.service';

/**
 * API process entrypoint. Configures the full production HTTP hardening stack:
 * security headers, CORS allow-list, compression, global validation, URI
 * versioning, canonical response/error envelopes, and graceful shutdown.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  // Structured logging (pino) as the application logger.
  app.useLogger(app.get(Logger));

  const config = app.get(AppConfigService);
  const { host, port, globalPrefix, apiVersion, corsOrigins } = config.http;

  // Trust the first proxy (load balancer) for correct client IPs / rate limits.
  app.set('trust proxy', 1);

  // Security headers.
  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction ? undefined : false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(compression());

  // Strict CORS allow-list.
  app.enableCors({
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  });

  // Routing, versioning, validation, and canonical response/error envelopes.
  configureApp(app, { globalPrefix, apiVersion, isProduction: config.isProduction });

  // Graceful shutdown for zero-downtime deploys.
  app.enableShutdownHooks();

  if (!config.isProduction) {
    setupSwagger(app, config);
  }

  await app.listen(port, host);

  const url = `http://${host}:${port}/${globalPrefix}/${apiVersion}`;
  app.get(Logger).log(`🚀 API ready at ${url}`, 'Bootstrap');
}

void bootstrap();

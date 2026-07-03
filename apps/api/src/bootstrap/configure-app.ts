import { type INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';

import { AllExceptionsFilter } from '@/common/filters/all-exceptions.filter';
import { ResponseInterceptor } from '@/common/interceptors/response.interceptor';
import { TimeoutInterceptor } from '@/common/interceptors/timeout.interceptor';

export interface AppSetup {
  globalPrefix: string;
  apiVersion: string;
  isProduction: boolean;
}

/**
 * Applies the framework-level concerns shared by production bootstrap and the
 * E2E test harness: routing prefix, URI versioning, global validation, and the
 * canonical response/error envelopes. HTTP-server hardening (Helmet, CORS,
 * compression) lives in `main.ts` only.
 */
export function configureApp(app: INestApplication, setup: AppSetup): void {
  app.setGlobalPrefix(setup.globalPrefix);
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: setup.apiVersion.replace(/^v/, ''),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      forbidUnknownValues: true,
    }),
  );

  app.useGlobalInterceptors(new TimeoutInterceptor(), new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter(setup.isProduction));
}

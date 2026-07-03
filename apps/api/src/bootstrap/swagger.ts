import { type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { type AppConfigService } from '@/config/app-config.service';

/**
 * Mounts interactive OpenAPI docs at `/{prefix}/docs`. Disabled automatically
 * in production unless explicitly enabled, to avoid exposing the API surface.
 */
export function setupSwagger(app: INestApplication, config: AppConfigService): void {
  if (config.isProduction) return;

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Global Education Platform API')
      .setDescription('REST API for the Global Education Platform.')
      .setVersion(config.http.apiVersion)
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
      .addServer(`/${config.http.globalPrefix}/${config.http.apiVersion}`)
      .build(),
  );

  SwaggerModule.setup(`${config.http.globalPrefix}/docs`, app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}

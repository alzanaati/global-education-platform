import { randomUUID } from 'node:crypto';

import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

import { AppConfigService } from '@/config/app-config.service';
import { AppConfigModule } from '@/config/config.module';

/**
 * Structured JSON logging via pino. Every request gets a correlation id
 * (`x-request-id`) that flows into logs and error envelopes. In development
 * logs are pretty-printed; in production they are line-delimited JSON suitable
 * for shipping to Loki/Elastic/Datadog.
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        pinoHttp: {
          level: config.observability.logLevel,
          genReqId: (req, res) => {
            const existing = (req.headers['x-request-id'] as string) || randomUUID();
            res.setHeader('x-request-id', existing);
            return existing;
          },
          autoLogging: true,
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.body.password',
              'req.body.refreshToken',
              'res.headers["set-cookie"]',
            ],
            remove: true,
          },
          transport: config.isDevelopment
            ? {
                target: 'pino-pretty',
                options: { singleLine: true, colorize: true, translateTime: 'SYS:standard' },
              }
            : undefined,
          customProps: () => ({ service: config.observability.serviceName }),
        },
      }),
    }),
  ],
})
export class LoggingModule {}

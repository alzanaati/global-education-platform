import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { type Redis } from 'ioredis';

import { AppController } from './app.controller';
import { AppConfigService } from './config/app-config.service';
import { AppConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { QueueModule } from './infra/queue/queue.module';
import { REDIS_CLIENT } from './infra/redis/redis.constants';
import { RedisModule } from './infra/redis/redis.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { CommerceModule } from './modules/commerce/commerce.module';
import { EnrollmentModule } from './modules/enrollment/enrollment.module';
import { LiveModule } from './modules/live/live.module';
import { MailModule } from './modules/mail/mail.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationModule } from './modules/notification/notification.module';
import { UsersModule } from './modules/users/users.module';
import { LoggingModule } from './observability/logging.module';
import { MetricsModule } from './observability/metrics/metrics.module';

/**
 * Application root module. Composition order:
 *   1. Cross-cutting infrastructure (config, logging, prisma, redis, queues)
 *   2. Platform-wide guards (rate limiting)
 *   3. Feature modules (mail, health, and — in later phases — auth, users,
 *      courses, enrollments, live sessions, storage).
 */
@Module({
  imports: [
    AppConfigModule,
    LoggingModule,
    MetricsModule,
    EventEmitterModule.forRoot(),
    PrismaModule,
    RedisModule,
    QueueModule,
    ThrottlerModule.forRootAsync({
      inject: [AppConfigService, REDIS_CLIENT],
      useFactory: (config: AppConfigService, redis: Redis) => ({
        throttlers: [{ ttl: config.throttle.ttl * 1_000, limit: config.throttle.limit }],
        // Redis-backed storage shares rate-limit counters across API replicas.
        // Disabled under test so each in-process suite has an isolated counter.
        ...(config.all.isTest ? {} : { storage: new ThrottlerStorageRedisService(redis) }),
      }),
    }),
    AuditModule,
    MailModule,
    UsersModule,
    AuthModule,
    CatalogModule,
    EnrollmentModule,
    MediaModule,
    LiveModule,
    NotificationModule,
    CommerceModule,
    AnalyticsModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';

import { AppConfigService } from '@/config/app-config.service';
import { AppConfigModule } from '@/config/config.module';

import { QUEUE } from './queue.constants';

/**
 * Global queue infrastructure. Configures the shared BullMQ Redis connection
 * and registers every named queue with production-grade default job options
 * (exponential backoff, retention limits). Producers inject queues via
 * `@InjectQueue(QUEUE.X)`; consumers live in feature modules as `@Processor`s.
 */
@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        connection: config.redis.url
          ? { url: config.redis.url }
          : {
              host: config.redis.host,
              port: config.redis.port,
              password: config.redis.password,
              ...(config.redis.tls ? { tls: {} } : {}),
            },
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 2_000 },
          removeOnComplete: { age: 3_600, count: 1_000 },
          removeOnFail: { age: 24 * 3_600 },
        },
      }),
    }),
    BullModule.registerQueue(
      { name: QUEUE.EMAIL },
      { name: QUEUE.MEDIA_PROCESSING },
      { name: QUEUE.NOTIFICATIONS },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}

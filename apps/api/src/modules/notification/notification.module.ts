import { Module } from '@nestjs/common';

import { NotificationController } from './notification.controller';
import { NotificationListener } from './notification.listener';
import { NotificationProcessor } from './notification.processor';
import { NotificationService } from './notification.service';

/**
 * In-app notifications: synchronous single writes, a bulk fan-out worker, and a
 * domain-event listener. Exports {@link NotificationService} so other domains
 * can emit notifications directly.
 */
@Module({
  controllers: [NotificationController],
  providers: [NotificationService, NotificationProcessor, NotificationListener],
  exports: [NotificationService],
})
export class NotificationModule {}

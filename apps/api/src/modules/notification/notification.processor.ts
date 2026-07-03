import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { type Job } from 'bullmq';

import { QUEUE, type NotificationJobData } from '@/infra/queue/queue.constants';

import { NotificationService } from './notification.service';

/** Background worker that fans out bulk notifications. */
@Processor(QUEUE.NOTIFICATIONS, { concurrency: 5 })
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(private readonly notifications: NotificationService) {
    super();
  }

  async process(job: Job<NotificationJobData>): Promise<{ created: number }> {
    const created = await this.notifications.createMany(job.data);
    this.logger.debug(`Fanned out notification '${job.data.title}' to ${created} users`);
    return { created };
  }
}

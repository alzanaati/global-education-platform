import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { type Job } from 'bullmq';

import { QUEUE, type EmailJobData } from '@/infra/queue/queue.constants';

import { MailService } from './mail.service';

/**
 * Background worker that consumes the email queue and performs SMTP delivery.
 * Concurrency and rate limits keep the SMTP provider happy under load.
 */
@Processor(QUEUE.EMAIL, { concurrency: 10, limiter: { max: 50, duration: 1_000 } })
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(private readonly mail: MailService) {
    super();
  }

  async process(job: Job<EmailJobData>): Promise<{ delivered: true }> {
    await this.mail.deliver(job.data);
    return { delivered: true };
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EmailJobData>, error: Error): void {
    this.logger.error(
      `Email job ${job.id} failed (attempt ${job.attemptsMade}/${job.opts.attempts}): ${error.message}`,
    );
  }
}

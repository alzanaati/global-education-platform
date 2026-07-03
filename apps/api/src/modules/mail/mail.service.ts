import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { type Queue } from 'bullmq';
import { createTransport, type Transporter } from 'nodemailer';

import { AppConfigService } from '@/config/app-config.service';
import { QUEUE, type EmailJobData } from '@/infra/queue/queue.constants';

import { renderTemplate } from './templates';

/**
 * Mail service. Public API enqueues email jobs (non-blocking); the actual SMTP
 * delivery happens in {@link MailProcessor} on a background worker. The
 * transporter is also here so the processor can reuse it.
 */
@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;

  constructor(
    private readonly config: AppConfigService,
    @InjectQueue(QUEUE.EMAIL) private readonly emailQueue: Queue<EmailJobData>,
  ) {
    const mail = this.config.mail;
    this.transporter = createTransport({
      host: mail.host,
      port: mail.port,
      secure: mail.secure,
      auth: mail.user ? { user: mail.user, pass: mail.password } : undefined,
    });
  }

  /** Enqueue an email for asynchronous delivery. */
  async enqueue(data: EmailJobData): Promise<void> {
    await this.emailQueue.add('send', data, { jobId: `${data.template}:${data.to}:${Date.now()}` });
    this.logger.debug(`Enqueued '${data.template}' email to ${data.to}`);
  }

  /** Perform the actual SMTP send. Called by the queue processor. */
  async deliver(data: EmailJobData): Promise<void> {
    const html = renderTemplate(data.template, data.context);
    await this.transporter.sendMail({
      from: this.config.mail.from,
      to: data.to,
      subject: data.subject,
      html,
    });
    this.logger.log(`Delivered '${data.template}' email to ${data.to}`);
  }

  onModuleDestroy(): void {
    this.transporter.close();
  }
}

import { Module } from '@nestjs/common';

import { MailProcessor } from './mail.processor';
import { MailService } from './mail.service';

/**
 * Mail module. Exposes {@link MailService} for producers (enqueue) and hosts
 * the {@link MailProcessor} background worker (deliver). The processor is only
 * active in processes that run workers (see WORKER_MODE in main.ts).
 */
@Module({
  providers: [MailService, MailProcessor],
  exports: [MailService],
})
export class MailModule {}

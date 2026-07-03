import { Global, Module } from '@nestjs/common';

import { AuditService } from './audit.service';

/** Global audit module — inject {@link AuditService} anywhere. */
@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}

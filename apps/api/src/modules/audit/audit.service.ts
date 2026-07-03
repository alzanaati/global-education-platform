import { Injectable, Logger } from '@nestjs/common';
import { type Prisma } from '@prisma/client';

import { PrismaService } from '@/infra/prisma/prisma.service';

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

/**
 * Append-only audit trail for security-sensitive actions (role changes,
 * suspensions, etc.). Writes are best-effort: an audit failure must never
 * break the primary operation, so errors are logged rather than thrown.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: entry.actorId ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          metadata: entry.metadata,
          ipAddress: entry.ipAddress ?? null,
        },
      });
    } catch (error) {
      this.logger.error(`Failed to write audit log for action '${entry.action}'`, error as Error);
    }
  }
}

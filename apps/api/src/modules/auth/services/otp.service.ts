import { createHash, randomInt } from 'node:crypto';

import { type OtpPurpose } from '@gep/types';
import { Injectable } from '@nestjs/common';

import { AppConfigService } from '@/config/app-config.service';
import { PrismaService } from '@/infra/prisma/prisma.service';

export interface OtpVerification {
  ok: boolean;
  reason?: 'not_found' | 'expired' | 'too_many_attempts' | 'mismatch';
}

/**
 * One-time password issuance & verification. Codes are numeric, hashed at
 * rest, single-use, expiring, and attempt-limited to resist brute force.
 */
@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {}

  /**
   * Generate a fresh code for a user+purpose, invalidating any prior
   * outstanding codes. Returns the raw code so the caller can deliver it
   * (e.g. via email). The raw code is never stored.
   */
  async issue(userId: string, purpose: OtpPurpose): Promise<string> {
    const { length, ttlSeconds } = this.config.auth.otp;

    // Invalidate previous unconsumed codes for this purpose.
    await this.prisma.otpCode.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    const code = this.randomCode(length);
    await this.prisma.otpCode.create({
      data: {
        userId,
        purpose,
        codeHash: this.hash(code),
        expiresAt: new Date(Date.now() + ttlSeconds * 1_000),
      },
    });

    return code;
  }

  /** Verify a submitted code, consuming it on success. */
  async verify(userId: string, purpose: OtpPurpose, code: string): Promise<OtpVerification> {
    const record = await this.prisma.otpCode.findFirst({
      where: { userId, purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) return { ok: false, reason: 'not_found' };
    if (record.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };
    if (record.attempts >= this.config.auth.otp.maxAttempts) {
      await this.prisma.otpCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });
      return { ok: false, reason: 'too_many_attempts' };
    }

    const matches = record.codeHash === this.hash(code);
    if (!matches) {
      await this.prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      return { ok: false, reason: 'mismatch' };
    }

    await this.prisma.otpCode.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
    return { ok: true };
  }

  private randomCode(length: number): string {
    const max = 10 ** length;
    return randomInt(0, max).toString().padStart(length, '0');
  }

  private hash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }
}

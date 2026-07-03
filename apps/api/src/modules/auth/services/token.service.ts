import { createHash, randomUUID } from 'node:crypto';

import {
  type AccessTokenClaims,
  type AuthTokens,
  type RefreshTokenClaims,
  type UserRole,
} from '@gep/types';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type User } from '@prisma/client';

import { AppConfigService } from '@/config/app-config.service';
import { PrismaService } from '@/infra/prisma/prisma.service';

interface SessionContext {
  userAgent?: string;
  ipAddress?: string;
}

/**
 * Issues and rotates JWT access/refresh tokens with server-side session
 * tracking. Refresh tokens are single-use and rotated on every refresh; a
 * replayed (already-rotated) token is treated as theft and invalidates the
 * entire token family.
 */
@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
  ) {}

  /** Issue a brand-new token pair and persist a session. */
  async issueTokens(user: User, ctx: SessionContext = {}): Promise<AuthTokens> {
    const sid = randomUUID();
    const family = randomUUID();
    return this.signAndPersist(user, sid, family, ctx, 'create');
  }

  /**
   * Validate a refresh token, detect reuse, and rotate to a fresh pair.
   * Returns both the new tokens and the owning user id.
   */
  async rotate(
    refreshToken: string,
    ctx: SessionContext = {},
  ): Promise<{ tokens: AuthTokens; userId: string }> {
    const claims = await this.verifyRefresh(refreshToken);
    const session = await this.prisma.session.findUnique({ where: { id: claims.sid } });

    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Session is no longer valid');
    }

    const presentedHash = this.hashToken(refreshToken);
    if (session.refreshTokenHash !== presentedHash) {
      // The presented token is valid-signed but not the current one → replay.
      // Revoke the whole family to force re-authentication.
      await this.prisma.session.updateMany({
        where: { family: session.family, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.logger.warn(`Refresh token reuse detected for user ${session.userId}; family revoked`);
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) throw new UnauthorizedException('User no longer exists');

    const tokens = await this.signAndPersist(user, session.id, session.family, ctx, 'update');
    return { tokens, userId: user.id };
  }

  /** Revoke a single session (logout). */
  async revokeSession(sid: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sid, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Revoke every active session for a user (global logout / password change). */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async verifyAccess(token: string): Promise<AccessTokenClaims> {
    const auth = this.config.auth;
    try {
      const claims = await this.jwt.verifyAsync<AccessTokenClaims>(token, {
        secret: auth.accessSecret,
        issuer: auth.issuer,
        audience: auth.audience,
      });
      if (claims.type !== 'access') throw new Error('wrong token type');
      return claims;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  private async verifyRefresh(token: string): Promise<RefreshTokenClaims> {
    try {
      const claims = await this.jwt.verifyAsync<RefreshTokenClaims>(token, {
        secret: this.config.auth.refreshSecret,
      });
      if (claims.type !== 'refresh') throw new Error('wrong token type');
      return claims;
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private async signAndPersist(
    user: User,
    sid: string,
    family: string,
    ctx: SessionContext,
    mode: 'create' | 'update',
  ): Promise<AuthTokens> {
    const auth = this.config.auth;
    const jti = randomUUID();

    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        email: user.email,
        roles: user.roles as UserRole[],
        type: 'access',
        sid,
      },
      {
        secret: auth.accessSecret,
        expiresIn: auth.accessTtl,
        issuer: auth.issuer,
        audience: auth.audience,
      },
    );

    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, type: 'refresh', sid, jti },
      { secret: auth.refreshSecret, expiresIn: auth.refreshTtl },
    );

    const refreshTokenHash = this.hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + auth.refreshTtl * 1_000);

    if (mode === 'create') {
      await this.prisma.session.create({
        data: {
          id: sid,
          userId: user.id,
          family,
          refreshTokenHash,
          expiresAt,
          userAgent: ctx.userAgent ?? null,
          ipAddress: ctx.ipAddress ?? null,
        },
      });
    } else {
      await this.prisma.session.update({
        where: { id: sid },
        data: { refreshTokenHash, expiresAt },
      });
    }

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: auth.accessTtl,
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}

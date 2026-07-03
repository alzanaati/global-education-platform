import {
  type AccessTokenClaims,
  type AuthenticatedUser,
  resolvePermissions,
  type UserRole,
  type UserStatus,
} from '@gep/types';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy, type StrategyOptionsWithoutRequest } from 'passport-jwt';

import { AppConfigService } from '@/config/app-config.service';
import { UsersService } from '@/modules/users/users.service';

/**
 * Validates access tokens on protected routes. On success, Nest attaches the
 * resolved {@link AuthenticatedUser} (including the effective permission set)
 * to `request.user`.
 *
 * Note: session-revocation is enforced at refresh time; access tokens are
 * short-lived by design, so we avoid a per-request session lookup here.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: AppConfigService,
    private readonly users: UsersService,
  ) {
    const options: StrategyOptionsWithoutRequest = {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.auth.accessSecret,
      issuer: config.auth.issuer,
      audience: config.auth.audience,
      ignoreExpiration: false,
    };
    super(options);
  }

  async validate(payload: AccessTokenClaims): Promise<AuthenticatedUser & { sid: string }> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }

    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException('User not found');
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    const roles = user.roles as UserRole[];
    return {
      id: user.id,
      email: user.email,
      roles,
      permissions: [...resolvePermissions(roles)],
      status: user.status as UserStatus,
      // Session id carried through for server-side revocation (logout).
      sid: payload.sid,
    };
  }
}

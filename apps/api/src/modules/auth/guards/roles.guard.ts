import { type AuthenticatedUser, UserRole, type UserRole as Role } from '@gep/types';
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { ROLES_KEY } from '@/common/decorators/roles.decorator';

/**
 * Authorizes routes annotated with `@Roles(...)`. The principal must hold at
 * least one of the required roles. SUPER_ADMIN always passes.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) throw new ForbiddenException('Not authenticated');

    if (user.roles.includes(UserRole.SUPER_ADMIN)) return true;
    if (user.roles.some((role) => required.includes(role))) return true;

    throw new ForbiddenException('Insufficient role');
  }
}

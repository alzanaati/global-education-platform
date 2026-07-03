import { type AuthenticatedUser, type Permission, UserRole } from '@gep/types';
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';

import { PERMISSIONS_KEY } from '@/common/decorators/roles.decorator';

/**
 * Authorizes routes annotated with `@RequirePermissions(...)`. The principal
 * must hold ALL of the required fine-grained permissions. SUPER_ADMIN always
 * passes.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) throw new ForbiddenException('Not authenticated');

    if (user.roles.includes(UserRole.SUPER_ADMIN)) return true;

    const held = new Set(user.permissions);
    if (required.every((permission) => held.has(permission))) return true;

    throw new ForbiddenException('Insufficient permissions');
  }
}

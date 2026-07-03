import { type Permission, type UserRole } from '@gep/types';
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'requiredRoles';
export const PERMISSIONS_KEY = 'requiredPermissions';

/**
 * Restricts a route to principals holding at least one of the given roles.
 * Enforced by the RolesGuard (added in the auth phase).
 */
export const Roles = (...roles: UserRole[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);

/**
 * Restricts a route to principals holding ALL of the given fine-grained
 * permissions. Enforced by the PermissionsGuard.
 */
export const RequirePermissions = (
  ...permissions: Permission[]
): MethodDecorator & ClassDecorator => SetMetadata(PERMISSIONS_KEY, permissions);

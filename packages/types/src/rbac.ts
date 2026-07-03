import { Permission, UserRole } from './enums.js';

/**
 * Central mapping of roles → permissions. This is the single source of truth
 * for the RBAC layer and is consumed by the API's authorization guards.
 * SUPER_ADMIN implicitly holds every permission (handled by the guard).
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  [UserRole.SUPER_ADMIN]: Object.values(Permission),
  [UserRole.ADMIN]: [
    Permission.USER_READ,
    Permission.USER_WRITE,
    Permission.COURSE_READ,
    Permission.COURSE_WRITE,
    Permission.COURSE_PUBLISH,
    Permission.COURSE_DELETE,
    Permission.ENROLLMENT_READ,
    Permission.ENROLLMENT_WRITE,
    Permission.PLATFORM_ADMIN,
  ],
  [UserRole.INSTRUCTOR]: [
    Permission.COURSE_READ,
    Permission.COURSE_WRITE,
    Permission.COURSE_PUBLISH,
    Permission.ENROLLMENT_READ,
    Permission.LIVE_SESSION_HOST,
    Permission.USER_READ,
  ],
  [UserRole.STUDENT]: [
    Permission.COURSE_READ,
    Permission.ENROLLMENT_READ,
    Permission.ENROLLMENT_WRITE,
  ],
};

/**
 * Resolve the effective permission set for a collection of roles.
 */
export function resolvePermissions(roles: readonly UserRole[]): Set<Permission> {
  const permissions = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) {
      permissions.add(permission);
    }
  }
  return permissions;
}

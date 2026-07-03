import { type AuthenticatedUser, UserRole } from '@gep/types';
import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { RolesGuard } from './roles.guard';

function contextWith(user: AuthenticatedUser | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

const principal = (roles: UserRole[]): AuthenticatedUser => ({
  id: 'u1',
  email: 'u1@example.com',
  roles,
  permissions: [],
  status: 'ACTIVE',
});

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('allows when no roles are required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextWith(principal([UserRole.STUDENT])))).toBe(true);
  });

  it('allows when the user has a required role', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.INSTRUCTOR]);
    expect(guard.canActivate(contextWith(principal([UserRole.INSTRUCTOR])))).toBe(true);
  });

  it('allows SUPER_ADMIN regardless of required role', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);
    expect(guard.canActivate(contextWith(principal([UserRole.SUPER_ADMIN])))).toBe(true);
  });

  it('denies when the user lacks the required role', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);
    expect(() => guard.canActivate(contextWith(principal([UserRole.STUDENT])))).toThrow(
      ForbiddenException,
    );
  });

  it('denies when unauthenticated', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.STUDENT]);
    expect(() => guard.canActivate(contextWith(undefined))).toThrow(ForbiddenException);
  });
});

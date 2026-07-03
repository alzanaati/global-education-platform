import { type AuthenticatedUser } from '@gep/types';
import { type ExecutionContext, createParamDecorator } from '@nestjs/common';
import { type Request } from 'express';

/**
 * Extracts the authenticated principal (populated by the JWT strategy/guard)
 * from the request. Optionally selects a single property.
 *
 * @example
 *   findMe(@CurrentUser() user: AuthenticatedUser) {}
 *   findMe(@CurrentUser('id') userId: string) {}
 */
export const CurrentUser = createParamDecorator(
  (
    data: keyof AuthenticatedUser | undefined,
    ctx: ExecutionContext,
  ): AuthenticatedUser | AuthenticatedUser[keyof AuthenticatedUser] | undefined => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) return undefined;
    return data ? user[data] : user;
  },
);

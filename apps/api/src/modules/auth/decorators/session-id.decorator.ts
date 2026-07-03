import { type ExecutionContext, createParamDecorator } from '@nestjs/common';
import { type Request } from 'express';

/** Extracts the session id (`sid`) attached to the authenticated principal. */
export const SessionId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: { sid?: string } }>();
    return request.user?.sid;
  },
);

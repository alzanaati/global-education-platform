import { SetMetadata } from '@nestjs/common';

/** Metadata key read by the global JWT auth guard to skip authentication. */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route (or controller) as publicly accessible, bypassing the global
 * authentication guard. Use sparingly and audit every usage.
 */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

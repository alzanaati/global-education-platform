import { type PublicUser, type UserProfile } from '@gep/types';
import { type User } from '@prisma/client';

/**
 * Maps a persistence-layer {@link User} to the safe {@link PublicUser} shape
 * that may be returned over the wire. Sensitive fields (passwordHash, tokens)
 * are never included.
 */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    roles: user.roles,
    status: user.status,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  };
}

/** Extended profile for the account owner (adds editable preferences). */
export function toUserProfile(user: User): UserProfile {
  return {
    ...toPublicUser(user),
    emailVerified: user.emailVerified,
    locale: user.locale,
    timezone: user.timezone,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

import { type Permission, type UserRole, type UserStatus } from './enums.js';

/** Shape of the authenticated principal derived from a validated access token. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  roles: UserRole[];
  permissions: Permission[];
  status: UserStatus;
}

/** JWT access-token claims. */
export interface AccessTokenClaims {
  sub: string;
  email: string;
  roles: UserRole[];
  /** Token type discriminator. */
  type: 'access';
  /** Session id, enabling server-side revocation. */
  sid: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

/** JWT refresh-token claims. Rotated on every use. */
export interface RefreshTokenClaims {
  sub: string;
  type: 'refresh';
  sid: string;
  /** Rotating token family id for reuse detection. */
  jti: string;
  iat: number;
  exp: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: UserRole[];
  status: UserStatus;
  avatarUrl: string | null;
  createdAt: string;
}

export interface LoginResponse {
  user: PublicUser;
  tokens: AuthTokens;
}

/** Extended, self-viewable profile (adds preferences the owner may edit). */
export interface UserProfile extends PublicUser {
  emailVerified: boolean;
  locale: string;
  timezone: string;
  lastLoginAt: string | null;
}

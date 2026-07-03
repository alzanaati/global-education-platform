# Security

Security is a first-class, cross-cutting concern enforced globally rather than
per-endpoint. This document describes the controls in place and the model the
platform targets.

## 1. Authentication

- **Passwords** are hashed with **Argon2id** (memory-hard). Raw passwords are
  never stored or logged.
- **JWT access tokens** are short-lived (default 15 min), signed with a
  dedicated secret, and carry `sub`, `email`, `roles`, a session id (`sid`),
  and standard `iss`/`aud` claims.
- **Refresh tokens** are long-lived, rotated on every use, and bound to a
  server-side `Session` record. Only a hash of the refresh token is stored.
- **Rotation with reuse detection:** each refresh belongs to a token _family_.
  Presenting a already-rotated token invalidates the whole family (assumed
  theft) and forces re-authentication.
- **OTP** (one-time passwords) support email verification, passwordless login,
  password reset, and MFA. Codes are hashed, single-use, expiring, and
  attempt-limited.

> The token/session/OTP data model already exists in the Prisma schema
> (`Session`, `OtpCode`). The issuing/verifying logic lands in the Auth phase.

## 2. Authorization (RBAC)

- Roles: `SUPER_ADMIN`, `ADMIN`, `INSTRUCTOR`, `STUDENT`.
- Roles map to fine-grained **permissions** in a single source of truth
  (`packages/types/src/rbac.ts`). Guards resolve a principal's effective
  permission set and enforce `@Roles(...)` / `@RequirePermissions(...)`.
- `SUPER_ADMIN` implicitly holds all permissions.
- Endpoints are **secure by default**: the global auth guard requires a valid
  token unless a route is explicitly marked `@Public()` (every usage audited).

## 3. Transport & input hardening

- **Helmet** sets secure HTTP headers; the web app adds
  `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and a
  restrictive `Permissions-Policy`.
- **CORS** is a strict allow-list from `CORS_ORIGINS` (no wildcard in prod).
- **Global validation** (`ValidationPipe` with `whitelist` +
  `forbidNonWhitelisted`) strips unknown fields and rejects malformed input.
- **Rate limiting** via `@nestjs/throttler` (Redis-backed) protects against
  brute force and abuse; auth endpoints get stricter limits.

## 4. Data protection

- Secrets come only from environment variables, validated at boot; the app
  refuses to start if a required secret is missing or weak.
- `.env` is git-ignored; only `.env.example` is committed.
- Logs redact `authorization`, `cookie`, `password`, and refresh tokens.
- PII access is auditable via the append-only `AuditLog` table.
- Soft deletes (`deletedAt`) preserve referential history without exposing
  removed records.

## 5. Infrastructure

- Containers run as **non-root** users with minimal Alpine base images and
  `dumb-init` for correct signal handling.
- Health probes (`/health/live`, `/health/ready`) enable safe rolling deploys.
- `npm audit` runs in CI; Dependabot proposes security updates.
- Database access is least-privilege; migrations are the only schema path.

## 6. Secrets & rotation

- Generate strong secrets: `openssl rand -base64 48`.
- Rotate `JWT_*` secrets periodically; access tokens expire quickly so rotation
  windows are short. Refresh sessions can be revoked server-side immediately.

## 7. Reporting a vulnerability

Please report suspected vulnerabilities privately to the security team rather
than opening a public issue. Include reproduction steps and impact. We aim to
acknowledge within 48 hours.

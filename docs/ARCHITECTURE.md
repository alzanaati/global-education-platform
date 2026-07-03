# Architecture

This document describes the high-level architecture of the Global Education
Platform (GEP). It is the canonical reference for engineers working in this
repository and is kept up to date as the system evolves.

## 1. Goals & principles

- **Scale to millions of users.** Every component is stateless where possible
  and horizontally scalable behind a load balancer. Shared state lives in
  PostgreSQL (durable) and Redis (ephemeral / cache / coordination).
- **Clean, layered architecture.** Clear separation between transport
  (controllers), application logic (services), and data access (Prisma
  repositories). Cross-cutting concerns live in dedicated infrastructure modules.
- **Type-safety end to end.** A shared `@gep/types` package defines the API
  contracts consumed by both the backend and the frontend.
- **Secure by default.** Authentication, authorization, input validation,
  rate limiting, and security headers are enforced globally, not per-endpoint.
- **Operable.** Structured logging, health probes, and graceful shutdown make
  the system safe to run under an orchestrator (Docker / Kubernetes).

## 2. Monorepo layout

```
global-education-platform/
├── apps/
│   ├── api/          NestJS REST API + background workers
│   └── web/          Next.js (App Router) web client
├── packages/
│   ├── types/        Shared domain types, enums, RBAC, API envelopes
│   ├── tsconfig/     Shared TypeScript configurations
│   └── eslint-config/ Shared ESLint flat configs
├── docker/           Compose files for local & staging
├── docs/             Architecture, coding standards, security
└── .github/          CI workflows
```

Tooling: **npm workspaces** for dependency hoisting and **Turborepo** for
cached, parallel task execution (`build`, `lint`, `typecheck`, `test`).

> Package-manager note: pnpm is the preferred manager in most enterprise
> setups, but this workspace was bootstrapped with npm workspaces because the
> build environment could not activate corepack/pnpm. The layout is
> pnpm-compatible; migration is a drop-in change to the lockfile and CI.

## 3. Runtime topology

```
                    ┌────────────────────┐
   Browser  ───────▶│   Next.js (web)    │  SSR/RSC + TanStack Query
                    └─────────┬──────────┘
                              │ HTTPS (REST /api/v1)
                              ▼
                    ┌────────────────────┐        ┌───────────────┐
                    │   NestJS (api)     │───────▶│  PostgreSQL   │  (Prisma)
                    │  controllers/      │        └───────────────┘
                    │  services/guards   │        ┌───────────────┐
                    │                    │───────▶│    Redis      │  cache · queues · rate limit
                    └─────────┬──────────┘        └───────────────┘
                              │ enqueue                    ▲
                              ▼                            │ consume
                    ┌────────────────────┐                │
                    │ Background workers │────────────────┘
                    │  (BullMQ processors)│
                    └────────────────────┘
                              │
              ┌───────────────┼────────────────┐
              ▼               ▼                 ▼
        S3 storage       LiveKit (RTC)      SMTP / email
```

- **API** is the single write authority. It is stateless; N replicas share
  PostgreSQL and Redis.
- **Workers** run the same codebase (BullMQ `@Processor`s) and can be scaled
  independently of the HTTP tier.
- **Redis** backs caching, the queue system, rate limiting, and (from the auth
  phase) session/refresh-token bookkeeping.

## 4. Backend module architecture (NestJS)

Layering within `apps/api/src`:

| Layer           | Location                                     | Responsibility                                                                            |
| --------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Configuration   | `config/`                                    | Validated, typed environment (`AppConfigService`)                                         |
| Infrastructure  | `infra/prisma`, `infra/redis`, `infra/queue` | Connections & low-level clients                                                           |
| Observability   | `observability/`                             | Structured logging (pino) with request ids                                                |
| Cross-cutting   | `common/`                                    | Filters, interceptors, decorators, DTOs, guards                                           |
| Feature modules | `modules/*`                                  | Business capabilities (mail today; auth, users, courses, enrollments, live sessions next) |
| Health          | `health/`                                    | Liveness & readiness probes                                                               |

**Request lifecycle:** `Guard` (auth/roles/throttle) → `Pipe` (validation) →
`Controller` → `Service` → `Prisma`. Responses pass through the
`ResponseInterceptor` (envelope) and any thrown error through the
`AllExceptionsFilter` (error envelope + trace id).

## 5. Data architecture

- **PostgreSQL** via Prisma. UUID primary keys, soft-delete (`deletedAt`) on
  user-facing aggregates, and explicit indexes on every foreign key and common
  filter column. Enums are mirrored between Prisma and `@gep/types`.
- **Migrations** are the only way schema changes reach any environment
  (`prisma migrate`). `db push` is dev-only.
- **Connection pooling** is configured on the `DATABASE_URL`; a `DIRECT_URL` is
  reserved for running migrations through a pooler (e.g. PgBouncer).

See [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).

## 6. Frontend architecture (Next.js)

- **App Router** with React Server Components by default; client components are
  opt-in (`'use client'`) for interactivity.
- **TanStack Query** owns all server-state (fetching, caching, retries). The
  typed `apiFetch` client speaks the platform response envelope and throws a
  structured `ApiClientError`.
- **Tailwind + shadcn/ui** with CSS-variable theming (light/dark).
- Feature-first folders under `src/features/*`; shared primitives under
  `src/components/ui/*`.

## 7. Security architecture

Summarized here; see [`SECURITY.md`](./SECURITY.md) for detail.

- JWT access tokens (short-lived) + rotating refresh tokens with reuse
  detection, backed by server-side `Session` records for revocation.
- OTP for email verification, passwordless login, password reset, and MFA.
- RBAC: roles → permissions mapping in `@gep/types`, enforced by guards.
- Argon2id password hashing.
- Global input validation, strict CORS allow-list, Helmet headers, and
  Redis-backed rate limiting.

## 8. Scalability strategy

- Stateless API/web tiers → scale horizontally.
- Offload slow/async work (email, media processing, notifications) to queues
  and workers.
- Cache hot reads in Redis with explicit TTLs and invalidation.
- Read-heavy endpoints paginate by default (max page size enforced).
- Database indexes and query budgets reviewed per feature.

## 9. Roadmap (phased delivery)

| Phase | Scope                                                                           |
| ----- | ------------------------------------------------------------------------------- |
| **1** | Foundation: monorepo, infra modules, health, mail worker, docs, CI (this phase) |
| 2     | Auth: registration, JWT + refresh rotation, OTP, RBAC guards                    |
| 3     | Users & profiles; admin management                                              |
| 4     | Catalog: courses, modules, lessons, categories, search                          |
| 5     | Enrollments & progress tracking                                                 |
| 6     | Media pipeline (S3 uploads, transcoding worker)                                 |
| 7     | Live classrooms (LiveKit) + realtime chat (WebSocket gateway)                   |
| 8     | Notifications, payments, analytics                                              |
| 9     | Hardening: observability, load testing, autoscaling, k8s manifests              |

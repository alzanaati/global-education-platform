<div align="center">

# 🎓 Global Education Platform

**A production-grade, horizontally scalable online education platform — engineered to serve millions of learners worldwide.**

[![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=github-actions&logoColor=white)](./.github/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D20.11-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/license-UNLICENSED-lightgrey)

</div>

---

## Overview

GEP is a monorepo containing a **NestJS** API (plus background workers), a
**Next.js** web client, and shared TypeScript packages. It is built for scale,
security, and maintainability from day one — not a prototype.

- **Frontend:** Next.js (App Router), React, TypeScript, TailwindCSS, shadcn/ui, TanStack Query
- **Backend:** NestJS, TypeScript, Prisma ORM
- **Database:** PostgreSQL
- **Realtime:** LiveKit + WebSockets _(from the live-classroom phase)_
- **Storage:** S3-compatible (MinIO in dev)
- **Auth:** JWT + refresh-token rotation, OTP, RBAC
- **Infra:** Redis, BullMQ queues, background workers, Docker & Docker Compose
- **Quality:** ESLint, Prettier, strict TS, unit / integration / E2E tests, CI

## Repository layout

```
apps/
  api/          NestJS REST API + BullMQ workers
  web/          Next.js web client
packages/
  types/        Shared domain types, enums, RBAC, API envelopes  (@gep/types)
  tsconfig/     Shared TypeScript configs                        (@gep/tsconfig)
  eslint-config/ Shared ESLint flat configs                      (@gep/eslint-config)
docker/         docker-compose (full stack + dev-infra-only)
docs/           ARCHITECTURE · CODING_STANDARDS · SECURITY · CONTRIBUTING
.github/        CI workflows
```

## Quick start

```bash
npm install
cp .env.example .env            # then set JWT_* secrets and passwords

# Local infrastructure (Postgres, Redis, MinIO, Mailhog)
docker compose -f docker/docker-compose.dev.yml --env-file .env up -d

npm run prisma:generate
npm run prisma:migrate --workspace @gep/api
npm run db:seed --workspace @gep/api

npm run dev                     # web:3000 · api:4000/api/v1 · docs:/api/docs
```

Or run the **entire stack** (apps included) in containers:

```bash
docker compose -f docker/docker-compose.yml --env-file .env up -d --build
```

## Scripts

| Command             | Description                        |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Run api + web in watch mode        |
| `npm run build`     | Build all apps & packages (Turbo)  |
| `npm run lint`      | Lint the monorepo                  |
| `npm run typecheck` | Type-check the monorepo            |
| `npm run test`      | Unit tests                         |
| `npm run test:e2e`  | E2E tests (needs Postgres + Redis) |
| `npm run format`    | Prettier                           |
| `npm run docker:up` | Start the full stack               |

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Deployment & Operations](./docs/DEPLOYMENT.md)
- [Deploy the API to Railway](./docs/RAILWAY.md)
- [Coding Standards](./docs/CODING_STANDARDS.md)
- [Security](./docs/SECURITY.md)
- [Contributing](./docs/CONTRIBUTING.md)
- [Kubernetes manifests](./k8s/README.md)
- [Build progress log](./PROGRESS.md)

## Status

**All 9 phases complete & verified** against a real, running stack (embedded
PostgreSQL 18 + Redis; S3/LiveKit signing verified offline).

1. **Foundation** — monorepo, tooling, infra modules (Prisma/Redis/queues/mail
   worker/health), Prisma schema + seed, Next.js client, Docker/Compose, CI.
2. **Auth & RBAC** — Argon2id, JWT access + refresh rotation with reuse
   detection, OTP, global auth guard, role/permission guards.
3. **Users & admin** — self-service profiles, admin user management, audit log.
4. **Catalog** — categories, courses, curriculum, publish workflow, public
   browse + slug detail with content gating.
5. **Enrollments & progress** — enroll/unenroll, lesson progress → completion.
6. **Media** — S3 presigned upload/playback with an entitlement matrix.
7. **Live classrooms** — LiveKit tokens + a socket.io chat/presence gateway.
8. **Payments, notifications & analytics** — order/checkout state machine,
   event-driven in-app notifications, RBAC-gated analytics aggregates.
9. **Production hardening** — Prometheus metrics, Redis-backed distributed rate
   limiting, request timeouts, Kubernetes manifests, k6 load test, deploy docs.

**Test totals:** 35 unit + 48 E2E, all green. Every phase passes
`typecheck · lint · test · build · format`.

### Running the stack locally

The recommended path is Docker Compose:

```bash
docker compose -f docker/docker-compose.dev.yml --env-file .env up -d
npm run prisma:migrate:deploy --workspace @gep/api
npm run db:seed --workspace @gep/api
npm run dev
```

No Docker? The `dev:db` / `dev:redis` helpers can run a native PostgreSQL +
Redis, but their binary providers are optional (not installed by default, so
production/CI builds stay lean). Install them once, then use the helpers:

```bash
npm i -D -w @gep/api embedded-postgres redis-memory-server
npm run dev:db      # embedded PostgreSQL 18 (data in .docker-data/)
npm run dev:redis   # redis-memory-server on :6379
npm run prisma:migrate:deploy --workspace @gep/api && npm run db:seed --workspace @gep/api
npm run dev
```

Deployable via Docker Compose or Kubernetes (`k8s/`). See
[`PROGRESS.md`](./PROGRESS.md) for the full phase-by-phase log and
[`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) for operations.

## License

UNLICENSED — proprietary. All rights reserved.

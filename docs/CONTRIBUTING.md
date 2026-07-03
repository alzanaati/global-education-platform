# Contributing

## Prerequisites

- Node.js `>= 20.11` (a `.nvmrc` pins the recommended version; run `nvm use`)
- npm `>= 10`
- Docker + Docker Compose (for local Postgres, Redis, MinIO, Mailhog)

## First-time setup

```bash
# 1. Install dependencies (root installs all workspaces)
npm install

# 2. Create your local env
cp .env.example .env
#    then edit secrets (JWT_*, passwords). Generate: openssl rand -base64 48

# 3. Start local infrastructure
npm run docker:up   # or: docker compose -f docker/docker-compose.dev.yml up -d

# 4. Generate the Prisma client and apply migrations
npm run prisma:generate
npm run prisma:migrate --workspace @gep/api
npm run db:seed --workspace @gep/api

# 5. Run the apps (parallel)
npm run dev
#    web → http://localhost:3000
#    api → http://localhost:4000/api/v1   (docs: /api/docs)
```

## Everyday commands

| Command             | What it does                        |
| ------------------- | ----------------------------------- |
| `npm run dev`       | Run api + web in watch mode (Turbo) |
| `npm run build`     | Build every app/package             |
| `npm run lint`      | ESLint across the monorepo          |
| `npm run typecheck` | `tsc --noEmit` across the monorepo  |
| `npm run test`      | Unit tests                          |
| `npm run test:e2e`  | E2E tests (needs Postgres + Redis)  |
| `npm run format`    | Prettier write                      |

## Workflow

1. Branch from `develop`: `feat/<short-topic>`.
2. Make focused changes with tests.
3. Ensure `lint`, `typecheck`, `test`, `build` pass locally.
4. Open a PR using Conventional Commit titles. CI must be green.

See [`CODING_STANDARDS.md`](./CODING_STANDARDS.md) and
[`ARCHITECTURE.md`](./ARCHITECTURE.md).

# Deployment & Operations

How the Global Education Platform is built, released, and operated in
production. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the system design and
[`SECURITY.md`](./SECURITY.md) for the security model.

## 1. Build artifacts

- **API** and **web** are built into minimal, non-root, multi-stage Docker
  images (`apps/api/Dockerfile`, `apps/web/Dockerfile`, context = repo root).
- Tag images immutably per release (git SHA), push to your registry
  (`ghcr.io/gep/api`, `ghcr.io/gep/web`).

```bash
docker build -f apps/api/Dockerfile -t ghcr.io/gep/api:$SHA .
docker build -f apps/web/Dockerfile -t ghcr.io/gep/web:$SHA .
```

## 2. Environments

| Env     | Data                                                                                            | Notes                              |
| ------- | ----------------------------------------------------------------------------------------------- | ---------------------------------- |
| local   | `npm run dev:db` + `dev:redis` (no Docker) or `docker compose -f docker/docker-compose.dev.yml` | embedded PG18 + Redis              |
| CI      | GitHub Actions service containers                                                               | migrations + unit/e2e              |
| staging | managed Postgres + Redis                                                                        | mirrors prod; smoke + load tests   |
| prod    | managed Postgres + Redis + S3                                                                   | k8s (`k8s/`), HPA, TLS via ingress |

## 3. Database migrations

Migrations are the **only** way schema reaches an environment:

```bash
# CI / release (idempotent, no data loss):
npm run prisma:migrate:deploy --workspace @gep/api
```

In Kubernetes the `gep-api-migrate` Job runs `prisma migrate deploy` as a
pre-upgrade hook before new pods roll out. Never run `db push` outside dev.

## 4. Release flow

1. Merge to `main` → CI runs quality, unit, E2E (real Postgres + Redis), build.
2. Build & push images tagged with the commit SHA.
3. Apply/deploy manifests (see [`k8s/README.md`](../k8s/README.md)); the
   migration Job runs first, then a zero-downtime rolling update
   (`maxUnavailable: 0`).
4. Readiness gates (`/api/health/ready` = DB + Redis) hold traffic until pods
   are healthy; liveness (`/api/health/live`) restarts wedged pods.

## 5. Scaling

- API and web are **stateless** → scale horizontally via HPA (CPU/memory).
- Shared state: PostgreSQL (durable) + Redis (cache, queues, **distributed
  rate limiting** — enabled in prod, disabled in tests).
- Async/slow work (email, notifications) runs on BullMQ workers (in-process
  today; split into a dedicated Deployment under sustained queue load).
- Read-heavy endpoints paginate (max page size 100) and can be fronted by a CDN.

## 6. Observability

- **Metrics**: Prometheus at `/api/metrics` (default runtime + per-route HTTP
  latency/count). Scrape annotations are set on the API pods.
- **Logs**: structured pino JSON with an `x-request-id` correlation id per
  request; ship to Loki/Elastic/Datadog. Secrets are redacted.
- **Tracing**: set `OTEL_EXPORTER_OTLP_ENDPOINT` to export OTLP spans.
- **Health**: `/api/health/live` (liveness), `/api/health/ready` (readiness).

## 7. Load testing

```bash
k6 run -e BASE_URL=https://api.staging.gep.example.com load-tests/browse.k6.js
```

Thresholds: <1% error rate, p95 < 400 ms, p99 < 800 ms on the catalog path.

## 8. Deploying the web app to Vercel

The **Next.js web app is a first-class Vercel fit**; the repo is pre-configured
via `vercel.json` (monorepo build through Turborepo, native Vercel output).

> **The NestJS API cannot run on Vercel.** It holds persistent WebSocket
> connections (the `/live` socket.io gateway) and runs in-process BullMQ
> workers — neither is supported by Vercel's serverless functions. Host the API
> on a container platform (Railway, Render, Fly.io, ECS, or the provided
> Kubernetes manifests) with managed PostgreSQL + Redis, then point the web
> app at it.

**Steps:**

1. Authenticate: `vercel login` (or set `VERCEL_TOKEN` in the environment).
2. From the repo root: `vercel link` — keep **Root Directory = repository root**
   (the root `vercel.json` drives the monorepo build).
3. Set project **Environment Variables** (Production):

   | Variable               | Example                              |
   | ---------------------- | ------------------------------------ |
   | `NEXT_PUBLIC_API_URL`  | `https://api.gep.example.com/api/v1` |
   | `NEXT_PUBLIC_WS_URL`   | `wss://api.gep.example.com`          |
   | `NEXT_PUBLIC_APP_NAME` | `Global Education Platform`          |

   (Only `NEXT_PUBLIC_*` vars belong on the web app — never put API/DB secrets
   here; they are baked into the client bundle.)

4. Deploy: `vercel --prod`. Vercel runs `npm ci` then
   `npx turbo run build --filter=@gep/web...` and serves `apps/web/.next`.

CI/CD: connect the GitHub repo in Vercel for automatic Production deploys on
push to `main` (already allow-listed in `vercel.json`).

## 9. Backups & DR

- Automated Postgres snapshots (managed service) with point-in-time recovery.
- Redis is a cache/coordination layer — treat as ephemeral; queues are
  replayable. Object storage (S3) is versioned.
- Rehearse restores; keep the migration history in git as the schema source.

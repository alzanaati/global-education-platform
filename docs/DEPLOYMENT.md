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

## 8. Backups & DR

- Automated Postgres snapshots (managed service) with point-in-time recovery.
- Redis is a cache/coordination layer — treat as ephemeral; queues are
  replayable. Object storage (S3) is versioned.
- Rehearse restores; keep the migration history in git as the schema source.

# Kubernetes manifests

Production-oriented manifests for the Global Education Platform.

## Apply order

```bash
kubectl apply -f k8s/namespace.yaml
# Create the real secret (do NOT use secret.example.yaml as-is):
#   kubectl -n gep create secret generic gep-secrets --from-env-file=prod.secrets.env
kubectl apply -f k8s/config.yaml
kubectl apply -f k8s/data.yaml        # optional: self-hosted Postgres + Redis
kubectl apply -f k8s/api.yaml         # runs the migration Job, then the API + HPA
kubectl apply -f k8s/web.yaml
kubectl apply -f k8s/ingress.yaml
```

## Notes

- **Images**: build & push `ghcr.io/gep/api` and `ghcr.io/gep/web` from the
  repo Dockerfiles; pin to an immutable tag per release (not `latest`).
- **Migrations**: `gep-api-migrate` runs `prisma migrate deploy` before rollout
  (Helm pre-upgrade hook). Give it a unique name per release outside Helm.
- **Managed data**: prefer RDS/Cloud SQL + ElastiCache in production; point
  `DATABASE_URL`/`REDIS_URL` at them and skip `data.yaml`.
- **Scaling**: API and web are stateless and autoscale via HPA. BullMQ workers
  run in-process with the API today; split them into a dedicated Deployment
  (same image, a worker entrypoint) when queue load warrants isolation.
- **Observability**: pods expose Prometheus metrics at `/api/metrics`
  (annotations set for the Prometheus scrape). Ship pino JSON logs to your
  aggregator; wire `OTEL_EXPORTER_OTLP_ENDPOINT` for tracing.
- **Security**: containers run non-root, drop all capabilities, and the API
  uses a read-only root filesystem. Restrict `/api/metrics` at the ingress.

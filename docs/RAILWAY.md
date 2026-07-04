# Deploying the API to Railway

The API (NestJS + WebSockets + BullMQ workers) runs as a long-lived container.
Railway builds the existing `apps/api/Dockerfile` straight from GitHub and can
host PostgreSQL + Redis in the same project. Config lives in `railway.json`.

## One-time setup (browser — requires your account)

1. **Create an account** at <https://railway.com> (GitHub sign-in is easiest).
   The Trial/Hobby plan (~$5 credit/mo) is enough to start.
2. **New Project → Deploy from GitHub repo** → pick
   `alzanaati/global-education-platform`. Railway reads `railway.json` and
   builds `apps/api/Dockerfile`. (Cancel the first build until the DB/Redis and
   env vars below exist, or just let it fail once and redeploy.)
3. In the project, **+ New → Database → Add PostgreSQL**, then again **→ Redis**.
4. Open the **API service → Variables** and set the variables below. Use
   Railway's reference syntax (`${{ Postgres.DATABASE_URL }}`) to link plugins.

## Environment variables

**Linked from the Railway plugins** (use the reference picker):

| Variable       | Value                          |
| -------------- | ------------------------------ |
| `DATABASE_URL` | `${{ Postgres.DATABASE_URL }}` |
| `REDIS_URL`    | `${{ Redis.REDIS_URL }}`       |

**You must set:**

| Variable             | Value                                               |
| -------------------- | --------------------------------------------------- |
| `NODE_ENV`           | `production`                                        |
| `CORS_ORIGINS`       | `https://global-education-platform.vercel.app`      |
| `JWT_ACCESS_SECRET`  | a 48-byte random string — `openssl rand -base64 48` |
| `JWT_REFRESH_SECRET` | a _different_ 48-byte random string                 |

The app **auto-binds Railway's injected `PORT`** — no `API_PORT` needed. It uses
`DATABASE_URL` for both runtime and migrations, so **`DIRECT_URL` is not
required** either.

**Optional (enable a feature by setting its group):**

- Media (Cloudflare R2): `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`,
  `S3_BUCKET`, `S3_REGION=auto`, `S3_PUBLIC_URL`, `S3_FORCE_PATH_STYLE=true`.
- Live classes (LiveKit Cloud): `LIVEKIT_URL`, `LIVEKIT_API_KEY`,
  `LIVEKIT_API_SECRET`.
- Email (Resend/Postmark SMTP): `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`,
  `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_SECURE`.

Everything else (throttling, OTP TTLs, log level) has safe defaults.

## Deploy & migrate

`railway.json` sets the start command to
`npx prisma migrate deploy && node dist/main.js`, so **migrations run
automatically** on each deploy before the server starts. Redeploy the API
service after the variables are set.

- Health gate: `GET /api/health/live` (Railway healthcheck) and
  `GET /api/health/ready` (DB + Redis).
- Generate a public domain: API service → **Settings → Networking → Generate
  Domain**. Note the URL (e.g. `https://gep-api-production.up.railway.app`).

## Connect the frontend

Point Vercel at the API and redeploy the web app:

```bash
vercel env rm NEXT_PUBLIC_API_URL production
echo "https://<your-railway-domain>/api/v1" | vercel env add NEXT_PUBLIC_API_URL production
vercel env rm NEXT_PUBLIC_WS_URL production
echo "wss://<your-railway-domain>" | vercel env add NEXT_PUBLIC_WS_URL production
vercel --prod
```

## Scaling notes

- `numReplicas: 1` keeps DB migrations serialized on deploy. To scale out, move
  migrations to a one-off deploy step and raise replicas; rate limiting and
  queues already share state via Redis.
- Split the BullMQ workers into a second Railway service (same image, a worker
  entrypoint) when queue throughput needs isolation.

# syntax=docker/dockerfile:1.7
# =============================================================================
# Multi-stage build for the GEP API (NestJS). Build context = repository root.
# =============================================================================

# ---- Base: install workspace dependencies (cached on manifests) -------------
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
ENV CI=true

# Copy only manifests first for maximum layer caching.
COPY package.json package-lock.json turbo.json tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/types/package.json ./packages/types/
COPY packages/tsconfig/package.json ./packages/tsconfig/
COPY packages/eslint-config/package.json ./packages/eslint-config/
RUN npm ci

# ---- Builder: compile types + api, generate Prisma client -------------------
FROM base AS builder
WORKDIR /app
COPY . .
# `prisma generate` reads the schema only (it never connects to the database),
# but it requires the env var referenced in the datasource to be *defined*.
# Platform service variables (e.g. Railway's DATABASE_URL) are not available
# during the image build, so provide a harmless build-time placeholder. The
# real DATABASE_URL is injected at runtime and is what migrate/serve use. This
# ENV lives only in the builder stage and never reaches the runtime image.
ARG DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
ENV DATABASE_URL=$DATABASE_URL
RUN npx prisma generate --schema apps/api/prisma/schema.prisma
RUN npx turbo run build --filter=@gep/api...

# ---- Runner: minimal production image ---------------------------------------
FROM node:22-alpine AS runner
RUN apk add --no-cache openssl dumb-init
WORKDIR /app
ENV NODE_ENV=production

# Non-root runtime user.
RUN addgroup -g 1001 nodejs && adduser -u 1001 -G nodejs -S nestjs

# Copy the built monorepo (node_modules includes workspace symlinks + Prisma).
COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/packages/types/dist ./packages/types/dist
COPY --from=builder --chown=nestjs:nodejs /app/packages/types/package.json ./packages/types/package.json
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/prisma ./apps/api/prisma

USER nestjs
WORKDIR /app/apps/api
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
# Run migrations then start the server through a shell so `&&` is honored
# regardless of how the platform invokes the command. `exec` hands the process
# (and signals) to node under dumb-init for clean shutdowns.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main.js"]

# Coding Standards

These standards are enforced by ESLint, Prettier, and TypeScript in strict
mode. CI fails on any violation. When in doubt, prefer clarity over cleverness.

## 1. Language & types

- **TypeScript strict mode everywhere.** No implicit `any`. Prefer precise
  types and discriminated unions over broad ones.
- **No `any`** in application code (lint warns; treat as a review blocker).
  Use `unknown` at boundaries and narrow.
- **Shared contracts live in `@gep/types`.** Never redefine an API shape in a
  consumer; import it.
- Use `type` imports (`import type { … }`) for types — enforced by lint.

## 2. Naming

- `camelCase` for variables/functions, `PascalCase` for types/classes/React
  components, `UPPER_SNAKE_CASE` for constants and enum-like objects.
- Files: `kebab-case.ts`. Nest artifacts use suffixes: `*.controller.ts`,
  `*.service.ts`, `*.module.ts`, `*.guard.ts`, `*.dto.ts`.
- Boolean names read as predicates: `isActive`, `hasAccess`, `canPublish`.

## 3. Backend (NestJS)

- One responsibility per provider. Controllers are thin: validate → delegate →
  return. Business logic lives in services.
- All input is a **DTO** validated by `class-validator`. Never trust request
  bodies/queries directly.
- Access the database only through `PrismaService` (or a repository built on
  it). No raw SQL except vetted, parameterized performance-critical paths.
- Configuration is read only via `AppConfigService`, never `process.env`.
- Every thrown error is an `HttpException` (or maps to one); the global filter
  turns it into the canonical envelope. Do not `res.json()` directly.
- Long/async work is enqueued to a BullMQ queue and handled by a `@Processor`.

## 4. Frontend (Next.js)

- Server Components by default. Add `'use client'` only when the component
  needs state, effects, or browser APIs.
- All server-state goes through **TanStack Query**; never `useEffect` +
  `fetch` for data loading.
- Reach the API only through `apiFetch` / typed hooks in `src/features/*`.
- Styling via Tailwind utility classes and `cn()`; no inline style objects for
  themeable values (use CSS variables/tokens).
- Keep components presentational; colocate data hooks under the feature folder.

## 5. Errors & logging

- Log via the injected logger (pino), not `console.*` (lint forbids `console`
  except `warn`/`error`).
- Never log secrets, tokens, passwords, or full request bodies. Sensitive
  fields are redacted centrally — do not defeat it.
- User-facing error messages are safe and generic in production; details go to
  logs keyed by the request `traceId`.

## 6. Testing

- **Unit tests** (`*.spec.ts`) for pure logic and services (mock Prisma/Redis).
- **E2E tests** (`*.e2e-spec.ts`) exercise real HTTP against real Postgres +
  Redis (provided by CI services / docker-compose).
- A bug fix ships with a regression test. New service methods ship with tests.
- Deterministic tests only — no reliance on wall-clock, ordering, or network.

## 7. Git & reviews

- Conventional Commits: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`,
  `test:`, `perf:`, `ci:`.
- Small, focused PRs. Every PR passes `lint`, `typecheck`, `test`, `build`.
- `pre-commit` runs `lint-staged` (eslint --fix + prettier) on changed files.

## 8. Dependencies

- Justify every new dependency; prefer the platform/stdlib.
- Pin ranges conservatively; Dependabot proposes updates.
- `npm audit` runs in CI; high/critical advisories are addressed promptly.

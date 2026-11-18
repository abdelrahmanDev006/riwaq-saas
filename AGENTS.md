# Riwaq Platform - Agent Guide

## Project context

Read [docs/PRD.md](docs/PRD.md) when starting work to understand product scope, roles, payments, entitlements, plans and source ownership. Before production troubleshooting or deployment, read [docs/production-state.md](docs/production-state.md): the running release, server checkout and local source currently differ. For UI/brand changes, read [docs/brand-guidelines.md](docs/brand-guidelines.md).

## Quick Commands

| Task | Command |
|------|---------|
| Install | `npm install` |
| Dev (all) | `npm run dev` |
| Backend tests | `npm run test:backend` |
| E2E journey (production-mode HTTPS) | `npm run test:e2e` |
| Typecheck (backend) | `npm run typecheck:backend` |
| Lint (frontend) | `npm run lint` |
| Build (frontend) | `npm run build:frontend` |
| Build (backend) | `npm run build:backend` |
| Production preflight | `bash scripts/preflight.sh` |
| Restore a backup | `bash scripts/restore.sh /opt/riwaq/backups/riwaq_*.dump` |
| Prisma generate | `npm run generate:database` |
| Prisma db push | `npm run db:push -w @riwaq/database` |
| Migrate (dev) | `npm run migrate:dev -w @riwaq/database` |
| Migrate (deploy) | `npm run migrate:deploy -w @riwaq/database` |
| Migrate status | `npm run migrate:status -w @riwaq/database` |

## Dev Servers

- Frontend: http://localhost:3000
- Backend API: http://localhost:4000
- Backend health: http://localhost:4000/health
- Admin panel: http://localhost:3000/admin

## Test Setup

Backend tests use Node's built-in test runner (`node:test`) with `tsx` and `supertest`.
Tests hit a real PostgreSQL database and reset between each test via `resetDatabase()`.
A `--test-force-exit` flag ensures the runner exits after Prisma connections close.
`pretest:backend` applies pending migrations to the test DB automatically.

Test env is configured in `apps/backend/src/__tests__/env.ts` (uses `TEST_DATABASE_URL` or the local
`riwaq_test` database, sets `NODE_ENV=test`). `DATABASE_URL` is intentionally ignored so the
destructive reset can never hit a developer database.

**E2E (`npm run test:e2e`)**: boots the real app over HTTPS with `NODE_ENV=production`,
secure cookies, CSRF and Redis rate limits, against the `riwaq_e2e` database. Requires local
PostgreSQL + Redis; self-signed certs are generated under `/tmp/opencode` automatically.

## Production Runbook

- `bash scripts/preflight.sh` — read-only env/DB/migrations/Redis/email/TLS/backup checks.
  `deploy.sh` runs it before building and again after the backend starts.
- `scripts/restore.sh <dump> [storage-dir]` — guided, verified restore from a `backup.sh` archive (restores PostgreSQL database and MinIO storage files together).
- Fresh deployments must use `migrate deploy`; if a legacy DB was created with `db push`,
  baseline it with `npm run migrate:resolve -w @riwaq/database -- --applied <name>`.

## Required Services

- PostgreSQL 15+ (must be running for dev and tests)
- Node.js 20+

## Project Structure

```
apps/
  backend/     Express.js API (TypeScript)
  frontend/    Next.js 16 App Router (Turbopack)
packages/
  database/   Prisma schema + shared client
```

## Environment

Copy `.env` variables. Required for backend:
- `DATABASE_URL`
- `JWT_SECRET`
- `AWS_ACCESS_KEY_ID` / `AWS_ENDPOINT` (MinIO in dev)

Optional but recommended:
- `SENTRY_DSN` — enables Sentry error tracking (no-op if absent)
- `REDIS_URL` — required for rate-limit store in production (falls back to memory in test)
- `ALLOW_SUPER_ADMIN_BOOTSTRAP` — must be `false` in production
- `COOKIE_SECURE` — must be `true` in production
- `COOKIE_SAME_SITE` — defaults to `lax`
- `REQUIRE_2FA_FOR_SUPER_ADMIN` — when `true`, every Super Admin login requires a 6-digit code emailed to the account, with one-time backup codes issued after the first verified login

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Tests hang / don't exit | The `--test-force-exit` flag in `test:backend` handles Prisma connections. Don't remove it. |
| `Cannot find module '@riwaq/database'` | Run `npm run generate:database` first. |
| Rate limit tests fail randomly | Ensure `NODE_ENV=test` (limiter multiplies `max` by 10 only in `development`). |
| Port 3000/4000 already in use | `lsof -i :3000` / `:4000` to find stale processes, then `kill <pid>`. |
| `prisma migrate` fails with drift | `npm run migrate:resolve -w @riwaq/database -- --applied <name>` to baseline an existing DB. |
| Backend refuses to boot in production | Preflight will list it: `JWT_SECRET` < 32 chars, `COOKIE_SECURE!=true`, missing `REDIS_URL` (or set `ALLOW_MEMORY_RATE_LIMIT=true` for single-instance), or missing `CORS_ORIGIN`. |
| E2E fails with 401/403 on every call | Secure cookies require HTTPS — the E2E script handles this; don't run it over plain HTTP. |
| Frontend theme toggle missing | `ThemeProvider` wraps the app in `layout.tsx`; `ThemeToggle` imported per-page. |

## CI

GitHub Actions workflow in `.github/workflows/ci.yml`:
- **Lint & Typecheck** job
- **Backend Tests** job with PostgreSQL service container, applies migrations via `migrate:deploy`, runs the full test suite.

## Database & Storage Backup and Recovery

Run `bash backup.sh` to create a PostgreSQL dump and mirror MinIO object storage files into `/opt/riwaq/backups/`.
Automate with cron:
```
0 3 * * * /opt/riwaq/backup.sh >> /var/log/riwaq-backup.log 2>&1
```
Backups older than 30 days are automatically pruned.

To restore database and object storage together:
```bash
docker compose stop riwaq-backend
bash backup.sh  # Take a safety snapshot first
bash scripts/restore.sh /opt/riwaq/backups/riwaq_YYYYMMDD_HHMMSS.dump /opt/riwaq/backups/storage
docker compose start riwaq-backend
```

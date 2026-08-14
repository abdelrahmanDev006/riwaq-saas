# Riwaq Platform - Agent Guide

## Quick Commands

| Task | Command |
|------|---------|
| Install | `npm install` |
| Dev (all) | `npm run dev` |
| Backend tests | `npm run test:backend` |
| Typecheck (backend) | `npm run typecheck:backend` |
| Lint (frontend) | `npm run lint` |
| Build (frontend) | `npm run build:frontend` |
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

Test env is configured in `apps/backend/src/__tests__/env.ts` (loads `DATABASE_URL`, `JWT_SECRET`, sets `NODE_ENV=test`).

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

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Tests hang / don't exit | The `--test-force-exit` flag in `test:backend` handles Prisma connections. Don't remove it. |
| `Cannot find module '@riwaq/database'` | Run `npm run generate:database` first. |
| Rate limit tests fail randomly | Ensure `NODE_ENV=test` (limiter multiplies `max` by 10 only in `development`). |
| Port 3000/4000 already in use | `lsof -i :3000` / `:4000` to find stale processes, then `kill <pid>`. |
| `prisma migrate` fails with drift | `npm run migrate:resolve -w @riwaq/database -- --applied <name>` to baseline an existing DB. |
| Frontend theme toggle missing | `ThemeProvider` wraps the app in `layout.tsx`; `ThemeToggle` imported per-page. |

## CI

GitHub Actions workflow in `.github/workflows/ci.yml`:
- **Lint & Typecheck** job
- **Backend Tests** job with PostgreSQL service container, applies migrations via `migrate:deploy`, runs the full test suite.

## Database Backup

Run `bash backup.sh` to create a compressed backup in `/opt/riwaq/backups/`.
Automate with cron:
```
0 3 * * * /opt/riwaq/backup.sh >> /var/log/riwaq-backup.log 2>&1
```
Backups older than 30 days are automatically pruned.
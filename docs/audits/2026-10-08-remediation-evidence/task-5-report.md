# Task 5 incremental report

Scope: operational checks, dependency patches, deterministic test delivery, local disaster recovery, and opt-in encrypted offsite preparation. No production access, upload, push, merge, deployment, or real provider delivery.

## Baseline
- Initial current-registry audit: 33 affected packages (1 critical, 9 high, 23 moderate), increased from audit snapshot 27 as new advisories landed. JSON: task-5-audit-before.json.
- Confirmed defects: preflight `npx` and discarded exit status, fixed global container lookup, backup ignores unpause errors, DR shared mc config/occupied port and unconditional Test 8 success, test provider credentials can deliver and automatic queues cross resets.
- Read task brief, implementation plan Global Constraints, implementer prompt, test-driven-development skill. Using approved scope and no delegation.

## Incremental verification
- Shell RED: 9 of 12 assertions failed, covering container/host Prisma, npx avoidance, retained original diagnostics, missing CLI, ambiguous project backend and unpause/log failures. GREEN: 12/12.
- Email original RED discovered the chosen Resend prototype mock did not intercept the SDK: one request using an invalid **synthetic** key received HTTP 401; no email was delivered. This is a boundary failure, not clean RED evidence. Replaced boundary with global fetch denial, saved controlled RED separately (test-mode calls hit denial and reset race produced missing EmailJob errors). No copied credentials were used in this test.
- Implemented test guard before any provider construction, injectable mock-only delivery, disabled test automatic queue triggers, and tracked fire-and-forget persistence before DB resets (including notification persistence; production exceptions stay visible).
- Email GREEN: 17/17 (3 delivery isolation/queue tests + 14 existing email OTP cases), no provider network attempts.
- DR occupied-port RED nonzero; GREEN refuses port before any MinIO/client/DB action. Isolated mc configuration and retained diagnostics on failure.
- Real local PostgreSQL 15 + temporary MinIO DR: **14/14 passed**, log `task-5-real-dr.log`, successful test environment cleaned up. No unrelated dependency-driven rerun.
- Local offsite rehearsal: unconfigured exit 2, generated disposable local encryption key, encrypted/decrypted real disposable test DB schema snapshot and synthetic storage, byte-for-byte comparison, tampered ciphertext rejection. Zero remote uploads. Added completed/frozen snapshot marker so partial/unfrozen backups cannot be uploaded.
- Release shell verification: 5/5 (matching release, image mismatch, runtime mismatch, old image, degraded health).
- Dependency availability checked via primary registry `npm view --registry=https://registry.npmjs.org`: compression 1.8.2, proxy-addr 2.0.8, axios 1.20.0, source-map-js 1.2.2, brace-expansion 5.0.12, ip-address 10.7.3, Sentry 11.5.0 and Next 16.3.8. Sentry migration primary source: https://github.com/getsentry/sentry-javascript/blob/develop/MIGRATION.md . Controlled major upgrade; removed unsupported unused profiling option, explicitly disabled v11 expanded private data collection.

## Final verification and outcomes

All shell commands sourced `integration-env.sh`; Node 22.23.3, PostgreSQL 15.19 local, no real SMTP/Resend/Sentry credentials enabled. Disposable `riwaq_test` operations sequential.

| Command / covering check | Result / log |
| --- | --- |
| `bash scripts/__tests__/operations-security-test.sh` | 17/17 assertions; `task-5-shell-green.log` |
| `bash scripts/__tests__/backup-compose-smoke-test.sh` | 1/1; `task-5-backup-smoke.log` |
| `bash scripts/__tests__/dr-isolation-test.sh` | 1/1; `task-5-dr-isolation-green.log` |
| `bash scripts/__tests__/release-verification-test.sh` | 5/5; `task-5-release-test.log` |
| `bash scripts/__tests__/prisma-pending-test.sh` | 1/1 real installed CLI with temporary pending migration directory; DB migration table unchanged; `task-5-prisma-pending.log` |
| `bash scripts/__tests__/offsite-local-test.sh` | 4/4: absent destination; encrypted byte roundtrip; actual decrypted synthetic PostgreSQL table restore over newer data; tampered ciphertext refusal; `task-5-offsite.log` |
| `tsx --test --test-force-exit --test-concurrency=1 email-isolation.test.ts email-otp-auth.test.ts release-health.test.ts sentry-upgrade.test.ts` | 19/19; `task-5-final-focused.log` |
| `tsx --test --test-force-exit background-isolation.test.ts` | 1/1; no notification FK reset warnings; `task-5-background-test.log` |
| `bash scripts/__tests__/dr-restore-test.sh` | 14/14 actual PostgreSQL/MinIO drill; `task-5-real-dr.log` |
| `npm ci --registry=https://registry.npmjs.org` | exit 0; `task-5-ci-install.log`; verified **frontend workspace** resolves Next and Next lint plugin 16.3.8 after clean install |
| `npm run typecheck:backend` | exit 0; final `task-5-typecheck-final.log` |
| `npm run build:backend` | exit 0; `task-5-backend-build-final.log` |
| `npm run build:frontend` | exit 0 with actual Next 16.3.8; `task-5-frontend-build.log` |
| `npm run lint` | exit 0; 0 errors, 135 existing/updated-rule warnings; `task-5-lint.log` |
| `npm audit --omit=dev --audit-level=high` | exit 0, **0 runtime vulnerabilities**; JSON `task-5-runtime-audit.json`, text `task-5-runtime-audit.log` |
| `npm audit --json` | exit 1; **4 high development-only nodes**, 0 critical/moderate; `task-5-audit-after.json` |
| `bash -n` all operational/test shell sources; `git diff --check` | exit 0 |

### Dependency reachability / compatibility

Primary registry versions and actual installed locations recorded in `task-5-installed-versions.log`. Compatible same-major transitive patches: proxy-addr 2.0.8 (Express), source-map-js 1.2.2 (CSS tooling), brace-expansion 5.0.12 (minimatch), ip-address 10.7.3 (SOCKS). Direct patches: compression 1.8.2, axios 1.20.0, Next and Next ESLint plugin pinned 16.3.8. Sentry 8→11.5.0 deliberately tested via current type definitions and controlled mocked SDK public boundary; no live telemetry. Removed stale unused profiling option and explicitly blocked expanded private data defaults. Preflight recognizes Sentry's supported Node versions (20.19+, 22.12+, 23.2+).

Full-audit residual is exactly `@next/eslint-plugin-next → fast-glob → micromatch → braces@3.0.3`; primary advisory https://github.com/advisories/GHSA-vfj7-8cjw-p6xm . Publisher has no patched braces release at verification (registry latest 3.0.3). Only trusted repository lint glob patterns reach it; no externally supplied runtime glob patterns, and all four nodes excluded from production runtime dependency graph. Documented in `docs/RELEASE_VERIFICATION.md`; CI's runtime gate is enforced, with no blanket ignore or continue-on-error. `task-5-dev-audit-paths.log` records npm's exact development dependency path.

### Self-review and scope notes

- Added curated `.gitignore` exceptions for **all five production scripts**; no local-only script dependencies ship. Existing secret ignore rules preserved.
- Safe Compose project queries reject ambiguous services; backup/restore/preflight no longer choose global fixed container names. Unique dump temp paths and local snapshot lock prevent overwrites/collisions; existing timestamp reuse is refused.
- Verified storage output logs are retained, MinIO command failures distinguished from observed bucket change, failed resume is visible/nonzero. A successful frozen completion record is produced only after mirror verification and backend resume; offsite refuses partial/unfrozen snapshots.
- DR main script was fixed before the single real drill and passed 14/14. Subsequent backup completion-marker, unique temp-path and stronger distinction between verification command failure and changed bucket were covered by focused shell/offsite tests; controller final integrated DR gate remains scheduled. Did not rerun successful full DR solely for dependency patches.
- New email test guard is before provider construction. Explicit queue tests use injected mock-only callback; no environment switch can enable real provider delivery in test. Automatic test queue delivery disabled; background notification/email persistence drained before reset, production exceptions retained.
- Docker image/runtime identity logic verified with controlled Docker mocks plus real app health test and both native builds. No Docker image build, remote deployment, or live release claim is made.
- Offsite destination remains **UNCONFIGURED**. Local encryption/restore rehearsal is not offsite redundancy; no remote upload, account provisioning or production access occurred.
- Existing lint warnings and development-only unpatched braces advisory are documented limitations; runtime audit clean.
- Parent-owned plan clarification `docs/superpowers/plans/2026-10-07-production-hardening.md` deliberately left unstaged/uncommitted.

## Changed paths

- `.gitignore`, `.github/workflows/ci.yml`
- `apps/backend/Dockerfile`, `apps/frontend/Dockerfile`, `docker-compose.yml`, `deploy.sh`
- `package.json`, `apps/backend/package.json`, `apps/frontend/package.json`, generated `package-lock.json`
- `backup.sh`, `scripts/preflight.sh`, `scripts/restore.sh`, new `scripts/compose-container.sh`, `scripts/prisma-status.cjs`, `scripts/release-verify.sh`, `scripts/offsite-backup.sh`, `scripts/offsite-verify.sh`
- Existing shell checks `scripts/__tests__/backup-compose-smoke-test.sh`, `scripts/__tests__/dr-restore-test.sh`; new operations, DR isolation, exact Prisma pending, release and offsite local shell tests
- `apps/backend/src/app.ts`, `utils/email.ts`, `utils/notification.ts`, `utils/sentry.ts`, new `utils/backgroundTasks.ts`, test reset helper `__tests__/setup.ts`; new email/background/health/Sentry focused tests
- `docs/OFFSITE_BACKUP.md`, `docs/RELEASE_VERIFICATION.md`

No unrelated Task 1–4 code was reverted. Parent-owned plan amendment excluded from staging.

## Commit

`cb429a2` — fix(operations): pin release checks and harden backup recovery. Final staged whitespace gate passed; only parent-owned plan amendment remains dirty. CI encrypted rehearsal explicitly receives the disposable PostgreSQL service password.

# Consolidated final fix wave

Base: 36f85ce. Final review, task 1/5 contracts, plan Global Constraints and implementer prompt read. Systematic debugging and TDD applied; no delegation. Work in progress.

## Root causes and design
- R1: legacy JWT has no factor assurance and opaque refresh rows renew any live role. Add automatic assurance cutoff to both credentials; bind sessions to live role/tenant version (database trigger handles every role mutation, including out-of-band authorized changes). Preserve ordinary legacy sessions only while their context is unchanged.
- R2: deploy builds mutable checkout while labeling HEAD. Require clean tracked/nonignored inputs before side effects and build from git archive snapshot; keep original Compose project/runtime environment.
- R3/R4: dedicated layout only branches for PIN and autosubmits/truncates six characters. Add explicit email/backup factor state and manual 6–32 PIN submission.
- Notification diagnostics: payment notification chains start with untracked asynchronous DB reads and register only the final insert, after drain can return. Track the entire producing chain while retaining catch/reporting.

## Evidence so far
All commands first source `.superpowers/sdd/2026-10-07-production-hardening/integration-env.sh` (isolated DB, Node22, external provider settings blank).
- R1 RED: `node_modules/.bin/tsx --test --test-force-exit --test-concurrency=1 apps/backend/src/__tests__/session-assurance.test.ts`: 10 tests, 7 expected failures (old admin access/refresh accepted, role reuse and unverified/stale issuance). Log `final-fix-auth-red.log`.
- R1 GREEN: same runner with session-assurance, super-admin-login-factors, email-otp-auth, admin-cookie-auth: 61/61, 4 suites. Log `final-fix-auth-green.log`. Additive migration applied with `npm run pretest:backend`, client regenerated. No production DB touched.
- R2 RED: `bash scripts/__tests__/release-source-test.sh`: deploy did not reject dirty source before setup. GREEN: 4 checks pass (deploy guard, untracked/staged refusal, immutable archive excluding ignored secrets/diagnostics). Logs `final-fix-source-{red,green}.log`.
- M1 RED/GREEN: `bash scripts/__tests__/release-verification-test.sh`: HTTP accepted initially; now 6 checks pass and HTTP rejected before Docker/curl lookup. Logs `final-fix-release-{red,green}.log`.
- R3/R4 RED/GREEN: from apps/frontend, `../../node_modules/.bin/tsx --test src/components/AdminLogin.test.tsx`: 6 expected failures then 6/6 pass. Real React/JSDOM, mocked API boundary only; captures reload attempts. Logs `final-fix-ui-{red,green}.log`.
- Background RED: same backend runner on payment-background.test.ts: draining completed while recipient query was held; assertion `true !== false`. Log `final-fix-background-red.log`. Initial query result is real DB data delayed by test; no exceptions suppressed. GREEN in progress.

## Assurance implementation
Additive `User.sessionVersion` defaults0; role/tenant-change trigger increments it for every DB writer. Nullable refresh `sessionVersion` and `adminFactorVersion` leave legacy rows unassured. JWT carries corresponding signed claims. SUPER_ADMIN requires factorVersion1 plus an explicit context version; ordinary legacy sessions are accepted only at live version0. Middleware reads authoritative user fields each request; no cache can hide role/version/tenant/suspension changes. Session issuance and both refresh controllers lock the live user row before validating/minting; only completed PIN/email/backup handlers explicitly request privileged assurance. No old credential is blessed or real PIN changed.

## Final implementation and validation
- R1 complete: access + both refresh routes enforce assurance/context, shared issuer refuses missing admin factor or a stale live role/context. Optional middleware also withholds old privileged identity. Verified PIN/email/backup rotations stay valid; unchanged teacher/student legacy sessions survive; tenant/role changes and restoration invalidate both old and newly assured credentials. Refresh failures retain audit events. New schema is additive and never changes passwords/PIN hashes or blesses old sessions.
- R2 complete: dirty source gate runs before setup/Docker; archive source is pinned to saved full commit; both contexts explicitly use it; source metadata is reassigned after environment loading to avoid stale `.env` labels. Original APP_DIR anchors Compose name and runtime env resolution. Tracked service config comes from the snapshot; local service overrides are deliberately excluded and documented.
- R3/R4 complete: explicit credential/PIN/email/backup-save states; distinct endpoints, complete manual PIN6–32 entry, code or backup input, safe resend replacement/cooldown/error handling, busy guards and accessible factor labels/errors. Session payload is validated before storage/reload. Issued backup codes are shown for saving before navigation.
- M1/M2 complete: HTTPS required before lookup, curl restricted to HTTPS. Request copy now describes manual review and post-approval content access, ticket submission availability, and actual session/access/factor controls on admin login.
- Background race complete: all seven payment notification producer chains are tracked from their initial DB queries; existing downstream persistence tracking/drain catches the eventual inserts. Production insert errors remain reported; outer producer failures are now logged instead of swallowed.

Final commands (all source integration-env first):
1. `node_modules/.bin/tsx --test --test-force-exit --test-concurrency=1 apps/backend/src/__tests__/payment-background.test.ts apps/backend/src/__tests__/background-isolation.test.ts`: **2/2 pass**, `final-fix-background-green.log`.
2. `node_modules/.bin/tsx --test --test-force-exit --test-concurrency=1 apps/backend/src/__tests__/session-assurance.test.ts apps/backend/src/__tests__/auth.test.ts apps/backend/src/__tests__/authorization.test.ts apps/backend/src/__tests__/audit-log.test.ts`: **39/39 pass, 4 suites**, `final-fix-backend-covering.log`. No `Notification_tenantId_fkey` or notification error diagnostics; this covers the original audit/authorization cases from final-review evidence.
3. Final assurance-only rerun after final audit logging and longer configured PIN regression: same runner on `session-assurance.test.ts`: **15/15 pass, 1 suite**, `final-fix-assurance-final.log`. Includes real stored bcrypt14-character PIN and both email/backup rotations, optional middleware and context restoration.
4. `npm run typecheck:backend`: **exit0**, regenerated Prisma client, `final-fix-backend-typecheck.log`.
5. From apps/frontend: `../../node_modules/.bin/tsc --noEmit`: **exit0**, `final-fix-frontend-typecheck.log`.
6. From apps/frontend: `../../node_modules/.bin/tsx --test src/components/AdminLogin.test.tsx src/components/RefundRequests.test.tsx src/components/marketing/PublicClaims.test.tsx src/components/AuthAccessibility.test.tsx`: **32/32 pass**, `final-fix-ui-covering.log`.
7. From apps/frontend: `../../node_modules/.bin/eslint src/app/admin/layout.tsx 'src/app/[tenant]/requests/page.tsx' src/components/AdminLogin.test.tsx`: **exit0, 0 errors, 4 existing unused-icon warnings**, `final-fix-lint.log`.
8. `bash -n deploy.sh scripts/release-source.sh scripts/release-verify.sh scripts/__tests__/release-source-test.sh scripts/__tests__/release-verification-test.sh`: **exit0**. Final `bash scripts/__tests__/release-source-test.sh`: **4/4**; `bash scripts/__tests__/release-verification-test.sh`: **6/6**. Logs `final-fix-source-green.log`, `final-fix-release-green.log`.
9. `git diff --check`: **exit0**.

## Self-review, boundaries and remaining root work
Reviewed all changed source and tests against R1–R4/M1–M2. Found and corrected stale build metadata potentially loaded from `.env` after initial source capture. Shared authentication now performs one authoritative DB user lookup per request, replacing the prior30s context cache; this deliberately trades some request cost for immediate role/session-context enforcement. Existing controller/layout files are large, so edits retain their structure rather than introducing an unrelated refactor. New tests add16 backend cases and6 UI cases relative to base.

Runbook documents migration deploy (required for trigger), automatic admin logout, ordinary legacy compatibility, account-specific owner recovery for old short DB PINs, and why rollback/old serving instances can reopen the gap. No production credential rewrite, reset, provider call, upload, deployment, push or merge was performed. Native Docker builds/runtime remain unverified in this workspace. Root owns the affected final full integration/build/E2E gates; this worker did not duplicate the full backend or full UI suite. Existing unrelated lint warnings are not hidden.

## Changed paths
- `.gitignore`
- `apps/backend/src/controllers/admin.controller.ts`
- `apps/backend/src/controllers/auth.controller.ts`
- `apps/backend/src/controllers/payment.controller.ts`
- `apps/backend/src/controllers/twoFactor.controller.ts`
- `apps/backend/src/middlewares/auth.middleware.ts`
- `apps/backend/src/utils/authTokens.ts`
- `apps/backend/src/__tests__/session-assurance.test.ts`
- `apps/backend/src/__tests__/payment-background.test.ts`
- `apps/frontend/src/app/admin/layout.tsx`
- `apps/frontend/src/app/[tenant]/requests/page.tsx`
- `apps/frontend/src/components/AdminLogin.test.tsx`
- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20261008130000_session_assurance/migration.sql`
- `deploy.sh`
- `docker-compose.yml`
- `docs/RELEASE_VERIFICATION.md`
- `scripts/release-source.sh`
- `scripts/release-verify.sh`
- `scripts/__tests__/release-source-test.sh`
- `scripts/__tests__/release-verification-test.sh`

## Commit and final checkout verification
Commit: `6ae22ff` — `fix: close privileged session rollout and release provenance gaps` (21 wave paths). Final tracked checkout clean.

Post-commit local provenance check: invoked release-source.sh into a Python TemporaryDirectory; returned SHA equals HEAD and archived authTokens.ts Git blob equals the committed blob. `.env`, `.superpowers`, and node_modules are absent from the archive. **PASS**, `final-fix-actual-snapshot.log`; scoped disposable archive cleaned up on exit. No Docker operation involved. Initial shell cleanup was rejected by automatic approval review (rm -rf pattern); scoped TemporaryDirectory cleanup was accepted.

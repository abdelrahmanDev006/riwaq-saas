# Integrated final review — 6f99763..36f85ce

Status: complete — changes requested. Read-only review; only this ignored review artifact is written. No tests, source changes, Git mutations, production access, or delegation.

## Scope and evidence

Read the audit acceptance criteria, implementation plan, progress ledger and supplied task reviews; inspected auth/factor and refund source hunks plus current refresh/authentication and payment approval contracts. Supplied root evidence: backend385/385, UI128/128, typecheck/both builds pass, lint0errors135warnings. Root owns remaining E2E/shell/DR/browser validation. Native Docker and live release/offsite destination verification remain unavailable/pending. Lockfile metadata will be assessed using manifests plus recorded npmci/version/audit evidence.

## Important findings

### R1 — Important/P1: pre-fix privileged sessions survive the factor remediation

`apps/backend/src/controllers/auth.controller.ts:708-785` and `apps/backend/src/controllers/admin.controller.ts:444-505` accept existing active refresh records and rotate them into fresh SUPER_ADMIN access/refresh tokens with no evidence that a factor was completed. `apps/backend/src/utils/authTokens.ts:27-49` and `apps/backend/src/middlewares/auth.middleware.ts:31-85` still accept the old access-token shape/signing key. The historical S1 bypass explicitly issued both token types; refreshing extends expiry anew, so waiting for the initial refresh expiry does not close that path. The new challenge format invalidates old challenges only. Neither the release runbook nor deployment steps require pre-fix privileged session revocation/key cutoff.

Impact: deploying the new login routes does not terminate a privileged session established with only a password through the audited vulnerable path. No compromise is asserted; this is a concrete rollout gap in closing S1. Add a tested cutoff for legacy privileged access and refresh sessions, or a mandatory, executable rollout procedure that revokes privileged refresh tokens and invalidates outstanding access tokens before reopening the service. Do not describe S1 as fully remediated in production without that step.


### R2 — Important/P1: release identity labels do not establish the built source revision

`deploy.sh:449-451` labels the build with `git rev-parse HEAD` and then builds the working-directory context. There is no clean-tree/build-input check or immutable source snapshot in the script. `apps/backend/Dockerfile:10` and `apps/frontend/Dockerfile:12` COPY working-directory application files. Consequently a local source modification (the precise O1 failure mode) or untracked application source is built under the unchanged commit label. `scripts/release-verify.sh:12-26` then accepts those self-consistent labels/runtime values as an exact release match.

Impact: two images with different source can both successfully verify against the same expected SHA, so the new release mechanism does not yet satisfy O1's known-content release acceptance criterion. Build from an immutable tracked snapshot or reject modified/untracked build inputs before building; cover changed tracked source and untracked source as failing provenance cases. A content digest verified against the release manifest is another valid approach.

### R3 — Important/P2: the dedicated admin UI cannot complete the required email factor

`apps/frontend/src/app/admin/layout.tsx:148-166` handles `requiresPin` only. When `/admin/login` returns the email-factor challenge (`apps/backend/src/controllers/admin.controller.ts:154-159`) under `REQUIRE_2FA_FOR_SUPER_ADMIN=true`, the UI falls through to the successful-session branch, stores `JSON.stringify(undefined)` as the user and reloads without displaying OTP or backup-code entry. Its only factor submission method calls `/admin/verify-pin`, which the fix correctly rejects for an email challenge. The generic AuthForm supports email challenges but is not used by this dedicated admin screen.

Impact: the secure email policy is implemented in the API, yet legitimate super admins using the dedicated admin login page cannot finish login when that policy is enabled. Task1 explicitly includes preserving supported required-factor flows and frontend adjustment when needed. Handle the email response and verify/resend through the existing 2FA endpoints (or reuse the existing factor UI with preserved audience/challenge); cover no session/reload before verification and successful email/backup completion.

### R4 — Important/P2: a valid longer PIN cannot be entered at dedicated admin login

`apps/frontend/src/app/admin/layout.tsx:482` still sets `maxLength={6}`, and `:203-207` submits as soon as six characters are entered. The changed `LoginProtectionCard.tsx:52` and `admin.controller.ts:380` allow 6–32 characters, as the plan explicitly requires. An administrator can successfully save a 7–32-character PIN but cannot type/paste the full value when logging in; the six-character prefix instead records a failed attempt.

Fix the login field/validation to support the same 6–32-character range and submit only the user's complete value (not automatically at six). Cover a configured PIN longer than six, plus the normal six-character flow. This issue concerns the existing dedicated screen integrated with the new validation, not the server's strong-PIN check.

## Minor findings for the consolidated fix wave

### M1 — Minor/P3: release verification accepts insecure health URLs

`scripts/release-verify.sh:8` checks only nonemptiness despite requiring an HTTPS URL in its own message and promising trust-store TLS verification in `docs/RELEASE_VERIFICATION.md:11`. Line23 consequently accepts an ordinary HTTP health result. The current deploy caller supplies HTTPS, so the standard path is not affected. Reject non-HTTPS input before any external lookup (and ideally constrain curl to HTTPS), with a focused HTTP-rejection regression.

### M2 — Minor/P3: residual user-facing guarantees conflict with the factual policy copy

- `apps/frontend/src/app/[tenant]/requests/page.tsx:516` promises receipt review/account activation within minutes, but approval is manual and no response deadline is implemented or supplied. Replace with review pending and content activation after approval; the account already exists.
- `apps/frontend/src/app/[tenant]/requests/page.tsx:550` says the support *team is ready at any time*, which reads as continuous staffed availability. The link supports submitting a ticket at any time; describe that action rather than team availability. This is not a finding against 24-hour ticket submission.
- `apps/frontend/src/app/admin/layout.tsx:292` and `:341` promise highest encryption standards/an active sovereign encryption system. These lines are on the unauthenticated admin login branch (`:236-238`), rather than restricted to authenticated admins. No such distinct encryption capability was established by this change. Use the actual session/access/factor controls without an encryption guarantee.

These are small residual editorial corrections to U3/Task6, not claims that TLS is absent or that users have already been misled.

## Confirmed strengths and cross-module assessment

- Factor purpose/audience/nonce binding prevents PIN/email substitution and legacy unbound challenge acceptance. Conditional challenge consumption and current lockout predicates guard valid-factor issuance; the shared row-locked failure update serializes counter changes and avoids clobbering replacement challenges. Ordinary student/teacher flows stay unchanged. Read current factor handlers and helper plus the supplied concurrency re-review/regression evidence.
- Manual and signed Paymob reversals share a guarded APPROVED-to-REFUNDED transition inside a serializable transaction with bounded conflict retries. Coupon reversal happens once; course coverage requires `lessonId: null`; lesson reversal changes only lesson enrollment. Existing course coverage, other approved receipts and independent lesson purchases retain the correct scope. Payment approval also uses Serializable. No external money-transfer side effect occurs inside retries. Historical/ambiguous entitlements are not silently repaired.
- Account suspension changes the user flag only and invalidates its cache; UI status/filter/counts use that flag. Lesson purchasers can interact only within lesson coverage. Refund list/request/review routes enforce tenant, own-student or manage_payments scope and continue through teacher expiry/downgrade. Listing pagination and reason bounds are checked; modal failures remain visible and retryable.
- Effective ULTRA trial limits require TRIAL status and `now < trialEndsAt`; actual billing plan remains FREE. Existing controllers' direct feature gates now use the common resolver. Current teacher feature gates were removed from existing student quiz/video consumption, while tenant/deletion/purchase checks remain. Route inventory separates staff content mutations from student learning, payment/refund resolution, renewal, account maintenance and support. Course revenue excludes teacher subscription expenses.
- Dedicated receipts/refunds routes keep payment resolution reachable when DashboardGuard closes normal dashboard pages. Authentication labels/autocomplete/error associations and the arbitrary-ReactNode PageHeader wrapper are corrected. Public/tenant policy routes use the shared versioned content and proper root allowlist. They disclose manual payments, separate return of funds, actual data use and pending owner particulars without simulated consent storage.
- Compose lookup is project-scoped and rejects ambiguity. Exact installed Prisma/lockfile verification avoids npx downloads and preserves exit diagnostics. Backup cleanup surfaces unpause failure and withholds completion; storage mirror failures retain private diagnostics; DR isolates MinIO config and refuses an occupied port. Encrypted offsite preparation requires successful frozen completion and validates ciphertext readback; local recovery extraction checks unsafe members and inventory. No destination means explicit UNCONFIGURED.
- Dependency manifests, override hunks and relevant lock evidence agree with clean npmci and actual installed versions (Next/plugin16.3.8, Axios1.20.0, Sentry11.5.0, compression1.8.2, proxy-addr2.0.8, source-map-js1.2.2, brace-expansion5.0.12, ip-address10.7.3). Runtime audit is0; CI now gates high/critical runtime findings. Sentry's expanded data-collection defaults are explicitly disabled. Four high full-audit nodes remain in the development-only braces/micromatch/fast-glob/Next-lint chain; the saved advisory/graph and runbook document the current exposure and lack of a compatible fix, rather than hiding it with a runtime exception.

## Ledger rulings and deferred-minor triage

- Isolated snapshot/preservation, bounded ULTRA trial, focused-per-task/final-integrated tests and explicit money/account/support exceptions are consistent with the accepted plan and reviewed implementation.
- Primary review of Task2 after reviewer usage rejection is no longer the only review basis: this final pass read the transaction helper, changed controllers, surrounding approval/access contracts and regression source/evidence independently.
- Destination preparation without upload is appropriate; offsite retention, destination independence, key recovery and real offsite restoration remain owner/infrastructure gates, not completed capabilities.
- Student refund eligibility scans only the student's scoped paginated refund history. It is correct for current server ownership/duplicate enforcement but scales with history length. Keep this nonblocking limitation documented; projecting existing refund state on each owned receipt is a later optimization, not a release acceptance failure.
- Task5 prevents test provider initialization/delivery and drains tracked persistence, addressing the copied-provider/outbound-mail risk. Final backend evidence still contains two `Notification_tenantId_fkey` diagnostic failures at log lines280 and493. Thus do not describe the suite as log-clean or every background reset race as solved; no assertion failure/outbound delivery follows from those logs. MockTimers experimental output and135lintwarnings remain nonblocking recorded debt; two transitive npmci deprecations remain.
- The release HTTPS and residual copy minors are explicitly retained as M1/M2 above, not silently dropped. Auth PIN policy changes also require an owner-controlled recovery approach for preexisting short PINs; do not silently rewrite real credentials.

## Evidence and limits

Read source hunks from the supplied whole-branch package via the equivalent fixed git range, plus named surrounding contracts; recovered relevant sections after tool output truncation. Inspected the audit, plan, every ledger ruling/deferred item, task reports/reviews, current root backend/UI log summaries, npmci/installed-version/runtime-audit/full-audit/dependency-path evidence and focused regression source. Did not rederive repetitive lock metadata or run tests.

Recorded root gate: backend385/385 across73suites, UI128/128, backend typecheck and both builds passed; lint0errors135warnings. Task-specific records include auth81, refund17+compat6, entitlements13/covering74, UI97 plus receipt-modal13, operations20backend/29shell/14DR, public44. These counts describe reported/inspected executions; this review added no execution evidence. Root is completing E2E, shell, finalDR and browser. The initial E2E schema failure was local environmental setup, not proof of an app regression; it is not counted as a passing E2E run here.

Native Docker image builds and actual deployed source/image identity were not verified. Controlled release mocks do not replace those. No live data or historical entitlement repair, gateway transaction, offsite destination upload, owner legal approval, or production deployment was performed. Release candidate readiness and deployed production readiness must remain separate.

## Final assessment

**Ready to merge/release candidate? With fixes.** Four Important findings (R1–R4) remain: privileged-session rollout closure, trustworthy source provenance, email-factor admin UI, and full supported PIN entry. M1/M2 are small correctness/editorial follow-ups suitable for the same consolidated wave. No additional Critical issue found in the reviewed integrated refund/trial/freeze/backup changes. After the fixes, run focused regression/covering checks and review the fix diff; retain the root-owned pending gates and external limits before claiming final readiness.

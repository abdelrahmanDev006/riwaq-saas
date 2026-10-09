# Riwaq Production Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Resolve the code defects in the 2026-10-07 audit, implement the already requested subscription policy, and produce a verified release candidate with explicit remaining infrastructure requirements.

**Architecture:** Harden the existing Express routes and shared policy helpers rather than replacing the application. Keep account suspension separate from content entitlement; distinguish course purchases from lesson purchases. Expose refund review through scoped existing payment APIs and reusable frontend components.

**Tech Stack:** Express, TypeScript, Prisma, PostgreSQL 15, Next.js 16, React, node:test, supertest, shell.

**Spec:** `docs/audits/2026-10-07-riwaq-platform-audit.md`, especially the acceptance criteria. The user's subsequent request to fix these problems and continue authorizes this implementation.

## Global Constraints

- Preserve all audited preexisting changes; implement in this isolated worktree on `codex/production-hardening`.
- No production data resets, credentials printed, live financial transactions, push, merge, or deployment in implementation tasks.
- PostgreSQL 15+ and Node.js 20+; final validation should use Node 22 where available.
- Tests must first expose the defective behavior and then pass with the change. Use real local DB integration for authorization/financial decisions; mock only external delivery/gateways.
- Run destructive tests sequentially against `riwaq_test` only, never production. Controller owns environment and test scheduling.
- Seven-day trial offers ULTRA feature entitlements with existing ULTRA resource limits; billing plan remains FREE/TRIAL. Entitlements end at the trial deadline.
- At billing deadline: close new registrations and purchases. Admin edits close after the existing three-day grace period. Existing enrolled students retain their purchased content and quizzes even after expiry or a plan downgrade.
- Existing receipts and refund requests remain resolvable after expiry. Manual refund approval records approval/access revocation; it does not promise automatic money transfer.
- Tenant ownership and staff permission must be enforced on the server, never just in UI.
- Focused covering tests per task, full backend/UI/API E2E/build/lint/DR gates once after integration. No task reruns the whole suite solely to repeat prior evidence.
- Each worker reads only its brief, commits only its task, writes RED/GREEN evidence and changed paths to its report, and never spawns another agent.

## Task 1: Enforce super-admin login factors across all authentication paths

**Files:** existing `apps/backend/src/controllers/{auth,admin,google}.controller.ts`, `apps/backend/src/utils/{authTokens,loginOtp}.ts`, auth routes/middleware as required, targeted auth tests; admin PIN-setting validation and profile UI minimum; frontend AuthForm/admin login only if required for the hardened flow.

**Interfaces:** Preserve student/teacher session responses. For super-admin generic login, safely require the dedicated admin login flow or return a supported factor challenge; never issue a password-only session. Login challenge must encode/bind audience and factor purpose. Email-factor configuration must not accept PIN verification as a substitute. Preserve valid PIN-only dedicated admin login when email 2FA is disabled and a strong PIN is configured. PIN setting and login validation must agree on a minimum of six characters, preserving the existing format and upper bound; do not change real credentials.

- [ ] Write integration regressions for generic password login with configured PIN and email 2FA disabled; verify no usable session/refresh cookie/access token. Add email challenge presented to PIN endpoint, stale/reused challenge, valid required factor and ordinary student/teacher login cases. Check other session-issuing paths such as Google/email confirmation.
- [ ] Run focused tests on the original code and save the expected assertion failures.
- [ ] Harden challenge purpose checks and session issuance; fail closed where privileged login lacks its configured factor. Reuse existing session/token primitives.
- [ ] Rerun focused auth tests and backend typecheck; commit and report evidence. Example behavior assertions:
```ts
assert.equal(passwordOnly.body.token, undefined);
assert.equal(pinUsingEmailChallenge.status, 401);
assert.equal(validFactor.status, 200);
```

## Task 2: Correct refund entitlements, account suspension, and refund listing

**Files:** `apps/backend/src/controllers/{payment,student,interaction}.controller.ts`, `apps/backend/src/routes/payment.routes.ts`, optional focused `utils/paymentEntitlements.ts`, integration tests such as `refund-entitlements.test.ts`.

**Interfaces:** Add `GET /api/v1/payments/refunds?status=PENDING&page=1&limit=20`, returning `{ refunds, pagination: { page, limit, total, totalPages } }`. Each refund has id, amount, reason, status, receiptId, reviewedAt, createdAt, and a scoped receipt projection with id, studentId, lessonId, courseId, course/lesson titles, and student firstName/lastName/studentCode. Student sees only own receipts; staff needs `manage_payments`; all queries include tenantId. Reject malformed status/page/limit or clamp bounds using existing conventions. Existing request/approve/reject paths remain stable.

- [ ] Add real-DB regressions for lesson refund revocation, full-course refund with a separate purchased lesson, preserving a second valid course/lesson purchase, suspend/reactivate after refund, comment/like for a lesson purchaser, and list tenant/user/permission isolation. Fixtures use setup.ts exports `prisma`, `resetDatabase`, `seedTestData`, `createAgent`, `login`.
- [ ] Run these regressions RED and preserve the failing cases.
- [ ] Share one transaction-safe reversal helper where practical for manual and Paymob reversals. Course coverage requires `lessonId: null`; lesson coverage affects only the lesson. Keep updates idempotent and concurrent review safe.
- [ ] Toggle `user.isSuspended` without blanket reactivation of historical enrollments. Existing access gates already check suspended users; verify behavior. Do not migrate or silently reactivate ambiguous historical records.
- [ ] Allow active lesson purchasers to write interactions for their own lesson. List/refund operations for existing purchases must survive subscription expiration/downgrade; require owned APPROVED receipt and existing permission checks.
- [ ] Implement the list contract, validate reason length, make manual approval text accurate, then GREEN/typecheck/commit/report. Essential assertions:
```ts
assert.equal(afterLessonRefund.status, 403);
assert.equal(unboughtLessonAfterCourseRefund.status, 403);
assert.equal(boughtLessonAfterCourseRefund.status, 200);
assert.equal(afterReactivation.status, 403);
assert.ok(studentRefunds.body.refunds.every((r: { receipt: { studentId: string } }) => r.receipt.studentId === studentId));
```

## Task 3: Trial entitlements, mutation freeze, quiz ownership, and legacy student access

**Files:** `apps/backend/src/config/plans.ts`, `utils/subscriptionHealth.ts`, tenant middleware, existing feature-gated controllers/routes, `controllers/{auth,quiz,lesson,tenant}.controller.ts`, targeted tests. Frontend subscription/plan consumers only where necessary to expose the effective trial limits correctly.

**Interfaces:** Produce shared `getTenantEntitlements(tenantId: string)` (or equivalent named helper) returning current effective limits and whether the trial is active. Compute ULTRA trial features only before trialEndsAt and with TRIAL status; keep actual billing state separate. Reuse it for feature gates and limits instead of direct tenant.plan checks. Student consumption of an existing quiz or YouTube lesson depends on ownership/enrollment rather than the current teacher creation feature gate.

- [ ] Add RED integration tests: all feature flags available during live trial and absent after its exact deadline; FREE ACTIVE has ordinary FREE limits; expired teacher quiz/attachment/grading/uploads/settings/course mutations denied; existing active student retains quiz/video after expiry and downgrade; foreign/deleted lesson quiz write denied with zero rows created.
- [ ] Introduce effective trial entitlements; update all existing plan-gated creation operations consistently. Preserve limits for paid subscriptions.
- [ ] Resolve lesson ownership including nondeleted module/course before quiz creation inside the protected write flow. Add DB relational constraint only if necessary and safe; an ownership check alone is sufficient for this task's API contract.
- [ ] Inventory every tenant staff mutation and apply `enforceActiveSubscription` to frozen edits. Keep renewal, payment resolution, support, own account maintenance and student consumption exceptions explicit. Do not freeze enrolled student quiz submissions/comments/progress.
- [ ] Remove paid-content consumption checks against current plan; retain purchase, suspension, soft deletion and tenant checks. Keep paid feature checks on new creation.
- [ ] Correct teacher dashboard revenue: `totalRevenue` includes approved student receipts only, never SubscriptionPayment expenses.
- [ ] Update conflicting tests intentionally with entitlement-based assertions, run covering suites GREEN/typecheck, commit/report. Exact checks:
```ts
assert.equal(frozenQuizSave.status, 403);
assert.equal(foreignLessonWrite.status, 404);
assert.equal(enrolledQuizAfterDowngrade.status, 200);
assert.equal(stats.body.stats.totalRevenue, 100);
```

## Task 4: Complete refund UI and repair accessibility/hydration

**Files:** student requests page, new `components/RefundRequests.tsx` and tests, teacher dashboard/refund route and dedicated `/dashboard/receipts` route with shared pending-receipt review component, students page and Sidebar/DashboardGuard; `components/AuthForm.tsx`, `components/ui/PageHeader.tsx`, relevant tests. Read bundled Next.js documentation required by frontend AGENTS.md before changes.

**Interfaces:** Consume Task 2 refund list contract and existing request/approve/reject endpoints. Student can request for owned approved receipt, track pending/approved/rejected requests and see REFUNDED receipts. Staff with manage_payments sees review list and reason/amount/content/student with approve/reject feedback. Integrate navigation following existing role/permission rules. Extract/reuse existing dashboard pending-receipt review into `/dashboard/receipts` so prior payments remain resolvable when frozen. Point navigation to that route and remove the broad frozen `/dashboard` exception after extraction, retaining subscription, receipts, refunds, support descendants and own account settings. Preserve ordinary dashboard summaries and avoid duplicate review markup.

- [ ] Add meaningful component behavioral tests for owned approved receipt action, pending disables duplicate request, reviewed status display, manual transfer wording and API failure feedback. Add tests for programmatic field labels and valid description wrapper where feasible using the existing renderer/DOM harness.
- [ ] Observe RED before implementing. Read existing UI primitives and use consistent dialogs/status/loading/error patterns; no bespoke design system.
- [ ] Implement request/review UI with bounded reason input, submit busy guard, paginated list, refresh after success and accessible error/status feedback. Clearly distinguish approval from actual manual transfer; never imply a charge/refund was sent automatically.
- [ ] Correct student account status filters/counts/actions to use user.isSuspended only, never derive account suspension from an individual suspended enrollment. Add stable input ids and htmlFor/aria-describedby/autocomplete where appropriate. Render PageHeader description in a container compatible with arbitrary ReactNode instead of invalid p/div nesting.
- [ ] Run UI tests/lint/build, verify teacher/student paths in local browser when controller schedules it, commit/report.

## Task 5: Fix deployment diagnostics, dependencies, and backup reliability

**Files:** scripts/preflight.sh, backup.sh, deploy.sh, docker-compose/Dockerfiles as needed, DR/smoke tests, package.json/lockfiles, `.github/workflows/ci.yml`, new optional offsite backup script/config/runbook, release verification script.

**Interfaces:** preflight uses the exact installed release Prisma, preferably the running backend compose service; host fallback must use pinned local executable without npx downloading. Preserve useful original errors. Release metadata must expose a safe commit/build identifier and allow checking image/runtime match without secrets. Offsite setup consumes explicit destination and credential environment settings; if destination is absent it must report unconfigured, never falsely claim redundancy.

- [ ] Add shell regressions RED for host incompatible Prisma with healthy container migrations, real pending migration failure, missing exact Prisma, diagnostics preservation, failed/concurrent storage mirror reporting with retained logs, and failure to unpause the backend after backup. Use mocks for Docker/remote services.
- [ ] Implement container-aware Prisma check and version/health metadata; repair unsafe assumptions about fixed container names in scripts where found. Ensure clone/release evidence links tracked correctly.
- [ ] Update vulnerable dependencies to patched compatible releases from their primary registry; first establish current audit failure, then run audit again and document residual reachable findings. Do not use npm audit fix --force. Make CI gate actionable high/critical runtime issues with documented exceptions only if justified.
- [ ] Isolate DR MinIO client configuration with MC_CONFIG_DIR under the disposable TEST_DIR and refuse an already occupied temporary MinIO port. Make backend resume failures visible with a nonzero backup exit. Make test email delivery deterministic and prevent copied development provider credentials from triggering outbound deliveries during NODE_ENV=test; retain explicit queue/provider tests. Make DR Test 8 deterministic about its unfrozen warning/possible verification refusal and preserve failure diagnostics; rerun real local PostgreSQL 15 + temporary MinIO DR suite.
- [ ] Prepare opt-in encrypted offsite backup and restore verification workflow. User destination is pending; no account creation/storage upload until destination is supplied. Provide a clear unconfigured state and exact variables/runbook.
- [ ] GREEN focused shell checks, audit, typecheck/build as necessary; commit/report.

## Task 6: Accurate marketing, published policy surfaces, and integrated verification

**Files:** marketing FeatureRows/MarketingHero/TrustStrip/TeacherProof/FAQ/footers, existing public API projections if needed; shared policy content with version, root terms/privacy/refund pages and links; appropriate tests; release remediation report.

**Interfaces:** Marketing describes actual watermark/access controls without claiming licensed DRM or universal OBS blocking. Social proof must use verified public aggregates or omit unsupported totals; static attributed testimonials with unverified names, star ratings and student counts must not be published by default; zero reviews shows no rating. Policy pages describe the implemented seven-day trial, expiration/student access policy, manual course payments/refund workflow, data processed, and support channels already present. Do not invent legal entity, contact address, certified compliance, fixed refund period, guaranteed retention or liability guarantees; identify those owner-supplied values in an editorial checklist rather than fabricating them.

- [ ] Add targeted RED regressions for unsupported rating fallback and marketing claims. Fix truthful rendering and public navigation across marketing, AuthShell and player messages; remove unsupported 99.9% uptime claims too. Replace instant/automatic bank-transfer and active card-payment claims with the implemented student transfer, receipt upload and teacher review workflow; globally disabled Paymob is not advertised as active. Clearly label illustrative dashboard/payment mockups. Add policy paths to root routing and ensure policy links work on tenant subdomains rather than redirecting to a fake terms/privacy academy.
- [ ] Add factual Arabic policy pages with a clear version/effective date and links from relevant public/footer/payment surfaces. Preserve existing signup behavior unless explicit consent recording is added with persistence and tests; no checkbox pretending to record acceptance without storage. Provide owner review notes for missing legal particulars.
- [ ] Perform whole-change spec/quality review. Fix findings via one scoped dispatch and verify covering tests.
- [ ] Run final backend tests, UI tests, production-mode HTTPS API E2E, both builds, typecheck, lint, dependency audit, shell regressions and real DR on the isolated DB sequentially; preserve exact exit codes/counts.
- [ ] Browser verify synthetic teacher/student login, trial feature visibility, refunds, expired gates and absence of hydration errors; do not run live financial operations.
- [ ] Produce a remediation matrix mapping every audit finding to changes/tests/remaining infrastructure action. Report candidate readiness honestly; production remains the old release until a separately performed deployment.

## Completion

All code acceptance criteria must have evidence. External backup destination, owner legal particulars, live gateway enablement/delivery, and deployment verification are reported separately when not supplied/performed. Existing audit is historical evidence and must not be overwritten to erase its findings.

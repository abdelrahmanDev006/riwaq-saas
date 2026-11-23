# Riwaq — Product requirements and agent context

Last reviewed: **2026-11-06 (Africa/Cairo)**. This describes the existing product and its invariants, not an approval to implement every historical proposal. Read [production state](production-state.md) before release work: this checkout, `/opt/riwaq`, and the running images currently differ.

## 1. Product and scope

Riwaq (رِواق) is an Arabic, RTL, multi-tenant learning SaaS. Independent teachers and academies create branded learning sites under `<academy>.riwaq-academy.org`, publish learning content, collect payments directly, and manage student access. Riwaq charges an academy subscription with **0% commission on course sales**.

There are two separate businesses and payment flows:

- **Academy → Riwaq:** a subscription payment for BASIC, PRO or ULTRA, reviewed by platform administration.
- **Student → academy:** a course/module purchase, normally paid to the teacher's wallet or InstaPay; the teacher reviews the receipt and grants access.

Private independent platforms, dedicated servers, custom domains and mobile applications are a separately quoted service. They are not included automatically in a shared SaaS subscription. The PWA installation prompt is not evidence of a native mobile app.

## 2. Actors and vocabulary

| Term / role | Meaning |
|---|---|
| Tenant / academy | Customer organization, with its own subdomain, settings, content and users |
| `SUPER_ADMIN` | Platform operator; manages tenants, platform finance, subscriptions, settings and support |
| `TENANT_ADMIN` | Academy owner; manages academy content, staff, students, receipts and subscription |
| `INSTRUCTOR` | Academy staff member with assigned permissions; owner-only settings must remain owner-only |
| `STUDENT` | Learner within an academy; accesses content according to entitlements |
| Course | Top-level learning product, priced in EGP; contains modules |
| Module / unit | Ordered group of lessons; optionally sold independently on eligible plans |
| Lesson | Video/text learning content with attachments, interactions and optional quiz |
| Enrollment | An access entitlement; not the same thing as a payment receipt or account registration |
| Archive | Stops new sales while preserving purchased access; distinguish from soft deletion |
| Billing plan | Paid/free subscription identity; can differ from effective trial capabilities |

`tenantId` is nullable for platform administrators; ordinary academy users belong to a tenant. Check actual route guards and instructor permissions rather than treating all staff as owners.

## 3. Main journeys and acceptance rules

### Academy creation and first publication

1. Teacher registers an academy and unique subdomain. A seven-day trial is created.
2. Owner sets academy identity/contact details and, for paid content, receiving details.
3. Owner creates a course, adds a module and lesson, uploads video/text/attachments, and reviews it.
4. Owner explicitly publishes the course and shares the academy URL.
5. Students register, acquire the required access and learn through the academy interface.

The dashboard onboarding checklist is implemented in `TeacherOnboarding.tsx` and `lib/teacherOnboarding.ts`. It reads existing data and links to existing editors; it never silently saves settings or publishes content. Payment setup is optional for free content, required in progress for paid content. Published academies are not treated as new; load errors offer retry rather than inventing 0% completion. Browser preferences are scoped by academy and owner. See [teacher onboarding](teacher-onboarding.md) for precise behavior and focused checks.

### Student purchases and access

- Free courses can grant access without a payment receipt, subject to enrollment/subscription policy.
- For paid content, student transfers funds to the academy, uploads a receipt, and waits for staff approval. Rejection must not grant access.
- Validate tenant ownership, purchase scope, price/coupon and state on the server. Approval and retries must preserve financial consistency and avoid duplicate grants. The in-product refund request and review workflow is retired. Historical payment and entitlement records remain available for accounting.
- A full-course entitlement covers its modules/lessons. A module entitlement covers lessons in that module, including subsequently added lessons. A legacy lesson entitlement covers that lesson only.
- New module sales replace the intended individual-lesson sales flow; historical lesson purchases must remain valid. Some legacy receipt paths remain in code: inspect them before changing purchase scope.
- Preserve already purchased access when a course/module is archived or the academy subscription expires. Resolve access consistently for video, attachments, quizzes, progress and interactions.
- Student receipt data is private. Subscription receipts are reviewed by platform administration, not academy staff.

Sources: `utils/lessonAccess.ts`, course/payment/lesson controllers, Prisma enrollment models, [module sales spec](superpowers/specs/2026-10-19-module-level-sales-design.md). The spec expresses approved semantics; implementation and deployment status require checking the matching code/release.

### Teaching and learning

Teachers manage ordered course content, students, receipt approvals, coupons, staff and quizzes subject to plan/role. Students view enrolled content, track progress, interact with lessons, submit quizzes and review courses. Question/quiz models include multiple-choice and text-answer workflows; verify each editor and grading route before promising a specific assessment feature.

Video uses a protected player, identity watermark and authorized media delivery. These deter leakage and restrict access; they are **not a guarantee against screen recording or external cameras**, and are not proof of DRM. YouTube support is gated to ULTRA/effective trial capabilities.

### Platform administration

Platform administration has tenant lifecycle/plan management, subscriptions and receipts, reports/finance, support and settings. Impersonation is a sensitive audited workflow; maintain isolation and session handoff protections. The public teacher login and platform-admin login are separate flows.

`admin.riwaq-academy.org` is the dedicated administration hostname. Its production Nginx configuration redirects ordinary pages to `/admin`; keeping `admin` out of tenant rewrites alone does not enforce that restriction. Preserve it when changing proxy configuration. The backend must enforce `SUPER_ADMIN` regardless of hostname.

## 4. Commercial rules

### Current running backend values (verified 2026-11-06)

| Plan | Monthly EGP | Annual EGP | Published course limit | Student limit | Capabilities |
|---|---:|---:|---:|---:|---|
| FREE billing identity | 0 | 0 | 1 base | 50 base | Base limits apply outside effective trial; not a perpetual unrestricted free offer |
| BASIC | 499 | 4,990 | 3 | 150 | Assistants and coupons |
| PRO | 999 | 9,990 | 10 | 500 | BASIC plus quizzes |
| ULTRA | **1,499** | **14,990** | 20 | 1,000 | PRO plus advanced watch analytics, YouTube and module sales |

All paid shared plans use an academy subdomain; `customDomainAllowed` is false. Course selling limits concern published saleable content, not drafts/archive. Preserve buyer rights when implementing limits.

**Trial:** running `utils/tenantEntitlements.js` grants ULTRA effective limits while status is `TRIAL` and `trialEndsAt` is strictly in the future. Billing identity remains FREE. At the exact deadline effective trial features stop; the three-day administrative grace period is not an extension of ULTRA trial capabilities. This helper is missing from the current local source tree; see the production-state document before modifying plan checks.

**Lifecycle:** warning window is seven days; grace is three days. New purchases/enrollments close at the subscription deadline. After grace, academy mutations freeze until renewal; existing learner entitlements remain. Explicit cancellation/expiry can freeze immediately. Academy suspension is a separate access control from subscription expiry.

**Drift:** local/source `config/plans.ts` currently specifies ULTRA 1,500/15,000. It does not match the loaded production module's 1,499/14,990. Annual discounts equal two monthly payments at the corresponding price. Use the target runtime/API's `planPrices` when quoting live prices; reconcile backend, pricing page and billing UI together in a separately scoped change.

Paymob checkout is globally disabled (`isPaymobGloballyEnabled = false`) in local code and running backend. Manual receipts remain supported. Existing gateway/webhook code does not imply a live card checkout service. Enabling it requires end-to-end payment/webhook verification.

## 5. Architecture and code map

Monorepo with npm workspaces and Turbo. Next.js 16 App Router/React 19 frontend, TypeScript Express 5 backend, Prisma/PostgreSQL, Redis rate limits/cache and S3-compatible storage (MinIO in current deployment). Public-facing Arabic UI uses Cairo, RTL and light/dark themes.

| Area | Entry point / source |
|---|---|
| Application routes and middleware order | `apps/backend/src/app.ts` |
| API contract | `apps/backend/src/routes/*.routes.ts` and corresponding controllers |
| Database and migrations | `packages/database/prisma/schema.prisma`, `prisma/migrations/` |
| Authentication and tenant guards | `apps/backend/src/middlewares/`, `utils/authCookies.ts`, `authTokens.ts`, `handoff.ts` |
| Plans, feature gates and lifecycle | `config/plans.ts`, `config/features.ts`, `utils/subscriptionHealth.ts`; runtime also has `tenantEntitlements.js` |
| Uploads and media access | upload/lesson controllers, `utils/storage.ts`, `presign.ts`, `uploadVerification.ts` |
| Frontend host routing | `apps/frontend/src/middleware.ts`; production also uses Nginx |
| Browser API/session/CSRF | `apps/frontend/src/lib/api.ts` |
| Server API and academy URLs | `lib/serverApi.ts`, `lib/tenantUrl.ts` |
| Platform/public website | `apps/frontend/src/app/` root pages |
| Academy/student/teacher pages | `apps/frontend/src/app/[tenant]/` and its `dashboard/` |
| Platform operator pages | `apps/frontend/src/app/admin/` |
| Shared UI/player/notifications | `apps/frontend/src/components/` |
| Deployment/recovery | `docker-compose.yml`, `deploy.sh`, `scripts/preflight.sh`, `backup.sh`, `scripts/restore.sh` |
| Brand | [brand guidelines](brand-guidelines.md), `globals.css`, public brand assets |

Browser URLs omit the internal `[tenant]` segment on tenant subdomains. Root-domain direct tenant paths are redirected to their academy host. API groups are under `/api/v1`; `/health` is separate. Tenant API requests carry `x-tenant-subdomain`; this header identifies context but does not authorize access.

### Data model groups

- Organization/account: Tenant, User, RefreshToken, PasswordResetToken.
- Content: Course → Module → Lesson; Attachment, LessonComment, LessonLike, LessonProgress.
- Entitlements/finance: Enrollment, ModuleEnrollment, legacy LessonEnrollment, PaymentReceipt, RefundRequest, Coupon, CourseReview.
- SaaS billing: TenantSubscription, SubscriptionPayment, PlatformSettings.
- Assessment: Quiz, QuizQuestion, QuizOption, QuizResult.
- Operations: SupportTicket/SupportMessage, Notification, EmailJob, AuditLog.

Use schema relations and composite constraints as the concrete contract; avoid copying the entire schema into documentation.

## 6. Security and data invariants

- Resolve tenant and verify authenticated tenant membership before data access. Every content/payment lookup and relation must be scoped to the correct tenant, including guessed IDs and staff routes.
- Roles, instructor permissions, subscription restrictions and plan gates are server decisions; hidden UI controls are not enforcement.
- Current authentication uses secure HTTP-only cookies, token refresh, CSRF validation and rate limiting. Retain separate platform-admin/session handling and legacy-cookie cleanup during upgrades.
- Admin PIN and configurable email second factor/backup codes have dedicated routes. Do not claim device biometrics/passkeys are implemented just because a browser/password manager offers biometric autofill.
- Store password/PIN/OTP/backup-code hashes rather than plaintext. Keep credentials, private receipts, signing URLs, real-user exports and private backups out of committed documentation and demo artifacts.
- Keep protected media/private attachments and receipts private in object storage. Presigned URL generation must follow entitlement checks; public thumbnails/avatars are a separate policy.
- Preserve access and accounting history when archiving content. A destructive deletion is not an acceptable substitute for archive when student purchases exist.
- Explicitly active tenant status, subscription state and user suspension/deletion are distinct checks; evaluate all relevant guards.

## 7. UX and product communication

Follow [brand guidelines](brand-guidelines.md): complete رِواق wordmark, Royal Blue `#2563EB`, Cairo, native RTL, semantic tokens, accessible contrast/focus, restrained motion, clear loading/empty/error states. The old README's glassmorphism description is superseded by that guide.

Explain product flows in simple Egyptian Arabic when writing customer-facing messages. Subscription/access warnings should use warning/danger styling plus explicit text. Do not advertise payment gateways, unlimited shared-plan resources, native apps or impossible anti-recording guarantees as existing SaaS features.

For demos, use the dedicated academy and synthetic content described in [production state](production-state.md). The two generated onboarding videos were rejected by the owner for quality; their presence in `exports/` does not make them approved marketing material. Future walkthroughs should show actual platform interactions; agree a short sample's direction before producing another full video.

## 8. Working and verification

Start with this document, [AGENTS.md](../AGENTS.md), the relevant nested agent guide and [production state](production-state.md). Inspect git status before editing: this checkout has extensive pre-existing changes. Preserve unrelated work; implement a scoped diff against the intended baseline.

Development runs frontend on 3000 and API on 4000, with PostgreSQL and storage; production rate limiting requires Redis. Use `.env.example` as the configuration inventory and `AGENTS.md`/workspace package scripts for exact commands. Public frontend environment values are baked into builds, not universally runtime-configurable.

Validation by affected area:

- Backend behavior: focused Node/tsx/supertest tests, backend typecheck; use isolated `riwaq_test` database. Tests reset data; never point them at production/developer databases.
- Frontend: focused UI tests (`npm run test:ui -w frontend`), lint and frontend build where relevant. Read `apps/frontend/AGENTS.md` and installed Next.js docs before framework changes.
- Auth/cookie/CSRF changes: production-mode HTTPS E2E (`npm run test:e2e`) with isolated `riwaq_e2e`, PostgreSQL and Redis; plain HTTP does not test secure-cookie behavior.
- Deployment/schema changes: verified database + storage backup, migration status, preflight, appropriate build/tests and post-start health/UI checks. Legacy `db push` installations may need deliberate migration baselining; production uses `migrate deploy`.
- Documentation-only updates: validate paths/links, compare claims to their sources and inspect the diff. No deployment or data mutation is needed.

CI definitions live in `.github/workflows/ci.yml`; test counts and audit results are snapshots, not permanent guarantees. Historical plans/audits under `docs/superpowers/` and `docs/audits/` are evidence for their date, not proof a current checkout/release passes.

## 9. Open reconciliation work

These are known gaps, not changes authorized by reading this PRD:

1. Reconcile local checkout, server checkout and deployed release; recover the correct source for runtime-only entitlement logic before broad releases.
2. Align ULTRA prices across running backend, checked-in config, marketing and billing UI.
3. Preserve dedicated-admin Nginx restrictions and the deployed onboarding/warning changes in future release configuration.
4. Review remaining legacy individual-lesson checkout paths against the approved module-sales replacement without widening historical access.
5. Replace rejected explainer videos only after a short real-interface sample is accepted.

## 10. Maintaining this context

Update the relevant section when changing roles, purchase/access semantics, pricing, trial behavior, host routing or architecture. Record deployment observations with date, evidence and uncertainty in `production-state.md`. Keep secrets out of both files. Add narrow pointers to detailed docs rather than duplicating code or growing AGENTS.md into a second PRD.

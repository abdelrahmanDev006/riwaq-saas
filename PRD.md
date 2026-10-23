# Riwaq — Product Requirements and Agent Handoff

**Document version:** 1.2 · **Reviewed:** 12 October 2026
**Product:** رواق / رِواق / Riwaq Academy · **Repository:** `abdelrahmanDev006/riwaq-saas`  
**Reviewed application snapshot:** `5aa5c218d5c94317d1baa64838b09a46645766d9`

> **ملخص للمالك:** رواق منصة SaaS عربية تتيح لكل مدرس إنشاء أكاديمية مستقلة بنطاق فرعي، ونشر الكورسات والاختبارات وإدارة الطلاب والإيصالات. اشتراك المدرس في رواق يختلف عن شراء الطالب للكورس. عند انتهاء اشتراك المدرس تتوقف التسجيلات والمبيعات الجديدة، بينما يحتفظ الطلاب بوصولهم المستحق للمحتوى. هذا الملف يشرح المنتج والقواعد والبنية وأماكن تعديل الكود لأي AI Agent جديد.

This is the single entry document for understanding the product and safely changing it. It combines product requirements, implemented behavior, architecture and an engineering handoff. It describes the inspected implementation; it is not permission to operate production or a claim that every possible scenario has been tested.

**Authority:** follow the current user's requirements and applicable repository instructions. Use this document to locate and understand existing behavior. When code and this snapshot disagree, determine whether the document is stale or the implementation is defective; record the difference before changing the business rule. Update this document when an approved rule changes. Exact dependency versions, endpoint definitions and schema constraints remain authoritative in their source files.

## Contents

1. [Agent startup and change workflow](#1-agent-startup-and-change-workflow)
2. [Product purpose and scope](#2-product-purpose-and-scope)
3. [Vocabulary and roles](#3-vocabulary-and-roles)
4. [Plans, trials and subscription lifecycle](#4-plans-trials-and-subscription-lifecycle)
5. [End-to-end user journeys](#5-end-to-end-user-journeys)
6. [Functional requirements](#6-functional-requirements)
7. [Authentication, authorization and privacy](#7-authentication-authorization-and-privacy)
8. [Data model and state transitions](#8-data-model-and-state-transitions)
9. [Architecture and code map](#9-architecture-and-code-map)
10. [API and frontend contracts](#10-api-and-frontend-contracts)
11. [UI, branding, SEO and PWA](#11-ui-branding-seo-and-pwa)
12. [Runtime, integrations and background work](#12-runtime-integrations-and-background-work)
13. [Verification and acceptance](#13-verification-and-acceptance)
14. [Production, backup and recovery](#14-production-backup-and-recovery)
15. [Implemented versus proposed](#15-implemented-versus-proposed)
16. [Maintenance and reference index](#16-maintenance-and-reference-index)

## 1. Agent startup and change workflow

Before implementation:

1. Read [AGENTS.md](AGENTS.md), this PRD and the module's source/tests. Confirm the checkout, branch, working-tree changes and current task authorization. Preserve unrelated user changes.
2. Identify affected actors, tenant scope, subscription phase, feature entitlement and persisted state. A button's visibility is not authorization.
3. Locate the API route, middleware, controller, Prisma models and frontend consumer using the map below. Read a relevant audit/spec when modifying a previously hardened boundary.
4. State the intended behavior and acceptance cases. Distinguish a product-policy change from fixing code to match an existing policy.
5. Implement the smallest coherent change; use a real regression test for authorization, lifecycle, money, persistence or concurrency changes. Run focused checks and broaden only for remaining risks/required gates.
6. Update affected contracts, this PRD and related docs together. Report what changed, actual verification and limitations. External writes, publishing, account creation and deployment follow the current session's authorization.

### Product invariants to preserve

- Every tenant operation scopes both the actor and the target entity to the same authorized tenant; related IDs are checked too.
- Public catalog/commerce requires a selling course: published, non-archived and non-deleted. Archived courses remain private to eligible existing course or exact lesson grants, with non-deleted parent/lesson checks before preview/free-price/cache decisions. Authorized staff retain draft previews. Ordinary unpublishing must not remove protected rights.
- An expired teacher subscription is different from an administratively suspended academy or a suspended/deleted student.
- Existing students keep valid learning access when only teacher billing expires. New registration and commerce stop at the billing deadline, before the staff grace period ends.
- Teacher-to-platform subscription receipts and student-to-teacher course receipts are separate money flows.
- Manual approval records a business decision; it does not transfer money through a bank or wallet.
- Refunds reverse the applicable purchase entitlement atomically while preserving independently purchased coverage.
- Trial feature entitlement is ULTRA for seven days; billing identity does not become a paid ULTRA subscription.
- Enrolled platform administrators require their personal passkeys; legacy PIN/OTP/password routes cannot bypass that requirement.
- Session revocation, last-owner protection, one-use capabilities, upload validation and secret redaction are preserved when adding routes.
- Public SEO data contains public identity/content only. Private auth/admin/student pages remain excluded from indexing.

## 2. Product purpose and scope

Riwaq is an Arabic-first, multi-tenant education SaaS. Teachers and course creators operate independent academies on shared infrastructure. They publish material, sell course or eligible lesson access, manage their team and students, review transfer receipts and track learning. Students discover an academy, enroll, study, interact, take quizzes and request support/refunds. The platform team manages academy subscriptions, operational settings, payments and support.

### Users and value

| Actor | Need | Product value |
|---|---|---|
| Academy owner | Launch and manage teaching without building an LMS | Branded academy, catalog, content, students, payments and reports |
| Instructor/assistant | Work within delegated authority | Course, quiz, payment, coupon or student permissions |
| Student | Learn purchased material and track progress | Protected lessons, attachments, interactions, quizzes and support |
| Platform operator | Operate the SaaS safely with several administrators | Scoped admin roles, passkeys, audit and subscription oversight |
| Visitor | Understand the product or discover a teacher/course | Public SSR pages, pricing, policies and search metadata |

**Business model:** academy subscriptions pay Riwaq; students pay their academy for learning products. Pricing also advertises a separate bespoke/standalone-platform service; that is not an additional shared-SaaS `SubscriptionPlan` or proof that unlimited usage/custom domains are self-service features.

### Out of scope unless separately implemented

A native App Store application, universal DRM/screen-recording prevention, guaranteed Google ranking, automatic manual-wallet settlement, verified-teacher certification, a self-service unlimited plan and production capacity promises are not established capabilities. A database field, UI placeholder or integration adapter is not evidence of a completed external service.

## 3. Vocabulary and roles

| Term | Meaning |
|---|---|
| Tenant / أكاديمية | Academy boundary: identity, subdomain, plan, users and learning/financial records |
| Platform / المنصة | Shared Riwaq service and its operators, separate from an academy |
| Billing plan | Stored academy plan used for commercial identity/pricing |
| Effective plan | Features/quotas currently granted; ULTRA during an active trial |
| Subscription lifecycle | Computed phase from billing dates/status; not merely a DB enum |
| Enrollment / صلاحية الالتحاق | Persisted course access; individual lesson access is a separate record |
| Receipt / إيصال | Submitted evidence of a student or academy transfer, awaiting review |
| Refund request / طلب استرداد | Review workflow linked to a particular student receipt |
| Assured admin session | Admin session established with the required account factor |
| Step-up approval | Short-lived, one-use passkey confirmation for one sensitive operation |
| Handoff / impersonation | Controlled transition into another permitted context; not sharing an admin cookie |

### Tenant roles: `User.role` (`UserRole` enum)

| Role | Scope and authority |
|---|---|
| `TENANT_ADMIN` | Academy owner; full authorized academy management subject to subscription/feature limits |
| `INSTRUCTOR` | Same-tenant assistant with `permissions[]`; no automatic owner authority |
| `STUDENT` | Own profile, eligible learning, purchases, progress, quiz results, interactions and support |
| `SUPER_ADMIN` | Internal platform-account category; its actual scope is constrained by platform policy below |

Supported instructor permissions are `manage_courses`, `manage_quizzes`, `manage_payments`, `view_students`, `manage_coupons`. Currently creation defaults to all supported permissions if the permissions array is omitted; explicitly supply the intended permissions rather than assuming an empty default. Staff authorization: [instructor.controller.ts](apps/backend/src/controllers/instructor.controller.ts), [tenant.middleware.ts](apps/backend/src/middlewares/tenant.middleware.ts).

### Platform roles: `User.platformAdminRole`

Platform team accounts have `role=SUPER_ADMIN` and `tenantId=null`; these are not academy assistants.

| Role | Allowed work |
|---|---|
| `OWNER` | Platform settings/team/audit, academies, subscriptions, finance, support and guarded impersonation |
| `ACADEMY` | Academy listing, creation, status and plan actions; no deletion, impersonation, team/settings or finance |
| `FINANCE` | Payments, subscription review, finance summary/reports and academy usage measurement; no team/settings or academy mutation |
| `SUPPORT` | Support tickets; no financial or platform-team administration |

Shared personal security/session operations remain available to valid platform members. `platformAdminRole=null` identifies a legacy owner during migration; unknown explicit roles fail closed. A legacy owner cannot receive an explicit role until enrolling a passkey, preventing loss of initial-enrollment eligibility. Restricted members and enrolled owners cannot bypass policy using generic tenant administration APIs; use the explicitly guarded platform operation or permitted impersonation flow. Source: [adminPolicy.ts](apps/backend/src/utils/adminPolicy.ts).

## 4. Plans, trials and subscription lifecycle

Source: [plans.ts](apps/backend/src/config/plans.ts), [tenantEntitlements.ts](apps/backend/src/utils/tenantEntitlements.ts), [subscriptionHealth.ts](apps/backend/src/utils/subscriptionHealth.ts). Values below are the reviewed snapshot; update pricing UI and tests if these change.

| Stored plan | Selling courses | Students | Monthly EGP | Yearly EGP | Assistants/coupons/refunds | Quizzes | Advanced analytics / YouTube / lesson sales |
|---|---:|---:|---:|---:|---|---|---|
| `FREE` baseline | 1 | 50 | 0 | 0 | No | No | No |
| `BASIC` | 3 | 150 | 499 | 4,990 | Yes | No | No |
| `PRO` | 10 | 500 | 999 | 9,990 | Yes | Yes | No |
| `ULTRA` | 20 | 1,000 | 1,499 | 14,990 | Yes | Yes | Yes |

`customDomainAllowed=false` for every shared plan in the inspected configuration. `Tenant.customDomain` exists, but automatic custom-domain onboarding/certificates/routing are not established by that field.

### Seven-day trial

- New academy trial duration: **7 days**, controlled by stored trial dates.
- While `status=TRIAL` and the trial deadline has not passed, effective features and quotas are **ULTRA:20 selling courses/1,000 students**.
- Keep the actual billing plan/status and payment history intact. This is not a permanent free ULTRA tier.
- During grace the trial entitlement has ended; feature checks use the underlying billing plan. Grace does not extend the trial or reopen sales.
- Course quota counts non-deleted, published, non-archived courses currently for sale. Draft creation and archival do not consume sale slots; publish/restore checks the quota inside a shared academy transaction lock. Student registration counts non-deleted `STUDENT` accounts, including suspended ones. These quotas do not measure concurrent viewers. Lowering a plan preserves existing courses/rights; it does not authorize destructive deletion.
- Storage/downloads are measured first. No new prices, storage quotas, commissions or automated object deletion are introduced. Archived and orphan objects still count toward measured storage.

### Deadline and grace policy

| Phase | New student registration / new purchase | Normal staff management | Existing eligible student learning |
|---|---|---|---|
| `ACTIVE` | Allowed within quotas/features | Allowed within role/features | Allowed |
| `EXPIRING_SOON` | Allowed; warnings begin within7 days | Allowed within role/features | Allowed |
| `GRACE_PERIOD` | **Blocked from the billing deadline** | Up to3 days, subject to underlying plan/features | Preserved |
| `EXPIRED` / frozen | Blocked | Normal mutations blocked; renewal/read/settlement paths remain as defined | Preserved |
| Cancelled subscription | Blocked | Frozen according to lifecycle helper | Preserved if otherwise entitled |
| Administratively suspended tenant | Tenant access denied | Not a billing-only freeze | Not protected by the billing-expiry exception |

Dates are evaluated at request time, not only by cron or the stored `SubscriptionStatus`. Existing receipts/refunds must remain resolvable after freeze. Student learning and own-account actions must not inherit staff mutation freezes. Personal security/account operations are not automatically academy-content mutations. Renewal belongs in the subscription flow, which remains reachable. Suspension, deletion, refunded access and unpublished/deleted content still apply normally.

## 5. End-to-end user journeys

### J1 — Teacher onboarding and academy creation

Root signup creates an academy and its tenant owner with a normalized, unique subdomain and trial subscription. Validate identity, reserved subdomains, duplicate policy and quotas through the actual controller/transaction. The owner signs in, configures academy identity, payment instructions and optional search metadata, then builds content. Google OAuth is an alternative when correctly configured; tenant and role assignment still require server validation.

### J2 — Publish a course

Owner or suitably authorized instructor creates a draft course, ordered modules and lessons. Uploads use approved tenant storage keys; attachments belong to lessons. Set pricing, preview flags and optional quiz gating/SEO. Published non-deleted material is exposed through public catalog endpoints; staff previews of drafts stay private/noindex. Archive stops new commerce and preserves existing eligible access. Deletion/ordinary unpublishing and destructive child-content edits are rejected when active enrollments or pending/approved receipts protect them. Soft deletion is available only when the protection check allows it.

### J3 — Student signup and manual purchase

Visitor opens the teacher subdomain, registers a same-tenant student if commerce is open and quotas allow, then views a published course. Student transfers money to the academy's configured wallet/InstaPay/bank details, uploads the receipt and submits the purchase. Server validates ownership, asset, target, price/coupon and idempotency. Authorized staff approve or reject; approval grants the correct course or lesson entitlement and notifies the relevant users. A pending receipt or browser success screen alone grants no paid access.

### J4 — Study, interact and take a quiz

Eligible student opens a lesson; the API validates tenant/content/account/enrollment and returns permitted temporary media/attachment access. Player presents the student watermark; progress is recorded. Student may like/comment/reply, review a course under its access rules and submit a quiz. Quiz-result uniqueness prevents repeat submissions; passing/gating and manual grading use persisted results, not client declarations.

### J5 — Teacher subscription renewal

Owner views subscription health and platform transfer details, selects plan/billing cycle and submits a **SubscriptionPayment**, not a student receipt. Authorized platform finance/owner reviews it; approval updates academy billing state/dates/plan according to the controller. Idempotency prevents duplicate commercial transitions. Teacher billing expiry closes new commerce while protecting existing students as described above.

### J6 — Student refund

Student requests refund of an eligible approved receipt. Authorized academy staff review it. Approval marks the request approved, transitions that purchase receipt to refunded and reverses only its entitlement in a serializable transaction with retry. Another approved purchase for the same applicable target preserves coverage. Refund of an entire-course receipt does not remove independently purchased lesson access, and a lesson receipt does not stand in for whole-course coverage. External money return is manual unless a separately verified gateway workflow handles it.

### J7 — Independent platform administration

Legacy owner signs in using their existing required factor, opens `/admin/security`, confirms current password and personally enrolls a passkey. Save newly issued recovery codes privately; enrollment invalidates existing sessions, then sign in using email/passkey. Owner creates a role-specific invitation, delivers its private link personally, and the colleague chooses their password and enrolls their own key before activation. Sensitive actions request an explicit passkey approval and retry once. No agent can enroll a real user's physical/biometric credential automatically.

### J8 — Support and incident handling

Users create permitted tenant/platform tickets and messages, optionally with validated attachments. Authorized support/owners handle assignment/status/feedback under route scope. Notifications are owner-recipient scoped. Security and financial actions produce audit records without capability or credential secrets. Use health, logs and dated audit evidence to diagnose an incident; preserve the affected data before recovery work.

## 6. Functional requirements

| ID | Requirement and acceptance | Implementation entry |
|---|---|---|
| FR-01 | Public platform explains product/pricing/policies with factual content | `apps/frontend/src/app/page.tsx`, `components/marketing/` |
| FR-02 | Resolve the correct academy from trusted request context; authorize actor and target | `middlewares/tenant.middleware.ts`, `requireTenant.middleware.ts` |
| FR-03 | Tenant signup/login/reset/profile and optional Google/email verification honor identity scope | `controllers/auth.controller.ts`, `google.controller.ts`, `routes/auth.routes.ts` |
| FR-04 | Course/module/lesson CRUD, ordering, draft/published and soft-delete behavior preserve history | `controllers/course.controller.ts`, `lesson.controller.ts` |
| FR-05 | Signed media/attachments, preview/paid access and multipart uploads validate tenant/key/ownership | `controllers/upload.controller.ts`, `lesson.controller.ts`, `utils/storage.ts` |
| FR-06 | Student registration/list/detail/suspension and own learning/report data are scoped | `controllers/student.controller.ts`, `routes/student.routes.ts` |
| FR-07 | Manual receipts, review, coupons, per-lesson sales and gateway callbacks grant correct access once | `controllers/payment.controller.ts`, `course.controller.ts`, `utils/paymentEntitlements.ts` |
| FR-08 | Academy subscription trials, quotas, renewals and lifecycle implement section4 | `controllers/subscription.controller.ts`, `config/plans.ts`, `utils/subscriptionHealth.ts` |
| FR-09 | Coupons support percentage/fixed discount, target/expiry/use restrictions and staff permission | `controllers/coupon.controller.ts`, `utils/coupon.ts` |
| FR-10 | Quizzes expose student-safe questions, grade authorized answers and preserve one-result constraints | `controllers/quiz.controller.ts`, `StudentQuizView.tsx` |
| FR-11 | Progress, comments/replies, likes and ratings are tied to actor/content/tenant | `controllers/progress.controller.ts`, `interaction.controller.ts` |
| FR-12 | Instructor permissions apply on the server; owner team changes invalidate affected sessions | `controllers/instructor.controller.ts`, auth/tenant middleware |
| FR-13 | Reports show actual aggregates with permitted private fields and bounded queries | student/course/admin controllers, dashboard analytics components |
| FR-14 | Tickets, messages, assignment, statuses and internal notifications respect visibility | support/notification controllers and routes |
| FR-15 | Platform team, passkeys, invitations, approvals, recovery, sessions and audit implement section7 | admin security/team controllers, `utils/adminPasskeys.ts` |
| FR-16 | Search metadata, sitemaps, icons and PWA distinguish public versus private content | `lib/platformMetadata.ts`, sitemap/robots routes, `app/manifest.ts` |
| FR-17 | Versioned Arabic terms/privacy/refund pages are reachable from root and tenant flows | `components/policies/`, root and tenant policy pages |

### Quiz and learning specifics

`QuestionType` supports `MCQ`, `TRUE_FALSE`, `ESSAY`. Choice/boolean answers are graded against server-held correct options. Essay answers may receive automatic credit for an exact normalized sample-answer match; unresolved essays require staff grading and set `needsGrading`. Do not describe every essay as automatically graded or always manual. Default passing score is70%; time-limit configuration exists, but do not infer stronger server timing guarantees than the controller implements. `QuizResult` is unique per tenant/student/quiz. Correct options/sample answers must not leak through student-safe API projection. `Course.requireQuizToUnlockNextLesson` interacts with access checks and saved results. Progress/watch-time metrics describe recorded activity, not proof of attention or a certification product.

## 7. Authentication, authorization and privacy

### Normal sessions

JWT access tokens plus hashed, rotating refresh-token records back normal sessions. HttpOnly cookies, production Secure/SameSite settings, CSRF protection, approved origins, rate limits and live user/session checks apply. `sessionVersion` and factor version bind assurance and revocation. Current defaults are15-minute access and7-day refresh lifetime; consult `config/env.ts`. Refresh-session cap is10 in `utils/authTokens.ts`. Rotation distinguishes consumed-token replay from other revocations. Password reset tokens are one-use hashes in the database. Client cached user/role data is not authority.

Tenant host/subdomain/header context is a routing input, not permission. `tenantId` or related IDs supplied by clients never replace server ownership checks. Nullable `User.tenantId` is intended for platform users, not a way to create unscoped students. Email uniqueness is scoped in the schema; application checks also govern platform/signup flows. Do not use email alone as a globally unique user identity.

### Platform passkey requirements

- WebAuthn uses explicit `ADMIN_WEBAUTHN_ORIGIN` and `ADMIN_WEBAUTHN_RP_ID`, required user verification, credential ownership/signatures/counters and one-use DB challenges.
- Challenges bind purpose/user/session version and expire after5 minutes. Sensitive approvals bind account/version/**method and exact path**, are consumed once and last2 minutes.
- `x-admin-approval` carries an approval. Sensitive route definitions attach their middleware directly; alternate capitalization/trailing slash must not become a bypass.
- Enabled accounts cannot return to legacy PIN/emailed OTP or alternate password-login endpoints. Public email password reset preserves the passkey requirement.
- Recovery requires password plus one high-entropy, one-use recovery code. It authorizes replacement registration, not an administrator session. Successful recovery replaces prior keys and revokes existing sessions/capabilities.
- Ten recovery codes are issued when applicable and only hashes persist. Rotation also invalidates exchanged recovery capabilities and sessions. UI displays the new codes once, with save acknowledgment.
- Adding/removing keys and sensitive password changes require appropriate fresh confirmation; removing the final key is blocked. Security changes use existing version/revocation transactions.
- Revoking an individual refresh session stops renewal; its already-issued access token can survive until expiry. Revoke-all increments the version for immediate invalidation.
- Owner-only team mutations serialize affected records, preserve the last active owner and invalidate old sessions/invitations. Initial legacy enrollment remains possible until personally completed.
- Invitations expire after24 hours and are one-use. Token is in frontend fragment `/admin-invite#token=...`, captured/removed, and sent in JSON API bodies; never add it to proxy-logged URL paths.

Detailed source/spec: [admin-team-passkeys design](docs/superpowers/specs/2026-10-09-admin-team-passkeys-design.md), [implementation evidence](docs/audits/2026-10-10-admin-team-passkeys.md).

### Data handling

Passwords, PINs, private keys, recovery codes, bearer/refresh/reset/invitation tokens, storage credentials and live `.env` values stay out of Git, this document, public API projections and logs. Public instructor fields are only `firstName`, `lastName`, `avatarUrl`; deleted/suspended staff are excluded from academy/course identity. Quiz answers, receipts, personal learning data and support content require their proper access rules. Serialize JSON-LD with `lib/jsonLd.ts`; validate upload keys/ownership/type/limits through existing verification utilities. Production local-direct-upload shortcuts remain disabled.

## 8. Data model and state transitions

The authoritative schema is [schema.prisma](packages/database/prisma/schema.prisma). The following inventory covers **all38 current models**, with responsibilities rather than duplicating every field.

| Group | Models | Relationships / purpose |
|---|---|---|
| Academy/identity | `Tenant`, `User` | Tenant owns academy data; user belongs to a tenant or is a platform account; roles/permissions/suspension/version |
| Normal credentials | `RefreshToken`, `PasswordResetToken` | User-bound token hashes, rotation, expiry, consumption/revocation |
| Content | `Course`, `Module`, `Lesson`, `Attachment` | Tenant → course → ordered module → ordered lesson → file attachments; soft-delete on course/module/lesson |
| Engagement | `LessonComment`, `LessonLike`, `LessonProgress` | Lesson/user relations; replies; unique like and student/lesson progress |
| Learning access | `Enrollment`, `LessonEnrollment` | Student course status versus independent student lesson entitlement |
| Student commerce | `PaymentReceipt`, `RefundRequest`, `Coupon`, `CourseReview` | Course/lesson purchase, one refund request per receipt, discount/use history, one student/course review |
| Academy billing | `TenantSubscription`, `SubscriptionPayment`, `PlatformSettings` | One subscription per tenant, plan/cycle/dates; platform subscription receipts/settings |
| Assessment | `Quiz`, `QuizQuestion`, `QuizOption`, `QuizResult` | Lesson quiz, questions/options, student-safe versus grading data, one saved student/quiz result |
| Communication | `EmailJob`, `SupportTicket`, `SupportMessage`, `Notification` | Durable delivery queue, user/tenant tickets and conversations, internal notifications |
| Usage | `TenantStorageUsage`, `TenantDownloadUsageEvent`, `TenantMonthlyDownloadUsage`, `MinioAuditHealth` | Actual object inventory, deduplicated observed download bytes, UTC aggregates and global rejection-attempt coverage gaps |
| Audit | `AuditLog` | Actor/action/resource/context attribution without secrets |
| Admin security | `AdminPasskey`, `AdminWebAuthnChallenge`, `AdminRecoveryCode`, `AdminStepUpApproval`, `AdminInvitation` | User key material/public credential data and version-bound one-use security capabilities |

### Course lifecycle and purchased rights

- Draft: `isPublished=false,isArchived=false`; selling: `isPublished=true,isArchived=false`; archive: `isPublished=false,isArchived=true`; deletion uses `deletedAt`.
- `POST /courses/:courseId/archive` and `/restore` require authorized course management. Restore publishes subject to the current sale quota.
- Staff responses provide `hasProtectedAccess`. Protected mutations return409 `CONTENT_HAS_ACTIVE_RIGHTS`; over-quota publication returns403 `limitReached`.
- Existing course grants preserve whole-course access; lesson grants preserve only purchased lessons, even when archived lessons are free/previewable. Owned archive pages use `/<tenant>/my-courses/:courseId`, private and noindex.
- Active grants and pending/approved student receipts protect content. Pending settlements/refunds remain resolvable after archival; price snapshots must be preserved. Course/module/lesson deletion, protected video/file removal or replacement, quiz structural destruction and newly enabling sequential quiz locks must not remove rights. Tenant hard purge checks these rights before removing their records.
- Content/reference mutations and receipt/grant writes share a Tenant row lock; database triggers serialize relevant writes. ReadCommitted transactions with explicit lock give fresh sale-policy reads.
- Safe attachment reference deletion retains object bytes; shared/orphan objects are measured. No automated garbage collector is established.
- Additive backfill archives protected unpublished non-deleted courses; it never resurrects deleted content. An older archive-unaware application is not a functionality-compatible rollback; prefer forward repair.

### Critical constraints and semantics

- Monetary columns use `Decimal`, commonly `Decimal(10,2)`; EGP is the normal reviewed currency. Validate and calculate on the server; preserve purchase-price snapshots.
- `Tenant.subdomain` is unique. `User` has composite email/tenant uniqueness; SQL null semantics need application protection for platform uniqueness.
- Receipts have tenant-bound idempotency/provider identifier constraints. Compare the requested business operation on replay rather than treating any existing key as success.
- A course receipt can reference a course; a lesson purchase references its lesson/course context. Validate the shape and relationships in controllers before granting access.
- User/course/module/lesson soft deletion differs from destroying rows with cascading relations. Existing progress, quiz results and financial attribution must survive the intended content-deletion flows.
- Direct DB/schema changes must preserve triggers/checks/indexes from migrations, not only Prisma's model appearance. Generate an additive migration and review deployed history.

| Stored state | Values |
|---|---|
| `TenantStatus` | `PENDING`, `ACTIVE`, `SUSPENDED` |
| `SubscriptionPlan` | `FREE`, `BASIC`, `PRO`, `ULTRA` |
| `SubscriptionStatus` | `TRIAL`, `ACTIVE`, `EXPIRED`, `CANCELLED` |
| `BillingCycle` | `MONTHLY`, `YEARLY` |
| `EnrollmentStatus` | `ACTIVE`, `CANCELLED`, `COMPLETED`, `SUSPENDED` |
| `PaymentStatus` | `PENDING`, `APPROVED`, `REJECTED`, `REFUNDED` |
| `RefundStatus` | `PENDING`, `APPROVED`, `REJECTED` |
| `EmailJobStatus` | `PENDING`, `SENT`, `FAILED` |
| `TicketStatus` | `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` |
| `TicketCategory` / `TicketPriority` | `TECHNICAL`, `FINANCIAL`, `ACADEMIC`, `GENERAL` / `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `CouponDiscountType` | `PERCENTAGE`, `FIXED` |
| `NotificationType` | `ENROLLMENT_APPROVED`, `ENROLLMENT_REJECTED`, `PAYMENT_RECEIVED`, `COMMENT_REPLY`, `NEW_COMMENT`, `QUIZ_GRADED`, `STUDENT_REGISTERED`, `SYSTEM` |

```mermaid
stateDiagram-v2
    [*] --> PENDING: submit student receipt
    PENDING --> APPROVED: authorized atomic review
    PENDING --> REJECTED: authorized rejection
    APPROVED --> REFUNDED: approved refund / verified reversal
```

The receipt state machine is not a bank-transfer state machine. Subscription payments use the payment enum too but have their own review/billing transition; inspect that controller rather than applying student refund semantics to academy billing.

## 9. Architecture and code map

**Stack:** npm-workspace monorepo, Node.js22 runtime/CI, TypeScript, Express5, Next.js16 App Router/React19, Tailwind4, PostgreSQL15+, Prisma6, Redis, MinIO/S3, SimpleWebAuthn, Docker Compose and Nginx/HTTPS. Resolve exact installed versions from `package-lock.json`; do not install a different latest version based on this overview.

```mermaid
flowchart LR
    B[Browser / installed PWA] --> E[HTTPS / Nginx / public edge]
    E --> F[Next.js frontend]
    E --> A[Express API]
    F -->|SSR with request-scoped context| A
    A --> D[(PostgreSQL / Prisma)]
    A --> R[(Redis: limits / locks)]
    A --> S[MinIO or S3 storage]
    A --> M[Configured email / gateway providers]
```

| Area | Read/edit entry points |
|---|---|
| API boot/order/health | [app.ts](apps/backend/src/app.ts), [index.ts](apps/backend/src/index.ts), `config/env.ts`, `config/redis.ts` |
| Database/client/migrations | [packages/database](packages/database/), `prisma/schema.prisma`, `prisma/migrations/` |
| API authorization | `middlewares/auth.middleware.ts`, `tenant.middleware.ts`, `requireTenant.middleware.ts`, `utils/adminPolicy.ts` |
| Browser API/session/step-up | [api.ts](apps/frontend/src/lib/api.ts), `adminPasskeys.ts`, `adminIdentity.tsx` |
| SSR context/cache | [serverApi.ts](apps/frontend/src/lib/serverApi.ts), `ssrProxy.ts`; backend `utils/ssrProxy.ts` |
| Subdomain routing | [middleware.ts](apps/frontend/src/middleware.ts), `lib/tenantUrl.ts`, backend tenant middleware |
| Backend features | `apps/backend/src/routes/` → corresponding `controllers/` → `utils/` and Prisma |
| Public UI | `app/page.tsx`, `app/pricing/`, `app/[tenant]/page.tsx`, `app/[tenant]/courses/[courseId]/page.tsx` |
| Academy UI | `app/[tenant]/dashboard/`, shared dashboard components |
| Student UI | `app/[tenant]/my-courses/`, `account/`, `requests/`, lesson pages, `StudentQuizView.tsx` |
| Platform UI | `app/admin/`, `components/admin/`, root `admin-invite/`, `admin-recover/` |
| Policies | `components/policies/`, root/tenant `terms/`, `privacy/`, `refund/`, [owner checklist](docs/policies/owner-editorial-checklist.md) |
| Brand/design | `components/RiwaqLogo.tsx`, `app/globals.css`, `public/brand/`, [brand guide](docs/brand-guidelines.md) |
| Search/PWA | `lib/platformMetadata.ts`, `platformJsonLd.ts`, `policyMetadata.ts`, sitemap/robots routes, `manifest.ts`, `public/sw.js` |
| Runtime operations | `docker-compose.yml`, Dockerfiles, `deploy.sh`, `backup.sh`, `scripts/`, `.github/workflows/ci.yml` |
| Evidence | [docs/audits](docs/audits/) and relevant `docs/superpowers/specs/` |

### SSR behavior to preserve

`serverApiGet` forwards applicable cookies and server-signed visitor identity, uses real visitor IP for rate-limit attribution and deduplicates the metadata/page API request through React's request cache. It does not share personal response data across visitors. A temporary API error differs from a genuine404: storefront renders a retryable unavailable state; sitemap returns503/no-store/Retry-After. Signed SSR identity uses a dedicated `SSR_PROXY_SECRET`, not the JWT key or a `NEXT_PUBLIC_*` value. Real Next SSR tests verify this boundary.

## 10. API and frontend contracts

API base is `/api/v1`; health is `/health` outside that prefix. Root production UI is `https://riwaq-academy.org`, API is `https://api.riwaq-academy.org`; academy pages use `https://<subdomain>.riwaq-academy.org`. These are product endpoints, not operator credentials. Read actual route files for exact verbs, validation and middleware order.

| Prefix | Route file | Responsibilities |
|---|---|---|
| `/auth` | [auth.routes.ts](apps/backend/src/routes/auth.routes.ts) | Signup/login/me/logout/refresh/CSRF, reset/verification, Google and handoff wiring |
| `/public` | [public.routes.ts](apps/backend/src/routes/public.routes.ts) | Public teacher/catalog/course/reviews/sitemap projections |
| `/tenant` | [tenant.routes.ts](apps/backend/src/routes/tenant.routes.ts) | Academy configuration, identity and applicable owner operations |
| `/tenant/instructors` | [instructor.routes.ts](apps/backend/src/routes/instructor.routes.ts) | Academy assistants and permissions |
| `/courses` | [course.routes.ts](apps/backend/src/routes/course.routes.ts) | Content CRUD/ordering/access/enrollment/review/analytics routes |
| `/lessons` | [lesson.routes.ts](apps/backend/src/routes/lesson.routes.ts) | Stream access, interactions, attachments and quizzes |
| `/uploads` | [upload.routes.ts](apps/backend/src/routes/upload.routes.ts) | Purpose-scoped signed uploads, avatars and multipart lifecycle |
| `/students` | [student.routes.ts](apps/backend/src/routes/student.routes.ts) | Student roster/detail/management and own learning/requests |
| `/payments` | [payment.routes.ts](apps/backend/src/routes/payment.routes.ts) | Student receipts/settings/review/refunds/Paymob adapter |
| `/subscription` | [subscription.routes.ts](apps/backend/src/routes/subscription.routes.ts) | Tenant owner billing state/platform details/receipt submission |
| `/coupons` | [coupon.routes.ts](apps/backend/src/routes/coupon.routes.ts) | Coupon management and validation |
| `/progress` | [progress.routes.ts](apps/backend/src/routes/progress.routes.ts) | Student progress tracking |
| `/support` | [support.routes.ts](apps/backend/src/routes/support.routes.ts) | Ticket and message workflows |
| `/notifications` | [notification.routes.ts](apps/backend/src/routes/notification.routes.ts) | Recipient notification state |
| `/admin` | [admin.routes.ts](apps/backend/src/routes/admin.routes.ts) | Platform auth/team/academies/subscriptions/settings/finance/reports/audit |
| `/admin/usage`, `/usage/minio-audit` | [usage.routes.ts](apps/backend/src/routes/usage.routes.ts) | OWNER/FINANCE read-only measurement versus independently authenticated private MinIO audit ingress |
| `/admin/security`, `/admin/passkeys` | [adminSecurity.routes.ts](apps/backend/src/routes/adminSecurity.routes.ts) | Personal protected security versus public login/recovery ceremonies |

Important exact contracts:

- Public academy: `GET /public/tenants/:subdomain`; public course: `GET /public/tenants/:subdomain/courses/:courseId`. Anonymous reads expose published, non-deleted content; authorized staff draft previews stay protected.
- Admin passkey ceremonies: `POST /admin/passkeys/login/options`, `/login/verify`, `/recovery/options`, `/recovery/verify`.
- Protected security status is **`GET /admin/security`**, not an assumed `/security/status`. Registration/step-up options and verification are under `/admin/security/registration/*` and `/step-up/*`.
- Invitation API is `POST /admin/invitations/preview`, `/options`, `/accept` with token in the **JSON body**. Public frontend routes are `/admin-invite`, `/admin-recover` on the platform root.
- API errors generally expose an `error` and sometimes stable `code`; authentication/permission/lifecycle/rate-limit/step-up responses are distinct. Sensitive retry uses428 and an approval bound to the original operation. Keep frontend consumers in sync.
- Paginated collections use the existing `getPagination`/`paginationMeta` helpers. Do not expose entire personal/history collections without bounded pagination and role-sensitive projections.
- Payment/webhook authorization is not interchangeable with normal authenticated middleware; the public Paymob webhook relies on its validated provider signature and receipt/tenant/transaction checks.

## 11. UI, branding, SEO and PWA

### UX requirements

Arabic RTL is the default. Preserve responsive layouts, readable error/loading/empty states, accessible controls/focus/modal behavior and light/dark themes. Reuse existing components and semantic CSS tokens. Role-aware navigation helps users, while server authorization remains decisive. Expired academy UI explains billing state, blocks unavailable mutations and keeps renewal and authorized outstanding-payment/refund workflows accessible. Student UI retains eligible learning.

### Branding

The approved complete `رِواق` outlined wordmark is the established identity; the current approved app/search icon design is **blue `#2563EB` on opaque white `#FFFFFF`**. Normal tiles use72% wordmark width; maskable tiles use65% and preserve every letter/diacritic in the safe circle. SVG wordmark variants remain blue/white/ink for their intended surfaces. Regenerate through `npm run generate:brand -w frontend`; modify the deterministic vector generator, not individual bitmap outputs or an AI redrawing of the logo. Source: `apps/frontend/scripts/generate-brand-assets.mjs` and brand guide. This white-background approval supersedes older blue-tile policy.

### Public search behavior

- Platform title/identity includes real Arabic and English names, including رواق and Riwaq Academy; this is not a separate English translation of the entire site.
- Academy/course custom metadata is respected; absolute titles avoid appending the platform title template repeatedly.
- A course uses its academy's teacher icon rather than substituting its thumbnail; thumbnail remains sharing artwork. Missing staff does not generate a fake teacher or certification claim.
- Canonicals identify root, academy, course, pricing and policy URLs correctly. Root sitemap contains root public URLs; academy sitemaps contain that academy's published courses. Dates reflect actual content/DB changes, not request time.
- `robots.txt` advertises each hostname's sitemap. Private login/signup/admin/account/dashboard/learning/payment-result paths receive noindex while remaining crawlable as needed.
- JSON-LD reflects actual identity, instructors, catalog/prices/reviews and workflow. Correct answers/private data, invented durations, reviews and certifications are excluded. Use safe JSON serialization.
- One explicit favicon family replaces manual/automatic competing declarations. `BRAND_ASSET_VERSION` is a stable revision for the actual icon family; change only when assets change, allowing old CDN/browser tiles to refresh.
- Google search/indexing/ranking and external Business Profiles are not controlled by metadata alone. Automatic Search Console API submission and a dedicated teacher directory are proposed, not implemented.

### Installed app

`app/manifest.ts` configures the installable web app; `ServiceWorkerRegister` and `public/sw.js` manage registration/update. Static assets are cached; authenticated HTML navigations/API/signed streams are not general offline content. The white-icon rollout changed the static cache version and icon URLs. OS/browser installed icons can refresh on their own schedule. A PWA is not proof of native-store distribution or offline access to paid video.

## 12. Runtime, integrations and background work

| Dependency/config group | Responsibility and constraints |
|---|---|
| `DATABASE_URL`, Prisma | Persistent business/security data and migrations |
| `JWT_SECRET`, cookie/token settings | Session integrity; production secrets/cookie configuration validated at startup/preflight |
| `ROOT_DOMAIN`, CORS/frontend URLs | Tenant domain/origin policy; keep frontend/backend/proxy settings consistent |
| `SSR_PROXY_SECRET` | Dedicated server-only SSR identity signing, at least32 bytes and different from JWT key |
| `REDIS_URL` | Shared rate limits and cron locks; memory fallback is not equivalent to distributed protection |
| `AWS_*` / S3/MinIO configuration | Object storage, signed read/write and uploaded-object verification |
| `USAGE_INVENTORY_ENABLED`, `MINIO_AUDIT_*`, `MINIO_AUDIT_WEBHOOK_ENABLE` | Opt-in real inventory and authenticated pinned-MinIO audit ingestion; private persistent queue and observed-only coverage |
| SMTP or Resend | Optional provider-backed email; missing delivery is not successful send |
| Google OAuth configuration | Optional third-party login with validated account/tenant assignment |
| Paymob credentials/settings | Gateway adapter/verified callbacks; real operational availability requires provider configuration and end-to-end verification |
| `ADMIN_WEBAUTHN_ORIGIN`, `ADMIN_WEBAUTHN_RP_ID` | Explicit trusted root admin origin/RP, independent of request spoofing |
| `ALLOW_SUPER_ADMIN_BOOTSTRAP` | Controlled first-owner bootstrap; false in normal production operation |
| `REQUIRE_2FA_FOR_SUPER_ADMIN` | Legacy email-factor policy, not a bypass for passkey-enabled accounts |
| `SENTRY_DSN`, logs | Optional error tracking, request IDs and redacted attribution |

Read `.env.example` and `config/env.ts` for all current names/defaults. This document contains no actual deployment values for secrets. Local frontend `NEXT_PUBLIC_API_URL` is browser-facing; `INTERNAL_API_URL` is SSR-facing. Never move a server secret under the public prefix.

Usage measurement: [usage-metering.md](docs/usage-metering.md) defines actual tenant-prefix storage scans, UTC observed MinIO `api.tx` body bytes, provider authentication, persistent private queue and coverage gaps. Reads are OWNER/FINANCE only at `/admin/usage`; inventory is opt-in every15 minutes, bounded to25 academies. Unknown/stale/incomplete values are explicit; CDN cache hits, past traffic, provider loss and physical-storage overhead are not recovered or estimated. No consumption-based billing is established.

Background work in [cron.ts](apps/backend/src/cron.ts): hourly subscription-status synchronization; minute-based durable email processing; daily03:30 cleanup of completed/failed email jobs older than30 days. Timezone defaults to `Africa/Cairo`. Email queue stores retries/backoff with default5 attempts; delivery state follows provider outcome. Cron uses Redis advisory locks; unavailability/error can fall back to local execution, so that fallback is not proof of cross-replica exactly-once operation. Request-time lifecycle checks remain required even if cron is late.

Storage: preserve purpose-specific upload paths, content/type/size/ownership checks, attachment/avatar/receipt differences and multipart validation. Signed links expire; production cannot expose development-only direct-write surfaces. YouTube links require feature entitlement and allowed external-video policy. Watermarking and expiring links control access and deter leakage; they do not guarantee prevention of screen capture. The codebase does not establish a transcoding pipeline or universal DRM service.

## 13. Verification and acceptance

Use current `package.json`, [AGENTS.md](AGENTS.md), [README](README.md) and CI rather than relying on copied command defaults. Node22 matches the reviewed Docker/CI runtime; the older Node20 minimum in the agent guide is not the preferred current setup. PostgreSQL/Redis/storage requirements depend on the checks being run.

| Check | Root command / entry |
|---|---|
| Install reproducibly | `npm ci` |
| Database client | `npm run generate:database` |
| Backend typecheck/build | `npm run typecheck:backend`, `npm run build:backend` |
| Frontend lint/UI/build | `npm run lint`, `npm run test:ui -w frontend`, `npm run build:frontend` |
| Full backend regression | `npm run test:backend` |
| Production-mode general HTTPS journey | `npm run test:e2e` |
| Trusted admin HTTPS journey | `npm run test:admin:https` |
| Real SSR metadata/context test | `node_modules/.bin/tsx --test apps/frontend/src/lib/__tests__/publicSSR.integration.test.ts` |
| Operational/restore/offsite/release tests | `scripts/__tests__/` and CI steps; inspect each prerequisite and target first |
| Runtime dependency gate | `npm audit --omit=dev --audit-level=high` |
| Operational preflight | `bash scripts/preflight.sh` |
| Exact release verification | `bash scripts/release-verify.sh <full-sha> <https-health-url>` |

Backend tests reset a **real disposable PostgreSQL database**. `TEST_DATABASE_URL` controls that target; the test env intentionally ignores `DATABASE_URL`. Keep the force-exit behavior and test-specific migrations. General/admin HTTPS journeys use their isolated test databases, production-style secure cookies/CSRF and Redis; the admin journey refuses a database other than its documented test name. Confirm actual hosts/DB names before any reset or restore. Tests of synthetic authenticators do not establish real-device biometric enrollment.

### Acceptance matrix for risky changes

- Cross-tenant target/related IDs, actor-role/permission mismatch and private-field projection.
- Anonymous/student/staff/platform actors, suspended/deleted accounts/content and draft versus published reads.
- Trial active/end/grace/frozen/cancelled and explicit tenant suspension; protected existing-student learning and blocked new commerce.
- Duplicate/concurrent payment review, refund versus another purchase, idempotency mismatch and provider callback replay/signature/amount/ownership.
- Challenge/code/invitation replay, expiry, account/version/path binding, session revocation and last-owner preservation.
- Upload key/type/size/ownership/multipart verification and signed-link access/expiry.
- Student-safe quiz data, repeated submission, essay grading and unlock prerequisites.
- Real public HTML/head/canonical/noindex/sitemap/icon output; API outages differ from missing content.
- Deploy checks match checkout, both running image IDs/labels and healthy backend runtime; backup components are paired.

### Evidence and capacity limits

Application snapshotfc6c03d passed CI38030568543: backend458, UI201, real SSR1, trusted admin HTTPS20 plus existing E2E/build/type/lint/operational/dependency gates. Deployment evidence recorded32 passing preflight checks and23 public checks. These are **dated historical results**, not a substitute for verifying new changes.

Account quotas do not measure concurrent users or students watching video. Earlier isolated pressure tests include failures at high load and limited-duration successes; use [pressure verification](docs/audits/2026-10-09-pressure-verification.md) and [load remediation](docs/audits/2026-10-09-load-remediation.md) for workload/infrastructure details. No SLA, requests-per-second limit or sustainable viewer capacity is declared by this PRD. New capacity claims require a bounded representative workload, resource measurements, duration, error/latency criteria and actual evidence.

## 14. Production, backup and recovery

Inspect current runtime/repository state before acting; production is not automatically the GitHub default branch. At the SEO release recorded on 10 October, application `fc6c03d` was deployed while PR #3/PR #4 remained separate integration work. Later documentation-only commits do not imply different application images. Verify the current remote state instead of assuming these dated facts remain true.

### Deployment contract

1. Build from an identified immutable source commit and record image/runtime metadata.
2. Run the required tests/gates for the changed artifact; inspect migration compatibility and current release state.
3. Take and verify a fresh **paired PostgreSQL/object-storage** snapshot with frozen application writes; retain a compatible rollback path.
4. Use `migrate deploy` for production migration history. `db push` is a development tool, not a production upgrade replacement. Legacy baselining needs explicit verified migration history.
5. Recreate only intended application services, then verify exact source/image/runtime IDs, HTTPS health, relevant public/auth flows and environment/infrastructure invariants.
6. Record actual outcomes and revert safely or repair the concrete failure. Database compatibility alone does not prove authorization compatibility.

Read [release verification](docs/RELEASE_VERIFICATION.md) and [production agent runbook](docs/PRODUCTION_UPGRADE_AGENT.md); inspect actual deploy/source/preflight scripts before execution.

### Backup/recovery contract

`backup.sh` produces a PostgreSQL custom-format dump and corresponding MinIO object mirror, verifies them and records snapshot consistency. Default freeze pauses application writes and resumes afterward. Normal backup retention is 30 days. Restore uses the matching database **and** object snapshot through `scripts/restore.sh`; stop writers, take a safety snapshot, verify the target/archive and restore state, then recheck known data/storage/auth/health. A partial/dirty restore blocks normal release readiness. Do drills against disposable resources, not the live tenant database.

Encrypted off-site scripts exist, but [OFFSITE_BACKUP.md](docs/OFFSITE_BACKUP.md) records the external destination as unconfigured in the reviewed state. Local encrypted files or local recovery drills do not create off-site redundancy. Confirm separate storage, restricted credentials, recovery-key ownership and an independent recovery rehearsal before claiming operational off-site backup.

**Admin rollback boundary:** release `1dd5f51` predates platform roles/passkey enforcement and is not an authorization-compatible fallback after real staff/key onboarding. Preserve the new policy or prevent affected account access before serving an older backend. For the SEO update, the preceding `1b93dfa` administrator-security release is compatible. Reevaluate this relationship for future schema/policy changes; do not copy these SHAs as an evergreen rollback instruction.

## 15. Implemented versus proposed

**Security follow-up (11 October 2026):** [authorized assessment](docs/audits/2026-10-11-security-assessment.md) reproduced a draft-content authorization gap and CORS rejection status defect. [Remediation](docs/audits/2026-10-11-security-fixes.md) adds a visibility guard before direct learning endpoints and deliberate 403 origin rejection. Consult the remediation report for source/runtime verification; the original assessment remains historical evidence.

| Capability | Reviewed status |
|---|---|
| Multi-tenant catalogs, protected content, student/teacher/admin UI | Implemented; actual access/feature checks still apply |
| Seven-day full ULTRA trial and student-protecting billing expiry | Implemented |
| Archival, purchased-rights protection and selling-course quotas | Implemented and deployed; existing archived buyer/public visibility verified |
| Actual storage and observed MinIO download measurement | Deployed and enabled; actual inventories and provider range-read events verified; no new pricing and coverage limits disclosed |
| Manual receipts, review, refunds and academy subscription receipts | Implemented; external manual money movement is outside the application transition |
| Platform independent roles/passkeys/security/invitations/audit | Implemented and deployed; each human must enroll their real device |
| Public Arabic/English brand identity, academy/course metadata, automatic per-host sitemaps, white app icons | Implemented and deployed |
| Google Search Console submission API integration | **Proposed only**; no service credentials/authorization/job implementation established |
| Dedicated scalable public teacher-directory product | **Proposed only**; existing top-teacher widgets/public APIs are not that directory |
| Search Console ownership/indexing submissions for every academy | External operator/account work; completion not established by code deployment |
| Custom-domain self-service and certificate automation | Field/offering exists; shared-tier entitlement disabled, complete workflow not established |
| Paymob online processing | Adapter/routes exist; production capability depends on configured provider and independent live verification |
| Configured email delivery, Sentry and external storage variants | Integration-dependent; verify actual configuration and provider outcome |
| Off-site backup destination/independent redundancy | Scripts/local drills exist; external configuration not established in reviewed docs |
| Native mobile apps, universal DRM, guaranteed ranking, unlimited shared-SaaS tier | Not established implemented capabilities |

### Future success criteria, not existing features

If requested, Search Console automation should use verified domain ownership and scoped Google authorization, tenant lifecycle events, durable retry/idempotency, observable submission status and no ranking guarantees. A teacher directory should index only approved public academies, paginate/search with bounded queries, respect visibility and link to canonical subdomains. Custom domains require explicit ownership verification, routing/TLS/origin/cookie/SEO isolation and tested rollback, not only writing `customDomain`.

## 16. Maintenance and reference index

This file should remain a coherent snapshot. When changing behavior, update the relevant requirement, actor/plan/lifecycle table, affected journey, data/API map and acceptance cases in the same change. Keep proposals labeled. Record the reviewed date/revision and reference new evidence; do not carry old test counts forward as current results. Future agents must validate package/script/route/schema changes since the reviewed application SHA.

| Topic | Deeper reference |
|---|---|
| Setup/scripts/test environment | [README](README.md), [AGENTS](AGENTS.md), root/workspace package manifests |
| Core data/constraints/history | [Prisma schema](packages/database/prisma/schema.prisma), [migrations](packages/database/prisma/migrations/) |
| Admin team/passkeys product/security | [design](docs/superpowers/specs/2026-10-09-admin-team-passkeys-design.md), [audit](docs/audits/2026-10-10-admin-team-passkeys.md) |
| SEO/icon product/evidence | [design](docs/superpowers/specs/2026-10-10-seo-brand-discovery-design.md), [audit](docs/audits/2026-10-10-seo-brand-discovery.md) |
| Scenario/expiry/payment/security regression evidence | [scenario fixes](docs/audits/2026-10-09-scenario-fixes.md), [scenario audit](docs/audits/2026-10-09-scenario-audit.md) |
| Capacity/performance evidence | [pressure report](docs/audits/2026-10-09-pressure-verification.md), [remediation](docs/audits/2026-10-09-load-remediation.md) |
| Branding/component usage | [brand guidelines](docs/brand-guidelines.md), `app/globals.css`, brand generator and tests |
| Policy copy/review ownership | [editorial checklist](docs/policies/owner-editorial-checklist.md), `components/policies/` |
| Release operation | [RELEASE_VERIFICATION](docs/RELEASE_VERIFICATION.md), [PRODUCTION_UPGRADE_AGENT](docs/PRODUCTION_UPGRADE_AGENT.md) |
| Off-site recovery | [OFFSITE_BACKUP](docs/OFFSITE_BACKUP.md), backup/restore/offsite scripts and operational tests |

**Suggested handoff prompt:** “Read `AGENTS.md` and `PRD.md`, inspect the current branch and source files for the requested feature, then implement my requested change while preserving tenant isolation, subscription/student protection, financial idempotency and administrator security. Verify the affected behavior and update the PRD if the approved product rule changes.”

## Module purchases (October 2026)

New independent sales use Module.isIndependentlyPurchasable/price and ModuleEnrollment. A module purchase grants all current and future lessons in that module. Full-course and historical lesson entitlements remain valid. New individual lesson purchases are rejected. ULTRA and eligible trials use the existing entitlement policy. Manual approval and signed Paymob callbacks activate module access; refunds reverse only the corresponding scope. Protected module deletion is refused; course archiving preserves access and private library visibility. Module receipts and entitlements participate in tenant serialization and content protection.

## Student profile completion (October 2026)

Registration requires a plausible phone number (Arabic/Persian digits and formatting normalize before storage). Student sessions with missing phone, missing names or Google fallback names can sign in and edit their profile, but cannot access authenticated course content, progress, purchases or lesson streams/quizzes. Anonymous lesson streams require sign-in. Existing grants remain intact. Google sign-in itself remains available; the client routes incomplete students to account completion and returns them to a validated local destination after saving. Staff preview is exempt. Phone format validation is not phone ownership verification.

## Email OTP recovery policy (23 October 2026)

Email-factor administrator login accepts only the current emailed one-time code. It never issues or accepts email-login backup codes; the legacy generation endpoint returns 410. Existing loginOtpBackupCodes values are revoked by migration. A verified email code opens the dashboard directly. This policy concerns legacy email OTP login; the independent enrolled-passkey administration lifecycle is unchanged.


## Administrator dashboard readability (23 October 2026)

Academy usage shows English digits, human-readable binary-scaled B/KB/MB/GB units, separate file storage and observed monthly download metrics, and clear missing/incomplete measurements. Diagnostics and infrastructure caveats remain available in expandable details. No quotas, costs or guaranteed total bandwidth are inferred. Team roles have plain-language explanations; device-based sign-in setup is explained and visually secondary for accounts that have not enabled it. Existing team authorization, passkey enrollment and session-revocation semantics are preserved.


Finance ledgers adapt to the available content width: wide layouts use wrapping, fixed-layout tables; narrower layouts show labeled records with all values and actions available without horizontal scrolling. Both student receipts and academy subscriptions follow this presentation; finance permissions and approval behavior are unchanged.


ULTRA list pricing is EGP 1,499/month or EGP 14,990/year (ten monthly payments; two months saved). New subscription submissions validate these amounts; already stored subscription payments retain their original amount.


Administrator sign-in uses a single compact card with credentials and the required second-factor step. Marketing panels and decorative backgrounds are removed; enrolled-device sign-in remains available under an expandable option. Application install prompts do not appear on administration routes. Authentication, recovery eligibility and rate-limit policy are unchanged.


## Approved visual identity (23 October 2026)

The approved logo is concept C, with the kasra under ر. The source outline and approved reference live under `apps/frontend/branding`; the deterministic brand generator exports the full wordmark family, white-background app/favicons, OG artwork and safe-square social avatars. Asset version `20261023-concept-c-white` refreshes metadata and UI references. Academy-owned custom logos are preserved.

The default Open Graph/share artwork uses a white background, blue wordmark and dark Cairo supporting copy. The white social avatar is the recommended primary profile image; the blue avatar remains an optional alternate.

Brand refinement (2026-10-23): transparent in-app SVG wordmarks; soft neutral gray sharing artwork with a larger centered logo and smaller supporting copy. Profile and installation icons retain opaque canvases.

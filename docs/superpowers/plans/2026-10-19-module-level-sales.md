# Module Level Sales Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace new individual-lesson sales with independently priced module sales while preserving existing course and lesson purchase rights.

**Architecture:** Add a first-class `ModuleEnrollment` entitlement and module sale fields, then route payment approval and every student content gate through that entitlement. Preserve `Enrollment` for full courses and `LessonEnrollment` for historic individual lesson purchases. Update teacher editing, student curriculum, and checkout to present module purchases.

**Tech Stack:** TypeScript, Express, Prisma, PostgreSQL, Next.js App Router, React, Node.js built-in test runner, Supertest.

**Spec:** [docs/superpowers/specs/2026-10-19-module-level-sales-design.md](../specs/2026-10-19-module-level-sales-design.md)

## Global Constraints

- “A student who purchases a module can access all lessons, quizzes, and attachments in that module. Other modules remain locked unless the student also has an active course enrollment or purchases them separately.”
- “Lessons added to a purchased module later are included for its existing buyers without another charge.”
- “Archiving a module or its course hides it from new sales but does not revoke access already purchased.”
- “New individual-lesson sales are replaced by module sales. Existing lesson purchases remain valid and retain their current access.”
- “Subscription expiry prevents new purchases/enrollments but does not revoke already purchased access.”
- “Existing teacher-set course prices and the platform's 0% sales commission remain unchanged.”
- No existing payment or enrollment row is deleted or broadened.
- Keep all payment and entitlement operations tenant-isolated, idempotent, and transactional.

---

## File map

- `packages/database/prisma/schema.prisma` and a new migration define module sale fields, module enrollments, and receipt attribution.
- `apps/backend/src/controllers/course.controller.ts` owns teacher module editing, public module data, and course enrollment status.
- `apps/backend/src/controllers/payment.controller.ts` and `coupon.controller.ts` own checkout, manual receipts, online payment confirmation, discounts, and receipt approval.
- `apps/backend/src/controllers/lesson.controller.ts`, `interaction.controller.ts`, `progress.controller.ts`, and `quiz.controller.ts` currently enforce student access at separate routes; a shared access helper will prevent one content surface from missing module entitlements.
- `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/page.tsx` owns teacher curriculum editing.
- `apps/frontend/src/components/ModuleSalesControls.tsx` owns the focused module sale toggle and price input.
- `apps/frontend/src/components/CourseCurriculum.tsx`, `EnrollmentCheckout.tsx`, and `apps/frontend/src/app/[tenant]/courses/[courseId]/lessons/[lessonId]/page.tsx` own learner purchase and access UI.
- `apps/backend/src/__tests__/setup.ts` resets/seeds the PostgreSQL test database; add focused API integration coverage in `module-sales.test.ts` and extend payment/access test coverage where existing suites already cover those flows.

## Task 1: Add module sales and enrollment persistence

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create: `packages/database/prisma/migrations/<timestamp>_add_module_sales/migration.sql`
- Test: `apps/backend/src/__tests__/module-sales.test.ts`
- Modify: `apps/backend/src/__tests__/setup.ts`

**Interfaces:**
- Produces `Module.isIndependentlyPurchasable: Boolean`, `Module.price: Decimal?`, `Module.moduleEnrollments: ModuleEnrollment[]`.
- Produces `ModuleEnrollment` with `studentId`, `moduleId`, `tenantId`, `status`, timestamps, and unique `(studentId, moduleId)`.
- Produces nullable `PaymentReceipt.moduleId` while retaining the existing course and lesson relations.

- [ ] **Step 1: Add a failing teacher API test**

In `module-sales.test.ts`, seed a course/module, log in the tenant teacher, submit a module update, then assert the module readback has the configured sale state and price. Keep the HTTP body untyped so this test compiles against the old Prisma client.

```ts
const update = await teacher.put(`/api/v1/courses/modules/${data.moduleA.id}`)
  .set("x-tenant-subdomain", data.tenantA.subdomain)
  .send({ isIndependentlyPurchasable: true, price: 75 });
assert.equal(update.status, 200);
assert.equal(update.body.module.isIndependentlyPurchasable, true);
assert.equal(Number(update.body.module.price), 75);
```

- [ ] **Step 2: Run only the new test and verify the feature assertion fails**

Run: `npx tsx --test --test-force-exit apps/backend/src/__tests__/module-sales.test.ts`

Expected: the request does not return the persisted module sale fields. Fix test setup/authentication errors before proceeding; do not treat a database connection error as the expected failure.

- [ ] **Step 3: Add schema, migration, and fixture reset support**

Add the fields/relations above, an additive SQL migration with `ALTER TABLE`/new table/indexes, and include `ModuleEnrollment` in the explicit table reset list in `setup.ts`. Do not alter existing lesson enrollments or receipt rows.

- [ ] **Step 4: Generate Prisma and verify migration/schema**

Run: `npm run generate:database && DATABASE_URL="${TEST_DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/riwaq_test?schema=public}" npm run migrate:deploy -w @riwaq/database`

Expected: Prisma client generation and migration deployment both succeed against the configured development/test databases. Inspect migration SQL to confirm no existing rows are deleted.

- [ ] **Step 5: Re-run the focused test**

Run: `npx tsx --test --test-force-exit apps/backend/src/__tests__/module-sales.test.ts`

Expected: persistence assertions still fail until Task 2 adds controller support; confirm failure is still the expected missing module update behavior.

## Task 2: Implement teacher controls, safe payment attribution, and enrollment approval

**Files:**
- Modify: `apps/backend/src/controllers/course.controller.ts`
- Modify: `apps/backend/src/controllers/payment.controller.ts`
- Modify: `apps/backend/src/controllers/coupon.controller.ts`
- Test: `apps/backend/src/__tests__/module-sales.test.ts`
- Test: `apps/backend/src/__tests__/payment-workflow.test.ts`
- Test: `apps/backend/src/__tests__/paymob-payment.test.ts`

**Interfaces:**
- Consumes `Module` sale fields and `ModuleEnrollment` from Task 1.
- Produces a tenant-checked module checkout payload using `{ courseId, moduleId, amount, idempotencyKey, ...receiptFields }`.
- Produces exactly one active module enrollment after an approved manual receipt or a verified Paymob transaction.

- [ ] **Step 1: Add failing coverage for saving, validation, and tenant isolation**

Extend `module-sales.test.ts` to assert a positive module price can be saved, an enabled sale with a missing/zero/negative price is rejected, a disabled sale is omitted from new purchase options, a module from another tenant cannot be modified or purchased, and a non-ULTRA academy cannot activate or buy a module independently.

- [ ] **Step 2: Verify the tests fail for the expected unsupported sale fields**

Run: `npx tsx --test --test-force-exit apps/backend/src/__tests__/module-sales.test.ts`

Expected: the test fails on sale-field persistence or missing validation, not on login or fixture setup.

- [ ] **Step 3: Implement module update/read validation**

Persist module sale fields in `updateModule`, return them from module/course reads, require a strictly positive finite price when sale is enabled, and reject cross-tenant module/course combinations.

- [ ] **Step 4: Add failing manual-payment coverage**

Test a module receipt at the module price; assert it stays pending and does not grant access before approval, then assert approval records `moduleId`, `courseId`, and `priceAtPurchase` and creates one `ModuleEnrollment`. Add a second approval/idempotency attempt and assert the entitlement count stays one.

- [ ] **Step 5: Add failing Paymob module-payment coverage**

In `paymob-payment.test.ts`, initiate/confirm a module purchase with a verified callback and assert the same receipt attribution and one entitlement. Include a mismatched amount and a cross-tenant module case which must not grant access.

- [ ] **Step 6: Implement module checkout and both approval paths**

Extend receipt submission, Paymob initiation/verification/webhook, manual approval, and amount verification to accept a module purchase. Resolve module under both its course and tenant, use the module's sale price as `priceAtPurchase`, and create its unique enrollment only in the transaction that approves payment. Reject newly submitted lesson-scoped purchases while preserving existing lesson receipts for review. Keep full-course checkout behavior unchanged.

- [ ] **Step 7: Extend coupon validation without broadening lesson coupons**

Add a failing test showing a course-wide coupon can only discount the module when current coupon rules allow it, while a lesson-specific coupon cannot discount the full module. Add module input to coupon validation and apply the existing eligibility rules to the module's course context.

- [ ] **Step 8: Verify focused payment suites**

Run: `npx tsx --test --test-force-exit apps/backend/src/__tests__/module-sales.test.ts apps/backend/src/__tests__/payment-workflow.test.ts apps/backend/src/__tests__/paymob-payment.test.ts`

Expected: all new module scenarios and existing course/lesson payment behavior pass.

## Task 3: Apply module entitlement to every student content gate

**Files:**
- Create: `apps/backend/src/utils/lessonAccess.ts`
- Modify: `apps/backend/src/controllers/lesson.controller.ts`
- Modify: `apps/backend/src/controllers/interaction.controller.ts`
- Modify: `apps/backend/src/controllers/progress.controller.ts`
- Modify: `apps/backend/src/controllers/quiz.controller.ts`
- Modify: `apps/backend/src/controllers/course.controller.ts`
- Test: `apps/backend/src/__tests__/module-sales.test.ts`
- Test: `apps/backend/src/__tests__/learning-hardening.test.ts`

**Interfaces:**
- Produces `hasLessonAccess({ studentId, lessonId, moduleId, courseId, tenantId })` or an equivalent typed helper returning whether an active course enrollment, module enrollment, legacy lesson enrollment, or valid free access grants the lesson.
- A module enrollment grants access to every current and later lesson attached to that module, but not sibling modules.
- Course enrollment status returns active module IDs and preserves active legacy lesson IDs for the student curriculum UI.

- [ ] **Step 1: Add failing access tests for three purchase scopes**

Assert a full-course buyer can access two modules, a module buyer can access each lesson in only the purchased module, and a legacy lesson buyer can access only that lesson. Assert a pending receipt does not count as an entitlement.

- [ ] **Step 2: Verify the module access assertions fail before access wiring**

Run: `npx tsx --test --test-force-exit apps/backend/src/__tests__/module-sales.test.ts`

Expected: course and legacy lesson cases continue to pass; module buyer is denied by at least one current student access endpoint.

- [ ] **Step 3: Implement and unit-test the shared access helper**

Have the helper enforce tenant identity and active status for all three entitlement types. Keep free-preview and free-course rules explicit at each call site so subscription expiry cannot revoke a paid module entitlement.

- [ ] **Step 4: Add failing coverage for all content surfaces and enrollment status**

For a module buyer, exercise lesson detail/video authorization, lesson attachment/comment read, comment/like interaction, progress updates, quiz fetch, and quiz submission. For a neighboring module, assert protected routes return 403. Verify the enrollment-status response lists purchased module IDs. Add a lesson to the purchased module and assert the same buyer can open it without creating another enrollment.

- [ ] **Step 5: Use the shared access helper in all protected controllers**

Replace duplicated student course/lesson enrollment checks in the named controllers with the same module-aware policy. Keep staff preview, free preview, suspension, and tenant isolation behavior intact.

- [ ] **Step 6: Preserve entitlement through archiving and expiry**

Add integration cases for a soft-archived purchased module/course and an expired teacher subscription. Assert existing module buyers keep learning access, while new checkout/enrollment attempts are rejected and archived modules are not offered for new sale.

- [ ] **Step 7: Verify access regression suites**

Run: `npx tsx --test --test-force-exit apps/backend/src/__tests__/module-sales.test.ts apps/backend/src/__tests__/learning-hardening.test.ts apps/backend/src/__tests__/content-soft-delete.test.ts apps/backend/src/__tests__/subscription-lifecycle.test.ts`

Expected: module buyer, historical lesson buyer, and existing course buyer flows pass; no access leaks to other tenants or modules.

## Task 4: Replace teacher and student lesson-sale UI with module-sale UI

**Files:**
- Modify: `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/page.tsx`
- Modify: `apps/frontend/src/components/CourseCurriculum.tsx`
- Modify: `apps/frontend/src/components/EnrollmentCheckout.tsx`
- Modify: `apps/frontend/src/app/[tenant]/courses/[courseId]/lessons/[lessonId]/page.tsx`
- Create: `apps/frontend/src/components/ModuleSalesControls.tsx`
- Create: `apps/frontend/src/components/ModuleSalesControls.test.tsx`
- Test: `apps/frontend/src/components/CourseCurriculum.test.tsx`
- Create: `apps/frontend/src/components/EnrollmentCheckout.test.tsx`

**Interfaces:**
- Teacher module editor saves the module sale toggle and price through `PUT /courses/modules/:moduleId`.
- Student checkout takes `{ courseId, moduleId, moduleTitle, modulePrice }` for module purchases and retains `{ courseId }` for whole-course purchases.
- Enrollment status exposes purchased module IDs alongside current course and historical lesson status.

- [ ] **Step 1: Add failing tests for teacher module controls, student module display, and checkout**

In `ModuleSalesControls.test.tsx`, verify enabling sale reveals the price input, disabling sale hides it without losing its value, and zero/negative prices cannot be submitted. In curriculum tests, verify a locked purchasable module shows `شراء الوحدة` with its price, a purchased module shows its lessons without a second purchase action, and another module stays locked. In checkout tests, verify the submitted payload carries the module ID and module price.

- [ ] **Step 2: Run focused frontend tests to verify they fail**

Run: `cd apps/frontend && npx tsx --test src/components/ModuleSalesControls.test.tsx src/components/CourseCurriculum.test.tsx src/components/EnrollmentCheckout.test.tsx`

Expected: the tests fail because current UI only models per-lesson purchases.

- [ ] **Step 3: Implement module controls and replace lesson sale controls in teacher editor**

Implement `ModuleSalesControls` as a controlled component with `isIndependentlyPurchasable`, nullable `price`, and `onChange(next)` props. Render it once per module in the course editor, remove new individual-lesson sale toggle/price controls, and validate positive price client-side while retaining backend validation as authoritative. Keep lesson descriptions, media, preview, and quiz controls unchanged.

- [ ] **Step 4: Update student curriculum and checkout**

Show sale state/price at module level, request one purchase for a module, and show a purchased badge when module access is active. Keep course-wide checkout. Preserve legacy single-lesson purchased indicators if the enrollment status contains a historical `LessonEnrollment`.

- [ ] **Step 5: Verify UI regression tests and typecheck**

Run: `cd apps/frontend && npx tsx --test src/components/ModuleSalesControls.test.tsx src/components/CourseCurriculum.test.tsx src/components/EnrollmentCheckout.test.tsx`

Then from the repository root run: `npm run typecheck:backend`

Expected: focused frontend tests pass and backend types still compile against the generated Prisma client.

## Task 5: End-to-end compatibility review and verification

**Files:**
- Review: all files modified in Tasks 1–4.

- [ ] **Step 1: Run backend tests with migrations applied**

Run: `npm run test:backend`

Expected: full PostgreSQL-backed suite passes, including the new additive migration.

- [ ] **Step 2: Run frontend lint and production build**

Run: `npm run lint && npm run build:frontend`

Expected: no lint or production-build errors from the UI and checkout changes.

- [ ] **Step 3: Run backend typecheck/build and Prisma validation**

Run: `npm run typecheck:backend && npm run build:backend && npx prisma validate --schema packages/database/prisma/schema.prisma`

Expected: backend compiles and Prisma reports a valid schema.

- [ ] **Step 4: Review the final diff for compatibility and data safety**

Run: `git diff --check && git status --short && git diff --stat`

Verify that the additive migration does not delete historical rows; no existing course prices or course purchase semantics changed; no unrelated pre-existing dirty file was overwritten; and legacy lesson buyers retain access.

- [ ] **Step 5: Commit only feature files after verification**

Stage the module-sales migration, related backend/frontend files and tests. Commit with `feat: sell course modules independently`. Do not stage the unrelated existing working-tree changes.

## Self-review

- Persistence and migration: Task 1.
- Teacher setup and validation: Task 2 and Task 4.
- Manual/Paymob payments, coupons, saved prices, idempotency: Task 2.
- Course/module/legacy lesson entitlements and all protected routes: Task 3.
- Learner-facing price, checkout, and purchased status: Task 4.
- Archive, future lesson additions, subscription expiry, tenant isolation, refund compatibility, and legacy data: Tasks 2, 3, and 5.
- The plan keeps the accepted `ModuleEnrollment`/`moduleId` naming consistent across the schema, controllers, API, UI, and tests.

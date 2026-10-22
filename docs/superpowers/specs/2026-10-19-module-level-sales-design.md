# Module Level Sales Design

## Goal

Let teachers sell an entire course module (unit) independently, replacing new individual-lesson sales while preserving existing learner entitlements and course-wide purchases.

## Approved product behavior

- A teacher can mark a module as independently purchasable and set one EGP price for it.
- A student who purchases a module can access all lessons, quizzes, and attachments in that module. Other modules remain locked unless the student also has an active course enrollment or purchases them separately.
- Lessons added to a purchased module later are included for its existing buyers without another charge.
- Archiving a module or its course hides it from new sales but does not revoke access already purchased. Existing buyers retain access to the purchased learning content.
- A complete course purchase continues to grant access to every module in that course.
- New individual-lesson sales are replaced by module sales. Existing lesson purchases remain valid and retain their current access.
- The feature uses the same subscription eligibility gate as individual-lesson sales today (ULTRA). Subscription expiry prevents new purchases/enrollments but does not revoke already purchased access.
- Existing teacher-set course prices and the platform's 0% sales commission remain unchanged.

## Recommended approach

Add a first-class module entitlement instead of creating a separate lesson entitlement for every lesson in the module. A `ModuleEnrollment` record makes the purchase scope explicit, supports future lessons added to that module, and avoids turning a single sale into an unbounded set of lesson rows. Keep `LessonEnrollment` for legacy purchases.

## Data model

- Add module sale fields: an independently-purchasable flag and nullable EGP price. Validation requires a positive price when sale is enabled; disabling sale must not alter existing purchases.
- Add `ModuleEnrollment`, keyed uniquely by student and module, with tenant ownership, active status, and timestamps, following existing enrollment conventions.
- Add nullable `moduleId` and its relation to `PaymentReceipt`; retain `courseId` for course context and reporting. Module purchase receipts store `priceAtPurchase` so later price changes do not rewrite payment history.
- Add indexes and tenant-safe uniqueness/relations consistent with the existing schema.
- Keep existing lesson sale columns, enrollment records, and receipts intact for backwards compatibility and historical reporting. Do not convert a historical lesson purchase into a whole-module purchase.
- Use an additive Prisma migration; no existing payment or enrollment row is deleted or broadened.

## Purchase and access flow

1. Teacher enables independent sale on a module and sets its price in the course curriculum editor.
2. The public course curriculum shows a module purchase action and price. It does not offer new individual lesson purchase actions.
3. Checkout accepts a module identifier, validates tenant/course/module ownership, sale status, positive price, subscription health, coupon eligibility, and idempotency, then creates a pending receipt (or the existing automatic free-coupon flow where applicable).
4. Both manual receipt approval and online payment confirmation create the unique active module entitlement transactionally with payment status changes. Duplicate submissions must not create duplicate entitlements.
5. A shared access decision recognizes, in order, full course enrollment, a module entitlement covering the lesson, legacy lesson enrollment, or a permitted free preview/free course. Subscription health only gates new enrollment/purchases; it must not gate an existing approved entitlement.
6. Apply the same access rule to lesson/video delivery, attachments, comments/likes, progress, quizzes and quiz submissions. Teacher/staff preview behavior remains as it is today.
7. Existing buyers keep access when the module or course is archived. Archiving prevents new discovery and purchases; it does not delete enrollment or payment history.

## Content changes after a module sale

- New lessons added to the purchased module are included automatically.
- Existing lessons may be updated without changing the entitlement.
- Removing or moving purchased lessons out of the module must not silently revoke buyers' access. Preserve access through the existing soft-delete/content-history behavior or reject a structure change that would make a purchased lesson inaccessible. Physical deletion must never cascade away a purchase record.
- Changing module price or disabling future sale does not affect existing buyers or recorded purchase prices.

## UI changes

- Replace per-lesson individual sale controls in the teacher editor with module-level sale toggle and price input.
- Show sale status and module price in the editor and public curriculum.
- Provide a clear `شراء الوحدة` action and confirmation total in checkout; after purchase, show the unit as purchased and expose its lessons.
- Preserve the full-course purchase action and legacy `تم شراء الحصة` display only for historical lesson enrollments where useful.

## Compatibility and operational rules

- Existing pending lesson receipts can still be reviewed and completed under their original lesson scope; new lesson-scoped receipts are no longer created after the module-sale change is enabled.
- Existing course receipts, coupons, payment methods, refund records, and student progress keep their current meanings.
- Course-scoped coupons may discount a module only if the existing coupon policy treats that coupon as valid for every purchase in the course. Lesson-targeted coupons must not accidentally apply to an entire module.
- Purchase and approval flows remain tenant-isolated and transactional. Keep audit records for payment and entitlement changes.
- This design does not add new plan tiers, change course/student limits, or alter course prices.

## Verification requirements

- A course enrollment grants all lessons; a module entitlement grants only lessons in that module; a legacy lesson entitlement grants only its historical lesson.
- A pending module payment does not grant access; approving it grants access exactly once. Duplicate approval/idempotency does not duplicate entitlements.
- A module buyer can access lessons, quizzes, quiz submission, attachments, comments/likes, and progress in the purchased module, but cannot access another module.
- Adding a lesson to an owned module includes it for existing module buyers. Archiving the module/course, disabling future sale, changing its price, or expiring the teacher subscription does not revoke already-purchased access.
- New lesson-scoped purchase requests are rejected or omitted from checkout, while pending/historical lesson receipts can still be reviewed and existing lesson entitlements continue to work.
- Validate tenant boundaries, coupon scope, amount snapshots, payment webhook/manual approval paths, refund compatibility, and migration behavior.
- Run targeted backend tests, frontend tests for editor/curriculum/checkout, Prisma validation/generation, backend typecheck, and relevant lint/build checks.

## Alternatives considered

1. **First-class `ModuleEnrollment` (recommended):** explicit purchase scope, future module lessons are automatically included, and module access can be checked consistently.
2. **Create one `LessonEnrollment` per lesson in the module:** reuses existing access checks but makes a unit purchase depend on the current lesson list, mishandles future lessons, and obscures that one payment bought one module.
3. **Overload `LessonEnrollment` with a module scope:** avoids a new model but introduces nullable polymorphic ownership and weakens database constraints and reporting.

The first option is selected because it models the purchase directly and can preserve old lesson purchases without changing their meaning.

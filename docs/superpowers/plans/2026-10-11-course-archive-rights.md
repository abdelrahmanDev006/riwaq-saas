# Course archival and rights implementation plan

> Approved design executed in this session using subagent-driven-development; owner already authorized the product policy and selected measurement before pricing.

**Goal:** Retain student rights while making course quotas about current sales, with measurable infrastructure use.
**Architecture:** Explicit archive state, shared tenant/course serialization and access helpers, provider usage inventory/audit ingestion, UI lifecycle actions.
**Tech Stack:** Existing Express/Prisma/PostgreSQL, S3/MinIO, Next/React and node:test. No new dependency required.
**Spec:** docs/superpowers/specs/2026-10-11-course-archive-rights-design.md

## Global constraints

Tenant isolation, live roles/passkey assurance, expiry student protection, financial idempotency/refunds, non-deleted ancestors, safe public projections. No new prices, storage charges or unapproved finite student access. Node20+/CI22, PostgreSQL15 production/CI. No fixture/attack/reset in production. Preserve original dirty Desktop checkout. Current isolated branch codex/seo-brand-discovery starts at 31d1bcb. No GitHub merge.

## Task 1: Backend archive/rights/quotas

Owner: archive_backend. Files: schema and archive migration; course/payment/admin/tenant/public controllers; course routes; learning visibility/access controllers; quiz/attachment protection; focused integration tests. Own schema edits and coordinate metering model append with Task3. Do not edit frontend or app.ts/cron.ts/adminPolicy.ts (Task3 owns those integration points).

Produces isArchived, hasProtectedAccess staff projections; POST /courses/:id/archive and /restore; sale-slot stats and protected conflict code CONTENT_HAS_ACTIVE_RIGHTS with status409; quota denial403 with limitReached. Read helper must enforce precise archived lesson/course entitlement, not blanket guest preview/free access.

- [x] Write real DB regressions showing absent archive route/rights protections and active-only quota behavior; confirm red.
- [x] Add additive schema migration and guarded state transitions, shared concurrency boundary, protected mutation handling and archival access in existing read/write paths.
- [x] Verify own synthetic database with TEST_DATABASE_URL, focused existing expiry/refund/visibility/isolation tests; update obsolete deletion-policy expectations with explicit new semantics.
- [x] Submit scope/evidence to controller; coordinate review/fixes before integration.

## Task 2: Teacher/student UI

Owner: archive_ui. Files: frontend course list/builder, attachment/quiz controls as needed, My Courses/lesson navigation, relevant marketing quota copy and UI tests. No backend edits. Read frontend AGENTS and local Next docs plus UI skills. Consume Task1 API contracts above. Archived purchase navigation must avoid public course metadata route404: use authenticated course consumer for owned archive while keeping public SEO hidden.

- [x] Add behavior tests for archive/restore actions, preserved buyer access messaging, protected controls and server errors; establish red.
- [x] Implement separate archived filter/status, archive/restore actions and explicit sale-slot wording; handle rights conflicts without offering destructive workarounds. Do not claim all student accounts are active viewers.
- [x] Verify UI tests/types/lint as affected; report evidence, no production actions.

## Task 3: Consumption measurement

Owner: usage_metering. Files: separate usage service/controllers/routes/tests and migration; app.ts, csrf middleware, adminPolicy.ts, cron and admin consumption UI ONLY (coordinate Task2 to avoid any shared frontend file); operational metering docs. Do not edit main schema directly; send model blocks/Tenant relations to Task1's schema owner. Investigate primary MinIO audit source first; establish exact truthful metrics. No guessed byte estimate or pricing change.

- [x] Research deployed MinIO audit byte fields/auth/retry/duplication against primary source; record limitation if impossible.
- [x] Write bounded inventory and authenticated/deduplicated download aggregation tests, including failure/no-zero behavior, foreign tenant/role denial and secret redaction.
- [x] Implement actual measurement and owner/finance read UI with timestamps/source/error/completeness. Configure provider integration only during controller-approved deployment after tests; no direct server changes by subagent.
- [x] Verify own isolated database and provider fixture tests; submit exact deployment config contract and schema blocks.

## Task 4: Integrate, review, release

Owner: controller; may dispatch scoped task reviewers and final reviewer under skill.
- [ ] Inspect all outputs/diffs and resolve shared interfaces; maintain plan-specific ledger.
- [ ] Review each task against spec and code quality; route findings to implementers. Run focused cross-feature journeys, full CI and migrations on PostgreSQL15.
- [ ] Update PRD/model/route/ops references and audit with dated evidence, preserving historical reports.
- [ ] Commit/push branch and attach PR if a new PR is needed. Existing PR4 already attached; do not merge.
- [ ] Build immutable images/source, preflight, paired freeze-consistent backup; deploy only verified revision with safe migration/rollback handling. Enable metering with generated protected secret if supported; verify without exposing it.
- [ ] Scoped live public/private guards, archived existing eligible content read-only, actual usage telemetry health; cleanup owned local services and report actual outcomes/limits.

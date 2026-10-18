# Course archive, student rights and usage measurement

Approved user intent: implement the discussed archival/purchase safeguards and active-sale quotas. User explicitly selected usage measurement first, before storage quotas/prices. Existing deployment/GitHub authorization persists; no merge is authorized.

## Lifecycle

Add Course.isArchived boolean default false. Draft: !isPublished && !isArchived. Selling: isPublished && !isArchived. Archived: isArchived, with isPublished=false to ensure older/public readers fail closed. Deleted: deletedAt set. Archive stops discovery, sitemap/schema exposure, new registration of course purchases, coupons/checkouts and new free enrollment; active course/lesson entitlements retain their exact scope. Staff previews remain tenant-scoped. Restore archive publishes and consumes a sale slot only within effective plan quota. No time limit is retroactively added to student rights.

POST /api/v1/courses/:courseId/archive and /restore return {course,message}; authorized manage_courses staff, existing subscription guards. Expose isArchived and hasProtectedAccess on staff course responses for honest UI, not as a substitute for server authorization.

## Protection

Any ACTIVE course or lesson enrollment, APPROVED receipt or PENDING receipt protects the relevant content. Pending receipt protection preserves already-paid manual review. Protection ignores student suspension (suspension is not forfeiture). Refunded/rejected receipts and cancelled enrollments alone do not protect. Course entitlement protects all its current lessons; lesson entitlement protects that lesson, containing module and course deletion. Block course deletion and ordinary unpublish of protected courses; block protected module/lesson deletion, video removal/replacement and attachment deletion. Allow harmless metadata editing and additive content. Prevent quiz deletion/structural replacement and newly enabling sequential quiz locks from silently breaking purchased learning; existing staff may correct via a future audited versioning workflow, not invented here. Protect platform tenant hard deletion too when protected content exists.

Enforce critical races in the database/transactions: sale/enrollment creation and destructive content mutations must share a serialization boundary. New checkout/receipt submission requires selling course at mutation time; already-pending receipt settlement and existing refunds remain possible after archival. Include concurrent publish/restore quota and purchase-vs-delete/unpublish/archive tests.

Existing non-deleted unpublished courses with protected entitlements may be classified archived while remaining isPublished=false; never resurrect deleted content or publicly expose old drafts. Record backfill behavior/counts. Additive migration; rollback to an archive-unaware application is not fully functionality-compatible and must not be represented as safe routine rollback.

## Quotas

Plan maxCourses now counts selling (published, not archived, not deleted) courses. Drafts/archives do not consume sale slots. Creating a draft does not grant storage without limits; no new storage quota/pricing is invented. Publishing/restoring must use effective trial/plan limits and tenant-scoped serialized enforcement. Existing over-quota selling courses after downgrade are preserved; additional publication is denied until space is freed. Staff stats separate total/selling/draft/archived; usage.coursesUsed=selling. Plan price/features/student quotas remain unchanged.

## Metering

Measure actual object storage per tenant, including archived and orphan objects, with bounded paginated S3 inventory; explicit scan timestamp/error/completeness, never convert failure to zero. Collect actual object-store download bytes using authenticated provider audit events if the deployed MinIO schema supports a verifiable byte field. Deduplicate provider request IDs and aggregate monthly per tenant. Label object-store egress accurately; it does not include CDN cache hits. If a metric cannot be verified, show unavailable, not a fake estimate. No new charges, arbitrary quotas, billing commission, automatic deletion, DRM or retroactive viewing expiry. Admin OWNER/FINANCE can inspect consumption; roles remain enforced live. Raw URLs/auth tokens/student identity are not persisted in usage records. Trial and expired academy costs remain visible.

## Acceptance

Owner/instructor archive/restore UI explains rights; protected deletion/material removal/unpublish conflicts explain archiving. Students find archived purchased courses in My Courses, can open entitled content after billing expiry, and never purchase new archived access. Guests/new students cannot see archived catalog/schema/sitemap/media; partial lesson buyer cannot access other paid lessons. Refund and multiple-receipt behavior remain correct. Existing draft-security guards continue to deny ordinary draft content. Full CI on PostgreSQL15, production HTTPS journeys, actual migration tests and scoped live checks precede rollout with paired backup.

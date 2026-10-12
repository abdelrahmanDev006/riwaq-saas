# Course archive, student rights and usage measurement — 12 October 2026

## Approved policy

The owner approved preserving purchased learning when teachers archive courses, counting currently selling courses against plan limits, and measuring consumption before defining storage quotas or prices. This change introduces no new prices, commissions, consumption charges, access expiry or automatic object deletion.

## Implementation

- Archive stores `isArchived=true,isPublished=false`: new catalog exposure, coupons and purchases stop; eligible existing course and exact lesson grants remain available privately.
- Drafts and archives do not consume sale slots. Publishing/restoring checks the existing effective plan quota under a shared academy lock. Existing over-quota courses after downgrade are preserved.
- Active grants and pending/approved receipts protect destructive course/module/lesson, video, attachment and quiz operations. Tenant hard purge checks before deleting those records. Harmless metadata and additive content remain editable.
- Historical pending receipts settle at their validated purchase snapshot even after later price changes and archival; refunds remain applicable.
- Safe attachment reference deletion retains shared/orphan storage objects. No garbage collector was added.
- Academy storage is a real S3 tenant-prefix inventory including archive/orphan objects. Failed scans preserve the last successful reading and disclose incomplete freshness.
- Download measurements aggregate deduplicated successful MinIO `GetObject` body bytes (`api.tx`), including ranges, by UTC event month. Missing bytes/history, CDN cache and provider loss are not estimated.
- OWNER/FINANCE see measurement at `/admin/usage`. Authenticated terminal provider rejects acknowledge only after durable safe coverage-gap telemetry, allowing the persistent queue to advance; database failures retry.

## Review and provisional local evidence

- Full frontend suite: **217/217 passed**.
- Archive/payment integration: **30/30 passed**, including real HTTP-submitted course and lesson receipts with non-null historical price snapshots.
- Independent usage review: **16/16 passed** on a separate disposable database; root independently repeated **16/16**.
- Independent backend and usage reviewers approved after fixes. UI reviewer approved **14/14** focused cases.
- Backend types and scoped frontend checks were run by implementers. Operational backup, preflight security, release verification and restore isolation regressions passed under the controller.
- Synthetic legacy archive migration: one protected unpublished non-deleted course became archived; ordinary draft and deleted protected content were unchanged.
- Local PostgreSQL14.24 evidence is provisional. PostgreSQL15 full CI is the release gate.

## Full-suite gate and follow-up

The first exact-commit PostgreSQL15 run, [CI38185396009](https://github.com/abdelrahmanDev006/riwaq-saas/actions/runs/38185396009), passed UI217, builds/types/SSR/operations/audit and both HTTPS journeys, but passed only491/492 backend tests. Concurrent approval/rejection exposed a receipt-row-before-Tenant deadlock. Deployment was blocked; images for `3aa47bb` were built but never used by the running application.

The repair applies Tenant-first ordering to affected payment/provider/refund, module/rating, student deletion, academy profile and subscription-review writers, preserving refund Serializable isolation and bounded retries. A separate regression caught legacy-owner publication with a missing lifecycle record waiting on its own Tenant lock; lifecycle initialization now occurs before publication while quota enforcement remains under the lock. The expanded focused run passed87/87; final scoped concurrency/additive-video checks passed7/7, with fresh backend compilation and independent approval. Controller review also corrected the additive-content rule: a protected empty lesson may receive its first video; removing/replacing an existing purchased video remains blocked.

A fresh immutable source and full PostgreSQL15 CI are required after these fixes before cutover.

## Release status

Pending exact-commit CI and production verification. The previous deployed application is `9029ce795ef99ada00791c0da5428d294554595f`; do not infer deployment from implementation commits.

The controller will record the verified source/CI, paired frozen database/object backup, actual migration backfill counts, runtime checks and real provider delivery evidence here after rollout. No production test accounts, receipts, purchases, grants or content fixtures are created.

## Operational limits

The archive migration is additive but an archive-unaware older application is not a functionality-compatible rollback. Preserve additive state and prefer forward repair; do not automatically restore a backup over later customer writes.

MinIO is pinned to the existing deployed `RELEASE.2025-09-07T16-13-09Z` binary, with a dedicated private audit queue. Raw provider queue records can contain request secrets/identifiers; restrict the volume and never expose its records through the measurement UI or public storage.

Measurement remains observed-only. Provider gaps, queue overflow, outages and historical traffic prevent lossless billing claims. Inventory bounds, excluded versions/multipart/overhead and non-atomic listings remain documented in [usage-metering.md](../usage-metering.md). Measurements inform a later explicit pricing decision.

References: [approved design](../superpowers/specs/2026-10-11-course-archive-rights-design.md), [implementation plan](../superpowers/plans/2026-10-11-course-archive-rights.md), [product handoff](../../PRD.md).

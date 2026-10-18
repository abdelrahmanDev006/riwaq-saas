# Course controls regression fix

## User requirement
The course eye button must respond, and lesson deletion must work where student rights permit it. Preserve paid and pending purchase rights.

## Scope and constraints
- Published protected course eye action opens archive confirmation; ordinary course eye retains publish/unpublish behavior.
- Protected deletion explains the restriction instead of silently disabling the control.
- Staff detail returns precise module and lesson `hasProtectedAccess` flags, using constant query count and tenant isolation. Student responses omit these flags.
- Whole course grants and pending/approved whole course receipts protect all content. Lesson grants and pending/approved lesson receipts protect their lesson and parent module, including deleted children when the destructive backend guard includes them.
- Builder consumes per-entity flags, falling back conservatively to course scope during rollout. Existing backend mutation guards remain authoritative.
- Newly created module/lesson responses also carry exact flags so immediate deletion follows the same policy without reloading.
- No schema, pricing, quota or paid access change. Deploy only application services after tests, review, CI and backup. Keep provider configuration and infrastructure intact.

## Tasks
1. Backend exact staff projections and real database regressions.
2. Frontend responsive course controls, precise builder protection and DOM regressions.
3. Independent task and combined review; run relevant suites and immutable revision CI.
4. Push existing PR branch, build immutable images, paired backup, deploy and verify runtime. Record actual evidence.
5. Follow-up discovered during release verification: cover newly appended children in creation responses and DOM tests, review and verify the final release.

## Acceptance
- Eye action can archive a purchased course after confirmation, preserving private student access.
- Owned lesson cannot be destructively removed and tells staff why; unowned sibling can be removed.
- Whole course rights protect every lesson; backend 409 from stale UI is visible.
- Student response never receives protection policy flags.
- Production health and release labels match approved revision, preflight passes, infrastructure and environment unchanged.

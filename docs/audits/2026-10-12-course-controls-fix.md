# Course controls regression follow-up — 12 October 2026

## Reported symptoms and cause
The eye control on a purchased published course was disabled by the course-wide protection flag. The builder applied that same flag to all lesson/module destructive controls, even when the only right was an individual purchase of another lesson. Backend mutation guards were already precise; the UI overstated their scope.

## Corrected behavior
- Purchased published course eye opens the existing archive confirmation: public sale stops, eligible private student access remains.
- Normal publish/unpublish and archived restore behavior retain server quota enforcement.
- Protected course delete explains the restriction and offers archive. An already archived protected course explains that sale is already stopped.
- Staff course details include exact module and lesson protection booleans using three bounded queries. Whole-course rights protect all content; lesson rights protect that lesson and its parent module. Pending/approved receipts protect the same scope. Deleted child rights still protect a module where the backend delete guard includes them.
- Lesson/module/video/attachment/quiz controls consume exact flags, with conservative course-level fallback for an older server response. Protected delete shows a visible reason. Unowned siblings use the existing confirmation and mutation endpoint.
- The backend remains authoritative; a newly acquired right returns 409 and its explanation remains visible without removing the item from the UI.
- No schema, pricing, quota or purchase access change.

## Source and local verification
Baseline application 5aa5c21; task source baseline1f44cb3. Backend1c6ffa9 and frontend368cb15. Release application368cb15befed34048aee3fa2aa8573ce3e95c0b5.

- Implementer: 30 real database tests pass (existing archive + new scope suite), backend typecheck passes. Synthetic PostgreSQL14.24 at isolated port15432, distinct test DB.
- Independent review: nine new real DB tests and17 focused DOM tests pass, backend typecheck passes; no actionable findings in the task delta.
- Frozen revision full UI suite:224/224 pass, frontend typecheck passes, touched-file lint zero errors (eight existing warnings).
- A root full UI run made during implementation passed223/224 and failed the new selected-quiz fixture, which incorrectly matched the initial quiz endpoint. The fixture correction was committed before368cb15; focused and full frozen runs pass. No assertion was weakened.

## First application deployment and follow-up
CI38223768210 at368cb15 passed all three jobs:506/506 backend tests on PostgreSQL15,224/224 UI, SSR, HTTPS journeys, types/builds/operations/audit gates. The deployed application at08:42:50Z matched both image labels and backend health. Preflight32PASS/0WARN/0FAIL, all five services healthy. Existing staff checks8courses/18modules/20lessons returned exact flags; three existing whole-course buyers read200 without policy flags. No existing archived course was eligible at probe time, so archive private/public probes were explicitly skipped; draft preview denial and anonymous usage401 passed. No production fixtures or destructive requests were made.

The initial read-only staff probe failed because the operator helper used invalid role enum labels TEACHER/ASSISTANT. The repository defines TENANT_ADMIN/INSTRUCTOR. The helper was corrected without application changes and the final verification passed; initial cutover.exit1/log and final verification.exit0 remain retained for audit. The environment, PostgreSQL/Redis/MinIO container identities, MinIO image/data and private audit queue were preserved. A frozen paired database/storage backup was taken before application cutover.

Before closing the task, the coordinator found that newly created module/lesson responses omitted the precise flag. Appending those responses in the builder inherited conservative course-wide protection until reload. Follow-up0fcfa34 adds authoritative exact flags to both creation responses, retaining existing guards and mutation/lock ordering. New empty modules check whole-course rights only; lessons check whole-course plus their exact new ID. Eight new real DB cases verify grant/receipt scopes and DELETE200/409. Four DOM cases verify immediate deletion/explanation with exactly one initial detail read. Frozen full UI228/228 and combined real DB38/38 pass; independent review17DB/21DOM pass, no actionable findings.

## Final immutable revision CI and deployment
[CI38225813530](https://github.com/abdelrahmanDev006/riwaq-saas/actions/runs/38225813530) for exact0fcfa348e4b1410a8c667a695cf9d8556fe275f2 passed all three jobs:514/514 backend tests on PostgreSQL15,228/228 UI,1/1 SSR integration, HTTPS student/admin journeys, types/builds/operations/audit gates.

Final application deployment verified at **2026-10-12T08:58:05Z** (11:58:05 Africa/Cairo). Both backend/frontend immutable image labels and runtime match0fcfa34 /prod-20261012-0fcfa34. Cutover exit0; preflight32PASS/0WARN/0FAIL; all five services healthy; rejected origin403; anonymous usage401; draft preview denial passes. Staff course projection checked8courses,18modules and20lessons; three existing whole-course buyers read200 with no leaked policy flags. There were no eligible existing archives at probe time, so archive-specific live checks remain explicitly skipped; archive behavior is verified by the real database and UI regression suites. Existing deleted course count1 remained unchanged.

A fresh frozen paired database/storage backup preceded the final application cutover. PostgreSQL, Redis and MinIO container identities, MinIO image/data, queue permissions0700 and the entire environment file remained unchanged. No schema migration was added, no production fixture/grant/purchase was created, no paid content was deleted, and no GitHub merge was performed. Operator scripts/evidence remain in private /opt/riwaq-deployments/20261012-0fcfa34; initial368probe history remains in its own release directory. Owned local synthetic PostgreSQL and SSH control connection are stopped after verification.

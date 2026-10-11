# Riwaq Authorized Security Assessment Plan

> Execution: inline in this session. User authorized isolated active tests followed by limited live verification.

**Goal:** Verify authorization, content access, financial integrity, uploads and admin/session boundaries with reproducible evidence.
**Architecture:** Disposable loopback PostgreSQL and Redis; synthetic accounts only. Production receives sequential anonymous GET/HEAD probes only. No production fixtures, credential guessing, stress test or financial/account writes.
**Source:** application snapshot fc6c03d; current documentation checkout b6ca036. Verify live health revision separately.

## Tasks
- [x] Create owned isolated PostgreSQL cluster on 15432 and Redis on 16379. Record database/runtime versions; apply repository migrations to riwaq_test, riwaq_e2e and riwaq_admin_https only.
- [x] Inspect test environment and disable email/payment external credentials. Run backend suite serially with TEST_DATABASE_URL pointing to the disposable loopback database; retain full log.
- [x] Run real production-mode HTTPS student/payment journey and admin passkey journey with secure cookies/CSRF/Redis against disposable databases.
- [x] Review media signing, upload authorization, public projections and financial/admin boundaries; add focused attack reproductions for concrete uncovered hypotheses rather than treating regression counts as a complete pentest.
- [x] Perform bounded live anonymous checks: HTTPS/health/source revision, security headers, private API auth guards, sensitive-file denial, storage exposure, public projection. Store response metadata, not customer records or credentials.
- [x] Classify confirmed failures separately from design limits/unverified external dependencies. Document reproduction and evidence. Clean up only owned processes/resources and publish a dated assessment.

## Evidence files
- docs/audits/2026-10-11-security-assessment.md: scope, findings and verified outcomes.
- Temporary private log directory: created with mode 0700; no production secrets or database copies.

No claim of universal exploit coverage, physical passkey verification, production storage content validation or guaranteed screen recording prevention.

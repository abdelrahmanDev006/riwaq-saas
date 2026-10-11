# Riwaq — Authorized security assessment, 11 October 2026

> Historical assessment of `fc6c03d`, captured before repair. See [security remediation](2026-10-11-security-fixes.md) for subsequent fix and deployment status. Commands/results below describe the pre-fix source; the current reproduction scripts are expected to pass after repair.

## Summary / ملخص

Owner authorized active testing on an isolated copy followed by limited live verification. This is an engineering security assessment with source access and selected adversarial reproductions, not an independent certification or exhaustive penetration test.

**Confirmed medium-severity finding:** draft course visibility is enforced on course detail/catalog but omitted from lesson stream and interaction authorization. An anonymous visitor with a lesson ID can obtain a temporary signed URL for a draft course's preview or a draft free course's full lesson. A same-tenant student without enrollment can retrieve attachments of a draft free course. Paid non-preview lessons remained protected in tested cases.

**Low-severity error handling defect:** blocked CORS origins return HTTP 500 rather than 403. Requests are denied; this is not a successful authentication/CSRF bypass.

Neither finding was exploited against real customer content. No production change, account, payment or enrollment was created by this assessment.

## Source and scope

- Assessed application: `fc6c03d7ae7ee855240caab5aad3d3f598c85622`; documentation checkout `b6ca036` at assessment start.
- Live HTTPS `/health` independently returned the same application revision/build `prod-20261010-fc6c03d`, database up, Redis up, at `2026-10-11T17:13:10.669Z` (20:13:10 Cairo).
- Isolated PostgreSQL bound to `127.0.0.1:15432`, synthetic `riwaq_test`, `riwaq_e2e`, `riwaq_admin_https`, `riwaq_attack` databases. Disposable Redis bound to `127.0.0.1:16379`; separate Redis logical databases for the production-mode journeys/probes.
- Local runtime: Node 24.21.0, PostgreSQL **14.24**, Redis 6.0.16. PostgreSQL is below the repository's 15+ production requirement: these results are not a complete production-infrastructure equivalence test. Deployment qualification should use PostgreSQL 15+ and the actual storage/reverse-proxy versions.
- No copied production database; synthetic identities, synthetic storage credentials and test fixtures. Production-mode URL signing was exercised without fetching objects or operating live MinIO.
- Live requests were sequential anonymous GETs only, with TLS certificate verification. No live credential guessing, stress test, malicious upload, paid-content download or state mutation.

## Confirmed findings

### SEC-20261011-01 — Draft content remains reachable through direct lesson endpoints (Medium)

**Precondition:** attacker knows/retains a lesson UUID and academy subdomain. UUID unpredictability reduces discovery but is not authorization. A draft may be newly created or previously published then withdrawn.

**Evidence:**

| Synthetic case | Expected | Actual |
|---|---:|---:|
| Student course detail after unpublishing | 404 | 404 |
| Anonymous stream of preview lesson in paid draft course | 404 | **200** |
| Anonymous stream of full lesson in free draft course | 404 | **200** |
| Non-enrolled same-tenant student interactions/attachments of free draft | 404 | **200** |
| Anonymous draft preview under production middleware and real S3 signing | 404 | **200**, signed URL expires in 900 seconds |

The last case returns a URL containing `X-Amz-Signature`/`X-Amz-Expires=900`; no actual customer video was fetched. This demonstrates URL issuance under production authorization/signing, not successful playback of a real storage object.

**Root cause:** `apps/backend/src/controllers/lesson.controller.ts` queries lesson/tenant/deletion state and course price/deletion, but not course publication state. `apps/backend/src/controllers/interaction.controller.ts` uses similar price/preview access without publication validation. `getCourseById` correctly requires published courses for student callers, so the direct endpoints are inconsistent.

**Impact:** draft media URL disclosure and potential viewing/downloading of unpublished preview/free content; draft attachment disclosure to same-tenant students. No evidence here of accessing other tenants' paid non-preview lessons or arbitrary storage objects.

**Repair acceptance criteria:** introduce consistent server-side content visibility for public/student stream, attachments/interactions and review adjacent quiz/progress routes. Non-staff callers must not access unpublished courses solely through preview/free status. Preserve authorized teacher previews, enrollment rules, student protection after billing expiry, tenant isolation and soft-delete rules. Reissue no new signed URLs after access withdrawal; previously issued bearer links may remain usable until expiry unless storage/CDN revocation is added.

**Reproduce only in a disposable database:** apply migrations to local `riwaq_attack`, then:

```bash
TEST_DATABASE_URL='postgresql://postgres@127.0.0.1:15432/riwaq_attack?schema=public' npx tsx scripts/security-assessment.mts
TEST_DATABASE_URL='postgresql://postgres@127.0.0.1:15432/riwaq_attack?schema=public' npx tsx scripts/security-content-production.mts
```

The first script resets synthetic data via the existing test helper. Both scripts currently exit **2** for the demonstrated protection failure; this is intentional, not a passing regression claim. The production script runs after the first script has seeded the synthetic course/lesson and requires disposable Redis on 16379.

### SEC-20261011-02 — Rejected origins classified as server failures (Low)

A disallowed origin and a lookalike root origin both receive HTTP 500, without authentication success or state mutation. `app.ts` passes an ordinary Error from CORS to the error middleware; missing status defaults to 500. This can generate misleading incident/error telemetry and avoidable server-error noise. Return a deliberate 403 without changing the allowlist.

The adversarial authentication script accepts 403/500 as **denial**, records the actual status and explicitly labels 500 as this defect. It does not classify 500 as correct error handling.

```bash
TEST_DATABASE_URL='postgresql://postgres@127.0.0.1:15432/riwaq_attack?schema=public' npx tsx scripts/security-auth-production.mts
```

Uses only synthetic nonexistent credentials, at most 11 local login attempts, real Redis limits and local production middleware.

## Verified protective behavior

- Unpaid student and foreign-tenant student are denied the tested paid non-preview stream (403).
- Eligible enrollment permits streaming (200); cancelling it rejects a subsequent URL request (403), including when an earlier URL has populated the application cache.
- Missing/forged CSRF blocks unsafe login; disallowed/lookalike origins deny requests (with the status defect above).
- Unsigned `alg:none` administrator JWT is rejected (401); object-shaped credential injection is rejected (400).
- Rotating `x-test-client-id` does not bypass production Redis credential limits; bounded local attempts reach 429.
- Real HTTPS journeys exercise secure cookies, CSRF, payment approval/refund, admin passkey enrollment/login, restricted roles, fresh approvals and one-use invitations. Synthetic authenticator signatures are not proof of physical biometric-device operation.
- Frontend server API temporary-error behavior and existing UI security interactions were checked; backend regression suite covers further role/session/tenant/payment/upload boundaries.

## Limited live verification

Nine targeted API GETs:

| Path on `api.riwaq-academy.org` | Response |
|---|---:|
| `/health` | 200, exact expected release, DB/Redis up |
| `/api/v1/admin/security` | 401 |
| `/api/v1/admin/team` | 401 |
| `/api/v1/admin/finance/summary` | 401 |
| `/api/v1/auth/me` | 401 |
| `/.env` | 404 |
| `/.git/config` | 404 |
| `/uploads/` | 404 |
| `/api/v1/uploads/local-direct-upload` (GET only) | 401 |

The local-direct endpoint GET result does not establish behavior for PUT/POST; production source explicitly disables local mock writes and existing isolated gates exercise their protections.

Public homepage returns HTTPS 200, HSTS, CSP, `X-Frame-Options: DENY`, `nosniff` and restrictive referrer policy. CSP includes inline scripts for the current Next integration; header presence does not prove absence of XSS.

Exploratory API paths on the frontend host return 404 and are not API authorization evidence. Root `/.env` and `/.git/config` redirect (301) to malformed dot-prefixed academy hosts; no secret content was returned, but explicit sensitive-path denial would improve routing. This differs from the API's verified 404 responses.

## Boundaries and remaining work

- Fix and rerun SEC-20261011-01/02; findings remain **open** in this assessment.
- No DRM and no guaranteed screen capture prevention. Signed URLs are bearer capabilities; shared links may work during validity. UI watermark removal checks are deterrence, not server-enforced DRM.
- Storage checks rely on declared/object metadata and are not antivirus or full binary-content analysis; no live malware upload/real object policy audit performed.
- This run did not validate actual human administrator enrollment, external email delivery, Paymob live settlement, off-site backup configuration, physical authenticator hardware, firewall/kernel hardening or CDN/storage access policies.
- A passing suite or dependency audit does not eliminate unknown vulnerabilities. Repeat after source/configuration changes and commission independent penetration testing for external assurance.

## Verification evidence

Final command results and private-log hashes are recorded below after process completion. Raw logs contain synthetic audit events and stay in the private local assessment directory; the report publishes summaries only.

| Completed command | Outcome |
|---|---|
| `npm run test:backend` with disposable loopback DB | 458/458 passed, 0 failed; about 15 minutes |
| `npm run test:e2e` with disposable DB/Redis | 34 checks passed |
| `npm run test:admin:https` | 20 checks passed |
| `scripts/security-auth-production.mts` | 7 protection checks passed; CORS 500 defect recorded |
| `scripts/security-assessment.mts` | 5 controls passed, 3 draft-content cases failed (exit 2) |
| `scripts/security-content-production.mts` | Draft preview protection failed with real signing (exit 2) |
| `npm run test:ui -w frontend` | 201/201 passed |
| `tsx --test apps/frontend/src/lib/__tests__/serverApi.test.ts` | 2/2 passed |
| `bash scripts/__tests__/operations-security-test.sh` | 17 checks passed |
| `npm audit --omit=dev --json` | 0 known reported runtime dependency vulnerabilities |


### Evidence SHA-256

| Artifact | SHA-256 |
|---|---|
| `attack.log` | `5a1262adab068fd95efbae8c8c1df8dcdb5712f6be24eb49bd8c34097523b35e` |
| `attack-production.log` | `c6895b57091c44677f8f6f8feb5a0f2d626e325c203f9425c81ff782b88f169d` |
| `attack-auth-production.log` | `ec1cac9156b873f28af259fc2009e60326ebebb7c2e2a0b53178640ad6ccdbf1` |
| `e2e.log` | `8eb78f16809c4e1ef4e7de7f698d42fcc5c016dbb089283a2a92a9f84d794427` |
| `admin-https.log` | `d41f02ada3cd54089df965dc8ed0bd589026edb8dd8a85f2efefc44a2601a83e` |
| `ui.log` | `4eab90eec7de2f843deef2b1ccee941c37d7794550fc19c370085fc1605417b3` |
| `frontend-ssr.log` | `83e3f8632d23f1fec51ad4106eb5e73ca36fc2629ed3c70714d9c46a968e3fc2` |
| `operations-security.log` | `d81b09fa1993ff71020891535f82dba84962833afc1d6ab6b5ff2fd124aa53bc` |
| `runtime-audit.json` | `561d2f0d7078be83c01a98540ebcf7f8fb991939ac6e39a6d588ca6c30506e4b` |
| `live-api.json` | `81804bd688358ccfad19b8c985053aebaf0e2dab663fa2c4def48a3b995102a2` |
| `live-anonymous.json` | `8cccbe49194cd9a69ba3388cbab0fcd0fc11627d0e680b732f036371887ec3da` |
| `live-root-sensitive.json` | `b5c6331fa601fc1ec48f2bd36905a44fa531519eff7dce9e9cef5cc92843f29a` |
| `backend.log` | `daa7f6423f96b9a0debcae44e58067e571aa0df1ac57033e45061bee57f76e0f` |

Owned disposable PostgreSQL/Redis processes were stopped after the assessment. No application service or production release was changed.

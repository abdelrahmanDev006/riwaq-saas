# Security remediation — 11 October 2026

## Scope and design

Owner authorized repair of SEC-20261011-01/02 from the [assessment](2026-10-11-security-assessment.md).

- Central `requireVisibleLesson` middleware resolves lesson/module/course within the authorized tenant, requires non-deleted ancestors, and requires a published course for guests/students/foreign-tenant staff.
- Same-tenant academy owners/instructors retain draft previews. Platform-admin policy is still checked by authentication; the visibility guard adds no administrator privilege.
- Guard runs before stream URL cache/signing, interactions/attachments, comments/likes, quiz read/submission and student progress writes. Existing purchase and billing checks remain in their handlers.
- A CORS-rejected origin now produces an intentional HTTP403, without changing the allowlist.
- No schema, plan prices, session factor, media expiration or DRM changes. Already issued signed bearer URLs may remain valid until their 15-minute expiry; repair prevents new unauthorized issuance.

## Verification

Red tests reproduced draft preview HTTP200 instead of404 and rejected-origin HTTP500 instead of403 before implementation. Green regression exercises withdrawal after a cached preview, enrolled/non-enrolled students, foreign teacher, legitimate owner/instructor, draft free video, attachments/quiz, forbidden writes without DB effects, republishing and deleted parent module.

- Backend typecheck passed.
- Original directed content reproduction: 8/8 protective outcomes passed.
- Production-mode anonymous draft preview: HTTP404, no signed URL issued.
- Production-mode authentication adversarial probe: 7/7 passed, including exact403 origin rejection and Redis limit despite rotating test headers.
- Focused integration suite: 38/38 passed across learning, tenant isolation, billing lifecycle, soft deletion and the new regressions. Final regression rerun after instructor coverage: 2/2 passed.
- Full immutable-release CI [38162871015](https://github.com/abdelrahmanDev006/riwaq-saas/actions/runs/38162871015) passed on `9029ce795ef99ada00791c0da5428d294554595f`: backend **460/460** on PostgreSQL15, UI **201/201**, real Next SSR **1/1**, student HTTPS **34**, admin HTTPS **20**, builds/types/lint/operational/runtime dependency gates.
- Independent static review found no blockers; instructor preview coverage added in response. Reviewer did not run tests.

## Deployment status

**SEC-20261011-01/02 repaired and deployed.** Application revision `9029ce795ef99ada00791c0da5428d294554595f`, build `prod-20261011-9029ce7`, deployed **2026-10-11T18:38:47Z** (21:38:47 Cairo). Documentation-only commits after this revision do not change the running application.

- Immutable source bundle/archive SHA-256 matched before build. Both images verified before cutover.
- Fresh paired PostgreSQL/object-storage backup verified with `CONSISTENCY=frozen`. No new migration; previous `fc6c03d` application images/source retained as the compatible rollback.
- Preflight after restart: **32 passed / 0 warnings / 0 failures**. Release verifier matched source, both image labels/current IDs and HTTPS backend runtime. All five services healthy; database/MinIO/Redis container IDs unchanged; existing `.env` byte-for-byte preserved.
- Read-only production probe selected an existing eligible draft lesson and received **404 without a signed URL**. No production fixture or account/payment state change was created by the probe.
- Six public HTTPS checks passed: exact healthy release, rejected origin403 with expected CORS body, anonymous admin/security and auth/me401, public teacher endpoint200, homepage200. Public health reverified at `2026-10-11T18:39:30.094Z`.
- Local disposable PostgreSQL/Redis processes stopped after verification. No GitHub merge performed; branch/PR integration remains separate from this verified deployment.

### Evidence hashes

Raw local test/CI/public logs are retained privately; server release logs and the paired backup are under the dated deployment directory with restricted permissions.

| Artifact | SHA-256 |
|---|---|

| `fix-red.log` | `6c8b24f2f0a4ebbfd5f48d57379dcd0ab441a2e622ac7092bc1aa87b3ebda0a4` |
| `fix-green.log` | `a002d51d83729a9c2d35b672a91547ac1529fe77cee359b3e44141382468f0f7` |
| `fix-focused.log` | `c83e6b0b97bf175b060f10b74aa63892eadfff6ad54a9ea104c6f0f0db43b446` |
| `fix-final-regression.log` | `425f283548ff2903b298bc66efd962ada5349ac236d2bd1f09717c3c8f755834` |
| `fix-attack.log` | `103fefbf926ced694a281e706fe32ee38d021c9b7a680a955a5e358e159ed7b3` |
| `fix-production-content.log` | `81916f29af880f61b9c23decae343b203ff7f6dd5ca2cd5566b8702a042909f0` |
| `fix-production-auth.log` | `49ffab8b22b3bece6c7b4c6e29495113c0eee04a0153dbc5a6f84bbffc145624` |
| `fix-ci-complete.log` | `70685bbf253a17aac27600ff94a66d89a1140a8898bf1476b35cf174ccf92168` |
| `fix-live-public.json` | `3671bdae2015bbca42ffcbf83ec27e2ec66f52624b5547084a71ddc701f06dbb` |

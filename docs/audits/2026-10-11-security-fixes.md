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
- Independent static review found no blockers; instructor preview coverage added in response. Reviewer did not run tests.

## Deployment status

Candidate verified locally. Full CI and production release verification will be recorded here when completed. This document does not claim deployment before those checks.

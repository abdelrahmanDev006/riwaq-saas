# Task 2 report

Implemented browser CSRF singleflight bounded to 8 seconds, scoped to browser origin/API base/local-session generation. Failed issuance rejects before mutation dispatch with Arabic message; request payload stays untouched. Local session cleanup invalidates cache and outstanding promises. Late responses cannot install stale CSRF headers. Only exact backend 403 message `CSRF token missing or invalid.` can replay once, after successful issuance. Network/write timeout, 429, 500 and business 403 are never replayed by CSRF recovery. Existing cookie credentials, authorization fallback, handoff, tenant/admin routing and 401 refresh remain intact.

Read task brief/design and frontend AGENTS plus local Next headers/error-handling guides. Implementation is Axios transport code with no Next framework API changes.

## Verification

- RED `node --import tsx --test apps/frontend/src/lib/__tests__/api.test.ts`: failed concurrent issuance assertion, actual 2 expected 1 against original code. First initial harness attempt exposed old code choosing dynamic base rather than configured request base; corrected harness and observed real behavioral RED before implementation.
- GREEN same command: passed; real ephemeral-port HTTP server with Axios native HTTP adapter and jsdom browser storage/origin. Covers concurrent writes, 503 issuance failure, actual 8-second issuance timeout, no POST on issuance failure, repeated exact CSRF 403 max two total writes, arbitrary business 403, write timeout, 429/500, cache and outstanding issuance invalidated on browser origin changes.
- `npm run test:ui -w frontend`: 135 passed, 0 failed, including new transport test. Command explicitly adds this fast transport test while leaving existing heavy standalone/Next integration tests out of routine UI gate.
- `npx tsc --noEmit -p apps/frontend/tsconfig.json`: passed.
- `npm run lint -w frontend`: 0 errors, 135 existing warnings. Initial introduced empty-catch and hook-like helper-name lint errors were corrected; existing location assignment behavior retained.
- `git diff --check`: passed.

## Self review

CSRF issuance uses actual request base, not unrelated dynamic base. Request generation stamps guard response token capture and CSRF recovery against session/origin reset. Stale issuance rejects before controller mutation. Recovery ignores arbitrary error response tokens and always obtains fresh token from known issuance endpoint. One `_csrfRetry` flag survives replay. Axios write timeouts are never caught for mutation replay. No provider or payment operations were performed.

Limit: readable sessionStorage cache is intentionally discarded when initial module context is established; active module cache persists safely. Browser XHR specifics are covered by Axios shared interceptors here, not a live browser network test. No backend changes required because exact existing rejection message is sufficient.

## Review correction round 1

Review found cached-token microtask session clear could relabel an old request with the new generation. Added real HTTP regression that queues clearLocalSession after Axios interceptor begins cached-token wait. RED on 8440cb1 using Node22.23.3: `Missing expected rejection.` The write dispatched before the fix.

Request now selects/cleans CSRF context synchronously before credential extraction, captures that session generation, verifies it after CSRF wait, and stamps that original validated generation. It never adopts a later session generation.

GREEN command: `/home/abdelarhman/.cache/riwaq-hardening-runtime/node-v22.23.3-linux-x64/bin/node --import tsx --test apps/frontend/src/lib/__tests__/api.test.ts` passed on Node22.23.3 (1 transport test, 0 failures, ~9 seconds). Added same-origin session clear while actual issuance is outstanding, plus already-dispatched late response header cannot populate new session cache. Cached wait asserts zero additional mutation dispatch. `git diff --check` passed. No broader gates rerun for this focused correction per parent instruction.

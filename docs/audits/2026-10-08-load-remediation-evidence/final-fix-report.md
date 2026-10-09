# Final fix wave

Addressed the sole actionable finding in `final-review.md`: **P1: Keep the recovery request's session generation across redispatch**. No Critical or additional actionable Minor findings were listed.

Base HEAD: `b7d15be`. Final HEAD: `67f0ce0d219333127f8bb4790e02a438076e929e` (`fix: bind CSRF recovery retry to its session context`). The commit contains only `apps/frontend/src/lib/api.ts` and `apps/frontend/src/lib/__tests__/api.test.ts`.

## Root cause and fix

The known pre-controller CSRF403 recovery awaited issuance and scheduled `api(originalRequest)`. The later Axios request interceptor captured the current CSRF generation unconditionally. A second consumer of issuance could clear the session between those two continuations; retry interception then adopted the old request, including its old Authorization header, into the new generation.

The original request now carries its origin/API context as well as its generation. Recovery updates its expected generation synchronously immediately after recovery's own stale-token reset. The scheduled retry interceptor checks those retained expectations before attaching auth state or awaiting issuance. A subsequent session clear or context change therefore rejects the old operation instead of recapturing the new generation. Existing post-await generation/context checks remain active, protecting changes while retry issuance is pending. No independent epoch was necessary because the existing generation can distinguish recovery's explicit reset from any subsequent invalidation.

## RED

Runtime for every verification command:

```bash
export PATH=/home/abdelarhman/.cache/riwaq-hardening-runtime/node-v22.23.3-linux-x64/bin:$PATH
```

Before the production change, added a deterministic test using the real exported API, CSRF issuance, and session cleanup functions with Axios transport adapters. The first mutation throws the exact backend CSRF403; issuance remains held. A second consumer joins `ensureCsrfToken(base).then(() => clearLocalSession())`. Releasing issuance queues retry interception after that cleanup. No DB or production traffic is involved.

```bash
node --import tsx --test --test-name-pattern='session clear after recovery issuance' apps/frontend/src/lib/__tests__/api.test.ts
```

Exit 1, expected failure:

```text
not ok 1 - session clear after recovery issuance prevents redispatch with the old bearer
error: old-session mutation must never be redispatched
2 !== 1
# pass 0
# fail 1
```

This proves the original code dispatched the second old-session mutation after cleanup. The test also checks that only the original `Bearer old-session` dispatch occurs and that the retry never issues CSRF for the new session.

## GREEN and compatibility

After the minimal source fix, the same targeted command exited 0: 1 passed, 0 failed.

Added a separate compatibility regression exercising a real API 401 response followed by `/auth/refresh`, checking one refresh and mutation authorization sequence `Bearer expired-session`, `Bearer refreshed-session`. The targeted combined command exited 0: 2 passed, 0 failed.

```bash
node --import tsx --test --test-name-pattern='401 refresh|session clear after recovery issuance' apps/frontend/src/lib/__tests__/api.test.ts
npm run test:ui -w frontend
```

The final full UI run, including existing issuance singleflight, known403 one-retry, business403 nonretry, timeout/nonretry, 429/500, context changes, cleanup during pending issuance/cached awaits, and late response invalidation, exited 0:

```text
# tests 137
# pass 137
# fail 0
# cancelled 0
# skipped 0
```

Full UI output: `/tmp/riwaq-final-fix-ui.log`.

From `apps/frontend`:

```bash
../../node_modules/.bin/eslint src/lib/api.ts src/lib/__tests__/api.test.ts
../../node_modules/.bin/tsc --noEmit --incremental false
```

Both exited 0. ESLint reported six existing `window.location.href` navigation warnings in untouched handoff/refresh code, zero errors. Typecheck was rerun after the final test edit and exited 0 without output. `git diff --check` exited 0.

## Scope

One final fix wave; no subagents or reviewers. Root-owned source, docs, ledger and existing report files remained intact. No backend, provider, deployment or database changes. Backend/E2E/load/deployment gates remain controller-owned; no capacity or deployment outcome is claimed here.

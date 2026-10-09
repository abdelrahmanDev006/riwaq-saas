# Task 3 CPU implementation report

Scope: measured access-token verification only, no servers, resources, deployment, or new benchmark work. Read task-3-perf-brief.md, design spec, ops/baseline-cpu-summary.json and ops/jwt-isolated-process-benchmark.jsonl in this SDD folder. Baseline createPublicKey: 53,718.4 sampled ms, 21.19% busy samples. Existing finite separate-process evidence: 2,000 string verifies -> 2,000 public key preparations, 643.314 CPU ms; prepared key -> 0 preparations, 514.793 CPU ms. This is diagnostic evidence, not a claimed end-to-end capacity increase.

## Implementation

Access HS256 verify receives one module-private prepared SecretKeyObject; sign/challenge paths preserve existing behavior. WeakMap keyed by Express Request stores only selected exact token, integer clock second, and immutable decoded claims/null. Selection runs again every invocation, including route cookie selection. Different request, changed selected token, or clock-second change reverify. jwt.verify continues enforcing HS256, exp, nbf. No user, permission, role, or session version DB result is cached. Both middleware variants query authoritative context on every invocation. Clear prior req.user at entry so repeated optional authentication cannot leave stale authority after denial. Rate limits and SSR verification unchanged; only their access verification call shares the request helper.

## TDD and verification

Runtime confirmed with `PATH=/home/abdelarhman/.cache/riwaq-hardening-runtime/node-v22.23.3-linux-x64/bin:$PATH node --version`: v22.23.3.

RED command (before implementation):

```sh
PATH=/home/abdelarhman/.cache/riwaq-hardening-runtime/node-v22.23.3-linux-x64/bin:$PATH TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/riwaq_test?schema=public node_modules/.bin/tsx --test --test-force-exit apps/backend/src/__tests__/request-access-token.test.ts
```

Exit 1, 13 tests, 7 pass / 6 fail. Recorded task-3-red.log. Initial test-only helper fallback executed old verifyAccessToken for RED so failures were actual behavior, not missing-import errors. Integration made actual HTTP request through API limiter max/key and required authentication with a real DB user and actual cryptographic JWT. Spy delegated to real jwt.verify: actual 3 calls vs expected 1. Request duplicate actual 2 vs expected 1. Real verified string key failed prepared KeyObject assertion. Three optional tests failed because stale req.user retained authority after role/version/suspension change. Test harness initial clock error corrected before recorded RED. A crypto function spy could not observe jsonwebtoken's destructured import and was replaced before recorded RED by actual verify argument inspection.

GREEN command:

```sh
PATH=/home/abdelarhman/.cache/riwaq-hardening-runtime/node-v22.23.3-linux-x64/bin:$PATH TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/riwaq_test?schema=public node_modules/.bin/tsx --test --test-force-exit --test-concurrency=1 apps/backend/src/__tests__/request-access-token.test.ts apps/backend/src/utils/__tests__/authTokens.test.ts
```

Exit 0, 19 tests, 19 pass / 0 fail. Recorded task-3-green.log. Final test requires real helper directly; fallback removed. Coverage: exact valid claims, shared real verify count, same prepared key across verifications, changed bearer, regular/admin route cookie switch, separate requests, exp boundary, future nbf becoming valid, tampered/wrong-key/HS384/none/expired/nbf rejection, same-second real DB role/sessionVersion/suspension/permission changes in required and optional middleware, super-admin factor/version assurance. Fixtures create/delete own users; no database reset. Test env import deliberately replaces DATABASE_URL with explicit riwaq_test connection.

```sh
PATH=/home/abdelarhman/.cache/riwaq-hardening-runtime/node-v22.23.3-linux-x64/bin:$PATH node_modules/.bin/tsc --noEmit -p apps/backend/tsconfig.json
```

Exit 0, no output. `git diff --check`: exit 0.

## Self-review and remaining root work

Diff confined to authTokens utility, auth middleware, one call in rate limit middleware, and new tests. WeakMap cannot share cross-request authority, no DB cache; immutable payload prevents accidental claim mutation by callers. Seconds use same Date.now granularity as jsonwebtoken exp/nbf checking; time moving backward also changes cache key. JWT key remains module-private and never logged. Existing SSR trust, credential IP limiters, and client task untouched. Reports/evidence not staged with code.

Root still owns full gates, independent review, same-resource candidate load/soak/recovery/profile comparison and production rollout. No claimed 400-user capacity or zero bugs.

# Task 1 report: public SSR transport and rate identity

Implemented on codex/load-remediation from 8b8e1d4. No server access, live configuration changes, production data operations, or auth/payment controller changes.

## Changes

- Dedicated SSR_PROXY_SECRET runtime key in both Compose services; optional absent key keeps legacy IP budgets. Deployment generates a dedicated key, backend/frontend boot rejects present keys shorter than 32 bytes or equal to JWT_SECRET, and post-launch preflight compares container key fingerprints against deployment configuration without printing keys. Both Nginx proxy template blocks overwrite X-Real-IP with remote_addr. Frontend publish port was already loopback-only and remains 127.0.0.1:3000.
- HMAC SHA256 canonical bytes are METHOD + LF + exact `/api/v1` path/query + LF + validated single IP + LF + Unix seconds. GET allowlist contains only the existing public tenant/course/reviews, sitemap-data and top-teachers routes. Query order is preserved. Backend rejects missing/malformed fields, wrong signature/key/method/path/query, future timestamps and age over 30 seconds, then uses the normal IP budget. Valid signed visitor IP uses the same IP-key normalization as browser traffic; only general/public limiters accept it. Verified authenticated public users use separate identity buckets with existing authenticated 1000 ceiling. Credential endpoint configuration is untouched.
- serverApiGet uses one internal base URL and one HTTP request, forwards async Next cookies/headers, returns null only for HTTP 404, and throws ServerApiTemporaryError for HTTP or transport failures. React cache shares metadata/page results and exceptions only inside a server render, with fetch no-store and no cross-request course caching.
- Tenant/course outage rendering is Arabic with a reload retry. Metadata uses neutral platform title for temporary failures; real missing records retain existing missing metadata/notFound. Tenant sitemap backend failures return noncached 503 with Retry-After.

## RED evidence

Runtime PATH used for every Node command:
`/home/abdelarhman/.cache/riwaq-hardening-runtime/node-v22.23.3-linux-x64/bin:$PATH`

Before implementation:
`node_modules/.bin/tsx --test --test-force-exit apps/backend/src/__tests__/public-ssr.test.ts`

Recorded `/tmp/task1-red.log`: tests 3, pass 0, fail 3. Semantic failures:
- authenticated visitors on one IP have independent public budgets: `429 !== 200` (the 101st public request by a valid JWT user).
- signed public visitors have separate anonymous budgets: `429 !== 200`.
- verifier contract import missing before implementation (supporting contract test, not the semantic reproduction).

Before transport implementation:
`node_modules/.bin/tsx --test --test-force-exit apps/frontend/src/lib/__tests__/serverApi.test.ts`

Recorded `/tmp/task1-front-red.log`: tests 1, pass 0, fail 1; `Missing expected rejection (ServerApiTemporaryError)` for an actual HTTP 429, because previous implementation incorrectly returned null.

## GREEN evidence

`node_modules/.bin/tsx --test --test-force-exit apps/backend/src/__tests__/public-ssr.test.ts apps/frontend/src/lib/__tests__/serverApi.test.ts`

Recorded `/tmp/task1-green.log`: tests 7, pass 7, fail 0. The real HTTP deadline test took 8007 ms and counted one dispatch; closed-server transport failure was typed and did not dispatch extra requests. Separate final backend rerun after removing the redundant SSR key prefix: `/tmp/task1-backend-green.log`, tests 5, pass 5, fail 0.

`node_modules/.bin/tsx --test --test-force-exit apps/frontend/src/lib/__tests__/publicSSR.integration.test.ts`

Recorded `/tmp/task1-integration.log`: tests 1, pass 1, fail 0, approximately 8 seconds. This boots actual Next dev on port 3107 against a real temporary HTTP backend and verifies actual request cookies, exact independent HMAC computation, metadata/page single dispatch for landing/course, separate visitor-cookie requests, 429/500 safe Arabic views, neutral missing metadata, sitemap 503/no-store and actual 404 behavior. Initial harness runs redirected the course request from 127.0.0.1 to academy.localhost and lost its explicitly attached cookie on the cross-host redirect; changing the harness to request the actual tenant origin resolved that harness failure. No production cookie workaround was retained.

`node_modules/.bin/tsc --noEmit -p apps/backend/tsconfig.json`
`node_modules/.bin/tsc --noEmit -p apps/frontend/tsconfig.json`
Both completed with exit 0.

Targeted frontend ESLint completed with exit 0, zero errors and one pre-existing warning: unused Sparkles in the tenant page.
`bash -n deploy.sh scripts/preflight.sh` and `git diff --check` completed with exit 0.

## Self-review and limits

- The signing helper is imported only by serverApiGet, which is used only by server components/metadata/route handlers. It imports node:crypto/node:net and has no NEXT_PUBLIC key or build configuration that embeds the secret. Production build/client-bundle inspection belongs to the root verification gate.
- Tests independently calculate signatures rather than importing the frontend signer into backend tests. They exercise real Express middleware and HTTP, reject raw/spoofed headers, verify credential IP limits ignore even valid public signatures, and prove protected API paths cannot receive SSR identity.
- Runtime key mismatch check is enabled for post-launch preflight, allowing legacy running containers during the pre-build preflight. Standalone operators should set PREFLIGHT_CHECK_RUNTIME_SSR=true after both services run.
- Actual Nginx reload, production key creation/rotation, immutable builds, full backend/UI/E2E gates and production deployment are root-owned outstanding gates. These targeted Express tests do not replace the root's full real PostgreSQL regression suite.

## Fix round 1: actual standalone runtime key validation

The independent review correctly identified that the original frontend next.config.ts check runs during build but the generated standalone entrypoint uses serialized configuration and bypasses that check at container startup. The original frontend boot-rejection claim above was incomplete until this fix.

Added `apps/frontend/scripts/validate-ssr-runtime.cjs`, preloaded by Docker's Node command with `--require` before the generated server module loads. It rejects a present key shorter than 32 bytes or equal to available JWT_SECRET with exit 1 and a generic message that contains no key. An absent/empty key remains disabled for legacy deployments. This retains a single Node process, the same standalone server entrypoint, HOSTNAME and PORT environment variables, and direct signal delivery. The key remains a runtime environment value and is not a build argument or client import.

RED command:
`node_modules/.bin/tsx --test --test-force-exit apps/frontend/src/lib/__tests__/standaloneRuntime.test.ts`

`/tmp/task1-runtime-red.log`: tests 2, pass 0, fail 2. The test read Docker's exact CMD and launched the existing generated standalone server with the fake weak key. Output showed `Next.js 16.3.8`, `Local: http://127.0.0.1:3117`, `Ready in 0ms`, followed by `true !== false` because the server incorrectly listened. The separate process harness likewise listened with a weak key.

GREEN commands:
`node_modules/.bin/tsx --test --test-force-exit apps/frontend/src/lib/__tests__/standaloneRuntime.test.ts apps/frontend/src/lib/__tests__/serverApi.test.ts apps/backend/src/__tests__/public-ssr.test.ts`

`/tmp/task1-runtime-green.log`: tests 9, pass 9, fail 0, skipped 0. This includes existing SSR identity/transport tests plus the new startup guard and real HTTP process harness.

`node_modules/.bin/tsx --test --test-force-exit apps/frontend/src/lib/__tests__/standaloneRuntime.test.ts`

`/tmp/task1-runtime-only-green.log`: tests 2, pass 2, fail 0, skipped 0. Final version additionally launches the actual generated standalone server successfully with both an unset and a valid dedicated key. Harness verifies weak and JWT-reused key rejection, valid/unset key launch, exact HOSTNAME/PORT and direct graceful SIGTERM handling. The actual standalone part skips when a build artifact is absent; the always-run harness still reads and exercises Docker's real CMD wiring. Immutable Docker-image rejection remains the root-owned production gate.

Frontend tsc initially found the new harness environment object's NODE_ENV inferred as general string; annotating it as NodeJS.ProcessEnv fixed that test-only type error. Final frontend `tsc --noEmit` and targeted ESLint for the new test/runtime script completed with exit 0; `git diff --check` also passed.

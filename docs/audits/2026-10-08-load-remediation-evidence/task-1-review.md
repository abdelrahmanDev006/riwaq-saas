# Task 1 independent review

Reviewed commit `789cab4` against `8b8e1d4`, the Task 1 brief, implementation report, and binding load remediation design. Source inspection and existing RED/GREEN output review only; no tests repeated, no servers started, and no production changes performed.

## Verdicts

- **Spec: changes required.** The SSR transport, identity boundaries, outage behavior, and configuration wiring satisfy the reviewed requirements, except production frontend runtime rejection of a present weak key.
- **Quality: changes required.** One Important deployment correctness issue must be fixed before the Task 1 gate passes. No Critical issues found.

## Important

**[P1] Validate the frontend key in the actual standalone runtime.** `apps/frontend/next.config.ts:4-6` is the only frontend startup validation. However, `apps/frontend/Dockerfile:30` starts the generated `.next/standalone/apps/frontend/server.js`, which serializes the already built config into `__NEXT_PRIVATE_STANDALONE_CONFIG`. The checked local Next source (`node_modules/next/dist/server/config.js:1384-1397`) returns that serialized config directly, bypassing evaluation of `next.config.ts`. The generated standalone server confirms this at lines 12-17. Compose supplies SSR_PROXY_SECRET only at runtime, so the build-time check sees no key in the intended Docker build. A weak runtime key therefore starts successfully and `src/lib/ssrProxy.ts:7` silently disables signing. This violates the brief's requirement that present weak keys fail in both runtimes and makes the report's frontend boot rejection claim incorrect.

Move or add validation to a runtime hook or wrapper actually executed by the standalone entrypoint, keeping absent keys optional. Validate the dedicated-key relationship wherever JWT_SECRET is available; backend and deployment preflight already enforce this relationship. Add focused evidence using the actual standalone launch path with a weak runtime key, and correct the report. Do not pass the secret as a build argument to solve this.

## Passing observations

- Backend verifies GET only, an explicit public route allowlist, exact original path/query bytes, one valid IP, decimal timestamp, 30-second TTL with future timestamps rejected, and constant-time signature comparison. Missing, malformed, stale, wrong-path/query/method, or forged inputs return null and use the normal limiter identity. IPv6 identity uses the same express-rate-limit normalization as direct browser traffic.
- Only general/public limiters enable SSR identity. Credential/IP limiter definitions and payment limiter configuration are unchanged. Public verified JWT identities gain their own existing 1000 ceiling. Auth middleware still derives role, tenant, session assurance, and permissions from authoritative database state; no entitlement cache was introduced.
- Real app middleware order remains cookie parsing, CSRF protection, JSON parsing, then general API limiter and routes. Public routes retain their additional public limiter. The new SSR utility changes limiter identity only, with no authentication bypass.
- Nginx template frontend and backend blocks overwrite X-Real-IP from remote_addr. Compose publishes frontend on 127.0.0.1 only. Actual live Nginx trust and reload remain the root deployment gate.
- Dedicated SSR key is runtime environment wiring, with no NEXT_PUBLIC key, Next env embedding, or Docker build argument. Dockerignore excludes environment files from image context; current imports stay in server pages, metadata, and route handlers. Backend validates minimum byte length and rejects reuse of JWT_SECRET. Post-launch preflight compares both container fingerprints with configured value without printing the key. Absent keys intentionally preserve legacy behavior.
- serverApiGet uses one configured internal base URL and one bounded fetch. HTTP 404 alone maps to null; HTTP 429/5xx and transport/JSON failures are typed temporary errors. No fallback retry loop remains. React cache is scoped to server render and fetch uses no-store; request cookies/IP are read within the cached operation. Existing actual Next test proves metadata/page sharing and different request context isolation.
- Public tenant/course pages catch only typed temporary failures, render Arabic unavailability with explicit reload, and avoid notFound for those failures. Metadata falls back to a neutral title. Tenant sitemap temporary failure returns 503, Retry-After and no-store; true missing data retains 404.

## Evidence and remaining gates

Inspected `/tmp/task1-red.log` and `/tmp/task1-front-red.log`: genuine 429-vs-200 and expected temporary rejection failures are recorded; the missing verifier module is separately identified as a supporting contract RED.

Inspected `/tmp/task1-green.log` (7/7), `/tmp/task1-backend-green.log` (5/5), and `/tmp/task1-integration.log` (1/1). Tests use real Express/HTTP, independent signature computation, actual Next dev request context, and the bounded transport deadline. They provide useful semantic coverage but do not cover standalone runtime startup validation, which explains the finding above. Reported typechecks and targeted lint/shell checks were not repeated.

Production immutable build/client-bundle inspection, full backend/UI/E2E regression, actual Nginx verification, runtime key deployment/mismatch checks, and controlled cutover remain root-owned gates. This review does not claim those are passed.

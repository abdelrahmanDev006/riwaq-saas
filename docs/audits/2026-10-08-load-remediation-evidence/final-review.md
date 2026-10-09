# Whole branch review: 8b8e1d4..b7d15be

Reviewed the supplied diff, design, implementation plan, progress ledger, changed production code and tests, and surrounding cookie selection, CSRF middleware, authentication, and sitemap handling. Read-only review of source/index/HEAD; this report is the only file written. No subagents or large test suites were run.

## Strengths

- SSR transport now distinguishes real 404 from upstream failure, bounds one configured upstream request, and shares metadata/page work only within the React request. Temporary Arabic rendering and sitemap 503 avoid falsely presenting outages as missing records.
- Visitor identity signatures bind method, exact route/query, validated IP and a short timestamp window. The dedicated runtime key, narrow public GET allowlist, timing-safe verification, normal-budget fallback, and unchanged credential endpoint IP policy keep trust contained.
- The standalone startup preload addresses Next's serialized configuration behavior. Deployment checks compare runtime key fingerprints without printing secrets. The controller's live Nginx overwrite and loopback exposure checks remain necessary before enabling signing.
- Prepared JWT HMAC keys and Request/token/clock-second memoization target measured crypto work. Authentication still reads current role, tenant, suspension, permissions and session assurance from PostgreSQL; clearing req.user before reevaluation avoids retained authority.
- The branch contains useful negative tests and real HTTP integration coverage. The controller reports fresh Node22 backend 420/420 and UI 135/135 plus successful immutable builds. These are reported evidence, not suites independently rerun by this reviewer.

## Critical

None found.

## Important

### P1: Keep the recovery request's session generation across redispatch

**Location:** `apps/frontend/src/lib/api.ts:325-328`, together with `apps/frontend/src/lib/api.ts:218-219` and `:253`.

The known-CSRF403 handler waits for issuance and then schedules `api(originalRequest)`. The request interceptor unconditionally captures the current generation again. If `clearLocalSession()` runs after the issuance promise resolves but before that scheduled interceptor runs, the old operation is adopted into the new session instead of being rejected. Its existing Authorization header is retained. This bypasses the session-bound dispatch protection added for the original request: a mutation can still be sent with the previous account's bearer token after local session cleanup; cookie-only requests can instead execute with whichever account cookies are current by dispatch time.

I reproduced this with Node 22.23.3, the real exported api/ensureCsrfToken/clearLocalSession functions and deterministic Axios adapters (no production or database activity). The first write returned the exact pre-controller 403. CSRF issuance was held pending. A second consumer joined that same issuance using `ensureCsrfToken(base).then(() => clearLocalSession())`. Resolving issuance resumed the recovery handler, then cleared the session before Axios ran the retry's request interceptor. The retry fetched another CSRF token and dispatched with the old bearer. Observed output:

```json
{"writes":2,"issuance":2,"authorization":"Bearer old-session","sessionCleared":true}
```

This is a Promise scheduling race: the second consumer above provides a deterministic way to place session cleanup in that window. The existing regression only covers cleanup during the original request's cached-token await and cleanup while issuance remains unresolved; neither exercises this boundary.

**Recommendation:** Preserve an expected session generation and origin/API context across the whole recovery chain, including the scheduled retry interceptor, and reject rather than recapture if they changed. The CSRF invalidation performed by recovery itself must be accounted for explicitly; an independent session epoch can make that distinction clearer. Add a deterministic regression for cleanup after recovery issuance resolves but before retry interception. Assert no second mutation dispatch and no reuse of the previous Authorization header. Checking only immediately after `await ensureCsrfToken` is insufficient if the next Axios scheduling boundary can still recapture the new generation.

## Minor

No additional actionable findings. Dense formatting in several new tests/helpers reduces readability, but is not a release blocker.

## Verdict

**Not ready at b7d15be:** fix and independently verify the recovery redispatch race above. The SSR and JWT changes otherwise appear consistent with the approved design. After that correction, finish the controller-owned E2E/load comparison gates and live Nginx/runtime-secret/backup checks before deployment. This review makes no capacity or deployment-success claim; the comparison runs and production rollout were still pending when reviewed.

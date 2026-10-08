# Task 1 review

Reviewed exact commit range `06145b8..b5e1859`, task brief, implementer report, isolated-load spec, and unchanged backend schema/routes/controllers/auth/CSRF/rate-limit contracts. Static inspection only; no test execution or repeated syntax checks. Runtime smoke is pending controller infrastructure recovery. Both spec and quality axes were examined directly as requested; no subagents.

## Verdict

Spec: changes required. Quality: changes required. Critical findings: 0. Important findings: 3.

## Important findings

1. **Failed ordinary load requests do not affect phase validation or final outcome** — `scripts/load/run.cjs:57-60,71-72`. Read requests never check their expected success status; failed progress writes skip persistence verification without recording a failed assertion. A stage consisting of 429/500/timeout responses on those routes can finish without an assertion failure. The raw rows and status counts are preserved, which is good, but there is no stage outcome identifying unsuccessful workload requests. The final exit only considers assertions (plus caught execution exceptions). Add explicit expected-status/result validation and stage success/failure accounting, preserving all rows and distinguishing expected login-security 429 from capacity/workload failures. Do not hide errors or change production limits. A failing SSR assertion currently masks this weakness by already forcing a nonzero exit; it does not make workload phase validation sufficient.

2. **Incomplete or stopped runs can exit successfully** — `scripts/load/run.cjs:16,51-52,72`. With the stop file already present, smoke performs no required login/access assertions and records only a failed SSR check. If the stop occurs after successful smoke (or on a deployment where SSR succeeds), remaining profiles are silently skipped, `stopped` is informational only, and the process can return zero. There is no planned-versus-completed phase manifest or explicit incomplete verdict. Record required phase completion separately, mark watchdog/signal stops as aborted/incomplete, and produce a non-success outcome when an all-mode run did not finish its phases. Preserve bounded draining and raw failures. Stopping correctly prevents new connections; this finding concerns evidence/outcome validation, not stop safety.

3. **Pacing violates the requested per-request think time** — `scripts/load/run.cjs:52-61`, `scripts/load/README.md:15`. The spec says “1sec thinktime after each request.” Here CSRF setup for every VU begins immediately; successful progress writes immediately issue persistence reads; the first storage iteration immediately follows stream signing with an object fetch. Only one delay is applied after the entire iteration. This changes the offered workload, particularly synchronized stage startup/write and storage bursts, and README describes a different rule instead of implementing the agreed one. Apply the specified delay consistently or obtain a controller-approved spec change and label the altered workload explicitly. Keep request deadline/drain behavior unchanged.

## Additional reporting gap

The spec requests offered/achieved RPS by route and stage. Stage achieved request rate and offered iteration rate are explicitly and honestly labeled, and route-stage groups expose counts and latency/status data, but route-stage RPS/error rate is not materialized (`run.cjs:64,67,70`). These can be calculated from the saved rows and stage duration. Add them for a self-contained report; do not relabel iterations as offered requests.

## Contracts and safety inspected

- Exact changed-file list is only `scripts/load/{README.md,run.cjs,seed.cjs}`; no production application, DB migration, environment, volume, or rate-limit changes in the reviewed range.
- Two tenants, two tenant admins, 400 students; schema defaults give active tenants, student users and active enrollments. Subscription dates/status distinguish active versus frozen subscription. Bcrypt hash is shared only for synthetic fixture accounts.
- JWT HS256 payload includes the actual user role/tenant/sessionVersion, matching `authTokens.ts` and authoritative middleware. No SUPER_ADMIN fixture is used.
- `/auth/csrf` supplies the real response token and nonce cookie; login cookie assertion uses actual `riwaq_token`; `/auth/me` accepts the returned cookie. Progress routes return `{progress:[...]}`; quiz submission accepts question-ID-to-option-ID answers and returns `{result:{score,passed}}`. Correct-answer assertion is meaningful. Quiz notification helpers write database notifications only.
- Frozen teacher mutation denial runs behind staff authorization/subscription middleware; enrolled students retain access under expired subscriptions. Cross-tenant courses denial matches `enforceTenantAccess`.
- HTTPS transport always targets `127.0.0.1:17443`, validates the supplied CA/SNI, does not follow redirects, and accepts storage URL host only `minio:9000` while preserving pathname/query. Requests have an absolute 5-second timer, response-size cap, and socket cap. Stop/signal gating and finite loops support bounded draining.
- Results contain request labels, status, elapsed time, bytes and sanitized error categories; fixture/password/token/cookie/signed URL values are not printed or saved in results. Seed uses private create-only fixture permissions and refuses configured providers and non-load DB name.
- CPU/memory/network/production-health isolation remains controller infrastructure responsibility and is not verified by this static review. Unchanged deployed image and internal-network guarantees require controller runtime evidence.
- Exact nearest-rank percentiles, raw failed rows, actual elapsed stage duration, and generator lag are preserved. VU and synthetic media limitations are disclosed.

No runtime correctness or capacity claim is made. Re-review the validation/pacing changes and use controller smoke evidence before acceptance.

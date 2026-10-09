# Task 1 report

Implemented scripts/load/seed.cjs, run.cjs and README.md. Seed creates 2 tenants, 2 teachers, exactly 400 students, courses, lessons, quizzes, enrollments and 2 MiB synthetic byte objects, and private 0600 fixture JSON. Guards restrict database name, provider configuration, storage hosts, root domain, production mode and empty database. Standalone requires resolve against /app/package.json.

Harness includes ten real password logins with production CSRF cookie/header, secure HttpOnly riwaq_token cookie session verification, enrolled active/expired content access, cross-tenant denial, missing-CSRF denial, expired teacher mutation denial, progress persistence and meaningful 100% quiz scoring assertions. Separate SSR assertion records known public issue without blocking otherwise-valid functional load. Authenticated workload is explicitly 400 JWT fixtures, not 400 password logins. TLS connects exclusively to 127.0.0.1:17443, API Host and tenant Host route gateway, minio:9000 storage Host preserves signature.

Bounded profiles, timeout, response size/socket cap, stop-file/signal checks, finite drains, exact nearest-rank latency statistics, stage throughput and generator lag are implemented. All statuses/errors remain in timestamped JSON evidence without secrets or response bodies.

Validation: node --check scripts/load/seed.cjs and node --check scripts/load/run.cjs both exit 0. Self-review corrected production login CSRF and actual deployed cookie name. No infrastructure interactions or runtime contract results claimed: controller owns isolated runtime execution. Scripts/load is ignored by repository pattern, so only exact requested files were force-added. Other uncommitted docs were preserved.

Commits: 814ea8c plus subsequent cookie assertion correction (see git log).

Concerns: repeat smoke invocation uses real auth limiter budget; reset isolated test Redis between independent invocations and disclose reset. No reset occurs during login burst. Current runner does not reset between profiles; preserved API/public limits will appear in evidence if exceeded. SSR failure is expected to return a nonzero final exit while functional load proceeds. Seed errors intentionally avoid printing exceptions because errors can contain private endpoint credentials. Synthetic object is not playable media. Resource-limited results cannot promise production capacity.

## Review round 1 fixes

Confirmed deployed `validateVideoUrl` requires `isTenantObjectKey(videoUrl, tenantId, "courses")`; corrected object keys to `tenants/<tenantId>/courses/<courseId>/synthetic.bin`. Earlier seed/runtime evidence must be retained and corrected seed needs a fresh disposable DB (seed rejects nonempty DB).

Applied one-second delay after every individual request, including CSRF, progress verification and signing, removing iteration-only delay. Added workload/expected-negative/security status classification, per-stage semantic assertion outcome, required phase completion manifest, explicit failed/incomplete overall verdict, nonzero exit on failed/incomplete, and compact stage completion stdout. Capacity request failures remain in evidence and profiles continue; expected negative 403 and security 401/429 are classified separately. Added route-stage offered request RPS, achieved response RPS, failure counts and error rates with stage elapsed duration. Stops remain finite and timeout-bounded plus final pacing delay.

Commits: df8b7fd and follow-up semantic stage verdict correction. Commands `node --check scripts/load/seed.cjs`, `node --check scripts/load/run.cjs` exit 0. Static contract checks read actual lesson storage policy; no runtime or infrastructure actions performed by implementer. Other files untouched except this untracked task report.

## Review round 2 stop behavior

Request wrapper now returns immediately when stop already exists and omits post-request pacing if stop arrived during the request. Smoke checks stop between tenant flows and before SSR. Therefore skipped requests introduce no sleeps. Already outstanding requests remain bounded by the five-second deadline; a pacing sleep already started can last at most one second.

Meaningful local preset-stop test used temporary synthetic 400-student/two-tenant fixture, placeholder CA, existing stop file and isolated output directory, with subprocess timeout two seconds. Verified exit 1, overall incomplete outcome, zero requests and completion below two seconds. This validates stop behavior only, not backend runtime contracts. node --check scripts/load/run.cjs exits 0.

## Dedicated public SSR subtask

Added standalone public.cjs without changing in-flight main runner. Anonymous 10 VU/30-second tenant SSR probe followed by one public API request characterizes inherited limiter state with no resets or logins. Transport remains 127.0.0.1:17443, trusted test CA/SNI, fixed Host routing, no redirect following, five-second deadline, response cap, ten socket maximum and per-request one-second delay. Raw statuses/latencies/errors retained without bodies; required duration and trailing API completion determine incomplete verdict. Failed statuses determine failed verdict. Syntax check node --check scripts/load/public.cjs exits 0. Static self-review checked stop gating, deadline cleanup, body cap and no fixture/token access. Controller owns runtime reproduction; no server interactions or runtime success claimed.

## Interrupted full-run response guard and tail continuation

Controller retained original incomplete 6555-request evidence after step 400 and early soak CSRF timeouts. Diagnosis: missing CSRF token header from a timeout became an undefined HTTPS header, which can throw synchronously and terminate remaining profiles. Fixed csrf() to assert actual success/token presence and include the header only for a nonempty string; no fabricated token or bypass. Added tail mode for existing fixture/session baseline then soak/spike/recovery/storage/login security; zero real password smoke logins and all quiz submissions skipped/labeled because original run already attempted fixture quiz writes. No limiter reset and earlier errors remain evidence.

Commit 482365d. node --check scripts/load/run.cjs exits 0. Meaningful server-free VM stub executes the exact csrf() function from source against timeout/no-header and successful-header responses; asserts failure/success recording, no undefined header values, and token-header absence/presence. Output: CSRF missing/success response guard stub passed: no undefined headers, failed status asserted. This validates response guard only; controller owns resumed runtime.

# Task 1 runtime follow-up scoped review

Scope: exact `a3bd9a4..482365d` package: anonymous public SSR probe, missing-CSRF guard, tail mode and corresponding README. Static inspection only. No test execution, subagents, limiter resets or infrastructure actions.

## Verdict

**Spec and quality approved within this scope. Critical findings: 0. Important findings: 0.** Runtime results and combined evidence interpretation remain controller-owned.

## Missing CSRF response guard

`csrf()` now asserts response status and a nonempty string token, and adds the header only when that token exists. A timeout/error response no longer inserts `undefined` into Node HTTPS headers. Failed CSRF requests remain raw rows and failed assertions; subsequent protected writes proceed without invented credentials and can receive normal rejection. Phase/overall failure classification therefore preserves unsuccessful workload evidence while allowing bounded profiles to continue. Existing stop checks and per-request pacing remain intact.

## Tail evidence integrity

Tail is explicit in `mode`, with `quizWriteSkippedInResume=true`, zero password-login smoke calls, no quiz submission branch, and its own required phase manifest (`tail_baseline`, soak, spike, recovery, storage, security). Its baseline checks health, an existing JWT student session and CSRF before allowing phases. It does not reset Redis, alter limits, or run stepped phases. Progress writes remain limited to one per student per resumed stage. Failed/skipped phases and stopped execution retain non-passed verdicts/nonzero exit.

A passed tail means the tail's required phases passed; it does not claim the original full invocation completed or repair its failed requests. README explicitly requires retaining original incomplete and tail reports together. Controller must preserve and report the initial 6,555-request incomplete run, its missing-CSRF exception, timeouts and unsuccessful requests, and distinguish resumed stages from uninterrupted full execution. Do not describe the evidence as one successful continuous full run or replace the original report with the tail report.

## Public probe

Probe has no fixture/auth import and performs only anonymous GETs: tenant SSR at 10 VU for 30 seconds, followed by one public tenant API request. It maintains literal localhost port 17443, supplied CA, fixed SNI/Host, no redirect following, 10-socket cap, absolute five-second request deadline, four-MiB body limit and one-second active-run request pacing. Signals/stop file prevent new requests and skip further pacing after stop. Completion requires the duration and final API request; stops/harness errors become incomplete, HTTP/transport failures become failed, and either returns nonzero. Raw request rows, latency percentiles, statuses and failure rates remain in private timestamped JSON; bodies and secrets are not printed or saved. No provider calls, production mutations or limiter resets are introduced.

The final API GET characterizes shared public-limiter state; a resulting 429 remains an observed failure rather than being concealed. Probe results cannot establish production student/video capacity.

No runtime success claim is made by this static review. Preserve earlier seed-key and incomplete-run evidence alongside all follow-up reports.

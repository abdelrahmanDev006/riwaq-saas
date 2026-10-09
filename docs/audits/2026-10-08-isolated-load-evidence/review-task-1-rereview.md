# Task 1 scoped re-review, round 1

Scope: `b5e1859..f3a38da` review package, updated task report, original findings, and unchanged storage validation contract. Static inspection only; no test or syntax-check execution, no infrastructure changes, no subagents.

## Original findings

1. Ordinary workload failures do not affect phase/final outcome: **addressed**. `failedRequest` now classifies unsuccessful status and transport errors; profiles include row failures and semantic assertion failures in their verdicts; overall verdict checks all rows/assertions. Expected negative 403 and login-security 401/429 remain separately classified. Raw rows are retained.
2. Stopped/incomplete runs can exit successfully: **addressed**. Required phase manifest, completion tracking, stopped/incomplete outcome, and nonzero exit for any non-passed overall outcome are implemented. Functional smoke gating and permitted SSR-only continuation are preserved.
3. Per-request pacing missing: **addressed**. Wrapper paces individual requests, including CSRF, signing and persistence verification; old iteration sleep removed. See new stop regression below.

Additional route reporting gap: **addressed** with route-stage offered request RPS, achieved response RPS, failure count and error rate. Original exact percentiles and raw evidence remain.

Seed correction: `tenants/<tenantId>/courses/<courseId>/synthetic.bin` matches `isTenantObjectKey(..., tenantId, "courses")` in unchanged `storage.ts:167,254`. Fresh disposable seed required; retain earlier failed seed-key/runtime evidence. No production routes or policy modified.

## New finding

**Important — Pacing adds many seconds of skipped-request sleeps after a watchdog stop** (`scripts/load/run.cjs:36,48-56`). `rawRequest` returns immediately without making a connection once stopped, but the new wrapper always sleeps for one second anyway. Smoke's tenant loop and its nested access loop do not test `stopping()`. A stop before this section now runs two tenants' skipped CSRF/access/negative/progress calls, frozen-teacher CSRF/mutation calls and SSR, accumulating roughly 23 seconds of artificial sleeps after stopping. With an in-flight deadline, the delay can be longer. This contradicts README's “outstanding requests drain within their deadlines plus the one-second think delay” and delays report delivery to the watchdog/controller. No post-stop network traffic is created, so this is a bounded shutdown/evidence regression rather than an egress breach. Fix by skipping pacing when stopped (especially when no request was issued), or return from smoke at stop boundaries; preserve the per-request pacing for actual active-run requests and the incomplete verdict.

## Verdict

Original findings addressed: 3/3. Critical new findings: 0. Important new findings: 1. **Changes required** for stop drain behavior. Runtime contract validation remains controller-owned and pending; this review makes no runtime success claim.

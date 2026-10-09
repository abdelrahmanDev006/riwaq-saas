# Task 2 scoped correction re-review

Reviewed `review-8440cb1..2b10b18.diff` and updated task report. Scope: resolution of the previously reported Important session-generation race and regressions introduced by this correction. No tests rerun, delegation, or server access.

## Spec verdict: approved

Critical: none. Important: none remaining in this scoped review.

The prior Important issue is addressed. The interceptor establishes origin/API context before capturing `requestGeneration` and before extracting fallback credentials. It compares that captured generation after the CSRF wait and rejects when session cleanup or context switching invalidated it. The request receives the original validated generation stamp, so an old request cannot adopt the generation created during its wait. Selecting context before capture avoids falsely rejecting the first request on initial/new API context establishment.

## Quality verdict: approved

Critical: none. Important: none found in the correction.

The change is small and retains the issuance identity guard, 8-second timeout, exact known-403 one-retry condition, payload handling, headers, cookie credentials and auth-refresh/handoff flow. Reading CSRF context for GET requests also establishes a meaningful generation/context for their response-header capture. No new mutation replay path is added.

The added regression uses the previously identified cached-token microtask ordering and checks rejection plus zero additional mutation dispatch. Additional cases cover same-origin cleanup while issuance is pending and a dispatched old response header arriving after cleanup. The report records Node 22.23.3 RED (`Missing expected rejection.` against `8440cb1`) and GREEN after the correction; those are worker verification evidence, not reruns by this reviewer.

## Nonblocking limitations

The earlier disclosed Node HTTP adapter/jsdom coverage limitation remains. Payload contents and independent API-base switching are not asserted directly by the added tests; the correction does not alter those paths. These do not block this scoped gate.

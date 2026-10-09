# Task 2 independent spec and quality review

Reviewed candidate `8440cb1` using `review-4dbdfb9..8440cb1.diff`, task brief/report, the binding load-remediation design, and current `api.ts` plus call sites. No test rerun, server access, or delegation. Worker RED/GREEN evidence is reported evidence; parent Node 22 verification remains separate.

## Spec verdict: changes required

Critical: none.
Important: one session-binding race described below. Other scoped requirements are implemented: shared issuance with an 8-second Axios timeout; failure before mutation dispatch; exact known pre-controller 403 recovery at most once; no CSRF replay on network timeout, write timeout, 429, 5xx, or arbitrary business 403; request base used for issuance; existing auth refresh, cookie credentials, handoff and tenant/admin headers retained.

## Quality verdict: changes required

Critical: none.
Important: the same race below. No separate duplicate finding.

### Important: check session generation again before mutation dispatch

Location: `apps/frontend/src/lib/api.ts:240-249` (also cached completion at `181-184`).

The request interceptor records origin/API context before awaiting `ensureCsrfToken`, but it only rechecks that context afterward. `clearLocalSession()` increments `csrfGeneration` without changing `csrfContext`. With a cached token, issuance returns `Promise.resolve(cached)`, so there is an actual microtask boundary after the old Authorization/refresh fallback headers have been captured. A session clear between that boundary and continuation leaves both context checks true. The mutation then receives the old CSRF token and dispatches with old captured credentials, and `_csrfGeneration` is stamped with the *new* generation. Its late response can consequently satisfy the response generation guard as if it belonged to the new session.

Concrete ordering: populate cache; enqueue `api.post('/write')`; enqueue a `Promise.resolve().then(() => clearLocalSession())` callback in the same task. Axios's asynchronous request interceptor enters first, obtains the cached resolved token and yields; the clear callback executes next; the interceptor resumes and passes its origin/base checks. This violates the requirement that session cleanup invalidate outstanding requests before mutation dispatch. Cold issuance also has completion-to-continuation windows, although its response-time generation check covers earlier invalidation.

Capture the generation associated with the CSRF wait after synchronous context selection and verify it again before dispatch; stamp that validated generation rather than adopting whatever generation exists later. Add a focused cached-token session-clear test asserting zero mutation requests, and a late-response test showing old headers cannot populate the next session. Account for `ensureCsrfToken` synchronously selecting a previously uninitialized/new base context when capturing the generation.

## Checked race behavior and preservation

- Old issuance cannot clear a replacement flight: `.finally` checks promise identity.
- An issuance response from an invalidated session/origin cannot install its token: both generation and context checks run before `setCsrfToken`.
- Already-dispatched old response headers are rejected after generation invalidation; the finding above concerns wrongly stamping a waiting old request with a new generation.
- Each issuance has its own Axios timeout; no global cancellation state can cancel a newer flight. Caller cancellation does not cancel a shared issuance, and Axios performs request cancellation checking before adapter dispatch.
- Recovery changes headers and retry metadata only; it does not clear or replace caller form data. The surrounding transport preserves `config.data` on retry, and failed issuance precedes Axios adapter dispatch/normal request serialization. No financial controller changes are necessary for this scoped task.

## Nonblocking notes

The HTTP/jsdom test covers the primary failure behavior but does not assert payload contents after recovery or exercise stale response headers, same-origin session invalidation, or configured API-base switching independently of browser-origin switching. Extend coverage around the blocking race above; remaining cases are useful focused follow-ups. Tests intentionally use the Node HTTP adapter, so they do not constitute a live browser XHR/cookie integration run. The worker report already discloses that limitation and its Node 24 environment.

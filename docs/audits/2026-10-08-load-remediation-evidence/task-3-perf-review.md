# Task 3 focused spec and quality review

Reviewed supplied 2b10b18..b7d15be diff, task brief/report, current four source files, auth cookie selection, hasSessionAssurance, installed jsonwebtoken verifier, and recorded GREEN output. Static review only: no tests rerun, server access, or subagents.

## Spec verdict: PASS

Critical: none. Important: none.

The prepared module-private SecretKeyObject preserves the UTF-8 secret bytes used by jsonwebtoken's former createSecretKey fallback and bypasses its unsuccessful createPublicKey attempt. HS256 remains explicitly required; exp and nbf checks retain jsonwebtoken defaults. Signing and challenge verification are untouched.

The WeakMap is indexed by the actual Request object, exact freshly selected credential, and current integer second. Every call rereads bearer/header and route-selected cookies. Different requests cannot reuse entries; credential changes and clock movement invalidate entries. Null crypto results are cached only under the same constraints. Object.freeze protects the returned flat claim object; no user or permission object is retained. Clock granularity matches the installed verifier's Math.floor(Date.now()/1000): reusing within a second does not extend exp acceptance or skip an nbf transition. A boundary crossing during the synchronous verification can cause an extra verification or conservative denial until the next invocation, not acceptance beyond the verifier's clock semantics.

Both authentication middleware variants unconditionally fetch current user context on every invocation after crypto acceptance. Role, tenant, sessionVersion, suspension, deletion and super-admin factor assurance remain checked against that result. Permissions come from that fresh result. Deleting req.user at entry prevents stale authority on missing/invalid credentials or rejected context during repeated optional or required calls. This does not introduce an async credential-selection race: selecting claims before the awaited database lookup was existing behavior, and the cache does not memoize that lookup.

The rate-limit diff replaces only the access-token verification call. Credential IP keys, refresh lookup behavior, and SSR signature/trust logic remain untouched.

## Quality verdict: PASS

Critical: none. Important: none.

Scope is the four prescribed files (178 inserted lines, six removed). The helper has a narrow API and bounded lifetime through WeakMap ownership. Regression cases invoke real JWT verification and real database context; delegated verify spying measures work skipped rather than mocking authorization. Recorded RED demonstrates three real verifications before the change versus one expected; recorded GREEN contains 19 passing tests on the reported Node 22 runtime. Typecheck and diff-check success are reported, not independently rerun here.

The fixtures cover required and optional live role/version/suspension/permission mutations in the same second, route cookie selection, changed bearer, different Request objects, expiry boundary, nbf transition, invalid algorithms/signatures, and admin assurance. Tenant/deletion mutation and frozen-payload mutation are not direct test cases, but the inspected checks and freeze are explicit; no blocking gap found.

## Evidence limits and remaining gates

The old profile's createPublicKey 21.19% busy samples and finite direct-key microbenchmark (approximately 643 to 515 CPU ms) support the proposed mechanism. They do not establish an end-to-end throughput or capacity increase. Root still owns full regression gates, same-resource candidate load/profile/soak/recovery comparison and rollout decisions. This review approves the implementation for those gates, not a capacity claim or production shipment.

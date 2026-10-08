# Final isolated load testing review

Scope: `06145b8..482365d` test harness diff, Task 2 plan/spec, ledger, Arabic report and all supplied JSON results/metrics summaries. Static inspection and local Python aggregation only; no load, product tests, infrastructure changes or additional agents.

## Verdict

Harness scope approved: no Critical or Important code defect found requiring a further load run. Task 2 evidence/report quality: **changes requested before delivery**, for the three Important findings below. These are one document/evidence correction wave, not a request for more stress testing.

## Important findings

1. **P2 — Restore readable Arabic and valid list markup throughout the report.** `docs/audits/2026-10-08-isolated-load-report.md:23` and most paragraphs from line 24 onward concatenate many whole Arabic words and Latin terms without spaces. Lines 23, 26–27 and 81–84 also omit the space after the Markdown list marker. This makes limitations and incident disclosures unnecessarily difficult to understand and produces malformed lists. Rewrite the report with normal word spacing and valid Markdown while preserving the verified numbers and honest failed/incomplete verdicts.

2. **P2 — Remove unsupported readiness advice and disclose generator timing saturation.** Report line 90 says current resources are suitable for a limited launch. This test establishes the outcome of a narrow synthetic workload, not launch suitability. Replace this with the specific observed passing 25-VU phase and a statement that production capacity remains unestablished. In the CPU/API discussion, explicitly disclose measured local generator lag: step_200 P95 ~64 ms / maximum 1,311 ms; step_400 P95 ~299 ms / maximum 2,405 ms. The generator shares the constrained CPU slice and its delayed timers contribute to measured latency and timeout handling. Local API failures remain valid end-to-end workload failures, but do not isolate backend CPU capacity or backend execution latency. Current quota disclosure is useful but does not fully communicate this observed confounder.

3. **P2 — Make the exact-image and isolation claims auditable from the delivered evidence.** Report lines 13–17 assert exact production image equality, aggregate 150% CPU / 3 GiB, generator 0.5 CPU, internal network/owned volumes and egress denial. `final-container-state.json` records test image IDs, memory limits and cgroup parent; `cleanup.json` records production container IDs/start times and release commit, but not production image IDs. Neither provides actual aggregate slice settings, generator CPU setting, network/volume ownership or the egress result. Preserve a sanitized existing provisioning/verification capture (or a clearly labeled controller execution record) with these facts, and link it. Do not include environment contents, secrets or private fixture data. The test code itself protects localhost transport and DB name, but cannot prove these execution properties. This is an evidence completeness issue, not a finding that unsafe provisioning occurred.

## Verified evidence

- Raw reports total exactly 24,745 rows: initial smoke 44, external interrupted full 6,555, tail 5,766, SSR 90, local full 12,290; two zero-row attempts preserved. Status totals match totals.json: 16,455 × 200; 179 × 206; 615 × 403; 1,795 × 429; 5,701 timeouts.
- Thirty real password login attempts across three smoke phases; tail has zero password logins and skips quiz writes. High-concurrency auth uses synthetic JWT fixtures.
- Local required phases all complete; overall outcome failed. External initial full remains incomplete and tail remains failed. All local table counts and nearest-rank P95 values independently match raw rows. Expected smoke denials are separate from 600 load-induced 403s.
- External production probes 65/66 healthy, with one 2,056 ms failure; local 37/37 healthy, with four over 1,500 ms and maximum 4,108 ms. Local results were written at 15:56:14 UTC; watchdog stop sample is 15:57:09 UTC. Cause of late latency is unknown, as report correctly states.
- Memory summaries and final states report no OOM and zero automatic restarts; cleanup records existing production creation/start times and healthy b3b4a92 release. Fixture count artifact records external 400 correct quiz results versus local 200, and local 400 progress records.
- Diff is restricted to four scripts/load files. Result rows retain only labels/timing/status/bytes/errors, with no response bodies, signed URLs or JWTs. No fixture or private key file is present in the evidence package.

## Remaining limitations and nonblocking notes

- Profile users are the first N fixture students: 25–200 VU, soak, recovery and storage target the active tenant; only 400-VU profiles span both tenants. Smoke separately verifies expired-tenant rights. State this sampling limitation; these are not balanced multi-tenant profiles.
- `offeredIterationsPerSecond` is closed-loop iteration rate; request rates are observed launched/completed rates, not an independently imposed open-loop arrival target. Report already avoids treating them as successful RPS.
- Storage assertions check status and length; the separate single-file baseline verifies byte integrity. Do not generalize that one integrity check to every concurrent response.
- No full-VPS capacity, student/video concurrency, long-duration stability, real browser/player behavior or realistic large-dataset conclusion is supported. No extra stress is required to deliver these useful failed results honestly.
- Watchdog samples CPU every ~3 seconds and triggers after three high samples (~9 seconds), whereas the original spec says sustained 6 seconds; production health requires two successive bad/slow probes ~15 seconds apart. No high-CPU episode reached the stop threshold in the evidence. Document actual guard cadence/thresholds rather than imply literal compliance with a 6-second trigger.

Task 2 can pass after the report/evidence correction wave; successful load behavior is not a condition for completing the testing task.

# Task 1 scoped re-review

Reviewed fix commit `4dbdfb9` relative to `789cab4`, its packaged diff, updated Task 1 report, startup test source, Docker source and recorded output. No tests repeated, server processes started, or production changes performed.

## Verdicts

- **Spec: pass for Task 1's implementation gate.** The prior Important finding is addressed.
- **Quality: pass for the scoped fix.** No new Critical or Important findings.

The production Docker CMD now runs Node with `--require ./scripts/validate-ssr-runtime.cjs` before the generated standalone entrypoint. Node evaluates this CommonJS preload before the server module, so the validation does not depend on Next loading next.config.ts. The guard rejects a present key shorter than 32 bytes or equal to available JWT_SECRET using exit 1 and a generic message. Missing/empty keys retain the explicitly allowed legacy behavior. The Docker image's existing `COPY apps/frontend ./apps/frontend` and `/app/apps/frontend` working directory make the preload path available. It remains one Node process with the original server entrypoint, HOSTNAME and PORT handling, and direct signal delivery. No secret build argument, client import, or printed secret was added.

Inspected `/tmp/task1-runtime-red.log`: both tests failed semantically before the fix; the actual generated standalone server became Ready with the fake weak key. Inspected `/tmp/task1-runtime-green.log`: 9 tests passed, none failed or skipped. Inspected `/tmp/task1-runtime-only-green.log`: the final startup tests passed 2/2 with no skip. Their source exercises Docker's actual CMD wiring, actual generated standalone weak-key rejection and absent/valid-key startup, plus a real HTTP process harness covering JWT-key reuse rejection, host/port preservation and graceful SIGTERM delivery. The report now explicitly corrects the earlier incomplete frontend boot-rejection claim.

The startup test intentionally skips its generated-server case when no build artifact exists. That did not occur in the recorded run. The root's forthcoming immutable Docker image startup/key gate remains required, along with the previously identified full regression/build/client-bundle and actual Nginx/deployment gates. This approval does not claim those deployment gates passed.

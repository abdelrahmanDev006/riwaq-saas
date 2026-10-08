# Release identity and verification

A successful local build does not prove which image is deployed. The deployment script records the full Git commit and a UTC build ID as image labels; backend runtime exposes only validated safe metadata under `/health.release`. Builds outside `deploy.sh` must pass both `RIWAQ_BUILD_COMMIT` (full lowercase Git SHA) and `RIWAQ_BUILD_ID` (letters/digits/dot/underscore/hyphen, max 64 characters). Without them the health fields are `unknown`; verification refuses mismatches.

After authorized deployment, run:

```bash
bash scripts/release-verify.sh EXPECTED_FULL_GIT_SHA https://api.YOUR_DOMAIN/health
```

The command checks both Compose service images, expected commit labels, currently selected image ID and backend health commit/build metadata. It uses the Compose project at `APP_DIR` (defaults to current repository); scaled/ambiguous services are refused. It verifies TLS through curl's normal trust store. For a private CA, configure `CURL_CA_BUNDLE` appropriately. It prints image matches, no environment values or credentials. A healthy runtime from an old image is a failed release verification.

`preflight.sh` uses the running backend's installed Prisma CLI and release lockfile. Host fallback uses the exact installed local CLI, never `npx` or a downloaded latest CLI. Original migration errors and exit status are retained. An old deployment image missing `scripts/prisma-status.cjs` requires its own installed pinned migration check; the new post-start check will work after rebuilding the candidate. Read-only preflight does not apply migrations.

Dependency gate: CI rejects high/critical vulnerabilities from `npm audit --omit=dev --audit-level=high`. There is no runtime ignore list. The current full audit still reports the unpatched development chain `@next/eslint-plugin-next → fast-glob → micromatch → braces` (GHSA-vfj7-8cjw-p6xm). These are trusted repository lint glob patterns; the application does not accept external glob patterns or run its lint tool in production. Recheck the full audit when the braces publisher releases a fix; do not downgrade the Next lint plugin across incompatible major versions just to hide its transitive finding. Runtime dependencies were patched and have zero reported findings at the recorded verification date.

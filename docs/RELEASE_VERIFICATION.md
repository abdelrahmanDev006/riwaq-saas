# Release identity and verification

A successful local build does not prove which image is deployed. The deployment script records the full Git commit and a UTC build ID as image labels; backend runtime exposes only validated safe metadata under `/health.release`. Builds outside `deploy.sh` must pass both `RIWAQ_BUILD_COMMIT` (full lowercase Git SHA) and `RIWAQ_BUILD_ID` (letters/digits/dot/underscore/hyphen, max 64 characters). Without them the health fields are `unknown`; verification refuses mismatches.

After authorized deployment, run:

```bash
bash scripts/release-verify.sh EXPECTED_FULL_GIT_SHA https://api.YOUR_DOMAIN/health
```

The command checks both Compose service images, expected commit labels, currently selected image ID and backend health commit/build metadata. It uses the Compose project at `APP_DIR` (defaults to current repository); scaled/ambiguous services are refused. It verifies TLS through curl's normal trust store. For a private CA, configure `CURL_CA_BUNDLE` appropriately. It prints image matches, no environment values or credentials. A healthy runtime from an old image is a failed release verification.

`preflight.sh` uses the running backend's installed Prisma CLI and release lockfile. Host fallback uses the exact installed local CLI, never `npx` or a downloaded latest CLI. Original migration errors and exit status are retained. An old deployment image missing `scripts/prisma-status.cjs` requires its own installed pinned migration check; the new post-start check will work after rebuilding the candidate. Read-only preflight does not apply migrations.

Dependency gate: CI rejects high/critical vulnerabilities from `npm audit --omit=dev --audit-level=high`. There is no runtime ignore list. The current full audit still reports the unpatched development chain `@next/eslint-plugin-next → fast-glob → micromatch → braces` (GHSA-vfj7-8cjw-p6xm). These are trusted repository lint glob patterns; the application does not accept external glob patterns or run its lint tool in production. Recheck the full audit when the braces publisher releases a fix; do not downgrade the Next lint plugin across incompatible major versions just to hide its transitive finding. Runtime dependencies were patched and have zero reported findings at the recorded verification date.

## Committed build source

`deploy.sh` refuses staged/unstaged tracked changes and nonignored untracked files before installers, Docker commands, or service changes. Commit the intended release first. Ignored `.env`, backups and local diagnostics may remain in the checkout; they are never copied into the Git archive used for Docker builds. The archive is pinned to the verified full commit before setup starts, so later working-directory edits cannot change the labeled build source.

Both Docker contexts use that temporary committed snapshot. Compose reads the snapshot's tracked service definition while `--project-directory "$APP_DIR"` preserves the existing project identity, `.env` resolution and runtime configuration. `COMPOSE_PROJECT_NAME` remains supported. Deployment uses the committed `docker-compose.yml` explicitly; put intended service changes there rather than a local override file. The archive is removed on exit; volumes, environment files and backup paths remain in the original deployment directory. Source/build metadata is assigned from the saved revision at build time, overriding stale metadata in `.env`.

Release verification rejects non-HTTPS health URLs before container or network lookup and restricts curl to HTTPS. Labels alone cannot attest to an image built through another process: use this committed-snapshot deployment path (or independently attest the build inputs), then verify the image and runtime. These checks do not replace native Docker build validation on the release host.

## Privileged session rollout and recovery

Deploy the additive `20261008130000_session_assurance` migration with `prisma migrate deploy` before starting the new backend; the normal backend entrypoint does this. Do not use `db push`, which does not install the role/tenant-change trigger. The application fails when its required schema is absent. Run all serving instances on the new code before reopening traffic: an old instance still accepts the old credentials. No optional revocation script or signing-key change is needed on the new release.

All existing SUPER_ADMIN access and refresh credentials become invalid automatically, including credentials issued by the former password-only route. Administrators must sign in again and complete the configured PIN or email/backup factor. New verified sessions retain their assurance during rotation at both refresh endpoints. Existing student/teacher sessions continue while their role and tenant context has not changed. Subsequent role or tenant changes invalidate all previous sessions even if the original values are later restored; the database maintains that context version for every writer. Never backfill assurance on old refresh rows or reset a user's context version to restore a session.

Before rollout, the owner must ensure access to the configured email factor/backup codes or a valid 6–32-character PIN. Existing short database PINs are not rewritten and are rejected; an environment PIN does not override a configured database PIN. Recovery is owner-controlled: with verified infrastructure/account ownership, restore email delivery or replace that specific account's stored PIN with a freshly generated bcrypt hash through the established privileged maintenance process. Do not disable the factor, bless old tokens, publish recovery secrets, or edit unrelated accounts. Set a strong environment PIN only for an account with no database PIN. A code rollback reopens the legacy-session acceptance gap and requires a deliberate incident/recovery decision; this schema is additive and should not be dropped during rollback.

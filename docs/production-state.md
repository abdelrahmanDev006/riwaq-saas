# Production state and handoff

Observed **2026-11-06 (Africa/Cairo)** through read-only server inspection and, where identified, the actual UI recording from this session. Re-check before operating production; this is a dated snapshot, not a deployment procedure.

## Active security hardening release — 2026-11-23 (Africa/Cairo)

Release `codex-route-security-20261123` is active on source commit `21ebcb80b50b5b9f3ff4374b710a3ac88399120b`. The dedicated application accounts for PostgreSQL and MinIO are active. Quiz images are private and served through authorized, time-limited links. Administrator sessions use HttpOnly cookies and support immediate revocation. Sensitive actions require passkey verification. The host health timer is active. Use the [runtime runbook](../deploy/runtime/README.md) for deployments and database ownership changes.

## Previous academy read isolation release — 2026-11-23 (Africa/Cairo)

Release `codex-tenant-reader-1d5e65033f43` was activated at 20:14 Cairo time. Its backend image is `sha256:764388abdeea020a2c5f7382a10d112b494c49476402f46664d44ce9cdc4287c`. Use this release's `build.compose.yml`. The previous backend image is the app rollback target, and the frontend remained on the private-storage release. The pre-release database and storage backup is `/opt/riwaq/backups/pre-tenant-reader-QAeoOD`.

The backend enables `RIWAQ_TENANT_READ_RLS` on 26 read handlers across ten route modules. PostgreSQL applies 23 policies through the no-login, read-only `riwaq_tenant_reader` role. Tenant identity and role are set for the transaction only. Production verified that the scoped role returns zero tenant rows without a scope. The deployment probe verified concurrent academy isolation in an intentionally unfiltered read, valid course and quiz reads, receipt upload and approval, and teacher/report permissions. Global administration, writes and unwrapped reads continue to use their application authorization rules.

After migration `20261123210000_academy_read_policies`, the backend startup calls `public.riwaq_prepare_tenant_reader()` to provision the role and the grants. A no-ACL backup was restored into a fresh PostgreSQL cluster and the scoped read test passed after running this startup step. Preserve the migration and startup script when rebuilding the backend.

## Active private storage and tenant guards release — 2026-11-23 (Africa/Cairo)

Release `codex-private-isolation-68d862f9d178` was activated at 20:04 Cairo time. Its backend image is `sha256:5972027e9925d396242bb95edb077b98448896ec6efc60150648ceaefc14e386` and frontend image is `sha256:2e5e8f97a905ea7255e7e5c18f40dd4491049ab068b2246a0b30eff27cd23041`. Use the release's Compose override. The verified backup is `/opt/riwaq/backups/pre-private-isolation-tVCxRT`. The production MinIO policy is saved under `/opt/riwaq/releases/private-storage-CdLyya`. Use `policy.after.json` as the policy reference. Anonymous object reads are limited to intentionally public assets, and anonymous listings are disabled. Private receipt, support and lesson attachment links carry a no-store directive.

Receipt submission for course purchases and academy subscriptions verifies object existence, type, size, tenant and uploader. Teacher statistics and analytics exclude financial fields when the assistant lacks payment permissions. PostgreSQL migration `20261123190000_tenant_relation_guards` validates 19 academy-scoped foreign keys. These constraints prevent cross-academy record associations. Read authorization continues to use tenant-scoped application queries. Keep the SQL migration when preparing future releases because the additional guards are managed in SQL.

The production-image probe used isolated PostgreSQL, Redis and MinIO to exercise real receipt upload, signed reading and approval, financial redaction and valid paid enrollment with all constraints active. Both Riwaq services, a teacher dashboard route and both Dustout hosts passed post-deploy checks. The preceding release images remain available for an application rollback with the hardened storage policy retained.

## Docker image cleanup — 2026-11-23 (Africa/Cairo)

Removed 41 specifically audited historical Riwaq image tags. The audit matched stopped and running containers, active Compose projects, recent rollback images and operational references. The retained audit and removal log are under `/opt/riwaq/releases/image-cleanup-7R7bRY`. Disk usage fell from 98% to 55%, recovering 66.67 GB (62.09 GiB). Container and mount identities matched before and after. The Riwaq homepage, admin portal, API, academy storefront, both Dustout hosts and the CRM process passed checks. Data volumes, backups and the build cache were outside the cleanup scope.

## Active teacher dashboard and administration release — 2026-11-23 (Africa/Cairo)

Release `codex-teacher-workspace-b6423df84897` was activated at 14:52 Cairo time. Its frontend image is `sha256:f31dae0c8e8b4058ac40dba2306046a5b720203f9dcfd3dcaf4543228a48001b`. Its backend image is `sha256:03af747cefb5c5eb55296c3874e5b4119338e63c9097f99b7802038533c55694`. The release's `build.compose.yml` references both images. The fresh database and storage backup is `/opt/riwaq/backups/pre-teacher-workspace-ITofcw`. Rollback uses the preceding frontend release's Compose override and this release's `nginx-admin.before.conf`. Database migration records and the other services' container IDs matched before and after deployment.

The teacher analytics, coupons and assistant staff pages have the new layout. Coupon search uses literal matching and remains scoped to the authenticated academy. An isolated production-image test verified analytics and reviews, coupon creation and search, and assistant creation, permission changes and suspension. The built routes were checked before and after switching images.

Browser admin requests with an explicit origin use the dedicated administration portal. Shared APIs select the admin cookie only for that portal, and logging out of administration preserves a separate regular session. Passkey verification and new invitation URLs use `admin.riwaq-academy.org`. The WebAuthn relying-party ID remains `riwaq-academy.org`. The dedicated host serves its invitation and recovery pages. The earlier apex `/admin` removal remains effective.

Production-mode tests with synthetic accounts verified the OTP flow through the isolated mail queue, the PIN fallback and bootstrap guards, separate student and admin sessions, admin session refresh and logout, and passkey enrollment and sign-in with a virtual authenticator. The tests used an isolated mail queue and synthetic administrator accounts.

## Administration entry point — 2026-11-23 (Africa/Cairo)

Nginx returns HTTP 404 for `/admin` and its subpaths on `riwaq-academy.org` and its `www` alias. The dedicated host `admin.riwaq-academy.org` redirects its homepage to `/admin`, which returned HTTP 200. The public homepage, an active academy and API health also passed origin checks. The previous Nginx configuration is saved at `/opt/riwaq/releases/nginx-admin-host-wwmfj8/nginx.before.conf`.

Frontend release `codex-drop-admin-link-80dad155a86d` also removed the old link from the public footer and rejects these paths in the frontend itself. Its frontend image was `sha256:2ae92581b86cd572df537acf58391c4e672bfc35c9325b00e6fa3b6c4dd16d03`.

## Active academy login release — 2026-11-23 (Africa/Cairo)

Release `codex-academy-login-09fe3991387c` was activated at 12:32 Cairo time. Its backend image is `sha256:2ce2e7cb25991272e03265f2fa74f6f1a54f9d8acb6aae5f5253ce8375911655`. The backend uses the previously deployed source plus the scoped login patch. Production migration checksums and the container IDs of the other services matched before and after activation.

Academy password login allows 75 requests per IP per 15 minutes and separately limits unsuccessful or in-flight attempts for each normalized academy login. The Nginx rule for the exact password login path allows the same burst with a sustained limit of five requests per second. The administration and main-site password flows still use their existing application limits. New refresh token secrets use a SHA-256 digest and existing bcrypt refresh token hashes remain readable. Password hashing retains its existing work factor.

The isolated production-mode probe on the VPS verified legacy token rotation, 75 successful logins from one IP with the remaining request limited, and separate account and main-site limits. The rollback image verified both refresh token formats and writes the original bcrypt format. The first activation rolled back because the retired demo hostname returned 404 on both releases. The second activation checked the public homepage, administration, and two active academy storefronts through Nginx, along with API health and CSRF. The verified current backup is `/opt/riwaq/backups/pre-academy-login-OU1m9g`. Rollback uses the release's `rollback.compose.yml` and `nginx.before.conf`.

## Previous payment workflow release — 2026-11-23 (Africa/Cairo)

Release `codex-retire-refund-b6a58bb44321` used frontend image `sha256:dd9405214821d39663b75b8343036d1bdba04943472bc9ac20d4848ffe6271c1` and backend image `sha256:fe06b2344e76225b670cb448a2cefb9881db6e55f29caa1740d346c31db28b40`. Its archived override is `/opt/riwaq/releases/codex-retire-refund-b6a58bb44321/build.compose.yml`.

The refund request and review UI and its plan capability were removed. The four legacy API routes return HTTP 410 to authenticated requests. Historical records and their receipt states are retained. The old public policy URL redirects to `/payment-policy` and the former teacher workflow redirects to receipt review. Public policy pages, admin and API health were checked after activation. Production migration records matched before and after the release.

The HTTPS integration journey passed 33 checks and the focused payment, unit sales, archival and subscription suites passed 33 tests. A separate mobile-width browser test in a local isolated instance uploaded a real fixture image, saw the receipt pending, and played the purchased lesson after teacher approval. A separate unit stayed locked.

## Previous academy plan comparison release — 2026-11-23 (Africa/Cairo)

Frontend release `codex-academy-plans-b68c05e4b690` is live. The frontend image is `sha256:c7abeff42d02bf0fef53b9a2de1b96efeccc441fa387474751c48de0457128a5`. Use `/opt/riwaq/releases/codex-academy-plans-b68c05e4b690/build.compose.yml` with the main Compose file. The previous course progress override is the frontend rollback target. The backend image and start time matched before and after the switch.

The homepage and academy subscription screen share the plan comparison component. Academy cards show the current tier and use in-page selection and renewal actions. The checkout still submits the selected plan, billing cycle, and amount via the existing receipt flow. A local interaction check covered selecting annual ULTRA at EGP 14,990 and cancelling. The public pricing redirect, backend health, and an academy subscription route passed checks after deployment.

## Previous course progress and public copy release — 2026-11-23 (Africa/Cairo)

Release `codex-course-progress-0e8988ab8466` is live. The frontend image is `sha256:d6c97136b747d306e15112de8885b3db59ba78d80ffabf7bf6d9be0f0c5c7f09` and the backend image is `sha256:20d71c6ee23ef134f4230b143b66b195486cae9a76961e1c0562517b6ae74b61`. Use `/opt/riwaq/releases/codex-course-progress-0e8988ab8466/build.compose.yml` with the main Compose file. The previous homepage pricing and walkthrough override is the rollback target for both app services.

The course editor’s progress tab provides aggregate started and completed counts for active full-course enrollments on PRO, ULTRA, and eligible trials. Completion uses saved progress for all current lessons. The route requires staff permission to view students and returns no student identities. Detailed watch analytics keep the ULTRA gate. The pricing comparison highlights BASIC's actual workflow and the PRO summary, and the public copy describes actual video, payment, and upgrade behavior. Public pricing, the pricing redirect, API health, admin, and an active academy storefront passed checks. The deployed backend image passed authenticated checks on isolated PostgreSQL fixtures. Production migration records matched before and after the switch.

## Previous homepage pricing and walkthrough release — 2026-11-23 (Africa/Cairo)

Frontend-only release `codex-home-pricing-2b8495eaecbe` is live. The frontend image is `sha256:88bb31ddf3798425625df616d970854c092f7c75884bd47f418c923758286e59`. It was built on the preceding production homepage image and preserves its other frontend behavior. The old `/pricing` route permanently redirects to `/#pricing`. The homepage compares the actual tiers and shows shared benefits together. The simplified three-step teacher walkthrough uses the existing recordings and new posters. The price table and backend image were preserved.

Use `/opt/riwaq/releases/codex-home-pricing-2b8495eaecbe/build.compose.yml` with the main Compose file. The previous homepage design override is the frontend rollback target. The candidate, running container and public site passed checks for the redirect, pricing and walkthrough content, sitemap, and poster and video availability. Public API health and the administration page returned HTTP 200.

## Previous homepage design release — 2026-11-23 (Africa/Cairo)

Frontend-only release `codex-marketing-features-3d3fbd25df59` was built from the running ULTRA pricing frontend and adds the two homepage components `TrustStrip.tsx` and `FeatureRows.tsx`. The public homepage was verified with the new teacher-facing copy and ULTRA monthly pricing. The frontend image is `sha256:49184007d935152e9c5087891aca5f8f5d4060a0d1a54256b8583e9af3fd067a`. The backend remains on the verified ULTRA pricing image.

Use `/opt/riwaq/releases/codex-marketing-features-3d3fbd25df59/build.compose.yml` with the main Compose file. The preceding ULTRA pricing override is the rollback reference for the frontend.

## Previous ULTRA pricing release — 2026-11-23 (Africa/Cairo)

Release `codex-ultra-pricing-a89644af11ab` superseded the unit-sales and trial release below. The deployed source commit is `a89644af11ab9b00dd83fa72d166750bd8b69c36`. One price table serves the public pages, academy subscription screen and backend validation. ULTRA costs 1,499 EGP monthly and 14,990 EGP yearly. BASIC and PRO retain 499/4,990 and 999/9,990 EGP. Both corrected ULTRA amounts were accepted in an isolated subscription receipt test, and the old amounts were rejected. The public pricing page displayed both corrected amounts after deployment.

Use `/opt/riwaq/releases/codex-ultra-pricing-a89644af11ab/build.compose.yml` together with the main Compose file for app operations. The previous unit-sales release override remains available for rollback. The verified pre-release backup is `/opt/riwaq/backups/pre-ultra-pricing-axq3DixB`.

## Previous unit-sales and trial release — 2026-11-22 (Africa/Cairo)

Deployment began at 19:34:47 Cairo time. At 19:35:15 the public health endpoint identified `codex-unit-trial-403d3540321f`, source commit `0156dd4df99bc357ada20ad48e467f1e7f1cedf3`. Both app containers reported healthy. The root site, administration page and an active academy course returned HTTP 200. Guest unit checkout opened and closed on mobile and desktop, and Google OAuth start redirected to Google Accounts. Receipt creation, approval, archive and refund were exercised with test data in isolation.

| Active service | Image digest |
|---|---|
| Backend | `sha256:04ecd6535ef0d870a584b379b973fb9d5e0493cb8737d8195661fb8ce683f259` |
| Frontend | `sha256:5602692eb3a2060db88b15afd4c06db00f0f6d77cdacdec6c7ecf2e86c6b8fbe` |

On the server, `/opt/riwaq/releases/current-app-release` identifies this release. The versioned production override is `/opt/riwaq/releases/codex-unit-trial-403d3540321f/build.compose.yml`, used with `/opt/riwaq/docker-compose.yml`. The same release directory holds `rollback.compose.yml` with tags for the previous images. Reuse the active override for Compose operations on these two services. The prior source baseline below describes the images preserved for rollback.

The pre-release database and object backup is `/opt/riwaq/backups/pre-unit-trial-Nf6FTi9z`. The dump was read in full using pg_restore, and 133 backup files passed checksum verification. Production migration records were identical before and after deployment. The root preflight's wildcard check still references the expired wildcard. Nginx served the valid recovery certificate at the origin for the apex, API, administration and the six publicly listed academies checked. Wildcard renewal remains open.

## Active wildcard TLS certificate — 2026-11-22 (Africa/Cairo)

Nginx serves the Let's Encrypt lineage `/etc/letsencrypt/live/riwaq-wildcard/` for both the Riwaq and Riwaq admin sites. The certificate covers `riwaq-academy.org` and `*.riwaq-academy.org`, and expires at 18:45 Cairo time on 20 February 2027. Existing site, API, admin and academy checks returned HTTP 200. HTTPS for an unregistered academy hostname reached the application and returned the expected 404. The previous Nginx configuration is backed up in `/root/riwaq-pre-wildcard-nXRvfi`.

The certificate was issued with a manual DNS-01 challenge in Cloudflare. Certbot automatic renewal was configured and verified with the Cloudflare DNS plugin. The token permits DNS edits for the Riwaq zone only and is restricted to the origin server’s IPv4 and IPv6 addresses. Certbot stores it in a root-only file and uses a 330-second DNS propagation delay. A staging renewal with the Nginx deploy hook succeeded, the active certificate was preserved, and `certbot.timer` is enabled and active. The two TXT records added for this challenge remain in Cloudflare. During production preflight set `WILDCARD_CERT=/etc/letsencrypt/live/riwaq-wildcard/fullchain.pem` to select the active lineage. Preflight with that path passed 31 checks.

## Running release baseline — 2026-11-22 (Africa/Cairo)

The running containers use the root Compose file `/opt/riwaq/docker-compose.yml`. Their image revisions and public API release metadata are `unknown`. Root checkout HEAD `0fcfa348` has working changes, and `/opt/riwaq/releases/current-commit` still points at the earlier `b03a082` release. Use the image IDs below to identify the observed production artifacts.

| Service | Running image ID | Container start (UTC) |
|---|---|---|
| Backend | `sha256:55cfcb94dd603b125f594fe91d29f7031517c9a8545b5b92ceb6b154e5699fba` | 2026-11-17 20:24:07 |
| Frontend | `sha256:0383c91e4ab9642da0e149e148b58691aa6c998c80291aef58db2d7166214b9d` | 2026-11-18 15:26:39 |

The local private baseline directory is `~/.local/share/riwaq-backups/live-release-20261122.KFdVVk`. It contains the read-only server source snapshot, running backend file hashes, migration provenance and the frontend build ID and public asset hashes. The backend comparison used TypeScript 5.9.3 and the server candidate's TypeScript options. 143 of 144 compiled JavaScript files matched. The original source of the remaining file, `adminTeam.controller.ts`, was found in `/opt/riwaq/releases/reconciled-20261122` and independently compiled to the exact deployed bytes. That file is in `verified-source-overlay`. The local project matched 56 backend files. The historical `b03a082` worktree matched 106. The offline Docker archive is `live-images.tar.gz`. Its OCI index matches both running image IDs, and all 36 referenced blobs were checked against their digest and declared size. `live-images.sha256` records the full archive checksum. A recovery drill using the images and data backups has not been performed.

All 35 distinct applied migrations with valid database checksums were recovered byte-for-byte in `verified-migrations`. The database also contains one older `manual_resolve` row for a migration already represented by a valid checksum. The baseline records both rows. Preserve the verified SQL bytes and do not change production migration history to reconcile these records.

All 25 observed frontend public files matched the server candidate by SHA-256. Frontend build ID is `3IjG6eqK1Ct4vxsBdYu08`. Public asset parity does not establish equivalence of the full Next.js build. Rebuild and validate the frontend in isolation before planning an application deployment. Use the verified backend sources to develop the receipt correction with an explicit production-mode regression test.

## TLS incident — 2026-11-15 (Africa/Cairo)

The wildcard origin certificate expired at 13:19:43 UTC (15:19 Egypt), causing public Cloudflare HTTP 526. Certbot was scheduled, but renewal failed because `/opt/riwaq/godaddy-hook.sh` no longer existed. The zone currently uses Cloudflare nameservers. Application containers stayed healthy; no application release or database change was needed.

Recovery: host Nginx `riwaq` and `riwaq-admin` now use `/etc/letsencrypt/live/riwaq-recovery/{fullchain,privkey}.pem`. This new publicly trusted SAN certificate expires 2027-02-13 and covers the apex, www, API, admin, and all nine academy hostnames observed at recovery time. All 13 public URLs returned HTTP 200 after activation. It is **not a wildcard**: additional future academy hostnames need DNS-based wildcard issuance or deliberate certificate expansion. Cloudflare account access is pending for wildcard renewal configuration.

A deploy hook `/etc/letsencrypt/renewal-hooks/deploy/20-riwaq-nginx-reload` checks and reloads Nginx after certificate renewal. The Certbot staging dry run with `--run-deploy-hooks --no-random-sleep-on-renew` succeeded for all 13 names, including the Nginx reload hook. The obsolete, broken GoDaddy wildcard renewal configuration was moved out of the renewal directory into the incident backup; its expired certificate files remain available for incident investigation. The active recovery certificate has automatic Nginx HTTP validation. Previous Nginx configurations and old wildcard renewal configuration are backed up under `/root/riwaq-tls-incident-20261115/`. Incident logs: `/var/log/riwaq-tls-recovery-20261115.log` and `/var/log/riwaq-tls-renewal-test-20261115.log`. Existing application images and overlays were preserved.

## Environments and release identity

- Public site: `https://riwaq-academy.org`.
- Academies: `https://<subdomain>.riwaq-academy.org`.
- Dedicated administration: `https://admin.riwaq-academy.org/admin`.
- API: `https://api.riwaq-academy.org/api/v1`; health is `/health`.
- Current server application directory: `/opt/riwaq`; deployed with Docker Compose behind host Nginx. Frontend is not currently hosted on Vercel.
- Server checkout HEAD observed: `0fcfa348`. **This is not the running release identity.**
- Running backend health reports commit `b03a082d8ab3f87d247e2ee34fe718ebf8f31520`, build `prod-20261023-b03a082`.
- Running backend container: `riwaq-riwaq-backend-1`; frontend: `riwaq-riwaq-frontend-1`. Discover live names instead of assuming they never change.
- Frontend image observed: `riwaq-frontend:onboarding-20261105T202026Z`; inherited image labels still identify the base October release. Labels alone cannot describe the later overlay.
- Compose labels reference `/opt/riwaq/releases/b03a082d8ab3f87d247e2ee34fe718ebf8f31520/docker-compose.yml`, plus frontend warning/onboarding overrides under `.deploy-warning-20261105T193202Z` and `.deploy-teacher-onboarding-20261105T202026Z`.
- PostgreSQL, Redis, MinIO, frontend and backend containers reported healthy. `/health` returned `healthy`, database `up`, Redis `up`; this is not a full functional audit.

**Release consequence:** compare the running image/release sources, server working tree and local changes before building. A root `git pull`/build or copying this entire checkout could overwrite runtime-only features and newer fixes. The old [production upgrade brief](PRODUCTION_UPGRADE_AGENT.md) is a legacy migration recipe, not authority to run it on this release without reconciliation.

## Runtime vs source differences

| Concern | Running backend / host evidence | Local or server source | Consequence |
|---|---|---|---|
| ULTRA prices | Loaded `/app/apps/backend/dist/config/plans.js`: monthly 1499, yearly 14990 | Local and `/opt/riwaq` source: 1500/15000 | Quote live API/runtime; align all layers deliberately |
| Trial capabilities | `dist/utils/tenantEntitlements.js`: unexpired TRIAL → effective ULTRA; billing stays FREE | Helper absent from current local `src/utils`; base FREE config is 1 course/50 students | Do not infer trial capability from `tenant.plan` alone |
| Independent sales | Loaded runtime plans expose `allowModuleSales` | Local source uses module flag; server root source exposed `allowPerLessonSales` | Runtime/source mismatch; use correct release source |
| Admin host restriction | `/etc/nginx/sites-enabled/riwaq-admin`: `/admin` and assets served; ordinary paths redirect to `/admin`; `/admin/login` redirects there too | Frontend middleware reserves `admin` but alone does not implement exclusive admin-host routing | Preserve Nginx block in release work |
| Warning/onboarding UI | Frontend deployed via later overrides; actual onboarding sequence was recorded | Local onboarding files exist amid many uncommitted changes | Preserve overlays and compare files before replacing image |
| Paymob | Runtime `isPaymobGloballyEnabled = false` | Same local switch | Do not promise live online checkout |

Runtime trial evidence: registration creates FREE/TRIAL records; `getTenantEntitlements` independently checks subscription status and exact `trialEndsAt`. The running course and subscription controllers call this helper. This confirms the effective-limit mechanism, not a fresh test of every trial-gated endpoint.

Production pricing HTML was also inspected during this session and displayed ULTRA 1499. An earlier chat answer incorrectly treated server source price 1500 as live; the loaded runtime module supersedes that answer.

## Dedicated teaching/demo academy

- Host: `https://riwaq-guide.riwaq-academy.org`.
- Name: **أكاديمية رواق للشرح فقط**.
- Created with explicit owner authorization for explainer recording; independent synthetic teacher account/content, no real student data or collection method attached during setup.
- Free published course: **مهارات التعلّم — دورة تجريبية**.
- Course URL: `https://riwaq-guide.riwaq-academy.org/courses/edb5c52e-bd9d-4aa3-8cdf-5d99e758e753`.
- One module and one uploaded demo video lesson; upload, preview, publish and student-facing playback were exercised through actual UI.
- Initially seven-day trial, not an exempt or perpetual demo subscription. Re-check its current lifecycle before another recording.
- Credentials are held separately in a private local backup, outside the repository; obtain authorized access through the owner/private credential store. Never paste them into PRD, fixtures, videos or exported source bundles.
- Actual capture/edit artifacts: `exports/teacher-onboarding-live/`; previous illustrative animation: `exports/teacher-onboarding-video/`. Both videos were rejected for quality. These are historical working files, not approved assets.

## Operator access and external configuration

Read-only account inspection this session found one active, undeleted `SUPER_ADMIN`. The obsolete `abdelrahman@riwaq.com` account was absent; its old recovery note is not a current credential source. No account was deleted in response to that discussion. Personal administrator email/password/PIN are intentionally omitted here.

Nginx, TLS/DNS, runtime environment, object-storage policies and Compose override files are operational configuration outside this local source tree. Inspect the relevant current configuration when a change touches those layers; do not infer that changing `src/middleware.ts` alone changes all live host behavior.

## Safe continuation checklist

1. Read [PRD](PRD.md), root/nested agent instructions and the source files for the affected flow.
2. Identify intended release baseline and compare runtime image, release directory and working trees; account for overlays and uncommitted changes.
3. Verify relevant current settings using read-only inspection without printing secrets or unrelated customer records.
4. Prepare a scoped change, validate it in isolated environments and document migrations/config changes.
5. For an authorized deployment, verify a database + object-storage backup, run applicable preflight and migration checks, preserve release configuration, then verify health and the affected UI journey.
6. Update this snapshot with fresh evidence after a release. Do not present historical observations as current validation.

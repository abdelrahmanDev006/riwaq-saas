# Authorized production rollout

**Goal:** Deploy the repaired Riwaq candidate to riwaq-academy.org with verified source identity and protected customer data.

**Authorization:** User explicitly requested actual server deployment on2026-10-08. Existing server administration authorization persists. This is a bounded rollout of reviewed work, not a new product design. The previously parked editorial wording is within the authorized fixes and can now be corrected.

- [x] Replace three misleading marketing/renewal text passages; verify UI suite and production frontend build. Preserve all previously verified functional code.
- [x] Archive an exact clean committed release; upload to a private release directory. Preserve dirty server source/configuration and current application images for controlled recovery. Keep secrets out of logs and snapshots delivered to the client.
- [x] Validate actual environment, privileged account recovery, TLS, DB/Redis, and email provider configuration; no real emails sent without explicit recipient authorization.
- [x] Build both release images while old containers serve traffic, with correct production public URLs and exact source/build metadata. Do not recreate PostgreSQL, Redis or MinIO.
- [x] Take and verify a frozen database and object-storage backup using candidate backup script; pause/resume old backend only during the snapshot. Refuse cutover if backup fails.
- [x] Switch both application containers within one short controlled window; apply additive session-assurance migration before accepting new traffic. Preserve legacy schema on any deliberate rollback, and do not blindly reinstate password-only privileged sessions.
- [x] Verify health, image identity, migrations, public root/tenant/policy/login pages, cookies/CSRF and safe validation. No production test resets, payment decisions or suspension/customer changes. Any necessary synthetic write tests require explicit isolated tenant/account guard and cleanup.
- [x] Install operational source/runbooks safely, preserve original runtime configuration and cron backup continuity; record what is deployed and any unverified integrations or external setup.

**Recovery:** Capture old image IDs and tag privately. On candidate failure keep customer data and storage volumes intact; diagnose startup/migration first. A code rollback can reopen legacy privileged-session acceptance, so do not restore unsafe auth traffic without revoking privileged credentials/cutoff protection. Never drop additive migration or restore an older DB over new writes as an automatic rollback.

**Completion:** Fresh evidence of actual published source identity, healthy services and smoke results; honest limits. No promise that every future input or external integration is error-free. Offsite backup requires a destination; legal text requires owner particulars and approval.

Completed: source b3b4a92 actually deployed; postflight30/30, live17 checks, public13 checks. Final18-second cutover window. Old source preserved via private archive and Git stash; current server source clean. No rollback needed. One-time encrypted backup downloaded to owner computer; periodic offsite destination and policy owner particulars remain external setup.

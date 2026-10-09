# Final audit evidence ledger — 2026-10-09

Source release:67f0ce0; application source unchanged. Production checks were read-only.

Final runs:backend420/420, frontend137/137, HTTPS34/34, real MinIO23/23, SSR transport2/2, DR14/14 principal checks, operational8 groups exit0, live6/6.

Earlier failed setup attempts are retained separately: synthetic PIN mismatch, missing fresh database migrations, pg_dump14/PG15 mismatch, incorrect harness lesson URL. Corrected runs were performed without application changes.

Browser25 observations:22PASS,2FAIL,1NOT_TESTED. Actual short MP4 playback, fresh quiz submission, comment persistence, course/module/lesson creation, SEO retention, admin login/tenant suspension/reactivation/finance/reports, expired teacher freeze and enrolled student playback verified using synthetic accounts only.

Confirmed new findings:incorrect-PIN UI resets login challenge; development mock upload lacks CSRF; course creation labels lack programmatic association. Historical isolated high-load failure remains recorded separately.

Not proved:actual browser S3 upload, full billing/refund/assistant browser flows, physical mobile/Safari, actual email/Google/payment providers,2GB upload, long-video capacity and production100–400 users.

Private fixtures, credentials, cookies, raw local SQL logs and test storage are excluded from published evidence.

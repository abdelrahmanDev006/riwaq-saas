# Riwaq production runtime accounts

The production application uses a dedicated PostgreSQL login and a dedicated MinIO user. The original operator credentials remain available to the migration and backup jobs.

## Preparing a release

1. Verify the PostgreSQL dump and object-storage backup, the current application images, and the Compose rollback configuration.
2. Run `prisma migrate deploy` as the database provisioning user. Run `prepare-tenant-reader.sql` if the database was restored. Then run `scripts/provision-runtime-db.sql` with the application database password supplied as the psql variable `runtime_password` over standard input. Reapply the grants after future migrations.
3. Attach `scripts/runtime-storage-policy.json` to a dedicated MinIO user. Keep anonymous object access limited to the intended public prefixes. Quiz media is private and clients use the signed URL from the authorized quiz API.
4. Use the runtime Compose override with the existing server environment. Supply the runtime database URL, MinIO credentials and release details from a file readable only by the deployment operator. The backend checks existing databases in production. Schema changes are applied separately by the provisioning user.
5. Confirm API health, an academy storefront, the administrative portal and a paid enrollment with an isolated fixture. Verify tenant-scoped reads with the dedicated login. Keep the previous public storage policy and Compose override for rollback.

The scoped PostgreSQL read role applies tenant policies to selected reads. The dedicated application login still has data permissions for application-authorized writes and platform-wide reads. It cannot administer PostgreSQL roles or own application tables.

The health timer in `deploy/monitoring` checks Riwaq pages, API dependencies, certificate expiry and the scheduled backup. Its results are recorded in the system journal under `riwaq-health.service`. External exception tracking uses the existing `SENTRY_DSN` setting when a project is provisioned.

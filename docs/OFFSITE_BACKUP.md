# Encrypted offsite backup preparation

**Current state: unconfigured.** A destination has not been supplied. Local encrypted files and local DR tests do not provide offsite redundancy. No destination account or remote upload was created in this change.

The optional scripts require Bash, GnuPG, Python with `tarfile` data extraction filters (3.12+, or a maintained 3.10/3.11 with the security backport), PostgreSQL 15 client tools and, for remote transfer, `mc`. Use a separate S3-compatible storage account or host with independent failure exposure and credentials limited to the backup prefix. Agree retention, quota, region, access and recovery ownership before enabling uploads.

Create a recipient encryption key on the recovery operator's trusted machine. Export/import only its public key on the backup host; keep the private key and passphrase in a separately managed recovery location. Pin the full public-key fingerprint in `OFFSITE_GPG_RECIPIENT`. Do not place the private key in the application or backup host. The scripts use the GnuPG keyring selected by `GNUPGHOME`.

Required variables for upload:

| Variable | Value |
| --- | --- |
| `OFFSITE_DESTINATION` | destination bucket/prefix, e.g. `recovery/riwaq`; absent means UNCONFIGURED, exit 2 |
| `OFFSITE_ENDPOINT` | HTTPS S3-compatible endpoint |
| `OFFSITE_ACCESS_KEY`, `OFFSITE_SECRET_KEY` | separate destination credentials, protected environment file |
| `OFFSITE_GPG_RECIPIENT` | full encryption public-key fingerprint |
| `OFFSITE_OUTPUT_DIR` | optional local ciphertext directory; default `backups/encrypted` |
| `OFFSITE_LOCAL_ONLY=true` | explicit encryption rehearsal, zero upload; never represents redundancy |

Run `bash backup.sh` first. Its database dump and `storage_TIMESTAMP` must be a matching verified snapshot with a `.dump.complete` record containing `CONSISTENCY=frozen`; partial/unfrozen backups are refused. The completion record is written only after storage verification and successful backend resume. Then run:

```bash
bash scripts/offsite-backup.sh /opt/riwaq/backups/riwaq_YYYYMMDD_HHMMSS.dump
```

The workflow verifies the pg_dump archive, creates a SHA-256 inventory, encrypts both snapshot parts, uploads only ciphertext, downloads it again and compares bytes. The plaintext staging directory is private and removed on exit; ciphertext is retained locally. Local disk encryption is still required if deletion resistance matters. Remote retention/lifecycle and immutability are owner configuration; these scripts do not delete remote archives or set remote policy.

For a local rehearsal, set `OFFSITE_LOCAL_ONLY=true` and an isolated public/private test keyring, then run the same script. To rehearse recovery with the real recovery key on the recovery machine, download one encrypted archive with a separately configured `mc` alias and run:

```bash
bash scripts/offsite-verify.sh ./riwaq_TIMESTAMP.tar.gpg /tmp/riwaq-recovery-TIMESTAMP
```

This decrypts into a **new** directory, rejects unsafe archive members, verifies every hash and validates the PostgreSQL archive. It does not restore a database. Set up a disposable PostgreSQL database and disposable MinIO, set `MC_CONFIG_DIR` to an isolated directory, stop writers, and use `scripts/restore.sh` with the extracted matching database/storage paths. Verify known database rows and object contents, application health and login. Never point a rehearsal at production. Keep a dated drill report; test both the encryption key recovery and destination read access from an independent machine before claiming offsite recoverability.

#!/bin/bash
# Riwaq Backup Script (Docker-aware)
# ============================================================================
# Dumps PostgreSQL via the running `riwaq-postgres` container and mirrors the
# MinIO bucket to disk. Safe on the production host where the DB is not
# reachable directly from the host.
#
# Restore (custom-format dump) — or use the guided script:
#   bash scripts/restore.sh /opt/riwaq/backups/riwaq_<timestamp>.dump
#
# Manual equivalent:
#   docker cp riwaq_<timestamp>.dump riwaq-postgres:/tmp/restore.dump
#   docker exec riwaq-postgres pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
#     --clean --if-exists /tmp/restore.dump
#
# Usage:
#   bash backup.sh                           # manual backup
#   Daily cron (recommended, add to crontab):
#   0 3 * * * /opt/riwaq/backup.sh >> /var/log/riwaq-backup.log 2>&1
# ============================================================================
set -euo pipefail

BACKUP_DIR="/opt/riwaq/backups"
RETENTION_DAYS=30
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
# pg_dump --format=custom produces a pg_restore archive, not a gzip stream.
BACKUP_FILE="${BACKUP_DIR}/riwaq_${TIMESTAMP}.dump"
POSTGRES_USER_="${POSTGRES_USER:-riwaq_admin}"
POSTGRES_DB_="${POSTGRES_DB:-riwaq}"

mkdir -p "$BACKUP_DIR"

# Verify a custom-format archive. Hosts without PostgreSQL client tools (Docker-only
# servers) run pg_restore inside a throwaway postgres container instead.
verify_dump() {
  local file="$1"
  if command -v pg_restore >/dev/null 2>&1; then
    pg_restore --list "$file" >/dev/null 2>&1
  else
    docker run --rm -v "$(dirname "$file")":/b postgres:15-alpine \
      pg_restore --list "/b/$(basename "$file")" >/dev/null 2>&1
  fi
}

echo "[$(date)] Starting backup of Postgres (riwaq-postgres container)..."
if docker exec riwaq-postgres pg_dump -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
  --no-owner --no-acl --format=custom --compress=9 -f /tmp/riwaq_backup.dump; then
  docker cp riwaq-postgres:/tmp/riwaq_backup.dump "$BACKUP_FILE"
  docker exec riwaq-postgres rm -f /tmp/riwaq_backup.dump

  # Verify the archive is readable before declaring success.
  if ! verify_dump "$BACKUP_FILE"; then
    echo "[$(date)] ERROR: backup archive failed verification (pg_restore --list). Keeping the file for inspection." >&2
    exit 1
  fi

  chmod 600 "$BACKUP_FILE"
  echo "[$(date)] Backup created and verified: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
else
  echo "[$(date)] WARNING: pg_dump inside container failed. Trying host pg_dump path..."
  export PGPASSWORD="${POSTGRES_PASSWORD:-}"
  pg_dump -h 127.0.0.1 -p 5432 -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
    --no-owner --no-acl --format=custom --compress=9 -f "$BACKUP_FILE"
  verify_dump "$BACKUP_FILE"
  chmod 600 "$BACKUP_FILE"
  echo "[$(date)] Backup created and verified: $BACKUP_FILE"
fi

# ----------------------------------------------------------------------------
# Object storage (uploaded videos, receipts, attachments) backup.
# Requires `mc` (MinIO client) configured as alias `riwaq`.
# ----------------------------------------------------------------------------
S3_BUCKET=${S3_BUCKET:-riwaq-storage-bucket}
STORAGE_BACKUP_DIR="${BACKUP_DIR}/storage"

if command -v mc >/dev/null 2>&1 && mc alias list riwaq >/dev/null 2>&1; then
  mkdir -p "$STORAGE_BACKUP_DIR"
  echo "[$(date)] Mirroring bucket ${S3_BUCKET} to $STORAGE_BACKUP_DIR ..."
  if mc mirror --overwrite "riwaq/${S3_BUCKET}" "$STORAGE_BACKUP_DIR"; then
    echo "[$(date)] Storage mirror completed."
  else
    echo "[$(date)] WARNING: storage mirror failed. DB backup is still valid."
  fi
else
  echo "[$(date)] INFO: 'mc' client or 'riwaq' alias not found — skipping object storage backup."
fi

# Clean up backups older than RETENTION_DAYS
find "$BACKUP_DIR" -maxdepth 1 -name "riwaq_*.dump" -mtime +"$RETENTION_DAYS" -delete 2>/dev/null || true
# Legacy .sql.gz backups produced by older versions of this script.
find "$BACKUP_DIR" -maxdepth 1 -name "riwaq_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete 2>/dev/null || true

echo "[$(date)] Cleaned up backups older than $RETENTION_DAYS days."
echo "[$(date)] Remaining backups: $(find "$BACKUP_DIR" -maxdepth 1 -type f | wc -l)"
echo "Done."

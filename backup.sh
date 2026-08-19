#!/bin/bash
# Riwaq Backup Script (Docker-aware)
# ============================================================================
# Dumps PostgreSQL via the running `riwaq-postgres` container and mirrors the
# MinIO bucket to disk. Safe on the production host where the DB is not
# reachable directly from the host.
# Usage:
#   bash backup.sh                           # manual backup
#   Daily cron (recommended, add to crontab):
#   0 3 * * * /opt/riwaq/backup.sh >> /var/log/riwaq-backup.log 2>&1
# ============================================================================
set -e

BACKUP_DIR="/opt/riwaq/backups"
RETENTION_DAYS=30
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/riwaq_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] Starting backup of Postgres (riwaq-postgres container)..."
if docker exec riwaq-postgres pg_dump -U "${POSTGRES_USER:-riwaq_admin}" -d "${POSTGRES_DB:-riwaq}" \
  --no-owner --no-acl --format=custom --compress=9 -f /tmp/riwaq_backup.dump 2>/dev/null; then
  docker cp riwaq-postgres:/tmp/riwaq_backup.dump "$BACKUP_FILE"
  docker exec riwaq-postgres rm -f /tmp/riwaq_backup.dump
  echo "[$(date)] Backup created: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
else
  echo "[$(date)] WARNING: pg_dump inside container failed. Trying host pg_dump path..."
  export PGPASSWORD="${POSTGRES_PASSWORD:-}"
  pg_dump -h 127.0.0.1 -p 5432 -U "${POSTGRES_USER:-riwaq_admin}" -d "${POSTGRES_DB:-riwaq}" \
    --no-owner --no-acl --format=custom --compress=9 -f "$BACKUP_FILE" 2>&1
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
find "$BACKUP_DIR" -name "riwaq_*.sql.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true

echo "[$(date)] Cleaned up backups older than $RETENTION_DAYS days."
echo "[$(date)] Remaining backups: $(ls "$BACKUP_DIR" | wc -l)"
echo "Done."
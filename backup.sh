#!/bin/bash
# Riwaq PostgreSQL Backup Script
# ============================================================================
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

# Load database URL from .env if present, otherwise use default
if [ -f /opt/riwaq/.env ]; then
  source /opt/riwaq/.env
fi

DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-5432}
DB_NAME=${DB_NAME:-riwaq}

# Extract credentials from DATABASE_URL if available
if [ -n "$DATABASE_URL" ]; then
  # Parse postgres://user:pass@host:port/dbname
  DB_USER=$(echo "$DATABASE_URL" | sed -n 's|.*://\([^:]*\):.*|\1|p')
  DB_PASS=$(echo "$DATABASE_URL" | sed -n 's|.*://[^:]*:\([^@]*\)@.*|\1|p')
  DB_HOST=$(echo "$DATABASE_URL" | sed -n 's|.*@\([^:/]*\).*|\1|p')
  DB_PORT=$(echo "$DATABASE_URL" | sed -n 's|.*:\([0-9]*\)/.*|\1|p')
  DB_PORT=${DB_PORT:-5432}
  DB_NAME=$(echo "$DATABASE_URL" | sed -n 's|.*/\([^?]*\).*|\1|p')
fi

mkdir -p "$BACKUP_DIR"

export PGPASSWORD="$DB_PASS"

echo "[$(date)] Starting backup of $DB_NAME..."

pg_dump \
  -h "$DB_HOST" \
  -p "$DB_PORT" \
  -U "$DB_USER" \
  -d "$DB_NAME" \
  --no-owner \
  --no-acl \
  --format=custom \
  --compress=9 \
  -f "$BACKUP_FILE" \
  2>&1

unset PGPASSWORD

echo "[$(date)] Backup created: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"

# ----------------------------------------------------------------------------
# Object storage (uploaded videos, receipts, attachments) backup.
# Requires `mc` (MinIO client) configured as alias `riwaq` and S3_BUCKET set.
# The bucket is mirrored to /opt/riwaq/backups/storage/ (S3 also keeps a
# separate retention lifecycle you can enable on the bucket itself).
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
  echo "       Install MinIO client and run: mc alias set riwaq https://MINIO_HOST ACCESS SECRET"
fi

# Clean up backups older than RETENTION_DAYS
find "$BACKUP_DIR" -name "riwaq_*.sql.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true

echo "[$(date)] Cleaned up backups older than $RETENTION_DAYS days."
echo "[$(date)] Remaining backups: $(ls "$BACKUP_DIR" | wc -l)"
echo "Done."
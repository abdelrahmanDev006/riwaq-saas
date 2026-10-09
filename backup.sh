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

# Load deployment env (the script may run from cron, which has a bare
# environment). Values are only read, never printed.
APP_DIR="${APP_DIR:-/opt/riwaq}"
if [ -f "$APP_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1090
  . <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$APP_DIR/.env" | sed 's/\r$//')
  set +a
fi

. "$(dirname "${BASH_SOURCE[0]}")/scripts/compose-container.sh"

BACKUP_DIR="${BACKUP_DIR:-/opt/riwaq/backups}"
RETENTION_DAYS=30
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
# pg_dump --format=custom produces a pg_restore archive, not a gzip stream.
BACKUP_FILE="${BACKUP_DIR}/riwaq_${TIMESTAMP}.dump"
CONTAINER_DUMP="/tmp/riwaq_backup_${TIMESTAMP}_$$.dump"
POSTGRES_USER_="${POSTGRES_USER:-riwaq_admin}"
POSTGRES_DB_="${POSTGRES_DB:-riwaq}"

mkdir -p "$BACKUP_DIR"
# Prevent overlapping snapshots and conflicting /tmp container dump paths.
exec 9>"$BACKUP_DIR/.backup.lock"
if ! flock -n 9; then
  echo "ERROR: Another backup is running in $BACKUP_DIR; refusing concurrent snapshot." >&2
  exit 1
fi
umask 077
if [ -e "$BACKUP_FILE" ] || [ -e "$BACKUP_DIR/storage_$TIMESTAMP" ]; then
  echo "ERROR: Snapshot timestamp already exists; refusing to overwrite it." >&2
  exit 1
fi
STORAGE_LOG="$BACKUP_DIR/storage_${TIMESTAMP}.log"
: > "$STORAGE_LOG"

# ----------------------------------------------------------------------------
# Consistency Model & Write-Freeze Mechanism:
# Cross-system consistency between PostgreSQL and MinIO requires freezing active
# application writes during the snapshot window.
#
# When FREEZE_WRITES=true (default):
#   - If riwaq-backend is running in Docker: `docker pause riwaq-backend` is executed.
#     If pausing fails, the backup ABORTS immediately to prevent an inconsistent snapshot.
#   - If riwaq-backend is stopped in Docker: writes are already frozen.
#   - If riwaq-backend container is NOT present or Docker is unavailable:
#     Writes cannot be guaranteed frozen. In this state, cross-system consistency
#     CANNOT be guaranteed under concurrent writes.
#     To proceed acknowledging risk of write skew, the caller must explicitly set:
#       ALLOW_UNFROZEN_WRITES=true
#     Without this flag, the backup ABORTS immediately.
#
# When FREEZE_WRITES=false:
#   - Caller explicitly disables write freeze. ALLOW_UNFROZEN_WRITES=true is required.
#   - The script issues prominent warnings and does NOT describe the snapshot as safe.
# ----------------------------------------------------------------------------
SHOULD_UNPAUSE=false
BACKEND_CONTAINER_ID=""
WRITES_FROZEN=false
cleanup_freeze() {
  local status=$?
  trap - EXIT
  if [ "$SHOULD_UNPAUSE" = true ]; then
    echo "[$(date)] Resuming riwaq-backend container..."
    if ! docker unpause "$BACKEND_CONTAINER_ID"; then
      echo "ERROR: Failed to resume backend $BACKEND_CONTAINER_ID. Application may still be paused; run docker compose unpause riwaq-backend and verify health." >&2
      status=1
    fi
    SHOULD_UNPAUSE=false
  fi
  if [ "$status" -eq 0 ] && [ "${storage_backup_done:-false}" = true ]; then
    if ! printf 'CONSISTENCY=%s\n' "$([ "$WRITES_FROZEN" = true ] && echo frozen || echo unfrozen)" > "$BACKUP_FILE.complete"; then
      echo "ERROR: Failed to record completed snapshot." >&2
      status=1
    fi
  fi
  exit "$status"
}
trap cleanup_freeze EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

FREEZE_WRITES="${FREEZE_WRITES:-true}"
ALLOW_UNFROZEN_WRITES="${ALLOW_UNFROZEN_WRITES:-false}"

if [ "$FREEZE_WRITES" = "true" ]; then
  if command -v docker >/dev/null 2>&1; then
    BACKEND_CONTAINER_ID=$(compose_container riwaq-backend) || {
      lookup_status=$?
      [ "$lookup_status" -ne 2 ] || exit 1
      BACKEND_CONTAINER_ID=""
    }
  fi
  if [ -n "$BACKEND_CONTAINER_ID" ]; then
    echo "[$(date)] Pausing riwaq-backend container to freeze writes during backup..."
    if docker pause "$BACKEND_CONTAINER_ID"; then
      SHOULD_UNPAUSE=true
      WRITES_FROZEN=true
      echo "[$(date)] riwaq-backend paused. Application writes are frozen for point-in-time consistency."
    else
      echo "[$(date)] ERROR: 'docker pause' failed for riwaq-backend. Cannot freeze writes." >&2
      echo "[$(date)] ERROR: Aborting backup immediately to prevent inconsistent database and storage snapshot." >&2
      exit 1
    fi
  elif STOPPED_BACKEND_ID=$(compose_container riwaq-backend all); then
    WRITES_FROZEN=true
    echo "[$(date)] riwaq-backend container is stopped; no active application writes are occurring."
  else
    if [ "$ALLOW_UNFROZEN_WRITES" != "true" ]; then
      echo "[$(date)] ERROR: Cannot freeze writes because 'riwaq-backend' container is not running in Docker." >&2
      echo "[$(date)] ERROR: Dual-system point-in-time consistency between PostgreSQL and MinIO cannot be guaranteed under concurrent writes." >&2
      echo "[$(date)]        To run backup without write-freeze (at risk of write skew / missing storage references), set:" >&2
      echo "[$(date)]        ALLOW_UNFROZEN_WRITES=true bash backup.sh" >&2
      exit 1
    else
      echo "[$(date)] WARNING: Running backup with ALLOW_UNFROZEN_WRITES=true (write-freeze UNAVAILABLE)." >&2
      echo "[$(date)] WARNING: Point-in-time consistency between PostgreSQL and MinIO is NOT guaranteed under concurrent writes." >&2
      echo "[$(date)] WARNING: If writes occur during backup, storage references in the DB dump may not match MinIO." >&2
    fi
  fi
else
  if [ "$ALLOW_UNFROZEN_WRITES" != "true" ]; then
    echo "[$(date)] ERROR: FREEZE_WRITES=false was requested, but ALLOW_UNFROZEN_WRITES=true was not set." >&2
    echo "[$(date)] ERROR: Disabling write-freeze prevents point-in-time consistency between PostgreSQL and MinIO under concurrent writes." >&2
    echo "[$(date)]        To proceed acknowledging the risk of write skew, set:" >&2
    echo "[$(date)]        ALLOW_UNFROZEN_WRITES=true FREEZE_WRITES=false bash backup.sh" >&2
    exit 1
  else
    echo "[$(date)] WARNING: Running backup with FREEZE_WRITES=false and ALLOW_UNFROZEN_WRITES=true." >&2
    echo "[$(date)] WARNING: Point-in-time consistency between PostgreSQL and MinIO is NOT guaranteed." >&2
    echo "[$(date)] WARNING: Concurrent writes during backup may cause database rows to reference missing storage objects." >&2
  fi
fi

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

POSTGRES_CONTAINER_ID=$(compose_container postgres-db) || { status=$?; [ "$status" -ne 2 ] || exit 1; POSTGRES_CONTAINER_ID=""; }
echo "[$(date)] Starting backup of Postgres..."
if [ -n "$POSTGRES_CONTAINER_ID" ] && docker exec "$POSTGRES_CONTAINER_ID" pg_dump -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
  --no-owner --no-acl --format=custom --compress=9 -f "$CONTAINER_DUMP"; then
  docker cp "$POSTGRES_CONTAINER_ID":"$CONTAINER_DUMP" "$BACKUP_FILE"
  docker exec "$POSTGRES_CONTAINER_ID" rm -f "$CONTAINER_DUMP"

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
S3_BUCKET=${S3_BUCKET:-${AWS_S3_BUCKET:-riwaq-storage-bucket}}
STORAGE_BACKUP_DIR="${BACKUP_DIR}/storage_${TIMESTAMP}"
mkdir -p "$STORAGE_BACKUP_DIR"

echo "[$(date)] Mirroring bucket ${S3_BUCKET} to $STORAGE_BACKUP_DIR ..."
storage_backup_done=false

# Always refresh the alias from the deployment credentials. A stale local alias
# can make mc mirror report success while logging a signature error.
if command -v mc >/dev/null 2>&1 && [ -n "${MINIO_ROOT_PASSWORD:-}" ]; then
  MINIO_HOST="${MINIO_HOST:-127.0.0.1}"
  MINIO_PORT="${MINIO_PORT:-9000}"
  if mc alias set riwaq "http://${MINIO_HOST}:${MINIO_PORT}" "${MINIO_ROOT_USER:-riwaqminio}" "$MINIO_ROOT_PASSWORD" >>"$STORAGE_LOG" 2>&1 \
      && mc ls "riwaq/${S3_BUCKET}" >>"$STORAGE_LOG" 2>&1; then
    mirror_output=$(mc mirror --overwrite "riwaq/${S3_BUCKET}" "$STORAGE_BACKUP_DIR" 2>&1) || mirror_output="<ERROR> $mirror_output"
    printf '%s\n' "$mirror_output" | tee -a "$STORAGE_LOG"
    if [[ "$mirror_output" != *'<ERROR>'* ]]; then
      diff_output=$(mc diff "riwaq/${S3_BUCKET}" "$STORAGE_BACKUP_DIR" 2>&1) || diff_output="<ERROR> $diff_output"
      if [ -z "$diff_output" ]; then
        storage_backup_done=true
      elif [[ "$diff_output" == *'<ERROR>'* ]]; then
        echo "[$(date)] ERROR: MinIO verification command failed: $diff_output" | tee -a "$STORAGE_LOG" >&2
      else
        echo "[$(date)] ERROR: MinIO mirror verification failed: bucket changed during snapshot: $diff_output" | tee -a "$STORAGE_LOG" >&2
      fi
    fi
  fi
fi

# Fallback for Docker-only hosts: mirror through the official MinIO client
# container on the compose network, using credentials from .env.
if [ "$storage_backup_done" = false ] && command -v docker >/dev/null 2>&1 \
   && MINIO_CONTAINER_ID=$(compose_container minio); then
  if [ -z "${MINIO_ROOT_PASSWORD:-}" ]; then
    echo "[$(date)] WARNING: MINIO_ROOT_PASSWORD is not set — cannot mirror object storage."
  else
    MC_NETWORK=$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$MINIO_CONTAINER_ID" | awk '{print $1}')
    if docker run --rm --network "$MC_NETWORK" \
        -v "${STORAGE_BACKUP_DIR}:/backup" \
        -e MINIO_ROOT_USER="${MINIO_ROOT_USER:-riwaqminio}" \
        -e MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD}" \
        -e S3_BUCKET="${S3_BUCKET}" \
        --entrypoint /bin/sh minio/mc -c \
        'mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null && mc ls "local/$S3_BUCKET" >/dev/null && mc mirror --overwrite "local/$S3_BUCKET" /backup && diff_output=$(mc diff "local/$S3_BUCKET" /backup) && [ -z "$diff_output" ]' >>"$STORAGE_LOG" 2>&1; then
      storage_backup_done=true
    fi
  fi
fi

if [ "$storage_backup_done" = true ]; then
  # Symlink latest storage backup to /opt/riwaq/backups/storage for fast access
  ln -sfn "storage_${TIMESTAMP}" "${BACKUP_DIR}/storage" 2>/dev/null || true
  echo "[$(date)] Storage mirror completed: $STORAGE_BACKUP_DIR"
else
  echo "[$(date)] ERROR: object storage backup failed or changed during verification. MinIO files were not mirrored consistently. Diagnostic log: $STORAGE_LOG" >&2
  exit 1
fi

# Clean up backups older than RETENTION_DAYS
find "$BACKUP_DIR" -maxdepth 1 -name "riwaq_*.dump.complete" -mtime +"$RETENTION_DAYS" -delete 2>/dev/null || true
find "$BACKUP_DIR" -maxdepth 1 -name "riwaq_*.dump" -mtime +"$RETENTION_DAYS" -delete 2>/dev/null || true
find "$BACKUP_DIR" -maxdepth 1 -name "storage_*" -type d -mtime +"$RETENTION_DAYS" -exec rm -rf {} + 2>/dev/null || true
# Legacy .sql.gz backups produced by older versions of this script.
find "$BACKUP_DIR" -maxdepth 1 -name "riwaq_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete 2>/dev/null || true

echo "[$(date)] Cleaned up backups older than $RETENTION_DAYS days."
echo "[$(date)] Remaining backups: $(find "$BACKUP_DIR" -maxdepth 1 -type f | wc -l)"
echo "Done."

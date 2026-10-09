#!/bin/bash
# ============================================================================
# Riwaq — Database and Object Storage Restore Script (Docker-aware)
# ============================================================================
# Restores a custom-format dump produced by backup.sh into the running
# `riwaq-postgres` container, and restores MinIO storage files from backup.
#
# ⚠ DESTRUCTIVE: --clean --if-exists drops and recreates the objects contained
#   in the dump. Always stop the backend first and take a fresh backup:
#
#   docker compose stop riwaq-backend
#   bash backup.sh
#   bash scripts/restore.sh /opt/riwaq/backups/riwaq_YYYYMMDD_HHMMSS.dump [/opt/riwaq/backups/storage]
#   docker compose start riwaq-backend
#
# Usage:
#   bash scripts/restore.sh <path-to.dump> [path-to-storage-dir]
# ============================================================================
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/compose-container.sh"

STORAGE_ONLY="${STORAGE_ONLY:-false}"
if [ "${1:-}" = "--storage-only" ]; then
  STORAGE_ONLY=true
  shift
fi

DUMP_FILE="${1:-}"
STORAGE_DIR="${2:-}"
POSTGRES_USER_="${POSTGRES_USER:-riwaq_admin}"
POSTGRES_DB_="${POSTGRES_DB:-riwaq}"
BACKUP_DIR="${BACKUP_DIR:-/opt/riwaq/backups}"

# Canonical restore state file resolution (unified with preflight.sh)
resolve_restore_state_file() {
  if [ -n "${RESTORE_STATE_FILE:-}" ]; then
    echo "$RESTORE_STATE_FILE"
    return
  fi
  local base_dir="${BACKUP_DIR:-/opt/riwaq/backups}"
  if [ -d "$base_dir" ] && [ -w "$base_dir" ]; then
    echo "${base_dir}/.restore_state"
    return
  fi
  if mkdir -p "$base_dir" 2>/dev/null && [ -w "$base_dir" ]; then
    echo "${base_dir}/.restore_state"
    return
  fi
  local fallback_dir="/tmp/riwaq_state"
  mkdir -p "$fallback_dir" 2>/dev/null || fallback_dir="/tmp"
  echo "${fallback_dir}/.restore_state"
}
RESTORE_STATE_FILE="$(resolve_restore_state_file)"

# Resolve safety snapshot directory safely
resolve_safety_dir() {
  if [ -n "${SAFETY_DIR:-}" ]; then
    echo "$SAFETY_DIR"
    return
  fi
  local base_dir="${BACKUP_DIR:-/opt/riwaq/backups}"
  if [ -d "$base_dir" ] && [ -w "$base_dir" ]; then
    echo "${base_dir}/safety_snapshots"
    return
  fi
  if mkdir -p "$base_dir" 2>/dev/null && [ -w "$base_dir" ]; then
    echo "${base_dir}/safety_snapshots"
    return
  fi
  if [ -n "$DUMP_FILE" ]; then
    local dump_dir
    dump_dir="$(dirname "$DUMP_FILE")"
    if [ -d "$dump_dir" ] && [ -w "$dump_dir" ]; then
      echo "${dump_dir}/safety_snapshots"
      return
    fi
  fi
  local fallback_dir="/tmp/riwaq_safety_snapshots"
  mkdir -p "$fallback_dir" 2>/dev/null || fallback_dir="/tmp"
  echo "$fallback_dir"
}

# Check if a prior restore left storage in a dirty state
PRIOR_STATUS=""
STORAGE_WAS_DIRTY=false
PRIOR_DB_ROLLED_BACK=false
PRIOR_TARGET_DUMP=""
PRIOR_TARGET_STORAGE=""
PRIOR_SAFETY_DUMP=""
PRIOR_ROLLED_BACK_TO=""
if [ -f "$RESTORE_STATE_FILE" ]; then
  PRIOR_STATUS=$(grep -E '^STATUS=' "$RESTORE_STATE_FILE" 2>/dev/null | cut -d= -f2 || true)
  if [ "$PRIOR_STATUS" = "FAILED_PARTIAL_RESTORE" ] || grep -q 'STORAGE_DIRTY=true' "$RESTORE_STATE_FILE" 2>/dev/null; then
    STORAGE_WAS_DIRTY=true
  fi
  if grep -q 'DATABASE_ROLLED_BACK=true' "$RESTORE_STATE_FILE" 2>/dev/null; then
    PRIOR_DB_ROLLED_BACK=true
  fi
  PRIOR_TARGET_DUMP=$(grep -E '^TARGET_DUMP=' "$RESTORE_STATE_FILE" 2>/dev/null | cut -d= -f2- || true)
  PRIOR_TARGET_STORAGE=$(grep -E '^TARGET_STORAGE=' "$RESTORE_STATE_FILE" 2>/dev/null | cut -d= -f2- || true)
  PRIOR_SAFETY_DUMP=$(grep -E '^SAFETY_DUMP=' "$RESTORE_STATE_FILE" 2>/dev/null | cut -d= -f2- || true)
  PRIOR_ROLLED_BACK_TO=$(grep -E '^ROLLED_BACK_TO=' "$RESTORE_STATE_FILE" 2>/dev/null | cut -d= -f2- || true)
fi

if [ -z "$DUMP_FILE" ]; then
  echo "Usage: bash scripts/restore.sh [--storage-only] <path-to.dump> [path-to-storage-dir]" >&2
  exit 1
fi

if [ ! -f "$DUMP_FILE" ]; then
  echo "ERROR: dump file not found: $DUMP_FILE" >&2
  exit 1
fi

DUMP_BASE=$(basename "$DUMP_FILE")
DUMP_TIMESTAMP=""
if [[ "$DUMP_BASE" =~ ^riwaq_([0-9]{8}_[0-9]{6})\.dump$ ]]; then
  DUMP_TIMESTAMP="${BASH_REMATCH[1]}"
fi

if [ "${DATABASE_ONLY:-${SKIP_STORAGE:-false}}" = "true" ]; then
  STORAGE_DIR=""
elif [ -z "$STORAGE_DIR" ]; then
  if [ -n "$DUMP_TIMESTAMP" ]; then
    # When dump has a known timestamp, STRICTLY require the matching storage directory.
    # Do NOT fall back to latest symlink "storage" or any mismatched directory!
    if [ -d "$(dirname "$DUMP_FILE")/storage_${DUMP_TIMESTAMP}" ]; then
      STORAGE_DIR="$(dirname "$DUMP_FILE")/storage_${DUMP_TIMESTAMP}"
    elif [ -d "/opt/riwaq/backups/storage_${DUMP_TIMESTAMP}" ]; then
      STORAGE_DIR="/opt/riwaq/backups/storage_${DUMP_TIMESTAMP}"
    else
      echo "ERROR: Refusing to restore: Dump has timestamp '$DUMP_TIMESTAMP' but matching storage folder" >&2
      echo "       'storage_${DUMP_TIMESTAMP}' was not found in $(dirname "$DUMP_FILE") or /opt/riwaq/backups/." >&2
      echo "       Automatic fallback to the latest 'storage' symlink is strictly prohibited to prevent mixing snapshots with different timestamps." >&2
      echo "       To explicitly restore with a specific storage directory, pass it as second argument:" >&2
      echo "         bash scripts/restore.sh $DUMP_FILE <path-to-storage-dir>" >&2
      echo "       Or to restore database only without files, run:" >&2
      echo "         DATABASE_ONLY=true bash scripts/restore.sh $DUMP_FILE" >&2
      exit 1
    fi
  elif [ -d "$(dirname "$DUMP_FILE")/storage" ]; then
    STORAGE_DIR="$(dirname "$DUMP_FILE")/storage"
  elif [ -d "/opt/riwaq/backups/storage" ]; then
    STORAGE_DIR="/opt/riwaq/backups/storage"
  fi
fi

# ============================================================================
# Strict Validation for STORAGE_ONLY Recovery Mode:
# STORAGE_ONLY is permitted ONLY when:
# 1. .restore_state exists.
# 2. Database has NOT been rolled back (PRIOR_DB_ROLLED_BACK != true).
# 3. .restore_state proves DB restore completed and stage reached STORAGE_MIRROR.
# 4. Provided dump and storage directory match the recorded TARGET_DUMP and TARGET_STORAGE.
# ============================================================================
if [ "${STORAGE_ONLY:-false}" = "true" ]; then
  if [ ! -f "$RESTORE_STATE_FILE" ]; then
    echo "ERROR: STORAGE_ONLY is strictly prohibited without an active disaster recovery state marker!" >&2
    echo "       STORAGE_ONLY is a recovery mechanism permitted only to complete an interrupted storage mirror" >&2
    echo "       where database restore was already completed." >&2
    exit 1
  fi

  if [ "$PRIOR_DB_ROLLED_BACK" = "true" ]; then
    echo "ERROR: STORAGE_ONLY is rejected because the database was rolled back to a safety snapshot!" >&2
    echo "       MinIO storage cannot be restored independently when database is in a rolled-back state." >&2
    echo "       To resolve disaster recovery, restore a matching database and storage pair together:" >&2
    echo "         FORCE_RESTORE=true bash scripts/restore.sh <dump-file> <storage-dir>" >&2
    exit 1
  fi

  PRIOR_STAGE=$(grep -E '^(STAGE|FAILED_STAGE)=' "$RESTORE_STATE_FILE" 2>/dev/null | tail -1 | cut -d= -f2 || true)
  if [ "$PRIOR_STAGE" = "DATABASE_RESTORE" ] || [ "$PRIOR_STAGE" != "STORAGE_MIRROR" ]; then
    echo "ERROR: STORAGE_ONLY is rejected because database restore did not complete successfully!" >&2
    echo "       Recorded stage in .restore_state is '${PRIOR_STAGE:-UNKNOWN}'." >&2
    echo "       STORAGE_ONLY is permitted only when database restore has finished and operation reached storage mirroring." >&2
    echo "       Perform a full restore to restore both database and storage:" >&2
    echo "         FORCE_RESTORE=true bash scripts/restore.sh <dump-file> <storage-dir>" >&2
    exit 1
  fi

  # Verify that the provided dump and storage directory match the recorded target pair
  CANONICAL_DUMP="$(realpath "$DUMP_FILE" 2>/dev/null || readlink -f "$DUMP_FILE" 2>/dev/null || echo "$DUMP_FILE")"
  CANONICAL_TARGET_DUMP=""
  if [ -n "$PRIOR_TARGET_DUMP" ]; then
    CANONICAL_TARGET_DUMP="$(realpath "$PRIOR_TARGET_DUMP" 2>/dev/null || readlink -f "$PRIOR_TARGET_DUMP" 2>/dev/null || echo "$PRIOR_TARGET_DUMP")"
  fi

  if [ -n "$CANONICAL_TARGET_DUMP" ] && [ "$CANONICAL_DUMP" != "$CANONICAL_TARGET_DUMP" ]; then
    echo "ERROR: STORAGE_ONLY is rejected: Dump file does not match recorded target in .restore_state!" >&2
    echo "       Provided dump:  $DUMP_FILE ($CANONICAL_DUMP)" >&2
    echo "       Recorded dump:  $PRIOR_TARGET_DUMP ($CANONICAL_TARGET_DUMP)" >&2
    exit 1
  fi

  CANONICAL_STORAGE=""
  if [ -n "$STORAGE_DIR" ]; then
    CANONICAL_STORAGE="$(realpath "$STORAGE_DIR" 2>/dev/null || readlink -f "$STORAGE_DIR" 2>/dev/null || echo "$STORAGE_DIR")"
  fi
  CANONICAL_TARGET_STORAGE=""
  if [ -n "$PRIOR_TARGET_STORAGE" ]; then
    CANONICAL_TARGET_STORAGE="$(realpath "$PRIOR_TARGET_STORAGE" 2>/dev/null || readlink -f "$PRIOR_TARGET_STORAGE" 2>/dev/null || echo "$PRIOR_TARGET_STORAGE")"
  fi

  if [ -n "$CANONICAL_TARGET_STORAGE" ] && [ "$CANONICAL_STORAGE" != "$CANONICAL_TARGET_STORAGE" ]; then
    echo "ERROR: STORAGE_ONLY is rejected: Storage directory does not match recorded target in .restore_state!" >&2
    echo "       Provided storage: $STORAGE_DIR ($CANONICAL_STORAGE)" >&2
    echo "       Recorded storage: $PRIOR_TARGET_STORAGE ($CANONICAL_TARGET_STORAGE)" >&2
    exit 1
  fi
fi

# Prevent mixing mismatched snapshot timestamps if user provided an explicit storage folder
if [ -n "$DUMP_TIMESTAMP" ] && [ -n "$STORAGE_DIR" ]; then
  STORAGE_BASE=$(basename "$STORAGE_DIR")
  if [[ "$STORAGE_BASE" =~ ^storage_([0-9]{8}_[0-9]{6})$ ]]; then
    STORAGE_TS="${BASH_REMATCH[1]}"
    if [ "$STORAGE_TS" != "$DUMP_TIMESTAMP" ] && [ "${ALLOW_MISMATCHED_SNAPSHOTS:-false}" != "true" ]; then
      echo "ERROR: Snapshot timestamp mismatch detected!" >&2
      echo "       Database dump timestamp:  $DUMP_TIMESTAMP ($DUMP_BASE)" >&2
      echo "       Storage folder timestamp: $STORAGE_TS ($STORAGE_BASE)" >&2
      echo "       Restoring mismatched snapshots will corrupt point-in-time state." >&2
      echo "       Aborted. Set ALLOW_MISMATCHED_SNAPSHOTS=true to force." >&2
      exit 1
    fi
  fi
fi

# Ensure full restore fails if storage directory is missing, unless explicitly allowed
if [ "${DATABASE_ONLY:-${SKIP_STORAGE:-false}}" != "true" ] && [ "${ALLOW_MISSING_STORAGE:-false}" != "true" ]; then
  if [ -z "$STORAGE_DIR" ] || [ ! -d "$STORAGE_DIR" ]; then
    echo "ERROR: Storage backup directory not found for dump: $DUMP_FILE" >&2
    if [ -n "$DUMP_TIMESTAMP" ]; then
      echo "       Expected timestamped directory: $(dirname "$DUMP_FILE")/storage_${DUMP_TIMESTAMP}" >&2
    fi
    echo "       A full disaster recovery restore requires both database dump and storage files." >&2
    echo "       To explicitly perform a database-only restore without storage files, run:" >&2
    echo "         ALLOW_MISSING_STORAGE=true bash scripts/restore.sh $DUMP_FILE" >&2
    exit 1
  fi
fi

HAS_DOCKER=false
if command -v docker >/dev/null 2>&1; then
  HAS_DOCKER=true
fi

DOCKER_POSTGRES_RUNNING=false
POSTGRES_CONTAINER_ID=$(compose_container postgres-db) || { status=$?; [ "$status" -ne 2 ] || exit 1; POSTGRES_CONTAINER_ID=""; }
if [ -n "$POSTGRES_CONTAINER_ID" ]; then
  DOCKER_POSTGRES_RUNNING=true
fi

if [ "$DOCKER_POSTGRES_RUNNING" = false ] && ! command -v pg_restore >/dev/null 2>&1; then
  echo "ERROR: Neither riwaq-postgres container nor local pg_restore is available." >&2
  exit 1
fi

echo "=============================================="
echo " Riwaq Disaster Recovery / Restore"
echo " Database Dump:  $DUMP_FILE"
if [ "$DOCKER_POSTGRES_RUNNING" = true ]; then
  echo " Target DB:      $POSTGRES_DB_ in riwaq-postgres (Docker)"
else
  echo " Target DB:      $POSTGRES_DB_ on localhost:5432 (Host)"
fi
if [ -n "$STORAGE_DIR" ] && [ -d "$STORAGE_DIR" ]; then
  echo " Storage Backup: $STORAGE_DIR (will be restored to MinIO)"
else
  echo " Storage Backup: None (database only restore via ALLOW_MISSING_STORAGE=true)"
fi
echo "=============================================="

if [ "${FORCE_RESTORE:-false}" != "true" ]; then
  echo "⚠ This will OVERWRITE the '$POSTGRES_DB_' database"
  read -r -p "Type 'RESTORE' to continue: " CONFIRM
  if [ "$CONFIRM" != "RESTORE" ]; then
    echo "Aborted."
    exit 1
  fi
fi

echo "[1/4] Verifying the database dump archive..."
if command -v pg_restore >/dev/null 2>&1; then
  pg_restore --list "$DUMP_FILE" >/dev/null
elif [ "$HAS_DOCKER" = true ]; then
  docker run --rm -v "$(dirname "$DUMP_FILE")":/b postgres:15-alpine \
    pg_restore --list "/b/$(basename "$DUMP_FILE")" >/dev/null
else
  echo "ERROR: Cannot verify dump archive (no pg_restore or docker)." >&2
  exit 1
fi
echo "Database dump archive verified."

# Load storage environment configuration (preserving explicit caller environment)
CALLER_MINIO_PORT="${CALLER_MINIO_PORT:-${MINIO_PORT:-}}"
CALLER_MINIO_HOST="${CALLER_MINIO_HOST:-${MINIO_HOST:-}}"
CALLER_MINIO_USER="${CALLER_MINIO_USER:-${MINIO_ROOT_USER:-${AWS_ACCESS_KEY_ID:-}}}"
CALLER_MINIO_PASS="${CALLER_MINIO_PASS:-${MINIO_ROOT_PASSWORD:-${AWS_SECRET_ACCESS_KEY:-}}}"

APP_DIR="${APP_DIR:-/opt/riwaq}"
if [ -f "$APP_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1090
  . <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$APP_DIR/.env" | sed 's/\r$//')
  set +a
elif [ -f "./.env" ]; then
  set -a
  # shellcheck disable=SC1090
  . <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "./.env" | sed 's/\r$//')
  set +a
fi
S3_BUCKET_="${S3_BUCKET:-${AWS_S3_BUCKET:-riwaq-storage-bucket}}"
MINIO_USER_="${CALLER_MINIO_USER:-${MINIO_ROOT_USER:-${AWS_ACCESS_KEY_ID:-riwaqminio}}}"
MINIO_PASS_="${CALLER_MINIO_PASS:-${MINIO_ROOT_PASSWORD:-${AWS_SECRET_ACCESS_KEY:-}}}"
MINIO_HOST_="${CALLER_MINIO_HOST:-${MINIO_HOST:-127.0.0.1}}"
MINIO_PORT_="${CALLER_MINIO_PORT:-${MINIO_PORT:-9000}}"

# CRITICAL SECURITY STEP: Verify MinIO connectivity, credentials, and WRITE ability BEFORE touching the database!
if [ -n "$STORAGE_DIR" ] && [ -d "$STORAGE_DIR" ]; then
  echo "[2/4] Verifying MinIO connectivity and storage bucket write availability..."
  minio_ready=false

  # 1. Test via local mc client
  if command -v mc >/dev/null 2>&1; then
    if [ -n "$MINIO_PASS_" ]; then
      mc alias rm riwaq >/dev/null 2>&1 || true
      if mc alias set riwaq "http://${MINIO_HOST_}:${MINIO_PORT_}" "$MINIO_USER_" "$MINIO_PASS_" >/dev/null 2>&1; then
        if mc ls "riwaq/${S3_BUCKET_}" >/dev/null 2>&1; then
          CANARY_KEY=".riwaq_restore_canary_$$"
          TMP_CANARY=$(mktemp)
          echo "canary-write-test-$(date +%s)" > "$TMP_CANARY"
          if mc cp "$TMP_CANARY" "riwaq/${S3_BUCKET_}/${CANARY_KEY}" >/dev/null 2>&1; then
            mc rm "riwaq/${S3_BUCKET_}/${CANARY_KEY}" >/dev/null 2>&1 || true
            minio_ready=true
          else
            echo "ERROR: MinIO bucket 'riwaq/${S3_BUCKET_}' is reachable for read, but CANNOT be written to!" >&2
            echo "       Check S3 permissions (PutObject), storage quota, or read-only policies." >&2
            minio_ready=false
          fi
          rm -f "$TMP_CANARY"
        fi
      fi
    fi
  fi

  # 2. Test via Docker container
  if [ "$minio_ready" = false ] && [ "$HAS_DOCKER" = true ] \
     && MINIO_CONTAINER_ID=$(compose_container minio); then
    if [ -n "$MINIO_PASS_" ]; then
      MC_NETWORK=$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$MINIO_CONTAINER_ID" | awk '{print $1}')
      if docker run --rm --network "$MC_NETWORK" \
          -e MINIO_ROOT_USER="${MINIO_USER_}" \
          -e MINIO_ROOT_PASSWORD="${MINIO_PASS_}" \
          -e S3_BUCKET="${S3_BUCKET_}" \
          --entrypoint /bin/sh minio/mc -c \
          'mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null 2>&1 && mc ls "local/$S3_BUCKET" >/dev/null 2>&1 && echo "canary" | mc pipe "local/$S3_BUCKET/.canary_$$" >/dev/null 2>&1 && mc rm "local/$S3_BUCKET/.canary_$$" >/dev/null 2>&1'; then
        minio_ready=true
      fi
    fi
  fi

  if [ "$minio_ready" = false ]; then
    echo "ERROR: MinIO preflight check failed. Cannot connect to MinIO, bucket '${S3_BUCKET_}' is unreachable, or bucket is read-only." >&2
    echo "       Database restore aborted to prevent partial recovery." >&2
    exit 1
  fi
  echo "MinIO storage and bucket write capability verified successfully."
else
  echo "[2/4] Storage restore bypassed (DATABASE_ONLY=true)."
fi

# [3/4] Database restore — executed ONLY after MinIO preflight passes (or skipped if STORAGE_ONLY=true)
SAFETY_DUMP=""
if [ "${STORAGE_ONLY:-false}" = "true" ]; then
  echo "[3/4] Skipping database restore (STORAGE_ONLY=true requested)."
else
  echo "[3/4] Restoring database..."
  # Take a safety snapshot of the target database before overwriting
  SAFETY_DIR="$(resolve_safety_dir)"
  mkdir -p "$SAFETY_DIR"

  CANONICAL_INPUT_DUMP=""
  if [ -n "$DUMP_FILE" ] && [ -e "$DUMP_FILE" ]; then
    CANONICAL_INPUT_DUMP="$(realpath "$DUMP_FILE" 2>/dev/null || readlink -f "$DUMP_FILE" 2>/dev/null || echo "$DUMP_FILE")"
  fi

  # Generate guaranteed unique, exclusive safety snapshot path
  # Guaranteed to never overwrite input dump or collide, even if called multiple times in the same second
  RESTORE_TS=$(date +%Y%m%d_%H%M%S)
  SAFETY_DUMP=""
  for attempt in {1..20}; do
    candidate=$(mktemp "${SAFETY_DIR}/safety_pre_restore_${RESTORE_TS}_${$}_XXXXXXXX.dump" 2>/dev/null || true)
    if [ -n "$candidate" ] && [ -f "$candidate" ]; then
      CANONICAL_CANDIDATE="$(realpath "$candidate" 2>/dev/null || readlink -f "$candidate" 2>/dev/null || echo "$candidate")"
      if [ -n "$CANONICAL_INPUT_DUMP" ] && [ "$CANONICAL_CANDIDATE" = "$CANONICAL_INPUT_DUMP" ]; then
        rm -f "$candidate"
        continue
      fi
      SAFETY_DUMP="$candidate"
      break
    fi
    sleep 0.02
  done

  if [ -z "$SAFETY_DUMP" ]; then
    echo "ERROR: Failed to allocate exclusive safety snapshot file in $SAFETY_DIR!" >&2
    echo "       Database restore aborted to prevent unrecoverable data loss." >&2
    exit 1
  fi

  safety_dump_created=false
  if [ "$DOCKER_POSTGRES_RUNNING" = true ]; then
    if docker exec "$POSTGRES_CONTAINER_ID" pg_dump -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
      --no-owner --no-acl --format=custom --compress=9 -f /tmp/safety_pre_restore.dump 2>/dev/null; then
      if docker cp "$POSTGRES_CONTAINER_ID":/tmp/safety_pre_restore.dump "$SAFETY_DUMP" 2>/dev/null; then
        docker exec "$POSTGRES_CONTAINER_ID" rm -f /tmp/safety_pre_restore.dump 2>/dev/null || true
        safety_dump_created=true
      fi
    fi
  elif command -v pg_dump >/dev/null 2>&1; then
    export PGPASSWORD="${POSTGRES_PASSWORD:-}"
    if pg_dump -h "${POSTGRES_HOST:-127.0.0.1}" -p "${POSTGRES_PORT:-5432}" \
      -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
      --no-owner --no-acl --format=custom --compress=9 -f "$SAFETY_DUMP" 2>/dev/null; then
      safety_dump_created=true
    fi
  fi

  # CRITICAL: Verify safety snapshot archive integrity before allowing pg_restore
  safety_verified=false
  if [ "$safety_dump_created" = true ] && [ -f "$SAFETY_DUMP" ] && [ -s "$SAFETY_DUMP" ]; then
    if command -v pg_restore >/dev/null 2>&1; then
      if pg_restore --list "$SAFETY_DUMP" >/dev/null 2>&1; then
        safety_verified=true
      fi
    elif [ "$HAS_DOCKER" = true ]; then
      if docker run --rm -v "$(dirname "$SAFETY_DUMP")":/b postgres:15-alpine \
        pg_restore --list "/b/$(basename "$SAFETY_DUMP")" >/dev/null 2>&1; then
        safety_verified=true
      fi
    fi
  fi

  if [ "$safety_verified" = false ]; then
    rm -f "$SAFETY_DUMP" 2>/dev/null || true
    echo "ERROR: Failed to create or verify pre-restore safety snapshot of database '$POSTGRES_DB_'!" >&2
    echo "       A valid, verified safety snapshot is a MANDATORY prerequisite before pg_restore." >&2
    echo "       Database restore aborted immediately to prevent unrecoverable data loss." >&2
    exit 1
  fi
  echo "Safety snapshot of existing database verified and saved: $SAFETY_DUMP"

  cat > "$RESTORE_STATE_FILE" <<EOF
STATUS=IN_PROGRESS
TARGET_DUMP=$DUMP_FILE
TARGET_STORAGE=$STORAGE_DIR
SAFETY_DUMP=$SAFETY_DUMP
STAGE=DATABASE_RESTORE
STARTED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF

  echo "Restoring database (clean + if-exists)..."
  if [ "$DOCKER_POSTGRES_RUNNING" = true ]; then
    docker cp "$DUMP_FILE" "$POSTGRES_CONTAINER_ID":/tmp/riwaq_restore.dump
    docker exec "$POSTGRES_CONTAINER_ID" pg_restore \
      -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
      --clean --if-exists --no-owner --no-acl \
      /tmp/riwaq_restore.dump
    docker exec "$POSTGRES_CONTAINER_ID" rm -f /tmp/riwaq_restore.dump
  else
    export PGPASSWORD="${POSTGRES_PASSWORD:-}"
    pg_restore -h "${POSTGRES_HOST:-127.0.0.1}" -p "${POSTGRES_PORT:-5432}" \
      -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
      --clean --if-exists --no-owner --no-acl \
      "$DUMP_FILE"
  fi
  echo "Database restored successfully."
fi

# [4/4] MinIO Storage restore
if [ -n "$STORAGE_DIR" ] && [ -d "$STORAGE_DIR" ]; then
  echo "[4/4] Restoring MinIO object storage files from: $STORAGE_DIR ..."
  storage_restore_done=false

  if [ -f "$RESTORE_STATE_FILE" ]; then
    sed -i 's/STAGE=DATABASE_RESTORE/STAGE=STORAGE_MIRROR/' "$RESTORE_STATE_FILE" 2>/dev/null || true
  fi

  # Preferred: local mc client. We pass --overwrite --remove so that any newer files
  # uploaded after the backup snapshot was created are removed to guarantee exact point-in-time recovery.
  if command -v mc >/dev/null 2>&1 && mc alias list riwaq >/dev/null 2>&1; then
    if mc mirror --overwrite --remove "$STORAGE_DIR" "riwaq/${S3_BUCKET_}"; then
      storage_restore_done=true
      echo "MinIO storage files restored successfully via mc."
    fi
  fi

  if [ "$storage_restore_done" = false ] && [ "$HAS_DOCKER" = true ] \
     && MINIO_CONTAINER_ID=$(compose_container minio); then
    MC_NETWORK=$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$MINIO_CONTAINER_ID" | awk '{print $1}')
    if docker run --rm --network "$MC_NETWORK" \
        -v "${STORAGE_DIR}:/backup:ro" \
        -e MINIO_ROOT_USER="${MINIO_USER_}" \
        -e MINIO_ROOT_PASSWORD="${MINIO_PASS_}" \
        -e S3_BUCKET="${S3_BUCKET_}" \
        --entrypoint /bin/sh minio/mc -c \
        'mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null && mc mirror --overwrite --remove /backup "local/$S3_BUCKET"'; then
      storage_restore_done=true
      echo "MinIO storage files restored successfully via Docker minio/mc."
    fi
  fi

  if [ "$storage_restore_done" = false ]; then
    cat > "$RESTORE_STATE_FILE" <<EOF
STATUS=FAILED_PARTIAL_RESTORE
STORAGE_DIRTY=true
TARGET_DUMP=$DUMP_FILE
TARGET_STORAGE=$STORAGE_DIR
SAFETY_DUMP=$SAFETY_DUMP
FAILED_STAGE=STORAGE_MIRROR
FAILED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF

    echo "" >&2
    echo "========================================================================" >&2
    echo "❌ CRITICAL ERROR: DISASTER RECOVERY FAILED MID-WAY (PARTIAL RESTORE)!" >&2
    echo "========================================================================" >&2
    echo "The database was restored, but MinIO storage files failed to mirror." >&2
    echo "The environment is in an INCONSISTENT / DIRTY state." >&2
    echo "DO NOT start the backend application until this is resolved." >&2
    echo "State marker written to: $RESTORE_STATE_FILE" >&2
    echo "" >&2
    echo "RECOVERY MECHANISM:" >&2
    if [ -n "$SAFETY_DUMP" ] && [ -f "$SAFETY_DUMP" ]; then
      echo "Option 1 (Rollback database to pre-restore safety snapshot):" >&2
      echo "  FORCE_RESTORE=true DATABASE_ONLY=true bash scripts/restore.sh \"$SAFETY_DUMP\"" >&2
      echo "" >&2
    fi
    echo "Option 2 (Resume / retry storage mirror only, without re-restoring DB):" >&2
    echo "  STORAGE_ONLY=true FORCE_RESTORE=true bash scripts/restore.sh \"$DUMP_FILE\" \"$STORAGE_DIR\"" >&2
    echo "========================================================================" >&2
    exit 1
  fi
else
  echo "[4/4] Storage restore skipped (DATABASE_ONLY=true)."
fi

if [ "${DATABASE_ONLY:-${SKIP_STORAGE:-false}}" = "true" ] && [ "$STORAGE_WAS_DIRTY" = true ]; then
  cat > "$RESTORE_STATE_FILE" <<EOF
STATUS=FAILED_PARTIAL_RESTORE
STORAGE_DIRTY=true
DATABASE_ROLLED_BACK=true
LAST_ACTION=DATABASE_ONLY_ROLLBACK
TARGET_DUMP=${PRIOR_TARGET_DUMP:-}
TARGET_STORAGE=${PRIOR_TARGET_STORAGE:-}
SAFETY_DUMP=${PRIOR_SAFETY_DUMP:-}
ROLLED_BACK_TO=$DUMP_FILE
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
UPDATED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF

  echo "" >&2
  echo "========================================================================" >&2
  echo "⚠ WARNING: DATABASE ROLLED BACK, BUT MINIO STORAGE REMAINS DIRTY!" >&2
  echo "========================================================================" >&2
  echo "The database was rolled back successfully via DATABASE_ONLY." >&2
  echo "HOWEVER, MinIO storage was previously modified during a failed transfer." >&2
  echo "The restore state marker '$RESTORE_STATE_FILE' has NOT been cleared." >&2
  echo "Preflight checks will continue to fail until MinIO storage is reconciled." >&2
  echo "" >&2
  echo "To reconcile and complete disaster recovery, restore a matching database and storage pair:" >&2
  echo "  FORCE_RESTORE=true bash scripts/restore.sh <dump-file> <storage-dir>" >&2
  echo "========================================================================" >&2
elif [ "${STORAGE_ONLY:-false}" = "true" ] && [ "$PRIOR_DB_ROLLED_BACK" = "true" ]; then
  cat > "$RESTORE_STATE_FILE" <<EOF
STATUS=FAILED_PARTIAL_RESTORE
STORAGE_DIRTY=true
DATABASE_ROLLED_BACK=true
LAST_ACTION=STORAGE_ONLY_ON_ROLLED_BACK_DB
TARGET_DUMP=${PRIOR_TARGET_DUMP:-}
TARGET_STORAGE=${PRIOR_TARGET_STORAGE:-}
SAFETY_DUMP=${PRIOR_SAFETY_DUMP:-}
ROLLED_BACK_TO=${PRIOR_ROLLED_BACK_TO:-}
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
UPDATED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF

  echo "" >&2
  echo "========================================================================" >&2
  echo "⚠ WARNING: .restore_state WAS NOT CLEARED!" >&2
  echo "========================================================================" >&2
  echo "The database was previously rolled back and does NOT match '$STORAGE_DIR'." >&2
  echo "Applying STORAGE_ONLY from the old target storage leaves the system in an inconsistent state." >&2
  echo "To resolve disaster recovery state and clear this marker, restore a matching" >&2
  echo "pair of database and storage together:" >&2
  echo "  FORCE_RESTORE=true bash scripts/restore.sh <dump-file> <storage-dir>" >&2
  echo "========================================================================" >&2
else
  # Clean up restore state file on complete success (full DB+Storage restore of matching pair,
  # or STORAGE_ONLY recovery where DB was not rolled back,
  # or clean DATABASE_ONLY without prior dirty storage)
  rm -f "$RESTORE_STATE_FILE"
fi

if [ -f "$RESTORE_STATE_FILE" ]; then
  echo "" >&2
  echo "⚠ NOTICE: Disaster recovery state marker remains active: $RESTORE_STATE_FILE" >&2
  echo "  Full recovery required before application deployment." >&2
else
  echo "=============================================="
  echo " Restore completed successfully."
  if [ "$DOCKER_POSTGRES_RUNNING" = true ]; then
    echo " Start the backend and verify:"
    echo "   docker compose start riwaq-backend"
    echo "   curl -sk https://api.\$ROOT_DOMAIN/health"
  else
    echo " Start the backend and verify:"
    echo "   npm run dev:backend"
    echo "   curl -sk http://localhost:4000/health"
  fi
  echo "=============================================="
fi

#!/bin/bash
# ============================================================================
# Riwaq — Database Restore Script (Docker-aware)
# ============================================================================
# Restores a custom-format dump produced by backup.sh into the running
# `riwaq-postgres` container.
#
# ⚠ DESTRUCTIVE: --clean --if-exists drops and recreates the objects contained
#   in the dump. Always stop the backend first and take a fresh backup:
#
#   docker compose stop riwaq-backend
#   bash backup.sh
#   bash scripts/restore.sh /opt/riwaq/backups/riwaq_YYYYMMDD_HHMMSS.dump
#   docker compose start riwaq-backend
#
# Usage:
#   bash scripts/restore.sh <path-to.dump>
# ============================================================================
set -euo pipefail

DUMP_FILE="${1:-}"
POSTGRES_USER_="${POSTGRES_USER:-riwaq_admin}"
POSTGRES_DB_="${POSTGRES_DB:-riwaq}"

if [ -z "$DUMP_FILE" ]; then
  echo "Usage: bash scripts/restore.sh <path-to.dump>" >&2
  exit 1
fi

if [ ! -f "$DUMP_FILE" ]; then
  echo "ERROR: dump file not found: $DUMP_FILE" >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: docker is required." >&2
  exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q '^riwaq-postgres$'; then
  echo "ERROR: riwaq-postgres container is not running." >&2
  exit 1
fi

echo "This will OVERWRITE the '$POSTGRES_DB_' database in riwaq-postgres"
echo "with the contents of: $DUMP_FILE"
read -r -p "Type 'RESTORE' to continue: " CONFIRM
if [ "$CONFIRM" != "RESTORE" ]; then
  echo "Aborted."
  exit 1
fi

echo "[1/3] Verifying the dump archive..."
# Works on Docker-only hosts too (no PostgreSQL client tools installed).
if command -v pg_restore >/dev/null 2>&1; then
  pg_restore --list "$DUMP_FILE" >/dev/null
else
  docker run --rm -v "$(dirname "$DUMP_FILE")":/b postgres:15-alpine \
    pg_restore --list "/b/$(basename "$DUMP_FILE")" >/dev/null
fi

echo "[2/3] Copying dump into the container..."
docker cp "$DUMP_FILE" riwaq-postgres:/tmp/riwaq_restore.dump

echo "[3/3] Restoring (clean + if-exists)..."
docker exec riwaq-postgres pg_restore \
  -U "$POSTGRES_USER_" -d "$POSTGRES_DB_" \
  --clean --if-exists --no-owner --no-acl \
  /tmp/riwaq_restore.dump

docker exec riwaq-postgres rm -f /tmp/riwaq_restore.dump

echo "Restore completed. Start the backend and verify:"
echo "  docker compose start riwaq-backend"
echo "  curl -sk https://api.\$ROOT_DOMAIN/health"

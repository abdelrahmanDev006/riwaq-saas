#!/bin/bash
# ============================================================================
# Riwaq — Legacy Database Baseline Helper
# ============================================================================
# A database created with `prisma db push` (as earlier Docker entrypoints did)
# has the schema but no migration history. Running `migrate deploy` against it
# fails with "already exists" on the first CREATE TYPE/TABLE.
#
# This script makes `migrate deploy` take over safely:
#   1. runs migrate deploy
#   2. when a migration fails because its objects already exist (or the object
#      it drops is already gone), marks it as applied — it only writes to
#      _prisma_migrations, never touches your data
#   3. repeats until all migrations are applied
#
# Migrations whose schema changes are NOT present yet are applied normally.
#
# Runners (auto-detected):
#   - local npx/prisma when node_modules is present
#   - `docker compose run` against the riwaq-backend service otherwise
#     (build the image first: `docker compose build riwaq-backend`)
#
# Usage:
#   bash scripts/baseline-legacy-db.sh        # interactive
#   bash scripts/baseline-legacy-db.sh -y     # non-interactive
# ============================================================================
set -uo pipefail

DB_DIR="${DB_DIR:-packages/database}"
SCHEMA_PATH="packages/database/prisma/schema.prisma"
MAX_ITERATIONS=40
ASSUME_YES="${1:-}"

if [ ! -d "$DB_DIR/prisma/migrations" ]; then
  echo "ERROR: run this script from the repository root ($DB_DIR not found)." >&2
  exit 1
fi

RUNNER=""
if [ -x "node_modules/.bin/prisma" ] && command -v npx >/dev/null 2>&1; then
  RUNNER="local"
elif command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  RUNNER="docker"
  BACKEND_IMAGE=$(docker compose config --images 2>/dev/null | grep -E "riwaq-backend$" | head -1)
  if [ -z "$BACKEND_IMAGE" ] || ! docker image inspect "$BACKEND_IMAGE" >/dev/null 2>&1; then
    echo "Backend image not found — building it first (docker compose build riwaq-backend)..."
    docker compose build riwaq-backend || { echo "ERROR: image build failed." >&2; exit 1; }
  fi
else
  echo "ERROR: neither local node_modules/prisma nor docker compose is available." >&2
  exit 1
fi

echo "Baselining database (runner: $RUNNER) ..."

run_deploy() {
  if [ "$RUNNER" = "local" ]; then
    (cd "$DB_DIR" && npx prisma migrate deploy 2>&1)
  else
    docker compose run --rm --no-deps -w /app --entrypoint npx riwaq-backend \
      prisma migrate deploy --schema "$SCHEMA_PATH" 2>&1
  fi
}

run_resolve() {
  local name="$1"
  if [ "$RUNNER" = "local" ]; then
    (cd "$DB_DIR" && npx prisma migrate resolve --applied "$name" 2>&1)
  else
    docker compose run --rm --no-deps -w /app --entrypoint npx riwaq-backend \
      prisma migrate resolve --applied "$name" --schema "$SCHEMA_PATH" 2>&1
  fi
}

for _ in $(seq 1 "$MAX_ITERATIONS"); do
  OUTPUT=$(run_deploy)
  STATUS=$?

  if [ "$STATUS" -eq 0 ]; then
    echo "All migrations are applied — database is up to date."
    exit 0
  fi

  MIGRATION=$(echo "$OUTPUT" | sed -n 's/^Migration name: //p' | head -1 | tr -d '\r')

  if [ -z "$MIGRATION" ]; then
    echo "$OUTPUT" | tail -25
    echo "ERROR: migrate deploy failed for a reason unrelated to an existing schema object. Aborting." >&2
    exit 1
  fi

  if ! echo "$OUTPUT" | grep -qiE "already exists|42P07|42710|42701|42P16|42704|P3009"; then
    echo "$OUTPUT" | tail -25
    echo "ERROR: migration $MIGRATION failed for a non-baseline reason. Aborting." >&2
    exit 1
  fi

  if [ "$ASSUME_YES" != "-y" ]; then
    read -r -p "Mark '$MIGRATION' as already applied? [y/N] " ANSWER
    if [ "$ANSWER" != "y" ]; then
      echo "Aborted." >&2
      exit 1
    fi
  fi

  echo "-> Baselining $MIGRATION (schema objects already exist)"
  if ! run_resolve "$MIGRATION" >/dev/null; then
    echo "ERROR: could not resolve $MIGRATION." >&2
    exit 1
  fi
done

echo "ERROR: exceeded $MAX_ITERATIONS iterations without reaching a clean state." >&2
exit 1

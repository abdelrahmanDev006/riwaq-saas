#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
TEST_DIR=$(mktemp -d)
trap 'rm -rf "$TEST_DIR"' EXIT
mkdir -p "$TEST_DIR/repo/apps/backend" "$TEST_DIR/bin"
cd "$TEST_DIR/repo"
git init -q
git config user.email fixture@example.test
git config user.name Fixture
printf '.env\nbackups/\n.superpowers/\n' > .gitignore
printf 'committed source\n' > apps/backend/server.ts
cp "$ROOT/deploy.sh" ./deploy.sh
mkdir scripts
if [ -f "$ROOT/scripts/release-source.sh" ]; then cp "$ROOT/scripts/release-source.sh" scripts/; fi
git add .
git commit -qm baseline
COMMIT=$(git rev-parse HEAD)
# The entry point must guard before any privileged installer or Docker action.
printf '\nmodified source\n' >> apps/backend/server.ts
APP_DIR="$PWD" SERVER_IP=127.0.0.1 bash deploy.sh > "$TEST_DIR/dirty.log" 2>&1 && { echo 'FAIL: dirty deployment accepted'; exit 1; }
grep -q 'Uncommitted release inputs' "$TEST_DIR/dirty.log" || { echo 'FAIL: deploy did not reject dirty source before setup'; exit 1; }
echo 'PASS: deployment guards dirty source before setup'
git restore apps/backend/server.ts
printf 'local addition\n' > apps/backend/untracked.ts
if bash scripts/release-source.sh "$TEST_DIR/untracked" > "$TEST_DIR/untracked.log" 2>&1; then echo 'FAIL: untracked source accepted'; exit 1; fi
grep -q 'Uncommitted release inputs' "$TEST_DIR/untracked.log"
echo 'PASS: untracked source refused'
rm apps/backend/untracked.ts
printf 'staged edit\n' >> apps/backend/server.ts
git add apps/backend/server.ts
if bash scripts/release-source.sh "$TEST_DIR/staged" > "$TEST_DIR/staged.log" 2>&1; then echo 'FAIL: staged source accepted'; exit 1; fi
grep -q 'Uncommitted release inputs' "$TEST_DIR/staged.log"
echo 'PASS: staged source refused'
git restore --staged apps/backend/server.ts
git restore apps/backend/server.ts
mkdir backups .superpowers
printf 'local secret\n' > .env
printf 'local backup\n' > backups/local.dump
printf 'local diagnostic\n' > .superpowers/log.txt
actual=$(bash scripts/release-source.sh "$TEST_DIR/snapshot")
[ "$actual" = "$COMMIT" ]
[ "$(cat "$TEST_DIR/snapshot/apps/backend/server.ts")" = 'committed source' ]
[ ! -e "$TEST_DIR/snapshot/.env" ] && [ ! -e "$TEST_DIR/snapshot/backups" ] && [ ! -e "$TEST_DIR/snapshot/.superpowers" ]
printf 'edit after snapshot\n' > apps/backend/server.ts
[ "$(cat "$TEST_DIR/snapshot/apps/backend/server.ts")" = 'committed source' ]
echo 'PASS: committed snapshot excludes ignored secrets/diagnostics and survives checkout changes'

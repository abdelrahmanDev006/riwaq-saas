#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
TEST_DIR=$(mktemp -d)
trap 'if [ "${KEEP_TEST_DIAGNOSTICS:-false}" = true ]; then echo "Diagnostics: $TEST_DIR"; else rm -rf "$TEST_DIR"; fi' EXIT
mkdir -p "$TEST_DIR/bin" "$TEST_DIR/app/scripts" "$TEST_DIR/app/packages/database" "$TEST_DIR/app/node_modules/prisma" "$TEST_DIR/backups"
cp "$ROOT/scripts/preflight.sh" "$TEST_DIR/app/scripts/"
touch "$TEST_DIR/app/docker-compose.yml"
for helper in compose-container.sh prisma-status.cjs; do
  [ ! -f "$ROOT/scripts/$helper" ] || cp "$ROOT/scripts/$helper" "$TEST_DIR/app/scripts/"
done
printf '{"packages":{"node_modules/prisma":{"version":"6.19.3"}}}' > "$TEST_DIR/app/package-lock.json"
printf '{"version":"6.19.3","bin":{"prisma":"cli.js"}}' > "$TEST_DIR/app/node_modules/prisma/package.json"
cat > "$TEST_DIR/app/node_modules/prisma/cli.js" <<'MOCK'
if(process.env.CASE === 'pending') { console.error('Migration 20261008_pending has not yet been applied'); process.exit(1); }
if(process.env.CASE === 'diagnostic') { console.error('Original engine diagnostic FIRST'); for(let i=0;i<9;i++) console.error('details '+i); process.exit(42); }
console.log('HOST CLI MUST NOT RUN'); process.exit(55);
MOCK
cat > "$TEST_DIR/bin/docker" <<'MOCK'
#!/usr/bin/env bash
case "$1" in
  compose)
    case "$*" in
      *'ps --all -q riwaq-backend'*|*'ps --status running -q riwaq-backend'*)
        case "$CASE" in container|resume|mirror|diff) echo scoped-backend;; ambiguous) printf 'a\nb\n';; esac;;
      *'ps --status running -q postgres-db'*) case "$CASE" in container|resume|mirror|diff) echo scoped-postgres;; esac;;
      *'ps --status running -q minio'*) :;;
    esac;;
  exec)
    if [[ "$*" == *prisma-status* ]]; then echo 'Database schema is up to date!'; exit 0; fi
    if [[ "$*" == *pg_dump* ]]; then exit 0; fi
    if [[ "$*" == *pg_isready* ]]; then exit 0; fi;;
  cp) printf 'dump' > "$3";;
  pause) :;;
  unpause) echo 'daemon resume diagnostic' >&2; exit 7;;
  ps) [ "$CASE" != resume ] && [ "$CASE" != mirror ] || echo scoped-backend;;
esac
exit 0
MOCK
cat > "$TEST_DIR/bin/psql" <<'MOCK'
#!/usr/bin/env bash
exit 0
MOCK
cat > "$TEST_DIR/bin/redis-cli" <<'MOCK'
#!/usr/bin/env bash
echo PONG
MOCK
cat > "$TEST_DIR/bin/npx" <<'MOCK'
#!/usr/bin/env bash
echo 'FORBIDDEN NPX INVOKED'; exit 91
MOCK
cat > "$TEST_DIR/bin/pg_restore" <<'MOCK'
#!/usr/bin/env bash
exit 0
MOCK
cat > "$TEST_DIR/bin/mc" <<'MOCK'
#!/usr/bin/env bash
case "$1" in
  mirror) [ "$CASE" != mirror ] || { echo 'connection dropped during mirror' >&2; exit 8; };;
  diff) [ "$CASE" != diff ] || echo 'file changed during snapshot';;
esac
MOCK
chmod +x "$TEST_DIR/bin/"*
export PATH="$TEST_DIR/bin:$PATH" CASE NODE_ENV=production DATABASE_URL=postgresql://mock JWT_SECRET=01234567890123456789012345678901 REDIS_URL=redis://mock ROOT_DOMAIN=localhost COOKIE_SECURE=true ADMIN_SECURITY_PIN=123456 CORS_ORIGIN=https://localhost PREFLIGHT_ALLOW_NO_EMAIL=true SKIP_DOCKER_CHECK=true BACKUP_DIR="$TEST_DIR/backups"
failed=0
run_preflight() {
  set +e
  (cd "$TEST_DIR/app"; bash scripts/preflight.sh) > "$TEST_DIR/$CASE.log" 2>&1
  result=$?
  set -e
}
check() {
  local title="$1"; shift
  if "$@"; then echo "PASS: $title"; else echo "FAIL: $title"; failed=$((failed+1)); fi
}
CASE=container; run_preflight
check 'healthy scoped container ignores incompatible host CLI' test "$result" -eq 0
check 'never invoke npx' bash -c '! grep -q "FORBIDDEN NPX" "$1"' _ "$TEST_DIR/container.log"
CASE=pending; run_preflight
check 'pending migrations fail with named diagnostic' grep -q '20261008_pending' "$TEST_DIR/pending.log"
check 'pending migrations nonzero' test "$result" -ne 0
CASE=diagnostic; run_preflight
check 'original diagnostic retained in full' grep -q 'Original engine diagnostic FIRST' "$TEST_DIR/diagnostic.log"
CASE=missing; rm "$TEST_DIR/app/node_modules/prisma/package.json"; run_preflight
check 'missing exact local Prisma blocks deployment' test "$result" -ne 0
check 'missing exact Prisma has actionable diagnostic' grep -q 'Exact release Prisma' "$TEST_DIR/missing.log"
CASE=ambiguous; run_preflight
check 'multiple backend containers refused' grep -q 'multiple containers' "$TEST_DIR/ambiguous.log"
for CASE in resume mirror diff; do
  set +e
  APP_DIR="$TEST_DIR/app" BACKUP_DIR="$TEST_DIR/backup-$CASE" MINIO_ROOT_PASSWORD=mock bash "$ROOT/backup.sh" > "$TEST_DIR/$CASE.log" 2>&1
  result=$?
  set -e
  check "$CASE failure returns nonzero" test "$result" -ne 0
  if [ "$CASE" = resume ]; then
    check 'resume failure visible' grep -q 'ERROR: Failed to resume' "$TEST_DIR/$CASE.log"
  elif [ "$CASE" = mirror ]; then
    check 'failed storage mirror retains diagnostic file' bash -c 'logs=$(find "$1" -name "*.log" -type f); [ -n "$logs" ] && grep -q "connection dropped during mirror" $logs' _ "$TEST_DIR/backup-$CASE"
  else
    check 'changing storage produces explicit consistency refusal' grep -q 'MinIO mirror verification failed: bucket changed during snapshot' "$TEST_DIR/diff.log"
    check 'failed snapshots lack completion record' bash -c '! find "$1" -name "*.complete" | read -r _' _ "$TEST_DIR/backup-diff"
  fi
done
# Holding the lock must refuse another process before any snapshot operations.
mkdir "$TEST_DIR/locked"
exec 8>"$TEST_DIR/locked/.backup.lock"
flock -n 8
set +e
APP_DIR="$TEST_DIR/app" BACKUP_DIR="$TEST_DIR/locked" bash "$ROOT/backup.sh" > "$TEST_DIR/locked.log" 2>&1
result=$?
set -e
check 'concurrent backup refuses locked snapshot directory' test "$result" -ne 0
check 'concurrent backup has actionable diagnostic' grep -q 'Another backup is running' "$TEST_DIR/locked.log"
[ "$failed" -eq 0 ]

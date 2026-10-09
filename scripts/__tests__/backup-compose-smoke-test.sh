#!/usr/bin/env bash
set -euo pipefail

test_dir=$(mktemp -d)
trap 'rm -rf "$test_dir"' EXIT
mkdir -p "$test_dir/bin" "$test_dir/app" "$test_dir/backups"

cat > "$test_dir/bin/docker" <<'EOF'
#!/usr/bin/env bash
case "$1" in
  compose)
    echo compose-backend-id
    ;;
  pause)
    echo "$2" > "$PAUSE_MARKER"
    exit 17
    ;;
esac
EOF
chmod +x "$test_dir/bin/docker"

set +e
APP_DIR="$test_dir/app" BACKUP_DIR="$test_dir/backups" PAUSE_MARKER="$test_dir/paused" \
  PATH="$test_dir/bin:$PATH" bash backup.sh >"$test_dir/output" 2>&1
status=$?
set -e

[ "$status" -ne 0 ]
[ -f "$test_dir/paused" ]
[ "$(cat "$test_dir/paused")" = compose-backend-id ]
echo 'PASS: backup resolves the Compose backend and aborts if pause fails'

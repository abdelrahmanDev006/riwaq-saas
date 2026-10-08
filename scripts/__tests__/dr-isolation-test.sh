#!/usr/bin/env bash
set -euo pipefail
TEST_DIR=$(mktemp -d)
trap 'rm -rf "$TEST_DIR"' EXIT
mkdir -p "$TEST_DIR/bin"
cat > "$TEST_DIR/bin/nc" <<'MOCK'
#!/usr/bin/env bash
# Simulate a listener on the disposable server port.
exit 0
MOCK
cat > "$TEST_DIR/bin/minio" <<'MOCK'
#!/usr/bin/env bash
touch "$MARKER/minio-started"
exit 1
MOCK
cat > "$TEST_DIR/bin/mc" <<'MOCK'
#!/usr/bin/env bash
touch "$MARKER/mc-called"
exit 3
MOCK
cat > "$TEST_DIR/bin/psql" <<'MOCK'
#!/usr/bin/env bash
touch "$MARKER/db-called"
exit 0
MOCK
chmod +x "$TEST_DIR/bin/"*
set +e
MARKER="$TEST_DIR" PATH="$TEST_DIR/bin:$PATH" bash scripts/__tests__/dr-restore-test.sh > "$TEST_DIR/output" 2>&1
status=$?
set -e
[ "$status" -ne 0 ]
grep -q 'port 9015 is already occupied' "$TEST_DIR/output"
[ ! -f "$TEST_DIR/minio-started" ]
[ ! -f "$TEST_DIR/mc-called" ]
[ ! -f "$TEST_DIR/db-called" ]
echo 'PASS: DR refuses occupied port before launching server, client configuration or database changes'

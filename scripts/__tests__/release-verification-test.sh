#!/usr/bin/env bash
set -euo pipefail
TEST_DIR=$(mktemp -d)
trap 'rm -rf "$TEST_DIR"' EXIT
mkdir "$TEST_DIR/bin"
export LOOKUP_LOG="$TEST_DIR/lookups"
export COMMIT=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa BUILD=20261008T010101Z CASE=healthy
cat > "$TEST_DIR/bin/docker" <<'MOCK'
#!/usr/bin/env bash
echo docker >> "$LOOKUP_LOG"
case "$1" in
  compose) echo scoped-id;;
  inspect)
    if [[ "$*" == *'.Config.Image'* ]]; then echo configured-image; else echo image-id; fi;;
  image)
    if [[ "$*" == *'image.revision'* ]]; then
      if [ "$CASE" = image-mismatch ]; then echo bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb; else echo "$COMMIT"; fi
    elif [[ "$*" == *'image.version'* ]]; then echo "$BUILD"
    elif [ "$CASE" = old-image ]; then echo old-image-id
    else echo image-id; fi;;
esac
MOCK
cat > "$TEST_DIR/bin/curl" <<'MOCK'
#!/usr/bin/env bash
echo curl >> "$LOOKUP_LOG"
if [ "$CASE" = runtime-mismatch ]; then COMMIT=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb; fi
status=healthy
[ "$CASE" != degraded ] || status=degraded
printf '{"status":"%s","release":{"commit":"%s","build":"%s"}}' "$status" "$COMMIT" "$BUILD"
MOCK
chmod +x "$TEST_DIR/bin/"*
export PATH="$TEST_DIR/bin:$PATH"
bash scripts/release-verify.sh "$COMMIT" https://health.example.test > "$TEST_DIR/output"
echo 'PASS: expected commit, image labels, current image and runtime metadata match'
for CASE in image-mismatch runtime-mismatch old-image degraded; do
  export CASE
  if bash scripts/release-verify.sh "$COMMIT" https://health.example.test > "$TEST_DIR/$CASE.log" 2>&1; then
    echo "FAIL: $CASE accepted" >&2; exit 1
  fi
  echo "PASS: $CASE refused"
done

CASE=healthy
: > "$LOOKUP_LOG"
if bash scripts/release-verify.sh "$COMMIT" http://health.example.test > "$TEST_DIR/http.log" 2>&1; then
  echo 'FAIL: insecure HTTP health URL accepted' >&2; exit 1
fi
[ ! -s "$LOOKUP_LOG" ] || { echo 'FAIL: lookup occurred before rejecting HTTP' >&2; exit 1; }
echo 'PASS: HTTP health URL refused before any lookup'

#!/usr/bin/env bash
set -euo pipefail
TEST_DIR=$(mktemp -d)
trap 'psql -h 127.0.0.1 -U postgres -d riwaq_test -c "DROP TABLE IF EXISTS offsite_roundtrip_probe;" >/dev/null 2>&1 || true; gpgconf --kill gpg-agent >/dev/null 2>&1 || true; rm -rf "$TEST_DIR"' EXIT
export GNUPGHOME="$TEST_DIR/keys"
mkdir -m 700 "$GNUPGHOME"
set +e
env -u OFFSITE_DESTINATION -u OFFSITE_LOCAL_ONLY bash scripts/offsite-backup.sh > "$TEST_DIR/unconfigured.log" 2>&1
status=$?
set -e
[ "$status" -eq 2 ] && grep -q 'UNCONFIGURED' "$TEST_DIR/unconfigured.log"
echo 'PASS: absent destination reports unconfigured without upload'
gpg --batch --passphrase '' --quick-generate-key 'Disposable DR <dr@example.test>' rsa2048 encr 1d >/dev/null 2>&1
export OFFSITE_GPG_RECIPIENT=$(gpg --batch --with-colons --list-keys 2>/dev/null | awk -F: '$1=="fpr" {print $10; exit}')
SNAPSHOT=20261008_010101
mkdir "$TEST_DIR/storage_$SNAPSHOT"
printf 'synthetic object content' > "$TEST_DIR/storage_$SNAPSHOT/object.dat"
# Dump only a synthetic table in the disposable DB, then prove decrypted restore.
psql -h 127.0.0.1 -U postgres -d riwaq_test -c "DROP TABLE IF EXISTS offsite_roundtrip_probe; CREATE TABLE offsite_roundtrip_probe (marker text); INSERT INTO offsite_roundtrip_probe VALUES ('ENCRYPTED_SNAPSHOT');" >/dev/null
pg_dump -h 127.0.0.1 -U postgres -d riwaq_test -t offsite_roundtrip_probe --clean --if-exists --no-owner --no-acl -Fc -f "$TEST_DIR/riwaq_$SNAPSHOT.dump"
printf 'CONSISTENCY=frozen\n' > "$TEST_DIR/riwaq_$SNAPSHOT.dump.complete"
OFFSITE_LOCAL_ONLY=true OFFSITE_OUTPUT_DIR="$TEST_DIR/encrypted" bash scripts/offsite-backup.sh "$TEST_DIR/riwaq_$SNAPSHOT.dump"
bash scripts/offsite-verify.sh "$TEST_DIR/encrypted/riwaq_$SNAPSHOT.tar.gpg" "$TEST_DIR/recovered"
cmp "$TEST_DIR/riwaq_$SNAPSHOT.dump" "$TEST_DIR/recovered/riwaq_$SNAPSHOT.dump"
cmp "$TEST_DIR/storage_$SNAPSHOT/object.dat" "$TEST_DIR/recovered/storage_$SNAPSHOT/object.dat"
echo 'PASS: encrypted local snapshot decrypts to byte-identical DB/archive and storage'
psql -h 127.0.0.1 -U postgres -d riwaq_test -c "TRUNCATE offsite_roundtrip_probe; INSERT INTO offsite_roundtrip_probe VALUES ('NEWER_STATE');" >/dev/null
pg_restore -h 127.0.0.1 -U postgres -d riwaq_test --clean --if-exists --no-owner --no-acl --exit-on-error "$TEST_DIR/recovered/riwaq_$SNAPSHOT.dump"
[ "$(psql -h 127.0.0.1 -U postgres -d riwaq_test -t -A -c 'SELECT marker FROM offsite_roundtrip_probe;')" = ENCRYPTED_SNAPSHOT ]
echo 'PASS: decrypted archive restores the synthetic PostgreSQL snapshot over newer state'
# Tampered ciphertext must never be declared valid.
cp "$TEST_DIR/encrypted/riwaq_$SNAPSHOT.tar.gpg" "$TEST_DIR/corrupt.gpg"
python3 - "$TEST_DIR/corrupt.gpg" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);data=bytearray(p.read_bytes());data[-20]^=1;p.write_bytes(data)
PY
if bash scripts/offsite-verify.sh "$TEST_DIR/corrupt.gpg" "$TEST_DIR/corrupt-extract" > "$TEST_DIR/corrupt.log" 2>&1; then
  echo 'FAIL: tampered archive accepted' >&2; exit 1
fi
echo 'PASS: tampered encrypted archive refused'

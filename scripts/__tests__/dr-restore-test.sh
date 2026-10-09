#!/usr/bin/env bash
# ============================================================================
# Riwaq — Disaster Recovery Integration Test (DB + MinIO Point-In-Time Restore)
# ============================================================================
set -euo pipefail

TEST_DIR="/tmp/riwaq-dr-test-$$"
mkdir -p "$TEST_DIR/backups" "$TEST_DIR/minio_data"
export BACKUP_DIR="$TEST_DIR/backups"
export MC_CONFIG_DIR="$TEST_DIR/mc-config"
mkdir -p "$MC_CONFIG_DIR"
DATABASE_TOUCHED=false

echo "=== Starting Disaster Recovery Verification Test ==="
echo "Working directory: $TEST_DIR"

cleanup() {
  local status=$?
  trap - EXIT
  if [ -n "${WRITER_PID:-}" ] && kill -0 "$WRITER_PID" 2>/dev/null; then
    kill "$WRITER_PID" 2>/dev/null || true
    wait "$WRITER_PID" 2>/dev/null || true
  fi
  if [ -n "${MINIO_PID:-}" ] && kill -0 "$MINIO_PID" 2>/dev/null; then
    kill "$MINIO_PID" 2>/dev/null || true
    wait "$MINIO_PID" 2>/dev/null || true
  fi
  if [ "$DATABASE_TOUCHED" = true ]; then
    psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "DROP TABLE IF EXISTS dr_point_in_time;" >/dev/null 2>&1 || true
  fi
  if [ "$status" -eq 0 ]; then
    rm -rf "$TEST_DIR"
    echo "Cleaned up test environment."
  else
    echo "DR failed (exit $status); diagnostics retained in $TEST_DIR" >&2
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# ----------------------------------------------------------------------------
# Step 1: Start temporary MinIO instance on port 9015 for testing
# ----------------------------------------------------------------------------
export MINIO_PORT=9015
if nc -z 127.0.0.1 "$MINIO_PORT" 2>/dev/null; then
  echo "ERROR: temporary MinIO port 9015 is already occupied; refusing to use or alter an existing server." >&2
  exit 1
fi
export MINIO_ROOT_USER=minioadmin
export MINIO_ROOT_PASSWORD=minioadmin
minio server "$TEST_DIR/minio_data" --address "127.0.0.1:${MINIO_PORT}" >"$TEST_DIR/minio.log" 2>&1 &
MINIO_PID=$!

# Wait for MinIO port to accept connections
for i in {1..30}; do
  if nc -z 127.0.0.1 "$MINIO_PORT" 2>/dev/null; then
    break
  fi
  sleep 0.2
done

if ! kill -0 "$MINIO_PID" 2>/dev/null || ! curl -fsS "http://127.0.0.1:$MINIO_PORT/minio/health/ready" >/dev/null; then
  echo "ERROR: temporary MinIO failed to start; see $TEST_DIR/minio.log" >&2
  exit 1
fi

mc alias set riwaq_test_alias "http://127.0.0.1:${MINIO_PORT}" "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null
mc mb "riwaq_test_alias/riwaq-storage-bucket" >/dev/null

# ----------------------------------------------------------------------------
# Step 2: Create State T1 (Database row + MinIO files)
# ----------------------------------------------------------------------------
T1="20260101_100000"
DATABASE_TOUCHED=true
psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "
  DROP TABLE IF EXISTS dr_point_in_time;
  CREATE TABLE dr_point_in_time (id serial primary key, marker text);
  INSERT INTO dr_point_in_time (marker) VALUES ('T1_POINT_IN_TIME');
" >/dev/null

echo "video_content_t1" | mc pipe "riwaq_test_alias/riwaq-storage-bucket/lesson_1.mp4" >/dev/null
echo "receipt_content_t1" | mc pipe "riwaq_test_alias/riwaq-storage-bucket/receipt_1.png" >/dev/null

# Create Snapshot T1 (pg_dump + storage snapshot)
T1_DUMP="$TEST_DIR/backups/riwaq_${T1}.dump"
pg_dump -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t dr_point_in_time --clean --if-exists --no-owner --no-acl --format=custom -f "$T1_DUMP"

T1_STORAGE="$TEST_DIR/backups/storage_${T1}"
mkdir -p "$T1_STORAGE"
mc mirror "riwaq_test_alias/riwaq-storage-bucket" "$T1_STORAGE" >/dev/null

echo "[OK] Snapshot T1 created: $T1_DUMP and storage_${T1}"

# ----------------------------------------------------------------------------
# Step 3: Advance State to T2 (Newer DB row + Newer MinIO files)
# ----------------------------------------------------------------------------
T2="20260202_200000"
psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "
  INSERT INTO dr_point_in_time (marker) VALUES ('T2_NEWER_STATE');
" >/dev/null

echo "newer_video_content_t2" | mc pipe "riwaq_test_alias/riwaq-storage-bucket/lesson_2_NEWER.mp4" >/dev/null
echo "newer_receipt_content_t2" | mc pipe "riwaq_test_alias/riwaq-storage-bucket/receipt_2_NEWER.png" >/dev/null

T2_STORAGE="$TEST_DIR/backups/storage_${T2}"
mkdir -p "$T2_STORAGE"
mc mirror "riwaq_test_alias/riwaq-storage-bucket" "$T2_STORAGE" >/dev/null

# Create a symlink 'storage' pointing to T2 (simulating the latest backup symlink)
ln -sfn "$T2_STORAGE" "$TEST_DIR/backups/storage"

echo "[OK] Advanced to State T2: Live DB has T1 and T2; live storage has newer files."

# ----------------------------------------------------------------------------
# Test 1: Refuse fallback to latest 'storage' symlink when dump has timestamp T1
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 1: Restore MUST REFUSE falling back to latest 'storage' symlink when matching storage is missing ==="
MISSING_T1_DIR="$TEST_DIR/backups/storage_${T1}_HIDDEN"
mv "$T1_STORAGE" "$MISSING_T1_DIR"

set +e
FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test bash scripts/restore.sh "$T1_DUMP" 2>"$TEST_DIR/symlink_refused.log"
STATUS_TEST1=$?
set -e

# Restore original directory location
mv "$MISSING_T1_DIR" "$T1_STORAGE"

if [ "$STATUS_TEST1" -eq 1 ] && grep -q "Automatic fallback to the latest 'storage' symlink is strictly prohibited" "$TEST_DIR/symlink_refused.log"; then
  echo "✔ PASS: restore.sh refused (exit 1) falling back to latest 'storage' symlink for timestamped dump."
else
  echo "❌ FAIL: Expected exit code 1 with symlink rejection error, got status $STATUS_TEST1" >&2
  cat "$TEST_DIR/symlink_refused.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 2: Refuse mixing mismatched timestamps (Dump T1 with Storage T2)
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 2: Restore MUST REFUSE mixing two backups with different timestamps ==="
set +e
FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test bash scripts/restore.sh "$T1_DUMP" "$T2_STORAGE" 2>"$TEST_DIR/mismatch.log"
STATUS_TEST2=$?
set -e

if [ "$STATUS_TEST2" -eq 1 ] && grep -q "Snapshot timestamp mismatch detected" "$TEST_DIR/mismatch.log"; then
  echo "✔ PASS: restore.sh detected snapshot timestamp mismatch and safely aborted (exit 1)."
else
  echo "❌ FAIL: Expected timestamp mismatch error, got status $STATUS_TEST2" >&2
  cat "$TEST_DIR/mismatch.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 3: MinIO preflight check fails BEFORE altering the database
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 3: MinIO preflight failure MUST abort BEFORE modifying the database ==="
# Point MinIO to an unreachable port to simulate storage outage
set +e
FORCE_RESTORE=true MINIO_PORT=9998 POSTGRES_USER=postgres POSTGRES_DB=riwaq_test bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" 2>"$TEST_DIR/preflight_fail.log"
STATUS_TEST3=$?
set -e

if [ "$STATUS_TEST3" -eq 1 ] && grep -q "MinIO preflight check failed" "$TEST_DIR/preflight_fail.log"; then
  echo "✔ PASS: restore.sh aborted on MinIO preflight failure before touching DB."
  # Verify that DB still contains 'T2_NEWER_STATE' (proves DB was NOT overwritten)
  CURRENT_ROWS=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT COUNT(*) FROM dr_point_in_time WHERE marker = 'T2_NEWER_STATE';")
  if [ "$CURRENT_ROWS" -eq 1 ]; then
    echo "✔ PASS: Database was protected and remained unmodified when MinIO was unreachable."
  else
    echo "❌ FAIL: Database was modified despite MinIO outage!" >&2
    exit 1
  fi
else
  echo "❌ FAIL: Expected MinIO preflight failure, got status $STATUS_TEST3" >&2
  cat "$TEST_DIR/preflight_fail.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 4: Combined Restore of DB + MinIO together succeeds (Point-in-time state)
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 4: Successful combined restore of DB + MinIO together ==="
# Current live state has: DB contains T1 and T2; MinIO contains T1 and T2.
# We restore T1 snapshot. Afterwards: DB must contain ONLY T1; MinIO must contain ONLY T1.
FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test bash scripts/restore.sh "$T1_DUMP"

# Verify DB state
DB_MARKERS=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time ORDER BY id;")
if [ "$DB_MARKERS" = "T1_POINT_IN_TIME" ]; then
  echo "✔ PASS: Database cleanly restored to T1. T2 records were purged."
else
  echo "❌ FAIL: Database has unexpected markers: $DB_MARKERS" >&2
  exit 1
fi

# Verify MinIO state
MINIO_OBJECTS=$(mc ls "riwaq_test_alias/riwaq-storage-bucket" | awk '{print $NF}')
echo "MinIO objects after restore:"
echo "$MINIO_OBJECTS"

if echo "$MINIO_OBJECTS" | grep -q "lesson_2_NEWER.mp4"; then
  echo "❌ FAIL: Newer file 'lesson_2_NEWER.mp4' still exists in MinIO!" >&2
  exit 1
fi

if echo "$MINIO_OBJECTS" | grep -q "lesson_1.mp4" && echo "$MINIO_OBJECTS" | grep -q "receipt_1.png"; then
  echo "✔ PASS: MinIO storage cleanly restored to T1. All newer files were purged via --remove."
else
  echo "❌ FAIL: Expected T1 files are missing from MinIO!" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 5: Database-only restore succeeds when DATABASE_ONLY=true
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 5: Database-only restore succeeds when DATABASE_ONLY=true ==="
FORCE_RESTORE=true DATABASE_ONLY=true POSTGRES_USER=postgres POSTGRES_DB=riwaq_test bash scripts/restore.sh "$T1_DUMP" >/dev/null
echo "✔ PASS: Database restored successfully with DATABASE_ONLY=true."

# ----------------------------------------------------------------------------
# Test 6: backup.sh MUST FAIL if docker pause fails (cannot freeze writes)
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 6: backup.sh MUST fail immediately if docker pause fails ==="
MOCK_DOCKER_DIR="$TEST_DIR/mock_docker_fail"
mkdir -p "$MOCK_DOCKER_DIR"
cat << 'EOF' > "$MOCK_DOCKER_DIR/docker"
#!/usr/bin/env bash
if [ "$1" = "compose" ] && [[ "$*" == *"riwaq-backend"* ]]; then
  echo "mock-backend-container-id"
elif [ "$1" = "pause" ]; then
  echo "Error response from daemon: cannot pause container riwaq-backend: permission denied" >&2
  exit 1
elif [ "$1" = "unpause" ]; then
  exit 0
else
  exit 0
fi
EOF
chmod +x "$MOCK_DOCKER_DIR/docker"

set +e
PATH="$MOCK_DOCKER_DIR:$PATH" APP_DIR="$TEST_DIR" BACKUP_DIR="$TEST_DIR/backups_test6" FREEZE_WRITES=true bash backup.sh 2>"$TEST_DIR/backup_pause_failed.log"
STATUS_TEST6=$?
set -e

if [ "$STATUS_TEST6" -ne 0 ] && grep -q "'docker pause' failed for riwaq-backend. Cannot freeze writes" "$TEST_DIR/backup_pause_failed.log"; then
  echo "✔ PASS: backup.sh aborted immediately (exit $STATUS_TEST6) when docker pause failed."
else
  echo "❌ FAIL: Expected backup.sh to abort on docker pause failure, got status $STATUS_TEST6" >&2
  cat "$TEST_DIR/backup_pause_failed.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 7: backup.sh MUST REFUSE to run without write-freeze unless ALLOW_UNFROZEN_WRITES=true
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 7: backup.sh MUST refuse to run without write freeze unless ALLOW_UNFROZEN_WRITES=true ==="
MOCK_DOCKER_NOBACKEND="$TEST_DIR/mock_docker_nobackend"
mkdir -p "$MOCK_DOCKER_NOBACKEND"
cat << 'EOF' > "$MOCK_DOCKER_NOBACKEND/docker"
#!/usr/bin/env bash
if [ "$1" = "ps" ]; then
  if [[ "$*" != *'label=com.docker.compose.service=riwaq-backend'* ]]; then
    echo "riwaq-postgres"
    echo "riwaq-minio"
  fi
else
  exit 0
fi
EOF
chmod +x "$MOCK_DOCKER_NOBACKEND/docker"

set +e
PATH="$MOCK_DOCKER_NOBACKEND:$PATH" APP_DIR="$TEST_DIR" BACKUP_DIR="$TEST_DIR/backups_test7" FREEZE_WRITES=true ALLOW_UNFROZEN_WRITES=false bash backup.sh 2>"$TEST_DIR/backup_unfrozen_refused.log"
STATUS_TEST7=$?
set -e

if [ "$STATUS_TEST7" -ne 0 ] && grep -q "Cannot freeze writes because 'riwaq-backend' container is not running in Docker" "$TEST_DIR/backup_unfrozen_refused.log"; then
  echo "✔ PASS: backup.sh refused (exit $STATUS_TEST7) without write freeze when ALLOW_UNFROZEN_WRITES was false."
else
  echo "❌ FAIL: Expected backup.sh refusal, got status $STATUS_TEST7" >&2
  cat "$TEST_DIR/backup_unfrozen_refused.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 8: Concurrent writes scenario when write-freezing is disabled
# Demonstrates why unfrozen backup cannot guarantee consistency
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 8: Concurrent writes scenario with unfrozen backup (demonstrating consistency limits) ==="
# Reset live test table and bucket
psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "TRUNCATE dr_point_in_time;" >/dev/null

# Start concurrent background writer
WRITER_DIR="$TEST_DIR/writer_run"
mkdir -p "$WRITER_DIR"
cat << EOF > "$WRITER_DIR/writer.sh"
#!/usr/bin/env bash
for i in {1..30}; do
  psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "INSERT INTO dr_point_in_time (marker) VALUES ('CONCURRENT_\$i');" >/dev/null 2>&1
  echo "data_\$i" | mc pipe "riwaq_test_alias/riwaq-storage-bucket/concurrent_\$i.dat" >/dev/null 2>&1
  sleep 0.05
done
EOF
chmod +x "$WRITER_DIR/writer.sh"
bash "$WRITER_DIR/writer.sh" &
WRITER_PID=$!

sleep 0.1
# Run backup with ALLOW_UNFROZEN_WRITES=true. A changing bucket may be refused
# by mirror verification; unrelated failures must still fail the drill.
set +e
BACKUP_T8_DIR="$TEST_DIR/backups_test8"
MINIO_HOST=127.0.0.1 MINIO_PORT="$MINIO_PORT" MINIO_ROOT_USER="$MINIO_ROOT_USER" MINIO_ROOT_PASSWORD="$MINIO_ROOT_PASSWORD" \
POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
APP_DIR="$TEST_DIR" ALLOW_UNFROZEN_WRITES=true FREEZE_WRITES=false BACKUP_DIR="$BACKUP_T8_DIR" bash backup.sh >"$TEST_DIR/backup_t8.log" 2>&1

STATUS_TEST8=$?
set -e
wait "$WRITER_PID"
unset WRITER_PID
if [ "$STATUS_TEST8" -ne 0 ] && ! grep -q "MinIO mirror verification failed" "$TEST_DIR/backup_t8.log"; then
  echo "FAIL: unfrozen backup failed for an unrelated reason (exit $STATUS_TEST8)" >&2
  cat "$TEST_DIR/backup_t8.log" >&2
  exit 1
fi

# Verify warning was logged in unfrozen backup
if grep -q "Point-in-time consistency between PostgreSQL and MinIO is NOT guaranteed" "$TEST_DIR/backup_t8.log"; then
  echo "✔ PASS: backup.sh explicitly logged warnings about lack of point-in-time consistency."
else
  echo "❌ FAIL: Expected unfrozen consistency warning in backup log!" >&2
  cat "$TEST_DIR/backup_t8.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 9: MinIO Write Failure after mc ls passes (Read-Only Bucket Canary Test)
# restore.sh MUST abort in Step [2/4] BEFORE modifying PostgreSQL!
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 9: MinIO write failure after mc ls passes (Read-Only bucket canary check) ==="
# Create custom read-only policy for a dedicated user
cat << 'EOF' > "$TEST_DIR/read_only_policy.json"
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetBucketLocation", "s3:ListBucket", "s3:GetObject"],
      "Resource": ["arn:aws:s3:::riwaq-storage-bucket", "arn:aws:s3:::riwaq-storage-bucket/*"]
    }
  ]
}
EOF
mc admin policy create riwaq_test_alias read-only-bucket "$TEST_DIR/read_only_policy.json" >/dev/null 2>&1 || true
mc admin user add riwaq_test_alias readonlyuser readonlypass >/dev/null 2>&1 || true
mc admin policy attach riwaq_test_alias read-only-bucket --user readonlyuser >/dev/null 2>&1 || true

# Set up current DB state with a canary record
psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "
  DROP TABLE IF EXISTS dr_point_in_time;
  CREATE TABLE dr_point_in_time (id serial primary key, marker text);
  INSERT INTO dr_point_in_time (marker) VALUES ('DO_NOT_OVERWRITE_PRE_CHECK');
" >/dev/null

set +e
FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" \
MINIO_ROOT_USER=readonlyuser MINIO_ROOT_PASSWORD=readonlypass \
CALLER_MINIO_USER=readonlyuser CALLER_MINIO_PASS=readonlypass \
POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" 2>"$TEST_DIR/readonly_fail.log"
STATUS_TEST9=$?
set -e

if [ "$STATUS_TEST9" -ne 0 ] && grep -q "CANNOT be written to" "$TEST_DIR/readonly_fail.log"; then
  echo "✔ PASS: restore.sh failed at Step [2/4] write canary test."
  CURRENT_DB=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
  if [ "$CURRENT_DB" = "DO_NOT_OVERWRITE_PRE_CHECK" ]; then
    echo "✔ PASS: PostgreSQL database was completely untouched and preserved."
  else
    echo "❌ FAIL: PostgreSQL database was altered despite write check failure!" >&2
    exit 1
  fi
else
  echo "❌ FAIL: Expected write canary failure, got status $STATUS_TEST9" >&2
  cat "$TEST_DIR/readonly_fail.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 10: Mid-transfer failure during Step [4/4] and Recovery Mechanism
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 10: Mid-transfer failure during Step [4/4] and automated recovery ==="
# Set DB to pre-restore state
psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "
  DROP TABLE IF EXISTS dr_point_in_time;
  CREATE TABLE dr_point_in_time (id serial primary key, marker text);
  INSERT INTO dr_point_in_time (marker) VALUES ('STATE_BEFORE_RESTORE_ATTEMPT');
" >/dev/null

# Create a mock mc that fails during mirror (simulating mid-transfer failure)
MOCK_MC_DIR="$TEST_DIR/mock_mc_midfail"
mkdir -p "$MOCK_MC_DIR"
REAL_MC=$(command -v mc)
cat << EOF > "$MOCK_MC_DIR/mc"
#!/usr/bin/env bash
if [ "\$1" = "mirror" ]; then
  echo "network connection dropped mid-transfer after 1 object" >&2
  exit 2
else
  exec "$REAL_MC" "\$@"
fi
EOF
chmod +x "$MOCK_MC_DIR/mc"

set +e
PATH="$MOCK_MC_DIR:$PATH" FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" \
POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" 2>"$TEST_DIR/midtransfer_fail.log"
STATUS_TEST10=$?
set -e

if [ "$STATUS_TEST10" -ne 0 ] && grep -q "PARTIAL RESTORE" "$TEST_DIR/midtransfer_fail.log"; then
  echo "✔ PASS: restore.sh detected mid-transfer mirror failure and aborted with status $STATUS_TEST10."
else
  echo "❌ FAIL: Expected partial restore detection, got status $STATUS_TEST10" >&2
  cat "$TEST_DIR/midtransfer_fail.log" >&2
  exit 1
fi

RESTORE_STATE_FILE="$TEST_DIR/backups/.restore_state"
if [ -f "$RESTORE_STATE_FILE" ] && grep -q "STATUS=FAILED_PARTIAL_RESTORE" "$RESTORE_STATE_FILE"; then
  echo "✔ PASS: .restore_state marked with STATUS=FAILED_PARTIAL_RESTORE."
else
  echo "❌ FAIL: .restore_state missing or status incorrect!" >&2
  exit 1
fi

# Verify preflight detects dirty restore state
BACKUP_DIR="$TEST_DIR/backups" bash scripts/preflight.sh >"$TEST_DIR/preflight_dirty.log" 2>&1 || true
if grep -q "Incomplete / dirty disaster recovery restore detected" "$TEST_DIR/preflight_dirty.log"; then
  echo "✔ PASS: preflight.sh blocked deployment upon detecting dirty restore state."
else
  echo "❌ FAIL: preflight.sh failed to detect dirty restore state!" >&2
  cat "$TEST_DIR/preflight_dirty.log" >&2
  exit 1
fi

# Test Recovery Option 2: Resume storage mirror via STORAGE_ONLY=true
echo "Testing Recovery via STORAGE_ONLY=true..."
FORCE_RESTORE=true STORAGE_ONLY=true MINIO_PORT="$MINIO_PORT" \
POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" >/dev/null

if [ ! -f "$RESTORE_STATE_FILE" ]; then
  echo "✔ PASS: .restore_state dirty marker was successfully cleared after STORAGE_ONLY recovery."
else
  echo "❌ FAIL: .restore_state was not cleaned up after successful recovery!" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 11: TLS Preflight Certificate Expiration & Trust Chain Checks
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 11: TLS Preflight Certificate Expiration and Trust Chain Verification ==="
TLS_TEST_DIR="$TEST_DIR/tls_tests"
mkdir -p "$TLS_TEST_DIR"

# 11a: Expired certificate test
python3 -c "
import datetime
from cryptography import x509
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization

key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
subject = issuer = x509.Name([x509.NameAttribute(x509.oid.NameOID.COMMON_NAME, 'riwaq.com')])
cert = x509.CertificateBuilder().subject_name(subject).issuer_name(issuer).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(datetime.datetime(2020, 1, 1, tzinfo=datetime.timezone.utc)).not_valid_after(datetime.datetime(2020, 1, 2, tzinfo=datetime.timezone.utc)).sign(key, hashes.SHA256())
with open('$TLS_TEST_DIR/expired.crt', 'wb') as f:
    f.write(cert.public_bytes(serialization.Encoding.PEM))
"

ROOT_DOMAIN="riwaq.com" WILDCARD_CERT="$TLS_TEST_DIR/expired.crt" bash scripts/preflight.sh >"$TLS_TEST_DIR/preflight_expired.log" 2>&1 || true

if grep -q "has EXPIRED" "$TLS_TEST_DIR/preflight_expired.log"; then
  echo "✔ PASS: preflight.sh detected expired certificate and reported failure."
else
  echo "❌ FAIL: preflight.sh failed to catch expired certificate!" >&2
  cat "$TLS_TEST_DIR/preflight_expired.log" >&2
  exit 1
fi

# 11b: Self-signed certificate on production domain test
openssl req -x509 -nodes -days 30 -subj "/CN=riwaq.com" -newkey rsa:2048 \
  -keyout "$TLS_TEST_DIR/self.key" -out "$TLS_TEST_DIR/self.crt" 2>/dev/null

ROOT_DOMAIN="riwaq.com" WILDCARD_CERT="$TLS_TEST_DIR/self.crt" bash scripts/preflight.sh >"$TLS_TEST_DIR/preflight_self.log" 2>&1 || true

if grep -q "is self-signed" "$TLS_TEST_DIR/preflight_self.log"; then
  echo "✔ PASS: preflight.sh rejected self-signed certificate for production domain."
else
  echo "❌ FAIL: preflight.sh failed to reject self-signed certificate!" >&2
  cat "$TLS_TEST_DIR/preflight_self.log" >&2
  exit 1
fi

# 11c: Trusted certificate covering *.riwaq.com.evil MUST be rejected when ROOT_DOMAIN=riwaq.com
python3 -c "
import datetime
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa

# Generate a trusted root CA
ca_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
ca_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Riwaq Test Root CA')])
ca_cert = (
    x509.CertificateBuilder()
    .subject_name(ca_name)
    .issuer_name(ca_name)
    .public_key(ca_key.public_key())
    .serial_number(x509.random_serial_number())
    .not_valid_before(datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1))
    .not_valid_after(datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365))
    .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
    .sign(ca_key, hashes.SHA256())
)
with open('$TLS_TEST_DIR/trusted_ca.crt', 'wb') as f:
    f.write(ca_cert.public_bytes(serialization.Encoding.PEM))

# Leaf 1: Trusted certificate covering *.riwaq.com.evil (attacker / look-alike domain)
evil_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
evil_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, '*.riwaq.com.evil')])
evil_cert = (
    x509.CertificateBuilder()
    .subject_name(evil_name)
    .issuer_name(ca_name)
    .public_key(evil_key.public_key())
    .serial_number(x509.random_serial_number())
    .not_valid_before(datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1))
    .not_valid_after(datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365))
    .add_extension(x509.SubjectAlternativeName([x509.DNSName('*.riwaq.com.evil')]), critical=False)
    .sign(ca_key, hashes.SHA256())
)
with open('$TLS_TEST_DIR/evil_wildcard.crt', 'wb') as f:
    f.write(evil_cert.public_bytes(serialization.Encoding.PEM))

# Leaf 2: Trusted certificate covering *.riwaq.com (legitimate wildcard)
valid_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
valid_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, '*.riwaq.com')])
valid_cert = (
    x509.CertificateBuilder()
    .subject_name(valid_name)
    .issuer_name(ca_name)
    .public_key(valid_key.public_key())
    .serial_number(x509.random_serial_number())
    .not_valid_before(datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=1))
    .not_valid_after(datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365))
    .add_extension(x509.SubjectAlternativeName([x509.DNSName('*.riwaq.com'), x509.DNSName('riwaq.com')]), critical=False)
    .sign(ca_key, hashes.SHA256())
)
with open('$TLS_TEST_DIR/valid_wildcard.crt', 'wb') as f:
    f.write(valid_cert.public_bytes(serialization.Encoding.PEM))
"

# Run preflight with evil certificate
ROOT_DOMAIN="riwaq.com" WILDCARD_CERT="$TLS_TEST_DIR/evil_wildcard.crt" CA_FILE="$TLS_TEST_DIR/trusted_ca.crt" \
  bash scripts/preflight.sh >"$TLS_TEST_DIR/preflight_evil.log" 2>&1 || true

# Assert evil cert: trust chain verified, but rejected on OpenSSL hostname verification
if grep -q "TLS certificate trust chain verified against trusted CAs" "$TLS_TEST_DIR/preflight_evil.log" && \
   grep -q "Certificate does NOT cover \*\.riwaq\.com" "$TLS_TEST_DIR/preflight_evil.log" && \
   grep -q "hostname mismatch" "$TLS_TEST_DIR/preflight_evil.log" && \
   ! grep -q "Certificate covers \*\.riwaq\.com" "$TLS_TEST_DIR/preflight_evil.log"; then
  echo "✔ PASS: preflight.sh verified trust chain but rejected trusted *.riwaq.com.evil certificate for ROOT_DOMAIN=riwaq.com."
else
  echo "❌ FAIL: preflight.sh did not properly reject *.riwaq.com.evil certificate via OpenSSL hostname verification!" >&2
  cat "$TLS_TEST_DIR/preflight_evil.log" >&2
  exit 1
fi

# 11d: Trusted certificate covering *.riwaq.com (positive test)
ROOT_DOMAIN="riwaq.com" WILDCARD_CERT="$TLS_TEST_DIR/valid_wildcard.crt" CA_FILE="$TLS_TEST_DIR/trusted_ca.crt" \
  bash scripts/preflight.sh >"$TLS_TEST_DIR/preflight_valid.log" 2>&1 || true

# Assert valid cert: trust chain verified and hostname verified via OpenSSL without TLS failure
if grep -q "TLS certificate trust chain verified against trusted CAs" "$TLS_TEST_DIR/preflight_valid.log" && \
   grep -q "Certificate covers \*\.riwaq\.com (verified hostname via OpenSSL)" "$TLS_TEST_DIR/preflight_valid.log" && \
   ! sed -n '/\[6\/8\] TLS \/ domains/,/\[7\/8\] Backups & disk/p' "$TLS_TEST_DIR/preflight_valid.log" | grep -q "\[FAIL\]"; then
  echo "✔ PASS: preflight.sh accepted trusted *.riwaq.com certificate with OpenSSL hostname verification."
else
  echo "❌ FAIL: preflight.sh failed positive test for trusted *.riwaq.com certificate!" >&2
  cat "$TLS_TEST_DIR/preflight_valid.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 12: DATABASE_ONLY rollback MUST NOT clear .restore_state when MinIO was partially modified
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 12: DATABASE_ONLY rollback MUST NOT clear .restore_state if storage was partially modified ==="

# Set up DB in state BEFORE_PARTIAL
psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "
  DROP TABLE IF EXISTS dr_point_in_time;
  CREATE TABLE dr_point_in_time (id serial primary key, marker text);
  INSERT INTO dr_point_in_time (marker) VALUES ('DB_STATE_BEFORE_PARTIAL');
" >/dev/null

# Create a mock mc that transfers the first object and then fails on the second object
MOCK_MC_PARTIAL_DIR="$TEST_DIR/mock_mc_partial"
mkdir -p "$MOCK_MC_PARTIAL_DIR"
cat << EOF > "$MOCK_MC_PARTIAL_DIR/mc"
#!/usr/bin/env bash
if [ "\$1" = "mirror" ]; then
  # Simulate partial mirror: write one object then crash
  target_bucket=""
  for arg in "\$@"; do
    target_bucket="\$arg"
  done
  echo "partially_copied_content" | "$REAL_MC" pipe "\$target_bucket/partially_uploaded_object.dat" >/dev/null 2>&1
  echo "network error occurred during mirror after partial modification" >&2
  exit 3
else
  exec "$REAL_MC" "\$@"
fi
EOF
chmod +x "$MOCK_MC_PARTIAL_DIR/mc"

set +e
PATH="$MOCK_MC_PARTIAL_DIR:$PATH" FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" \
POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" 2>"$TEST_DIR/partial_transfer_fail.log"
STATUS_TEST12=$?
set -e

# Verify failure and partial mutation in MinIO
if [ "$STATUS_TEST12" -ne 0 ] && mc ls "riwaq_test_alias/riwaq-storage-bucket" | grep -q "partially_uploaded_object.dat"; then
  echo "✔ PASS: MinIO storage was partially modified before transfer failed."
else
  echo "❌ FAIL: Expected partial MinIO mutation!" >&2
  exit 1
fi

# Locate the safety dump created
SAFETY_DUMP=$(grep -E '^SAFETY_DUMP=' "$TEST_DIR/backups/.restore_state" | cut -d= -f2)
if [ -n "$SAFETY_DUMP" ] && [ -f "$SAFETY_DUMP" ]; then
  echo "✔ PASS: Pre-restore safety snapshot exists at: $SAFETY_DUMP"
else
  echo "❌ FAIL: Pre-restore safety dump not found!" >&2
  exit 1
fi

# Now perform DATABASE_ONLY rollback immediately (in the same second)
echo "Performing DATABASE_ONLY rollback using safety dump (same-second test)..."
# Record content sha256 of safety dump before rollback
SAFETY_DUMP_HASH_BEFORE=$(sha256sum "$SAFETY_DUMP" | cut -d' ' -f1)

FORCE_RESTORE=true DATABASE_ONLY=true POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$SAFETY_DUMP" >"$TEST_DIR/db_only_rollback.log" 2>&1
STATUS_ROLLBACK=$?

if [ "$STATUS_ROLLBACK" -ne 0 ]; then
  echo "❌ FAIL: DATABASE_ONLY rollback script failed with exit code $STATUS_ROLLBACK!" >&2
  cat "$TEST_DIR/db_only_rollback.log" >&2
  exit 1
fi

# Verify input safety dump was NOT clobbered or overwritten
SAFETY_DUMP_HASH_AFTER=$(sha256sum "$SAFETY_DUMP" | cut -d' ' -f1)
if [ "$SAFETY_DUMP_HASH_BEFORE" != "$SAFETY_DUMP_HASH_AFTER" ]; then
  echo "❌ FAIL: Input safety dump was modified/overwritten during rollback!" >&2
  exit 1
else
  echo "✔ PASS: Input safety dump integrity preserved (not overwritten during rollback)."
fi

# Verify DB was cleanly rolled back to pre-restore state
CURRENT_MARKER=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
if [ "$CURRENT_MARKER" = "DB_STATE_BEFORE_PARTIAL" ]; then
  echo "✔ PASS: Database was rolled back to pre-restore state."
else
  echo "❌ FAIL: Database rollback failed, got marker: $CURRENT_MARKER" >&2
  exit 1
fi

# CRITICAL ASSERTION: .restore_state MUST NOT have been deleted!
if [ -f "$TEST_DIR/backups/.restore_state" ] && grep -q "STORAGE_DIRTY=true" "$TEST_DIR/backups/.restore_state"; then
  echo "✔ PASS: .restore_state was NOT cleared after DATABASE_ONLY; correctly marked STORAGE_DIRTY=true."
else
  echo "❌ FAIL: .restore_state was erroneously cleared or missing STORAGE_DIRTY flag!" >&2
  exit 1
fi

# Verify preflight continues to block deployment
BACKUP_DIR="$TEST_DIR/backups" bash scripts/preflight.sh >"$TEST_DIR/preflight_still_dirty.log" 2>&1 || true
if grep -q "Incomplete / dirty disaster recovery restore detected" "$TEST_DIR/preflight_still_dirty.log"; then
  echo "✔ PASS: preflight.sh blocked deployment because storage remains dirty after DATABASE_ONLY rollback."
else
  echo "❌ FAIL: preflight.sh passed despite dirty MinIO storage!" >&2
  cat "$TEST_DIR/preflight_still_dirty.log" >&2
  exit 1
fi

# Record baseline DB and MinIO state before testing STORAGE_ONLY restrictions
BASELINE_DB_MARKER=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
BASELINE_MINIO_OBJECTS=$(mc ls "riwaq_test_alias/riwaq-storage-bucket" | awk '{print $NF}' | sort)

# ----------------------------------------------------------------------------
# Case 12a: STORAGE_ONLY rejected when database was rolled back (exit 1)
# ----------------------------------------------------------------------------
echo "Testing STORAGE_ONLY rejection when database was rolled back..."
set +e
FORCE_RESTORE=true STORAGE_ONLY=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" >"$TEST_DIR/storage_only_rolled_back.log" 2>&1
STATUS_12A=$?
set -e

if [ "$STATUS_12A" -ne 0 ] && grep -q "STORAGE_ONLY is rejected because the database was rolled back" "$TEST_DIR/storage_only_rolled_back.log"; then
  echo "✔ PASS: STORAGE_ONLY was rejected with exit code $STATUS_12A when DB was rolled back."
else
  echo "❌ FAIL: Expected STORAGE_ONLY rejection for rolled-back DB, got status $STATUS_12A" >&2
  cat "$TEST_DIR/storage_only_rolled_back.log" >&2
  exit 1
fi

if grep -q "Restore completed successfully" "$TEST_DIR/storage_only_rolled_back.log"; then
  echo "❌ FAIL: Success message was erroneously printed despite rejection!" >&2
  exit 1
else
  echo "✔ PASS: No success message printed when restore was rejected."
fi

# Assert DB and MinIO remained completely untouched
CHECK_DB_12A=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
CHECK_MINIO_12A=$(mc ls "riwaq_test_alias/riwaq-storage-bucket" | awk '{print $NF}' | sort)
if [ "$CHECK_DB_12A" = "$BASELINE_DB_MARKER" ] && [ "$CHECK_MINIO_12A" = "$BASELINE_MINIO_OBJECTS" ]; then
  echo "✔ PASS: Neither database nor MinIO storage was modified upon rejection (12a)."
else
  echo "❌ FAIL: Database or MinIO was modified despite rejection!" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Case 12b: STORAGE_ONLY rejected when stage is DATABASE_RESTORE (not reached STORAGE_MIRROR)
# ----------------------------------------------------------------------------
echo "Testing STORAGE_ONLY rejection when stage is DATABASE_RESTORE..."
# Update state file to stage DATABASE_RESTORE without rollback flag
cat > "$TEST_DIR/backups/.restore_state" <<EOF
STATUS=IN_PROGRESS
TARGET_DUMP=$T1_DUMP
TARGET_STORAGE=$T1_STORAGE
STAGE=DATABASE_RESTORE
EOF

set +e
FORCE_RESTORE=true STORAGE_ONLY=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" >"$TEST_DIR/storage_only_stage_fail.log" 2>&1
STATUS_12B=$?
set -e

if [ "$STATUS_12B" -ne 0 ] && grep -q "database restore did not complete successfully" "$TEST_DIR/storage_only_stage_fail.log"; then
  echo "✔ PASS: STORAGE_ONLY was rejected with exit code $STATUS_12B when stage is DATABASE_RESTORE."
else
  echo "❌ FAIL: Expected rejection when stage is DATABASE_RESTORE, got status $STATUS_12B" >&2
  cat "$TEST_DIR/storage_only_stage_fail.log" >&2
  exit 1
fi

if grep -q "Restore completed successfully" "$TEST_DIR/storage_only_stage_fail.log"; then
  echo "❌ FAIL: Success message was erroneously printed on stage mismatch!" >&2
  exit 1
fi

CHECK_DB_12B=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
CHECK_MINIO_12B=$(mc ls "riwaq_test_alias/riwaq-storage-bucket" | awk '{print $NF}' | sort)
if [ "$CHECK_DB_12B" = "$BASELINE_DB_MARKER" ] && [ "$CHECK_MINIO_12B" = "$BASELINE_MINIO_OBJECTS" ]; then
  echo "✔ PASS: Neither database nor MinIO storage was modified upon rejection (12b)."
else
  echo "❌ FAIL: Database or MinIO was modified despite rejection (12b)!" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Case 12c: STORAGE_ONLY rejected when dump does not match TARGET_DUMP
# ----------------------------------------------------------------------------
echo "Testing STORAGE_ONLY rejection when dump does not match TARGET_DUMP..."
cat > "$TEST_DIR/backups/.restore_state" <<EOF
STATUS=FAILED_PARTIAL_RESTORE
STORAGE_DIRTY=true
TARGET_DUMP=$T1_DUMP
TARGET_STORAGE=$T1_STORAGE
FAILED_STAGE=STORAGE_MIRROR
EOF

FAKE_DUMP="$TEST_DIR/backups/riwaq_20260909_090909.dump"
touch "$FAKE_DUMP"

set +e
FORCE_RESTORE=true STORAGE_ONLY=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$FAKE_DUMP" "$T1_STORAGE" >"$TEST_DIR/storage_only_dump_mismatch.log" 2>&1
STATUS_12C=$?
set -e
rm -f "$FAKE_DUMP"

if [ "$STATUS_12C" -ne 0 ] && grep -q "Dump file does not match recorded target in .restore_state" "$TEST_DIR/storage_only_dump_mismatch.log"; then
  echo "✔ PASS: STORAGE_ONLY was rejected with exit code $STATUS_12C on dump mismatch."
else
  echo "❌ FAIL: Expected dump mismatch rejection, got status $STATUS_12C" >&2
  cat "$TEST_DIR/storage_only_dump_mismatch.log" >&2
  exit 1
fi

CHECK_DB_12C=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
CHECK_MINIO_12C=$(mc ls "riwaq_test_alias/riwaq-storage-bucket" | awk '{print $NF}' | sort)
if [ "$CHECK_DB_12C" = "$BASELINE_DB_MARKER" ] && [ "$CHECK_MINIO_12C" = "$BASELINE_MINIO_OBJECTS" ]; then
  echo "✔ PASS: Neither database nor MinIO storage was modified upon rejection (12c)."
else
  echo "❌ FAIL: Database or MinIO was modified despite rejection (12c)!" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Case 12d: STORAGE_ONLY rejected when storage directory does not match TARGET_STORAGE
# ----------------------------------------------------------------------------
echo "Testing STORAGE_ONLY rejection when storage directory does not match TARGET_STORAGE..."
FAKE_STORAGE="$TEST_DIR/backups/storage_20260909_090909"
mkdir -p "$FAKE_STORAGE"

set +e
FORCE_RESTORE=true STORAGE_ONLY=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$FAKE_STORAGE" >"$TEST_DIR/storage_only_dir_mismatch.log" 2>&1
STATUS_12D=$?
set -e
rm -rf "$FAKE_STORAGE"

if [ "$STATUS_12D" -ne 0 ] && grep -q "Storage directory does not match recorded target in .restore_state" "$TEST_DIR/storage_only_dir_mismatch.log"; then
  echo "✔ PASS: STORAGE_ONLY was rejected with exit code $STATUS_12D on storage folder mismatch."
else
  echo "❌ FAIL: Expected storage folder mismatch rejection, got status $STATUS_12D" >&2
  cat "$TEST_DIR/storage_only_dir_mismatch.log" >&2
  exit 1
fi

CHECK_DB_12D=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
CHECK_MINIO_12D=$(mc ls "riwaq_test_alias/riwaq-storage-bucket" | awk '{print $NF}' | sort)
if [ "$CHECK_DB_12D" = "$BASELINE_DB_MARKER" ] && [ "$CHECK_MINIO_12D" = "$BASELINE_MINIO_OBJECTS" ]; then
  echo "✔ PASS: Neither database nor MinIO storage was modified upon rejection (12d)."
else
  echo "❌ FAIL: Database or MinIO was modified despite rejection (12d)!" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Case 12e: STORAGE_ONLY rejected when .restore_state does NOT exist
# ----------------------------------------------------------------------------
echo "Testing STORAGE_ONLY rejection when .restore_state does NOT exist..."
mv "$TEST_DIR/backups/.restore_state" "$TEST_DIR/backups/.restore_state.bak"

set +e
FORCE_RESTORE=true STORAGE_ONLY=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" >"$TEST_DIR/storage_only_no_state.log" 2>&1
STATUS_12E=$?
set -e
mv "$TEST_DIR/backups/.restore_state.bak" "$TEST_DIR/backups/.restore_state"

if [ "$STATUS_12E" -ne 0 ] && grep -q "strictly prohibited without an active disaster recovery state marker" "$TEST_DIR/storage_only_no_state.log"; then
  echo "✔ PASS: STORAGE_ONLY was rejected with exit code $STATUS_12E when no state marker exists."
else
  echo "❌ FAIL: Expected rejection when state file is missing, got status $STATUS_12E" >&2
  cat "$TEST_DIR/storage_only_no_state.log" >&2
  exit 1
fi

# Verify preflight STILL blocks deployment because DB (at rollback state) and Storage do not match
BACKUP_DIR="$TEST_DIR/backups" bash scripts/preflight.sh >"$TEST_DIR/preflight_mismatch.log" 2>&1 || true
if grep -q "Incomplete / dirty disaster recovery restore detected" "$TEST_DIR/preflight_mismatch.log"; then
  echo "✔ PASS: preflight.sh continues to block deployment because dirty marker remains."
else
  echo "❌ FAIL: preflight.sh failed to block deployment after STORAGE_ONLY rejections!" >&2
  cat "$TEST_DIR/preflight_mismatch.log" >&2
  exit 1
fi

# Now perform true reconciliation by restoring the MATCHING pair together (Full Restore of T1)
echo "Reconciling system by restoring matching DB + Storage pair together..."
FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" >"$TEST_DIR/full_matching_restore.log" 2>&1

if [ ! -f "$TEST_DIR/backups/.restore_state" ]; then
  echo "✔ PASS: .restore_state was cleanly cleared after restoring matching DB + Storage pair."
else
  echo "❌ FAIL: .restore_state was not cleaned up after restoring matching pair!" >&2
  exit 1
fi

# Verify preflight now passes with clean state
BACKUP_DIR="$TEST_DIR/backups" bash scripts/preflight.sh >"$TEST_DIR/preflight_clean.log" 2>&1 || true
if grep -q "Incomplete / dirty disaster recovery restore detected" "$TEST_DIR/preflight_clean.log"; then
  echo "❌ FAIL: preflight.sh still reported dirty restore state after clean recovery!" >&2
  exit 1
else
  echo "✔ PASS: preflight.sh passed with zero disaster recovery warnings."
fi

# Assert state of BOTH Database AND Storage after recovery
RECOVERED_MARKER=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
if [ "$RECOVERED_MARKER" = "T1_POINT_IN_TIME" ]; then
  echo "✔ PASS: Database state verified after recovery: marker is '$RECOVERED_MARKER'."
else
  echo "❌ FAIL: Unexpected database marker after recovery: $RECOVERED_MARKER" >&2
  exit 1
fi

MINIO_AFTER_RECOVERY=$(mc ls "riwaq_test_alias/riwaq-storage-bucket" | awk '{print $NF}' | sort)
EXPECTED_MINIO=$(printf "lesson_1.mp4\nreceipt_1.png\n" | sort)
if [ "$MINIO_AFTER_RECOVERY" = "$EXPECTED_MINIO" ]; then
  echo "✔ PASS: Storage state verified after recovery: exact matching objects present, partial objects purged."
else
  echo "❌ FAIL: Storage objects mismatch after recovery! Got: $MINIO_AFTER_RECOVERY" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 13: Failure of safety snapshot creation MUST ABORT before pg_restore
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 13: Failure of safety snapshot creation MUST abort before pg_restore ==="
# Set DB state with a precious marker
psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -c "
  DROP TABLE IF EXISTS dr_point_in_time;
  CREATE TABLE dr_point_in_time (id serial primary key, marker text);
  INSERT INTO dr_point_in_time (marker) VALUES ('PREVIOUS_DATA_MUST_NOT_BE_LOST');
" >/dev/null

# Create a mock pg_dump that fails
MOCK_PGDUMP_DIR="$TEST_DIR/mock_pgdump_fail"
mkdir -p "$MOCK_PGDUMP_DIR"
cat << 'EOF' > "$MOCK_PGDUMP_DIR/pg_dump"
#!/usr/bin/env bash
echo "pg_dump: error: disk full or permission denied while taking snapshot" >&2
exit 1
EOF
chmod +x "$MOCK_PGDUMP_DIR/pg_dump"

set +e
PATH="$MOCK_PGDUMP_DIR:$PATH" FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" \
POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$T1_DUMP" "$T1_STORAGE" 2>"$TEST_DIR/safety_fail.log"
STATUS_TEST13=$?
set -e

if [ "$STATUS_TEST13" -ne 0 ] && grep -q "A valid, verified safety snapshot is a MANDATORY prerequisite" "$TEST_DIR/safety_fail.log"; then
  echo "✔ PASS: restore.sh aborted (exit $STATUS_TEST13) when safety snapshot creation failed."
  DB_CHECK=$(psql -h 127.0.0.1 -p 5432 -U postgres -d riwaq_test -t -A -c "SELECT marker FROM dr_point_in_time;")
  if [ "$DB_CHECK" = "PREVIOUS_DATA_MUST_NOT_BE_LOST" ]; then
    echo "✔ PASS: Database was protected and remained unmodified when safety snapshot failed."
  else
    echo "❌ FAIL: Database was modified despite safety snapshot failure!" >&2
    exit 1
  fi
else
  echo "❌ FAIL: Expected safety snapshot failure, got status $STATUS_TEST13" >&2
  cat "$TEST_DIR/safety_fail.log" >&2
  exit 1
fi

# ----------------------------------------------------------------------------
# Test 14: Restoring from dump outside default backup dir writes state to canonical location
# ----------------------------------------------------------------------------
echo ""
echo "=== Test 14: Restoring from dump outside default backup dir uses unified state file ==="
EXTERNAL_DIR="$TEST_DIR/completely_external_dump_location"
mkdir -p "$EXTERNAL_DIR"
cp "$T1_DUMP" "$EXTERNAL_DIR/riwaq_external_20260101_100000.dump"
cp -r "$T1_STORAGE" "$EXTERNAL_DIR/storage_external_20260101_100000"

CANONICAL_BACKUP_DIR="$TEST_DIR/canonical_platform_backups"
mkdir -p "$CANONICAL_BACKUP_DIR"

# Run restore pointing to external dump, with failing mirror to inspect state file location
set +e
PATH="$MOCK_MC_DIR:$PATH" FORCE_RESTORE=true MINIO_PORT="$MINIO_PORT" \
BACKUP_DIR="$CANONICAL_BACKUP_DIR" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$EXTERNAL_DIR/riwaq_external_20260101_100000.dump" "$EXTERNAL_DIR/storage_external_20260101_100000" >/dev/null 2>&1
STATUS_TEST14=$?
set -e

# Assert state file is in CANONICAL_BACKUP_DIR and NOT in EXTERNAL_DIR!
if [ -f "$CANONICAL_BACKUP_DIR/.restore_state" ]; then
  echo "✔ PASS: .restore_state was written to canonical location: $CANONICAL_BACKUP_DIR/.restore_state"
else
  echo "❌ FAIL: .restore_state was not found in canonical location!" >&2
  exit 1
fi

if [ -f "$EXTERNAL_DIR/.restore_state" ]; then
  echo "❌ FAIL: .restore_state was incorrectly placed in external dump directory!" >&2
  exit 1
else
  echo "✔ PASS: .restore_state was NOT created in external dump directory."
fi

# Verify preflight finds it in the canonical location
BACKUP_DIR="$CANONICAL_BACKUP_DIR" bash scripts/preflight.sh >"$TEST_DIR/preflight_external.log" 2>&1 || true
if grep -q "Incomplete / dirty disaster recovery restore detected in $CANONICAL_BACKUP_DIR/.restore_state" "$TEST_DIR/preflight_external.log"; then
  echo "✔ PASS: preflight.sh successfully detected dirty state in canonical location from external dump."
else
  echo "❌ FAIL: preflight.sh did not find state in canonical location!" >&2
  cat "$TEST_DIR/preflight_external.log" >&2
  exit 1
fi

# Clean up canonical state via STORAGE_ONLY
FORCE_RESTORE=true STORAGE_ONLY=true MINIO_PORT="$MINIO_PORT" \
BACKUP_DIR="$CANONICAL_BACKUP_DIR" POSTGRES_USER=postgres POSTGRES_DB=riwaq_test \
bash scripts/restore.sh "$EXTERNAL_DIR/riwaq_external_20260101_100000.dump" "$EXTERNAL_DIR/storage_external_20260101_100000" >/dev/null

if [ ! -f "$CANONICAL_BACKUP_DIR/.restore_state" ]; then
  echo "✔ PASS: Canonical .restore_state cleanly cleared after STORAGE_ONLY recovery."
else
  echo "❌ FAIL: Canonical .restore_state was not cleaned up!" >&2
  exit 1
fi

echo ""
echo "=========================================================="
echo "✅ ALL DISASTER RECOVERY & BACKUP TESTS PASSED (14/14)"
echo "=========================================================="

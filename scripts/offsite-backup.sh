#!/usr/bin/env bash
# Opt-in: encrypt one matching DB/storage snapshot before any remote transfer.
set -euo pipefail
umask 077
if [ -z "${OFFSITE_DESTINATION:-}" ] && [ "${OFFSITE_LOCAL_ONLY:-false}" != true ]; then
  echo 'UNCONFIGURED: OFFSITE_DESTINATION is absent. No upload and no offsite redundancy.'
  exit 2
fi
DUMP="${1:-}"
NAME=$(basename "$DUMP")
[[ "$NAME" =~ ^riwaq_([0-9]{8}_[0-9]{6})\.dump$ ]] || { echo 'ERROR: Supply a timestamped backup.sh dump.' >&2; exit 1; }
TIMESTAMP="${BASH_REMATCH[1]}"
STORAGE="$(dirname "$DUMP")/storage_$TIMESTAMP"
[ -f "$DUMP" ] && [ -d "$STORAGE" ] && [ ! -L "$STORAGE" ] || { echo 'ERROR: Matching database/storage snapshot is missing.' >&2; exit 1; }
[[ "${OFFSITE_GPG_RECIPIENT:-}" =~ ^[A-Fa-f0-9]{40}([A-Fa-f0-9]{24})?$ ]] || { echo 'ERROR: OFFSITE_GPG_RECIPIENT must be the pinned full public-key fingerprint.' >&2; exit 1; }
command -v gpg >/dev/null
command -v python3 >/dev/null
[ -f "$DUMP.complete" ] && grep -qx 'CONSISTENCY=frozen' "$DUMP.complete" || { echo 'ERROR: Snapshot lacks successful frozen backup completion record; do not upload a partial/unfrozen backup.' >&2; exit 1; }
pg_restore --list "$DUMP" >/dev/null
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
OUTPUT_DIR="${OFFSITE_OUTPUT_DIR:-$(dirname "$DUMP")/encrypted}"
mkdir -p "$OUTPUT_DIR"
OUTPUT="$OUTPUT_DIR/riwaq_${TIMESTAMP}.tar.gpg"
[ ! -e "$OUTPUT" ] || { echo 'ERROR: Encrypted output already exists; refusing overwrite.' >&2; exit 1; }
# Refuse links so the archive contains only snapshot data, never another host path.
if [ -n "$(find "$STORAGE" -type l -print -quit)" ]; then echo 'ERROR: Storage snapshot contains symlinks.' >&2; exit 1; fi
cp "$DUMP" "$WORK/$NAME"
cp "$DUMP.complete" "$WORK/$NAME.complete"
cp -a "$STORAGE" "$WORK/storage_$TIMESTAMP"
python3 - "$WORK" <<'PY'
import hashlib,json,sys
from pathlib import Path
def sha256(path):
    digest=hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b''): digest.update(chunk)
    return digest.hexdigest()
root=Path(sys.argv[1]);files={}
for path in sorted(root.rglob('*')):
    if path.is_file(): files[str(path.relative_to(root))]=sha256(path)
(root/'manifest.json').write_text(json.dumps({'version':1,'sha256':files},indent=2))
PY
tar -C "$WORK" -cf - "$NAME" "storage_$TIMESTAMP" "$NAME.complete" manifest.json | gpg --batch --trust-model always --encrypt --recipient "$OFFSITE_GPG_RECIPIENT" --output "$WORK/encrypted.gpg"
mv "$WORK/encrypted.gpg" "$OUTPUT"
echo "Encrypted snapshot prepared: $OUTPUT"
if [ "${OFFSITE_LOCAL_ONLY:-false}" = true ]; then
  echo 'LOCAL ONLY: No upload performed; this does not provide offsite redundancy.'
  exit 0
fi
[[ "$OFFSITE_DESTINATION" =~ ^[A-Za-z0-9][A-Za-z0-9._/-]*$ ]] && [[ "$OFFSITE_DESTINATION" != *..* ]] || { echo 'ERROR: Use bucket/prefix as OFFSITE_DESTINATION.' >&2; exit 1; }
: "${OFFSITE_ENDPOINT:?Set the HTTPS S3-compatible endpoint}"
: "${OFFSITE_ACCESS_KEY:?Set separate destination access key}"
: "${OFFSITE_SECRET_KEY:?Set separate destination secret key}"
[[ "$OFFSITE_ENDPOINT" == https://* ]] || { echo 'ERROR: Remote endpoint must use HTTPS.' >&2; exit 1; }
export MC_CONFIG_DIR="$WORK/mc-config"
mkdir -p "$MC_CONFIG_DIR"
mc alias set offsite "$OFFSITE_ENDPOINT" "$OFFSITE_ACCESS_KEY" "$OFFSITE_SECRET_KEY" >/dev/null
REMOTE="offsite/$OFFSITE_DESTINATION/$(basename "$OUTPUT")"
mc cp "$OUTPUT" "$REMOTE"
# Confirm ciphertext bytes read back; decryption/restore drill remains separate.
mc cp "$REMOTE" "$WORK/roundtrip.gpg" >/dev/null
cmp "$OUTPUT" "$WORK/roundtrip.gpg"
echo 'Encrypted upload and ciphertext readback verified. Schedule an independent decrypt/restore drill before claiming recoverability.'

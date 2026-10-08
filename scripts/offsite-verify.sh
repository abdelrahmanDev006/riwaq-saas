#!/usr/bin/env bash
# Decrypt and verify locally. Does not overwrite a database or MinIO service.
set -euo pipefail
umask 077
ARCHIVE="${1:?Supply encrypted archive}"
DEST="${2:?Supply a new disposable extraction directory}"
[ ! -e "$DEST" ] || { echo 'ERROR: Extraction directory already exists.' >&2; exit 1; }
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
gpg --batch --decrypt --output "$WORK/snapshot.tar" "$ARCHIVE"
python3 - "$WORK/snapshot.tar" "$DEST" <<'PY'
import hashlib,json,sys,tarfile
from pathlib import Path
def sha256(path):
    digest=hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b''): digest.update(chunk)
    return digest.hexdigest()
archive,destination=sys.argv[1:];root=Path(destination)
with tarfile.open(archive) as tar:
    for item in tar.getmembers():
        path=Path(item.name)
        if path.is_absolute() or '..' in path.parts or not (item.isfile() or item.isdir()):
            raise SystemExit('ERROR: Unsafe archive member '+item.name)
    root.mkdir(mode=0o700)
    tar.extractall(root,filter='data')
manifest=json.loads((root/'manifest.json').read_text())
if manifest.get('version') != 1 or not manifest.get('sha256'): raise SystemExit('ERROR: Invalid manifest')
actual={str(path.relative_to(root)) for path in root.rglob('*') if path.is_file() and path!=root/'manifest.json'}
if actual!=set(manifest['sha256']): raise SystemExit('ERROR: Archive file inventory differs from manifest')
for name,expected in manifest['sha256'].items():
    if sha256(root/name)!=expected: raise SystemExit('ERROR: Hash mismatch '+name)
print('OK: Every decrypted snapshot file matches its SHA-256 manifest')
PY
DUMP=$(find "$DEST" -maxdepth 1 -name 'riwaq_*.dump' -type f)
[ -n "$DUMP" ] && [ "$(printf '%s\n' "$DUMP" | wc -l)" -eq 1 ]
pg_restore --list "$DUMP" >/dev/null
echo "OK: decrypted PostgreSQL archive is readable at $DEST. Run the isolated DB/MinIO restore drill to verify recovery."

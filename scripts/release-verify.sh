#!/usr/bin/env bash
# Verify exact checkout, both image labels, backend runtime and current image ID.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/compose-container.sh"
EXPECTED_COMMIT="${1:-$(git rev-parse HEAD)}"
HEALTH_URL="${2:-${HEALTH_URL:-}}"
[[ "$EXPECTED_COMMIT" =~ ^[a-f0-9]{40}$ ]] || { echo 'ERROR: Expected commit must be a full 40-character Git SHA.' >&2; exit 1; }
[[ "$HEALTH_URL" == https://* ]] || { echo 'ERROR: Supply HTTPS health URL as argument 2 or HEALTH_URL.' >&2; exit 1; }
for service in riwaq-backend riwaq-frontend; do
  id=$(compose_container "$service")
  image=$(docker inspect --format '{{.Image}}' "$id")
  commit=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
  [ "$commit" = "$EXPECTED_COMMIT" ] || { echo "ERROR: $service image commit differs from expected release." >&2; exit 1; }
  # The running image must also be the image currently selected for this service.
  configured_image=$(docker inspect --format '{{.Config.Image}}' "$id")
  current_image=$(docker image inspect --format '{{.Id}}' "$configured_image")
  [ "$image" = "$current_image" ] || { echo "ERROR: $service is running an older image; recreate and recheck." >&2; exit 1; }
  if [ "$service" = riwaq-backend ]; then
    build=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$image")
  fi
  echo "OK: $service image matches $EXPECTED_COMMIT"
done
health=$(curl --proto =https --proto-redir =https --fail --silent --show-error --max-time 10 "$HEALTH_URL")
printf '%s' "$health" | EXPECTED_COMMIT="$EXPECTED_COMMIT" EXPECTED_BUILD="$build" node -e '
let body=""; process.stdin.on("data",chunk=>body+=chunk); process.stdin.on("end",()=>{
  try { const value=JSON.parse(body); if(value.status!=="healthy" || value.release?.commit!==process.env.EXPECTED_COMMIT || value.release?.build!==process.env.EXPECTED_BUILD) throw Error("health/runtime/image metadata mismatch"); console.log("OK: healthy backend runtime matches release image metadata"); }
  catch(error) { console.error("ERROR: "+error.message); process.exit(1); }
});'

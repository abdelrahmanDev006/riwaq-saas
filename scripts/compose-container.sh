#!/usr/bin/env bash
# Resolve only this deployment's Compose project. Never select another project's
# identically labelled service. Reject scaled services where a single ID is needed.
compose_container() {
  local service="$1" mode="${2:-running}" ids
  command -v docker >/dev/null 2>&1 || return 1
  local options=(--status running)
  [ "$mode" != all ] || options=(--all)
  ids=$(docker compose --project-directory "${APP_DIR:-$PWD}" -f "${APP_DIR:-$PWD}/docker-compose.yml" ps "${options[@]}" -q "$service") || return 2
  [ -n "$ids" ] || return 1
  if [[ "$ids" == *$'\n'* ]]; then
    echo "ERROR: Compose service $service has multiple containers; refusing ambiguous operation." >&2
    return 2
  fi
  printf '%s\n' "$ids"
}

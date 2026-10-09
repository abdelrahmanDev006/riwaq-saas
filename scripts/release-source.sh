#!/usr/bin/env bash
# Materialize only the committed tree. stdout is the exact source revision.
set -euo pipefail
DESTINATION=${1:?Supply a new snapshot directory}
COMMIT=$(git rev-parse --verify HEAD)
# Include staged edits and every nonignored untracked file. Ignored runtime
# configuration is permitted in the checkout and excluded by git archive.
if [ -n "$(git status --porcelain --untracked-files=all)" ]; then
  echo 'ERROR: Uncommitted release inputs. Commit or remove tracked edits and nonignored untracked files before deploying.' >&2
  exit 1
fi
[ ! -e "$DESTINATION" ] || { echo 'ERROR: Release snapshot destination already exists.' >&2; exit 1; }
mkdir -p "$DESTINATION"
git archive --format=tar "$COMMIT" | tar -xf - -C "$DESTINATION"
printf '%s\n' "$COMMIT"

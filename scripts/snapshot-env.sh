#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ENV_ROOT=${ARENA_ENV_ROOT:-$ROOT}
[[ $ENV_ROOT == /* ]] || { echo "ARENA_ENV_ROOT must be an absolute path" >&2; exit 2; }
ENV=${1:?Usage: snapshot-env.sh env-codex|env-pi ROUND}
ROUND=${2:?round number, e.g. 01}
[[ $ENV == env-codex || $ENV == env-pi ]] || { echo "Unknown environment: $ENV" >&2; exit 2; }
[[ $ROUND =~ ^0[0-6]$ ]] || { echo "Round must be 00..06" >&2; exit 2; }
name=${ENV#env-}
[[ -d "$ENV_ROOT/$ENV" ]]
mkdir -p "$ROOT/results/patches"
node "$ROOT/scripts/lib/tree-hash.mjs" "$ENV_ROOT/$ENV" "$ROOT/results/snapshots/$name-round-$ROUND.json"
(
  cd "$ENV_ROOT/$ENV"
  {
    git diff --binary experiment-baseline
    git ls-files --others --exclude-standard -z | while IFS= read -r -d '' file; do
      git diff --binary --no-index -- /dev/null "$file" || [[ $? -eq 1 ]]
    done
  } > "$ROOT/results/patches/$name-round-$ROUND.patch"
  git status --short > "$ROOT/results/patches/$name-round-$ROUND.status.txt"
)
echo "Snapshot stored outside the examination directory."

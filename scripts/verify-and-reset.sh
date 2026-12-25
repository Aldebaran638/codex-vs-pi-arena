#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ENV_ROOT=${ARENA_ENV_ROOT:-$ROOT}
[[ $ENV_ROOT == /* ]] || { echo "ARENA_ENV_ROOT must be an absolute path" >&2; exit 2; }
ACTION=${1:-verify}
case "$ACTION" in
  verify)
    for name in codex pi; do
      [[ -d "$ENV_ROOT/env-$name" ]] || { echo "$ENV_ROOT/env-$name is missing; run scripts/init-envs.sh" >&2; exit 2; }
      [[ -f "$ROOT/results/snapshots/$name-baseline-full.json" ]] || { echo "Baseline manifest missing" >&2; exit 2; }
      node "$ROOT/scripts/lib/tree-hash.mjs" "$ENV_ROOT/env-$name" "$ROOT/results/snapshots/$name-current-full.json" --include-deps
      node "$ROOT/scripts/lib/compare-manifests.mjs" "$ROOT/results/snapshots/$name-baseline-full.json" "$ROOT/results/snapshots/$name-current-full.json"
    done
    node "$ROOT/scripts/lib/compare-manifests.mjs" "$ROOT/results/snapshots/codex-current-full.json" "$ROOT/results/snapshots/pi-current-full.json"
    echo "PASS: both trees still exactly match the clean baseline."
    ;;
  cross-check)
    for name in codex pi; do
      node "$ROOT/scripts/lib/tree-hash.mjs" "$ENV_ROOT/env-$name" "$ROOT/results/snapshots/$name-current-source.json"
    done
    node "$ROOT/scripts/lib/compare-manifests.mjs" "$ROOT/results/snapshots/codex-current-source.json" "$ROOT/results/snapshots/pi-current-source.json"
    ;;
  reset)
    exec "$ROOT/scripts/init-envs.sh"
    ;;
  *)
    echo "Usage: $0 [verify|cross-check|reset]" >&2
    echo "  verify      compare both complete trees (including dependencies) to their initial baseline" >&2
    echo "  cross-check compare current source trees to each other (expected to fail after agents diverge)" >&2
    echo "  reset       destructively recreate both isolated clean environments" >&2
    exit 2
    ;;
esac

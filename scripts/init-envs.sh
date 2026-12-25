#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
# shellcheck source=lib/fixture.sh
source "$ROOT/scripts/lib/fixture.sh"
load_fixture "$ROOT"
ENV_ROOT=${ARENA_ENV_ROOT:-$ROOT}
[[ $ENV_ROOT == /* ]] || { echo "ARENA_ENV_ROOT must be an absolute path" >&2; exit 2; }
mkdir -p "$ENV_ROOT"
[[ $ENV_ROOT == "$ROOT" ]] || chmod 700 "$ENV_ROOT"

[[ -f "$ROOT/fixtures/upstream-baseline.patch" ]] || { echo "Missing fixtures/upstream-baseline.patch" >&2; exit 2; }
command -v node >/dev/null && command -v npm >/dev/null && command -v git >/dev/null
[[ $(node -p 'process.versions.node.split(".")[0]') -eq $FIXTURE_NODE_MAJOR ]] || {
  echo "Node $FIXTURE_NODE_MAJOR.x is required (found $(node --version))." >&2; exit 2;
}

for name in codex pi; do
  env="$ENV_ROOT/env-$name"
  echo "==> Creating isolated $env"
  [[ ! -e "$env" ]] || rm -rf -- "$env"
  mkdir -p "$env" "$ROOT/.cache/npm-$name"
  git init -q "$env"
  git -C "$env" remote add origin "$FIXTURE_UPSTREAM_URL"
  git -C "$env" -c advice.detachedHead=false fetch -q --depth 1 origin "$FIXTURE_UPSTREAM_COMMIT"
  git -C "$env" -c advice.detachedHead=false checkout -q --detach FETCH_HEAD
  [[ $(git -C "$env" rev-parse HEAD) == "$FIXTURE_UPSTREAM_COMMIT" ]]
  git -C "$env" apply "$ROOT/fixtures/upstream-baseline.patch"
  cp "$ROOT/fixtures/AGENTS.md" "$env/AGENTS.md"
  mkdir -p "$env/review-candidate"
  cp "$ROOT/fixtures/review-candidate/"* "$env/review-candidate/"
  (
    cd "$env"
    npm_config_cache="$ROOT/.cache/npm-$name" npm ci --no-audit --no-fund
  )
  git -C "$env" config user.name 'Experiment Fixture'
  git -C "$env" config user.email 'fixture@localhost.invalid'
  git -C "$env" add -A
  GIT_AUTHOR_DATE='2026-01-01T00:00:00Z' GIT_COMMITTER_DATE='2026-01-01T00:00:00Z' \
    git -C "$env" commit -q -m "experiment baseline at $FIXTURE_UPSTREAM_COMMIT"
  git -C "$env" tag -f "$FIXTURE_BASELINE_REF" >/dev/null
  [[ $(git -C "$env" rev-parse HEAD^) == "$FIXTURE_UPSTREAM_COMMIT" ]]
  [[ ! -e "$env/.git/objects/info/alternates" ]] || { echo "Shared Git object store detected" >&2; exit 1; }
  node "$ROOT/scripts/lib/tree-hash.mjs" "$env" "$ROOT/results/snapshots/$name-baseline-full.json" --include-deps
  node "$ROOT/scripts/lib/tree-hash.mjs" "$env" "$ROOT/results/snapshots/$name-round-00.json"
done

node "$ROOT/scripts/lib/compare-manifests.mjs" \
  "$ROOT/results/snapshots/codex-baseline-full.json" "$ROOT/results/snapshots/pi-baseline-full.json"
echo "Both environments are ready and isolated."

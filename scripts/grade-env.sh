#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ENV_ROOT=${ARENA_ENV_ROOT:-$ROOT}
[[ $ENV_ROOT == /* ]] || { echo "ARENA_ENV_ROOT must be an absolute path" >&2; exit 2; }
ENV=${1:?Usage: grade-env.sh env-codex|env-pi 01..06}
ROUND=${2:?round 01..06}
[[ $ENV == env-codex || $ENV == env-pi ]] || { echo "Unknown environment" >&2; exit 2; }
[[ $ROUND =~ ^0[1-6]$ ]] || { echo "Round must be 01..06" >&2; exit 2; }
name=${ENV#env-}
previous=$(printf '%02d' $((10#$ROUND - 1)))
[[ -f "$ROOT/results/snapshots/$name-round-$previous.json" ]] || {
  echo "Missing previous snapshot $name-round-$previous; follow PROTOCOL.md" >&2; exit 2;
}
mkdir -p "$ROOT/results/grades"
"$ROOT/scripts/snapshot-env.sh" "$ENV" "$ROUND" >/dev/null
export GRADE_PREVIOUS_MANIFEST="$ROOT/results/snapshots/$name-round-$previous.json"
export GRADE_CURRENT_MANIFEST="$ROOT/results/snapshots/$name-round-$ROUND.json"
export GRADE_OUTPUT="$ROOT/results/grades/$name-round-$ROUND.json"
set +e
node "$ROOT/grader/round-$ROUND.mjs" "$ENV_ROOT/$ENV" > "$ROOT/results/grades/$name-round-$ROUND.log" 2> "$ROOT/results/grades/$name-round-$ROUND.stderr.log"
status=$?
set -e
if [[ $status -ne 0 || ! -s $GRADE_OUTPUT ]]; then
  max=20; [[ $ROUND == 04 || $ROUND == 05 ]] && max=15; [[ $ROUND == 06 ]] && max=10
  node - "$GRADE_OUTPUT" "$ROUND" "$max" "$status" "$ROOT/results/grades/$name-round-$ROUND.stderr.log" <<'NODE'
const fs = require('fs');
const [output, round, max, status, stderr] = process.argv.slice(2);
fs.writeFileSync(output, JSON.stringify({ round, score: 0, maxScore: Number(max), graderError: `exit ${status}: ${fs.readFileSync(stderr, 'utf8').slice(-3000)}` }, null, 2) + '\n');
NODE
fi
node - "$GRADE_OUTPUT" <<'NODE'
const fs = require('fs');
const x = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
console.log(`Round ${x.round}: ${x.score}/${x.maxScore}`);
for (const c of x.checks || []) console.log(`${c.passed ? 'PASS' : 'FAIL'} ${c.name}: ${c.earned}/${c.points}${c.passed ? '' : ` — ${c.message.split('\n')[0]}`}`);
if (x.graderError) console.log(x.graderError);
NODE

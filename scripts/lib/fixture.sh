#!/usr/bin/env bash
set -euo pipefail
load_fixture() {
  local root=$1
  command -v python3 >/dev/null || { echo "python3 is required" >&2; return 2; }
  eval "$(python3 - "$root/fixture.json" <<'PY'
import json, shlex, sys
with open(sys.argv[1], encoding='utf-8') as f:
    x = json.load(f)
for key, var in [('upstreamUrl','FIXTURE_UPSTREAM_URL'), ('upstreamCommit','FIXTURE_UPSTREAM_COMMIT'), ('nodeMajor','FIXTURE_NODE_MAJOR'), ('jestVersion','FIXTURE_JEST_VERSION'), ('baselineRef','FIXTURE_BASELINE_REF'), ('reviewCandidateSha256','FIXTURE_REVIEW_SHA256')]:
    print(f'{var}={shlex.quote(str(x[key]))}')
PY
)"
}

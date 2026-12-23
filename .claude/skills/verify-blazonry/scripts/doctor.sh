#!/usr/bin/env bash
# Read-only: is this verification instance worth driving? Usage: doctor.sh <run-id>. Exit 1 on any FAIL.
set -uo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$root"
run_id="${1:?usage: doctor.sh <run-id>}"
state=".verify/runs/$run_id/state.json"
[[ -f "$state" ]] || { echo "FAIL  no state file for run $run_id (already cleaned up?)"; exit 1; }
field() { node -e "console.log(JSON.parse(require('fs').readFileSync('$state','utf8'))['$1'])"; }
pid="$(field pid)"; port="$(field port)"; url="$(field url)"
bad=0
check() { if eval "$2"; then echo "PASS  $1"; else echo "FAIL  $1"; bad=1; fi; }

check "process $pid is alive and is our server" "ps -p $pid -o command= 2>/dev/null | grep -q '.output/server/index.mjs'"
check "port $port is listened on by pid $pid" "[[ \"\$(lsof -nP -iTCP:$port -sTCP:LISTEN -t 2>/dev/null | head -1)\" == \"$pid\" ]]"
check "GET /, /nl and /fr answer 200" "[[ \"\$(for p in / /nl /fr; do curl -s -o /dev/null -w '%{http_code}' $url\$p; done)\" == 200200200 ]]"
check "GET /login and /setup answer 200" "[[ \"\$(for p in /login /setup; do curl -s -o /dev/null -w '%{http_code}' $url\$p; done)\" == 200200 ]]"
check "GET /api/session answers with JSON" "curl -sf $url/api/session | grep -q setupNeeded"
check "the interview route refuses a visitor who is not signed in (401)" "[[ \"\$(curl -s -o /dev/null -w '%{http_code}' -X POST $url/api/projects/none/interview -H 'content-type: application/json' -d '{}')\" == 401 ]]"
check "the project list refuses a visitor who is not signed in (401)" "[[ \"\$(curl -s -o /dev/null -w '%{http_code}' $url/api/projects)\" == 401 ]]"
check "the data directory holds a database and a secret that only the owner of the process can read" "[[ -f \"\$(field dataDir)/blazonry.db\" && \"\$(stat -f %Lp \"\$(field dataDir)/secret.key\" 2>/dev/null || stat -c %a \"\$(field dataDir)/secret.key\")\" == 600 ]]"
check "the build is not older than the sources" "[[ -z \"\$(find app server i18n public scripts branding/brand.tokens.json nuxt.config.ts package.json pnpm-lock.yaml -type f -newer .output/server/index.mjs 2>/dev/null | head -1)\" ]]"
echo "info  model=$(field model) git=$(field gitSha) dirty-at-launch=$(field dirty) started=$(field startedAt)"
exit $bad

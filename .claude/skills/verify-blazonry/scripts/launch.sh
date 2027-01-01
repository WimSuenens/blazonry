#!/usr/bin/env bash
# Starts a built Blazonry server for verification on a free port, with the scripted model, an empty database of its own
# and a setup token of its own, and waits until it is usable. The marketing page is on; VERIFY_MARKETING=false turns it off.
# Usage: [VERIFY_MODEL=<provider/model>] [VERIFY_MARKETING=false] [VERIFY_ALLOW_PRIVATE=true] launch.sh [--no-build]   Prints RUN_ID=, URL= and STATE= lines.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$root"

if [[ "${1:-}" != "--no-build" ]]; then
  pnpm build > /dev/null 2>&1 || { echo "build failed: run 'pnpm build' to see why" >&2; exit 1; }
fi
[[ -f .output/server/index.mjs ]] || { echo "no .output/server/index.mjs: run without --no-build" >&2; exit 1; }

run_id="$(date +%Y%m%d-%H%M%S)-$$"
run_dir=".verify/runs/$run_id"
mkdir -p "$run_dir" ".verify/artifacts/$run_id"
port="$(node -e "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")"
# localhost, not the IP: a passkey needs a domain name as its relying party.
url="http://localhost:$port"
data_dir="$root/$run_dir/data"
setup_token="verify-$(node -e "console.log(require('crypto').randomBytes(9).toString('base64url'))")"
mkdir -p "$data_dir"

BLAZONRY_MODEL="${VERIFY_MODEL:-}" BLAZONRY_DATA_DIR="$data_dir" BLAZONRY_SETUP_TOKEN="$setup_token" NUXT_PUBLIC_MARKETING="${VERIFY_MARKETING:-true}" BLAZONRY_CONTEXT_ALLOW_PRIVATE="${VERIFY_ALLOW_PRIVATE:-}" PORT="$port" NITRO_HOST=127.0.0.1 nohup node .output/server/index.mjs > "$run_dir/server.log" 2>&1 &
pid=$!
disown

stop() { kill "$pid" 2>/dev/null || true; }

# Usable means the pages answer and the API is gated: the session route answers and the interview route refuses a visitor
# who is not signed in. A run of the interviewer itself needs a signed-in user: the journeys start one and prove it.
for _ in $(seq 1 60); do
  curl -sf "$url/api/session" > /dev/null 2>&1 && break
  kill -0 "$pid" 2>/dev/null || { echo "server exited early:" >&2; tail -20 "$run_dir/server.log" >&2; exit 1; }
  sleep 0.5
done
curl -sf "$url/api/session" > /dev/null 2>&1 || { echo "server never answered on $url" >&2; stop; tail -20 "$run_dir/server.log" >&2; exit 1; }
[[ "$(curl -s -o /dev/null -w '%{http_code}' "$url/login")" == 200 ]] || { echo "/login did not answer 200" >&2; stop; exit 1; }
[[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$url/api/projects/none/interview" -H 'content-type: application/json' -d '{}')" == 401 ]] || { echo "the interview route did not refuse a visitor who is not signed in" >&2; tail -20 "$run_dir/server.log" >&2; stop; exit 1; }

dirty=false; [[ -n "$(git status --porcelain -- app server i18n public scripts nuxt.config.ts package.json 2>/dev/null)" ]] && dirty=true
printf '{"runId":"%s","pid":%s,"port":%s,"url":"%s","model":"%s","dataDir":"%s","setupToken":"%s","gitSha":"%s","dirty":%s,"startedAt":"%s"}\n' \
  "$run_id" "$pid" "$port" "$url" "${VERIFY_MODEL:-scripted}" "$data_dir" "$setup_token" "$(git rev-parse --short HEAD 2>/dev/null || echo none)" "$dirty" "$(date -u +%FT%TZ)" > "$run_dir/state.json"
echo "RUN_ID=$run_id"
echo "URL=$url"
echo "STATE=$root/$run_dir/state.json"

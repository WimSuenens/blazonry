#!/usr/bin/env bash
# Starts a built Blazonry server for verification on a free port, with the scripted model and no state, and waits until
# it is usable. Usage: launch.sh [--no-build]   Prints RUN_ID=, URL= and STATE= lines.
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
url="http://127.0.0.1:$port"

BLAZONRY_MODEL= PORT="$port" NITRO_HOST=127.0.0.1 nohup node .output/server/index.mjs > "$run_dir/server.log" 2>&1 &
pid=$!
disown

stop() { kill "$pid" 2>/dev/null || true; }
smoke='{"threadId":"ready","runId":"ready","messages":[{"id":"m1","role":"user","content":"ready"}],"tools":[{"name":"ask_question","description":"x","parameters":{"type":"object","properties":{}}}]}'

for _ in $(seq 1 60); do
  curl -sf "$url/spike" > /dev/null 2>&1 && break
  kill -0 "$pid" 2>/dev/null || { echo "server exited early:" >&2; tail -20 "$run_dir/server.log" >&2; exit 1; }
  sleep 0.5
done
curl -sf "$url/spike" > /dev/null 2>&1 || { echo "server never answered on $url" >&2; stop; tail -20 "$run_dir/server.log" >&2; exit 1; }

# Usable means the agent answers, not only that the page loads: this is what failed in a traced build.
first="$(curl -s -m 20 -X POST "$url/api/agent" -H 'content-type: application/json' -H 'accept: text/event-stream' -d "$smoke" | head -c 400 || true)"
grep -q RUN_STARTED <<< "$first" || { echo "the agent route did not start a run:" >&2; echo "$first" >&2; tail -20 "$run_dir/server.log" >&2; stop; exit 1; }

dirty=false; [[ -n "$(git status --porcelain -- app server i18n public scripts nuxt.config.ts package.json 2>/dev/null)" ]] && dirty=true
printf '{"runId":"%s","pid":%s,"port":%s,"url":"%s","model":"scripted","gitSha":"%s","dirty":%s,"startedAt":"%s"}\n' \
  "$run_id" "$pid" "$port" "$url" "$(git rev-parse --short HEAD 2>/dev/null || echo none)" "$dirty" "$(date -u +%FT%TZ)" > "$run_dir/state.json"
echo "RUN_ID=$run_id"
echo "URL=$url"
echo "STATE=$root/$run_dir/state.json"

#!/usr/bin/env bash
# Stops the instance this run started (by its recorded pid, never by name) and removes its state. The proof artifacts
# stay in .verify/artifacts/<run-id>/, and the server log is copied there. Usage: cleanup.sh <run-id>
set -uo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$root"
run_id="${1:?usage: cleanup.sh <run-id>}"
run_dir=".verify/runs/$run_id"
[[ -d "$run_dir" ]] || { echo "nothing to clean for $run_id"; exit 0; }
if [[ -f "$run_dir/state.json" ]]; then
  pid="$(node -e "console.log(JSON.parse(require('fs').readFileSync('$run_dir/state.json','utf8')).pid)")"
  if ps -p "$pid" -o command= 2>/dev/null | grep -q '.output/server/index.mjs'; then
    kill "$pid" 2>/dev/null
    for _ in $(seq 1 20); do kill -0 "$pid" 2>/dev/null || break; sleep 0.25; done
    kill -0 "$pid" 2>/dev/null && kill -9 "$pid" 2>/dev/null
  fi
fi
mkdir -p ".verify/artifacts/$run_id"
cp "$run_dir/server.log" ".verify/artifacts/$run_id/server.log" 2>/dev/null
cp "$run_dir/state.json" ".verify/artifacts/$run_id/state.json" 2>/dev/null
rm -rf "$run_dir"
echo "cleaned $run_id; evidence: $root/.verify/artifacts/$run_id"

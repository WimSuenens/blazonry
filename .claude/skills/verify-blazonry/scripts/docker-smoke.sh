#!/usr/bin/env bash
# Builds the Docker image, runs it with one volume, drives the first journeys against the container, and proves the data
# survives a new container on the same volume. Removes what it made (container, volume, image) at the end, whatever happens.
# Usage: docker-smoke.sh [--no-build]   (--no-build reuses the image tagged blazonry:verify)
set -uo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$root"
command -v docker > /dev/null && docker info > /dev/null 2>&1 || { echo "docker is not running" >&2; exit 2; }

run_id="$(date +%Y%m%d-%H%M%S)-$$-docker"
run_dir=".verify/runs/$run_id"
out=".verify/artifacts/$run_id/docker"
mkdir -p "$run_dir" "$out"
name="blazonry-verify-$$"
volume="blazonry-verify-$$"
image="blazonry:verify"
log="$out/smoke.log"
fail=0
say() { echo "$*" | tee -a "$log"; }
check() { if eval "$2" >> "$log" 2>&1; then say "PASS  $1"; else say "FAIL  $1"; fail=1; fi; }

cleanup() {
  docker logs "$name" > "$out/container.log" 2>&1
  docker rm -f "$name" > /dev/null 2>&1
  docker volume rm "$volume" > /dev/null 2>&1
  [[ -n "${made_image:-}" ]] && docker rmi "$image" > /dev/null 2>&1
  rm -rf "$run_dir"
  say "cleaned $run_id; evidence: $root/$out"
}
trap cleanup EXIT

if [[ "${1:-}" != "--no-build" ]]; then
  docker build -t "$image" . > "$out/build.log" 2>&1 || { say "FAIL  the image did not build (see $out/build.log)"; exit 1; }
  made_image=1
fi
port="$(node -e "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")"
url="http://localhost:$port"
token="verify-$(node -e "console.log(require('crypto').randomBytes(9).toString('base64url'))")"
docker volume create "$volume" > /dev/null

start() {
  docker run -d --name "$name" -p "127.0.0.1:$port:3000" -v "$volume:/data" -e BLAZONRY_SETUP_TOKEN="$token" "$image" > /dev/null
  for _ in $(seq 1 90); do
    [[ "$(docker inspect -f '{{.State.Health.Status}}' "$name" 2>/dev/null)" == healthy ]] && return 0
    [[ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null)" == true ]] || return 1
    sleep 1
  done
  return 1
}

check "the container starts and reports healthy" "start"
check "/api/health answers {\"ok\":true}" "[[ \"\$(curl -s $url/api/health)\" == '{\"ok\":true}' ]]"
check "/ leads to /setup: no marketing page by default" "curl -s -o /dev/null -w '%{redirect_url}' $url/ | grep -q '/setup$'"
for path in /login /setup; do check "$path answers 200" "[[ \"\$(curl -s -o /dev/null -w '%{http_code}' $url$path)\" == 200 ]]"; done
check "the process does not run as root" "[[ \"\$(docker exec $name id -u)\" != 0 ]]"
check "the data is in the volume: database and secret" "docker exec $name sh -c 'test -f /data/blazonry.db && test -f /data/secret.key'"
check "every response carries the security headers" "curl -sI $url/login | grep -qi '^x-content-type-options: nosniff' && curl -sI $url/login | grep -qi '^x-frame-options: SAMEORIGIN'"
check "the footer offers the source" "curl -s $url/login | grep -q 'github.com/WimSuenens/blazonry'"
check "the interview route refuses a visitor" "[[ \"\$(curl -s -o /dev/null -w '%{http_code}' -X POST $url/api/projects/none/interview -H 'content-type: application/json' -d '{}')\" == 401 ]]"

# The journeys read the instance from a state file: the container is the instance.
printf '{"runId":"%s","pid":0,"port":%s,"url":"%s","model":"scripted","dataDir":"%s","setupToken":"%s","gitSha":"docker","dirty":false,"startedAt":"%s"}\n' \
  "$run_id" "$port" "$url" "docker:$volume" "$token" "$(date -u +%FT%TZ)" > "$run_dir/state.json"
for journey in onboarding projects export; do
  check "journey $journey passes against the container" "node .claude/skills/verify-blazonry/scripts/drive.mjs $run_id $journey"
done
check "the administrator exists, so /setup is closed" "[[ \"\$(curl -s -o /dev/null -w '%{http_code}' -X POST $url/api/setup/options -H 'content-type: application/json' -d '{\"name\":\"Eve\",\"email\":\"eve@example.org\",\"token\":\"$token\"}')\" =~ ^4 ]]"

# A new container on the same volume is the same installation.
docker rm -f "$name" > /dev/null 2>&1
check "a new container on the same volume starts healthy" "start"
check "it still has its administrator and its passkeys: /setup stays closed" "[[ \"\$(curl -s -o /dev/null -w '%{http_code}' -X POST $url/api/setup/options -H 'content-type: application/json' -d '{\"name\":\"Eve\",\"email\":\"eve@example.org\",\"token\":\"$token\"}')\" =~ ^4 ]]"
check "it announced no setup token again" "! docker logs $name 2>&1 | grep -q 'has no admin yet'"
check "the owner of the first journeys still signs in with their passkey, on the new container" "node .claude/skills/verify-blazonry/scripts/drive.mjs $run_id account"

# The administrator's way back: a file in the volume, a restart, one link in the log.
docker exec "$name" touch /data/recover-admin && docker restart "$name" > /dev/null
check "after the restart the container is healthy" "for i in \$(seq 1 60); do curl -sf $url/api/health && break; sleep 1; done"
link="$(docker logs "$name" 2>&1 | grep -o '/invite/[A-Za-z0-9_-]*' | tail -1)"
check "the log shows a recovery link and it is open" "[[ -n \"$link\" ]] && curl -s $url/api$link | grep -q '\"kind\":\"recovery\",.*\"role\":\"admin\"'"
check "the file is gone, so a restart makes no second link" "! docker exec $name test -e /data/recover-admin"

[[ $fail == 0 ]] && say "ALL PASSED" || say "SOMETHING FAILED"
exit $fail

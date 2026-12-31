#!/usr/bin/env bash
# Forced command for the dedicated GitHub Actions SSH key only.
set -euo pipefail
umask 077
if [[ ${SSH_ORIGINAL_COMMAND:-} == check ]]; then echo "AFace SSH OK"; exit 0; fi
if [[ ! ${SSH_ORIGINAL_COMMAND:-} =~ ^deploy\ (backend|ai-service|frontend)\ (sha-[0-9a-f]{40})\ ([1-9][0-9]{0,14})$ ]]; then
  echo 'Invalid deployment request' >&2
  exit 2
fi
service=${BASH_REMATCH[1]}
tag=${BASH_REMATCH[2]}
run=${BASH_REMATCH[3]}
cd /opt/aface
exec 9>.deploy.lock
flock -w 720 9

case "$service" in
  backend) key=BACKEND_TAG ;;
  ai-service) key=AI_TAG ;;
  frontend) key=FRONTEND_TAG ;;
esac
state=".last-run-$service"
if [[ -f $state ]] && (( run < $(cat "$state") )); then
  echo "Skipping superseded deployment for $service"
  exit 0
fi
# Never source .env in the root shell. Keep the previous release until healthy.
old=$(sed -n "s/^$key=//p" .env)
[[ $old =~ ^sha-[0-9a-f]{40}$ ]] || { echo "Expected one unquoted $key=sha-... in .env"; exit 1; }
compose() {
  local version=$1
  shift
  env "$key=$version" docker compose -f docker-compose.yml --env-file .env "$@"
}
activate() {
  compose "$1" up -d --no-deps --pull never --wait --wait-timeout 300 "$service" || return 1
  local id
  id=$(compose "$1" ps -q "$service") || return 1
  [[ -n "$id" && $(docker inspect -f '{{.State.Health.Status}}' "$id") == healthy ]]
}

compose "$tag" config --quiet
image=$(compose "$tag" config --format json |
  python3 -c 'import sys,json; print(json.load(sys.stdin)["services"][sys.argv[1]]["image"])' "$service")
[[ "$image" == "ghcr.io/trungduzi/aface-${service%-service}:$tag" ]] || {
  echo "Image mismatch for $service"; exit 1;
}
compose "$tag" pull "$service"
tmp=$(mktemp .env.deploy.XXXXXX)
rollback=0
cleanup() {
  local result=$?
  trap - EXIT HUP INT TERM
  rm -f "$tmp"
  if (( rollback )); then
    echo "Restoring $service $old. Database migrations remain applied." >&2
    (set -e; activate "$old") || echo 'Check rollback and database compatibility immediately' >&2
  fi
  exit "$result"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
sed "s/^$key=.*/$key=$tag/" .env > "$tmp"
rollback=1
activate "$tag"
mv "$tmp" .env
rollback=0
printf '%s\n' "$run" > "$state"
echo "Healthy: $service $tag"

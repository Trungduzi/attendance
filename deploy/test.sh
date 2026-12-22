#!/usr/bin/env bash
# Isolate the forced command in a disposable directory with a fake Docker CLI.
set -euo pipefail
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
sed 's|^cd /opt/aface$|cd "$TEST_ROOT"|' "$(dirname "$0")/deploy.sh" > "$dir/run"
cd "$dir"
export TEST_ROOT=$dir PATH="$dir:$PATH"
old=sha-$(printf '%040d' 1)
new=sha-$(printf '%040d' 2)
printf 'AI_TAG=%s\nBACKEND_TAG=%s\nKEEP=value\n' "$old" "$old" > .env
cp .env original
cat > docker <<'MOCK'
#!/usr/bin/env bash
set -eu
if [[ "$1" == inspect ]]; then echo healthy; exit 0; fi
shift 5
tag=${AI_TAG:-${BACKEND_TAG:-}}
case "$1" in
  config)
    if [[ "$2" == --format ]]; then
      printf '{"services":{"backend":{"image":"ghcr.io/trungduzi/aface-backend:%s"},"ai-service":{"image":"ghcr.io/trungduzi/aface-ai:%s"}}}\n' "$tag" "$tag"
    fi ;;
  pull) [[ -z ${FAIL_PULL:-} ]] ;;
  up)
    echo "${!#} $tag" >> trace
    [[ "$tag" != "${FAIL_TAG:-}" ]] ;;
  ps) echo container ;;
  *) exit 3 ;;
esac
MOCK
chmod +x docker
deploy() { SSH_ORIGINAL_COMMAND="$1" bash run; }
deploy check
if deploy "deploy postgres $new 4" || deploy "deploy backend $new 4; echo bad"; then exit 1; fi
if FAIL_PULL=1 deploy "deploy backend $new 1"; then exit 1; fi
[[ ! -e trace ]]
if FAIL_TAG=$new deploy "deploy backend $new 2"; then exit 1; fi
[[ $(tail -1 trace) == "backend $old" ]]
cmp original .env
deploy "deploy backend $new 4" & first=$!
deploy "deploy ai-service $new 3" & second=$!
wait "$first"
wait "$second"
deploy "deploy backend $old 3"
grep -qx "BACKEND_TAG=$new" .env
grep -qx "AI_TAG=$new" .env
grep -qx KEEP=value .env
[[ $(stat -c %a .env) == 600 ]]
echo 'Deployment tests passed'

#!/usr/bin/env bash
# Run migrations and exercise the packaged JAR against an empty, disposable DB.
set -euo pipefail

image=${1:-aface-backend:ci}
network=$(docker network create --internal "aface-ci-$$-$RANDOM")
db=""
api=""
cleanup() {
  if [[ -n "$api" ]]; then docker rm -fv "$api" >/dev/null || true; fi
  if [[ -n "$db" ]]; then docker rm -fv "$db" >/dev/null || true; fi
  docker network rm "$network" >/dev/null || true
}
trap cleanup EXIT

wait_for() {
  local id=$1
  shift
  for _ in {1..60}; do
    if docker exec "$id" "$@" >/dev/null 2>&1; then return 0; fi
    if [[ $(docker inspect --format '{{.State.Running}}' "$id") != true ]]; then break; fi
    sleep 2
  done
  docker logs --tail 100 "$id" >&2
  return 1
}

db=$(docker run -d --network "$network" --network-alias postgres \
  -e POSTGRES_USER=attendance -e POSTGRES_DB=attendance -e POSTGRES_PASSWORD=ci-only \
  ankane/pgvector:latest)
wait_for "$db" pg_isready -h 127.0.0.1 -U attendance -d attendance

api=$(docker run -d --network "$network" \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://postgres:5432/attendance \
  -e SPRING_DATASOURCE_USERNAME=attendance -e SPRING_DATASOURCE_PASSWORD=ci-only \
  -e APP_JWT_SECRET="$(openssl rand -hex 48)" -e APP_QR_SECRET="$(openssl rand -hex 48)" \
  "$image")
wait_for "$api" curl -fsS --max-time 3 http://localhost:8080/api/health
docker exec "$api" curl -fsS --max-time 3 http://localhost:8080/api/health

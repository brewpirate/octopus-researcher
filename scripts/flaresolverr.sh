#!/usr/bin/env bash
#
# Start / stop the local FlareSolverr container that tier-2 retrieval escalates to
# (src/mastra/lib/browser-fetch.ts, issue #44).
#
# WHY a script and not bare `docker compose`: FlareSolverr needs no generated
# config (unlike SearXNG), so `up` is mostly a thin wrapper — its value is the
# readiness probe. FlareSolverr launches a Chromium on boot and is NOT ready the
# instant the port opens; the probe polls its status endpoint until it reports
# "FlareSolverr is ready!" so `up` only returns once tier-2 can actually be used.
#
# Like scripts/searxng.sh (and unlike scripts/dev.sh), this is a persistent
# service: `up` starts it detached and it stays up across research runs until an
# explicit `down`.
set -uo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

# --- Named configuration (no magic values). ---
COMPOSE_FILE="$PROJECT_DIR/docker/flaresolverr/compose.yaml"
# Host port the instance is published on. Default 8191 matches the url in
# config.defaults.toml [fetch.flaresolverr]. Override with FLARESOLVERR_PORT.
FLARESOLVERR_PORT="${FLARESOLVERR_PORT:-8191}"
READINESS_TIMEOUT_SECONDS=60
READINESS_POLL_INTERVAL_SECONDS=2

# FlareSolverr's status endpoint returns a JSON body containing this exact string
# once its Chromium has launched and it can accept solve requests.
READINESS_MARKER='FlareSolverr is ready!'
STATUS_URL="http://localhost:${FLARESOLVERR_PORT}/"

require_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "error: docker is not installed or not on PATH" >&2
    exit 1
  fi
  if ! docker compose version >/dev/null 2>&1; then
    echo "error: 'docker compose' is unavailable (need Docker Compose v2+)" >&2
    exit 1
  fi
}

wait_until_ready() {
  # Poll the status endpoint until it reports readiness. A 200 alone is not enough
  # — FlareSolverr answers before Chromium is up, so we match the ready marker.
  local deadline=$(( SECONDS + READINESS_TIMEOUT_SECONDS ))
  until curl -fsS "$STATUS_URL" 2>/dev/null | grep -q "$READINESS_MARKER"; do
    if (( SECONDS >= deadline )); then
      echo "error: FlareSolverr did not report ready within ${READINESS_TIMEOUT_SECONDS}s" >&2
      echo "--- recent container logs ---" >&2
      docker compose -f "$COMPOSE_FILE" logs --tail 40 >&2 || true
      exit 1
    fi
    sleep "$READINESS_POLL_INTERVAL_SECONDS"
  done
}

command_up() {
  require_docker
  export FLARESOLVERR_PORT
  echo "starting FlareSolverr on http://localhost:${FLARESOLVERR_PORT} ..."
  if ! docker compose -f "$COMPOSE_FILE" up -d; then
    echo "error: 'docker compose up' failed (is port ${FLARESOLVERR_PORT} already in use?)" >&2
    exit 1
  fi
  wait_until_ready
  echo "FlareSolverr is ready — tier-2 retrieval can now solve Cloudflare challenges."
  echo "To enable tier-2, set in config.local.toml:"
  echo "  [fetch.flaresolverr]"
  echo "  enabled = true"
  echo "  url     = \"http://localhost:${FLARESOLVERR_PORT}\""
}

command_down() {
  require_docker
  export FLARESOLVERR_PORT
  echo "stopping FlareSolverr ..."
  docker compose -f "$COMPOSE_FILE" down
}

subcommand="${1:-}"
case "$subcommand" in
  up) command_up ;;
  down) command_down ;;
  *)
    echo "usage: scripts/flaresolverr.sh <up|down>" >&2
    exit 2
    ;;
esac

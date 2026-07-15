#!/usr/bin/env bash
#
# Start / stop the local SearXNG container that the `searxng` search provider
# queries (src/mastra/lib/search-providers/searxng.ts).
#
# WHY a script and not bare `docker compose`: three things must happen before the
# container is usable, and none belong in the committed compose file:
#   1. The mutable config+secret live under the app's dataHome (ADR 0019), NOT the
#      repo. This script computes that path and passes it in as SEARXNG_CONFIG_DIR.
#   2. SearXNG refuses to boot on the placeholder secret_key, so we generate a real
#      one locally on first run — a secret must never be committed.
#   3. Two silent-failure traps only show up at runtime: the JSON format must be
#      enabled (else 403) and the rate limiter must be off (else it throttles the
#      agent's JSON bursts). The readiness probe below proves BOTH are correct by
#      firing several rapid JSON queries — a single query passes even when the
#      limiter is on, so one probe would hide the bug.
#
# Unlike scripts/dev.sh (which traps signals to reap a CLI-scoped server), SearXNG
# is a persistent service: `up` starts it detached and it stays up across research
# runs until an explicit `down`.
set -uo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

# --- Named configuration (no magic values). ---
COMPOSE_FILE="$PROJECT_DIR/docker/searxng/compose.yaml"
SETTINGS_TEMPLATE="$PROJECT_DIR/docker/searxng/settings.yml"
SECRET_KEY_PLACEHOLDER="PLACEHOLDER_REPLACED_AT_RUNTIME"
# Host port the instance is published on. Default 8888 matches the baseUrl in
# config.local.toml and the example in searxng.ts. Override with SEARXNG_PORT.
SEARXNG_PORT="${SEARXNG_PORT:-8888}"
# dataHome default mirrors config.defaults.toml [paths].dataHome. DEEP_RESEARCH_HOME
# overrides it, same as the app (README "Configuration"). Kept in sync by hand —
# bash cannot read the TOML the app parses.
DATA_HOME="${DEEP_RESEARCH_HOME:-$HOME/.deep-research-ts}"
CONFIG_DIR="$DATA_HOME/searxng"
READINESS_TIMEOUT_SECONDS=60
READINESS_POLL_INTERVAL_SECONDS=2
LIMITER_PROBE_QUERY_COUNT=5

PROBE_URL="http://localhost:${SEARXNG_PORT}/search?q=deep+research+readiness+probe&format=json"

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

ensure_settings() {
  # First run only: seed the live settings from the template and inject a secret.
  # Idempotent — an existing settings.yml (with its already-generated secret) is
  # left untouched, so `down` then `up` reuses the same instance identity.
  if [ -f "$CONFIG_DIR/settings.yml" ]; then
    return
  fi
  echo "seeding SearXNG settings at $CONFIG_DIR/settings.yml"
  mkdir -p "$CONFIG_DIR"
  cp "$SETTINGS_TEMPLATE" "$CONFIG_DIR/settings.yml"
  local generated_secret
  generated_secret="$(openssl rand -hex 32)"
  # hex output has no '/' so it is safe as a sed replacement literal.
  sed -i "s/${SECRET_KEY_PLACEHOLDER}/${generated_secret}/" "$CONFIG_DIR/settings.yml"
}

wait_until_ready() {
  # Poll the JSON endpoint until it answers (covers the cold-boot delay). A 200
  # here already proves the JSON format is enabled (trap #1).
  local deadline=$(( SECONDS + READINESS_TIMEOUT_SECONDS ))
  until curl -fsS "$PROBE_URL" >/dev/null 2>&1; do
    if (( SECONDS >= deadline )); then
      echo "error: SearXNG did not answer JSON within ${READINESS_TIMEOUT_SECONDS}s" >&2
      echo "--- recent container logs ---" >&2
      docker compose -f "$COMPOSE_FILE" logs --tail 40 >&2 || true
      exit 1
    fi
    sleep "$READINESS_POLL_INTERVAL_SECONDS"
  done

  # Fire several rapid queries: if the limiter is on (trap #2) it starts blocking
  # around request 2-3, so a burst catches what a single query cannot.
  for attempt in $(seq 1 "$LIMITER_PROBE_QUERY_COUNT"); do
    if ! curl -fsS "$PROBE_URL" >/dev/null 2>&1; then
      echo "error: rapid JSON query ${attempt}/${LIMITER_PROBE_QUERY_COUNT} failed —" >&2
      echo "       the rate limiter is likely still enabled (server.limiter must be false)" >&2
      exit 1
    fi
  done
}

command_up() {
  require_docker
  ensure_settings
  export SEARXNG_CONFIG_DIR="$CONFIG_DIR"
  export SEARXNG_PORT
  echo "starting SearXNG on http://localhost:${SEARXNG_PORT} ..."
  if ! docker compose -f "$COMPOSE_FILE" up -d; then
    echo "error: 'docker compose up' failed (is port ${SEARXNG_PORT} already in use?)" >&2
    exit 1
  fi
  wait_until_ready
  echo "SearXNG is ready — JSON API + limiter-off verified."
  echo "Config wiring (already set in config.local.toml):"
  echo "  [search.providers.searxng]"
  echo "  baseUrl = \"http://localhost:${SEARXNG_PORT}\""
}

command_down() {
  require_docker
  export SEARXNG_CONFIG_DIR="$CONFIG_DIR"
  export SEARXNG_PORT
  echo "stopping SearXNG ..."
  docker compose -f "$COMPOSE_FILE" down
}

subcommand="${1:-}"
case "$subcommand" in
  up) command_up ;;
  down) command_down ;;
  *)
    echo "usage: scripts/searxng.sh <up|down>" >&2
    exit 2
    ;;
esac

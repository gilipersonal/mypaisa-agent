#!/usr/bin/env bash
# The backend's gates (MA-24), in one place, run inside backend/: the jira-flow gate, CI's Backend job and a person run the same thing.
#   scripts/backend_gates.sh            # every gate
#   scripts/backend_gates.sh --offline  # every gate but the dependency audit, which needs the network
set -euo pipefail
cd "$(dirname "$0")/../backend"

step() { printf '\n== %s\n' "$1"; }

# One EXIT trap for everything the gate leaves behind: the audit's requirements file, and DynamoDB Local when the gate
# started it (never when it was already answering: that one is someone else's).
compose_file=../scripts/local/compose.yaml
req="" started_ddb=""
cleanup() {
  if [[ -n "$req" ]]; then rm -f "$req"; fi
  if [[ -n "$started_ddb" ]]; then
    echo "stopping DynamoDB Local, which the gate started"
    docker compose -f "$compose_file" stop ddb >/dev/null || echo "could not stop DynamoDB Local" >&2
  fi
}
trap cleanup EXIT

step "lock: uv.lock matches pyproject.toml"
uv lock --check
step "lint: ruff, the local stack included"
uv run ruff check . ../scripts/local
step "format: ruff format (Black-compatible)"
uv run ruff format --check . ../scripts/local
step "types: pyright strict"
uv run pyright
step "layers: api -> services -> repositories -> domain"
uv run lint-imports
step "DynamoDB Local: answering at 127.0.0.1:8000, on household-v5's database (MA-387)"
# The integration tests need AWS's own DynamoDB Local. CI gives it as a service container; on the laptop the local
# stack's ddb is started if it is not answering, and stopped again on exit only if this gate started it. With no Docker
# the gate fails, it never skips. It refuses the owner's own database, first: the tests make scratch tables, and nothing
# of an agent's run touches his figures. The owner's database is up when a running container, of any compose project,
# mounts his volume; `docker ps` must itself succeed, or the gate fails closed, and its lines are counted, never
# `| grep -q` under pipefail, which can pass on a broken pipe (lesson 49).
listed=$(docker ps --filter volume=mypaisa-local-ddb-owner --format 'container {{.ID}}') ||
  { echo "docker ps failed: cannot tell whether the owner's database is up; start Docker Desktop" >&2; exit 1; }
owner_containers=$(printf '%s\n' "$listed" | grep -c '^container ' || true)
if [[ "${owner_containers:-0}" -gt 0 ]]; then
  echo "the owner's own database is up: stop it (scripts/local/stack.sh down) and run the gates on household-v5's" >&2
  exit 1
fi
ddb_up() { (exec 3<>/dev/tcp/127.0.0.1/8000) 2>/dev/null; }
if ! ddb_up; then
  started_ddb=1 # set first, so a start that fails half way is still stopped
  MYPAISA_DB_VOLUME=mypaisa-local-ddb-v5 docker compose -f "$compose_file" up -d --wait ddb
fi
step "tests: pytest, branch coverage at least 90%"
uv run pytest --cov --cov-fail-under=90
if [[ "${1:-}" != "--offline" ]]; then
  step "dependencies: pip-audit --strict on every pinned package in uv.lock, by hash"
  req=$(mktemp)
  uv export --frozen --no-emit-project --format requirements-txt --output-file "$req" --quiet
  uv run pip-audit --strict --disable-pip --require-hashes --progress-spinner off -r "$req"
fi
printf '\nbackend gates: all passed\n'

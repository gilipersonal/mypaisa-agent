#!/usr/bin/env bash
# The backend's gates (MA-24), in one place, run inside backend/: the jira-flow gate, CI's Backend job and a person run the same thing.
#   scripts/backend_gates.sh            # every gate
#   scripts/backend_gates.sh --offline  # every gate but the dependency audit, which needs the network
set -euo pipefail
cd "$(dirname "$0")/../backend"

step() { printf '\n== %s\n' "$1"; }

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
# stack's ddb is started if it is not up. With no Docker the gate fails, it never skips. It refuses the owner's own
# database: the tests make scratch tables, and nothing of an agent's run touches his figures.
ddb_up() { (exec 3<>/dev/tcp/127.0.0.1/8000) 2>/dev/null; }
if ! ddb_up; then
  docker info >/dev/null 2>&1 || { echo "DynamoDB Local is not running and Docker is not available: start Docker Desktop" >&2; exit 1; }
  docker compose -f ../scripts/local/compose.yaml up -d --wait ddb
fi
# Counted, never `| grep -q` under pipefail, which can pass on a broken pipe (lesson 49).
owner_mounts=$(docker inspect mypaisa-local-ddb-1 --format '{{range .Mounts}}{{.Name}} {{end}}' 2>/dev/null | grep -c mypaisa-local-ddb-owner || true)
if [[ "${owner_mounts:-0}" -gt 0 ]]; then
  echo "the owner's own database is up: run scripts/local/stack.sh up (household-v5) before the gates" >&2
  exit 1
fi
step "tests: pytest, branch coverage at least 90%"
uv run pytest --cov --cov-fail-under=90
if [[ "${1:-}" != "--offline" ]]; then
  step "dependencies: pip-audit --strict on every pinned package in uv.lock, by hash"
  req=$(mktemp)
  trap 'rm -f "$req"' EXIT
  uv export --frozen --no-emit-project --format requirements-txt --output-file "$req" --quiet
  uv run pip-audit --strict --disable-pip --require-hashes --progress-spinner off -r "$req"
fi
printf '\nbackend gates: all passed\n'

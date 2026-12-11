#!/usr/bin/env bash
# The seed (MA-110, ARCHITECTURE §17.1): a household-v5 figure set written into a household through the write
# service, as the system (system:migration), with an audit row for every write. Writes only what is missing and never
# rewrites, so a second run writes nothing; a reseed of the local stack is stack.sh reset, up, then seed.
#
#   scripts/seed.sh local   into DynamoDB Local at MYPAISA_DYNAMODB_ENDPOINT (stack.sh seed sets it): household-v5,
#                           or, with MYPAISA_SEED_FILE, the owner's own file (stack.sh seed --owner: the owner alone)
#   scripts/seed.sh dev     household-v5, as committed, into AWS dev's table mypaisa-dev-core; never the owner's file
#
# prod is never seeded. Exit 0: seeded, or nothing left to do; 1: the file refused, a conflict with what is stored or
# a failed check after writing; 2: a refusal here or in the seed's guards (backend/src/mypaisa_agent/seed/guards.py),
# with nothing read or written. The owner's figures, like stack.sh's --owner, are refused inside Claude Code and its
# agents and go only into his own database, while it is up; household-v5 never goes into his.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/.." && pwd)"
v5="$repo/docs/design/figures/household-v5.json"
owner_volume=mypaisa-local-ddb-owner

die() { printf 'seed: %s\n' "$1" >&2; exit "${2:-2}"; }

usage() { sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; }

under_claude() { [[ -n "${CLAUDECODE:-}" || -n "${CLAUDE_CODE_ENTRYPOINT:-}" ]]; }

interactive() { [[ -t 0 && -t 1 ]]; }

owner_up() {
  # The owner's database is up when a running container, of any compose project, mounts his volume: the same test as
  # stack.sh's and the integration tests' conftest. `docker ps` must itself succeed, or this fails closed; each
  # container is a line starting "container ", counted, never `| grep -q` under pipefail (lesson 49).
  local listed n
  listed=$(docker ps --filter "volume=$owner_volume" --format 'container {{.ID}}') ||
    die "docker ps failed: cannot tell whether the owner's database is up"
  n=$(printf '%s\n' "$listed" | grep -c '^container ' || true)
  [[ "${n:-0}" -gt 0 ]]
}

target="${1:-}"
[[ $# -le 1 ]] || usage
case "$target" in
  local)
    [[ -n "${MYPAISA_DYNAMODB_ENDPOINT:-}" ]] ||
      die "local needs MYPAISA_DYNAMODB_ENDPOINT, DynamoDB Local's address: run stack.sh seed"
    if [[ -n "${MYPAISA_SEED_FILE:-}" ]]; then
      if under_claude; then die "the owner's figures are his alone: refused inside Claude Code and its agents"; fi
      interactive || die "the owner's figures are seeded only from an interactive terminal"
      owner_up || die "the owner's database is not up: his figures go only into his own (stack.sh up --owner)"
      file="$MYPAISA_SEED_FILE"
    else
      if owner_up; then
        die "the owner's own database is up: household-v5 goes only into household-v5's (stack.sh down, then stack.sh up)"
      fi
      file="$v5"
    fi
    export MYPAISA_ENVIRONMENT=local MYPAISA_SEED_ENTRY=seed.sh
    exec uv run --directory "$repo/backend" python -m mypaisa_agent.seed --target local --file "$file"
    ;;
  dev)
    [[ -z "${MYPAISA_SEED_FILE+set}" ]] || die "dev is seeded with household-v5 alone: unset MYPAISA_SEED_FILE"
    [[ -z "${MYPAISA_DYNAMODB_ENDPOINT+set}" ]] ||
      die "dev writes to AWS's own DynamoDB: unset MYPAISA_DYNAMODB_ENDPOINT"
    git -C "$repo" diff --quiet HEAD -- docs/design/figures/household-v5.json ||
      die "docs/design/figures/household-v5.json is not as committed: dev is seeded only with the committed file"
    export MYPAISA_ENVIRONMENT=dev MYPAISA_SEED_ENTRY=seed.sh
    exec uv run --directory "$repo/backend" python -m mypaisa_agent.seed --target dev --file "$v5"
    ;;
  *) usage ;;
esac

#!/usr/bin/env bash
# The local stack in Docker (MA-387, ARCHITECTURE §17.1). One compose file, scripts/local/compose.yaml.
#
#   scripts/local/stack.sh up [--images]   start every service on household-v5's database and wait for them
#   scripts/local/stack.sh up --owner      the same on the owner's own database (the owner alone, never an agent)
#   scripts/local/stack.sh down            stop the stack; the databases stay in their volumes
#   scripts/local/stack.sh reset [--owner] stop it and empty that database
#   scripts/local/stack.sh seed [--owner]  load household-v5, or the owner's own figures from his git-ignored file
#   scripts/local/stack.sh check           every service answers, and the table, queues and bucket are there
#   scripts/local/stack.sh ps | logs [service]
#
# The owner's database (Arun, 10 Dec 2026: "My real file, laptop only") is its own volume, mypaisa-local-ddb-owner.
# Every --owner action refuses to run under Claude Code or a crew agent (CLAUDECODE is set there), and `check` and the
# backend gate refuse while that volume is up; agents, tests and CI use the household-v5 volume alone. This keeps an
# agent from stumbling onto his figures; it is not a wall against a process that sets out to read them: while his
# database is up, anything on this machine can reach 127.0.0.1:8000 (docs/security/threat-model.md, A12).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
compose=(docker compose -f "$here/compose.yaml")
v5_volume=mypaisa-local-ddb-v5
owner_volume=mypaisa-local-ddb-owner
owner_file="$repo/.local/household-local.json"

die() { printf 'stack: %s\n' "$1" >&2; exit "${2:-1}"; }

need_docker() {
  docker info >/dev/null 2>&1 || die "Docker is not running: start Docker Desktop, then run this again"
}

owner_only() {
  # The owner's figures are his alone: refused under Claude Code and every crew agent, which set CLAUDECODE.
  if [[ -n "${CLAUDECODE:-}" || -n "${CLAUDE_CODE_ENTRYPOINT:-}" ]]; then
    die "--owner is the owner's alone: it is refused inside Claude Code and its agents" 2
  fi
}

volume_for() { if [[ "${1:-}" == "--owner" ]]; then echo "$owner_volume"; else echo "$v5_volume"; fi; }

owner_up() {
  # The owner's database is up when a running container, of any compose project, mounts his volume. `docker ps` must
  # itself succeed, or this fails closed; each container it lists is a line starting "container ", counted, never
  # `| grep -q` under pipefail, which can pass on a broken pipe (lesson 49).
  local listed n
  listed=$(docker ps --filter "volume=$owner_volume" --format 'container {{.ID}}') ||
    die "docker ps failed: cannot tell whether the owner's database is up"
  n=$(printf '%s\n' "$listed" | grep -c '^container ' || true)
  [[ "${n:-0}" -gt 0 ]]
}

interactive() { [[ -t 0 && -t 1 ]]; }

cmd="${1:-}"
shift || true
case "$cmd" in
  up)
    need_docker
    owner="" profiles=()
    for a in "$@"; do
      case "$a" in
        --owner) owner_only; owner="--owner" ;;
        --images) profiles=(--profile images) ;;
        *) die "up takes --owner or --images, not $a" ;;
      esac
    done
    export MYPAISA_DB_VOLUME
    MYPAISA_DB_VOLUME="$(volume_for "$owner")"
    "${compose[@]}" ${profiles[@]+"${profiles[@]}"} up -d --build --wait --wait-timeout 180
    printf '\nlocal stack up on %s: api http://127.0.0.1:8787, traces http://127.0.0.1:16686\n' "$MYPAISA_DB_VOLUME"
    ;;
  down)
    need_docker
    "${compose[@]}" --profile images down
    ;;
  reset)
    if [[ $# -gt 1 || ( $# -eq 1 && "$1" != "--owner" ) ]]; then die "reset takes --owner or nothing, not $*" 2; fi
    need_docker
    if [[ "${1:-}" == "--owner" ]]; then owner_only; fi
    volume="$(volume_for "${1:-}")"
    "${compose[@]}" --profile images down
    if ! failed=$(docker volume rm "$volume" 2>&1 >/dev/null); then
      # A volume never made is already empty; any other failure (in use, the daemon gone) is said, never swallowed.
      [[ "$failed" == *[Nn]"o such volume"* ]] || die "could not empty $volume: $failed"
    fi
    printf 'emptied %s; run stack.sh up%s, then stack.sh seed%s\n' "$volume" "${1:+ $1}" "${1:+ $1}"
    ;;
  seed)
    if [[ $# -gt 1 || ( $# -eq 1 && "$1" != "--owner" ) ]]; then die "seed takes --owner or nothing, not $*" 2; fi
    need_docker
    if [[ "${1:-}" == "--owner" ]]; then
      # His figures go only into his own database, up already: never into household-v5's, which agents and tests use.
      owner_up || die "the owner's database is not up: run stack.sh up --owner first"
      owner_only
      interactive || die "seed --owner runs only from an interactive terminal" 2
      [[ -f "$owner_file" ]] || die "no $owner_file: make it with python3 -I docs/design/figures/household_v5.py overlay"
    elif owner_up; then
      die "the owner's own database is up: seed loads household-v5 into household-v5's (stack.sh down, then stack.sh up)"
    fi
    # The household is written through the write service, with its audit rows, by MA-110's seed; it needs MA-27's
    # records first. Until then there is nothing to load, and this says so rather than writing a shape that would
    # have to be thrown away.
    [[ -x "$repo/scripts/seed.sh" ]] || die "the seed arrives with MA-110 (it needs MA-27's records); nothing loaded" 3
    if [[ "${1:-}" == "--owner" ]]; then
      MYPAISA_SEED_FILE="$owner_file" MYPAISA_DYNAMODB_ENDPOINT=http://127.0.0.1:8000 "$repo/scripts/seed.sh" local
    else
      MYPAISA_DYNAMODB_ENDPOINT=http://127.0.0.1:8000 "$repo/scripts/seed.sh" local
    fi
    ;;
  check)
    need_docker
    if owner_up; then
      die "the owner's own database is up: check runs on household-v5's (stack.sh up) and writes to it"
    fi
    uv run --directory "$repo/backend" python "$here/stack_check.py"
    ;;
  ps) need_docker; "${compose[@]}" ps ;;
  logs) need_docker; "${compose[@]}" logs --tail 200 "$@" ;;
  *) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac

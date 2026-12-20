#!/usr/bin/env bash
# The local stack in Docker (MA-387, ARCHITECTURE §17.1): scripts/local/compose.yaml, and compose.live.yaml for --live.
#
#   scripts/local/stack.sh up [--images]     household-v5's database, sign-in in stub mode (tests, agents, QA)
#   scripts/local/stack.sh up --cognito [--live]   household-v5's database, sign-in in Cognito mode (the owner alone)
#   scripts/local/stack.sh up --owner [--live]     the owner's own database, in Cognito mode (the owner alone)
#   scripts/local/stack.sh auth              fresh credentials for the api in Cognito mode, live if it was (the owner alone)
#   scripts/local/stack.sh claim [--owner] <member-id> [--email <address>]   a claim link (the owner alone)
#   scripts/local/stack.sh down              stop the stack; the databases stay in their volumes
#   scripts/local/stack.sh reset [--owner]   stop it and empty that database
#   scripts/local/stack.sh seed [--owner]    load household-v5, or the owner's own figures from his git-ignored file
#   scripts/local/stack.sh check             every service answers, and the table, queues and bucket are there
#   scripts/local/stack.sh ps | logs [service]
#
# Sign-in (MA-417, docs/backend/auth-design.md §6.1 to §6.5). Plain `up` is stub mode: no Cognito, and no AWS
# credential anywhere: it refuses while the environment holds one (AWS_ACCESS_KEY_ID, AWS_PROFILE and the rest, named,
# never shown), and while the owner's database is up. `--cognito` and `--owner` are Cognito mode, from the owner's own
# terminal alone: they take the local api role's credentials for an hour (`aws configure export-credentials --profile
# mypaisa-local-api`, which asks for his MFA code) into the api container's environment only, never shown or written
# by this script. `claim` makes a member's single-use sign-in link through scripts/seed.sh claim local, only on the
# database that is up and only in Cognito mode.
#
# Live mode (MA-448): `--live` beside `--cognito` or `--owner` adds compose.live.yaml, which mounts this checkout's
# backend/src and scripts/local read-only into the api and runs it with reload on, so a saved change is served within
# seconds, with no rebuild. Plain `up` refuses it: tests and agents run the built image. It changes nothing else: every
# refusal above holds, in the same order, but one: a reload after the credentials' hour starts with sign-in waiting,
# members signed in kept, rather than stopping (MA-449); `auth` then restarts it live with fresh ones.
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
local_api_profile=mypaisa-local-api
aws_credentials=(AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_SECURITY_TOKEN AWS_PROFILE
  AWS_DEFAULT_PROFILE AWS_ROLE_ARN AWS_WEB_IDENTITY_TOKEN_FILE AWS_CONTAINER_CREDENTIALS_FULL_URI
  AWS_CONTAINER_CREDENTIALS_RELATIVE_URI)

die() { printf 'stack: %s\n' "$1" >&2; exit "${2:-1}"; }

need_docker() {
  docker info >/dev/null 2>&1 || die "Docker is not running: start Docker Desktop, then run this again"
}

owner_only() {
  # The owner's figures, Cognito mode and claim links are his alone: refused under Claude Code and every crew agent,
  # which set CLAUDECODE. $1 names what was asked, for the refusal.
  if [[ -n "${CLAUDECODE:-}" || -n "${CLAUDE_CODE_ENTRYPOINT:-}" ]]; then
    die "${1:---owner} is the owner's alone: it is refused inside Claude Code and its agents" 2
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

v5_up() {
  # household-v5's database is up when a running container mounts its volume; counted as owner_up counts (lesson 49).
  local listed n
  listed=$(docker ps --filter "volume=$v5_volume" --format 'container {{.ID}}') ||
    die "docker ps failed: cannot tell which database is up"
  n=$(printf '%s\n' "$listed" | grep -c '^container ' || true)
  [[ "${n:-0}" -gt 0 ]]
}

no_aws_credentials() {
  # Stub mode runs with no AWS credential (auth-design §6.4 item 4): each one set is named, never its value.
  local name found=()
  for name in "${aws_credentials[@]}"; do
    if [[ -n "${!name:-}" ]]; then found+=("$name"); fi
  done
  if [[ ${#found[@]} -gt 0 ]]; then
    die "stub mode runs with no AWS credentials: unset ${found[*]}, then run this again" 2
  fi
}

cognito_credentials() {
  # The local api role's credentials for an hour (§6.2), exported for the compose command alone: never shown, never
  # written by this script. The AWS CLI asks for the owner's MFA code through the mypaisa-dev profile it chains from.
  local exported key value
  for key in "${aws_credentials[@]}"; do unset "$key"; done
  exported=$(aws configure export-credentials --profile "$local_api_profile" --format env-no-export) ||
    die "could not get the $local_api_profile role's credentials: sign in (aws login), then run this again"
  while IFS='=' read -r key value; do
    case "$key" in
      AWS_ACCESS_KEY_ID | AWS_SECRET_ACCESS_KEY | AWS_SESSION_TOKEN) export "$key=$value" ;;
    esac
  done <<<"$exported"
  [[ -n "${AWS_ACCESS_KEY_ID:-}" && -n "${AWS_SECRET_ACCESS_KEY:-}" && -n "${AWS_SESSION_TOKEN:-}" ]] ||
    die "the $local_api_profile profile gave no temporary credentials: check ~/.aws/config"
}

api_mode_is_cognito() {
  # Whether the running api was started in Cognito mode: docker answers only whether its environment holds exactly
  # MYPAISA_LOCAL_AUTH=cognito, so nothing else of that environment is read here. Fails closed when docker cannot say.
  local id said
  id=$("${compose[@]}" ps -q api) || die "docker compose ps failed: cannot tell the api's sign-in mode"
  [[ -n "$id" ]] || return 1
  said=$(docker inspect --format '{{range .Config.Env}}{{if eq . "MYPAISA_LOCAL_AUTH=cognito"}}cognito{{end}}{{end}}' \
    "$id") || die "docker inspect failed: cannot tell the api's sign-in mode"
  [[ "$said" == cognito ]]
}

api_is_live() {
  # Whether the running api was started live (MA-448): docker answers only whether its environment holds exactly
  # MYPAISA_LOCAL_RELOAD=1, so nothing else of that environment is read here. Fails closed when docker cannot say.
  local id said
  id=$("${compose[@]}" ps -q api) || die "docker compose ps failed: cannot tell whether the api is live"
  [[ -n "$id" ]] || return 1
  said=$(docker inspect --format '{{range .Config.Env}}{{if eq . "MYPAISA_LOCAL_RELOAD=1"}}live{{end}}{{end}}' \
    "$id") || die "docker inspect failed: cannot tell whether the api is live"
  [[ "$said" == live ]]
}

live_override() {
  # compose.live.yaml mounts this checkout's code into the api; MYPAISA_LIVE_ROOT names it for compose alone.
  export MYPAISA_LIVE_ROOT="$repo"
  live_files=(-f "$here/compose.live.yaml")
}

start() {
  # Start every service on the volume and in the mode given: $1 the volume, $2 stub or cognito, then compose's flags.
  export MYPAISA_DB_VOLUME="$1" MYPAISA_LOCAL_AUTH="$2"
  shift 2
  "${compose[@]}" "$@" up -d --build --wait --wait-timeout 180
  printf '\nlocal stack up on %s, sign-in in %s mode: api http://127.0.0.1:8787, traces http://127.0.0.1:16686\n' \
    "$MYPAISA_DB_VOLUME" "$MYPAISA_LOCAL_AUTH"
}

cmd="${1:-}"
shift || true
case "$cmd" in
  up)
    owner="" mode=stub live="" profiles=()
    for a in "$@"; do
      case "$a" in
        --owner) owner_only; owner="--owner"; mode=cognito ;;
        --cognito) owner_only --cognito; mode=cognito ;;
        --images) profiles=(--profile images) ;;
        --live) live=1 ;;
        *) die "up takes --owner, --cognito, --live or --images, not $a" ;;
      esac
    done
    if [[ -n "$live" && "$mode" == stub ]]; then
      die "--live goes with --owner or --cognito: plain up (stub mode, for tests and agents) runs the built image" 2
    fi
    if [[ "$mode" == stub ]]; then no_aws_credentials; fi
    need_docker
    if [[ -z "$owner" ]] && owner_up; then
      die "the owner's own database is up: household-v5's stack would take its place (stack.sh down first)"
    fi
    if [[ "$mode" == cognito ]]; then
      interactive || die "Cognito mode starts only from the owner's own interactive terminal" 2
      cognito_credentials
    fi
    live_files=()
    if [[ -n "$live" ]]; then live_override; fi
    start "$(volume_for "$owner")" "$mode" ${live_files[@]+"${live_files[@]}"} ${profiles[@]+"${profiles[@]}"}
    ;;
  auth)
    # Fresh credentials for the api in Cognito mode (§6.2): they last an hour, and a sign-in or a claim after that
    # asks for this. The api restarts on the database that is up, in Cognito mode, and live if it was live (MA-449);
    # nothing else changes.
    [[ $# -eq 0 ]] || die "auth takes nothing, not $*" 2
    owner_only auth
    interactive || die "auth runs only from the owner's own interactive terminal" 2
    need_docker
    api_mode_is_cognito || die "the api is not up in Cognito mode: start it with stack.sh up --cognito or up --owner"
    live_files=()
    if api_is_live; then live_override; fi
    cognito_credentials
    volume="$v5_volume"
    if owner_up; then volume="$owner_volume"; fi
    start "$volume" cognito ${live_files[@]+"${live_files[@]}"}
    ;;
  claim)
    # A member's single-use sign-in link (MA-416, auth-design §3.2, §6.5), on the database that is up.
    owner_only claim
    interactive || die "claim runs only from the owner's own interactive terminal" 2
    owner="" member="" email=""
    while [[ $# -gt 0 ]]; do
      case "$1" in
        --owner) owner="--owner"; shift ;;
        --email) [[ $# -ge 2 ]] || die "--email takes an address" 2; email="$2"; shift 2 ;;
        -*) die "claim takes [--owner] <member-id> [--email <address>], not $1" 2 ;;
        *) [[ -z "$member" ]] || die "claim takes one member id" 2; member="$1"; shift ;;
      esac
    done
    [[ -n "$member" ]] || die "claim takes [--owner] <member-id> [--email <address>]" 2
    need_docker
    if [[ -n "$owner" ]]; then
      owner_up || die "the owner's database is not up: run stack.sh up --owner first"
    else
      ! owner_up || die "the owner's own database is up: a claim without --owner is for household-v5's"
      v5_up || die "household-v5's database is not up: run stack.sh up --cognito first"
    fi
    api_mode_is_cognito || die "the api is not in Cognito mode: a claim link is for a Google sign-in (stack.sh up --cognito)"
    [[ -x "$repo/scripts/seed.sh" ]] || die "scripts/seed.sh is missing or not executable; no link made" 3
    MYPAISA_DYNAMODB_ENDPOINT=http://127.0.0.1:8000 "$repo/scripts/seed.sh" claim local "$member" \
      ${email:+--email "$email"}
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
    # The household is written through the write service, with its audit rows, by MA-110's seed (scripts/seed.sh).
    [[ -x "$repo/scripts/seed.sh" ]] || die "scripts/seed.sh is missing or not executable; nothing loaded" 3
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

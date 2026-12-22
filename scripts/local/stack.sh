#!/usr/bin/env bash
# The local stack in Docker (MA-387, ARCHITECTURE §17.1): scripts/local/compose.yaml, and compose.live.yaml for --live.
#
#   scripts/local/stack.sh up [--images]     household-v5's database, sign-in in stub mode (tests, agents, QA)
#   scripts/local/stack.sh up --cognito [--live]   household-v5's database, sign-in in Cognito mode (the owner alone)
#   scripts/local/stack.sh up --owner [--live]     the owner's own database, in Cognito mode (the owner alone)
#   scripts/local/stack.sh auth              fresh credentials for the api in Cognito mode, live if it was (the owner alone)
#   scripts/local/stack.sh claim [--owner] <member-id> [--email <address>]   a claim link (the owner alone)
#   scripts/local/stack.sh keep [--owner] <record-id> <file> [--caption <text>] [--member <id>]   keep a file on a record
#   scripts/local/stack.sh link [--owner] <record-id> <sources.json>   say which of its figures its kept files gave
#   scripts/local/stack.sh down              stop the stack; the databases and their files stay in their volumes
#   scripts/local/stack.sh reset             stop it and empty household-v5's database and its files
#   scripts/local/stack.sh reset --owner [--files]   stop it and empty the owner's database; his files only with --files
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
# Files (MA-148, docs/backend/files-design.md §5, §6). S3 on the laptop is versitygw (compose.yaml's `s3`), its files on
# a volume beside each database: mypaisa-local-s3-v5 with household-v5's, mypaisa-local-s3-owner with the owner's, chosen
# as the database's volume is, so a kept file outlasts `down` and `up`. `keep` keeps one file on a record through
# scripts/seed.sh keep local, the same keep the chat will use, and never prints the file's name or content; `keep
# --owner` is the owner's alone, from his own terminal, while his database is up. `reset` empties household-v5's
# database and its files; `reset --owner` empties his database alone (Arun's decision 5), and only `reset --owner
# --files`, his alone, empties his files too.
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
v5_files_volume=mypaisa-local-s3-v5
owner_files_volume=mypaisa-local-s3-owner
documents_bucket=mypaisa-local-documents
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

files_volume_of() {
  # The files volume beside a database's volume (MA-148): the owner's beside his, household-v5's beside any other.
  if [[ "$1" == "$owner_volume" ]]; then echo "$owner_files_volume"; else echo "$v5_files_volume"; fi
}

volume_up() {
  # Whether a running container, of any compose project, mounts the volume $1; $2 says what is unknown when docker
  # cannot answer. `docker ps` must itself succeed, or this fails closed; each container it lists is a line starting
  # "container ", counted, never `| grep -q` under pipefail, which can pass on a broken pipe (lesson 49).
  local listed n
  listed=$(docker ps --filter "volume=$1" --format 'container {{.ID}}') || die "docker ps failed: cannot tell $2"
  n=$(printf '%s\n' "$listed" | grep -c '^container ' || true)
  [[ "${n:-0}" -gt 0 ]]
}

owner_up() { volume_up "$owner_volume" "whether the owner's database is up"; }

interactive() { [[ -t 0 && -t 1 ]]; }

v5_up() { volume_up "$v5_volume" "which database is up"; }

empty_volume() {
  # Removes the volume $1. A volume never made is already empty; any other failure (in use, the daemon gone) is said,
  # never swallowed.
  local failed
  if ! failed=$(docker volume rm "$1" 2>&1 >/dev/null); then
    [[ "$failed" == *[Nn]"o such volume"* ]] || die "could not empty $1: $failed"
  fi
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
  # Start every service on the volume and in the mode given: $1 the database's volume (its files volume goes with it),
  # $2 stub or cognito, then compose's flags.
  export MYPAISA_DB_VOLUME="$1" MYPAISA_S3_VOLUME MYPAISA_LOCAL_AUTH="$2"
  MYPAISA_S3_VOLUME="$(files_volume_of "$1")"
  shift 2
  "${compose[@]}" "$@" up -d --build --wait --wait-timeout 180
  printf '\nlocal stack up on %s (files in %s), sign-in in %s mode: api http://127.0.0.1:8787, traces %s\n' \
    "$MYPAISA_DB_VOLUME" "$MYPAISA_S3_VOLUME" "$MYPAISA_LOCAL_AUTH" "http://127.0.0.1:16686"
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
  keep | link)
    # One file kept on a record (MA-148, files-design §5), through scripts/seed.sh keep local: the same keep the chat
    # will use, with its audit row. The file's name and content are never printed here, not even in a refusal.
    # `link` (MA-463) says which figures the record's kept files gave, from a JSON file, under the same guards.
    usage="keep takes [--owner] <record-id> <file> [--caption <text>] [--member <id>]"
    if [[ "$cmd" == link ]]; then usage="link takes [--owner] <record-id> <sources.json>"; fi
    owner="" record="" file="" member="" caption="" captioned="" given=0
    while [[ $# -gt 0 ]]; do
      case "$1" in
        --owner) owner="--owner"; shift ;;
        --caption) [[ $# -ge 2 ]] || die "--caption takes a text" 2; caption="$2"; captioned=1; shift 2 ;;
        --member) [[ $# -ge 2 && -n "$2" ]] || die "--member takes a member id" 2; member="$2"; shift 2 ;;
        -*) die "$usage" 2 ;;
        *)
          case "$given" in
            0) record="$1" ;;
            1) file="$1" ;;
            *) die "$usage: one record id and one file" 2 ;;
          esac
          given=$((given + 1)); shift ;;
      esac
    done
    if [[ -n "$owner" ]]; then
      owner_only "$cmd --owner"
      interactive || die "$cmd --owner runs only from the owner's own interactive terminal" 2
    fi
    [[ -n "$record" && -n "$file" ]] || die "$usage" 2
    [[ "$cmd" == keep || ( -z "$captioned" && -z "$member" ) ]] || die "$usage" 2
    [[ -f "$file" && -r "$file" ]] || die "the file to $cmd is not a file this shell can read (its name is not shown)" 2
    # The seed runs from backend/ (uv run --directory), so a relative path is made whole here.
    file="$(cd "$(dirname "$file")" && pwd)/$(basename "$file")"
    need_docker
    if [[ -n "$owner" ]]; then
      owner_up || die "the owner's database is not up: run stack.sh up --owner first"
      volume_up "$owner_files_volume" "whether the owner's files are up" ||
        die "the owner's files store is not up: run stack.sh up --owner again, which starts it (MA-148)"
    else
      ! owner_up || die "the owner's own database is up: $cmd without --owner is for household-v5's"
      v5_up || die "household-v5's database is not up: run stack.sh up first"
      volume_up "$v5_files_volume" "whether household-v5's files are up" ||
        die "household-v5's files store is not up: run stack.sh up again, which starts it (MA-148)"
    fi
    [[ -x "$repo/scripts/seed.sh" ]] || die "scripts/seed.sh is missing or not executable; nothing written" 3
    kept=("$cmd" local "$record" "$file")
    if [[ -n "$member" ]]; then kept+=(--member "$member"); fi
    if [[ -n "$captioned" ]]; then kept+=(--caption "$caption"); fi
    # The laptop's view of the stand-ins: DynamoDB Local and versitygw on 127.0.0.1, as claim reaches DynamoDB Local.
    MYPAISA_DYNAMODB_ENDPOINT=http://127.0.0.1:8000 MYPAISA_S3_ENDPOINT=http://127.0.0.1:7070 \
      MYPAISA_DOCUMENTS_BUCKET_NAME="$documents_bucket" "$repo/scripts/seed.sh" "${kept[@]}"
    ;;
  down)
    need_docker
    "${compose[@]}" --profile images down
    ;;
  reset)
    # household-v5: its database and its files. The owner's: his database alone (decision 5); his files only with
    # --files, his alone, from his own terminal.
    owner="" files=""
    for a in "$@"; do
      case "$a" in
        --owner) [[ -z "$owner" ]] || die "reset takes --owner once" 2; owner="--owner" ;;
        --files) [[ -z "$files" ]] || die "reset takes --files once" 2; files="--files" ;;
        *) die "reset takes --owner, --owner --files or nothing, not $*" 2 ;;
      esac
    done
    if [[ -n "$files" && -z "$owner" ]]; then
      die "--files goes with --owner: plain reset already empties household-v5's files" 2
    fi
    if [[ -n "$owner" ]]; then owner_only "reset --owner"; fi
    if [[ -n "$files" ]]; then
      interactive || die "reset --owner --files runs only from the owner's own interactive terminal" 2
    fi
    need_docker
    volume="$(volume_for "$owner")"
    emptied=("$volume")
    if [[ -z "$owner" || -n "$files" ]]; then emptied+=("$(files_volume_of "$volume")"); fi
    "${compose[@]}" --profile images down
    for v in "${emptied[@]}"; do empty_volume "$v"; done
    printf 'emptied %s; run stack.sh up%s, then stack.sh seed%s\n' "${emptied[*]}" "${owner:+ $owner}" \
      "${owner:+ $owner}"
    if [[ -n "$owner" && -z "$files" ]]; then
      printf 'kept %s: his files stay (stack.sh reset --owner --files empties them too)\n' "$owner_files_volume"
    fi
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
  *) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac

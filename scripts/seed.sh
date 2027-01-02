#!/usr/bin/env bash
# The seed (MA-110, ARCHITECTURE §17.1): a household-v5 figure set written into a household through the write
# service, as the system (system:migration), with an audit row for every write. Writes only what is missing and never
# rewrites, so a second run writes nothing; a reseed of the local stack is stack.sh reset, up, then seed.
#
#   scripts/seed.sh local   into DynamoDB Local at MYPAISA_DYNAMODB_ENDPOINT (stack.sh seed sets it): household-v5,
#                           or, with MYPAISA_SEED_FILE, the owner's own file (stack.sh seed --owner: the owner alone)
#   scripts/seed.sh dev [--replace]   household-v5, as committed, into AWS dev's table mypaisa-dev-core, or, with
#                           MYPAISA_SEED_FILE, the owner's own file (MA-431: the owner alone); --replace empties the
#                           table first, after he types its name (the owner alone)
#   scripts/seed.sh claim local|dev <member-id> [--email <address>]   a member's claim link (MA-416), the owner alone
#   scripts/seed.sh keep local|dev <record-id> <file> [--member <id>] [--caption <text>]   one photo or PDF kept with
#                           a record (MA-148); dev, and the owner's own database, the owner alone
#   scripts/seed.sh link local|dev <record-id> <sources.json>   which of the record's figures its kept files gave
#                           (MA-463): the same guards as keep's
#   scripts/seed.sh upgrade local|dev [--write]   the kind versions the household lacks, and its properties moved to the
#                           newest (MA-503): a dry run unless --write; the same guards as link's
#
# prod is never seeded. Exit 0: seeded, or nothing left to do; 1: the file refused, a conflict with what is stored, a
# failed check after writing, the table missing, or the endpoint not answering or no AWS credentials; 2: a refusal
# here, in the seed's guards (backend/src/mypaisa_agent/seed/guards.py) or at connect (dev's client must be AWS's own
# DynamoDB in us-east-1), with nothing written. The owner's figures, like stack.sh's --owner, are refused inside Claude Code and its
# agents; locally they go only into his own database, while it is up, and household-v5 never goes into his. A MYPAISA_ENVIRONMENT
# already set must be the target; unset, it is set to the target.
#
# `claim` (MA-416, docs/backend/auth-design.md §3.2, §6.5) makes one single-use, 30-minute link that signs a member in
# with their own Google account for the first time, written as the system with its audit row, and prints it once. It
# is the owner's alone: refused inside Claude Code and its agents and from anything but an interactive terminal, and
# it asks for the address when --email is not given. local writes to DynamoDB Local at MYPAISA_DYNAMODB_ENDPOINT
# (stack.sh claim sets it); dev to AWS dev's table, with the owner's mypaisa-dev profile.
#
# `keep` (MA-148, docs/backend/files-design.md §5) keeps one file with a record through the same service the chat will
# use, as the system: its bytes into the file store once, then its rows and their audit row. local writes to DynamoDB
# Local at MYPAISA_DYNAMODB_ENDPOINT and the S3 stand-in at MYPAISA_S3_ENDPOINT, in MYPAISA_DOCUMENTS_BUCKET_NAME
# (stack.sh keep sets all three); while the owner's database is up, it is his alone (refused inside Claude Code and its
# agents, and from anything but an interactive terminal). dev writes to AWS dev's table and mypaisa-dev-documents, the
# owner alone. A relative file is read from where this runs. `link` (MA-463, files-design §12) then says which of the
# record's payments, balances and details each kept file gave: every one is matched to the record before any is written.
#
# `upgrade` (MA-503, backend/src/mypaisa_agent/seed/upgrade.py) is for a household seeded before its kinds had a new
# version: until it is run, a home already on record cannot be told what it is. It adds the missing versions, moves each
# property with an event that changes no figure, and writes nothing a second time. local writes to DynamoDB Local at
# MYPAISA_DYNAMODB_ENDPOINT alone; dev to AWS dev's table, the owner alone. A seed over a table that is there already
# stops at its first property, before an upgrade and after one: a table is seeded whole (stack.sh reset; dev --replace).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/.." && pwd)"
v5="$repo/docs/design/figures/household-v5.json"
owner_volume=mypaisa-local-ddb-owner

die() { printf 'seed: %s\n' "$1" >&2; exit "${2:-2}"; }

usage() { sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 2; }

under_claude() { [[ -n "${CLAUDECODE:-}" || -n "${CLAUDE_CODE_ENTRYPOINT:-}" ]]; }

interactive() { [[ -t 0 && -t 1 ]]; }

environment_is() {
  # A MYPAISA_ENVIRONMENT already set (empty included) that is not the target is refused, never overwritten, so
  # MYPAISA_ENVIRONMENT=prod scripts/seed.sh dev stops here (MA-110 R1-a1); unset, it is exported as the target.
  if [[ -n "${MYPAISA_ENVIRONMENT+set}" && "$MYPAISA_ENVIRONMENT" != "$1" ]]; then
    die "MYPAISA_ENVIRONMENT is '$MYPAISA_ENVIRONMENT', not $1: unset it, or set it to $1"
  fi
  export MYPAISA_ENVIRONMENT="$1"
}

committed_as_head() {
  # The file's content against the blob HEAD holds, by hash: `git diff` trusts the index, which skip-worktree or
  # assume-unchanged blinds to an edit (MA-110 R1-a4); hash-object reads the file itself.
  local path=$1 committed working
  committed=$(git -C "$repo" rev-parse --verify --quiet "HEAD:$path") || return 1
  working=$(git -C "$repo" hash-object -- "$repo/$path") || return 1
  [[ -n "$committed" && "$working" == "$committed" ]]
}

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

claim() {
  # scripts/seed.sh claim local|dev <member-id> [--email <address>]: the owner's hand first, then the target's own.
  if under_claude; then die "a claim link is the owner's to make: refused inside Claude Code and its agents"; fi
  interactive || die "a claim link is made only from an interactive terminal"
  local where="${1:-}" member="${2:-}" email=""
  [[ "$where" == local || "$where" == dev ]] || die "claim takes local or dev, then a member id"
  [[ -n "$member" && "$member" != -* ]] || die "claim takes local or dev, then a member id"
  shift 2
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --email) [[ $# -ge 2 && -n "$2" ]] || die "--email takes an address"; email="$2"; shift 2 ;;
      *) die "claim takes [--email <address>] after the member id, not $1" ;;
    esac
  done
  environment_is "$where"
  if [[ "$where" == local ]]; then
    [[ -n "${MYPAISA_DYNAMODB_ENDPOINT:-}" ]] ||
      die "local needs MYPAISA_DYNAMODB_ENDPOINT, DynamoDB Local's address: run stack.sh claim"
  else
    [[ -z "${MYPAISA_SEED_FILE+set}" ]] || die "dev's claim reads no figure file: unset MYPAISA_SEED_FILE"
    [[ -z "${MYPAISA_DYNAMODB_ENDPOINT+set}" ]] ||
      die "dev writes to AWS's own DynamoDB: unset MYPAISA_DYNAMODB_ENDPOINT"
  fi
  if [[ -z "$email" ]]; then read -r -p "Their Google address: " email; fi
  [[ -n "$email" ]] || die "a claim link is made for one Google address"
  export MYPAISA_SEED_ENTRY=seed.sh
  exec uv run --directory "$repo/backend" python -m mypaisa_agent.seed claim --target "$where" --member "$member" \
    --email "$email"
}

keep() {
  # scripts/seed.sh keep local|dev <record-id> <file> [--member <id>] [--caption <text>], and link <record-id> <json>
  local act="$1" where="${2:-}" record="${3:-}" given="${4:-}" member="" caption="" file=""
  [[ "$where" == local || "$where" == dev ]] || die "$act takes local or dev, then a record id and a file"
  [[ -n "$record" && "$record" != -* && -n "$given" && "$given" != -* ]] ||
    die "$act takes local or dev, then a record id and a file"
  shift 4
  [[ "$act" == keep || $# -eq 0 ]] || die "link takes a record id and a file, nothing after them"
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --member) [[ $# -ge 2 && -n "$2" ]] || die "--member takes a member id"; member="$2"; shift 2 ;;
      --caption) [[ $# -ge 2 && -n "$2" ]] || die "--caption takes a few words"; caption="$2"; shift 2 ;;
      *) die "keep takes [--member <id>] [--caption <text>] after the file, not $1" ;;
    esac
  done
  [[ -f "$given" ]] || die "$act: no such file"
  # uv runs the command from backend/, so the file is passed as an absolute path
  file="$(cd "$(dirname "$given")" && pwd)/$(basename "$given")"
  environment_is "$where"
  if [[ "$where" == local ]]; then
    [[ -n "${MYPAISA_DYNAMODB_ENDPOINT:-}" ]] ||
      die "local needs MYPAISA_DYNAMODB_ENDPOINT, DynamoDB Local's address: run stack.sh $act"
    [[ -n "${MYPAISA_S3_ENDPOINT:-}" ]] || die "local needs MYPAISA_S3_ENDPOINT, the S3 stand-in's address: run stack.sh $act"
    [[ -n "${MYPAISA_DOCUMENTS_BUCKET_NAME:-}" ]] ||
      die "local needs MYPAISA_DOCUMENTS_BUCKET_NAME, the stand-in's bucket: run stack.sh $act"
    if owner_up; then
      if under_claude; then die "the owner's database is up: his files are his alone, refused inside Claude Code"; fi
      interactive || die "the owner's database is up: his files are kept and linked only from an interactive terminal"
    fi
  else
    if under_claude; then die "a file on dev is the owner's alone to keep or link: refused inside Claude Code and its agents"; fi
    interactive || die "a file is kept or linked on dev only from an interactive terminal"
    [[ -z "${MYPAISA_DYNAMODB_ENDPOINT+set}" ]] || die "dev writes to AWS's own DynamoDB: unset MYPAISA_DYNAMODB_ENDPOINT"
    [[ -z "${MYPAISA_S3_ENDPOINT+set}" ]] || die "dev keeps files in AWS's own S3: unset MYPAISA_S3_ENDPOINT"
  fi
  export MYPAISA_SEED_ENTRY=seed.sh
  local extra=()
  [[ -z "$member" ]] || extra+=(--member "$member")
  [[ -z "$caption" ]] || extra+=(--caption "$caption")
  exec uv run --directory "$repo/backend" python -m mypaisa_agent.seed "$act" --target "$where" --record "$record" \
    --file "$file" ${extra[@]+"${extra[@]}"}
}

upgrade() {
  # scripts/seed.sh upgrade local|dev [--write]: a dry run unless --write, with link's guards less the file store's
  local where="${1:-}" write=""
  [[ "$where" == local || "$where" == dev ]] || die "upgrade takes local or dev, then --write to write it"
  shift
  if [[ "${1:-}" == --write ]]; then write=--write; shift; fi
  [[ $# -eq 0 ]] || die "upgrade takes [--write] after local or dev, not $1"
  environment_is "$where"
  if [[ "$where" == local ]]; then
    [[ -n "${MYPAISA_DYNAMODB_ENDPOINT:-}" ]] ||
      die "local needs MYPAISA_DYNAMODB_ENDPOINT, DynamoDB Local's address: http://127.0.0.1:8000 while the stack is up"
    if owner_up; then
      if under_claude; then die "the owner's database is up: his records are his alone, refused inside Claude Code"; fi
      interactive || die "the owner's database is up: his records are upgraded only from an interactive terminal"
    fi
  else
    if under_claude; then die "dev's records are the owner's alone to upgrade: refused inside Claude Code and its agents"; fi
    interactive || die "dev's records are upgraded only from an interactive terminal"
    [[ -z "${MYPAISA_DYNAMODB_ENDPOINT+set}" ]] || die "dev writes to AWS's own DynamoDB: unset MYPAISA_DYNAMODB_ENDPOINT"
  fi
  export MYPAISA_SEED_ENTRY=seed.sh
  exec uv run --directory "$repo/backend" python -m mypaisa_agent.seed upgrade --target "$where" ${write:+"$write"}
}

target="${1:-}"
if [[ "$target" == keep || "$target" == link ]]; then
  keep "$@"
fi
if [[ "$target" == claim ]]; then
  shift
  claim "$@"
fi
if [[ "$target" == upgrade ]]; then
  shift
  upgrade "$@"
fi
replace=""
if [[ "$target" == dev && "${2:-}" == --replace ]]; then
  replace=--replace
  set -- "$1"
fi
[[ $# -le 1 ]] || usage
case "$target" in
  local)
    environment_is local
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
    export MYPAISA_SEED_ENTRY=seed.sh
    exec uv run --directory "$repo/backend" python -m mypaisa_agent.seed --target local --file "$file"
    ;;
  dev)
    environment_is dev
    [[ -z "${MYPAISA_DYNAMODB_ENDPOINT+set}" ]] ||
      die "dev writes to AWS's own DynamoDB: unset MYPAISA_DYNAMODB_ENDPOINT"
    if [[ -n "${MYPAISA_SEED_FILE+set}" ]]; then
      if under_claude; then die "the owner's figures are his alone: refused inside Claude Code and its agents"; fi
      interactive || die "the owner's figures are loaded into dev only from an interactive terminal"
      [[ -n "$MYPAISA_SEED_FILE" ]] || die "MYPAISA_SEED_FILE is empty: name the owner's figures file, or unset it"
      file="$MYPAISA_SEED_FILE"
    else
      committed_as_head docs/design/figures/household-v5.json ||
        die "docs/design/figures/household-v5.json is not as committed: dev is seeded only with the committed file"
      file="$v5"
    fi
    if [[ -n "$replace" ]]; then
      if under_claude; then die "emptying dev's table is the owner's alone: refused inside Claude Code and its agents"; fi
      interactive || die "dev's table is emptied only from an interactive terminal"
      printf 'This deletes every item in mypaisa-dev-core (AWS dev), then loads %s. It cannot be undone.\n' "$file"
      read -r -p "Type mypaisa-dev-core to go on: " answer
      [[ "$answer" == mypaisa-dev-core ]] || die "not confirmed: nothing deleted"
    fi
    export MYPAISA_SEED_ENTRY=seed.sh
    exec uv run --directory "$repo/backend" python -m mypaisa_agent.seed --target dev --file "$file" ${replace:+"$replace"}
    ;;
  *) usage ;;
esac

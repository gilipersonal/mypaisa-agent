#!/usr/bin/env bash
# Run terraform against ONE MyPaisa root, so a command can never reach the wrong state (ARCHITECTURE §17.4).
#
#   infra/scripts/tf.sh dev plan -out=dev.tfplan
#   infra/scripts/tf.sh dev show dev.tfplan        # read all of it
#   infra/scripts/tf.sh dev apply dev.tfplan       # only a saved plan file is applied
#   infra/scripts/tf.sh prod plan -out=prod.tfplan
#   infra/scripts/tf.sh bootstrap plan -out=bootstrap.tfplan
#   infra/scripts/tf.sh dev-secrets plan -out=dev-secrets.tfplan   # the SSM parameters, apart (MA-25)
#
# Each root names its own state key in its backend block, so the state and the configuration cannot disagree the
# way a shared root with -backend-config and -var-file can (the wealth tracker's tf.sh guards that case). This
# script guards the rest:
#   - after init, the state key the backend holds must be the one the root names, or it stops;
#   - apply takes only a saved plan file: "plan to a file, read all of it, then apply that file";
#   - prod and prod-secrets are applied only by CI, from the GitHub prod environment (MA-107): a local apply of
#     either is refused;
#   - destroy is refused everywhere: the data stores carry prevent_destroy, and nothing here is torn down by hand;
#   - dev is never applied on the stand-in lambda image digest (sha256: and 64 zeros) that CI's pull-request plan
#     uses because a pull request pushes no image: an apply of a plan file that holds it is refused everywhere, and
#     a plan to a file with it is refused outside CI (MA-109 review R1-a5).
set -euo pipefail

# CI's pull-request plan of dev passes this digest, which names no image (.github/workflows/ci.yml, the plan job).
STAND_IN_DIGEST="sha256:$(printf '%064d' 0)"

ROOT=${1:-}
# Each root's state key. The secrets roots keep theirs beside their environment's, under mypaisa-agent/<env>/, so the
# prod guard's deny on prod's state covers prod-secrets too (MA-25).
case "$ROOT" in
  dev | prod | bootstrap) want="mypaisa-agent/$ROOT/infra.tfstate" ;;
  dev-secrets | prod-secrets) want="mypaisa-agent/${ROOT%-secrets}/secrets.tfstate" ;;
  *)
    echo "usage: $0 <dev|prod|bootstrap|dev-secrets|prod-secrets> <terraform args...>" >&2
    exit 2
    ;;
esac
shift
CMD=${1:-}
[[ -n $CMD ]] || { echo "usage: $0 $ROOT <terraform args...>" >&2; exit 2; }

DIR="$(cd "$(dirname "$0")/.." && pwd)/$ROOT"
cd "$DIR"

case "$CMD" in
  destroy)
    echo "tf.sh: destroy is refused; nothing in MyPaisa's infrastructure is torn down by hand" >&2
    exit 1
    ;;
  apply)
    if [[ ($ROOT == prod || $ROOT == prod-secrets) && ${GITHUB_ACTIONS:-} != true ]]; then
      echo "tf.sh: $ROOT is applied only by CI, from the GitHub prod environment after Arun approves (MA-107)" >&2
      exit 1
    fi
    # The last argument must be a saved plan file, and no -auto-approve without one.
    last="${!#}"
    if [[ $# -lt 2 || $last == -* || ! -f $last ]]; then
      echo "tf.sh: apply takes a saved plan file: plan -out=<file>, read it with show, then apply <file>" >&2
      exit 1
    fi
    # A plan file is a zip whose members hold the variables and planned values as raw strings; one that cannot be
    # read is refused too, so the check never passes on a file it did not read.
    if [[ $ROOT == dev ]]; then
      python3 - "$last" "$STAND_IN_DIGEST" <<'PY' || exit 1
import sys, zipfile
path, stand_in = sys.argv[1], sys.argv[2].encode()
try:
    with zipfile.ZipFile(path) as zf:
        found = any(stand_in in zf.read(name) for name in zf.namelist())
except (OSError, zipfile.BadZipFile, KeyError) as exc:
    sys.exit(f"tf.sh: {path} cannot be read as a saved plan file: {exc}")
if found:
    sys.exit(
        f"tf.sh: {path} holds the stand-in lambda image digest ({sys.argv[2][:15]}...), which only CI's pull-request "
        "plan uses; plan dev again with the digest CI pushed for the commit (-var lambda_image_digest=sha256:<64 hex>)"
    )
PY
    fi
    ;;
  plan)
    # Outside CI, a plan of dev to a file on the stand-in digest is a plan made to be applied: refuse it here.
    if [[ $ROOT == dev && ${GITHUB_ACTIONS:-} != true ]]; then
      stand_in=false out=false
      [[ ${TF_VAR_lambda_image_digest:-} == "$STAND_IN_DIGEST" ]] && stand_in=true
      for arg in "$@"; do
        [[ $arg == *"lambda_image_digest=$STAND_IN_DIGEST"* ]] && stand_in=true
        [[ $arg == -out || $arg == -out=* ]] && out=true
      done
      if [[ $stand_in == true && $out == true ]]; then
        echo "tf.sh: dev is planned to a file on the stand-in lambda image digest, which names no image; pass the digest CI pushed for the commit (-var lambda_image_digest=sha256:<64 hex>)" >&2
        exit 1
      fi
    fi
    ;;
esac

# The laptop works through the developer role; CI brings its own credentials through OIDC.
if [[ ${GITHUB_ACTIONS:-} != true ]]; then
  export AWS_PROFILE=${AWS_PROFILE:-agent-toolkit}
fi

terraform init -input=false >/dev/null

# The backend the working directory is initialised with must be this root's own key.
have=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["backend"]["config"]["key"])' .terraform/terraform.tfstate)
if [[ $have != "$want" ]]; then
  echo "tf.sh: $ROOT is initialised against $have, not $want; run 'terraform init -reconfigure' in $DIR" >&2
  exit 1
fi

echo "terraform [$ROOT] $*" >&2
exec terraform "$@"

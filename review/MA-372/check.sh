#!/usr/bin/env bash
# The fixed-stays-fixed checks for MA-37's review (review/MA-372/fixed.json) that run web tests. Each runs the named
# tests and expects exactly that many to pass, read from vitest's own JSON report, so a renamed or skipped test, or a
# filter that matches more than it should, fails the check (review rounds 2 and 3: a -t filter that matches nothing
# passes, and "R2-f1" also matched "R2-f11"). Like review/MA-194/check.sh it holds the checkout's lock on web/ (MA-345):
# review_regress.py runs checks at once, and on a fresh checkout pnpm installs before an exec, so two checks in web/ at
# once raced. Run one: review/MA-372/check.sh <file> <filter> <count>.
set -euo pipefail
cd "$(dirname "$0")/../.."
file=$1 filter=$2 want=$3
lock="$(git rev-parse --absolute-git-dir)/mypaisa-web-check.lock"
report=$(mktemp)
trap 'rm -f "$report"' EXIT
python3 -I -c 'import fcntl, subprocess, sys
with open(sys.argv[1], "w") as f:
    fcntl.flock(f, fcntl.LOCK_EX)
    sys.exit(subprocess.call(sys.argv[2:]))' "$lock" \
  corepack pnpm@12.16.1 --dir web exec vitest run "$file" -t "$filter" --reporter=json --outputFile="$report" >/dev/null 2>&1 || {
  echo "vitest failed on $file -t $filter" >&2
  exit 1
}
python3 -I -c 'import json, sys
r = json.load(open(sys.argv[1]))
got, failed = r["numPassedTests"], r["numFailedTests"]
want = int(sys.argv[2])
if failed or got != want:
    sys.exit(f"{got} passed and {failed} failed, expected exactly {want} to pass")' "$report" "$want"

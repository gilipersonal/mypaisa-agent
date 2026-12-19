#!/usr/bin/env bash
# The fixed-stays-fixed checks for MA-194's review (review/MA-194/fixed.json). Each one proves what its fix does: a
# gate check breaks a copy of the web app and expects the refusal (lessons 3, 12, 16); a code check runs the tests that
# hold the behaviour. Run one: review/MA-194/check.sh <name>.
set -euo pipefail
cd "$(dirname "$0")/../.."
pnpm() { corepack pnpm@12.16.1 "$@"; }

# locked CMD...: runs CMD holding this checkout's lock on web/ (MA-345). review_regress.py --jobs runs checks at once;
# pnpm 12 installs before an exec when node_modules is missing, and vitest writes Vite's optimizer cache under
# node_modules/.vite, so two checks working in web/ at once raced on both (Review tooling on PR #113). Every command that
# runs in web/ itself, or copies it, takes the lock. An flock goes when its holder dies, so a check its runner kills on a
# timeout never leaves it held.
lock="$(git rev-parse --absolute-git-dir)/mypaisa-web-check.lock"
locked() {
  python3 -I -c 'import fcntl, subprocess, sys
with open(sys.argv[1], "w") as f:
    fcntl.flock(f, fcntl.LOCK_EX)
    sys.exit(subprocess.call(sys.argv[2:]))' "$lock" "$@"
}

# copy: a throwaway copy of the web app (node_modules cloned, not reinstalled) with the gate script and the schema.
copy() {
  local dir; dir=$(mktemp -d)
  mkdir -p "$dir/scripts" "$dir/backend"
  cp scripts/web_gates.sh "$dir/scripts/"
  # the gate runs its own selftest of the one-importer axe check (MA-304)
  cp scripts/web_gates_selftest.sh "$dir/scripts/"
  cp backend/openapi.json "$dir/backend/"
  # the whole of DS v1: the web tests read its tokens, motion, ios.css, fonts.css and font files (MA-340)
  mkdir -p "$dir/docs/design" && cp -R docs/design/ds-v1 "$dir/docs/design/"
  # the design figure set, its scenes and its future plans: the stub's tests hold web/src/lib/stub's copies of them
  # equal, byte for byte (MA-380)
  mkdir -p "$dir/docs/design/figures" && cp docs/design/figures/household-v5.json docs/design/figures/scenes-v5.json docs/design/figures/future-plans-v5.json "$dir/docs/design/figures/"
  # Home's and Assets' goldens: the web suite's golden tests read them from the backend's folder (MA-388, MA-217)
  mkdir -p "$dir/backend/tests/golden" && cp -R backend/tests/golden/home backend/tests/golden/assets "$dir/backend/tests/golden/"
  locked cp -c -R web "$dir/web" 2>/dev/null || locked cp -R web "$dir/web"
  rm -rf "$dir/web/build" "$dir/web/.svelte-kit"
  echo "$dir"
}

# refuses DIR WORDS...: the gate must fail in DIR, once, and say each of WORDS (MA-440: one run for several plants).
refuses() {
  local out dir=$1 w; shift
  if out=$(bash "$dir/scripts/web_gates.sh" --offline 2>&1); then echo "the web gate passed: $*" >&2; return 1; fi
  for w in "$@"; do
    grep -qE -- "$w" <<<"$out" || { echo "the web gate failed, but not with: $w" >&2; tail -5 <<<"$out" >&2; return 1; }
  done
}

# no_manifest_test DIR: with web/static's manifest gone, the gate refuses in MA-435's manifest test's own words (vitest,
# step 6, runs before the build; lesson 22: the refusal the old case caught is kept).
no_manifest_test() {
  rm "$1/web/static/manifest.webmanifest"
  refuses "$1" "$manifest_test_words"
}

# no_manifest_build DIR: the build step's own check (web_gates.sh --check-build, MA-435 R3-f1) passes on the copy's
# untouched build, so the harness makes no failure of its own (lesson 16), and refuses it with its manifest taken away.
no_manifest_build() {
  cp web/static/manifest.webmanifest "$1/web/static/manifest.webmanifest"
  (cd "$1/web" && pnpm --silent build >/dev/null)
  build_refuses_no_manifest "$1"
}

# build_refuses_no_manifest DIR: the build already in DIR/web/build passes the build check, then is refused with its
# manifest taken away (MA-440: the refusals case reuses the clean gate's own build rather than build again).
build_refuses_no_manifest() {
  local out
  out=$(bash "$1/scripts/web_gates.sh" --check-build "$1/web/build" 2>&1) \
    || { echo "the build check refused an untouched build:" >&2; tail -5 <<<"$out" >&2; return 1; }
  rm "$1/web/build/manifest.webmanifest"
  if out=$(bash "$1/scripts/web_gates.sh" --check-build "$1/web/build" 2>&1); then
    echo "the build check passed a build with no manifest.webmanifest" >&2
    return 1
  fi
  grep -qF -- "the build has no manifest.webmanifest" <<<"$out" \
    || { echo "the build check failed, but not with: the build has no manifest.webmanifest" >&2; tail -5 <<<"$out" >&2; return 1; }
}

# plant_unsafe_inline DIR: script-src allows unsafe-inline in DIR's vite.config.ts. MA-185 put Google's sign-in script
# beside 'self', so the plant matches 'self' with or without what follows it.
plant_unsafe_inline() {
  sed -i.bak "s/'script-src': \['self'/'script-src': ['self', 'unsafe-inline'/" "$1/web/vite.config.ts"
  grep -q "'script-src': \['self', 'unsafe-inline'" "$1/web/vite.config.ts"
}
# Since MA-185 the CSP's own test (web/src/lib/auth/csp.test.ts) refuses unsafe-inline before the build does; either
# refusal is the gate refusing it. Since MA-426 that test says it as "no script runs inline", Vitest's own words for
# which are "to not include 'unsafe-inline'".
unsafe_inline_words="allows unsafe-inline|carries no SvelteKit hash|no other host is named anywhere|to not include 'unsafe-inline'"
manifest_test_words="no manifest\.webmanifest: .*manifest\.webmanifest is missing"

case "${1:-}" in
  refusals)  # MA-194 R1-a1 and MA-435 R2-a2, R3-f1, in two copies of the web app rather than five (MA-440)
    d=$(copy); e=$(copy); trap 'rm -rf "$d" "$e"' EXIT
    # An untouched copy passes the whole gate (lesson 16); the build the gate leaves passes the build check, then is
    # refused with its manifest taken away.
    bash "$d/scripts/web_gates.sh" --offline >/dev/null
    build_refuses_no_manifest "$d"
    # One copy with both plants: the gate fails at its tests, and Vitest reports every failing test, so each refusal
    # must be there in its own words; neither can pass on the other's.
    plant_unsafe_inline "$e"
    rm "$e/web/static/manifest.webmanifest"
    refuses "$e" "$unsafe_inline_words" "$manifest_test_words" ;;
  csp-unsafe-inline)  # by hand since MA-440 (the ledger runs refusals): script-src that allows unsafe-inline fails the gate
    d=$(copy); trap 'rm -rf "$d"' EXIT
    plant_unsafe_inline "$d"
    refuses "$d" "$unsafe_inline_words" ;;
  clean-copy)  # by hand since MA-440 (the ledger runs refusals): an untouched copy passes the gate (lesson 16)
    d=$(copy); trap 'rm -rf "$d"' EXIT
    bash "$d/scripts/web_gates.sh" --offline >/dev/null ;;
  csp-no-manifest)  # by hand since MA-440 (the ledger runs refusals): a build with no manifest fails the gate, both refusals, in one copy
    d=$(copy); trap 'rm -rf "$d"' EXIT
    no_manifest_test "$d"
    no_manifest_build "$d" ;;
  manifest-test)  # MA-435's manifest test refuses a web/static with no manifest, in its own words
    d=$(copy); trap 'rm -rf "$d"' EXIT
    no_manifest_test "$d" ;;
  build-no-manifest)  # by hand since MA-440 (the ledger runs refusals): the build step's own check refuses a build with no manifest
    d=$(copy); trap 'rm -rf "$d"' EXIT
    no_manifest_build "$d" ;;
  dependabot-web)  # R1-a2 / R1-b1: a Dependabot PR on web/'s lockfiles passes pr-files as MA-326's
    python3 - <<'P'
import json, sys
sys.path.insert(0, "scripts")
import plan_sync as ps
t = json.load(open("docs/trace.json"))
items = t["items"] + t.get("others", [])
files = ["web/package.json", "web/pnpm-lock.yaml", "web/pnpm-workspace.yaml", "backend/uv.lock", "backend/pyproject.toml"]
assert ps.pr_findings(files, items, "MA-326") == ([], []), ps.pr_findings(files, items, "MA-326")
P
    ;;
  service-worker)  # R1-f1, R1-f2, R1-f3: the page is stored, the fallback is for navigations only
    (cd web && locked corepack pnpm@12.16.1 --silent exec vitest run src/lib/sw/shell.test.ts)
    grep -q "shellFiles(" web/src/service-worker.ts && grep -q "kind === 'page'" web/src/service-worker.ts ;;
  dark-variant)  # R1-f4: Tailwind's dark: follows the system unless .t-light forces light
    d=$(copy); trap 'rm -rf "$d"' EXIT
    (cd "$d/web" && pnpm --silent build >/dev/null)
    css=$(cat "$d"/web/build/_app/immutable/assets/*.css)
    grep -q "prefers-color-scheme:dark" <<<"$css" && grep -q ":not(.t-light)" <<<"$css" ;;
  money-compact)  # R1-f7: compact amounts move up a unit when rounding reaches it
    (cd web && locked corepack pnpm@12.16.1 --silent exec vitest run src/lib/formatting/money.test.ts -t "moves up a unit") ;;
  targets)  # R1-f5, R1-f6: the skip link and the shell's button keep 44 px targets
    grep -q "focus:min-h-11" web/src/lib/components/shell/AppShell.svelte
    grep -q 'class="min-h-11"' web/src/lib/components/shell/ApiStatus.svelte ;;
  *) echo "usage: $0 refusals|clean-copy|csp-unsafe-inline|csp-no-manifest|manifest-test|build-no-manifest|dependabot-web|service-worker|dark-variant|money-compact|targets" >&2; exit 2 ;;
esac
echo "ok: $1"

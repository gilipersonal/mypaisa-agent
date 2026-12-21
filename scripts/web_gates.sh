#!/usr/bin/env bash
# The web app's gates (MA-194), in one place: the jira-flow `web` gate, CI's Web job and a person run the same thing.
#   scripts/web_gates.sh            # every gate
#   scripts/web_gates.sh --offline  # every gate but the dependency audit, which needs the network
#   scripts/web_gates.sh --check-axe <web folder>  # only the one-axe-importer check, on that folder (its selftest uses it)
#   scripts/web_gates.sh --check-local-figures <build folder> <marker>  # only the local-figures canary check (MA-378)
#   scripts/web_gates.sh --check-stub <build folder>  # only the check that no build carries the stub sign-in (MA-417)
#   scripts/web_gates.sh --check-csp <build folder>   # only the check that the built CSP names no Google and no style host (MA-426)
#   scripts/web_gates.sh --check-build <build folder> # only the build step's own check: its files and its script-src (MA-194, MA-435 R3-f1)
#   scripts/web_gates.sh --check-release <build folder> # only the check that the release takes every file of the build (MA-461)
# Playwright, axe and Argos do not run here (MA-303, MA-304, MA-362); only the check that axe has one importer does. Playwright functional tests run locally, by crew:qa-web, only when Arun asks.
# axe and Argos run only in .github/workflows/qa-web.yml on GitHub, started only when Arun asks; axe never runs on the laptop.
set -euo pipefail
cd "$(dirname "$0")/../web"
pnpm() { corepack pnpm@12.16.1 "$@"; }

step() { printf '\n== %s\n' "$1"; }

# axe is imported in web/e2e/fixtures/qa.ci.ts alone, which refuses to run off GitHub Actions (MA-304, MA-362: "No AXE
# testing should be done on local"). Every form an import takes counts (from, a bare import, import(), require()), of
# @axe-core/* and of axe-core itself, in e2e/, src/ and the folder's own top-level files. It fails closed: a folder it
# cannot read, or a grep that errors, fails; and it first finds a string it knows is there in each folder, so a read that
# sees nothing fails rather than passing (lesson 49). scripts/web_gates_selftest.sh plants each fault and expects it.
axe_check() {
  local root=${1%/} rc out known f
  local imports="(^|[^[:alnum:]_$.])(from|import|require)[[:space:]]*[(]?[[:space:]]*['\"\`](@axe-core/[^'\"\`]+|axe-core(/[^'\"\`]*)?)['\"\`]"
  local -a files=()
  for f in e2e src; do
    [[ -d "$root/$f" ]] || { echo "axe check: no $f/ under $root" >&2; return 1; }
  done
  # The known strings: the suite imports Playwright's test, and the app imports its own #lib.
  for f in "e2e:from ['\"]@playwright/test['\"]" "src:from ['\"]#lib/"; do
    set +e
    known=$(grep -rlE -- "${f#*:}" "$root/${f%%:*}" | wc -l | tr -d ' ')
    set -e
    [[ "$known" -ge 1 ]] || { echo "axe check: read nothing under ${f%%:*}/ (no file matched a string known to be there)" >&2; return 1; }
  done
  while IFS= read -r f; do files+=("$f"); done < <(find "$root" -maxdepth 1 -type f \( -name '*.ts' -o -name '*.js' -o -name '*.mjs' -o -name '*.cjs' -o -name '*.mts' -o -name '*.cts' \))
  set +e
  out=$(grep -rlE -- "$imports" "$root/e2e" "$root/src" ${files[@]+"${files[@]}"})
  rc=$?
  set -e
  (( rc <= 1 )) || { echo "axe check: grep failed (exit $rc) reading $root" >&2; return 1; }
  local count
  count=$(printf '%s\n' "$out" | grep -c . || true)
  if [[ "$count" != 1 || "$out" != "$root/e2e/fixtures/qa.ci.ts" ]]; then
    echo "axe check: axe must be imported in e2e/fixtures/qa.ci.ts alone; $count file(s) import it:" >&2
    [[ -z "$out" ]] || printf '  %s\n' "${out//$root\//}" >&2
    return 1
  fi
  echo "axe check: one importer, e2e/fixtures/qa.ci.ts"
}

# The owner's own figures load under `pnpm dev:local` alone (MA-378, web/local-figures.ts). The gate's one build runs with
# the flag set and a canary file of made-up figures carrying a random marker; the marker must reach no file of the build,
# and no file there may be named household-local*. It fails closed and first reads a string it knows is in the build (the
# CSP's sha256- hash in index.html), so a read that sees nothing fails rather than passing (lesson 49).
# scripts/web_gates_selftest.sh plants the marker and expects the refusal.
local_figures_check() {
  local root=${1%/} marker=$2 known out rc count named
  [[ -n "$marker" ]] || { echo "local figures check: no marker given" >&2; return 1; }
  [[ -f "$root/index.html" ]] || { echo "local figures check: no index.html under $root (read nothing)" >&2; return 1; }
  known=$(grep -cF 'sha256-' "$root/index.html" || true)
  [[ "$known" -ge 1 ]] || { echo "local figures check: read nothing (index.html carries no sha256- hash)" >&2; return 1; }
  set +e
  out=$(grep -rlF -- "$marker" "$root")
  rc=$?
  set -e
  (( rc <= 1 )) || { echo "local figures check: grep failed (exit $rc) reading $root" >&2; return 1; }
  count=$(printf '%s\n' "$out" | grep -c . || true)
  if [[ "$count" != 0 ]]; then
    echo "local figures check: the build carries the local figures' canary in $count file(s):" >&2
    printf '  %s\n' "${out//$root\//}" >&2
    return 1
  fi
  named=$(find "$root" -name 'household-local*' | wc -l | tr -d ' ')
  [[ "$named" == 0 ]] || { echo "local figures check: the build has $named file(s) named household-local*" >&2; return 1; }
  echo "local figures check: no canary in the build"
}

# No web build carries the stub sign-in (MA-417, planted test 4 of docs/backend/auth-design.md 6.6; it replaces MA-198's
# grep for auth/local and keeps that refusal, lesson 22). It reads the build with grep -c, file by file, and fails closed:
# a folder or index.html it cannot find, a grep that errors, or a count it cannot read is a failure. It first counts a
# string every build carries (the CSP's sha256- hash, which the gate already requires in index.html) with the same reader,
# so a read that sees nothing fails rather than passing (lesson 49); then it counts each forbidden string and fails on
# any count above 0, naming the string and the file. scripts/web_gates_selftest.sh plants each string and expects it.
stub_strings=('/v1/auth/local' 'auth/local' 'mp_local_session' 'StubSession' 'mp.session')
# stub_count <fixed string> <folder>: prints "<count> <file>" for each file under the folder holding the string.
stub_count() {
  local out rc line n
  set +e
  out=$(grep -rcF -- "$1" "$2")
  rc=$?
  set -e
  (( rc <= 1 )) || { echo "stub check: grep failed (exit $rc) reading $2" >&2; return 1; }
  while IFS= read -r line; do
    [[ -n "$line" ]] || continue
    n=${line##*:}
    [[ "$n" =~ ^[0-9]+$ ]] || { echo "stub check: cannot read grep's count in: $line" >&2; return 1; }
    if (( n > 0 )); then printf '%s %s\n' "$n" "${line%:*}"; fi
  done <<<"$out"
  return 0
}
stub_check() {
  local root=${1%/} s out line file known=0 bad=0
  [[ -d "$root" ]] || { echo "stub check: no build folder at $root" >&2; return 1; }
  [[ -f "$root/index.html" ]] || { echo "stub check: no index.html under $root (read nothing)" >&2; return 1; }
  out=$(stub_count 'sha256-' "$root") || return 1
  while IFS= read -r line; do [[ -z "$line" ]] || known=$((known + ${line%% *})); done <<<"$out"
  (( known >= 1 )) || { echo "stub check: read nothing (no file under $root carries the CSP's sha256- hash)" >&2; return 1; }
  for s in "${stub_strings[@]}"; do
    out=$(stub_count "$s" "$root") || return 1
    while IFS= read -r line; do
      [[ -n "$line" ]] || continue
      bad=$((bad + 1))
      file=${line#* }
      echo "stub check: the build carries \"$s\" in ${file#"$root"/}: ${line%% *} line(s)" >&2
    done <<<"$out"
  done
  (( bad == 0 )) || { echo "stub check: the stub sign-in is in the build ($bad hit(s)); see docs/backend/auth-design.md 6.7" >&2; return 1; }
  echo "stub check: none of ${#stub_strings[@]} stub strings in the build (read $known known line(s))"
}

# The built page's CSP names no Google host and lets in no stylesheet host (MA-426: Google's sign-in is MyPaisa's own
# button and a top-level navigation to Google's page, which the CSP does not govern; MA-340: fonts and stylesheets are the
# app's own). It fails closed: no index.html, no CSP, a CSP with no default-src (a read that saw nothing, lesson 49) or
# no style-src is a failure. Each style-src source is read on its own, with no glob expanded, and must be a quoted
# keyword or hash ('self', 'unsafe-inline', 'sha256-...'): a host, with its scheme or without, a bare scheme or a * fails.
# Then "google", in any case, anywhere in the policy fails. scripts/web_gates_selftest.sh plants each and expects it.
csp_check() {
  local root=${1%/} csp style source known google
  local -a sources=()
  [[ -f "$root/index.html" ]] || { echo "csp check: no index.html under $root (read nothing)" >&2; return 1; }
  csp=$(grep -o 'http-equiv="content-security-policy" content="[^"]*"' "$root/index.html" || true)
  [[ -n "$csp" ]] || { echo "csp check: the built page has no CSP" >&2; return 1; }
  known=$(printf '%s\n' "$csp" | grep -c "default-src" || true)
  [[ "$known" == 1 ]] || { echo "csp check: read nothing (the CSP carries no default-src)" >&2; return 1; }
  style=$(printf '%s' "$csp" | grep -o "style-src [^;\"]*" || true)
  [[ -n "$style" ]] || { echo "csp check: the CSP has no style-src" >&2; return 1; }
  read -r -a sources <<<"${style#style-src }"
  (( ${#sources[@]} >= 1 )) || { echo "csp check: the CSP's style-src names no source" >&2; return 1; }
  for source in "${sources[@]}"; do
    [[ "$source" =~ ^\'[A-Za-z0-9+/=_-]+\'$ ]] \
      || { echo "csp check: the CSP's style-src names a host or a scheme ($source): $style" >&2; return 1; }
  done
  google=$(printf '%s\n' "$csp" | grep -ci "google" || true)
  [[ "$google" == 0 ]] || { echo "csp check: the CSP names Google: ${csp#*content=}" >&2; return 1; }
  echo "csp check: no Google and no style-src host in the CSP (${#sources[@]} style-src source(s))"
}

# The build step's own check (MA-194 R1-a1; its own mode since MA-435 R3-f1, so MA-194's ledger case proves it on a build
# rather than on a test that refuses first): the build carries the page, the service worker, the manifest and the
# app-site association, and the page's CSP has a script-src that carries SvelteKit's sha256- hash and no unsafe-inline.
# It fails closed: a folder that is not there fails, and a page with no CSP script-src fails. The gate's build step calls
# it, so there is one copy; scripts/web_gates_selftest.sh plants each fault and expects it.
build_files=(index.html service-worker.js manifest.webmanifest .well-known/apple-app-site-association)
build_check() {
  local root=${1%/} f csp script_src
  [[ -d "$root" ]] || { echo "build check: no build folder at $root" >&2; return 1; }
  for f in "${build_files[@]}"; do
    test -f "$root/$f" || { echo "the build has no $f" >&2; return 1; }
  done
  csp=$(grep -o 'http-equiv="content-security-policy" content="[^"]*"' "$root/index.html" || true)
  script_src=$(printf '%s' "$csp" | grep -o "script-src [^;\"]*" || true)
  [[ -n "$script_src" ]] || { echo "the built page has no CSP script-src" >&2; return 1; }
  [[ "$script_src" == *"'sha256-"* ]] || { echo "the CSP's script-src carries no SvelteKit hash: $script_src" >&2; return 1; }
  [[ "$script_src" != *"unsafe-inline"* ]] || { echo "the CSP's script-src allows unsafe-inline: $script_src" >&2; return 1; }
  echo "build check: ${#build_files[@]} files and a hashed script-src with no unsafe-inline"
}

# The release takes every file of the build (MA-461): the release's own check (scripts/release.py web-check: each file's
# type known, no link, no name the upload misreads), on the gate's build. Until MA-461 it ran on a push to main alone, so
# the PDF viewer's .mjs passed its pull request and stopped every release after the merge. It refuses a folder that is
# not there; scripts/web_gates_selftest.sh plants each fault and expects it.
release_check() {
  python3 "$PWD/../scripts/release.py" web-check --build "$1"
}

if [[ "${1:-}" == "--check-axe" ]]; then
  axe_check "${2:?--check-axe needs the web folder to check}"
  exit
fi
if [[ "${1:-}" == "--check-local-figures" ]]; then
  local_figures_check "${2:?--check-local-figures needs the build folder}" "${3:?--check-local-figures needs the marker}"
  exit
fi
if [[ "${1:-}" == "--check-stub" ]]; then
  stub_check "${2:?--check-stub needs the build folder}"
  exit
fi
if [[ "${1:-}" == "--check-csp" ]]; then
  csp_check "${2:?--check-csp needs the build folder}"
  exit
fi
if [[ "${1:-}" == "--check-release" ]]; then
  release_check "${2:?--check-release needs the build folder}"
  exit
fi
if [[ "${1:-}" == "--check-build" ]]; then
  build_check "${2:?--check-build needs the build folder}"
  exit
fi

step "install: pnpm-lock.yaml as committed"
pnpm install --frozen-lockfile --silent
step "api types: src/lib/api-types.d.ts matches backend/openapi.json"
fresh=$(mktemp)
canary=$(mktemp "${TMPDIR:-/tmp}/household-local.XXXXXX")
trap 'rm -f "$fresh" "$canary"' EXIT
pnpm --silent exec openapi-typescript ../backend/openapi.json -o "$fresh" >/dev/null
cmp -s "$fresh" src/lib/api-types.d.ts || { echo "api-types.d.ts is stale: run pnpm --dir web api:types" >&2; exit 1; }
step "types: svelte-check (strict, warnings fail), the service worker's own project"
pnpm --silent check
pnpm --silent exec tsc --noEmit -p tsconfig.sw.json
step "lint: eslint (typescript-eslint strict and stylistic, svelte), no warnings"
pnpm --silent lint
step "format: prettier"
pnpm --silent format:check
step "tests: vitest, 90% coverage of src/lib"
pnpm --silent test:coverage
# MA-35 review round 1 (R1-f4): the schedules run in Europe/London (ARCHITECTURE 5.3), and a test passed on a laptop
# in London while it failed on any other clock. The suite runs again on a clock east of London (Kolkata) and on one
# west of it with a half-hour offset (St John's, R2-a2), so a day or a run time worked out on the viewer's clock fails
# here. Before each rerun the clock's canary runs alone (R2-a1): it fails when the clock did not reach the tests (a
# config pinning them to London) or when the canary file is gone.
for clock in Asia/Kolkata America/St_Johns; do
  step "tests: vitest again on another clock (TZ=$clock), so nothing leans on London's (MA-35)"
  TZ=$clock MP_GATE_CLOCK=$clock pnpm --silent exec vitest run src/lib/stub/gate-clock.test.ts
  TZ=$clock MP_GATE_CLOCK=$clock pnpm --silent exec vitest run
done
step "axe: imported in e2e/fixtures/qa.ci.ts alone, and the check's selftest (MA-304, MA-362)"
axe_check "$PWD"
../scripts/web_gates_selftest.sh
step "build: adapter-static, the service worker, the CSP; with the local figures' flag and a canary (MA-378)"
marker="mypaisa-local-canary-$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')"
printf '{"schema":"household-v5","about":"%s"}\n' "$marker" >"$canary"
MYPAISA_FIGURES=local MYPAISA_LOCAL_FIGURES="$canary" pnpm --silent build >/dev/null
build_check build
step "the release takes every file of the build, each with its type (MA-461)"
release_check build
csp=$(grep -o 'http-equiv="content-security-policy" content="[^"]*"' build/index.html || true)
step "the owner's local figures are not in the build (MA-378)"
local_figures_check build "$marker"
step "fonts: from the app's own origin, preloaded, never from Google (MA-340)"
font_src=$(printf '%s' "$csp" | grep -o "font-src [^;\"]*" || true)
[[ "$font_src" == "font-src 'self'" ]] || { echo "the CSP's font-src is not 'self' alone: ${font_src:-none}" >&2; exit 1; }
# No stylesheet host at all, Google Fonts included, and no Google anywhere in the CSP (MA-426 took out Google's sign-in
# stylesheet, the one host style-src allowed since MA-185).
csp_check build
google=$( (grep -rlE 'fonts\.(googleapis|gstatic)\.com' build || true) | wc -l | tr -d ' ')
[[ "$google" == 0 ]] || { echo "the build names Google Fonts in $google file(s)" >&2; exit 1; }
preloads=$( (grep -o 'as="font"' build/index.html || true) | wc -l | tr -d ' ')
[[ "$preloads" == 2 ]] || { echo "the built page preloads $preloads fonts, not the two" >&2; exit 1; }
for f in inter-latin-wght-normal.woff2 inter-latin-ext-wght-normal.woff2 nunito-figures-latin-800.woff2 nunito-figures-rupee-800.woff2; do
  test -s "build/fonts/$f" || { echo "the build has no fonts/$f" >&2; exit 1; }
done
step "the stub sign-in is not in the build (MA-198, MA-417)"
stub_check build
if [[ "${1:-}" != "--offline" ]]; then
  step "dependencies: pnpm audit, no high or critical advisory"
  pnpm audit --audit-level high
fi
printf '\nweb gates: all passed\n'

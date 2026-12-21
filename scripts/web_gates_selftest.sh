#!/usr/bin/env bash
# The web gate's axe check, its local-figures canary check (MA-378), its stub sign-in check (MA-417), its CSP check (MA-426), its build check (MA-194, MA-435 R3-f1) and its release check (MA-461), proved to bite (MA-304, MA-362; lessons 12, 16 and 49 of .claude/rules/independent-review.md).
# Each case copies web/e2e, web/src and web's top-level files into a fresh folder, plants one fault, runs the gate's own
# check on it (scripts/web_gates.sh --check-axe) and expects the failure it names; the untouched copy must pass, so the
# harness makes no failure of its own. scripts/web_gates.sh runs this after the check; run it alone the same way.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
web="$here/../web"
gate="$here/web_gates.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
passed=0
failed=0

fresh() {
  local dir="$work/$1"
  mkdir -p "$dir"
  cp -R "$web/e2e" "$web/src" "$dir/"
  find "$web" -maxdepth 1 -type f \( -name '*.ts' -o -name '*.js' -o -name '*.json' \) -exec cp {} "$dir/" \;
  printf '%s' "$dir"
}

# expect <case> <dir> <pass|text the failure must say>
expect() {
  local name=$1 dir=$2 want=$3 out rc
  set +e
  out=$("$gate" --check-axe "$dir" 2>&1)
  rc=$?
  set -e
  if [[ "$want" == pass ]]; then
    if (( rc == 0 )); then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL %s: expected a pass, got exit %s:\n%s\n' "$name" "$rc" "$out"; fi
  elif (( rc != 0 )) && [[ "$out" == *"$want"* ]]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    printf 'FAIL %s: expected a failure saying "%s", got exit %s:\n%s\n' "$name" "$want" "$rc" "$out"
  fi
}

many='axe must be imported in e2e/fixtures/qa.ci.ts alone'

d=$(fresh clean); expect "the tree as it is" "$d" pass

d=$(fresh second-in-e2e)
printf "import AxeBuilder from '@axe-core/playwright';\nexport const a = AxeBuilder;\n" >"$d/e2e/specs/planted.spec.ts"
expect "a second importer in e2e" "$d" "2 file(s) import it"

d=$(fresh second-in-src)
printf "import axe from 'axe-core';\nexport const a = axe;\n" >"$d/src/lib/planted.ts"
expect "axe-core itself, imported in src" "$d" "2 file(s) import it"

d=$(fresh dynamic)
printf "export const load = () => import('@axe-core/playwright');\n" >"$d/e2e/pages/planted.ts"
expect "a dynamic import()" "$d" "2 file(s) import it"

d=$(fresh bare)
printf "import '@axe-core/playwright';\n" >"$d/e2e/pages/planted.ts"
expect "a bare side-effect import" "$d" "2 file(s) import it"

d=$(fresh required)
printf "const axe = require(\"axe-core\");\nmodule.exports = axe;\n" >"$d/planted.cjs"
expect "a require() in a top-level file" "$d" "2 file(s) import it"

d=$(fresh zero)
sed -i.bak -e "s#@axe-core/playwright#@example/not-axe#g" "$d/e2e/fixtures/qa.ci.ts" && rm -f "$d/e2e/fixtures/qa.ci.ts.bak"
expect "no importer at all" "$d" "0 file(s) import it"

d=$(fresh gone)
rm "$d/e2e/fixtures/qa.ci.ts"
expect "qa.ci.ts deleted" "$d" "0 file(s) import it"

d=$(fresh moved)
mv "$d/e2e/fixtures/qa.ci.ts" "$d/e2e/fixtures/qa.ts"
expect "the one importer is another file" "$d" "$many"

d=$(fresh no-src)
rm -rf "$d/src"
expect "src/ missing" "$d" "no src/ under"

d=$(fresh blind-e2e)
find "$d/e2e" -type f -exec sed -i.bak -e "s#@playwright/test#@example/test#g" {} \; && find "$d/e2e" -name '*.bak' -delete
expect "a read of e2e/ that sees nothing" "$d" "read nothing under e2e/"

# The local-figures canary check (MA-378): a made-up build folder with the CSP's known string; a planted marker in any
# file, or a file named household-local*, is refused; a clean folder passes; an empty folder fails (it read nothing).
# expect_local <case> <dir> <pass|text the failure must say>
expect_local() {
  local name=$1 dir=$2 want=$3 out rc
  set +e
  out=$("$gate" --check-local-figures "$dir" "$marker" 2>&1)
  rc=$?
  set -e
  if [[ "$want" == pass ]]; then
    if (( rc == 0 )); then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL %s: expected a pass, got exit %s:\n%s\n' "$name" "$rc" "$out"; fi
  elif (( rc != 0 )) && [[ "$out" == *"$want"* ]]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    printf 'FAIL %s: expected a failure saying "%s", got exit %s:\n%s\n' "$name" "$want" "$rc" "$out"
  fi
}
marker="mypaisa-local-canary-selftest-$$"
build() {
  local dir="$work/$1"
  mkdir -p "$dir/_app/immutable/chunks"
  printf '<meta http-equiv="content-security-policy" content="script-src %s">\n' "'self' 'sha256-abc='" >"$dir/index.html"
  printf 'export default null;\n' >"$dir/_app/immutable/chunks/household.js"
  printf '%s' "$dir"
}

d=$(build local-clean); expect_local "a build with no canary" "$d" pass

d=$(build local-planted)
printf 'export default {"schema":"household-v5","about":"%s"};\n' "$marker" >"$d/_app/immutable/chunks/household.js"
expect_local "the canary's marker planted in a chunk" "$d" "carries the local figures' canary in 1 file(s)"

d=$(build local-named)
printf '{}\n' >"$d/household-local.json"
expect_local "a file named household-local*" "$d" "named household-local*"

d="$work/local-empty"; mkdir -p "$d"
expect_local "an empty build folder" "$d" "read nothing"

d=$(build local-blind)
printf '<meta http-equiv="content-security-policy" content="script-src %s">\n' "'self'" >"$d/index.html"
expect_local "an index.html with no known string" "$d" "read nothing"

# The stub sign-in check (MA-417, planted test 4 of docs/backend/auth-design.md 6.6): the same made-up build folder,
# with the CSP's sha256- hash as the string every build carries. Each forbidden string planted in one file is refused,
# naming that string and that file; the untouched folder passes, so the harness makes no failure of its own; an empty
# folder, an index.html with no known string, a missing folder and a file grep cannot read all fail closed.
# expect_stub <case> <dir> <pass|text the failure must say>
expect_stub() {
  local name=$1 dir=$2 want=$3 out rc
  set +e
  out=$("$gate" --check-stub "$dir" 2>&1)
  rc=$?
  set -e
  if [[ "$want" == pass ]]; then
    if (( rc == 0 )); then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL %s: expected a pass, got exit %s:\n%s\n' "$name" "$rc" "$out"; fi
  elif (( rc != 0 )) && [[ "$out" == *"$want"* ]]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    printf 'FAIL %s: expected a failure saying "%s", got exit %s:\n%s\n' "$name" "$want" "$rc" "$out"
  fi
}

d=$(build stub-clean); expect_stub "a build with no stub" "$d" pass

d=$(build stub-v1-route)
printf 'export const go = () => fetch("/v1/auth/local", { method: "POST" });\n' >"$d/_app/immutable/chunks/household.js"
expect_stub "/v1/auth/local in a chunk" "$d" 'the build carries "/v1/auth/local" in _app/immutable/chunks/household.js: 1 line(s)'

d=$(build stub-route)
printf 'export const go = (base) => fetch(base + "auth/local");\n' >"$d/_app/immutable/chunks/household.js"
expect_stub "auth/local without /v1/ (MA-198's refusal, kept)" "$d" 'the build carries "auth/local" in _app/immutable/chunks/household.js: 1 line(s)'

d=$(build stub-cookie)
mkdir -p "$d/_app/immutable/assets"
printf 'document.cookie = "mp_local_session=akash";\n' >"$d/_app/immutable/assets/odd name:1.js"
expect_stub "mp_local_session in a file whose name has a space and a colon" "$d" 'the build carries "mp_local_session" in _app/immutable/assets/odd name:1.js: 1 line(s)'

d=$(build stub-class)
mkdir -p "$d/_app/immutable/nodes"
printf 'class StubSession {}\nexport { StubSession };\n' >"$d/_app/immutable/nodes/0.js"
expect_stub "StubSession in a node, twice" "$d" 'the build carries "StubSession" in _app/immutable/nodes/0.js: 2 line(s)'

d=$(build stub-storage)
printf 'self.addEventListener("fetch", () => localStorage.getItem("mp.session"));\n' >"$d/service-worker.js"
expect_stub "mp.session in the service worker" "$d" 'the build carries "mp.session" in service-worker.js: 1 line(s)'

d=$(build stub-index)
printf '<script>sessionStorage.removeItem("mp.session")</script>\n' >>"$d/index.html"
expect_stub "mp.session in index.html" "$d" 'the build carries "mp.session" in index.html: 1 line(s)'

d=$(build stub-dot)
printf 'export const k = "mp-session";\n' >"$d/_app/immutable/chunks/household.js"
expect_stub "mp-session is not mp.session (the dot is literal)" "$d" pass

d="$work/stub-empty"; mkdir -p "$d"
expect_stub "an empty build folder" "$d" "read nothing"

d=$(build stub-blind)
printf '<meta http-equiv="content-security-policy" content="script-src %s">\n' "'self'" >"$d/index.html"
expect_stub "a build with no known string" "$d" "read nothing"

expect_stub "no build folder" "$work/stub-missing" "no build folder at"

d=$(build stub-unreadable)
chmod 000 "$d/_app/immutable/chunks/household.js"
if [[ -r "$d/_app/immutable/chunks/household.js" ]]; then
  printf 'note: the unreadable-file case cannot run as root (chmod 000 leaves the file readable); not counted\n'
else
  expect_stub "a chunk grep cannot read" "$d" "grep failed"
fi
chmod 644 "$d/_app/immutable/chunks/household.js"

# The CSP check (MA-426): a made-up index.html carrying the CSP a build emits. A host planted in style-src is refused,
# Google's sign-in stylesheet (the one host allowed from MA-185 until MA-426) and Google Fonts included, with its scheme
# or without, a bare scheme or a * (never expanded as a glob); Google named anywhere else in the CSP is refused; the
# untouched policy passes, so the harness makes no failure of its own; no index.html, no CSP, a CSP with no default-src
# and no style-src all fail closed.
# expect_csp <case> <dir> <pass|text the failure must say>
expect_csp() {
  local name=$1 dir=$2 want=$3 out rc
  set +e
  out=$("$gate" --check-csp "$dir" 2>&1)
  rc=$?
  set -e
  if [[ "$want" == pass ]]; then
    if (( rc == 0 )); then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL %s: expected a pass, got exit %s:\n%s\n' "$name" "$rc" "$out"; fi
  elif (( rc != 0 )) && [[ "$out" == *"$want"* ]]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    printf 'FAIL %s: expected a failure saying "%s", got exit %s:\n%s\n' "$name" "$want" "$rc" "$out"
  fi
}
csp_page() {
  local dir="$work/$1"
  mkdir -p "$dir"
  printf '<meta http-equiv="content-security-policy" content="%s">\n' "$2" >"$dir/index.html"
  printf '%s' "$dir"
}
script_src="script-src 'self' 'sha256-abc='"
rest="font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; object-src 'none'"
policy() { printf "default-src 'self'; %s; style-src %s; %s" "${3:-$script_src}" "$1" "${2:-$rest}"; }
host='names a host or a scheme'

d=$(csp_page csp-clean "$(policy "'self' 'unsafe-inline'")"); expect_csp "the policy as a build emits it" "$d" pass
d=$(csp_page csp-hash "$(policy "'self' 'sha256-Zm9v+/='")"); expect_csp "a style hash" "$d" pass
d=$(csp_page csp-gsi "$(policy "'self' 'unsafe-inline' https://accounts.google.com/gsi/style")")
expect_csp "Google's sign-in stylesheet, allowed until MA-426" "$d" "$host (https://accounts.google.com/gsi/style)"
d=$(csp_page csp-fonts "$(policy "'self' https://fonts.googleapis.com 'unsafe-inline'")")
expect_csp "Google Fonts in style-src" "$d" "$host (https://fonts.googleapis.com)"
d=$(csp_page csp-bare-host "$(policy "'self' cdn.example.com")")
expect_csp "a host with no scheme" "$d" "$host (cdn.example.com)"
d=$(csp_page csp-scheme "$(policy "'self' https:")")
expect_csp "a bare scheme" "$d" "$host (https:)"
d=$(csp_page csp-star "$(policy "'self' *")")
expect_csp "a * (not expanded as a glob)" "$d" "$host (*)"
d=$(csp_page csp-script "$(policy "'self' 'unsafe-inline'" "" "script-src 'self' https://accounts.google.com/gsi/client")")
expect_csp "Google's script in script-src" "$d" "the CSP names Google"
d=$(csp_page csp-frame "$(policy "'self' 'unsafe-inline'" "connect-src 'self'; frame-src https://ACCOUNTS.GOOGLE.COM/gsi/")")
expect_csp "Google's frames in frame-src, in capitals" "$d" "the CSP names Google"
d=$(csp_page csp-connect "$(policy "'self' 'unsafe-inline'" "connect-src 'self' https://oauth2.googleapis.com")")
expect_csp "a Google host in connect-src" "$d" "the CSP names Google"
d=$(csp_page csp-no-style "default-src 'self'; $script_src; $rest")
expect_csp "no style-src" "$d" "the CSP has no style-src"
d=$(csp_page csp-blind "$script_src; style-src 'self'; $rest")
expect_csp "a CSP with no default-src (read nothing)" "$d" "read nothing"
d="$work/csp-no-meta"; mkdir -p "$d"; printf '<html><head></head></html>\n' >"$d/index.html"
expect_csp "a page with no CSP" "$d" "the built page has no CSP"
expect_csp "no index.html" "$work/csp-missing" "no index.html under"

# The build step's own check (MA-194 R1-a1, its own mode since MA-435 R3-f1): a made-up build folder carrying the four
# files and a hashed script-src passes, so the harness makes no failure of its own; each file taken away is refused,
# naming it; a page with no script-src, one with no hash and one that allows unsafe-inline are refused; a folder that is
# not there fails closed.
# expect_build <case> <dir> <pass|text the failure must say>
expect_build() {
  local name=$1 dir=$2 want=$3 out rc
  set +e
  out=$("$gate" --check-build "$dir" 2>&1)
  rc=$?
  set -e
  if [[ "$want" == pass ]]; then
    if (( rc == 0 )); then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL %s: expected a pass, got exit %s:\n%s\n' "$name" "$rc" "$out"; fi
  elif (( rc != 0 )) && [[ "$out" == *"$want"* ]]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    printf 'FAIL %s: expected a failure saying "%s", got exit %s:\n%s\n' "$name" "$want" "$rc" "$out"
  fi
}
# whole_build <case> [script-src]: a build folder with the page, the service worker, the manifest and the association
whole_build() {
  local dir="$work/$1"
  mkdir -p "$dir/.well-known"
  printf '<meta http-equiv="content-security-policy" content="default-src %s; %s; style-src %s">\n' "'self'" "${2:-script-src 'self' 'sha256-abc='}" "'self'" >"$dir/index.html"
  printf 'self.addEventListener("install", () => undefined);\n' >"$dir/service-worker.js"
  printf '{"name":"MyPaisa","background_color":"#13213A"}\n' >"$dir/manifest.webmanifest"
  printf '{"applinks":{}}\n' >"$dir/.well-known/apple-app-site-association"
  printf '%s' "$dir"
}

d=$(whole_build build-clean); expect_build "a build with its four files and a hashed script-src" "$d" pass
for f in index.html service-worker.js manifest.webmanifest .well-known/apple-app-site-association; do
  d=$(whole_build "build-no-${f//\//-}"); rm "$d/$f"
  expect_build "the build without $f" "$d" "the build has no $f"
done
d=$(whole_build build-no-script "connect-src 'self'"); expect_build "a page with no script-src" "$d" "the built page has no CSP script-src"
d=$(whole_build build-no-hash "script-src 'self'"); expect_build "a script-src with no hash" "$d" "carries no SvelteKit hash"
d=$(whole_build build-inline "script-src 'self' 'sha256-abc=' 'unsafe-inline'"); expect_build "a script-src that allows unsafe-inline" "$d" "allows unsafe-inline"
expect_build "no build folder" "$work/build-missing" "no build folder at"

# The release takes every file of the build (MA-461): the gate runs the release's own check (scripts/release.py
# web-check), so a kind of file the release cannot type fails the pull request that brings it. A whole build with the PDF
# viewer's .mjs passes; a kind with no type is refused by its name; a folder that is not there fails closed; and the
# gate itself calls the check on the build it makes.
# expect_release <case> <dir> <pass|text the failure must say>
expect_release() {
  local name=$1 dir=$2 want=$3 out rc
  set +e
  out=$("$gate" --check-release "$dir" 2>&1)
  rc=$?
  set -e
  if [[ "$want" == pass ]]; then
    if (( rc == 0 )); then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL %s: expected a pass, got exit %s:\n%s\n' "$name" "$rc" "$out"; fi
  elif (( rc != 0 )) && [[ "$out" == *"$want"* ]]; then
    passed=$((passed + 1))
  else
    failed=$((failed + 1))
    printf 'FAIL %s: expected a failure saying "%s", got exit %s:\n%s\n' "$name" "$want" "$rc" "$out"
  fi
}
release_build() {
  local dir; dir=$(whole_build "$1")
  mkdir -p "$dir/_app/immutable/assets"
  printf 'export default null;\n' >"$dir/_app/immutable/assets/pdf.worker.min.B5Yc7dP4.mjs"
  printf '%s' "$dir"
}
d=$(release_build release-clean); expect_release "a build with the PDF viewer's .mjs" "$d" pass
d=$(release_build release-unknown); printf 'x' >"$d/_app/immutable/assets/planted.Ab12.xyz"
expect_release "a kind of file the release has no type for" "$d" "planted.Ab12.xyz: the release names no Content-Type for .xyz"
expect_release "no build folder for the release" "$work/release-missing" "no web build at"
if [[ $(grep -cx 'release_check build' "$gate") == 1 ]]; then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL the gate does not run the release check on its own build, once\n'; fi

# The second clock's canary (MA-35 review round 2, R2-a1): the canary passes when the suite runs on the clock the gate
# names, and fails when the tests run on another (as a config pinning them to London would make them).
canary() { (cd "$web" && TZ="$1" MP_GATE_CLOCK="$2" corepack pnpm@12.16.1 --silent exec vitest run src/lib/stub/gate-clock.test.ts >/dev/null 2>&1); }
if canary Asia/Kolkata Asia/Kolkata; then passed=$((passed + 1)); else failed=$((failed + 1)); printf 'FAIL the clock canary on its own clock: expected a pass\n'; fi
if canary Europe/London Asia/Kolkata; then failed=$((failed + 1)); printf 'FAIL the clock canary with the tests on London: expected a failure\n'; else passed=$((passed + 1)); fi

printf 'web gates selftest: %s passed, %s failed\n' "$passed" "$failed"
(( failed == 0 ))

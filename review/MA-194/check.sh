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
  # the gate runs the release's own check on its build (MA-461)
  cp scripts/release.py "$dir/scripts/"
  cp backend/openapi.json "$dir/backend/"
  # the whole of DS v1: the web tests read its tokens, motion, ios.css, fonts.css and font files (MA-340)
  mkdir -p "$dir/docs/design" && cp -R docs/design/ds-v1 "$dir/docs/design/"
  # the design figure set, its scenes and its future plans: the stub's tests hold web/src/lib/stub's copies of them
  # equal, byte for byte (MA-380)
  mkdir -p "$dir/docs/design/figures" && cp docs/design/figures/household-v5.json docs/design/figures/scenes-v5.json docs/design/figures/future-plans-v5.json "$dir/docs/design/figures/"
  # Home's (both reads), Assets', Debts', Investments', the money trail's, the pensions', the pictures', the islands' and the drawn debts' goldens: the web suite's golden tests read them from the backend's folder (MA-388, MA-477, MA-217, MA-459, MA-469, MA-471, MA-489, MA-496, MA-497)
  mkdir -p "$dir/backend/tests/golden" && cp -R backend/tests/golden/home backend/tests/golden/home-page backend/tests/golden/assets backend/tests/golden/debts backend/tests/golden/investments backend/tests/golden/trails backend/tests/golden/pensions backend/tests/golden/pictures backend/tests/golden/isles backend/tests/golden/debt-drawn "$dir/backend/tests/golden/"
  # the kinds' newest versions: the stub's test holds its table of each kind's day fields equal to them (MA-452)
  mkdir -p "$dir/backend/src/mypaisa_agent/seed" && cp backend/src/mypaisa_agent/seed/kinds.json "$dir/backend/src/mypaisa_agent/seed/"
  locked cp -c -R web "$dir/web" 2>/dev/null || locked cp -R web "$dir/web"
  rm -rf "$dir/web/build" "$dir/web/.svelte-kit"
  echo "$dir"
}

# MP_WEB_BUILD (MA-377): review-nightly.yml sets it to its own clean gate's build (MA-470), so a check that needs only a
# built app reads a throwaway copy of it rather than install and build the app again. Unset (the laptop), every
# check builds as before. Set to a folder that holds no built app, a check that would read it fails.
# take_build DIR: a throwaway copy of MP_WEB_BUILD at DIR/web/build.
take_build() {
  [[ -f "$MP_WEB_BUILD/index.html" ]] || { echo "MP_WEB_BUILD ($MP_WEB_BUILD) holds no built app: no index.html" >&2; return 1; }
  mkdir -p "$1/web/build" && cp -R "$MP_WEB_BUILD/." "$1/web/build/"
}

# refuses DIR WORDS...: the gate must fail in DIR, once, and say each of WORDS (MA-440: one run for several plants). The
# gate's output is left in gate_out for only_planted.
gate_out=
refuses() {
  local out dir=$1 w; shift
  if out=$(bash "$dir/scripts/web_gates.sh" --offline 2>&1); then echo "the web gate passed: $*" >&2; return 1; fi
  gate_out=$out
  for w in "$@"; do
    grep -qE -- "$w" <<<"$out" || { echo "the web gate failed, but not with: $w" >&2; tail -5 <<<"$out" >&2; return 1; }
  done
}

# only_planted: in gate_out, the gate failed at its tests and only on the two plants (MA-377, lesson 16): every test
# Vitest reports failed is one of csp.test.ts's, failing on unsafe-inline, or curtain.test.ts's one manifest test,
# failing on the missing manifest; each plant failed at least one; Vitest's own counts of failed tests and files agree
# with what was read, and it reported no unhandled error. A harness that broke anything else in the copy fails here, so
# the clean gate run the nightly leaves out (refusals, with MP_WEB_BUILD set) is not needed to show the copy is sound. Vitest
# colours its output on CI, so its colour codes are stripped first. Since MA-477 the tests run in named projects, and Vitest
# writes the project between FAIL and the file (|node| plain, node in colour): it is read with or without one, and a FAIL
# line in any other form is a failure, never skipped (lesson 12). only_planted_bites holds the forms.
only_planted() {
  python3 -I -c 'import re, sys
out = re.sub(r"\x1b\[[0-9;]*m", "", sys.stdin.read())
lines = out.splitlines()
plants = {"src/lib/auth/csp.test.ts": "unsafe-inline", "src/lib/components/shell/curtain.test.ts": "no manifest.webmanifest"}
fails = []  # (file, the first line of its error, the FAIL line)
unread = []  # FAIL lines in a form not known here
for i, line in enumerate(lines):
    if not re.match(r"^ ?FAIL ", line):
        continue
    m = re.match(r"^ ?FAIL +(?:\|[\w-]+\| +|[\w-]+ +)?(\S+\.test\.ts) +[>\[]", line)
    if not m:
        unread.append(line.strip())
    else:
        err = next((x.strip() for x in lines[i + 1:] if x.strip()), "")
        fails.append((m.group(1), err, line.strip()))
bad = [f"{name}: {err}" for f, err, name in fails if f not in plants or plants[f] not in err]
bad += [f"cannot read the FAIL line: {line}" for line in unread]
tests = re.search(r"^\s*Tests\s+(\d+) failed", out, re.M)
files = re.search(r"^\s*Test Files\s+(\d+) failed", out, re.M)
manifest = sum(f == "src/lib/components/shell/curtain.test.ts" for f, _, _ in fails)
if not fails or not tests or not files:
    bad.append("read no failed test, or no Vitest summary of failed tests and files")
else:
    if int(tests.group(1)) != len(fails):
        bad.append(f"Vitest counts {tests.group(1)} failed tests, but {len(fails)} were read")
    if int(files.group(1)) != len({f for f, _, _ in fails}):
        bad.append(f"Vitest counts {files.group(1)} failed files, but the failed tests are in {sorted({f for f, _, _ in fails})}")
if set(plants) - {f for f, _, _ in fails}:
    bad.append(f"no test failed in {sorted(set(plants) - {f for f, _, _ in fails})}")
if manifest > 1:
    bad.append(f"{manifest} tests failed in curtain.test.ts, not the one manifest test")
if re.search(r"Unhandled (Error|Rejection)", out):
    bad.append("Vitest reported an unhandled error")
if bad:
    sys.exit("the planted copy failed on more than its plants:\n  " + "\n  ".join(bad))' <<<"$gate_out"
}

# only_planted_bites: only_planted passes the two plants in each form Vitest prints a failed test's line, and refuses each
# planted fault in its own words (lessons 12, 16, 20). The refusals case runs it before it makes its copies, so a parser
# that cannot read Vitest's lines says so at once rather than after the gate's ten minutes.
only_planted_bites() {
  local esc=$'\x1b' gate_out name want form out got i
  local csp="src/lib/auth/csp.test.ts > the CSP > no script runs inline"
  local csp_err="AssertionError: expected [ 'self', 'unsafe-inline' ] to not include 'unsafe-inline'"
  local manifest="src/lib/components/shell/curtain.test.ts > the curtain > the manifest"
  local manifest_err="Error: no manifest.webmanifest: /x/web/static/manifest.webmanifest is missing"
  local other="src/lib/a.test.ts > a > b" broken=$'\nError: broken'
  local plain=' FAIL ' project=' FAIL  |node|'
  local colour="${esc}[41m${esc}[1m FAIL ${esc}[22m${esc}[49m ${esc}[30m${esc}[43m node ${esc}[49m${esc}[39m"
  local -a names=() wants=() outs=()
  # planted FORM FILES TESTS [LINES]: a gate's output with both plants' failures, each line opening as FORM does, LINES
  # after them, and Vitest's counts of failed files and tests
  planted() {
    printf '%s\n' "$1 $csp" "$csp_err" "" "$1 $manifest" "$manifest_err" "" "${4:-}" \
      " Test Files  $2 failed | 204 passed (206)" "      Tests  $3 failed | 2200 passed (2202)"
  }
  # add NAME WANT OUT: only_planted refuses OUT, saying WANT (a regular expression); with no WANT, it passes OUT
  add() { names+=("$1"); wants+=("$2"); outs+=("$3"); }
  for form in "$plain" "$project" "$colour"; do
    add "the plants alone, '$form'" "" "$(planted "$form" 2 2)"
    add "another test failed, '$form'" "src/lib/a.test.ts > a > b: Error: broken" "$(planted "$form" 3 3 "$form $other$broken")"
  done
  add "a plant failed for another reason" "no script runs inline: Error: broken" \
    "$(planted "$project" 2 2 | sed 's/^AssertionError.*/Error: broken/')"
  add "a file that did not load" "src/lib/a.test.ts \[ src/lib/a.test.ts \]: Error: broken" \
    "$(planted "$project" 3 2 "$project src/lib/a.test.ts [ src/lib/a.test.ts ]$broken")"
  add "a FAIL line in a form it does not know" "cannot read the FAIL line: FAIL  <node> src/lib/a.test.ts" \
    "$(planted "$project" 2 2 " FAIL  <node> $other$broken")"
  add "a count that disagrees" "Vitest counts 3 failed tests, but 2 were read" "$(planted "$project" 2 3)"
  add "one plant alone" "no test failed in \['src/lib/components/shell/curtain.test.ts'\]" \
    "$(planted "$project" 1 1 | grep -vF -- "$manifest")"
  add "no test ran" "read no failed test" "the types step failed"
  for i in "${!names[@]}"; do
    name=${names[$i]}; want=${wants[$i]}; gate_out=${outs[$i]}
    if out=$(only_planted 2>&1); then got=0; else got=1; fi
    if [[ -z "$want" ]]; then
      [[ $got == 0 ]] || { echo "only_planted refused good output ($name): $out" >&2; return 1; }
    else
      [[ $got == 1 ]] || { echo "only_planted passed a planted fault ($name)" >&2; return 1; }
      grep -qE -- "$want" <<<"$out" || { echo "only_planted refused a planted fault ($name), but not with: $want: $out" >&2; return 1; }
    fi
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

# dark_variant_held < CSS: Tailwind's dark: variant is emitted inside the system's dark mode alone. It walks the CSS's
# blocks (comments, then quoted strings, skipped), and each ":root:not(.t-light) *" must have a "prefers-color-scheme:dark"
# @media among the blocks around it, one whose query has no "not" (MA-377 R2-a2); at least one must be found, and none
# outside such a block (MA-377 R1-a2).
dark_variant_held() {
  python3 -I -c 'import re, sys
css = sys.stdin.read()
needle, dark = ":root:not(.t-light) *", re.compile(r"@media[^{]*prefers-color-scheme\s*:\s*dark")
negated = re.compile(r"@media[^{]*\bnot\b", re.I)
stack, start, inside, outside, i = [], 0, 0, 0, 0
while i < len(css):
    ch = css[i]
    if css.startswith("/*", i):
        j = css.find("*/", i + 2)
        i = len(css) if j < 0 else j + 2
        continue
    if ch in "\"'"'"'":
        j = css.find(ch, i + 1)
        i = len(css) if j < 0 else j + 1
        continue
    if css.startswith(needle, i):
        if any(dark.search(p) and not negated.search(p) for p in stack):
            inside += 1
        else:
            outside += 1
    if ch == "{":
        stack.append(css[start:i])
        start = i + 1
    elif ch == "}":
        if not stack:
            sys.exit("the CSS closes a block it never opened")
        stack.pop()
        start = i + 1
    elif ch == ";":
        start = i + 1
    i += 1
if stack:
    sys.exit("the CSS leaves a block open")
if not inside or outside:
    sys.exit(f"the dark variant is inside prefers-color-scheme: dark {inside} time(s) and outside it {outside} time(s)")'
}

# dark_variant_bites: dark_variant_held passes good CSS and refuses each planted fault (MA-377 R2-a2, lesson 12): the
# variant with its @media wrapper removed, under a "not" query, and only inside a comment.
dark_variant_bites() {
  local v=".dark\\:x:where(:root:not(.t-light) *,:root:not(.t-light)){color:red}" name css want
  local -a cases=(
    "good|0|/* it's */@media (prefers-color-scheme:dark){$v}"
    "wrapper removed|1|$v"
    "a not query|1|@media not (prefers-color-scheme:dark){$v}"
    "between comments|1|@media (prefers-color-scheme:dark){/* $v */.y{color:blue}}"
  )
  for c in "${cases[@]}"; do
    name=${c%%|*}; c=${c#*|}; want=${c%%|*}; css=${c#*|}
    if dark_variant_held <<<"$css" 2>/dev/null; then got=0; else got=1; fi
    [[ $got == "$want" ]] || { echo "dark_variant_held on planted CSS ($name): exit $got, expected $want" >&2; return 1; }
  done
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
    only_planted_bites
    if [[ -n "${MP_WEB_BUILD:-}" ]]; then
      # CI (MA-377): the Web job's build of this commit passes the build check, then is refused with its manifest
      # taken away; the gate script and that build are all the check reads, so no copy of the app is made for it.
      d=$(mktemp -d); e=$(copy); trap 'rm -rf "$d" "$e"' EXIT
      mkdir -p "$d/scripts" && cp scripts/web_gates.sh "$d/scripts/"
      take_build "$d"
    else
      d=$(copy); e=$(copy); trap 'rm -rf "$d" "$e"' EXIT
      # An untouched copy passes the whole gate (lesson 16); the build the gate leaves is the one checked below.
      bash "$d/scripts/web_gates.sh" --offline >/dev/null
    fi
    build_refuses_no_manifest "$d"
    # One copy with both plants: the gate fails at its tests, and Vitest reports every failing test, so each refusal
    # must be there in its own words; neither can pass on the other's; and nothing but the plants fails (only_planted).
    plant_unsafe_inline "$e"
    rm "$e/web/static/manifest.webmanifest"
    refuses "$e" "$unsafe_inline_words" "$manifest_test_words"
    only_planted ;;
  only-planted)  # by hand, in a second (refusals runs it first): only_planted reads Vitest's failed tests and refuses every other failure
    only_planted_bites ;;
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
    dark_variant_bites
    if [[ -n "${MP_WEB_BUILD:-}" ]]; then
      d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
      take_build "$d"  # CI (MA-377): the Web job's build of this commit
    else
      d=$(copy); trap 'rm -rf "$d"' EXIT
      (cd "$d/web" && pnpm --silent build >/dev/null)
    fi
    css=$(cat "$d"/web/build/_app/immutable/assets/*.css)
    # MA-377: ":root:not(.t-light) *" is what the variant itself emits; the two looser strings alone also came from
    # tokens.css and the other stylesheets, so they passed with the variant reverted to .t-dark alone (lesson 3). And
    # it must sit inside a prefers-color-scheme: dark block, at any depth, and nowhere outside one (MA-377 R1-a2): a
    # variant with its @media wrapper removed would force dark on every page that is not .t-light.
    dark_variant_held <<<"$css" ;;
  money-compact)  # R1-f7: compact amounts move up a unit when rounding reaches it
    (cd web && locked corepack pnpm@12.16.1 --silent exec vitest run src/lib/formatting/money.test.ts -t "moves up a unit") ;;
  targets)  # R1-f5, R1-f6: the skip link and the shell's button keep 44 px targets
    grep -q "focus:min-h-11" web/src/lib/components/shell/AppShell.svelte
    grep -q 'class="min-h-11"' web/src/lib/components/shell/ApiStatus.svelte ;;
  *) echo "usage: $0 refusals|only-planted|clean-copy|csp-unsafe-inline|csp-no-manifest|manifest-test|build-no-manifest|dependabot-web|service-worker|dark-variant|money-compact|targets" >&2; exit 2 ;;
esac
echo "ok: $1"

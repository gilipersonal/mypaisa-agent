#!/usr/bin/env python3
"""Fixed stays fixed: re-run every check in a story's review ledger before each review round.

    python3 scripts/review_regress.py MA-155
    python3 scripts/review_regress.py MA-240 --jobs 4            the checks in 4 worker threads, printed in ledger order
    python3 scripts/review_regress.py MA-240 --only r2-23,r2-37  only these entries (an id the ledger lacks is an error)
    python3 scripts/review_regress.py --every --jobs 4           every review/*/fixed.json as one pool, one total
    python3 scripts/review_regress.py --every --changed HEAD^1   a PR: unwatched ledgers skip their slow entries
    python3 scripts/review_regress.py --every --changed origin/main --plan   print that selection, run nothing
    python3 scripts/review_regress.py --every --jobs 4 --summary "$GITHUB_STEP_SUMMARY"   also the slowest five, as markdown
    python3 scripts/review_regress.py --state MA-161             validate review/MA-161/state.json
    python3 scripts/review_regress.py --selftest                 prove the runner's own refusals on temporary ledgers

Reads review/<key>/fixed.json, one entry per blocking finding a review found and a later round fixed (and any owner
decision the review must keep), each with a check that passes while the fix holds (the global rule in ~/.claude/CLAUDE.md, "Fixed stays fixed"). Check types:

- `cmd`: a command that must exit 0 (`"run": "python3 scripts/plan_sync.py selftest"`, through the shell), or
  `"argv": ["python3", "scripts/plan_sync.py", "check"]` (a list, run with no shell); one of the two, never both.
- `cmd_fails`: the same, but the command must exit non-zero (`start` refusing a story).
- `grep`: `file`, or each of `files` (which may hold glob patterns such as `docs/design/app-v1/*.dc.html`, and
  takes the place of `file` when both are given), must contain (`present: true`) or must not contain
  (`present: false`) the regex `pattern`, matched across line breaks (`\\s` spans them), case-insensitively when
  `ignore_case` is true. A missing file, or a glob that matches nothing, is a failure, never a pass.
- `trace`: a row of docs/trace.json (`key`) whose `field` equals `value`, or contains `contains`, or lists a board
  named `board`. A `contains` check on the `undrawn` list may add `or_drawn: {"file": "<file>", "boards": [...]}`: it
  also passes once the screen is drawn, that is, the row is `planned` or `picked` and lists every named board of
  that file (a to-do item that is done is not lost; dropping the board that draws it still fails, whatever else
  stays on the row). It applies to nothing else; an `or_drawn` without a `file` and a non-empty `boards` list fails
  the entry. A `contains` check on a field the row lacks fails.
- `manual`: a check only a person or a tool outside the repo can make (Jira text, a board); it is printed for the
  reviewers, who must look at it.

An entry is never deleted from a ledger. When the owner stops a check, the entry gains `"retired": "<his words and
the story>"`; the runner skips it, prints `RETIRED: <id> - <reason>` and counts it (MA-303 retired the checks on
docs/design this way).

Every command runs in its own process group with a time limit: 600 s, or the entry's `timeout` (seconds), and with
PLAN_SYNC_SELFTEST_FORCE=1 in its environment, so `plan_sync.py selftest` re-runs in full rather than reuse a cached
pass (the runner re-runs every check). The time limit is on the command itself: once it exits, its group is killed
and the output still in the pipe is read for a few seconds, so a background child left holding stdout neither keeps
the run waiting nor makes it a timeout. A command that runs over has its whole group killed (SIGKILL, so a hung
browser or a grandchild goes too) and FAILs with "timed out after N s". Only the process group is covered: a daemon
that calls setsid leaves the group and escapes the kill; if it still holds the pipe, the output after that point is
lost and the line says so. A command that cannot start (an `argv` whose program does not exist) FAILs, for `cmd` and
`cmd_fails` alike. A FAIL prints the last 8 lines of the command's output (stdout and stderr together), indented.
Identical commands (the same `run` string, or the same `argv`, with the same `timeout`) run once per invocation,
across stories under `--every`; later entries reuse the result and say so.

Times and budgets (MA-441). Every check's line carries its run time (`ok     r1-a1 (12.3 s): ...`; a reused command
shows the time of its one run, a manual or retired entry none), and each run ends with `slowest 5:`, the five slowest
runs with their story, id and seconds (a reused command once). `--summary <file>` appends the same five, as a markdown
table, to the file (CI passes $GITHUB_STEP_SUMMARY). Every command has a budget: DEFAULT_BUDGET seconds, or the
check's own `"budget": <seconds>`, beside its `timeout` and below it (a budget not under the timeout, not a positive
number, on a check that runs no command, or on the entry rather than its check is a malformed ledger, exit 2). A
command that does what its type expects but runs past its budget FAILs as "over budget: N s > B s", which is not a
timeout: the timeout still kills a command and says "timed out after N s". The budget sits well under the timeout so a
check that grows is refused the day it passes its budget, before it runs into its timeout and turns main red (MA-440:
one check took 17 of Review tooling's 18 minutes). A raised budget carries an `amended` note citing its measured times.

Exit codes: 0 every check passed; 1 a check FAILed (a regression: fix it before the round starts), or `--state`
found a fault, or the selftest went wrong; 2 a malformed ledger (an entry with no `finding`, a grep `pattern` that is
not a valid regex, a check missing what its type needs) or a usage error, before anything runs; 3 nothing failed but `manual`
checks remain, for one fresh verifier to look at before any lane starts (`.claude/rules/independent-review.md`).

`--jobs N` (default 1) runs the checks in N threads; each line is still printed in the ledger's order, and the result
is the same as a serial run. `--only <id,id,...>` runs just those entries of one story, to re-check a fix; an id the
ledger does not hold fails the run (exit 2) rather than check nothing. `--every` runs every review/*/fixed.json as one
pool, printing a section per story and one total.

Watched paths (MA-377). An entry whose command is slow (a build, a test suite, a browser, DynamoDB Local, pnpm or uv
running one) carries `"slow": true`; `slow` on any other kind of entry, or not a boolean, is a malformed ledger (exit 2).
A slow entry's records half (what it reads in docs/, a top-level *.md or .claude/) must also be held by a quick entry.
A ledger with slow entries may have review/<key>/watch.json: a JSON list of repo-relative globs naming the code, tools
and fixtures its slow entries run, read or copy. Globs match as `plan_sync.py pr-files` matches a story's code paths
(`plan_sync.claims`: a path covers itself and what is under it, `*` and `?` stay in one folder, `**` spans folders).
One that is not a list of non-empty strings, names a path outside the repo, or matches no tracked file (`git ls-files`;
if git cannot say, every watch.json is refused) is a malformed ledger, exit 2 before anything runs.
`--every --changed <ref>` (CI passes HEAD^1 on a pull request: its merge commit's first parent, the base) runs a ledger
in full when it has no watch.json, a file under its own review/<key>/ changed, or a watched glob matches a changed
file; otherwise it runs all but its live slow entries, which are skipped and counted. A change to this script, to
scripts/plan_sync.py (the matcher and the change reader), to .github/workflows/ci.yml or to any watch.json runs every
ledger in full. The changed files are `plan_sync.changed_files`'s: everything since the merge-base with <ref>,
committed, uncommitted and untracked, a rename as its old path and its new one. If git cannot say (a ref that does not
exist), every ledger runs in full and the run says why: it fails closed. Before anything runs it prints one line per
ledger, `<key>: run all (<why>)` or `<key>: run all but <n> slow checks (no watched path changed; ...)`, and a total;
each story's summary and the run's total count the skipped entries. `--plan` prints that selection and runs nothing
(exit 0, or 2 on a malformed ledger). Plain `--every` (main and the nightly run) runs every entry of every ledger.
`REVIEW_REGRESS_GIT` points `--changed` and the tracked-file check at another checkout (the selftest's repository).

`REVIEW_REGRESS_DIR` points the runner at another review folder (the selftest's temporary ledgers); commands still
run from the repo's root.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
from concurrent.futures import Future, ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_TIMEOUT = 600
# MA-441: a command's budget unless its check sets one. Set from CI's Review tooling runs of 19 Dec 2026, where four
# commands share a 4-vCPU runner with MA-194's web builds: a command that takes about 10 s alone took up to 273 s
# there (plan_sync.py check, MA-155 r1-B1). Half the default timeout, so a check that grows fails here long before it
# times out.
DEFAULT_BUDGET = 300
TAIL = 8
CMD = ("cmd", "cmd_fails")
KINDS = CMD + ("grep", "trace", "manual")


def review_dir() -> Path:
    return Path(os.environ["REVIEW_REGRESS_DIR"]) if os.environ.get("REVIEW_REGRESS_DIR") else ROOT / "review"


# ---- commands -------------------------------------------------------------------------------------------------

def cmd_text(c: dict) -> str:
    return c["run"] if "run" in c else " ".join(c["argv"])


def cmd_key(c: dict) -> tuple:
    """Two entries share a run only when the command and its time limit are both the same."""
    limit = c.get("timeout", DEFAULT_TIMEOUT)
    return ("run", c["run"], limit) if "run" in c else ("argv", tuple(c["argv"]), limit)


def _killpg(pgid: int) -> None:
    try:
        os.killpg(pgid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass


DRAIN = 5  # seconds to read what is left in the pipe once the command has ended and its group is killed


def run_command(c: dict) -> dict:
    """Run a cmd entry's command in its own process group. The time limit is on the command itself: once it exits
    (or runs over and is killed) its group is killed, and the pipe is read for DRAIN seconds more. Only the group is
    covered: a process that setsids away escapes the kill, and the output it holds back is reported lost."""
    limit = c.get("timeout", DEFAULT_TIMEOUT)
    shell = "run" in c
    start = time.monotonic()
    env = dict(os.environ, PLAN_SYNC_SELFTEST_FORCE="1")  # a selftest re-runs, never reuses a cached pass
    try:
        p = subprocess.Popen(c["run"] if shell else c["argv"], shell=shell, cwd=ROOT, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=env, start_new_session=True)
    except OSError as err:  # an argv whose program does not exist, or cannot be run
        return {"rc": None, "timed_out": False, "timeout": limit, "output": "", "secs": time.monotonic() - start,
                "error": f"could not start: {err}"}
    chunks: list[bytes] = []
    fd = p.stdout.fileno()

    def drain() -> None:
        while True:
            try:
                b = os.read(fd, 65536)
            except OSError:
                return
            if not b:
                return
            chunks.append(b)

    reader = threading.Thread(target=drain, daemon=True)
    reader.start()
    timed_out = False
    try:
        p.wait(timeout=limit)
    except subprocess.TimeoutExpired:
        timed_out = True
    _killpg(p.pid)  # on a timeout the command and its group; otherwise whatever it left running in its group
    if timed_out:
        p.wait()
    reader.join(timeout=DRAIN)
    out = b"".join(chunks).decode(errors="replace")
    if reader.is_alive():  # a process outside the group still holds the pipe open; leave the reader to it
        out += "\n(output after this point lost: a process outside the group held the pipe open)"
    else:
        p.stdout.close()
    return {"rc": p.returncode, "timed_out": timed_out, "timeout": limit, "output": out,
            "secs": time.monotonic() - start}


def budget(c: dict) -> float:
    """A command's budget in seconds: its check's own, or DEFAULT_BUDGET (MA-441)."""
    return c.get("budget", DEFAULT_BUDGET)


def judge(c: dict, res: dict) -> tuple[bool, str, list[str]]:
    """A cmd or cmd_fails entry's verdict on a command's result: (ok, what, the output's tail on a failure). A command
    that did what its type expects but ran past its budget FAILs as over budget, never as a timeout (MA-441)."""
    tail = [ln for ln in res["output"].rstrip("\n").splitlines()][-TAIL:]
    if res.get("error"):  # never a pass, for cmd_fails either: nothing ran to fail
        return False, f"{cmd_text(c)} ({res['error']})", tail
    if res["timed_out"]:
        return False, f"{cmd_text(c)} (timed out after {res['timeout']} s)", tail
    ok = (res["rc"] == 0) == (c["type"] == "cmd")
    if not ok:
        return False, f"{cmd_text(c)} (exit {res['rc']}, {'expected 0' if c['type'] == 'cmd' else 'expected non-zero'})", tail
    if res["secs"] > budget(c):
        return False, f"{cmd_text(c)} (over budget: {res['secs']:.1f} s > {budget(c):g} s)", []
    return True, cmd_text(c), []


# ---- the other checks -----------------------------------------------------------------------------------------

def run_check(c: dict) -> tuple[bool | None, str]:
    """One check's verdict: True, False, or None for a manual check; with what it checked. (MA-158's ledger calls this.)"""
    ok, what, _ = _check(c)
    return ok, what


def _timed_check(c: dict) -> tuple[bool | None, str, list[str], float]:
    """_check with its run time, for a check that runs no command (MA-441)."""
    start = time.monotonic()
    ok, what, tail = _check(c)
    return ok, what, tail, time.monotonic() - start


def _check(c: dict) -> tuple[bool | None, str, list[str]]:
    kind = c.get("type")
    if kind in CMD:
        return judge(c, run_command(c))
    if kind == "grep":
        files, missing = [], []
        for f in c.get("files") or [c["file"]]:
            if Path(f).is_absolute() or ".." in Path(f).parts:
                missing.append(f"{f} (paths stay inside the repo)")
                continue
            found = sorted(p.relative_to(ROOT).as_posix() for p in ROOT.glob(f) if p.is_file()) if any(ch in f for ch in "*?[") else [f]
            if not found or not all((ROOT / x).is_file() for x in found):
                missing.append(f)
            files += found
        if missing:
            return False, f"missing: {', '.join(missing)}", []
        flags = re.M | (re.I if c.get("ignore_case") else 0)
        hits = [f for f in files if re.search(c["pattern"], (ROOT / f).read_text(), flags)]
        want = c.get("present", True)
        ok = len(hits) == len(files) if want else not hits
        detail = f" (lacking in {', '.join(f for f in files if f not in hits)})" if want and not ok else ""
        detail += f" (found in {', '.join(hits)})" if hits and not want else ""
        return ok, f"{len(files)} file(s) {'have' if want else 'lack'} /{c['pattern']}/{detail}", []
    if kind == "trace":
        trace = json.loads((ROOT / "docs" / "trace.json").read_text())
        row = next((i for i in trace.get("items", []) if i.get("key") == c["key"]), None)
        if row is None:
            return False, f"{c['key']} is not in the trace", []
        if "board" in c:
            return any(b.get("board") == c["board"] for b in row.get("boards", [])), f"{c['key']} lists board {c['board']!r}", []
        val = row.get(c["field"])
        drawn = c.get("or_drawn")
        if drawn is not None and not (isinstance(drawn, dict) and isinstance(drawn.get("file"), str)
                                      and isinstance(drawn.get("boards"), list) and drawn["boards"]):
            return False, f"{c['key']}: or_drawn needs a file and a non-empty boards list, got {drawn!r}", []
        if drawn and c.get("field") == "undrawn" and "contains" in c and row.get("design") in ("planned", "picked"):
            have = {(b.get("file"), b.get("board")) for b in row.get("boards", [])}
            if all((drawn["file"], n) in have for n in drawn["boards"]):
                return True, f"{c['key']} drawn: {', '.join(drawn['boards'])} ({drawn['file']})", []
        if "value" in c:
            return val == c["value"], f"{c['key']}.{c['field']} == {c['value']!r}", []
        if val is None:
            return False, f"{c['key']} has no {c['field']}", []
        ok = any(c["contains"] in str(x) for x in val) if isinstance(val, list) else c["contains"] in str(val)
        return ok, f"{c['key']}.{c['field']} contains {c['contains']!r}", []
    if kind == "manual":
        return None, c["what"], []
    return False, f"unknown check type {kind!r}", []


# ---- the ledger -----------------------------------------------------------------------------------------------

def live_backtick(run: str) -> bool:
    """A backtick the shell would run as a command: outside single quotes and not escaped, inside double quotes
    included (lesson 64, MA-387 round 1, where a check's search text in backticks inside double quotes ran as
    `stack.sh ...` and the check passed on nothing). Follows the shell's quoting: nothing in single quotes is special;
    in double quotes a backslash escapes only $, `, ", \\ and a newline."""
    state = ""  # "", "'" or '"'
    k = 0
    while k < len(run):
        ch = run[k]
        if state == "'":
            if ch == "'":
                state = ""
        elif ch == "\\":
            k += 1
        elif ch == "`":
            return True
        elif state == '"':
            if ch == '"':
                state = ""
        elif ch in "'\"":
            state = ch
        k += 1
    return False


def entry_faults(e) -> list[str]:
    """What makes an entry malformed (exit 2), checked before anything runs."""
    if not isinstance(e, dict):
        return [f"an entry is not an object: {e!r:.60}"]
    eid = e.get("id")
    if not isinstance(eid, str) or not eid:
        return [f"an entry has no id: {json.dumps(e)[:80]}"]
    out = []
    if not _nonempty(e.get("finding")):
        out.append(f"{eid}: finding must say what the review found, a non-empty string")
    if "retired" in e and not (isinstance(e["retired"], str) and e["retired"].strip()):
        out.append(f"{eid}: retired must be the owner's words, a non-empty string")
    c = e.get("check")
    if "slow" in e and not (isinstance(e["slow"], bool) and isinstance(c, dict) and c.get("type") in CMD):
        out.append(f"{eid}: slow must be true or false, on a cmd or cmd_fails entry (MA-377)")
    if "budget" in e:
        out.append(f"{eid}: budget goes on the check, beside its timeout, not on the entry (MA-441)")
    if not isinstance(c, dict):
        return out + [f"{eid}: no check object"]
    kind = c.get("type")
    if kind not in KINDS:
        return out + [f"{eid}: unknown check type {kind!r}"]
    if kind in CMD:
        has_run, has_argv = "run" in c, "argv" in c
        if has_run == has_argv:
            out.append(f"{eid}: a {kind} check takes run or argv, exactly one")
        elif has_run and not (isinstance(c["run"], str) and c["run"].strip()):
            out.append(f"{eid}: run must be a non-empty string")
        elif has_run and live_backtick(c["run"]):
            out.append(f"{eid}: run has a backtick outside single quotes, which the shell runs as a command (lesson 64)")
        elif has_argv and not (isinstance(c["argv"], list) and c["argv"] and all(isinstance(a, str) for a in c["argv"])):
            out.append(f"{eid}: argv must be a non-empty list of strings")
        t = c.get("timeout", DEFAULT_TIMEOUT)
        if isinstance(t, bool) or not isinstance(t, (int, float)) or t <= 0:
            out.append(f"{eid}: timeout must be a positive number of seconds, got {t!r}")
        elif "budget" in c:
            b = c["budget"]
            if isinstance(b, bool) or not isinstance(b, (int, float)) or b <= 0:
                out.append(f"{eid}: budget must be a positive number of seconds, got {b!r} (MA-441)")
            elif b >= t:
                out.append(f"{eid}: budget {b!r} s must be under the timeout, {t!r} s (MA-441)")
    elif "budget" in c:
        out.append(f"{eid}: budget is for a cmd or cmd_fails check, not {kind} (MA-441)")
    elif kind == "grep" and not (isinstance(c.get("pattern"), str) and (c.get("files") or c.get("file"))):
        out.append(f"{eid}: a grep check needs a pattern and a file or files")
    elif kind == "grep":
        try:
            re.compile(c["pattern"], re.M | (re.I if c.get("ignore_case") else 0))
        except re.error as err:
            out.append(f"{eid}: pattern {c['pattern']!r} is not a valid regex ({err})")
    elif kind == "trace" and not (isinstance(c.get("key"), str) and ("board" in c or "field" in c)):
        out.append(f"{eid}: a trace check needs a key and a field or a board")
    elif kind == "manual" and not isinstance(c.get("what"), str):
        out.append(f"{eid}: a manual check needs what")
    return out


def load_ledger(path: Path) -> tuple[list, list[str]]:
    try:
        entries = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as err:
        return [], [f"{path}: not JSON ({err})"]
    if not isinstance(entries, list):
        return [], [f"{path}: the ledger must be a list of entries"]
    faults, seen = [], set()
    for e in entries:
        faults += entry_faults(e)
        if isinstance(e, dict) and isinstance(e.get("id"), str):
            if e["id"] in seen:
                faults.append(f"{e['id']}: the id is used twice")
            seen.add(e["id"])
    return entries, [f"{path.parent.name}: {f}" for f in faults]


# ---- watched paths (MA-377) -----------------------------------------------------------------------------------

# A change to any of these runs every ledger: the runner itself, the matcher and change reader it borrows, the job
# that runs it; and any watch.json (matched in select()).
RUN_ALL = ("scripts/review_regress.py", "scripts/plan_sync.py", ".github/workflows/ci.yml")


def load_watch(folder: Path) -> tuple[list[str] | None, list[str]]:
    """A ledger's watched globs, None when it has no watch.json (it always runs); and what makes the file malformed."""
    path = folder / "watch.json"
    if not path.is_file():
        return None, []
    try:
        globs = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as err:
        return None, [f"{folder.name}: watch.json is not JSON ({err})"]
    if not (isinstance(globs, list) and globs and all(_nonempty(g) for g in globs)):
        return None, [f"{folder.name}: watch.json must be a non-empty list of non-empty strings (repo-relative globs)"]
    out = [f"{folder.name}: watch.json names {g!r}, outside the repo" for g in globs
           if g.startswith("/") or ".." in Path(g).parts]
    tracked, why = tracked_files()
    if tracked is None:
        return globs, out + [f"{folder.name}: watch.json cannot be checked: git could not list the tracked files ({why})"]
    claims = _claims().claims
    out += [f"{folder.name}: watch.json names {g!r}, which matches no tracked file" for g in globs
            if not any(claims(g, f) for f in tracked)]
    return globs, out


_TRACKED: list = []


def tracked_files() -> tuple[list[str] | None, str]:
    """The repo's tracked files (`git ls-files`, in REVIEW_REGRESS_GIT's checkout when set), read once; None and why
    when git cannot say, which makes every watch.json malformed (it fails closed)."""
    if not _TRACKED:
        where = os.environ.get("REVIEW_REGRESS_GIT") or str(ROOT)
        r = subprocess.run(["git", "-C", where, "ls-files", "-z"], capture_output=True, text=True)
        _TRACKED.append((None, (r.stderr.strip().splitlines() or ["no output"])[-1]) if r.returncode
                        else ([f for f in r.stdout.split("\0") if f], ""))
    return _TRACKED[0]


def _claims():
    sys.path.insert(0, str(ROOT / "scripts"))
    import plan_sync  # noqa: E402  (pr-files' own matcher and change reader, so the two read a glob alike)
    return plan_sync


def changed_since(ref: str) -> tuple[list[str] | None, str]:
    """The files changed since the merge-base with ref (plan_sync.changed_files), or None and why git could not say."""
    where = Path(os.environ["REVIEW_REGRESS_GIT"]) if os.environ.get("REVIEW_REGRESS_GIT") else ROOT
    try:
        mb, files, _ = _claims().changed_files(ref, cwd=where)
    except (subprocess.CalledProcessError, OSError) as err:
        why = (getattr(err, "stderr", "") or str(err)).strip().splitlines()
        return None, why[-1] if why else str(err)
    return files, mb[:12]


def heavy(e: dict) -> bool:
    """An entry a ledger with no watched change leaves out: a live entry marked `slow` (MA-377 R1-a1). Every other entry,
    a quick command that reads the records included, runs on every change; a retired entry is listed as ever."""
    return "retired" not in e and e.get("slow") is True


def select(stories: list[tuple[str, list[dict], int]], watches: dict[str, list[str] | None],
           ref: str | None) -> tuple[list[tuple[str, list[dict], int]], dict[str, int], list[str]]:
    """The stories to run, each with the entries it runs; how many command entries each leaves out; and one line per
    ledger saying whether it runs all or all but its slow entries, and why, then a total."""
    if ref is None:
        return stories, {}, [f"{k}: run all (--every runs every ledger)" for k, _, _ in stories] + [
            f"review-regress selection: {len(stories)} ledgers: {len(stories)} run all, 0 run all but their slow "
            f"checks; 0 slow checks skipped"]
    files, about = changed_since(ref)
    lines = []
    if files is None:
        lines.append(f"review-regress --changed {ref}: git could not list the changes ({about}); every ledger runs")
        why_all = f"git could not list the changes since {ref}, so every ledger runs"
    else:
        lines.append(f"review-regress --changed {ref}: {len(files)} file(s) changed since {about}")
        hit = [f for f in RUN_ALL if f in files] + [f for f in files if re.fullmatch(r"review/[^/]+/watch\.json", f)]
        why_all = f"{hit[0]} changed, so every ledger runs" if hit else None
    claims = _claims().claims if files is not None and why_all is None else None
    out, skipped, quick = [], {}, 0
    for key, entries, size in stories:
        globs = watches.get(key)
        if why_all:
            why = why_all
        elif globs is None:
            why = "no watch.json, so it runs every time"
        else:
            own = next((f for f in files if f.startswith(f"review/{key}/")), None)
            match = next(((f, g) for f in files for g in globs if claims(g, f)), None) if own is None else None
            if own:
                why = f"its own file {own} changed"
            elif match:
                n = sum(any(claims(g, f) for g in globs) for f in files)
                why = f"{match[0]} matches {match[1]}" + (f", and {n - 1} more changed file(s) it watches" if n > 1 else "")
            else:
                left = [e for e in entries if not heavy(e)]
                skipped[key] = len(entries) - len(left)
                quick += 1
                out.append((key, left, size))
                lines.append(f"{key}: run all but {skipped[key]} slow checks (no watched path changed; "
                             f"{len(globs)} paths watched)")
                continue
        out.append((key, entries, size))
        lines.append(f"{key}: run all ({why})")
    lines.append(f"review-regress selection: {len(stories)} ledgers: {len(stories) - quick} run all, {quick} run all but "
                 f"their slow checks; {sum(skipped.values())} slow checks skipped")
    return out, skipped, lines


# ---- running ledgers ------------------------------------------------------------------------------------------

SLOWEST = 5


def slowest_lines(times: list[tuple[float, str, float | None]]) -> list[str]:
    """The run's slowest SLOWEST runs, each as `<secs> s  <story> <id>` with its budget (MA-441)."""
    top = sorted(times, key=lambda x: -x[0])[:SLOWEST]
    return [f"  {s:7.1f} s  {who}" + (f" (budget {b:g} s)" if b is not None else "") for s, who, b in top]


def write_summary(path: str, times: list[tuple[float, str, float | None]], failed: int) -> None:
    """Append the slowest runs to a markdown file (CI's job summary). Only story keys, ids and numbers go in."""
    top = sorted(times, key=lambda x: -x[0])[:SLOWEST]
    rows = [f"| {who} | {s:.1f} s | {'' if b is None else f'{b:g} s'} |" for s, who, b in top]
    text = "\n".join([f"### Review ledgers: the slowest {len(top)} checks", "",
                      (f"{len(times)} checks timed, {failed} failed. A command past its budget fails as over budget "
                       "(scripts/review_regress.py, MA-441)."), "",
                      "| Check | Time | Budget |", "| --- | ---: | ---: |", *rows, ""])
    with open(path, "a", encoding="utf-8") as f:
        f.write(text + "\n")


def run_ledgers(stories: list[tuple[str, list[dict], int]], jobs: int, every: bool,
                skipped: dict[str, int] | None = None, summary: str | None = None) -> int:
    """Run (key, entries, ledger size) stories as one pool, print in ledger order, return the exit code. `skipped` holds
    how many command entries --changed left out of a story; they are counted and printed, never dropped silently. Each
    line carries its run time; the run ends with the slowest five, also appended to `summary` when given (MA-441)."""
    skipped = skipped or {}
    times: list[tuple[float, str, float | None]] = []  # one per run, a reused command once: (secs, story id, budget)
    pool = ThreadPoolExecutor(max_workers=jobs)
    first_of: dict[tuple, tuple[Future, str]] = {}
    plan = []  # per story: [(entry, future or None, the entry whose command this reuses)]
    for key, entries, _ in stories:
        rows = []
        for e in entries:
            if "retired" in e:
                rows.append((e, None, None))
                continue
            c = e["check"]
            if c["type"] in CMD:
                k = cmd_key(c)
                if k in first_of:
                    rows.append((e, first_of[k][0], first_of[k][1]))
                    continue
                fut = pool.submit(run_command, c)
                first_of[k] = (fut, f"{key} {e['id']}" if every else e["id"])
                rows.append((e, fut, None))
            else:
                rows.append((e, pool.submit(_timed_check, c), None))
        plan.append(rows)

    tot = {"checks": 0, "run": 0, "retired": 0, "passed": 0, "failed": 0, "manual": 0, "reused": 0, "skipped": 0}
    try:
        for (key, entries, size), rows in zip(stories, plan):
            n = {k: 0 for k in tot}
            n["skipped"] = skipped.get(key, 0)
            n["checks"] = n["skipped"]
            if every:
                print(f"\n== {key} ({len(entries) + n['skipped']} checks"
                      + (f", {n['skipped']} slow checks skipped: no watched path changed" if n["skipped"] else "")
                      + ")", flush=True)
            for e, fut, dup in rows:
                n["checks"] += 1
                if fut is None:
                    n["retired"] += 1
                    print(f"RETIRED: {e['id']} - {e['retired']}", flush=True)
                    continue
                c = e["check"]
                if c["type"] in CMD:
                    res = fut.result()
                    ok, what, tail = judge(c, res)
                    secs = res["secs"]
                    if dup:
                        n["reused"] += 1
                        what += f"; same command as {dup}, run once"
                    else:
                        times.append((secs, f"{key} {e['id']}", budget(c)))
                else:
                    ok, what, tail, secs = fut.result()
                if ok is None:
                    n["manual"] += 1
                    print(f"MANUAL {e['id']}: {e['finding']} [{what}]", flush=True)
                    continue
                if c["type"] not in CMD:
                    times.append((secs, f"{key} {e['id']}", None))
                n["run"] += 1
                n["passed" if ok else "failed"] += 1
                print(f"{'ok    ' if ok else 'FAIL  '} {e['id']} ({secs:.1f} s): {e['finding']} [{what}]", flush=True)
                for ln in tail:
                    print(f"        | {ln}", flush=True)
            scope = f" (--only: {len(entries)} of {size})" if len(entries) + n["skipped"] != size else ""
            print(f"review-regress {key}: {n['checks']} checks{scope}: {n['run']} run ({n['passed']} passed, "
                  f"{n['failed']} failed), {n['retired']} retired, {n['manual']} manual"
                  + (f", {n['reused']} reused a command already run" if n["reused"] else "")
                  + (f", {n['skipped']} slow skipped (no watched path changed)" if n["skipped"] else ""), flush=True)
            for k in tot:
                tot[k] += n[k]
    finally:
        pool.shutdown(wait=True, cancel_futures=True)
    if every:
        print(f"\nreview-regress, every ledger ({len(stories)} stories): {tot['checks']} checks: {tot['run']} run "
              f"({tot['passed']} passed, {tot['failed']} failed), {tot['retired']} retired, {tot['manual']} manual, "
              f"{tot['skipped']} slow skipped (no watched path changed); {len(first_of)} distinct commands run, "
              f"{tot['reused']} reused")
    if times:
        print(f"slowest {min(SLOWEST, len(times))}:\n" + "\n".join(slowest_lines(times)), flush=True)
    if summary:
        write_summary(summary, times, tot["failed"])
    if tot["failed"]:
        return 1
    return 3 if tot["manual"] else 0


# ---- the state file -------------------------------------------------------------------------------------------

SHA = re.compile(r"^[0-9a-f]{7,40}$")
FINDING_ID = re.compile(r"^R(\d+)-[a-z]+\d+$")
STATUS = re.compile(r"^(open|fixed|wontfix|deferred\b.*\bMA-\d+\b.*)$", re.S)
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _nonempty(v) -> bool:
    return isinstance(v, str) and bool(v.strip())


def optional_faults(where: str, d: dict, round_no: int | None) -> list[str]:
    out = []
    if "review_approval" in d and not _nonempty(d["review_approval"]):
        out.append(f"{where}: review_approval must be Arun's words, a non-empty string")
    if "gate_results" in d:
        g = d["gate_results"]
        if isinstance(g, list):
            for i, r in enumerate(g):
                if not (isinstance(r, dict) and (_nonempty(r.get("command")) or _nonempty(r.get("gate"))) and "result" in r):
                    out.append(f"{where}: gate_results[{i}] needs a command (or gate) and a result")
        elif isinstance(g, dict):
            if not all(isinstance(k, str) and isinstance(v, (str, bool, int, dict, list)) for k, v in g.items()):
                out.append(f"{where}: gate_results maps each gate to its result")
        else:
            out.append(f"{where}: gate_results must be a list or an object")
    if "deferred_gates" in d:
        g = d["deferred_gates"]
        if not (isinstance(g, list) and all(_nonempty(x) or isinstance(x, dict) for x in g)):
            out.append(f"{where}: deferred_gates must be a list of gates (strings or objects), each with why")
    if "findings" in d:
        fs = d["findings"]
        if not isinstance(fs, list):
            out.append(f"{where}: findings must be a list")
        else:
            for i, f in enumerate(fs):
                at = f"{where}: findings[{i}]"
                if not isinstance(f, dict):
                    out.append(f"{at} is not an object")
                    continue
                m = FINDING_ID.match(f.get("id", "")) if isinstance(f.get("id"), str) else None
                if not m:
                    out.append(f"{at}: id must read R<round>-<lane letter><n>, as R2-a3, got {f.get('id')!r}")
                elif round_no is not None and int(m.group(1)) != round_no:
                    out.append(f"{at}: id {f['id']} is not round {round_no}'s")
                if f.get("severity") not in ("P0", "P1", "P2", "P3"):
                    out.append(f"{at}: severity must be P0 to P3, got {f.get('severity')!r}")
                if not isinstance(f.get("blocking"), bool):
                    out.append(f"{at}: blocking must be true or false")
                lane = f.get("lane")
                if not (_nonempty(lane) or (isinstance(lane, list) and lane and all(_nonempty(x) for x in lane))):
                    out.append(f"{at}: lane must be a lane letter or a list of them")
                for k in ("anchor", "evidence"):
                    if not _nonempty(f.get(k)):
                        out.append(f"{at}: {k} must be a non-empty string")
                if not (isinstance(f.get("status"), str) and STATUS.match(f["status"])):
                    out.append(f"{at}: status must be open, fixed, wontfix or deferred with its issue key, got {f.get('status')!r}")
                if "ledger" in f and _ledger_refs(f["ledger"]) is None:
                    out.append(f"{at}: ledger must be a ledger entry's id or a non-empty list of them, got {f['ledger']!r}")
    if round_no is not None and "blocking" in d and (isinstance(d["blocking"], bool) or not isinstance(d["blocking"], int)
                                                     or d["blocking"] < 0):
        out.append(f"{where}: blocking must be a whole number of blocking findings, got {d['blocking']!r}")
    if "next_round" in d and not (d["next_round"] is None or _nonempty(d["next_round"]) or isinstance(d["next_round"], dict)):
        out.append(f"{where}: next_round must be a string, an object or null")
    if "owner_decisions" in d:
        od = d["owner_decisions"]
        if not isinstance(od, list):
            out.append(f"{where}: owner_decisions must be a list")
        else:
            for i, x in enumerate(od):
                ok = (isinstance(x, dict) and isinstance(x.get("date"), str) and DATE.match(x["date"])
                      and isinstance(x.get("story"), str) and re.match(r"^MA-\d+$", x["story"])
                      and _nonempty(x.get("what")) and _nonempty(x.get("words")))
                if not ok:
                    out.append(f"{where}: owner_decisions[{i}] needs date (YYYY-MM-DD), story (MA-<n>), what and words")
    return out


LEDGER_ROUND = re.compile(r"^r(\d+)-", re.I)


def ledger_round_faults(folder: Path, rounds: int) -> list[str]:
    """Each ledger id r<k>- (or R<k>-) names round 0 or one of the history's rounds."""
    ledger = folder / "fixed.json"
    if not ledger.is_file():
        return []
    entries, out = load_ledger(ledger)
    for e in entries:
        m = LEDGER_ROUND.match(e.get("id", "") if isinstance(e, dict) and isinstance(e.get("id"), str) else "")
        if m and int(m.group(1)) != 0 and int(m.group(1)) > rounds:
            out.append(f"ledger id {e['id']} names round {m.group(1)}, which the history does not hold")
    return out


def state_faults(key: str) -> list[str]:
    folder = review_dir() / key
    path = folder / "state.json"
    if not path.is_file():  # no rounds yet: the ledger may hold only round 0's fixes and owner decisions
        return ledger_round_faults(folder, 0)
    try:
        s = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as err:
        return [f"state.json is not JSON ({err})"]
    if not isinstance(s, dict):
        return ["state.json must be an object"]
    out = []
    hist = s.get("history")
    if not isinstance(hist, list) or not all(isinstance(h, dict) for h in hist):
        return out + ["history must be a list of rounds (objects)"]
    rounds = s.get("rounds")
    nums = [h.get("round") for h in hist]
    if nums != list(range(1, len(hist) + 1)):
        out.append(f"history rounds are numbered {nums}, not 1 to {len(hist)} in order")
    if isinstance(rounds, bool) or not isinstance(rounds, int) or rounds != len(hist):
        out.append(f"rounds is {rounds!r} but the history holds {len(hist)} rounds")
    shas = []
    for i, h in enumerate(hist, 1):
        sha = h.get("reviewed_sha", h.get("sha"))
        if not (isinstance(sha, str) and SHA.match(sha)):
            out.append(f"round {h.get('round', i)} has no reviewed_sha (got {sha!r})")
        shas.append(sha)
        out += optional_faults(f"round {h.get('round', i)}", h, h.get("round") if isinstance(h.get("round"), int) else None)
    if "reviewed_sha" in s and not hist:
        out.append(f"reviewed_sha {s['reviewed_sha']!r} is set, but the history holds no round")
    if "reviewed_sha" in s and shas and s["reviewed_sha"] != shas[-1]:
        out.append(f"reviewed_sha {s['reviewed_sha']!r} is not the last round's ({shas[-1]!r})")
    note = s.get("note") if isinstance(s.get("note"), str) else ""
    for i, h in enumerate(hist, 1):
        if i <= 5:
            continue
        own = any(_nonempty(h.get(k)) for k in ("review_approval", "asked", "arun"))
        noted = "Arun" in note and re.search(rf"\bround {i}\b", note)
        if not (own or noted):
            out.append(f"round {i} is past five with no record of Arun's word (review_approval, asked, arun, or the note)")
    out += optional_faults("state", s, None)
    tops = [s] if isinstance(s.get("findings"), list) else []
    return out + ledger_round_faults(folder, len(hist)) + unledgered_faults(folder, hist + tops)


def _ledger_refs(v) -> list[str] | None:
    """A finding's `ledger` field as a list of entry ids: one id, or a non-empty list of them; None if it is neither."""
    if _nonempty(v):
        return [v]
    if isinstance(v, list) and v and all(_nonempty(x) for x in v):
        return list(v)
    return None


def unledgered_faults(folder: Path, groups: list) -> list[str]:
    """A fixed blocking finding needs its own ledger entry, or a `ledger` field naming the entry or entries that hold
    it (the global rule: "Every fixed blocking finding goes into the project's review/fixed.json"; MA-27 rounds 2 and 3,
    R2-d3, R3-a2, R3-a7). Its own id, in any case, is an entry, or its `ledger` field names only entries the ledger
    holds; there is no other way out. A `ledger` field is checked wherever it is present, on any finding. `groups` are
    the history's rounds and the state file itself, each read for its `findings` (R3-d2)."""
    ids = set()
    ledger = folder / "fixed.json"
    if ledger.is_file():
        entries, _ = load_ledger(ledger)
        ids = {e["id"].lower() for e in entries if isinstance(e, dict) and isinstance(e.get("id"), str)}
    out = []
    for h in groups:
        for f in h.get("findings", []) if isinstance(h.get("findings"), list) else []:
            if not isinstance(f, dict):
                continue
            fid = f.get("id", "")
            refs = _ledger_refs(f["ledger"]) if "ledger" in f else None
            missing = [r for r in refs if r.lower() not in ids] if refs else []
            for r in missing:
                out.append(f"finding {fid} has a ledger field that names no entry: {r!r} is not in fixed.json")
            if not (f.get("blocking") is True and f.get("status") == "fixed"):
                continue
            if (isinstance(fid, str) and fid.lower() in ids) or refs:
                continue  # held by its own entry, or by the entries its ledger field names (any it lacks, refused above)
            why = ("its ledger field is not an entry's id or a list of them" if "ledger" in f
                   else "no ledger entry holds it")
            out.append(f"fixed blocking finding {fid} has no check: {why} (add one to fixed.json, or set ledger)")
    return out


# ---- selftest -------------------------------------------------------------------------------------------------

def _alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    r = subprocess.run(["ps", "-o", "stat=", "-p", str(pid)], capture_output=True, text=True)
    return bool(r.stdout.strip()) and not r.stdout.strip().startswith("Z")


def selftest() -> int:
    wrong, cases = [], 0
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        rev = t / "review"

        def ledger(key: str, entries: list, state: dict | None = None) -> None:
            (rev / key).mkdir(parents=True, exist_ok=True)
            (rev / key / "fixed.json").write_text(json.dumps(entries))
            if state is not None:
                (rev / key / "state.json").write_text(json.dumps(state))

        def run(*args: str) -> subprocess.CompletedProcess:
            env = dict(os.environ, REVIEW_REGRESS_DIR=str(rev))
            return subprocess.run([sys.executable, str(Path(__file__).resolve()), *args], env=env, cwd=ROOT,
                                  capture_output=True, text=True, timeout=120)

        def case(name: str, ok: bool, out: str = "") -> None:
            nonlocal cases
            cases += 1
            if not ok:
                wrong.append(name)
                print(f"WRONG {name}\n" + "\n".join(f"        | {ln}" for ln in out.splitlines()[-12:]))
            else:
                print(f"ok    {name}")

        # 1. a timeout kills the sleeping child and its grandchild, fails, and says why
        cp, gp = t / "child.pid", t / "grandchild.pid"
        ledger("MA-T1", [{"id": "r1-1", "finding": "sleeps", "check": {
            "type": "cmd", "timeout": 1,
            "run": f"echo $$ > {cp}; sh -c 'echo $$ > {gp}; exec sleep 300' & sleep 300"}}])
        start = time.monotonic()
        r = run("MA-T1")
        took = time.monotonic() - start
        pids = [int(p.read_text()) for p in (cp, gp) if p.is_file()]
        deadline = time.monotonic() + 5
        while any(_alive(p) for p in pids) and time.monotonic() < deadline:
            time.sleep(0.1)
        case("a timeout kills the child and the grandchild and FAILs",
             r.returncode == 1 and "timed out after 1 s" in r.stdout and len(pids) == 2
             and not any(_alive(p) for p in pids) and took < 30, r.stdout + r.stderr)

        # 2. an identical command runs once, within a story and across stories under --every
        shutil.rmtree(rev, ignore_errors=True)
        counter = t / "count"
        same = {"type": "cmd", "run": f"echo x >> {counter}"}
        ledger("MA-T2", [{"id": "r1-1", "finding": "a", "check": same}, {"id": "r1-2", "finding": "b", "check": same}])
        ledger("MA-T3", [{"id": "r1-1", "finding": "c", "check": same},
                         {"id": "r1-2", "finding": "d", "check": {"type": "cmd", "argv": [sys.executable, "-c", "pass"]}}])
        r = run("--every", "--jobs", "3")
        runs = len(counter.read_text().splitlines()) if counter.is_file() else 0
        case("a duplicate command runs once, and later entries say so",
             r.returncode == 0 and runs == 1 and r.stdout.count("run once") == 2, r.stdout + r.stderr)
        shutil.rmtree(rev, ignore_errors=True)

        # 3. a retired entry is skipped, printed and counted
        marker = t / "retired-ran"
        ledger("MA-T4", [{"id": "r1-1", "finding": "kept", "check": {"type": "cmd", "argv": [sys.executable, "-c", "pass"]}},
                         {"id": "r1-2", "finding": "stopped", "retired": "Arun: stop it", "check": {"type": "cmd", "run": f"touch {marker}"}}])
        r = run("MA-T4")
        case("a retired entry is skipped, printed and counted",
             r.returncode == 0 and not marker.exists() and "RETIRED: r1-2 - Arun: stop it" in r.stdout
             and "1 retired" in r.stdout, r.stdout + r.stderr)

        # 4. exit 3 when nothing failed but a manual check remains; exit 1 with the output's tail on a failure
        ledger("MA-T5", [{"id": "r1-1", "finding": "passes", "check": {"type": "cmd", "run": "true"}},
                         {"id": "r1-2", "finding": "by eye", "check": {"type": "manual", "what": "look at it"}}])
        r = run("MA-T5")
        case("a manual check left over exits 3", r.returncode == 3 and "1 manual" in r.stdout, r.stdout + r.stderr)
        ledger("MA-T6", [{"id": "r1-1", "finding": "fails", "check": {"type": "cmd", "run": "for i in 1 2 3 4 5 6 7 8 9 10; do echo line$i; done; exit 4"}},
                         {"id": "r1-2", "finding": "by eye", "check": {"type": "manual", "what": "look"}}])
        r = run("MA-T6")
        case("a FAIL exits 1 and prints the last 8 lines of its output",
             r.returncode == 1 and "| line10" in r.stdout and "| line3" in r.stdout and "| line2\n" not in r.stdout
             and "FAIL" in r.stdout, r.stdout + r.stderr)
        ledger("MA-T7", [{"id": "r1-1", "finding": "both", "check": {"type": "cmd", "run": "true", "argv": ["true"]}}])
        r = run("MA-T7")
        case("a malformed entry exits 2 before anything runs", r.returncode == 2, r.stdout + r.stderr)
        ledger("MA-T7b", [{"id": "r1-1", "finding": "live", "check": {"type": "cmd", "run": 'python3 -c "assert \'`touch x`\' "'}}])
        r = run("MA-T7b")
        case("a backtick outside single quotes is refused before it runs (lesson 64)",
             r.returncode == 2 and "backtick" in r.stdout + r.stderr, r.stdout + r.stderr)
        ledger("MA-T7c", [{"id": "r1-1", "finding": "quoted", "check": {"type": "cmd", "run": "grep -c 'a `b` c' /dev/null; true"}}])
        r = run("MA-T7c")
        case("a backtick inside single quotes is allowed", r.returncode == 0, r.stdout + r.stderr)

        # 5. --state accepts a whole history, and refuses a gap, a ledger round it lacks, and a sixth round unasked
        good = {"rounds": 2, "reviewed_sha": "bbbbbbb",
                "history": [{"round": 1, "reviewed_sha": "aaaaaaa"}, {"round": 2, "sha": "bbbbbbb"}],
                "owner_decisions": [{"date": "2026-11-02", "story": "MA-303", "what": "x", "words": "y"}]}
        ledger("MA-T8", [{"id": "r2-1", "finding": "f", "check": {"type": "manual", "what": "w"}},
                         {"id": "r0-1", "finding": "f", "check": {"type": "manual", "what": "w"}},
                         {"id": "o1", "finding": "f", "check": {"type": "manual", "what": "w"}}], good)
        r = run("--state", "MA-T8")
        case("--state accepts a whole history", r.returncode == 0, r.stdout + r.stderr)
        gap = dict(good, history=[{"round": 1, "reviewed_sha": "aaaaaaa"}, {"round": 3, "reviewed_sha": "bbbbbbb"}])
        ledger("MA-T9", [], gap)
        r = run("--state", "MA-T9")
        case("--state refuses a gap in the round numbers", r.returncode == 1 and "not 1 to 2" in r.stdout, r.stdout + r.stderr)
        ledger("MA-T10", [{"id": "r3-1", "finding": "f", "check": {"type": "manual", "what": "w"}}], good)
        r = run("--state", "MA-T10")
        case("--state refuses a ledger id naming a round the history lacks", r.returncode == 1 and "r3-1" in r.stdout, r.stdout + r.stderr)
        six = {"rounds": 6, "history": [{"round": i, "reviewed_sha": "abcdef1"} for i in range(1, 7)]}
        ledger("MA-T11", [], six)
        r = run("--state", "MA-T11")
        case("--state refuses a sixth round with no word from Arun", r.returncode == 1 and "round 6" in r.stdout, r.stdout + r.stderr)
        six["history"][5]["review_approval"] = "Arun: run round 6"
        ledger("MA-T11", [], six)
        r = run("--state", "MA-T11")
        case("--state accepts a sixth round Arun asked for", r.returncode == 0, r.stdout + r.stderr)
        bad = dict(good, history=[{"round": 1, "reviewed_sha": "aaaaaaa"},
                                  {"round": 2, "reviewed_sha": "bbbbbbb", "findings": [{"id": "R2-a1", "severity": "P5"}]}])
        ledger("MA-T12", [], bad)
        r = run("--state", "MA-T12")
        case("--state type-checks a finding", r.returncode == 1 and "severity" in r.stdout, r.stdout + r.stderr)

        # 5b. MA-27 round 2, R2-d3: a fixed blocking finding needs its own ledger entry, or a ledger field naming one
        found = {"id": "R1-a1", "severity": "P2", "blocking": True, "lane": "a", "anchor": "x:1", "evidence": "e",
                 "status": "fixed"}
        held = dict(good, rounds=1, reviewed_sha="aaaaaaa", history=[{"round": 1, "reviewed_sha": "aaaaaaa", "findings": [found]}])
        entry = {"id": "r1-a1", "finding": "f", "check": {"type": "manual", "what": "w"}}
        ledger("MA-T12b", [entry], held)
        r = run("--state", "MA-T12b")
        case("--state accepts a fixed blocking finding its ledger holds", r.returncode == 0, r.stdout + r.stderr)
        ledger("MA-T12b", [], held)
        r = run("--state", "MA-T12b")
        case("--state refuses a fixed blocking finding with no ledger entry",
             r.returncode == 1 and "R1-a1 has no check" in r.stdout, r.stdout + r.stderr)
        held["history"][0]["findings"] = [dict(found, id="R1-a2", ledger="r1-a9")]
        ledger("MA-T12b", [entry], held)
        r = run("--state", "MA-T12b")
        case("--state refuses a ledger field naming no entry", r.returncode == 1 and "names no entry" in r.stdout,
             r.stdout + r.stderr)
        held["history"][0]["findings"] = [dict(found, id="R1-a2", ledger="r1-a1")]
        ledger("MA-T12b", [entry], held)
        r = run("--state", "MA-T12b")
        case("--state accepts a ledger field naming the entry that holds it", r.returncode == 0, r.stdout + r.stderr)
        held["history"][0]["findings"] = [dict(found, blocking=False), dict(found, id="R1-a3", status="open")]
        ledger("MA-T12b", [], held)
        r = run("--state", "MA-T12b")
        case("--state needs no entry for a finding that is not blocking or not fixed", r.returncode == 0, r.stdout + r.stderr)

        # 5c. MA-27 round 3: no `none:` way out (R3-a2); a ledger field names any entry, split, round 0 or owner
        # decision ids and lists included, and is checked wherever present (R3-a7); top-level findings too (R3-d2)
        held["history"][0]["findings"] = [dict(found, ledger="none: covered elsewhere")]
        ledger("MA-T12c", [], held)
        r = run("--state", "MA-T12c")
        case("--state refuses a fixed blocking finding whose ledger says none: <why>",
             r.returncode == 1 and "names no entry" in r.stdout, r.stdout + r.stderr)
        odd = [{"id": i, "finding": "f", "check": {"type": "manual", "what": "w"}} for i in ("r1-b3a", "r0-2", "o1")]
        for ref in ("r1-b3a", "R0-2", "o1", ["r1-B3A", "o1"]):
            held["history"][0]["findings"] = [dict(found, id="R1-a2", ledger=ref)]
            ledger("MA-T12c", odd, held)
            r = run("--state", "MA-T12c")
            case(f"--state accepts a ledger field naming {ref!r}, which the ledger holds", r.returncode == 0,
                 r.stdout + r.stderr)
        odd.append(entry)  # r1-a1: R1-a1's own entry
        for name, f in (("a list naming one entry the ledger lacks", dict(found, id="R1-a2", ledger=["r1-b3a", "r1-b9"])),
                        ("a field naming an entry the ledger lacks, on a finding its own entry holds",
                         dict(found, ledger="r1-b9")),
                        ("a field naming an entry the ledger lacks, on a finding that is not blocking",
                         dict(found, blocking=False, ledger="r1-b9"))):
            held["history"][0]["findings"] = [f]
            ledger("MA-T12c", odd, held)
            r = run("--state", "MA-T12c")
            case(f"--state refuses {name}", r.returncode == 1 and "'r1-b9' is not in fixed.json" in r.stdout,
                 r.stdout + r.stderr)
        for bad_ref in (3, [], [""], ["o1", 2]):
            held["history"][0]["findings"] = [dict(found, ledger=bad_ref)]
            ledger("MA-T12c", odd, held)
            r = run("--state", "MA-T12c")
            case(f"--state refuses a ledger field of {bad_ref!r}", r.returncode == 1 and "ledger must be" in r.stdout,
                 r.stdout + r.stderr)
        held["history"][0]["findings"] = []
        odd.remove(entry)
        top = dict(held, findings=[found])
        ledger("MA-T12c", odd, top)
        r = run("--state", "MA-T12c")
        case("--state refuses a top-level fixed blocking finding with no ledger entry",
             r.returncode == 1 and "R1-a1 has no check" in r.stdout, r.stdout + r.stderr)
        ledger("MA-T12c", odd, dict(held, findings=[dict(found, ledger="o1")]))
        r = run("--state", "MA-T12c")
        case("--state accepts a top-level fixed blocking finding its ledger field holds", r.returncode == 0,
             r.stdout + r.stderr)

        # 6. R1-a109, R1-d5, R1-d7: no state file is no rounds yet; a top reviewed_sha with no rounds, an R<k>- ledger
        # id past the history, and a round's blocking that is not a whole number are refused
        ledger("MA-T13", [{"id": "r0-1", "finding": "f", "check": {"type": "manual", "what": "w"}}])
        r = run("--state", "MA-T13")
        case("--state with no state file is no rounds yet, exit 0", r.returncode == 0 and "no rounds yet" in r.stdout,
             r.stdout + r.stderr)
        ledger("MA-T13", [{"id": "r1-1", "finding": "f", "check": {"type": "manual", "what": "w"}}])
        r = run("--state", "MA-T13")
        case("--state with no state file refuses a ledger id naming round 1", r.returncode == 1 and "r1-1" in r.stdout,
             r.stdout + r.stderr)
        ledger("MA-T14", [], {"rounds": 0, "reviewed_sha": "aaaaaaa", "history": []})
        r = run("--state", "MA-T14")
        case("--state refuses a top reviewed_sha with no rounds", r.returncode == 1 and "holds no round" in r.stdout,
             r.stdout + r.stderr)
        ledger("MA-T15", [{"id": "R3-a1", "finding": "f", "check": {"type": "manual", "what": "w"}}], good)
        r = run("--state", "MA-T15")
        case("--state refuses an upper-case R3- ledger id the history lacks", r.returncode == 1 and "R3-a1" in r.stdout,
             r.stdout + r.stderr)
        for bad_blocking in ("2", True, -1, 1.5):
            ledger("MA-T16", [], dict(good, history=[{"round": 1, "reviewed_sha": "aaaaaaa", "blocking": 3},
                                                     {"round": 2, "reviewed_sha": "bbbbbbb", "blocking": bad_blocking}]))
            r = run("--state", "MA-T16")
            case(f"--state refuses a round's blocking of {bad_blocking!r}",
                 r.returncode == 1 and "round 2: blocking" in r.stdout, r.stdout + r.stderr)
        ledger("MA-T16", [], dict(good, history=[{"round": 1, "reviewed_sha": "aaaaaaa", "blocking": 3},
                                                 {"round": 2, "reviewed_sha": "bbbbbbb", "blocking": 0}]))
        r = run("--state", "MA-T16")
        case("--state accepts whole-number blocking counts", r.returncode == 0, r.stdout + r.stderr)

        # 7. R1-a106: every command runs with PLAN_SYNC_SELFTEST_FORCE=1, so a cached selftest pass is never reused
        shutil.rmtree(rev, ignore_errors=True)
        forced = t / "forced"
        ledger("MA-T17", [{"id": "r1-1", "finding": "f", "check": {"type": "cmd", "run": f"printf %s \"$PLAN_SYNC_SELFTEST_FORCE\" > {forced}"}}])
        r = run("MA-T17")
        case("a command runs with PLAN_SYNC_SELFTEST_FORCE=1",
             r.returncode == 0 and forced.is_file() and forced.read_text() == "1", r.stdout + r.stderr)

        # 8. R1-a102: a background child left holding stdout is killed, and the command is not a timeout
        bg = t / "bg.pid"
        ledger("MA-T18", [{"id": "r1-1", "finding": "f", "check": {
            "type": "cmd", "timeout": 4, "run": f"sleep 30 & echo $! > {bg}; echo done; exit 0"}}])
        start = time.monotonic()
        r = run("MA-T18")
        took = time.monotonic() - start
        bgpid = int(bg.read_text()) if bg.is_file() else 0
        deadline = time.monotonic() + 5
        while bgpid and _alive(bgpid) and time.monotonic() < deadline:
            time.sleep(0.1)
        case("a background child holding stdout neither times the command out nor outlives it",
             r.returncode == 0 and "timed out" not in r.stdout and took < 4 and bgpid and not _alive(bgpid),
             r.stdout + r.stderr + f"\ntook {took:.1f} s")

        # 9. R1-a104: the same command with another timeout is a separate run
        counter = t / "count2"
        ledger("MA-T19", [{"id": "r1-1", "finding": "a", "check": {"type": "cmd", "run": f"echo x >> {counter}"}},
                          {"id": "r1-2", "finding": "b", "check": {"type": "cmd", "run": f"echo x >> {counter}", "timeout": 30}}])
        r = run("MA-T19")
        runs = len(counter.read_text().splitlines()) if counter.is_file() else 0
        case("the same command with another timeout runs again", r.returncode == 0 and runs == 2 and "run once" not in r.stdout,
             r.stdout + r.stderr)

        # 10. R1-a105: a ledger is refused before anything runs for a bad regex or an empty finding; a program that
        # does not exist FAILs, under cmd and cmd_fails alike
        for name, bad in (("a grep pattern that is not a regex", {"id": "r1-2", "finding": "f", "check": {
                              "type": "grep", "file": "README.md", "pattern": "([unclosed"}}),
                          ("an entry with no finding", {"id": "r1-2", "check": {"type": "manual", "what": "w"}}),
                          ("an entry with an empty finding", {"id": "r1-2", "finding": " ", "check": {"type": "manual", "what": "w"}})):
            ran = t / "ran"
            ran.unlink(missing_ok=True)
            ledger("MA-T20", [{"id": "r1-1", "finding": "f", "check": {"type": "cmd", "run": f"touch {ran}"}}, bad])
            r = run("MA-T20")
            case(f"{name} exits 2 before anything runs", r.returncode == 2 and not ran.exists() and "r1-2" in r.stderr,
                 r.stdout + r.stderr)
            r = run("--every")
            case(f"... and under --every", r.returncode == 2 and not ran.exists(), r.stdout + r.stderr)
            shutil.rmtree(rev / "MA-T20")
        for kind in CMD:
            ledger("MA-T21", [{"id": "r1-1", "finding": "f", "check": {"type": kind, "argv": ["/nonexistent/mypaisa-no-such-program"]}}])
            r = run("MA-T21")
            case(f"a {kind} whose program does not exist FAILs", r.returncode == 1 and "FAIL" in r.stdout
                 and "could not start" in r.stdout, r.stdout + r.stderr)

        # 11. MA-377: --every --changed skips the slow entries of ledgers a change leaves unwatched, on a temporary
        # repository. MA-W1 watches web/**, MA-W2 has no watch.json, MA-W3 watches docs/design/figures/*.json; each check leaves a marker, so a
        # case sees what ran and not only what was printed.
        shutil.rmtree(rev, ignore_errors=True)
        repo, marks = t / "repo", t / "marks"
        marks.mkdir()

        def git(*a: str) -> None:
            subprocess.run(["git", "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "-c", "user.name=t",
                            "-c", "user.email=t@example.invalid", "-C", str(repo), *a], check=True, capture_output=True)

        def put(rel: str, text: str = "x\n") -> None:
            (repo / rel).parent.mkdir(parents=True, exist_ok=True)
            (repo / rel).write_text(text)

        repo.mkdir()
        git("init", "-q", "-b", "main")
        for rel in ("web/app.ts", "docs/notes.md", "docs/design/figures/a.json", "docs/design/figures/sub/b.json",
                    "scripts/review_regress.py", "review/MA-W1/notes.md", "review/MA-W3/watch.json", "ios/Base.swift",
                    "web/keep.ts"):
            put(rel)
        git("add", "-A")
        git("commit", "-q", "-m", "base")
        git("tag", "base")
        for key, watch in (("MA-W1", ["web/**"]), ("MA-W2", None), ("MA-W3", ["docs/design/figures/*.json"])):
            ledger(key, [{"id": "r1-1", "finding": "f", "slow": True, "check": {"type": "cmd", "run": f"touch {marks / key}"}}])
            if watch is not None:
                (rev / key / "watch.json").write_text(json.dumps(watch))
        # MA-W4 watches ios/** and holds every kind: a slow cmd and a slow cmd_fails that leave markers, a quick cmd that
        # leaves one, a grep and a trace that read the repo, and a retired cmd.
        ledger("MA-W4", [
            {"id": "r1-1", "finding": "cmd", "slow": True, "check": {"type": "cmd", "run": f"touch {marks / 'MA-W4'}"}},
            {"id": "r1-2", "finding": "cmd_fails", "slow": True,
             "check": {"type": "cmd_fails", "run": f"touch {marks / 'MA-W4f'}; exit 1"}},
            {"id": "r1-6", "finding": "quick cmd", "slow": False, "check": {"type": "cmd", "run": f"touch {marks / 'MA-W4q'}"}},
            {"id": "r1-3", "finding": "quick grep", "check": {"type": "grep", "file": "scripts/review_regress.py",
                                                              "pattern": "def heavy"}},
            {"id": "r1-4", "finding": "quick trace", "check": {"type": "trace", "key": "MA-194", "field": "key",
                                                               "value": "MA-194"}},
            {"id": "r1-5", "finding": "retired", "retired": "Arun: stop it", "check": {"type": "cmd", "run": "false"}}])
        (rev / "MA-W4" / "watch.json").write_text(json.dumps(["ios/**"]))
        every = {"MA-W1", "MA-W2", "MA-W3", "MA-W4", "MA-W4f", "MA-W4q"}

        def change(name: str, edit, *args: str) -> tuple[subprocess.CompletedProcess, set[str]]:
            """Branch from base, make the change, commit it, run the selection; returns the run and the ledgers that ran."""
            git("checkout", "-q", "-B", name, "base")
            edit()
            git("add", "-A")
            git("commit", "-q", "-m", name)
            for m in marks.iterdir():
                m.unlink()
            env = dict(os.environ, REVIEW_REGRESS_DIR=str(rev), REVIEW_REGRESS_GIT=str(repo))
            r = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--every", *args], env=env, cwd=ROOT,
                               capture_output=True, text=True, timeout=120)
            return r, {m.name for m in marks.iterdir()}

        r, ran = change("web", lambda: put("web/deep/er/x.ts"), "--changed", "base")
        case("a change under web/ runs the ledger watching web/** (** spans folders), not one watching figures",
             r.returncode == 0 and ran == {"MA-W1", "MA-W2", "MA-W4q"} and "MA-W1: run all (web/deep/er/x.ts matches web/**)"
             in r.stdout and "MA-W3: run all but 1 slow checks (no watched path changed; 1 paths watched)" in r.stdout
             and "4 ledgers: 2 run all, 2 run all but their slow checks; 3 slow checks skipped" in r.stdout,
             r.stdout + r.stderr)
        case("an unwatched ledger skips its slow cmd and cmd_fails and runs the rest: a quick cmd, grep and trace",
             not ran & {"MA-W4", "MA-W4f"} and "MA-W4q" in ran and re.search(r"ok     r1-6 \(\d+\.\d s\): quick cmd", r.stdout)
             and re.search(r"ok     r1-3 \(\d+\.\d s\): quick grep", r.stdout)
             and re.search(r"ok     r1-4 \(\d+\.\d s\): quick trace", r.stdout) and "RETIRED: r1-5" in r.stdout
             and "MA-W4: run all but 2 slow checks (no watched path changed" in r.stdout
             and "review-regress MA-W4: 6 checks: 3 run (3 passed, 0 failed), 1 retired, 0 manual, 2 slow skipped "
             "(no watched path changed)" in r.stdout, r.stdout + r.stderr)
        case("the run's total counts the skipped entries",
             "3 slow skipped (no watched path changed)" in next((ln for ln in r.stdout.splitlines()
                                                                 if ln.startswith("review-regress, every ledger")), ""),
             r.stdout + r.stderr)
        r, ran = change("ios", lambda: put("ios/App.swift"), "--changed", "base")
        case("a watched change runs the ledger in full: cmd, cmd_fails, grep and trace",
             {"MA-W4", "MA-W4f", "MA-W4q"} <= ran and "MA-W4: run all (ios/App.swift matches ios/**)" in r.stdout
             and "review-regress MA-W4: 6 checks: 5 run (5 passed, 0 failed), 1 retired" in r.stdout, r.stdout + r.stderr)
        r, ran = change("docs", lambda: put("docs/notes.md", "y\n"), "--changed", "base")
        case("a docs-only change skips the ledger watching web/** and says so",
             r.returncode == 0 and ran == {"MA-W2", "MA-W4q"} and "MA-W1: run all but 1 slow checks" in r.stdout,
             r.stdout + r.stderr)
        case("a ledger with no watch.json runs on any change, and says why",
             "MA-W2" in ran and "MA-W2: run all (no watch.json, so it runs every time)" in r.stdout, r.stdout + r.stderr)
        r, ran = change("own", lambda: put("review/MA-W1/notes.md", "y\n"), "--changed", "base")
        case("a change to a ledger's own file runs it",
             ran == {"MA-W1", "MA-W2", "MA-W4q"} and "MA-W1: run all (its own file review/MA-W1/notes.md changed)" in r.stdout,
             r.stdout + r.stderr)
        r, ran = change("runner", lambda: put("scripts/review_regress.py", "y\n"), "--changed", "base")
        case("a change to review_regress.py runs every ledger",
             ran == every and "MA-W3: run all (scripts/review_regress.py changed, so every ledger runs)"
             in r.stdout, r.stdout + r.stderr)
        r, ran = change("watch", lambda: put("review/MA-W3/watch.json", "y\n"), "--changed", "base")
        case("a change to a watch.json runs every ledger",
             ran == every and "review/MA-W3/watch.json changed, so every ledger runs" in r.stdout,
             r.stdout + r.stderr)
        r, ran = change("badref", lambda: put("docs/notes.md", "z\n"), "--changed", "no-such-ref-mypaisa")
        case("a ref git cannot find runs every ledger and says git could not list the changes (fails closed)",
             r.returncode == 0 and ran == every and "git could not list the changes" in r.stdout
             and "0 run all but their slow checks; 0 slow checks skipped" in r.stdout, r.stdout + r.stderr)
        r, ran = change("star", lambda: put("docs/design/figures/sub/b.json", "y\n"), "--changed", "base")
        case("* stays in one folder: figures/sub/b.json does not match figures/*.json",
             ran == {"MA-W2", "MA-W4q"} and "MA-W3: run all but 1 slow checks" in r.stdout, r.stdout + r.stderr)
        r, ran = change("star2", lambda: put("docs/design/figures/a.json", "y\n"), "--changed", "base")
        case("* matches within its folder: figures/a.json matches figures/*.json",
             ran == {"MA-W2", "MA-W3", "MA-W4q"} and "MA-W3: run all (docs/design/figures/a.json matches" in r.stdout,
             r.stdout + r.stderr)
        r, ran = change("rename", lambda: (repo / "web/app.ts").rename(repo / "docs/app.ts"), "--changed", "base")
        case("a rename counts its old path: web/app.ts moved to docs/ runs the ledger watching web/**",
             "MA-W1" in ran and "web/app.ts matches web/**" in r.stdout, r.stdout + r.stderr)
        r, ran = change("plan", lambda: put("web/y.ts"), "--changed", "base", "--plan")
        case("--plan prints the selection and runs nothing",
             r.returncode == 0 and not ran and "MA-W1: run all" in r.stdout and "MA-W3: run all but 1 slow" in r.stdout
             and "ok     r1-3" not in r.stdout, r.stdout + r.stderr)
        r, ran = change("plain", lambda: put("docs/notes.md", "w\n"))
        case("plain --every runs every ledger, whatever its watch.json says",
             r.returncode == 0 and ran == every and "MA-W1: run all (--every runs every ledger)" in r.stdout,
             r.stdout + r.stderr)
        for bad in ("[]", '["web/**", ""]', '{"web": 1}', '["../outside"]', "not json", '["nowhere/**"]'):
            (rev / "MA-W3" / "watch.json").write_text(bad)
            for extra in ((), ("--plan",)):
                r, ran = change("malformed", lambda: put("web/z.ts"), "--changed", "base", *extra)
                case(f"a malformed watch.json ({bad}) exits 2 before anything runs{' (--plan)' if extra else ''}",
                     r.returncode == 2 and not ran and "MA-W3: watch.json" in r.stderr, r.stdout + r.stderr)
        r = run("MA-W3")
        case("... and so does a run of that one story", r.returncode == 2 and "watch.json" in r.stderr, r.stdout + r.stderr)
        (rev / "MA-W3" / "watch.json").write_text('["docs/design/figures/*.json"]')
        r = run("--changed", "base")
        case("--changed without --every is a usage error", r.returncode == 2, r.stdout + r.stderr)
        for name, bad in (("on a grep entry", {"id": "r1-9", "finding": "f", "slow": True, "check": {
                              "type": "grep", "file": "README.md", "pattern": "x"}}),
                          ("that is not a boolean", {"id": "r1-9", "finding": "f", "slow": "yes", "check": {
                              "type": "cmd", "run": "true"}})):
            ledger("MA-W5", [{"id": "r1-1", "finding": "f", "check": {"type": "cmd", "run": f"touch {marks / 'MA-W5'}"}}, bad])
            r, ran = change("slowbad", lambda: put("docs/notes.md", "v\n"), "--changed", "base")
            case(f"a slow key {name} is a malformed ledger: exit 2 before anything runs",
                 r.returncode == 2 and not ran and "r1-9: slow must be" in r.stderr, r.stdout + r.stderr)
            shutil.rmtree(rev / "MA-W5")
        (rev / "MA-W3" / "watch.json").write_text('["docs/design/figures/*.json"]')
        r = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--every", "--plan"], cwd=ROOT,
                           env=dict(os.environ, REVIEW_REGRESS_DIR=str(rev), REVIEW_REGRESS_GIT=str(t / "no-repo")),
                           capture_output=True, text=True, timeout=120)
        case("a watch.json is refused when git cannot list the tracked files (fails closed)",
             r.returncode == 2 and "git could not list the tracked files" in r.stderr, r.stdout + r.stderr)

        # 13. MA-441: each line carries its time; the run ends with the slowest five (a reused command once), also
        # appended to --summary's file; a command past its budget FAILs as over budget, not as a timeout; a budget
        # that is not under the timeout, not a number, on a check that runs no command or on the entry is refused
        py = sys.executable

        def nap(secs: float) -> dict:
            return {"type": "cmd", "argv": [py, "-c", f"import time; time.sleep({secs})"]}

        ledger("MA-B1", [{"id": "r1-1", "finding": "slow", "check": dict(nap(1.5), budget=0.5, timeout=30)}])
        r = run("MA-B1")
        case("a planted command past its budget FAILs as over budget, not as a timeout",
             r.returncode == 1 and re.search(r"FAIL   r1-1 \(\d+\.\d s\): slow \[.*\(over budget: \d+\.\d s > 0\.5 s\)\]", r.stdout)
             and "timed out" not in r.stdout, r.stdout + r.stderr)
        ledger("MA-B1", [{"id": "r1-1", "finding": "slow", "check": {
            "type": "cmd_fails", "argv": [py, "-c", "import sys, time; time.sleep(1.5); sys.exit(1)"], "budget": 0.5,
            "timeout": 30}}])
        r = run("MA-B1")
        case("... and a cmd_fails check that exits as expected but past its budget FAILs too",
             r.returncode == 1 and "over budget: " in r.stdout, r.stdout + r.stderr)
        ledger("MA-B2", [{"id": "r1-1", "finding": "quick", "check": dict(nap(0.2), budget=20)}])
        r = run("MA-B2")
        case("a command under its budget passes, its line carrying its time",
             r.returncode == 0 and re.search(r"ok     r1-1 \(\d+\.\d s\): quick", r.stdout) and "over budget" not in r.stdout,
             r.stdout + r.stderr)
        ledger("MA-B3", [{"id": "r1-1", "finding": "hangs", "check": dict(nap(300), budget=1, timeout=2)}])
        r = run("MA-B3")
        case("a command that runs into its timeout still says timed out, not over budget",
             r.returncode == 1 and "timed out after 2 s" in r.stdout and "over budget" not in r.stdout, r.stdout + r.stderr)
        for name, e in (("a budget equal to the timeout", {"check": dict(nap(0), budget=30, timeout=30)}),
                        ("a budget over the default timeout", {"check": dict(nap(0), budget=DEFAULT_TIMEOUT + 1)}),
                        ("a budget that is not a number", {"check": dict(nap(0), budget="60")}),
                        ("a budget of true", {"check": dict(nap(0), budget=True)}),
                        ("a budget of 0", {"check": dict(nap(0), budget=0)}),
                        ("a budget on a grep check", {"check": {"type": "grep", "file": "README.md", "pattern": "x",
                                                                "budget": 5}}),
                        ("a budget on the entry, not its check", {"budget": 5, "check": nap(0)})):
            ran = t / "ran-b"
            ran.unlink(missing_ok=True)
            ledger("MA-B4", [{"id": "r1-1", "finding": "f", "check": {"type": "cmd", "run": f"touch {ran}"}},
                             dict(e, id="r1-2", finding="f")])
            r = run("MA-B4")
            case(f"{name} is a malformed ledger: exit 2 before anything runs",
                 r.returncode == 2 and not ran.exists() and "r1-2: budget" in r.stderr, r.stdout + r.stderr)
        shutil.rmtree(rev / "MA-B4")
        ok_run = {"rc": 0, "timed_out": False, "timeout": DEFAULT_TIMEOUT, "output": ""}
        over = judge({"type": "cmd", "run": "x"}, dict(ok_run, secs=DEFAULT_BUDGET + 0.5))
        under = judge({"type": "cmd", "run": "x"}, dict(ok_run, secs=DEFAULT_BUDGET - 0.5))
        case(f"a check with no budget of its own has DEFAULT_BUDGET ({DEFAULT_BUDGET} s), under the default timeout",
             not over[0] and "over budget" in over[1] and under[0] and DEFAULT_BUDGET < DEFAULT_TIMEOUT, f"{over} {under}")
        # seven checks of known lengths, a reused command among them: the slowest five, slowest first, each run once
        naps = [0.1, 2.0, 0.4, 1.6, 0.2, 1.2, 0.8]  # 0.4 s apart at the top, so a loaded runner keeps the order
        ledger("MA-B5", [{"id": f"r1-{i}", "finding": f"n{i}", "check": nap(x)} for i, x in enumerate(naps)]
               + [{"id": "r1-dup", "finding": "again", "check": nap(2.0)},
                  {"id": "r1-g", "finding": "grep", "check": {"type": "grep", "file": "README.md", "pattern": "."}}])
        summ = t / "summary.md"
        summ.write_text("before\n")
        r = run("MA-B5", "--jobs", "9", "--summary", str(summ))
        block = r.stdout.split("slowest 5:\n", 1)[1].splitlines() if "slowest 5:\n" in r.stdout else []
        who = [ln.split(" s  ", 1)[1].split(" (")[0] for ln in block if " s  " in ln]
        t1 = re.search(r"ok     r1-1 \((\d+\.\d) s\)", r.stdout)
        t2 = re.search(r"ok     r1-dup \((\d+\.\d) s\)", r.stdout)
        case("the run ends with the slowest five, slowest first, a reused command once, its time on each line",
             r.returncode == 0 and who == ["MA-B5 r1-1", "MA-B5 r1-3", "MA-B5 r1-5", "MA-B5 r1-6", "MA-B5 r1-2"]
             and bool(t1) and bool(t2) and t1.group(1) == t2.group(1) and f"(budget {DEFAULT_BUDGET} s)" in block[0],
             r.stdout + r.stderr)
        text = summ.read_text()
        case("--summary appends the slowest five to its file as a markdown table",
             text.startswith("before\n") and "| MA-B5 r1-1 |" in text and "| MA-B5 r1-2 |" in text
             and "| MA-B5 r1-0 |" not in text and text.count("| MA-B5 ") == 5 and "8 checks timed, 0 failed" in text,
             text)
        r = run("--state", "MA-B5", "--summary", str(summ))
        case("--summary with --state is a usage error", r.returncode == 2, r.stdout + r.stderr)

    # 12. the real review/ folder (R1-a3): a change under web/src runs MA-194 and MA-435 in full; a docs-only change
    # leaves each running all but its slow entries
    global changed_since
    real, was = review_dir(), changed_since
    try:
        stories = []
        for p in sorted(real.glob("*/fixed.json")):
            stories.append((p.parent.name, load_ledger(p)[0], 0))
        watches = {k: load_watch(real / k)[0] for k, _, _ in stories}
        for path, full in (("web/src/x.ts", True), ("docs/x.md", False)):
            changed_since = lambda ref, path=path: ([path], "test")  # noqa: E731
            out, skipped, lines = select(stories, watches, "base")
            got = {k: [ln for ln in lines if ln.startswith(f"{k}: ")] for k in ("MA-194", "MA-435")}
            slow = {k: sum(1 for e in dict((x[0], x[1]) for x in stories)[k] if heavy(e)) for k in got}
            ok = all(g and (g[0].startswith(f"{k}: run all (") if full else
                            g[0].startswith(f"{k}: run all but {slow[k]} slow checks") and slow[k] > 0)
                     for k, g in got.items())
            case(f"on the real review/, {path} runs MA-194 and MA-435 " + ("in full" if full else "but their slow entries"),
                 ok, "\n".join(sum(got.values(), [])))
    finally:
        changed_since = was
    print(f"review-regress selftest: {cases} cases, {len(wrong)} wrong")
    return 1 if wrong else 0


# ---- command line ---------------------------------------------------------------------------------------------

def parse(argv: list[str]) -> dict:
    o = {"key": None, "jobs": 1, "only": None, "every": False, "state": None, "selftest": False, "changed": None,
         "plan": False, "summary": None, "err": None}
    rest = list(argv[1:])
    while rest:
        a = rest.pop(0)
        if a in ("--jobs", "--only", "--state", "--changed", "--summary"):
            if not rest:
                o["err"] = f"{a} needs a value"
                return o
            v = rest.pop(0)
            if a == "--jobs":
                if not v.isdigit() or int(v) < 1:
                    o["err"] = f"--jobs takes a whole number from 1, got {v!r}"
                    return o
                o["jobs"] = int(v)
            elif a == "--only":
                o["only"] = [x.strip() for x in v.split(",") if x.strip()]
                if not o["only"]:
                    o["err"] = "--only needs at least one id"
                    return o
            elif a == "--changed":
                if not v.strip() or v.startswith("-"):
                    o["err"] = f"--changed takes a git ref (the PR's base), got {v!r}"
                    return o
                o["changed"] = v
            elif a == "--summary":
                if not v.strip() or v.startswith("-"):
                    o["err"] = f"--summary takes a file to append the slowest checks to, got {v!r}"
                    return o
                o["summary"] = v
            else:
                o["state"] = v
        elif a == "--every":
            o["every"] = True
        elif a == "--plan":
            o["plan"] = True
        elif a == "--selftest":
            o["selftest"] = True
        elif a.startswith("-"):
            o["err"] = f"unknown option {a}"
            return o
        elif o["key"] is None:
            o["key"] = a
        else:
            o["err"] = f"one story at a time, got {o['key']} and {a} (--every runs them all)"
            return o
    modes = sum(bool(x) for x in (o["key"], o["every"], o["state"], o["selftest"]))
    if modes > 1:
        o["err"] = "give one of a story key, --every, --state MA-<n> or --selftest"
    elif o["only"] and not o["key"]:
        o["err"] = "--only works on one story's ledger"
    elif (o["changed"] or o["plan"]) and not o["every"]:
        o["err"] = "--changed and --plan work with --every"
    elif o["summary"] and not (o["key"] or o["every"]):
        o["err"] = "--summary works with a story key or --every"
    return o


def main(argv: list[str]) -> int:
    o = parse(argv)
    if o["err"]:
        print(f"review-regress: {o['err']}", file=sys.stderr)
        return 2
    if o["selftest"]:
        return selftest()
    if o["state"]:
        faults = state_faults(o["state"])
        for f in faults:
            print(f"fault  {o['state']}: {f}")
        fresh = "" if (review_dir() / o["state"] / "state.json").is_file() else " (no state file: no rounds yet)"
        print(f"review-regress --state {o['state']}: " + (f"{len(faults)} fault(s)" if faults else "ok") + fresh)
        return 1 if faults else 0
    if o["every"]:
        paths = sorted(review_dir().glob("*/fixed.json"))
        stories, faults, watches = [], [], {}
        for p in paths:
            entries, f = load_ledger(p)
            watches[p.parent.name], wf = load_watch(p.parent)
            faults += f + wf
            stories.append((p.parent.name, entries, len(entries)))
        faults += [f"{w.parent.name}: watch.json with no fixed.json beside it" for w in sorted(review_dir().glob("*/watch.json"))
                   if not (w.parent / "fixed.json").is_file()]
        if faults:
            print("review-regress: malformed ledger(s), nothing run:\n  " + "\n  ".join(faults), file=sys.stderr)
            return 2
        stories, skipped, lines = select(stories, watches, o["changed"])
        print("\n".join(lines), flush=True)
        if o["plan"]:
            return 0
        return run_ledgers(stories, o["jobs"], every=True, skipped=skipped, summary=o["summary"])
    key, only = o["key"], o["only"]
    if key is None:
        print(__doc__)
        return 2
    path = review_dir() / key / "fixed.json"
    if not path.is_file():
        if only:
            print(f"review-regress {key}: --only names {', '.join(only)} but there is no ledger (review/{key}/fixed.json)", file=sys.stderr)
            return 2
        print(f"review-regress {key}: no ledger yet (review/{key}/fixed.json); nothing fixed to re-check")
        return 0
    entries, faults = load_ledger(path)
    faults += load_watch(path.parent)[1]
    if faults:
        print("review-regress: malformed ledger, nothing run:\n  " + "\n  ".join(faults), file=sys.stderr)
        return 2
    total = len(entries)
    if only:
        ids = {e["id"] for e in entries}
        unknown = [i for i in only if i not in ids]
        if unknown:
            print(f"review-regress {key}: --only names ids the ledger does not hold: {', '.join(unknown)}", file=sys.stderr)
            return 2
        entries = [e for e in entries if e["id"] in set(only)]
    return run_ledgers([(key, entries, total)], o["jobs"], every=False, summary=o["summary"])


if __name__ == "__main__":
    sys.exit(main(sys.argv))

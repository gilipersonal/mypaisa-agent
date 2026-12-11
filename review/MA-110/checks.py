"""MA-110's fixed-list checks that read records, not code (review/MA-110/fixed.json). Each exits 0 while its fix holds.

python3 review/MA-110/checks.py <name>
python3 review/MA-110/checks.py bites [<check name or finding id> ...]

MA110_CHECKS_ROOT points the checks at a copy of the repo (`bites` plants its copies this way); unset, they read the
repo this file is in. `bites` plants each fault round 1 found into a copy of the records and expects the check that
guards it to refuse it, for the reason it names, after every check has passed on a clean copy, so a refusal is the
plant's and never the harness's (lessons 3, 12 and 16)."""

import ast
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(os.environ.get("MA110_CHECKS_ROOT") or Path(__file__).resolve().parents[2])
HERE = Path(__file__).resolve()
TITLE = re.compile(r"MA-110 (AC[^:]*):")
ACS = [f"AC{k}" for k in range(1, 7)]


def flat(text: str) -> str:
    return " ".join(text.split())


def rows() -> dict[str, dict]:
    trace = json.loads((ROOT / "docs/trace.json").read_text())
    return {r["key"]: r for r in [*trace["items"], *trace.get("others", [])]}


def section(path: str, start: str, stop: re.Pattern[str]) -> str:
    """The text from the heading line `start` to the next heading `stop` matches, flattened; empty if not found."""
    lines = (ROOT / path).read_text().splitlines()
    try:
        i = lines.index(start)
    except ValueError:
        return ""
    end = next((j for j in range(i + 1, len(lines)) if stop.match(lines[j])), len(lines))
    return flat("\n".join(lines[i:end]))


def say(problems: list[str]) -> bool:
    for p in problems:
        print(p)
    return not problems


# ---------- the checks ----------


def test_titles() -> dict[str, list[str]]:
    """Every acceptance line a test's title names, `MA-110 AC<k>[ and AC<j>][ (...)]:`, mapped to the tests."""
    named: dict[str, list[str]] = {}
    files = sorted((ROOT / "backend/tests").rglob("test_*.py"))
    for file in files:
        for node in ast.walk(ast.parse(file.read_text(), filename=str(file))):
            if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
                doc = ast.get_docstring(node) or ""
                m = TITLE.match(doc)
                for ac in (re.findall(r"AC\d+", m.group(1)) or ["AC with no number"]) if m else []:
                    named.setdefault(ac, []).append(f"{file.name}::{node.name}")
    return named


def acceptance() -> bool:
    """r1-b1 (with R1-c2, R1-f1; and R1-d4, R1-f9): MA-110's row carries the narrowed acceptance, AC1 to AC6, with
    dividends and last month's transactions left to MA-210 with statements; every test title names one of those six
    lines, and each line has a test that names it."""
    notes = flat(rows()["MA-110"]["notes"])
    problems = [f"MA-110's notes lack {ac}," for ac in ACS if f"{ac}," not in notes]
    if "dividends and last month's transactions come with statements (MA-210), not the seed" not in notes:
        problems.append("MA-110's notes do not leave dividends and last month's transactions to MA-210")
    if "Narrow the acceptance" not in notes:
        problems.append("MA-110's notes do not quote Arun's answer, \"Narrow the acceptance\"")
    named = test_titles()
    problems += [f"a test title names {ac}, not one of AC1 to AC6: {named[ac]}" for ac in sorted(set(named) - set(ACS))]
    problems += [f"no test title names {ac}" for ac in ACS if ac not in named]
    return say(problems)


def left_issues() -> bool:
    """r1-b2 (with R1-f10): MA-110's Left names dev's first run (MA-401) and the seed kept out of the deployed image
    (MA-402), and each is a Task row under MA-187 in phase 2."""
    r = rows()
    notes = flat(r["MA-110"]["notes"])
    left = notes[notes.find("Left:") :] if "Left:" in notes else ""
    problems = [f"MA-110's Left does not name {k}" for k in ("(MA-401)", "(MA-402)") if k not in left]
    for key in ("MA-401", "MA-402"):
        row = r.get(key)
        if row is None:
            problems.append(f"{key} is not in the trace")
        elif (row.get("type"), row.get("epic"), row.get("phase")) != ("Task", "MA-187", 2):
            problems.append(f"{key} is not a Task under MA-187 in phase 2")
    return say(problems)


def default_state() -> bool:
    """r1-b3: MA-217's default XIRR state is listed undrawn, or the row's notes say it is drawn (lesson 6)."""
    row = rows()["MA-217"]
    needle = "XIRR's default state"
    listed = any(str(u).startswith(needle) for u in row.get("undrawn", []))
    drawn = f"Drawn: {needle}" in row.get("notes", "")
    return say([] if listed or drawn else [f"MA-217 neither lists {needle!r} undrawn nor says it is drawn"])


def xirr_decision() -> bool:
    """r1-b4 (with R1-c1): Arun's answer, the household's default 6% where no dated pay-in or pay-out is on record,
    is in ARCHITECTURE 6, 8.3 and 11, and on MA-212's, MA-215's and MA-217's rows."""
    heading = re.compile(r"#{2,3} ")
    parts = {
        "6": section("ARCHITECTURE.md", "## 6. Wealth maths: XIRR, CAGR, the budget and the Projection (phases 2 to 7)",
                     re.compile(r"## 7\. ")),
        "8.3": section("ARCHITECTURE.md", "### 8.3 The dashboard, inside the app", heading),
        "11": section("ARCHITECTURE.md", "## 11. The road to MyPaisa, the wealth tracker", re.compile(r"## 12\. ")),
    }
    problems = [f"ARCHITECTURE {n} is missing" for n, text in parts.items() if not text]
    problems += [f"ARCHITECTURE {n} does not give the default 6%" for n, text in parts.items()
                 if text and "default 6%" not in text]
    words = '"6% shown, agent offers"'
    problems += [f"ARCHITECTURE {n} does not quote Arun's answer {words}" for n in ("6", "8.3")
                 if parts[n] and words not in parts[n]]
    r = rows()
    for key in ("MA-212", "MA-215"):
        text = flat(r[key].get("notes", ""))
        if "6% shown, agent offers" not in text:
            problems.append(f"{key}'s notes do not carry Arun's answer {words}")
    if "6%" not in flat(r["MA-217"].get("notes", "")):
        problems.append("MA-217's notes do not give the default 6%")
    return say(problems)


def phase_tests() -> bool:
    """r1-b5: phase 2's tests hold the Assets and one-asset screens and the XIRR Technical fold; phase 5's do not."""
    p2 = section("PLAN.md", "## Phase 2 — The first record: one dynamic structure, one write path", re.compile(r"## "))
    p5 = section("PLAN.md", "## Phase 5 — Investments, priced", re.compile(r"## "))
    problems = [f"PLAN's phase {n} is missing" for n, t in (("2", p2), ("5", p5)) if not t]

    def tests(text: str) -> str:
        return text[text.find("**Tests:**") : text.find("**Exit:**")] if "**Tests:**" in text else ""

    t2, t5 = tests(p2), tests(p5)
    for needle in ("Assets and one-asset screens", "XIRR Technical fold"):
        if needle not in t2:
            problems.append(f"phase 2's tests lack {needle!r}")
        if needle in t5:
            problems.append(f"phase 5's tests still hold {needle!r}")
    return say(problems)


CLAIMED = (
    "scripts/seed.sh",
    "scripts/local/stack.sh",
    "scripts/local/README.md",
    "docs/design/figures/household-v5.json",
    "docs/design/figures/household_v5.py",
    "docs/design/figures/make_household_v5.py",
    "docs/design/figures/test_household_v5.py",
)
UNCHANGED = ("backend/tests/unit/test_record_services.py",)


def claims(pattern: str, path: str) -> bool:
    """A trace `code` entry claims `path`: the path itself, a folder above it, or a glob (`*` within a folder, `**`
    across folders), as plan_sync's pr-files reads them."""
    if pattern == path or path.startswith(pattern.rstrip("/") + "/"):
        return True
    rx = re.escape(pattern).replace(r"\*\*", "\0").replace(r"\*", "[^/]*").replace(r"\?", "[^/]").replace("\0", ".*")
    return re.fullmatch(rx, path) is not None


def code_paths() -> bool:
    """r1-b6: MA-110's code claims seed.sh, stack.sh, the local README and the four figure-set files the story
    changed, and no longer the test file it did not change."""
    code = rows()["MA-110"].get("code", [])
    problems = [f"MA-110's code does not claim {p}" for p in CLAIMED if not any(claims(c, p) for c in code)]
    problems += [f"MA-110's code claims {p}, which it did not change" for p in UNCHANGED
                 if any(claims(c, p) for c in code)]
    return say(problems)


# ---------- bites: each fault planted in a copy must be refused ----------


@dataclass(frozen=True)
class Case:
    name: str
    check: str
    finding: str
    plant: Callable[[Path], None]
    expect: str  # what the refusal must say


def _trace(fn: Callable[[dict[str, dict]], None]) -> Callable[[Path], None]:
    def plant(root: Path) -> None:
        path = root / "docs/trace.json"
        trace = json.loads(path.read_text())
        fn({r["key"]: r for r in [*trace["items"], *trace.get("others", [])]})
        path.write_text(json.dumps(trace, indent=2, ensure_ascii=False) + "\n")

    return plant


def _sub(rel: str, old: str, new: str, *, flat_match: bool = False) -> Callable[[Path], None]:
    """Replace every `old` in a copy's file; `flat_match` lets `old` span line breaks (lesson 2)."""

    def plant(root: Path) -> None:
        path = root / rel
        text = path.read_text()
        if flat_match:
            rx = r"\s+".join(re.escape(w) for w in old.split())
            text, n = re.subn(rx, new, text)
        else:
            n = text.count(old)
            text = text.replace(old, new)
        if not n:
            raise ValueError(f"{old!r} is not in {rel}")
        path.write_text(text)

    return plant


def _notes(key: str, old: str, new: str) -> Callable[[Path], None]:
    def change(r: dict[str, dict]) -> None:
        if old not in r[key]["notes"]:
            raise ValueError(f"{old!r} is not in {key}'s notes")
        r[key]["notes"] = r[key]["notes"].replace(old, new)

    return _trace(change)


def _cases() -> list[Case]:
    title = "backend/tests/integration/test_seed.py"
    return [
        Case("AC6 dropped from the notes", "acceptance", "r1-b1", _notes("MA-110", "AC6,", "AC 6"), "lack AC6"),
        Case("dividends promised by the seed again", "acceptance", "r1-b1",
             _notes("MA-110", "come with statements (MA-210), not the seed", "come with the seed"), "MA-210"),
        Case("a test titled with the old AC numbering", "acceptance", "r1-b1",
             _sub(title, "MA-110 AC6: parity", "MA-110 AC7: parity"), "names AC7"),
        Case("a test titled with no number", "acceptance", "r1-b1",
             _sub(title, "MA-110 AC3: the history", "MA-110 AC: the history"), "names AC with no number"),
        Case("no test proves AC6", "acceptance", "r1-b1",
             _sub(title, "MA-110 AC6: parity", "Parity"), "no test title names AC6"),
        Case("MA-402 left off MA-110's Left", "left_issues", "r1-b2", _notes("MA-110", "(MA-402)", ""),
             "does not name \\(MA-402\\)"),
        Case("MA-401's row gone", "left_issues", "r1-b2",
             _trace(lambda r: r["MA-401"].update(key="MA-401-gone")), "MA-401 is not in the trace"),
        Case("MA-217's default state neither undrawn nor drawn", "default_state", "r1-b3",
             _trace(lambda r: r["MA-217"].update(undrawn=[], notes=r["MA-217"]["notes"].replace("Drawn: XIRR's default state",
                                                                                         "XIRR's default state"))),
             "MA-217 neither lists"),
        Case("ARCHITECTURE 8.3 without the default", "xirr_decision", "r1-b4",
             _sub("ARCHITECTURE.md", "pay-in or pay-out the working shows the household's default 6% a year",
                  "pay-in or pay-out the working shows no return", flat_match=True), "8.3 does not give the default"),
        Case("MA-215 without Arun's answer", "xirr_decision", "r1-b4",
             _notes("MA-215", "6% shown, agent offers", "no return, the agent asks"), "MA-215's notes do not carry"),
        Case("phase 5's tests hold the fold again", "phase_tests", "r1-b5",
             _sub("PLAN.md", "extraction (MA-273).", "extraction and XIRR Technical fold (MA-273)."),
             "phase 5's tests still hold 'XIRR Technical fold'"),
        Case("MA-110 no longer claims seed.sh", "code_paths", "r1-b6",
             _trace(lambda r: r["MA-110"].update(code=[c for c in r["MA-110"]["code"] if c != "scripts/seed.sh"])),
             "does not claim scripts/seed.sh"),
        Case("MA-110 claims the unchanged test again", "code_paths", "r1-b6",
             _trace(lambda r: r["MA-110"]["code"].append("backend/tests/unit/test_record_*.py")),
             "claims backend/tests/unit/test_record_services.py"),
    ]


COPIED = ("docs/trace.json", "ARCHITECTURE.md", "PLAN.md")


def bites() -> bool:
    want = {a.lower() for a in sys.argv[2:]}
    cases = [c for c in _cases() if not want or c.check in want or c.finding in want]
    if not cases:
        print("no case matches", sorted(want))
        return False
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp) / "clean"
        for rel in COPIED:
            (base / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / rel, base / rel)
        for test in (ROOT / "backend/tests").rglob("test_*.py"):
            dest = base / test.relative_to(ROOT)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(test, dest)

        def run(root: Path, check: str) -> tuple[int, str]:
            env = dict(os.environ, MA110_CHECKS_ROOT=str(root))
            done = subprocess.run([sys.executable, str(HERE), check], env=env, capture_output=True, text=True,
                                  check=False, timeout=120)
            return done.returncode, done.stdout + done.stderr

        checks = sorted({c.check for c in cases})
        bad = [ch for ch in checks if run(base, ch)[0] != 0]
        for ch in bad:
            print(f"FAIL clean copy: {ch} fails before any plant")
        failed = 0
        for i, case in enumerate(cases):
            d = Path(tmp) / f"case{i}"
            shutil.copytree(base, d)
            try:
                case.plant(d)
            except ValueError as e:
                print(f"FAIL {case.check}: {case.name}: the plant could not be made: {e}")
                failed += 1
                continue
            code, out = run(d, case.check)
            ok = code == 1 and re.search(case.expect, out) is not None
            failed += not ok
            why = "refused" if ok else f"exit {code}, expected exit 1 with /{case.expect}/: {out[-300:]}"
            print(f"{'ok  ' if ok else 'FAIL'} {case.check}: {case.name}: {why}")
            shutil.rmtree(d, ignore_errors=True)
    print(f"bites: {len(cases)} cases, {len(cases) - failed} held, {failed} failed; clean copy: "
          f"{len(checks) - len(bad)} of {len(checks)} checks pass")
    return not failed and not bad


if __name__ == "__main__":
    CHECKS = {"acceptance": acceptance, "left_issues": left_issues, "default_state": default_state,
              "xirr_decision": xirr_decision, "phase_tests": phase_tests, "code_paths": code_paths, "bites": bites}
    sys.exit(0 if CHECKS[sys.argv[1]]() else 1)

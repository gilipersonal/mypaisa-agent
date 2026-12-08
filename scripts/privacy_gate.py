#!/usr/bin/env python3
"""Keep the owner's real figures, and any stray long number, out of the public repo (MA-378).

    python3 -I scripts/privacy_gate.py ci [--root DIR] [--generator PATH] [--checker PATH]
    python3 -I scripts/privacy_gate.py selftest

The owner's real household lives only on his laptop, in the git-ignored `.local/`; the repo holds household-v5, the
same shape with made-up figures. `ci` (run by CI's Security job, `.github/workflows/ci.yml`) refuses:

  1. a tracked path under `.local/`, or one named `household-real*`, `household-local*` or `privacy-terms*`;
  2. a `docs/design/figures/household-v5.json` that is not byte for byte what
     `python3 -I docs/design/figures/make_household_v5.py` prints;
  3. a household-v5 that `python3 -I docs/design/figures/household_v5.py check <file>` refuses, an `account` field
     that does not match `^\\D*\\d{0,4}$`, or any string in it (a key or a value) with 5 or more digits in a row;
  4. any string with 9 or more digits in a row in `docs/design/figures/*.json` or `web/src/lib/stub/*.json`;
  5. a `scenes-v5.json` or `future-plans-v5.json` in `docs/design/figures/` that is not byte for byte what
     `make_scenes_v5.py` or `make_future_plans_v5.py` beside it prints, or that holds a string (a key or a value)
     with 5 or more digits in a row (MA-380);
  6. a web copy in `web/src/lib/stub/` (`household-v5.json`, `scenes-v5.json`, `future-plans-v5.json`) that is not
     byte for byte its file in `docs/design/figures/` (MA-380).

It fails closed (lesson 12 of .claude/rules/independent-review.md): a file it cannot read or parse, a generator or
checker that fails or runs over, a scan glob that matches nothing, or a root that is not a git checkout is a failure.
It never prints a flagged value: every run of 5 or more digits in its output is masked, because CI's logs are public.

`selftest` copies the made-up tree in scripts/privacy/fixtures/tree to a temp folder, makes it a git checkout, and
runs `ci` on it: the clean tree first, which must pass (lesson 16), then one planted fault per case, each naming the
exact failure codes it expects, so the harness makes no failure of its own and each refusal is shown to bite.
Exit 0 passes, 1 is a failure, 2 is a usage error.
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parent.parent
FIXTURE_TREE = REPO / "scripts" / "privacy" / "fixtures" / "tree"

V5 = Path("docs/design/figures/household-v5.json")
GENERATOR = Path("docs/design/figures/make_household_v5.py")
CHECKER = Path("docs/design/figures/household_v5.py")
# Check 5: each derived figure file, the generator that prints it, and the prefix of its failure codes (MA-380).
DERIVED = (
    (Path("docs/design/figures/scenes-v5.json"), Path("docs/design/figures/make_scenes_v5.py"), "scenes"),
    (Path("docs/design/figures/future-plans-v5.json"), Path("docs/design/figures/make_future_plans_v5.py"), "plans"),
)
# Check 6: each web copy and the docs file it must equal byte for byte (MA-380).
WEB_COPIES = tuple(
    (Path("web/src/lib/stub") / src.name, src) for src in (V5, *(json_rel for json_rel, _, _ in DERIVED))
)
SCAN_GLOBS = ("docs/design/figures/*.json", "web/src/lib/stub/*.json")
PRIVATE_NAMES = ("household-real*", "household-local*", "privacy-terms*")

ACCOUNT_SHAPE = re.compile(r"\D*\d{0,4}")  # used with fullmatch: `^\D*\d{0,4}$`, with no trailing newline let through
V5_DIGIT_RUN = re.compile(r"\d{5,}")
LONG_DIGIT_RUN = re.compile(r"\d{9,}")
RUN_TIMEOUT = 120  # seconds, for the generator and the checker each

Failure = tuple[str, str]  # (code, message)


def mask(text: str) -> str:
    """Mask every run of 5 or more digits, so a refusal never repeats what it refused into a public log."""
    return V5_DIGIT_RUN.sub(lambda m: f"<{len(m.group())} digits>", text)


def tail(text: str, lines: int = 5) -> str:
    return mask(" | ".join(text.strip().splitlines()[-lines:]))


def strings(node: Any, path: str = "$") -> Iterator[tuple[str, str]]:
    """Every string in a parsed JSON document, keys included, with its JSON path."""
    if isinstance(node, dict):
        for key, value in node.items():
            sub = f"{path}.{key}"
            yield sub + " (key)", key
            yield from strings(value, sub)
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from strings(value, f"{path}[{i}]")
    elif isinstance(node, str):
        yield path, node


def accounts(node: Any, path: str = "$") -> Iterator[tuple[str, Any]]:
    """Every value held under a key named `account`, anywhere in the document."""
    if isinstance(node, dict):
        for key, value in node.items():
            sub = f"{path}.{key}"
            if key == "account":
                yield sub, value
            yield from accounts(value, sub)
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from accounts(value, f"{path}[{i}]")


def read_json(path: Path, root: Path) -> tuple[Any, Failure | None]:
    rel = path.relative_to(root) if path.is_relative_to(root) else path
    try:
        return json.loads(path.read_text(encoding="utf-8")), None
    except (OSError, UnicodeDecodeError, ValueError) as err:
        return None, ("json-unreadable", f"{rel}: cannot read or parse it ({type(err).__name__})")


def tracked_paths(root: Path) -> tuple[list[str], Failure | None]:
    try:
        top = subprocess.run(
            ["git", "-C", str(root), "rev-parse", "--show-toplevel"],
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )
        if top.returncode != 0 or Path(top.stdout.strip()).resolve() != root.resolve():
            return [], ("git-unreadable", f"{root} is not the top of a git checkout")
        out = subprocess.run(
            ["git", "-C", str(root), "ls-files", "-z"],
            capture_output=True,
            timeout=60,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as err:
        return [], ("git-unreadable", f"git could not list the tracked files ({type(err).__name__})")
    if out.returncode != 0:
        return [], ("git-unreadable", f"git ls-files exited {out.returncode}")
    paths = [p for p in out.stdout.decode("utf-8", "surrogateescape").split("\0") if p]
    if not paths:
        return [], ("git-unreadable", "git lists no tracked files: a scan that reads nothing fails")
    return paths, None


def check_tracked(root: Path) -> list[Failure]:
    """Check 1: nothing tracked under .local/, and nothing named like the real file, the overlay or a term list."""
    paths, err = tracked_paths(root)
    if err:
        return [err]
    found: list[Failure] = []
    for p in paths:
        parts = p.split("/")
        if parts[0] == ".local":
            found.append(("tracked-private-path", f"{p}: tracked under .local/, which never enters git"))
            continue
        for part in parts:
            hit = next((pat for pat in PRIVATE_NAMES if fnmatch.fnmatchcase(part.lower(), pat)), None)
            if hit:
                found.append(("tracked-private-path", f"{p}: tracked, and named {hit}"))
                break
    return found


def run_py(script: Path, args: list[str], root: Path) -> tuple[subprocess.CompletedProcess[bytes] | None, str]:
    if not script.is_file():
        return None, f"{script} does not exist"
    try:
        proc = subprocess.run(
            [sys.executable, "-I", str(script), *args],
            cwd=root,
            capture_output=True,
            timeout=RUN_TIMEOUT,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return None, f"{script.name} ran over {RUN_TIMEOUT} s"
    except OSError as err:
        return None, f"{script.name} could not start ({type(err).__name__})"
    return proc, ""


def first_difference(a: bytes, b: bytes, other: str = "the generator printed") -> str:
    la, lb = a.splitlines(), b.splitlines()
    for i, (x, y) in enumerate(zip(la, lb), start=1):
        if x != y:
            return f"line {i} differs"
    if len(la) != len(lb):
        return f"the file has {len(la)} lines, {other} {len(lb)}"
    return "they differ in line endings or the final newline"


def check_generated(rel: Path, on_disk: bytes, generator: Path, root: Path, failed: str, differs: str) -> list[Failure]:
    """The file is byte for byte what its generator prints: a hand edit, or a real figure pasted in, differs."""
    proc, why = run_py(generator, [], root)
    if proc is None:
        return [(failed, why)]
    if proc.returncode != 0:
        return [(failed, f"{generator.name} exited {proc.returncode}: {tail(proc.stderr.decode('utf-8', 'replace'))}")]
    if proc.stdout != on_disk:
        return [(differs, f"{rel} is not what {generator.name} prints: {first_difference(on_disk, proc.stdout)}")]
    return []


def digit_runs(rel: Path, doc: Any, code: str) -> list[Failure]:
    """No string anywhere in the document, keys included, holds 5 or more digits in a row."""
    return [
        (code, f"{rel} {mask(path)}: a string with 5 or more digits in a row")
        for path, text in strings(doc)
        if V5_DIGIT_RUN.search(text)
    ]


def check_v5(root: Path, generator: Path, checker: Path) -> list[Failure]:
    """Checks 2 and 3: household-v5.json is its generator's output, passes its check, and holds no long number."""
    v5 = root / V5
    try:
        on_disk = v5.read_bytes()
    except OSError as err:
        return [("v5-unreadable", f"{V5}: cannot read it ({type(err).__name__})")]
    found: list[Failure] = []

    # 2. Byte for byte what the generator prints.
    found += check_generated(V5, on_disk, generator, root, "generator-failed", "v5-not-generated")

    # 3a. The figure set's own check.
    proc, why = run_py(checker, ["check", str(v5)], root)
    if proc is None:
        found.append(("v5-check-failed", why))
    elif proc.returncode != 0:
        out = proc.stderr.decode("utf-8", "replace") or proc.stdout.decode("utf-8", "replace")
        found.append(("v5-check-failed", f"{checker.name} check exited {proc.returncode}: {tail(out)}"))

    doc, err = read_json(v5, root)
    if err:
        return found + [err]
    # 3b. An account shows at most its last four digits, after any words.
    for path, value in accounts(doc):
        if value is None:
            continue
        if isinstance(value, bool) or not isinstance(value, (str, int, float)):
            found.append(("account-shape", f"{V5} {path}: an account is a string, not {type(value).__name__}"))
        elif not ACCOUNT_SHAPE.fullmatch(str(value)):
            found.append(("account-shape", f"{V5} {path}: not words then at most 4 digits ({mask(str(value))!r})"))
    # 3c. No string anywhere holds 5 or more digits in a row.
    return found + digit_runs(V5, doc, "v5-digit-run")


def check_derived(root: Path) -> list[Failure]:
    """Check 5: the scenes and future plans are their generators' output and hold no 5-digit run (MA-380)."""
    found: list[Failure] = []
    for rel, generator, prefix in DERIVED:
        try:
            on_disk = (root / rel).read_bytes()
        except OSError as err:
            found.append((f"{prefix}-unreadable", f"{rel}: cannot read it ({type(err).__name__})"))
            continue
        found += check_generated(
            rel, on_disk, root / generator, root, f"{prefix}-generator-failed", f"{prefix}-not-generated"
        )
        doc, err = read_json(root / rel, root)
        found += [err] if err else digit_runs(rel, doc, f"{prefix}-digit-run")
    return found


def check_web_copies(root: Path) -> list[Failure]:
    """Check 6: each web copy is byte for byte its docs file (MA-380)."""
    found: list[Failure] = []
    for copy, src in WEB_COPIES:
        try:
            copy_bytes, src_bytes = (root / copy).read_bytes(), (root / src).read_bytes()
        except OSError as err:
            found.append(("web-copy-unreadable", f"{copy} or {src}: cannot read it ({type(err).__name__})"))
            continue
        if copy_bytes != src_bytes:
            found.append(
                (
                    "web-copy-differs",
                    f"{copy} is not {src} byte for byte: {first_difference(copy_bytes, src_bytes, 'its docs file has')}",
                )
            )
    return found


def check_long_numbers(root: Path) -> list[Failure]:
    """Check 4: no string with 9 or more digits in a row in the figure files and the web stub's JSON."""
    found: list[Failure] = []
    for pattern in SCAN_GLOBS:
        files = sorted(root.glob(pattern))
        if not files:
            found.append(("scan-empty", f"{pattern} matches no file: a scan that reads nothing fails"))
            continue
        for f in files:
            doc, err = read_json(f, root)
            if err:
                found.append(err)
                continue
            rel = f.relative_to(root)
            for path, text in strings(doc):
                if LONG_DIGIT_RUN.search(text):
                    found.append(("long-digit-run", f"{rel} {mask(path)}: a string with 9 or more digits in a row"))
    return found


def run_ci(root: Path, generator: Path | None = None, checker: Path | None = None) -> list[Failure]:
    root = root.resolve()
    return (
        check_tracked(root)
        + check_v5(root, generator or root / GENERATOR, checker or root / CHECKER)
        + check_long_numbers(root)
        + check_derived(root)
        + check_web_copies(root)
    )


# ---------------------------------------------------------------------------------------------------------- selftest
# Every case starts from a fresh copy of the made-up fixture tree, plants one fault, and expects exactly the failure
# codes it names. A needle the harness cannot find is a harness error, never a pass.

GIT_ENV = {**os.environ, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"}
FIX_GEN = GENERATOR
FIX_V5 = V5


def git(root: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(root), *args], env=GIT_ENV, check=True, capture_output=True, timeout=60)


def replace(path: Path, old: str, new: str) -> None:
    text = path.read_text(encoding="utf-8")
    if text.count(old) != 1:
        raise RuntimeError(f"harness: {path.name} holds {old!r} {text.count(old)} times, not once")
    path.write_text(text.replace(old, new), encoding="utf-8")


def regenerate(root: Path) -> None:
    """Write each generator's output over its file, and each docs file over its web copy, so only the planted rule
    is broken."""
    for rel, gen in ((FIX_V5, FIX_GEN), *((rel, gen) for rel, gen, _ in DERIVED)):
        out = subprocess.run(
            [sys.executable, "-I", str(root / gen)], cwd=root, capture_output=True, timeout=60, check=True
        )
        (root / rel).write_bytes(out.stdout)
    sync_copies(root)


def sync_copies(root: Path) -> None:
    for copy, src in WEB_COPIES:
        shutil.copyfile(root / src, root / copy)


def gen_edit(old: str, new: str, gen: Path = FIX_GEN) -> Callable[[Path], None]:
    def plant(root: Path) -> None:
        replace(root / gen, old, new)
        regenerate(root)

    return plant


def hand_edit(rel: str, old: str, new: str) -> Callable[[Path], None]:
    """Edit a docs figure file by hand and carry the edit to its web copy, so only its generator check bites."""

    def plant(root: Path) -> None:
        replace(root / rel, old, new)
        sync_copies(root)

    return plant


def track(rel: str, body: str = "{}\n") -> Callable[[Path], None]:
    def plant(root: Path) -> None:
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_text(body, encoding="utf-8")
        git(root, "add", "-f", "--", rel)

    return plant


def write(rel: str, body: str) -> Callable[[Path], None]:
    def plant(root: Path) -> None:
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_text(body, encoding="utf-8")

    return plant


def remove(*rels: str) -> Callable[[Path], None]:
    def plant(root: Path) -> None:
        for rel in rels:
            (root / rel).unlink()

    return plant


def file_edit(rel: str, old: str, new: str) -> Callable[[Path], None]:
    return lambda root: replace(root / rel, old, new)


NINE = "1" + "2" * 8  # a made-up 9-digit run, built here so no 9-digit string sits in this file's text
STUB = "web/src/lib/stub/stub.json"
OTHER = "docs/design/figures/other-v4.json"
(SCENES, SCENES_GEN, _), (PLANS, PLANS_GEN, _) = DERIVED
WEB_V5, WEB_SCENES, WEB_PLANS = (str(copy) for copy, _ in WEB_COPIES)

CASES: list[tuple[str, Callable[[Path], None] | None, set[str]]] = [
    ("MA-378-AC5-1 a clean tree passes", None, set()),
    ("MA-378-AC5-2 a tracked .local/x is refused", track(".local/x", "made up\n"), {"tracked-private-path"}),
    (
        "MA-378-AC5-3 a tracked household-real*.json is refused",
        track("docs/household-real.json"),
        {"tracked-private-path"},
    ),
    (
        "MA-378-AC5-4 a tracked household-local*.json is refused",
        track("web/household-local.json"),
        {"tracked-private-path"},
    ),
    (
        "MA-378-AC5-5 a tracked privacy-terms* file is refused",
        track("scripts/privacy-terms.txt", "x\n"),
        {"tracked-private-path"},
    ),
    (
        "MA-378-AC5-6 an untracked file in .local/ is no fault: the check reads git's index",
        write(".local/household-local.json", "{}\n"),
        set(),
    ),
    (
        "MA-378-AC5-7 a 9-digit account is refused (and its run of digits)",
        gen_edit('"account": "Savings 0042"', f'"account": "Savings {NINE}"'),
        {"account-shape", "v5-digit-run", "long-digit-run"},
    ),
    (
        "MA-378-AC5-8 an account with two groups of digits is refused",
        gen_edit('"account": "Savings 0042"', '"account": "1234 5678"'),
        {"account-shape"},
    ),
    (
        "MA-378-AC5-9 an account written as a number is refused",
        gen_edit('"account": "Savings 0042"', f'"account": {NINE}'),
        {"account-shape"},
    ),
    (
        "MA-378-AC5-10 a hand-edited v5 that differs from its generator is refused",
        hand_edit(str(FIX_V5), '"amount": 250000', '"amount": 250001'),
        {"v5-not-generated"},
    ),
    (
        "MA-378-AC5-11 a v5 string with 5 digits in a row is refused",
        gen_edit('"note": "made up, ref 0042"', '"note": "made up, ref 12345"'),
        {"v5-digit-run"},
    ),
    (
        "MA-378-AC5-12 a v5 key with 5 digits in a row is refused",
        gen_edit('"by_year": {"2026": 1}', '"by_year": {"20261": 1}'),
        {"v5-digit-run"},
    ),
    (
        "MA-378-AC5-13 a v5 its own check refuses is refused",
        gen_edit('"schema": "household-v5"', '"schema": "household-v4"'),
        {"v5-check-failed"},
    ),
    (
        "MA-378-AC5-14 a generator that fails is refused",
        file_edit(str(FIX_GEN), "raise SystemExit(0)", "raise SystemExit(3)"),
        {"generator-failed"},
    ),
    (
        "MA-378-AC5-15 a missing v5 is refused (and its web copy has nothing to equal)",
        remove(str(FIX_V5)),
        {"v5-unreadable", "web-copy-unreadable"},
    ),
    ("MA-378-AC5-16 a missing generator is refused", remove(str(FIX_GEN)), {"generator-failed"}),
    ("MA-378-AC5-17 a missing checker is refused", remove("docs/design/figures/household_v5.py"), {"v5-check-failed"}),
    (
        "MA-378-AC5-18 a 9-digit string in another figure file is refused",
        file_edit(OTHER, '"label": "made up"', f'"label": "ref {NINE}"'),
        {"long-digit-run"},
    ),
    (
        "MA-378-AC5-19 a 9-digit string in the web stub's JSON is refused",
        file_edit(STUB, '"label": "made up"', f'"label": "ref {NINE}"'),
        {"long-digit-run"},
    ),
    (
        "MA-378-AC5-20 a 9-digit string hidden in JSON escapes is refused",
        file_edit(STUB, '"label": "made up"', '"label": "' + "".join(f"\\u003{c}" for c in NINE) + '"'),
        {"long-digit-run"},
    ),
    (
        "MA-378-AC5-21 a stub JSON it cannot parse is refused",
        file_edit(STUB, '"label": "made up"', '"label": '),
        {"json-unreadable"},
    ),
    (
        "MA-378-AC5-22 an empty scan glob is refused (the web copies go with it)",
        remove(STUB, WEB_V5, WEB_SCENES, WEB_PLANS),
        {"scan-empty", "web-copy-unreadable"},
    ),
    (
        "MA-380-AC6-1 a scenes-v5 that differs from its generator is refused",
        hand_edit(str(SCENES), '"payment": 1200', '"payment": 1201'),
        {"scenes-not-generated"},
    ),
    (
        "MA-380-AC6-2 a future-plans-v5 that differs from its generator is refused",
        hand_edit(str(PLANS), '"start": 90000', '"start": 90001'),
        {"plans-not-generated"},
    ),
    (
        "MA-380-AC6-3 a web household-v5 that differs from its docs file is refused",
        file_edit(WEB_V5, '"amount": 250000', '"amount": 250001'),
        {"web-copy-differs"},
    ),
    (
        "MA-380-AC6-4 a web scenes-v5 that differs from its docs file is refused",
        file_edit(WEB_SCENES, '"payment": 1200', '"payment": 1201'),
        {"web-copy-differs"},
    ),
    (
        "MA-380-AC6-5 a web future-plans-v5 that differs from its docs file is refused",
        file_edit(WEB_PLANS, '"start": 90000', '"start": 90001'),
        {"web-copy-differs"},
    ),
    ("MA-380-AC6-6 a missing scenes generator is refused", remove(str(SCENES_GEN)), {"scenes-generator-failed"}),
    ("MA-380-AC6-7 a missing future-plans generator is refused", remove(str(PLANS_GEN)), {"plans-generator-failed"}),
    (
        "MA-380-AC6-8 a scenes generator that fails is refused",
        file_edit(str(SCENES_GEN), "raise SystemExit(0)", "raise SystemExit(3)"),
        {"scenes-generator-failed"},
    ),
    (
        "MA-380-AC6-9 a future-plans generator that fails is refused",
        file_edit(str(PLANS_GEN), "raise SystemExit(0)", "raise SystemExit(3)"),
        {"plans-generator-failed"},
    ),
    (
        "MA-380-AC6-10 a scenes-v5 string with 5 digits in a row is refused",
        gen_edit('"note": "made up, ref 0042"', '"note": "made up, ref 12345"', SCENES_GEN),
        {"scenes-digit-run"},
    ),
    (
        "MA-380-AC6-11 a future-plans-v5 string with 5 digits in a row is refused",
        gen_edit('"name": "made up, ref 0042"', '"name": "made up, ref 12345"', PLANS_GEN),
        {"plans-digit-run"},
    ),
    (
        "MA-380-AC6-12 a future-plans-v5 key with 5 digits in a row is refused",
        gen_edit('"year": 2027', '"20271": 2027', PLANS_GEN),
        {"plans-digit-run"},
    ),
    (
        "MA-380-AC6-13 a 9-digit string in scenes-v5 is refused",
        gen_edit('"note": "made up, ref 0042"', f'"note": "ref {NINE}"', SCENES_GEN),
        {"scenes-digit-run", "long-digit-run"},
    ),
    (
        "MA-380-AC6-14 a missing scenes-v5 is refused",
        remove(str(SCENES), WEB_SCENES),
        {"scenes-unreadable", "web-copy-unreadable"},
    ),
    ("MA-380-AC6-15 a missing web copy is refused", remove(WEB_PLANS), {"web-copy-unreadable"}),
]


def fresh_copy(work: Path, name: str) -> Path:
    root = work / name
    shutil.copytree(FIXTURE_TREE, root, ignore=shutil.ignore_patterns("__pycache__"))
    git(root, "init", "-q", "-b", "main")
    git(root, "add", "-A")
    return root


def selftest() -> int:
    if not FIXTURE_TREE.is_dir():
        print(f"privacy gate selftest: FAIL: no fixture tree at {FIXTURE_TREE}")
        return 1
    bad = 0
    with tempfile.TemporaryDirectory(prefix="privacy-gate-") as tmp:
        work = Path(tmp)
        for i, (name, plant, expect) in enumerate(CASES):
            root = fresh_copy(work, f"case{i}")
            try:
                if plant:
                    plant(root)
            except (RuntimeError, OSError, subprocess.SubprocessError) as err:
                print(f"  FAIL {name}: the harness could not plant the fault: {err}")
                bad += 1
                continue
            got = {code for code, _ in run_ci(root)}
            if got == expect:
                print(f"  ok   {name}" + (f": refused as {', '.join(sorted(expect))}" if expect else ""))
            else:
                print(f"  FAIL {name}: expected {sorted(expect) or 'a pass'}, got {sorted(got) or 'a pass'}")
                bad += 1

        # The command line's exit codes, on a clean copy and a faulty one.
        clean = fresh_copy(work, "cli-clean")
        faulty = fresh_copy(work, "cli-faulty")
        track(".local/x", "made up\n")(faulty)
        for name, root, want in (("clean", clean, 0), ("faulty", faulty, 1)):
            proc = subprocess.run(
                [sys.executable, "-I", str(Path(__file__).resolve()), "ci", "--root", str(root)],
                capture_output=True,
                text=True,
                timeout=600,
                check=False,
            )
            label = f"MA-378-AC5-{23 + (name == 'faulty')} `ci` on a {name} tree exits {want}"
            if proc.returncode == want:
                print(f"  ok   {label}")
            else:
                print(f"  FAIL {label}: it exited {proc.returncode}: {tail(proc.stdout + proc.stderr)}")
                bad += 1

    total = len(CASES) + 2
    if bad:
        print(f"privacy gate selftest: FAIL: {bad} of {total} cases")
        return 1
    print(f"privacy gate selftest: ok: {total} cases")
    return 0


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="privacy_gate.py", description=(__doc__ or "").split("\n\n")[0])
    sub = parser.add_subparsers(dest="mode", required=True)
    ci = sub.add_parser("ci", help="check the repo (or --root) for real figures and long numbers")
    ci.add_argument("--root", type=Path, default=REPO, help="the checkout to check (default: this repo)")
    ci.add_argument("--generator", type=Path, help=f"default: <root>/{GENERATOR}")
    ci.add_argument("--checker", type=Path, help=f"default: <root>/{CHECKER}")
    sub.add_parser("selftest", help="prove each refusal on planted faults in a temp copy of the fixtures")
    args = parser.parse_args(argv)

    if args.mode == "selftest":
        return selftest()
    failures = run_ci(args.root, args.generator, args.checker)
    for code, message in failures:
        print(f"privacy gate: FAIL {code}: {mask(message)}")
    if failures:
        print(f"privacy gate: {len(failures)} failure(s)")
        return 1
    print(
        "privacy gate: ok: nothing private tracked; household-v5, scenes-v5 and future-plans-v5 are generated and hold"
        " no long number; the web copies equal them"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

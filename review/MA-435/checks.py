#!/usr/bin/env python3
"""MA-435's ledger checks that read records (review/MA-435/fixed.json). Each prints PASS or FAIL and exits 1 on FAIL.

    python3 review/MA-435/checks.py supersession   # r1-b3: MA-390's and MA-432's rows and decisions name what MA-435 supersedes
    python3 review/MA-435/checks.py fragment       # r1-c2: no record still says the Google return page clears the fragment first
    python3 review/MA-435/checks.py settled        # o1: Arun's settling of R1-b1 and R1-b2 is in every record
    python3 review/MA-435/checks.py ci             # r2-a1: CI's Review tooling installs Chromium before the ledger
    python3 review/MA-435/checks.py threat         # r2-c1: the hand-off row says 15 s and the Stop wait
    python3 review/MA-435/checks.py round2         # o2: MA-437 retired, the slow press settled
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


SUPERSEDED_390 = [
    "Browser \u00b7 Hard refresh on Home, the whole launch, live \u00b7 Light",
    "Browser \u00b7 Hard refresh on Home, phone, live \u00b7 Dark",
    "Browser \u00b7 Hard refresh, 0.3 s, the shell is in \u00b7 Light",
    "Browser \u00b7 Hard refresh, 1.3 s, reading Home \u00b7 Light",
    "Browser \u00b7 Hard refresh, 1.3 s, at 320 \u00b7 Light",
    "Browser \u00b7 Hard refresh, 2.3 s, the curtain lifting \u00b7 Light",
    "Browser \u00b7 Hard refresh, 2.8 s, one reveal \u00b7 Light",
    "Browser \u00b7 Hard refresh, 4 s and What we owe still reading \u00b7 Light",
    "Browser \u00b7 Hard refresh, phone, 0.3 s \u00b7 Dark",
    "Browser \u00b7 Hard refresh, phone, 1.3 s \u00b7 Dark",
    "Browser \u00b7 Hard refresh, phone, 2.3 s \u00b7 Dark",
    "Browser \u00b7 Hard refresh, phone, 2.8 s \u00b7 Dark",
    "Browser \u00b7 Hard refresh under Reduce Motion, live \u00b7 Light",
]
STAYS_390 = "Browser \u00b7 Hard refresh, offline, phone \u00b7 Dark"
SUPERSEDED_432 = [
    "Browser \u00b7 Signing in, the curtain lifts, A, live \u00b7 Dark",
    "Browser \u00b7 Signing in, the curtain lifts, A, phone, live \u00b7 Light",
]


def supersession() -> list[str]:
    """r1-b3, tightened in round 2 (R2-a4): every superseded frame is named by its title in both records, and what stays."""
    bad = []
    rows = {r["key"]: r for r in json.loads((ROOT / "docs/trace.json").read_text())["items"]}
    for key, frames in (("MA-390", SUPERSEDED_390), ("MA-432", SUPERSEDED_432)):
        records = {f"{key}'s trace notes": rows[key].get("notes", ""),
                   f"{key}'s decision.md": (ROOT / f"docs/design/reviews/{key}/decision.md").read_text()}
        for where, text in records.items():
            flat = " ".join(text.split())
            if "MA-435" not in flat:
                bad.append(f"{where} does not name MA-435")
            bad += [f"{where} does not name the superseded frame {f!r}" for f in frames if f not in flat]
            if key == "MA-390" and not re.search(re.escape(STAYS_390) + r"[^.]{0,30}stays", flat):
                bad.append(f"{where} does not say {STAYS_390!r} stays")
            if key == "MA-432" and not re.search(r"a3's opening stays for a passkey", flat):
                bad.append(f"{where} does not say a3's opening stays for a passkey")
    return bad


OLD = (r"first act,? before anything", r"before anything else (renders|loads|runs)", r"clears? (it|the fragment) first",
       r"nothing[^.]{0,40}runs before", r"before it renders or loads")
NEW = "runs before the route's first act"
FILES = ("docs/backend/auth-design.md", "web/CLAUDE.md", "ARCHITECTURE.md", "docs/security/threat-model.md",
         "web/src/routes/auth/google/+page.svelte")


def fragment() -> list[str]:
    """r1-c2, widened in round 2 (R2-a5): every phrasing of the old order is refused, and every record carries the new one."""
    bad = []
    for f in FILES:
        text = " ".join((ROOT / f).read_text().split()).lower()  # across line breaks (lesson 2), in any case
        bad += [f"{f} still says the old order ({o!r})" for o in OLD if re.search(o, text)]
        if NEW.lower() not in text:
            bad.append(f"{f} does not carry the shared sentence ({NEW!r})")
    return bad


def settled() -> list[str]:
    """o1, tightened in round 2 (R2-a5): Arun's answer is quoted in decision.md, and each record says settled."""
    bad = []
    rows = {r["key"]: r for r in json.loads((ROOT / "docs/trace.json").read_text())["items"]}
    if "Settled: Calls made after the pick" not in rows["MA-435"]["notes"]:
        bad.append("MA-435's notes carry no Settled: line for the calls made after the pick")
    n416 = rows["MA-416"]["notes"]
    if not re.search(r"MA-435 \(Arun settled it as built, 18 Dec 2026\)[^.]*claim page", n416):
        bad.append("MA-416's notes do not say Arun settled the claim page's hand-off as built")
    text = " ".join((ROOT / "docs/design/reviews/MA-435/decision.md").read_text().split())
    if 'he settled every one as built ("Yes"' not in text or "none is settled here" in text or "not settled" in text:
        bad.append("decision.md does not quote Arun's answer settling the calls")
    return bad


def ci() -> list[str]:
    """R2-a1: CI's Review tooling job installs the web app's Playwright Chromium before the ledger runs (lesson 69)."""
    lines = (ROOT / ".github/workflows/ci.yml").read_text().splitlines()
    start = next((i for i, l in enumerate(lines) if l.strip() == "name: Review tooling"), None)
    if start is None:
        return ["ci.yml has no Review tooling job"]
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("  ") and not lines[i].startswith("   ")
                and lines[i].rstrip().endswith(":")), len(lines))
    job = lines[start:end]
    commands = [(i, l.strip()) for i, l in enumerate(job) if not l.strip().startswith("#")]
    install = next((i for i, l in commands if "playwright install" in l and "chromium" in l and "--dir web" in l), None)
    ledger = next((i for i, l in commands if l.startswith("python3 scripts/review_regress.py --every")), None)
    if install is None:
        return ["the Review tooling job installs no web Playwright Chromium"]
    if ledger is None or install > ledger:
        return ["the Review tooling job installs Chromium after the ledger runs, or runs no ledger"]
    return []


def threat() -> list[str]:
    """R2-c1: the threat model's hand-off row says what the code does: 15 s, the Stop wait, and no stale curtain.ts line."""
    text = " ".join((ROOT / "docs/security/threat-model.md").read_text().split())
    row = next((r for r in text.split(" | D | ") if r.startswith("The hand-off cover left over a door page")), "")
    bad = [] if row else ["the threat model has no 'hand-off cover' row"]
    if row:
        if "15 s after it was sent" not in row or "slower than 15 s" not in row:
            bad.append("the hand-off row does not say 15 s")
        if re.search(r"\b5 s after it was sent|slower than 5 s", row):
            bad.append("the hand-off row still says 5 s")
        if "Stop or Esc" not in row:
            bad.append("the hand-off row does not name the wait after Stop or Esc")
        if re.search(r"curtain\.ts:\d", row):
            bad.append("the hand-off row cites curtain.ts by a line number")
    return bad


def round2() -> list[str]:
    """o2: Arun's round-2 answers are in the records: MA-437 retired (out of the phases, PLAN and the roadmap, kept in
    others with the retired label), and the slow press settled as built."""
    bad = []
    t = json.loads((ROOT / "docs/trace.json").read_text())
    if any(r["key"] == "MA-437" for r in t["items"]):
        bad.append("MA-437 is still a row in the phases")
    other = next((r for r in t["others"] if r["key"] == "MA-437"), None)
    if not other or "retired" not in other.get("labels", []) or other.get("status") != "Done":
        bad.append("MA-437 is not in others, Done, with the retired label")
    if "MA-437" in (ROOT / "PLAN.md").read_text() or "MA-437" in (ROOT / "docs/roadmap.json").read_text():
        bad.append("MA-437 is still in PLAN.md or the roadmap")
    notes = next(r for r in t["items"] if r["key"] == "MA-435")["notes"]
    if "Settled: A design call for Arun (R2-f4), as built" not in notes:
        bad.append("MA-435's notes carry no Settled: line for the slow press")
    return bad


def main(argv: list[str]) -> int:
    checks = {"supersession": supersession, "fragment": fragment, "settled": settled, "ci": ci, "threat": threat, "round2": round2}
    if len(argv) != 2 or argv[1] not in checks:
        print(__doc__)
        return 2
    bad = checks[argv[1]]()
    for b in bad:
        print("FAIL", b)
    print("PASS" if not bad else "FAIL")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))

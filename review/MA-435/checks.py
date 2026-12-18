#!/usr/bin/env python3
"""MA-435's ledger checks that read records (review/MA-435/fixed.json). Each prints PASS or FAIL and exits 1 on FAIL.

    python3 review/MA-435/checks.py supersession   # r1-b3: MA-390's and MA-432's rows and decisions name what MA-435 supersedes
    python3 review/MA-435/checks.py fragment       # r1-c2: no record still says the Google return page clears the fragment first
    python3 review/MA-435/checks.py settled        # o1: Arun's settling of R1-b1 and R1-b2 is in every record
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def supersession() -> list[str]:
    bad = []
    rows = {r["key"]: r for r in json.loads((ROOT / "docs/trace.json").read_text())["items"]}
    for key in ("MA-390", "MA-432"):
        notes = rows[key].get("notes", "")
        if "MA-435" not in notes or "supersede" not in notes.lower():
            bad.append(f"{key}'s trace notes do not name what MA-435 supersedes")
        text = (ROOT / f"docs/design/reviews/{key}/decision.md").read_text()
        if "MA-435" not in text or "Superseded" not in text:
            bad.append(f"{key}'s decision.md has no superseded section naming MA-435")
    if "a3" not in rows["MA-432"]["notes"]:
        bad.append("MA-432's notes do not say which of a3 MA-435 supersedes and which stays")
    return bad


OLD = ("before anything else renders or loads", "clears the fragment first", "the page clears it first",
       "before it renders or loads anything")
NEW = "runs before the route's first act"
FILES = ("docs/backend/auth-design.md", "web/CLAUDE.md", "ARCHITECTURE.md", "docs/security/threat-model.md")


def fragment() -> list[str]:
    bad = []
    for f in FILES:
        text = " ".join((ROOT / f).read_text().split()).lower()  # across line breaks (lesson 2), in any case
        bad += [f"{f} still says {o!r}" for o in OLD if o in text]
        if f != "docs/security/threat-model.md" and NEW.lower() not in text:
            bad.append(f"{f} does not carry the shared sentence ({NEW!r})")
    return bad


def settled() -> list[str]:
    bad = []
    rows = {r["key"]: r for r in json.loads((ROOT / "docs/trace.json").read_text())["items"]}
    if "Settled: Calls made after the pick" not in rows["MA-435"]["notes"]:
        bad.append("MA-435's notes carry no Settled: line for the calls made after the pick")
    if "claim page" not in rows["MA-416"]["notes"] or "MA-435" not in rows["MA-416"]["notes"]:
        bad.append("MA-416's notes do not name the claim page's hand-off")
    text = (ROOT / "docs/design/reviews/MA-435/decision.md").read_text()
    if "settled as built (18 Dec 2026)" not in text or "none is settled here" in text:
        bad.append("decision.md does not record the calls as settled")
    return bad


def main(argv: list[str]) -> int:
    checks = {"supersession": supersession, "fragment": fragment, "settled": settled}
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

"""The fixed-stays-fixed checks for MA-501's review (review/MA-501/fixed.json). Each tests what the fix does: a named
web test run and counted, so a renamed or skipped one fails, or a record read for what it must say.
Run one: python3 review/MA-501/checks.py r1-f201."""

import json
import subprocess  # nosec B404 - runs this repo's own tests
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIB = "src/lib/"
PARTS = f"{LIB}components/"
THROUGH = f"{PARTS}records/through/"
HOUSE = f"{PARTS}home/house/house.test.ts"
KNOWN = f"{PARTS}debts/known.test.ts"
FLAT = f"{LIB}world/flat/layout.test.ts"
MATCH = f"{PARTS}search/match.test.ts"

# a finding: each test that holds it, as the test file under web/, words of the test's title, and how many they find.
# Round 2 undid each fix by hand: where a finding has two, the first holds the rule and the second the page that uses it
# (R2-a1: six checks still passed with the page's half undone).
WEB: dict[str, list[tuple[str, str, int]]] = {
    "r1-b1": [
        (f"{PARTS}records/pension-golden.test.ts", "page has its graph, each range with what it came to", 8),
        (f"{PARTS}records/investments-golden.test.ts", "MA-501 R1-b1, MA-459 AC4", 6),
    ],
    "r1-f201": [
        (f"{THROUGH}room.test.ts", "with amounts hidden every record has one size, whatever its figures", 1),
        (f"{THROUGH}asset-page.svelte.effect.test.ts", "R2-a1 r1-f201", 1),
    ],
    "r1-f202": [
        (f"{PARTS}through/again.test.ts", "when an earlier date has come before it", 1),
        (f"{PARTS}through/scene.svelte.effect.test.ts", "MA-501 R1-f202 R2-a1", 1),
    ],
    "r1-f203": [
        (
            f"{THROUGH}standing.svelte.effect.test.ts",
            "what the scene lets go of at Escape leaves the way back to its label",
            1,
        ),
        (f"{THROUGH}asset-page.svelte.effect.test.ts", "R2-a1 r1-f203", 3),
    ],
    "r1-f204": [
        (f"{PARTS}through/again.test.ts", "the first subject arrives unless the page says not to", 1),
        (f"{PARTS}through/scene.svelte.effect.test.ts", "MA-501 R1-f204 R2-a1", 1),
    ],
    "r1-f302": [
        (
            f"{THROUGH}standing.svelte.effect.test.ts",
            "a correction that adds an earlier date leaves the page on today",
            1,
        )
    ],
    "r1-f303": [
        (f"{THROUGH}press.test.ts", "what is still to come is said, though a later payout comes to as much", 1)
    ],
    "r1-f304": [(f"{PARTS}records/island/plan.test.ts", "each payout of a monthly deposit is a coin", 1)],
    "r1-f305": [(f"{THROUGH}press.test.ts", "at another date a part has that day", 1)],
    "r1-f401": [(FLAT, "one that fell covers as much", 1)],
    "r1-f402": [(FLAT, "one that pays within the month covers as much", 1)],
    "r1-f501": [(KNOWN, "never as paid off", 1)],
    "r1-f502": [(KNOWN, "the rate is asked for only where it is not on record", 1)],
    "r1-f503": [(KNOWN, "MA-505 R1-f503", 3)],
    "r1-f504": [(KNOWN, "each day it was read is a place that is told", 1)],
    "r1-f601": [(HOUSE, "MA-504 R1-f601", 1)],
    "r1-f602": [(HOUSE, "MA-504 R1-f602", 1)],
    "r1-f603": [(HOUSE, "MA-504 R1-f603", 2)],
    "r1-f701": [(f"{PARTS}search/sources.test.ts", "MA-502 R1-f701", 2)],
    "r1-f702": [(MATCH, "MA-502 R1-f702", 3)],
    "r1-f704": [(MATCH, "MA-502 R1-f704", 2)],
    "r2-f201": [
        (f"{PARTS}through/again.test.ts", "MA-505 R2-f201", 1),
        (f"{PARTS}through/scene.svelte.effect.test.ts", "MA-505 R2-f201", 1),
        (f"{PARTS}debts/hold/places.test.ts", "MA-505 R2-f201", 1),
    ],
    "r2-f601": [(HOUSE, "MA-504 R2-f601", 1)],
    "r2-f701": [(f"{PARTS}search/sources.test.ts", "MA-502 R2-f701", 3)],
    "r2-f801": [
        (f"{LIB}api/queries.test.ts", "MA-501 QA2-a1", 4),
        (f"{PARTS}records/record-stays.svelte.effect.test.ts", "MA-501 QA2-a1", 4),
    ],
    "r2-f802": [
        (f"{PARTS}records/island/isle.test.ts", "MA-501 QA2-a2", 48),
        (f"{THROUGH}standing.svelte.effect.test.ts", "MA-501 QA2-a2", 1),
    ],
    "r2-f803": [(f"{PARTS}debts/loan/room.test.ts", "MA-505 QA2-d1", 1)],
}
NO_BOARD = (
    "a flat being built, a plot, a monthly income deposit (MIS), another deposit, a policy, a PPF, a matured "
    "certificate, shares, a monthly fund, a pension, and a record with one figure only"
)


def r1_b2() -> None:
    """The row and the decision name the kinds of record that were built with no board of their own."""
    rows = {row["key"]: row for row in json.loads((ROOT / "docs/trace.json").read_text(encoding="utf-8"))["items"]}
    decision = (ROOT / "docs/design/reviews/MA-501/decision.md").read_text(encoding="utf-8")
    for where, said in {"docs/trace.json": rows["MA-501"]["notes"], "MA-501's decision.md": decision}.items():
        if NO_BOARD not in " ".join(said.split()):
            sys.exit(f"{where} does not name the kinds that have no board of their own")


# what round 1's own fixes changed and the row did not yet claim (R2-b1)
CLAIMED = (
    "backend/src/mypaisa_agent/services/assets.py",
    "backend/src/mypaisa_agent/wealth/asset_sheet.py",
    "backend/src/mypaisa_agent/wealth/trail_sheet.py",
    "backend/tests/golden/debts/**",
    "backend/tests/unit/test_wealth_asset_sheet.py",
    "web/src/lib/components/lists/paging.ts",
    "web/src/lib/styles/tokens.css",
)


def r2_b1() -> None:
    """The row claims what the branch's fixes changed, so the branch's own check can pass."""
    rows = {row["key"]: row for row in json.loads((ROOT / "docs/trace.json").read_text(encoding="utf-8"))["items"]}
    missing = [path for path in CLAIMED if path not in rows["MA-501"]["code"]]
    if missing:
        sys.exit(f"MA-501's row does not claim {', '.join(missing)}")


RECORDS = {"r1-b2": r1_b2, "r2-b1": r2_b1}


def main(name: str) -> None:
    if name in RECORDS:
        RECORDS[name]()
        return
    for file, words, want in WEB[name]:
        subprocess.run(["bash", "review/MA-37/check.sh", file, words, str(want)], cwd=ROOT, check=True)  # noqa: S603, S607


if __name__ == "__main__":
    main(sys.argv[1])

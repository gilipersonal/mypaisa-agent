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

# a finding: the test file under web/, words of the test's title, and how many tests they find
WEB: dict[str, tuple[str, str, int]] = {
    "r1-b1": (f"{PARTS}records/pension-golden.test.ts", "page has its graph, each range with what it came to", 8),
    "r1-f201": (f"{THROUGH}room.test.ts", "with amounts hidden every record has one size, whatever its figures", 1),
    "r1-f202": (f"{PARTS}through/again.test.ts", "when an earlier date has come before it", 1),
    "r1-f203": (
        f"{THROUGH}standing.svelte.effect.test.ts",
        "what the scene lets go of at Escape leaves the way back to its label",
        1,
    ),
    "r1-f204": (f"{PARTS}through/again.test.ts", "the first subject arrives unless the page says not to", 1),
    "r1-f302": (
        f"{THROUGH}standing.svelte.effect.test.ts",
        "a correction that adds an earlier date leaves the page on today",
        1,
    ),
    "r1-f303": (f"{THROUGH}press.test.ts", "what is still to come is said, though a later payout comes to as much", 1),
    "r1-f304": (f"{PARTS}records/island/plan.test.ts", "each payout of a monthly deposit is a coin", 1),
    "r1-f305": (f"{THROUGH}press.test.ts", "at another date a part has that day", 1),
    "r1-f401": (FLAT, "one that fell covers as much", 1),
    "r1-f402": (FLAT, "one that pays within the month covers as much", 1),
    "r1-f501": (KNOWN, "never as paid off", 1),
    "r1-f502": (KNOWN, "the rate is asked for only where it is not on record", 1),
    "r1-f503": (KNOWN, "it is paid in full only where its statement asked for something", 1),
    "r1-f504": (KNOWN, "each day it was read is a place that is told", 1),
    "r1-f601": (HOUSE, "MA-504 R1-f601", 1),
    "r1-f602": (HOUSE, "MA-504 R1-f602", 1),
    "r1-f603": (HOUSE, "MA-504 R1-f603", 2),
    "r1-f701": (f"{PARTS}search/sources.test.ts", "MA-502 R1-f701", 2),
    "r1-f702": (MATCH, "MA-502 R1-f702", 3),
    "r1-f704": (MATCH, "MA-502 R1-f704", 2),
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


def main(name: str) -> None:
    if name == "r1-b2":
        r1_b2()
        return
    file, words, want = WEB[name]
    subprocess.run(["bash", "review/MA-37/check.sh", file, words, str(want)], cwd=ROOT, check=True)  # noqa: S603, S607


if __name__ == "__main__":
    main(sys.argv[1])

"""The fixed-stays-fixed checks for MA-489's review (review/MA-489/fixed.json). Each tests what the fix does: a named
test run and counted, so a renamed or skipped one fails, or a record read for what it must say.
Run one: python3 review/MA-489/checks.py r1-f101."""

import re
import subprocess  # nosec B404 - runs this repo's own tests
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RECORDS = "src/lib/components/records"
RULE = (
    "The arrow is which way a figure went and the colour what that means for the household, so an asset up is green ▲, "
    "an asset down red ▼, and a debt coming down green ▼"
)
OLD_RULE = ("a fall or a loss is red", "mean only rise and fall", "Falls are quiet ink", "falls quiet with ▼")


def pytest(files: str, name: str, want: int) -> None:
    """Exactly `want` tests called `name` pass, and none fails."""
    run = subprocess.run(  # noqa: S603
        ["uv", "run", "--directory", "backend", "pytest", "-q", "-p", "no:cacheprovider", *files.split(), "-k", name],  # noqa: S607
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    found = re.search(r"(\d+) passed", run.stdout)
    if run.returncode or not found or int(found[1]) != want:
        sys.exit(f"{name}: expected {want} to pass\n{run.stdout[-1500:]}{run.stderr[-500:]}")


def vitest(file: str, name: str, want: int) -> None:
    subprocess.run(["bash", "review/MA-37/check.sh", file, name, str(want)], cwd=ROOT, check=True)  # noqa: S603, S607


def r1_b1() -> None:
    """One rule for the two colours, word for word in every record that states it, and the older one in none."""
    ds = "docs/design/ds-v1"
    copies = [f"{at}/tokens.css" for at in (ds, "docs/design/app-v1", "docs/design/ios-v1", "web/src/lib/styles")]
    stated = ["DESIGN.md", ".impeccable/design.json", f"{ds}/README.md", f"{ds}/MyPaisa DS v1.dc.html", *copies]
    for path in [*stated, "PLAN.md", "ARCHITECTURE.md", f"{ds}/Foundations.dc.html", f"{ds}/Components.dc.html"]:
        said = " ".join((ROOT / path).read_text(encoding="utf-8").split())
        if path not in {f"{ds}/Foundations.dc.html", f"{ds}/Components.dc.html"} and RULE not in said:
            sys.exit(f"{path} does not state the rule for green and red")
        for old in OLD_RULE:
            if old in said:
                sys.exit(f"{path} still says: {old}")


def r1_f101() -> None:
    pytest("tests/unit/test_wealth_tags.py", "a_day_gone_by_was_due_and_the_record_stays_in_its_card", 7)
    pytest("tests/unit/test_wealth_tags.py", "nothing_on_assets_says_a_day_gone_by_is_to_come", 1)


def r1_f301() -> None:
    vitest(f"{RECORDS}/picture/home-pictures.test.ts", "R1-f301", 1)


def r1_f401() -> None:
    vitest(f"{RECORDS}/tags/tags.test.ts", "the smallest household.s list kept to a word", 4)


def r1_f402() -> None:
    vitest(f"{RECORDS}/change/lit.test.ts", "it is as large as its column holds", 1)
    vitest("src/lib/components/home/month/home-lit.test.ts", "seven digits take two storeys on a laptop", 1)


def r1_f501() -> None:
    """Also R1-f103, the same fault."""
    file = "tests/unit/test_wealth_pictures_deposits.py"
    pytest(file, "compounds_in_another_way_is_never_drawn_in_quarters", 3)
    pytest(file, "whose_record_holds_another_amount_keeps_that_amount", 1)
    pytest(file, "that_is_not_quarterly_adds_up_no_quarters", 1)


def r1_f502() -> None:
    vitest(f"{RECORDS}/picture/asset-page.test.ts", "what is inside an account, beside its graph", 3)


def o1() -> None:
    """What the story left out is said where its pick is recorded."""
    for path in ("docs/trace.json", "docs/design/reviews/MA-489/decision.md"):
        said = " ".join((ROOT / path).read_text(encoding="utf-8").split())
        if "Left: a loan's page keeps MA-473's two sides (Arun, 28 Dec 2026)" not in said:
            sys.exit(f"{path} does not say that a loan keeps its page")


CHECKS = {f.__name__.replace("_", "-"): f for f in (r1_b1, r1_f101, r1_f301, r1_f401, r1_f402, r1_f501, r1_f502, o1)}

if __name__ == "__main__":
    for name in sys.argv[1:] or CHECKS:
        CHECKS[name]()
        print(f"{name} holds")

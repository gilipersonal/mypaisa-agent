"""The fixed-stays-fixed checks for MA-477's review (review/MA-477/fixed.json). Each tests what the fix does: a named
test run and counted, so a renamed or skipped one fails, or a record read for what it must say.
Run one: python3 review/MA-477/checks.py r1-f51."""

import json
import re
import subprocess  # nosec B404 - runs this repo's own tests
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MONTH = "web/src/lib/components/home/month"
DESIGN = "docs/backend/home-month-design.md"


def text(path: str) -> str:
    return " ".join((ROOT / path).read_text(encoding="utf-8").split())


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


def must(true: bool, why: str) -> None:
    if not true:
        sys.exit(why)


def says(path: str, *phrases: str) -> None:
    said = text(path)
    for phrase in phrases:
        must(phrase in said, f"{path} no longer says: {phrase}")


def r1_a1() -> None:
    """One list of twelve acceptance lines, and no test that names another number."""
    listed = [int(n) for n in re.findall(r"^- \*\*AC(\d+)\*\*", (ROOT / DESIGN).read_text(encoding="utf-8"), re.M)]
    must(listed == list(range(1, 13)), f"{DESIGN} §5 lists {listed}")
    files = [
        *(ROOT / "backend/tests").rglob("*.py"),
        *(ROOT / "web/src/lib").rglob("*.test.ts"),
        *(ROOT / "web/e2e/specs").rglob("*.ts"),
    ]
    named: set[int] = set()
    for file in files:
        code = file.read_text(encoding="utf-8")
        titles = [*re.findall(r"def test_ma477_ac(\d+)_", code), *re.findall(r"'MA-477 AC(\d+)[^:]*:", code)]
        named |= {int(n) for n in titles}
    must(named == set(range(1, 12)), f"the tests name {sorted(named)}; AC12 is the design round's, which has no test")


def r1_a2() -> None:
    """The headline opens Assets from the total and Debts from what is owed."""
    vitest("src/lib/components/home/month/panel.test.ts", "AC1: board opens Assets from its label", 1)
    spec = (ROOT / "web/e2e/specs/home/pick-a-month.spec.ts").read_text(encoding="utf-8")
    must("AC1: the headline opens Assets from the total and Debts" in spec, "no browser test follows both links")


def r1_c1() -> None:
    """A member's own part, and who has what of a kind or a country, go only to who has the tabs."""
    pytest("tests/unit/test_wealth_home_page.py", "own_part_is_only_for_who_has_their_tab", 2)
    vitest("src/lib/components/home/month/home-golden.test.ts", "a member they have no tab for is not pressed", 2)


def o1() -> None:
    """Arun, 25 Dec 2026: "No pencils on Home"."""
    for file in sorted((ROOT / MONTH).glob("*.svelte")):
        code = file.read_text(encoding="utf-8")
        must("components/correct" not in code and "Pencil" not in code, f"{file.name} has a pencil")
    phrase = "Home in the browser (MA-477), whose rows open the record"
    for path in ("ARCHITECTURE.md", "PLAN.md", DESIGN):
        says(path, phrase)
    says("docs/design/app-v1/Web v4 · Correct in place.dc.html", "No pencils on Home")


def r1_b2() -> None:
    """Every board of the Home this one replaces says so, and what of it stands."""
    for board in ("Web v4 · Dashboard", "Web v4 · Home charts"):
        says(f"docs/design/app-v1/{board}.dc.html", "Superseded in the browser on 24 Dec 2026 (Arun, MA-477")
    says("docs/design/app-v1/Web v4 · Overview cards.dc.html", "the Home round them is Web v5 · Home 1a (MA-477)")


def r1_f51() -> None:
    """No number in a viewer's Home gives the total back when it is set beside what Debts tells them."""
    pytest("tests/api/test_home_page.py", "what_debts_tells_a_viewer_does_not_give_the_total_away", 1)
    viewer = json.loads((ROOT / "backend/tests/golden/home-page/viewer.json").read_text(encoding="utf-8"))
    months = viewer["page"]["months"]
    must(bool(months), "the viewer's golden has no months")
    for name in ("owedShare", "owedPct", "oursPct"):
        must(not any(name in m for m in months), f"a viewer's month carries {name}")


CHECKS = {f.__name__.replace("_", "-"): f for f in (r1_a1, r1_a2, r1_c1, o1, r1_b2, r1_f51)}

if __name__ == "__main__":
    for name in sys.argv[1:] or CHECKS:
        CHECKS[name]()
        print(f"{name} holds")

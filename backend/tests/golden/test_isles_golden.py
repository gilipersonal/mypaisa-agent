"""MA-497 (docs/backend/isles-design.md): the islands of Assets, `tests/golden/isles/*.json`, as the api answers
household-v5 (made up). The stub has none, so the backend writes these; the web's tests and its made-up api lay a file
over the page of the same name in `tests/golden/assets/`, which the stub writes. Home's islands are in
`tests/golden/home-page/`, whose files are whole pages; but at most one member there shares their detail with the
viewer, so `viewer.home.json` and `viewer.assets.json` here are the islands of one who is let in to every member's. To
write them again after a change made on purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_isles_golden.py

and read the diff."""

import json
from pathlib import Path
from typing import cast

import pytest

from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import app_for, asking, seeded
from tests.golden.test_home_page_golden import WRITE, text_of
from tests.viewer import GUEST, Doc, get, sharing, v5

GOLDEN = Path(__file__).parent / "isles"
PAGE, HOME = "/v1/assets", "/v1/home"
ASKED = (
    ("household", "GBP"),
    ("household", "INR"),
    ("household", "USD"),
    ("household", "EUR"),
    ("akash", "GBP"),
    ("mashu", "GBP"),
    ("mani", "GBP"),
)


def held_to(name: str, isles: Json) -> None:
    file, doc = GOLDEN / f"{name}.json", {"isles": isles}
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(text_of(doc), encoding="utf-8")
    found = differences(doc, cast("Json", json.loads(file.read_text(encoding="utf-8"))))
    assert not found, f"{file.name} differs in {len(found)} places:\n" + "\n".join(found)


@pytest.mark.parametrize(("view", "currency"), ASKED)
def test_ma497_the_islands_of_assets_are_the_golden(view: str, currency: str) -> None:
    with asking(app_for(*seeded()), "akash") as client:
        page = get(client, PAGE, view=view, currency=currency)
        filtered = get(client, PAGE, view=view, currency=currency, kind="cash")
    assert "stones" not in cast("Doc", page["isles"]), "what is owed is Home's to draw"
    assert "isles" not in filtered
    held_to(f"assets.akash.{view}.{currency}", page["isles"])


def test_ma497_a_viewer_let_in_to_every_members_detail_is_the_golden() -> None:
    with asking(sharing(v5()).app(), GUEST) as client:
        assets, home = get(client, PAGE), get(client, HOME)
    held_to("viewer.assets", assets["isles"])
    held_to("viewer.home", cast("Doc", home["page"])["isles"])


def test_ma497_the_set_of_islands_is_whole() -> None:
    names = {*(f"assets.akash.{v}.{c}" for v, c in ASKED), "viewer.assets", "viewer.home"}
    assert {f.stem for f in GOLDEN.glob("*.json")} == names
    whole = {f.name for f in (GOLDEN.parent / "assets").glob("assets.*.json")}
    assert {f"{n}.json" for n in names if n.startswith("assets.")} <= whole, "each lies over a page of its own name"

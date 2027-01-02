"""MA-477 (docs/backend/home-month-design.md §6): Home, pick a month, `tests/golden/home-page/*.json`, one document a
file as the api answers it for the picked board's made-up household and its variants (`tests/home_page.py`), and for
household-v5, one of them as its viewer reads it when one member shares their detail. The stub has no such page, so the
backend writes these and the web's tests draw the same files. To write them again after a change made on purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_home_page_golden.py

and read the diff."""

import json
import os
from collections.abc import Callable
from pathlib import Path
from typing import cast

import pytest

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from tests import home_page
from tests.accounts import Accounts
from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import app_for, asking, seeded
from tests.viewer import GUEST, get, sharing, v5

GOLDEN = Path(__file__).parent / "home-page"
WRITE = os.environ.get("MP_WRITE_GOLDEN") == "1"
ONE_SHARES = "viewer-one-shares"  # its islands are of Mashu's records alone, and its storeys of the whole household's
MONTHLY = 24  # a list longer than this has a month for each of its items
MADE_UP: dict[str, tuple[Callable[[], Accounts], str]] = {
    "board": (home_page.board, "akash"),
    "viewer": (home_page.board, home_page.VIEWER),
    "member": (home_page.board, "mashu"),
    "nothing-owed": (home_page.nothing_owed, "akash"),
    "nothing-ends": (home_page.nothing_ends, "akash"),
    "owes-more": (home_page.owes_more, "akash"),
    "long-names": (home_page.long_names, "akash"),
    "empty": (home_page.empty, "akash"),
}
V5 = (
    ("household", "GBP"),
    ("akash", "GBP"),
    ("mashu", "GBP"),
    ("household", "INR"),
    ("household", "USD"),
    ("household", "EUR"),
)


def text_of(doc: Json) -> str:
    """The file's text: indented, with whatever fits on a line kept on one, and each month too, however long, for a line
    of what is owed has a month for each of twenty years."""

    def lines(value: Json, indent: str, *, one: bool = False) -> str:
        flat = json.dumps(value, ensure_ascii=False)
        if one or len(indent) + len(flat) <= 160 or not isinstance(value, dict | list):
            return flat
        inner = indent + "\t"
        if isinstance(value, dict):
            pairs = cast("dict[str, Json]", value).items()
            body = [f"{inner}{json.dumps(k, ensure_ascii=False)}: {lines(v, inner)}" for k, v in pairs]
            return "{\n" + ",\n".join(body) + f"\n{indent}}}"
        items = cast("list[Json]", value)
        return "[\n" + ",\n".join(inner + lines(v, inner, one=len(items) > MONTHLY) for v in items) + f"\n{indent}]"

    return lines(doc, "") + "\n"


def held_to(name: str, doc: Json) -> None:
    file = GOLDEN / f"{name}.json"
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(text_of(doc), encoding="utf-8")
    found = differences(doc, cast("Json", json.loads(file.read_text(encoding="utf-8"))))
    assert not found, f"{file.name} differs in {len(found)} places:\n" + "\n".join(found)


@pytest.mark.parametrize("name", MADE_UP)
def test_ma477_ac6_each_made_up_household_is_the_golden(name: str) -> None:
    household, asker = MADE_UP[name]
    app = create_app(Settings(environment="local", version="0.0.0-test"), home_page.served(household()))
    with asking(app, asker) as client:
        response = client.get("/v1/home")
    assert response.status_code == 200, response.text
    held_to(name, cast("Json", response.json()))


@pytest.mark.parametrize(("view", "currency"), V5)
def test_ma477_ac6_household_v5_is_the_golden_in_each_view_and_currency(view: str, currency: str) -> None:
    with asking(app_for(*seeded()), "akash") as client:
        response = client.get("/v1/home", params={"view": view, "currency": currency})
    assert response.status_code == 200, response.text
    held_to(f"v5.akash.{view}.{currency}", cast("Json", response.json()))


def test_l2_household_v5_is_the_golden_for_a_viewer_with_one_member_sharing() -> None:
    with asking(sharing(v5(), "mashu").app(), GUEST) as client:
        held_to(ONE_SHARES, get(client, "/v1/home"))


def test_ma477_ac6_the_golden_set_is_whole() -> None:
    assert {f.stem for f in GOLDEN.glob("*.json")} == {*MADE_UP, ONE_SHARES, *(f"v5.akash.{v}.{c}" for v, c in V5)}

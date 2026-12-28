"""MA-489: an asset's page is its sheet with its tags, its picture and the What if its picture draws."""

from collections.abc import Iterator
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from mypaisa_agent.wealth.asset_page import compose_asset_page
from tests.golden.seeded import app_for, asking, seeded
from tests.unit.test_wealth_asset_sheet import changed, read


@pytest.fixture(scope="module")
def household() -> Iterator[TestClient]:
    with asking(app_for(*seeded()), "akash") as client:
        yield client


def test_ma489_a_flat_with_no_gain_on_record_still_has_its_what_if(household: TestClient) -> None:
    trail = household.get("/v1/assets/property_under_construction_1", params={"currency": "GBP"}).json()["trail"]
    assert trail["whatIf"]["stops"]
    assert not trail.get("steps")


def test_ma489_every_asset_has_its_two_tags_and_a_picture(household: TestClient) -> None:
    page = household.get("/v1/assets", params={"view": "household", "currency": "GBP"}).json()
    ids = [row["id"] for group in page["groups"] for row in group["rows"]]
    sheets = {i: household.get(f"/v1/assets/{i}", params={"currency": "GBP"}).json() for i in ids}
    assert [i for i, sheet in sheets.items() if not (sheet.get("tags") and sheet.get("picture"))] == []


def test_ma489_a_deposit_that_pays_nothing_has_a_page_and_no_what_if() -> None:
    """Its own rate was looked for among the rates tried round it, all of them above nothing, and the page failed."""
    reader, a = read()
    sheet = compose_asset_page(changed(a, "sbi_fd", attrs={"rate": Decimal(0)}), reader, "sbi_fd", "GBP")
    assert sheet.picture is not None
    assert sheet.trail is None or sheet.trail.what_if is None


def test_ma491_the_line_under_a_title_leaves_how_soon_to_its_tag(household: TestClient) -> None:
    page = household.get("/v1/assets", params={"view": "household", "currency": "GBP"}).json()
    ids = [row["id"] for group in page["groups"] for row in group["rows"]]
    lines = [household.get(f"/v1/assets/{i}", params={"currency": "GBP"}).json()["sub"] for i in ids]
    assert all(lines)
    assert [x for x in lines if "Liquid" in x or "Locked" in x] == []


def words_of(bits: list[dict[str, str]]) -> str:
    return "".join(bit.get("text", "\u2022") for bit in bits)


def test_ma489_the_sentence_for_hidden_amounts_gives_no_share_and_not_which_is_more(household: TestClient) -> None:
    """A share set against an amount the reader may see gives the hidden one away (MA-477, lesson 71)."""
    page = household.get("/v1/assets", params={"view": "household", "currency": "GBP"}).json()
    ids = [row["id"] for group in page["groups"] for row in group["rows"]]
    pictures = {i: household.get(f"/v1/assets/{i}", params={"currency": "GBP"}).json()["picture"] for i in ids}
    quiet = {i: words_of(p["quiet"]) for i, p in pictures.items() if p.get("quiet")}
    assert quiet["home"].startswith("It is worth \u2022, and \u2022 is owed on it.")
    assert quiet["property_under_construction_1"] == "It is valued at \u2022, and \u2022 is owed on it."
    assert quiet["savings_account_1"].startswith("This account is part of ")
    assert [i for i, x in quiet.items() if "%" in x or " owned" in x or " more " in x] == []
    shared = {i for i, p in pictures.items() if "%" in words_of(p["rest"])}
    assert shared
    assert shared <= set(quiet)


def test_ma489_a_gain_says_what_part_it_is_of_what_went_in(household: TestClient) -> None:
    """Its badge has no room for the per cent, so the line under it says it; it read "of what went in" alone."""
    page = household.get("/v1/assets", params={"view": "household", "currency": "GBP"}).json()
    ids = [row["id"] for group in page["groups"] for row in group["rows"]]
    pictures = {i: household.get(f"/v1/assets/{i}", params={"currency": "GBP"}).json()["picture"] for i in ids}
    gains = {i: f for i, p in pictures.items() for f in p.get("facts", ()) if f["id"] == "gain" and f.get("change")}
    assert {"home", "ppfas"} <= set(gains)
    assert [i for i, f in gains.items() if not words_of(f["sub"]).startswith(f["change"]["pct"])] == []

"""MA-459: `GET /v1/investments`, every investment together, over the board's made-up accounts (`tests/accounts.py`):
who may read it, for which view and currency, and what a refusal says. The documents themselves are held by the goldens
(`tests/golden/test_investments_golden.py`) and the maths' own tests."""

import re
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from tests.accounts import NOW, Accounts, only
from tests.fakes import TickingClock
from tests.golden.seeded import app_for, asking
from tests.seedkit import PORTFOLIO

PATH = "/v1/investments"
NULL = re.compile(r":\s*null")


@pytest.fixture(scope="module")
def held() -> Accounts:
    return Accounts()


def client_for(held: Accounts, member_id: str) -> Iterator[TestClient]:
    with asking(app_for(held.store, TickingClock(NOW)), member_id) as client:
        yield client


@pytest.fixture
def akash(held: Accounts) -> Iterator[TestClient]:
    yield from client_for(held, "akash")


@pytest.fixture
def mashu(held: Accounts) -> Iterator[TestClient]:
    yield from client_for(held, "mashu")


@pytest.fixture
def guest(held: Accounts) -> Iterator[TestClient]:
    yield from client_for(held, "guest")


def code(body: dict[str, str]) -> str:
    return body["type"].removeprefix("about:blank#")


def test_ma459_every_investment_together_answers_for_the_household_in_pounds(akash: TestClient) -> None:
    body = akash.get(PATH).json()
    assert (body["title"], body["total"], body["currency"]) == (
        "Investments",
        {"amount": "59140", "currency": "GBP"},
        "GBP",
    )
    assert [s["kind"] for s in body["sections"]] == ["curve", "returns"]
    curve = body["sections"][0]
    assert curve["start"] == "all"
    assert {"from", "to", "low", "high"} <= curve["ranges"][0].keys()
    assert curve == akash.get(PATH, params={"view": "household", "currency": "GBP"}).json()["sections"][0]


def test_ma459_an_optional_field_is_left_out_and_never_null(akash: TestClient) -> None:
    for path in (PATH, "/v1/assets/isa", "/v1/assets/demat_m", "/v1/assets"):
        assert NULL.search(akash.get(path).text) is None, path


def test_ma459_an_unknown_view_is_the_households_and_a_strange_currency_is_refused(akash: TestClient) -> None:
    whole = akash.get(PATH).json()
    assert akash.get(PATH, params={"view": "nobody"}).json() == whole
    assert akash.get(PATH, params={"view": "mashu"}).json()["total"]["amount"] == "12960"
    assert akash.get(PATH, params={"currency": "PLN"}).status_code == 422


def test_ma459_a_member_reads_it_and_is_offered_no_pencil(mashu: TestClient) -> None:
    body = mashu.get(PATH)
    assert body.json()["admin"] is False
    assert body.json()["total"]["amount"] == "59140"
    sheet = mashu.get("/v1/assets/isa").json()
    assert "valueEdit" not in sheet
    assert "edits" not in mashu.get("/v1/assets/isa").text


def test_ma459_a_viewer_is_refused_and_told_no_figure(guest: TestClient) -> None:
    for path in (PATH, "/v1/assets/isa"):
        refused = guest.get(path)
        assert (refused.status_code, code(refused.json())) == (403, "not_for_viewers"), path
        assert not re.search(r"\d{4}", refused.text.replace("MA-396", "")), path


def test_ma459_no_one_signed_in_and_a_stranger_are_refused(held: Accounts) -> None:
    app = app_for(held.store, TickingClock(NOW))
    with TestClient(app, base_url="http://test") as nobody:
        assert nobody.get(PATH).status_code == 401
    with asking(app, "stranger") as stranger:
        refused = stranger.get(PATH)
        assert (refused.status_code, code(refused.json())) == (403, "not_a_member")


def test_ma459_no_rates_is_unavailable_never_a_guess() -> None:
    held = Accounts(only("demat"))
    held.store.of(PORTFOLIO).rates.clear()
    with asking(app_for(held.store, TickingClock(NOW)), "akash") as client:
        refused = client.get(PATH)
    assert (refused.status_code, code(refused.json())) == (503, "no_rates")


def test_ma459_an_account_named_investments_does_not_stand_in_the_routes_way(akash: TestClient) -> None:
    """The page is `/assets/investments` on the web; on the api it is a path of its own, so no record's id can hide
    it, and that id asked for as an asset is the missing sheet."""
    assert akash.get("/v1/assets/investments").json()["missing"] is True

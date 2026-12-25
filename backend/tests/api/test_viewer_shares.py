"""No share in a viewer's copy gives a hidden amount back (MA-479), on the three documents the api masks: `/v1/home`,
`/v1/overview` and `/v1/own-owe`. A viewer reads every loan on Debts in figures (the owner, 20 Dec 2026), so two things
would hand them what is owned: a share that sets what is owned against what is owed, and one share sent so finely that
both its figures can be read back from it. Every household here is made up (`tests/home_page.py`)."""

from collections.abc import Callable, Iterator
from dataclasses import replace
from decimal import Decimal
from fractions import Fraction
from typing import cast

import pytest

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from tests import home_page
from tests.accounts import Accounts
from tests.golden.seeded import asking

type Json = object
type Doc = dict[str, Json]

ROUTES = ("/v1/home", "/v1/overview", "/v1/own-owe")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
OWNED_TIMES_THREE = {
    record_id: replace(
        item, worth=Decimal(item.worth) * 3, sums={name: Decimal(amount) * 3 for name, amount in item.sums.items()}
    )
    for record_id, item in home_page.OWNED.items()
}


def richer() -> Accounts:
    """The board's household owning three times as much, every loan as it was."""
    return home_page.household({**OWNED_TIMES_THREE, **home_page.OWED})


def read(held: Accounts, asker: str, route: str, currency: str) -> Doc:
    app = create_app(Settings(environment="local", version="0.0.0-test"), home_page.served(held))
    with asking(app, asker) as client:
        response = client.get(route, params={"currency": currency})
    assert response.status_code == 200, response.text
    return cast("Doc", response.json())


def leaves(value: Json, path: str = "$") -> Iterator[tuple[str, Json]]:
    """Every value that holds no other, with where it sits."""
    if isinstance(value, dict):
        for name, inner in cast("Doc", value).items():
            yield from leaves(inner, f"{path}.{name}")
    elif isinstance(value, list):
        for i, inner in enumerate(cast("list[Json]", value)):
            yield from leaves(inner, f"{path}[{i}]")
    else:
        yield path, value


def shares(doc: Doc) -> dict[str, float]:
    return {path: value for path, value in leaves(doc) if isinstance(value, float)}


def owned(held: Accounts) -> int:
    """What the household owns, in whole pounds, as its admin reads it."""
    own = cast("Doc", read(held, "akash", "/v1/own-owe", "GBP")["own"])
    return int(cast("str", own["amount"]))


def read_back(share: float, total: int) -> bool:
    """Whether `share`, alone, is some whole pounds of `total`: the simplest fraction it can be has `total`, or an even
    part of it, underneath."""
    if not 0 < share < 1:
        return False
    simplest = Fraction(share).limit_denominator(5_000_000)
    return abs(float(simplest) - share) < 1e-15 and simplest.denominator > 1000 and total % simplest.denominator == 0


@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("currency", CURRENCIES)
def test_ma479_a_viewers_copy_is_the_same_however_much_is_owned(route: str, currency: str) -> None:
    """Owning three times as much beside the same debts moves nothing a viewer is sent, so nothing in their copy, set
    beside what Debts tells them, says how much is owned."""
    before = read(home_page.board(), home_page.VIEWER, route, currency)
    after = read(richer(), home_page.VIEWER, route, currency)
    then, now = dict(leaves(before)), dict(leaves(after))
    assert then.keys() == now.keys()
    assert {p: (then[p], now[p]) for p in then if then[p] != now[p]} == {}


@pytest.mark.parametrize("route", ROUTES)
def test_ma479_the_check_sees_the_admins_copy_move(route: str) -> None:
    """The check above would mean nothing if the documents never moved."""
    before, after = (read(held, "akash", route, "GBP") for held in (home_page.board(), richer()))
    assert shares(before) != shares(after)


@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("household", [home_page.board, home_page.owes_more, home_page.nothing_owed])
def test_ma479_no_share_alone_gives_a_viewer_the_total(route: str, household: Callable[[], Accounts]) -> None:
    """A share sent whole is one figure over another, and its simplest fraction is those two figures. Home's page sends
    every share to four places, whoever reads it; the older two send an admin's whole, where the check sees them."""
    held = household()
    total = owned(held)
    if route != "/v1/home":
        whole = shares(read(held, "akash", route, "GBP"))
        assert [p for p, n in whole.items() if read_back(n, total)], "the check bites"
    seen = shares(read(held, home_page.VIEWER, route, "GBP"))
    assert seen
    assert [p for p, n in seen.items() if read_back(n, total)] == []
    assert [p for p, n in seen.items() if round(n, 4) != n] == []


def test_ma479_a_viewers_rings_are_each_a_whole_of_its_own() -> None:
    """Drawn on one scale, a loan's arc is the loan over what is owned."""
    for household in (home_page.board, home_page.owes_more):
        doc = read(household(), home_page.VIEWER, "/v1/own-owe", "GBP")
        for ring in ("kinds", "loans"):
            parts = cast("list[dict[str, float]]", doc[ring])
            assert parts
            assert [p["arc"] for p in parts] == [p["share"] for p in parts]
            assert sum(p["arc"] for p in parts) == pytest.approx(1, abs=0.005)
            assert parts[0]["from"] == 0
        assert "oweShare" not in doc
        assert "oweShareText" not in doc
        assert doc["aside"] == "By kind and by loan"
        assert doc["key"] == "Outer ring: what is owned, by kind. Inner ring: what is owed, by loan."
        assert str(doc["aria"]).startswith("We own, by kind: Property ")
        assert "We owe, by loan: " in str(doc["aria"])


def test_ma479_a_viewer_is_told_no_share_of_net_worth() -> None:
    """Net worth is what is owned less what is owed, so a share of it beside Home's share of what is owned gives the
    two of them."""
    held = home_page.board()
    for asker, told in (("akash", True), (home_page.VIEWER, False)):
        doc = read(held, asker, "/v1/overview", "GBP")
        meters = [
            meter
            for row in cast("list[Doc]", doc["rows"])
            for column in cast("list[list[Doc]]", row["columns"])
            for card in column
            for part in cast("list[Doc]", card["parts"])
            if part["kind"] == "meters"
            for meter in cast("list[Doc]", part["items"])
        ]
        assert len(meters) >= 4
        assert all(("share" in m) is told for m in meters)
        assert all(("%" in f"{m['note']}{m['aria']}") is told for m in meters)
        assert all(m["note"] and m["aria"] for m in meters)

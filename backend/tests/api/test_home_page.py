"""`GET /v1/home` (MA-477, docs/backend/home-month-design.md §1, §2): the query and its refusals, which are the
Overview's; a view the reader has no tab for; a viewer's copy, with no amount in it; and the wire, camelCase with every
optional field left out and never null. Over household-v5 as the seed writes it into the fakes, with a viewer joined
after it. Every person and figure is made up."""

import json
import re
from collections.abc import Callable, Iterator
from dataclasses import replace
from decimal import Decimal
from typing import cast, get_args

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.bits import What
from mypaisa_agent.domain.members import Member, Role
from tests import home_page
from tests.accounts import Accounts
from tests.fakes import FakeStore, TickingClock
from tests.golden.seeded import app_for, asking, seeded, with_viewer
from tests.household import T0
from tests.seedkit import PORTFOLIO

type Json = object
type Doc = dict[str, Json]

PATH = "/v1/home"
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
HIDDEN = "\u2022\u2022\u2022\u2022"


@pytest.fixture(scope="module")
def world() -> tuple[FakeStore, TickingClock]:
    store, clock = seeded()
    with_viewer(store)
    return store, clock


@pytest.fixture
def ask(world: tuple[FakeStore, TickingClock]) -> Callable[..., Doc]:
    def read(who: str = "akash", **params: str) -> Doc:
        with asking(app_for(*world), who) as client:
            return get(client, **params)

    return read


def get(client: TestClient, **params: str) -> Doc:
    response = client.get(PATH, params=params)
    assert response.status_code == 200, f"{params}: {response.status_code} {response.text}"
    return cast("Doc", response.json())


def refused(client: TestClient, status: int, **params: str) -> str:
    """The problem's type, once it is a problem and carries no amount."""
    response = client.get(PATH, params=params)
    assert response.status_code == status, f"{params}: {response.status_code} {response.text}"
    assert response.headers["content-type"].startswith("application/problem+json")
    assert not re.search(r"\d{4,}", json.dumps(response.json().get("detail")))
    return cast("str", response.json()["type"])


def walk(value: Json, path: str = "") -> Iterator[tuple[str, Json]]:
    """Every value in a document with the path of keys to it, a list's items under their list's."""
    yield path, value
    if isinstance(value, dict):
        for k, v in cast("Doc", value).items():
            yield from walk(v, f"{path}.{k}")
    elif isinstance(value, list):
        for v in cast("list[Json]", value):
            yield from walk(v, path)


def page_of(doc: Doc) -> Doc:
    return cast("Doc", doc["page"])


def made_up(held: Accounts, who: str = "akash") -> Doc:
    app = create_app(Settings(environment="local", version="0.0.0-test"), home_page.served(held))
    with asking(app, who) as client:
        return get(client)


# ---------- the query ----------


def test_ma477_ac1_home_defaults_to_the_household_in_pounds(ask: Callable[..., Doc]) -> None:
    doc = ask()
    assert (doc["view"], doc["currency"], doc["empty"]) == ("household", "GBP", False)
    assert doc == ask(view="household", currency="GBP")
    total = cast("Doc", page_of(doc)["total"])
    assert total["label"] == "Total wealth"
    figs = cast("list[Doc]", total["figs"])
    assert [f["currency"] for f in figs] == list(CURRENCIES)
    assert ["rate" in f for f in figs] == [False, True, True, True]


def test_ma477_ac6_every_view_and_currency_answers(ask: Callable[..., Doc]) -> None:
    for view in VIEWS:
        for currency in CURRENCIES:
            doc = ask(view=view, currency=currency)
            assert (doc["view"], doc["currency"]) == (view, currency)
            assert {v["id"] for v in cast("list[Doc]", doc["views"])} == set(VIEWS)
            today = cast("list[Doc]", page_of(doc)["months"])[0]
            assert cast("Doc", today["owed"])["currency"] == currency


def test_ma477_ac6_a_view_with_no_tab_is_the_households(ask: Callable[..., Doc]) -> None:
    household = ask("mashu", currency="INR")
    assert household["view"] == "household"
    assert ask("mashu", view="mashu")["view"] == "mashu"
    for view in ("akash", "mani", "nobody", "guest"):
        assert ask("mashu", view=view, currency="INR") == household, view


# ---------- the refusals ----------


def test_ma477_ac6_no_one_signed_in_is_401(world: tuple[FakeStore, TickingClock]) -> None:
    with TestClient(app_for(*world), base_url="http://test") as client:
        assert refused(client, 401) == "about:blank#unauthenticated"


def test_ma477_ac6_a_stranger_is_403(world: tuple[FakeStore, TickingClock]) -> None:
    for who, household in (("stranger", PORTFOLIO), ("akash", "another-household")):
        with asking(app_for(*world), who, household) as client:
            assert refused(client, 403) == "about:blank#not_a_member"


def test_ma477_ac6_a_query_it_cannot_read_is_422(world: tuple[FakeStore, TickingClock]) -> None:
    with asking(app_for(*world), "akash") as client:
        for params in ({"currency": "JPY"}, {"currency": "gbp"}, {"currency": ""}, {"view": "Not A View!"}):
            assert refused(client, 422, **params) == "about:blank#invalid_request"


def test_ma477_ac6_no_rates_is_503() -> None:
    store = FakeStore()
    store.add_member(PORTFOLIO, Member(member_id="akash", role=Role.OWNER, joined_at=T0))
    with asking(app_for(store, TickingClock(T0)), "akash") as client:
        assert refused(client, 503) == "about:blank#no_rates"


def test_ma477_ac6_a_record_that_cannot_be_read_is_503() -> None:
    store, clock = seeded()
    states = store.of(PORTFOLIO).states
    del states[next(iter(states))]
    with asking(app_for(store, clock), "akash") as client:
        assert refused(client, 503) == "about:blank#record_unreadable"


# ---------- a viewer's copy ----------


def as_a_viewer(doc: Doc) -> Doc:
    """The owner's copy without what a viewer's leaves out: what is owed against what is owned, each member's own part,
    for a viewer with nobody's tab, how large a payout is beside the others (MA-481), each loan's part of what is owed
    (MA-484), how much of itself net worth rises by: it rises by what the debt falls, which they see (MA-492), the
    islands (MA-497), and every length of the house: what is owed of what is owned, a pick's part of a kind, one of the
    largest beside the first, and a loan's part of what is paid (MA-504)."""
    out = cast("dict[str, dict[str, list[dict[str, dict[str, Json]]]]]", json.loads(json.dumps(doc)))
    page = out["page"]
    for month in page["months"]:
        for name in ("owedShare", "owedPct", "oursPct"):
            del month[name]
        if "netChange" in month:
            rose = month["netChange"]
            del rose["pct"], rose["size"]
            rose["note"] = []
    payouts = cast("dict[str, list[dict[str, Json]]]", page["payouts"])
    for payout in payouts["items"]:
        del payout["share"]
    for loan in cast("list[dict[str, Json]]", page["loans"]):
        del loan["part"], loan["partPct"]
        loan.pop("pays", None)
    cast("Doc", page)["house"] = {"wide": 1.0, "loans": [], "even": True}
    del page["isles"]  # they name each record, and nobody here shares theirs with the viewer (MA-497)
    page["picks"] = [x for x in page["picks"] if not str(x["id"]).startswith("member:")]
    for x in page["picks"]:
        for kind in cast("list[Doc]", x["own"]["kinds"]):
            kind.pop("of", None)
        for row in cast("list[Doc]", x["largest"]["rows"]):
            del row["side"]
    for x in page["picks"][1:]:
        x["whose"]["members"] = []
        x["whose"]["sub"] = str(x["whose"]["sub"]).replace("Members\u2019 shares in", "Only what is in")
    return cast("Doc", out)


def test_ma477_ac5_what_debts_tells_a_viewer_does_not_give_the_total_away() -> None:
    """A viewer reads every loan's figures on Debts (the owner, 20 Dec 2026). No number in their copy of Home, put
    beside what is owed, may come to what is owned."""
    held = home_page.board()
    whole, seen = made_up(held), made_up(held, home_page.VIEWER)
    months = [cast("dict[str, Json]", m) for m in cast("list[Json]", page_of(whole)["months"])]
    owed = [float(cast("dict[str, str]", m["owed"])["amount"]) for m in months]
    own = float(cast("dict[str, str]", months[0]["net"])["amount"]) + owed[0]
    numbers = {v for _, v in walk(seen) if isinstance(v, float) and v > 0}
    percents = {int(v[:-1]) / 100 for _, v in walk(seen) if isinstance(v, str) and re.fullmatch(r"[1-9]\d*%", v)}

    def told(found: Doc) -> list[float]:
        """The months whose own share gives the total to within a percent."""
        read = [cast("dict[str, Json]", m) for m in cast("list[Json]", page_of(found)["months"])]
        return [
            n
            for m, o in zip(read, owed, strict=True)
            for n in m.values()
            if isinstance(n, float) and n > 0 and abs(o / n - own) < own / 100
        ]

    assert numbers
    assert percents
    assert told(whole), "the check sees it in the owner's copy"
    assert told(seen) == []
    assert not [n for n in numbers | percents if abs(owed[0] / n - own) < own / 2000]
    # The cloth is as much of the house as is owed of what is owned (MA-504): a member's says the total twice over.
    house = cast("dict[str, Json]", page_of(whole)["house"])
    wide = cast("float", house["wide"])
    tall = sum(cast("float", x["tall"]) for x in cast("list[Doc]", house["loans"]))
    assert abs(owed[0] / wide - own) < own / 2000, "the check sees it in the owner's copy"
    assert abs(owed[0] / (wide * tall) - own) < own / 500
    assert page_of(seen)["house"] == {"wide": 1, "loans": [], "even": True}


def worth_more(*ids: str) -> Accounts:
    """The board's household with three times as much in the records named, or in all it owns; every loan as it was."""
    owned = dict(home_page.OWNED)
    for i in ids or owned:
        x = owned[i]
        owned[i] = replace(x, worth=Decimal(x.worth) * 3, sums={k: Decimal(n) * 3 for k, n in x.sums.items()})
    return home_page.household({**owned, **home_page.OWED})


# The one worth more alone is the largest already, so what is listed is the same and in the same order.
@pytest.mark.parametrize("ids", [(), ("home",)], ids=["all", "the largest"])
def test_ma504_a_viewer_is_told_the_same_however_much_is_owned(ids: tuple[str, ...]) -> None:
    """Looking for amounts alone passes (lesson 71): three times the money, in every record or in one, moves no part of
    the house, no step, and nothing said of a loan."""
    new = re.compile(r"\.(house|outgoing|loans|payouts)(\.|$)|\.(of|side|what|where|form)$")

    def told(held: Accounts, who: str) -> list[tuple[str, Json]]:
        leaves = [(p, v) for p, v in walk(made_up(held, who)) if not isinstance(v, dict | list)]
        return [(p, v) for p, v in leaves if new.search(p) and not p.startswith(".page.isles")]

    before, after = home_page.board(), worth_more(*ids)
    seen = told(before, home_page.VIEWER)
    assert {p for p, _ in seen} >= {".page.house.wide", ".page.outgoing.steps.atMonth", ".page.payouts.items.what"}
    assert told(after, home_page.VIEWER) == seen
    members = [dict(told(x, "akash")) for x in (before, after)]
    assert members[0][".page.house.wide"] != members[1][".page.house.wide"], "the check sees a member's copy move"


def test_ma504_a_viewer_is_sent_no_length_of_the_house() -> None:
    whole, seen = made_up(home_page.board()), made_up(home_page.board(), home_page.VIEWER)
    gone = re.compile(r"\.(of|side|pays|partPct|tall)$")
    assert {found[1] for p, _ in walk(whole) if (found := gone.search(p))} == {"of", "side", "pays", "partPct", "tall"}
    assert [p for p, _ in walk(seen) if gone.search(p)] == []


def test_ma503_what_a_record_is_has_one_name_on_every_list_and_a_payouts_words_another() -> None:
    page = page_of(made_up(home_page.board()))
    rows = cast("list[Doc]", cast("Doc", cast("list[Doc]", page["picks"])[0]["largest"])["rows"])
    items = cast("list[Doc]", cast("Doc", page["payouts"])["items"])
    for x in (*rows, *items, *cast("list[Doc]", page["loans"])):
        assert x["what"] in get_args(What), x["id"]
        assert x["where"] in {"GB", "IN"}, x["id"]
    assert all("term" not in x for x in items)  # no name here says what sort of deposit it is


def test_ma477_ac5_a_viewers_copy_hides_every_amount_and_changes_nothing_else(ask: Callable[..., Doc]) -> None:
    for currency in CURRENCIES:
        whole, seen = ask(currency=currency), ask("guest", view="akash", currency=currency)
        assert seen["masked"] is True
        assert seen["view"] == "household"
        assert "masked" not in whole
        amounts = [v for p, v in walk(seen) if p.endswith(".amount") and isinstance(v, str)]
        assert amounts
        assert set(amounts) == {"0"}
        hidden = [cast("Doc", v)["label"] for _, v in walk(seen) if isinstance(v, dict) and v.get("amount") is True]  # pyright: ignore[reportUnknownMemberType]
        assert hidden
        assert set(hidden) == {HIDDEN}

        def rest(doc: Doc) -> list[tuple[str, Json]]:
            """All but the amounts, their labels on the scale, and what says who is reading."""
            own = (".views", ".masked", ".page.line.ys.label")
            return [
                (p, v)
                for p, v in walk(doc)
                if not isinstance(v, dict | list) and not p.endswith(".amount") and not p.startswith(own)
            ]

        assert rest(seen) == rest(as_a_viewer(whole))


def test_ma477_ac5_no_amount_the_owner_sees_is_anywhere_in_a_viewers_copy() -> None:
    held = home_page.board()
    whole, seen = made_up(held), json.dumps(made_up(held, home_page.VIEWER), ensure_ascii=False)
    long = {v for p, v in walk(whole) if p.endswith(".amount") and isinstance(v, str) and len(v) >= 4}
    assert long
    written = {form for a in long for form in (a, f"{int(a):,}")}
    leaked = sorted(f for f in written if re.search(rf"(?<![\d,.]){re.escape(f)}(?![\d,])", seen))
    assert not [f for f in leaked if not re.fullmatch(r"20\d\d", f)], "an amount is in a viewer's copy"


# ---------- the wire ----------


@pytest.mark.parametrize(
    "household",
    [
        home_page.board,
        home_page.nothing_owed,
        home_page.nothing_ends,
        home_page.owes_more,
        home_page.long_names,
        home_page.empty,
    ],
    ids=lambda f: f.__name__,
)
def test_ma477_ac6_an_optional_field_is_left_out_and_never_null(household: Callable[[], Accounts]) -> None:
    doc = made_up(household())
    assert [p for p, v in walk(doc) if v is None] == []
    assert not {p for p, _ in walk(doc) if "_" in p}


def test_ma477_ac6_what_a_household_does_not_have_is_absent() -> None:
    empty = made_up(home_page.empty())
    assert empty["empty"] is True
    assert "page" not in empty
    owes_nothing = page_of(made_up(home_page.nothing_owed()))
    assert owes_nothing["debt"] == "none"
    assert owes_nothing["loans"] == []
    assert "noneText" in owes_nothing
    assert not {"line", "staysText", "outgoing"} & owes_nothing.keys()
    stays = page_of(made_up(home_page.nothing_ends()))
    assert stays["debt"] == "stays"
    assert "staysText" in stays
    assert not {"line", "noneText"} & stays.keys()
    for loan in cast("list[Doc]", stays["loans"]):
        assert not {"atMonth", "endLabel"} & loan.keys()


def test_ma477_ac2_an_amount_is_text_and_a_share_is_a_number() -> None:
    page = page_of(made_up(home_page.board()))
    for path, value in walk(page):
        if path.endswith(
            (".share", ".owedShare", ".up", ".flatUp", ".at", ".of", ".side", ".loans.pays", ".wide", ".tall")
        ):
            assert isinstance(value, int | float), path
            assert 0 <= value <= 1, path
            assert value == round(value, 4), f"{path}: {value} in full gives away the amounts it divides"
        if path.endswith(".amount") and not path.endswith((".ys.amount", ".xs.amount")):
            assert isinstance(value, str), path


# ---------- the published schema ----------


def test_ma477_ac1_the_route_and_its_refusals_are_published(app: FastAPI) -> None:
    published = app.openapi()
    route = published["paths"][PATH]["get"]
    assert {"200", "401", "403", "422", "503"} <= set(route["responses"])
    defaults = {p["name"]: p["schema"]["default"] for p in route["parameters"]}
    assert defaults == {"view": "household", "currency": "GBP"}
    homes = {n: s for n, s in published["components"]["schemas"].items() if n == "Home" or n.startswith("HomeM")}
    assert "null" not in json.dumps(homes)
    assert "page" not in homes["Home"]["required"]

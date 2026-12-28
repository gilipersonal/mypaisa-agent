"""What a viewer reads (MA-396): every GET route the api builds has a decision here, and Assets and an asset's sheet
reach them masked, over the records a member shares with them alone.

A viewer reads every debt in figures (the owner, 20 Dec 2026), and an amount hides in more than a figure: in a sentence,
in a label only a screen reader hears, in a share of one amount over another, in a chart's scale. So beside looking for
amounts, each document is composed again with every asset worth three times as much, and again with half the units at
twice the price: nothing a viewer is sent may move (lesson 71 of `.claude/rules/independent-review.md`). Each check is
shown to bite on a member's copy. The households are `tests/viewer.py`'s, all made up."""

import re
from collections.abc import Callable
from decimal import Decimal
from functools import cache
from typing import Final, cast

import pytest
from fastapi import FastAPI
from fastapi.routing import iter_route_contexts
from starlette.routing import Route

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from tests.conftest import fake_container
from tests.golden.seeded import asking
from tests.seedkit import PORTFOLIO
from tests.viewer import GUEST, Doc, Json, World, every_kind, get, leaves, moved, scaled, sharing, v5, worlds

PAGE = "/v1/assets"
HOUSEHOLDS = ("v5", "every kind", "fees", "accounts", "pensions", "home board")
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
FILTERS: tuple[dict[str, str], ...] = (
    *({"kind": k} for k in ("property", "pensions", "investments", "deposits", "cash")),
    {"country": "UK"},
    {"country": "IN"},
    *({"matures": m} for m in ("year", "five", "later", "none")),
)
DOTS = "\u2022\u2022\u2022\u2022"
ONE_ROUNDING = 0.00101  # a share is sent to three places: the last may fall either way
MORE: Final = "three times as much"
FAR_MORE: Final = "a thousand times as much"
OTHER_UNITS: Final = "half the units at twice the price"
CHANGES: dict[str, Callable[[World], World]] = {
    MORE: lambda w: scaled(w, money=3),
    FAR_MORE: lambda w: scaled(w, money=1000),
    OTHER_UNITS: lambda w: scaled(w, money=1, units=Decimal("0.5")),
}

type Docs = dict[tuple[str, ...], Doc]


def sheet(record_id: str) -> str:
    return f"{PAGE}/{record_id}"


def pages(world: World, asker: str = GUEST) -> Docs:
    """The page as each view, currency and filter asks for it."""
    with asking(world.app(), asker) as client:
        plain = {(PAGE, v, c): get(client, PAGE, view=v, currency=c) for v in VIEWS for c in CURRENCIES}
        filtered = {(PAGE, v, *f, *f.values()): get(client, PAGE, view=v, **f) for v in VIEWS[:2] for f in FILTERS}
    return plain | filtered


def sheets(world: World, asker: str = GUEST) -> Docs:
    """Every asset's sheet, in two currencies."""
    with asking(world.app(), asker) as client:
        return {(r, c): get(client, sheet(r), currency=c) for r in world.assets() for c in ("GBP", "INR")}


@cache
def documents(name: str, asker: str = GUEST, change: str | None = None) -> Docs:
    """Every document of a household, composed once for all the tests that read it."""
    world = worlds()[name] if change is None else CHANGES[change](worlds()[name])
    return pages(world, asker) | sheets(world, asker)


def text(doc: Json) -> list[tuple[str, str]]:
    return [(path, value) for path, value in leaves(doc) if isinstance(value, str)]


def amounts(doc: Json) -> list[str]:
    return [value for path, value in text(doc) if path.endswith(".amount")]


def field(path: str) -> str:
    """Where a value sits, whichever of a list it is in."""
    return re.sub(r"\[\d+\]", "", path)


# ---------- every route a viewer can read ----------

# How each GET route answers a viewer. A new one fails the walk below until it is written down here.
MASKED: Final = "masked"
SHOWN: Final = "shown as everyone sees it, by the owner's word (20 Dec 2026)"
NO_AMOUNT: Final = "holds no amount of the household's"
DECISIONS: dict[str, str] = {
    "/v1/assets": MASKED,
    "/v1/assets/{record_id}": MASKED,
    "/v1/auth/config": NO_AMOUNT,
    "/v1/debts": SHOWN,
    "/v1/debts/{record_id}": SHOWN,
    "/v1/health": NO_AMOUNT,
    "/v1/health/ready": NO_AMOUNT,
    "/v1/home": MASKED,
    "/v1/members": NO_AMOUNT,
    "/v1/overview": MASKED,
    "/v1/own-owe": MASKED,
    "/v1/rates": NO_AMOUNT,
}


def decided(how: str) -> list[str]:
    return [route for route, decision in DECISIONS.items() if decision == how]


def reads(app: FastAPI) -> set[str]:
    """Every GET route `app` serves. A kind of route the walk cannot read fails it, so none is hidden from it."""
    found = set[str]()
    for context in iter_route_contexts(app.routes):
        assert isinstance(context.original_route, Route), f"teach the walk {type(context.original_route).__name__}"
        assert context.path is not None
        if "GET" in (context.methods or ()):
            found.add(context.path)
    return found


def built() -> FastAPI:
    settings = Settings(environment="dev", version="0", web_origin="https://dashboard-dev.mypaisapp.com")
    return create_app(settings, fake_container())


def test_ma396_every_read_route_has_a_decision_for_a_viewer() -> None:
    assert reads(built()) == DECISIONS.keys()


def test_ma396_the_walk_refuses_a_read_route_nobody_decided_on() -> None:
    async def planted() -> None: ...

    app = built()
    app.add_api_route("/v1/planted", planted, methods=["GET"])
    assert reads(app) - DECISIONS.keys() == {"/v1/planted"}


@pytest.mark.parametrize("route", decided(MASKED))
def test_ma396_a_viewer_gets_it_masked_and_a_member_does_not(route: str) -> None:
    path, app = route.replace("{record_id}", "balanced"), worlds()["v5"].app()
    with asking(app, GUEST) as client:
        seen = get(client, path)
    assert seen["masked"] is True
    assert set(amounts(seen)) == {"0"}
    for member in ("akash", "mashu"):
        with asking(app, member) as client:
            whole = get(client, path)
        assert "masked" not in whole
        assert any(n != "0" for n in amounts(whole))


@pytest.mark.parametrize("route", decided(SHOWN))
def test_ma396_debts_are_shown_to_a_viewer_as_they_are(route: str) -> None:
    path, app = route.replace("{record_id}", "hdfc"), worlds()["v5"].app()
    with asking(app, GUEST) as client:
        seen = get(client, path)
    with asking(app, "mashu") as client:
        whole = get(client, path)
    assert "masked" not in seen
    assert any(n != "0" for n in amounts(seen))
    if route == "/v1/debts":
        assert amounts(seen) == amounts(whole)


@pytest.mark.parametrize("route", decided(NO_AMOUNT))
def test_ma396_the_rest_hold_no_amount(route: str) -> None:
    with asking(worlds()["v5"].app(), GUEST) as client:
        seen = cast("Json", client.get(route).json())
    assert amounts(seen) == []
    assert not [path for path, value in text(seen) if holds_an_amount(path, value)]


# ---------- no amount in what a viewer is sent ----------

SIGNED = re.compile(r"[£₹$€]\s?\d")
A_RATE = re.compile(r"[£₹$€]1 = [£₹$€]\d+(?:\.\d+)?")
# How many days are gone or left, which is no amount.
DAYS = re.compile(r"\b\d[\d,]* (?:of its \d[\d,]* )?days\b(?: are gone\. \d[\d,]* to go\b)?")
A_THOUSAND = re.compile(
    r"(?<![\w.,-])(?!(?:19|20)\d\d(?!\d|,\d))(?:\d{1,3}(?:,\d{2,3})+|\d{4,})(?:\.\d+)?(?![\w%]|[.,]\d)"
)
UNITS = re.compile(r"\d(?:\.\d+)? (?:units|shares)\b")
NAMES = re.compile(r"\.(?:id|href|name|title|ask|update|period|day|when|start|end|from|to|email|version|key)$")


def holds_an_amount(path: str, value: str) -> bool:
    """An amount with its sign, a number of units, or any other figure of a thousand or more: a year, a percentage, a
    day's rate, a name and an id are none of them."""
    if path.endswith(".amount"):
        return value != "0"
    said = DAYS.sub("", A_RATE.sub("", value))
    if SIGNED.search(said) or UNITS.search(said):
        return True
    return not NAMES.search(path) and A_THOUSAND.search(said) is not None


@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma396_no_string_a_viewer_is_sent_holds_an_amount(name: str) -> None:
    """Every string is read, whatever field it is in."""
    left: dict[str, str] = {}
    for doc in documents(name).values():
        assert doc["masked"] is True
        assert doc["admin"] is False
        left |= {field(path): value for path, value in text(doc) if holds_an_amount(path, value)}
    assert left == {}


@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma396_the_search_finds_the_amounts_in_a_members_copy(name: str) -> None:
    """The search above would mean nothing if it found none where there are some."""
    found = {
        field(path)
        for doc in documents(name, "akash").values()
        for path, value in text(doc)
        if not path.endswith(".amount") and holds_an_amount(path, value)
    }
    assert "$.summary.chart.switches.line" in found
    if name in {"v5", "every kind"}:
        assert found >= {
            "$.chips.text",
            "$.line",
            "$.sections.chart.ys.label",
            "$.sections.head",
            "$.sections.rows.note",
            "$.sections.stats.note",
            "$.sections.text",
            "$.summary.maturing.rows.note",
            "$.summary.whose.places.note",
        }


@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma396_no_amount_the_owner_reads_is_in_a_viewers_copy(name: str) -> None:
    """The other way about: every figure the owner is sent, written each way a page writes one, is looked for."""
    figures = {n for doc in documents(name, "akash").values() for n in amounts(doc) if abs(Decimal(n)) >= 1000}
    assert len(figures) > 5
    written = {form for n in figures for form in ways(n)}
    for key, doc in documents(name).items():
        for path, value in text(doc):
            if not NAMES.search(path):
                hits = set(re.findall(r"\d[\d,]*(?:\.\d+)?", DAYS.sub("", A_RATE.sub("", value)))) & written
                assert not [h for h in hits if not re.fullmatch(r"20\d\d", h)], (key, path)


def test_ma489_a_viewer_reads_how_many_days_are_gone_and_to_go_as_a_member_does() -> None:
    """However many there are: a thousand days left are no amount."""

    def told(asker: str) -> dict[tuple[str, ...], str]:
        return {
            (name, *key): value
            for name in HOUSEHOLDS
            for key, doc in documents(name, asker).items()
            for _, value in text(doc)
            if value.endswith(" to go.")
        }

    assert told(GUEST) == told("akash")
    assert any(re.search(r"\. \d,\d{3} to go\.$", value) for value in told(GUEST).values())


def ways(amount: str) -> set[str]:
    """ "1178527", "1,178,527" and "11,78,527", with its pence if it has any."""
    whole, _, pence = amount.lstrip("-").partition(".")
    rest = f".{pence}" if pence else ""
    lakhs = re.sub(r"(?<=\d)(?=(?:\d\d)+$)", ",", whole[:-3])
    return {whole + rest, f"{int(whole):,}{rest}", f"{lakhs},{whole[-3:]}{rest}"}


# ---------- nothing gives one back (lesson 71) ----------

# A thousand times household-v5's deposit, kept to the paisa, is rupees away from what its terms come to.
TRIED = [(n, c) for n in HOUSEHOLDS for c in CHANGES if (n, c) != ("v5", FAR_MORE)]


@pytest.mark.parametrize(("name", "change"), TRIED)
def test_ma396_a_viewers_copy_is_the_same_however_much_is_owned(name: str, change: str) -> None:
    """With the debts as they are, so no figure Debts tells a viewer says how much any asset is worth."""
    after = documents(name, change=change)
    for key, before in documents(name).items():
        assert moved(before, after[key], ONE_ROUNDING) == {}, key


@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma396_the_check_sees_a_members_copy_move(name: str) -> None:
    """In the words, the shares and the scales, not only in the figures."""
    after = documents(name, "akash", MORE)
    seen = {
        field(path)
        for key, before in documents(name, "akash").items()
        for path in moved(before, after[key], ONE_ROUNDING)
        if not path.endswith("amount")
    }
    assert "$.summary.chart.switches.line" in seen
    if name == "v5":
        assert seen >= {"$.groups.rows.pic.share", "$.sections.chart.value", "$.sections.chart.ys.label", "$.line"}
    if name == "pensions":
        assert seen >= {"$.sections.ranges.points.y", "$.sections.ranges.ys.label"}


def debts(world: World, asker: str) -> Docs:
    """Debts in each currency, and the sheet of every debt there is."""
    with asking(world.app(), asker) as client:
        listed = {("/v1/debts", c): get(client, "/v1/debts", currency=c) for c in CURRENCIES}
        first = cast("list[Doc]", listed["/v1/debts", "INR"]["groups"])
        ids = [cast("str", row["id"]) for group in first for row in cast("list[Doc]", group["rows"])]
        sheets = {(f"/v1/debts/{i}", c): get(client, f"/v1/debts/{i}", currency=c) for i in ids for c in CURRENCIES}
    return listed | sheets


def test_ma396_debts_tell_a_viewer_what_is_owed_and_nothing_of_what_is_owned() -> None:
    """A rupee loan's what-ifs put a member's savings and deposit into it, in figures (the owner's word of 20 Dec 2026
    is that a viewer reads what is owed): a viewer is sent none of them, and a member still is."""
    world = worlds()["v5"]
    more = scaled(world, money=3)
    after = debts(more, GUEST)
    for key, before in debts(world, GUEST).items():
        assert moved(before, after[key], ONE_ROUNDING) == {}, key
        assert "whatifs" not in [s["kind"] for s in cast("list[Doc]", before.get("sections", []))], key
    hdfc = ("/v1/debts/hdfc", "INR")
    assert moved(debts(world, "akash")[hdfc], debts(more, "akash")[hdfc])


def test_ma396_the_check_sees_the_units_in_a_members_copy_move() -> None:
    after = documents("v5", "akash", OTHER_UNITS)
    seen = {field(path) for key, before in documents("v5", "akash").items() for path in moved(before, after[key])}
    assert seen >= {"$.secret", "$.line", "$.sections.stats.text"}


@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma396_no_number_is_finer_than_a_percentage_to_one_place(name: str) -> None:
    """Sixty heights of one small balance, each to four places, leave few amounts it can be."""
    numbers = [n for doc in documents(name).values() for _, n in leaves(doc) if isinstance(n, float)]
    assert numbers
    assert [n for n in numbers if round(n, 3) != n] == []


def test_ma396_a_loan_is_not_set_against_the_home_it_is_on() -> None:
    """The loan is on Debts in full, so the part of the home it is gives the home's value."""
    for asker, told in (("akash", True), (GUEST, False)):
        with asking(worlds()["v5"].app(), asker) as client:
            page = get(client, PAGE, kind="property")
        groups = cast("list[dict[str, list[dict[str, Doc]]]]", page["groups"])
        houses = [r["pic"] for g in groups for r in g["rows"] if r["pic"]["kind"] == "house"]
        assert houses
        assert any("share" in p for p in houses) is told


# ---------- what is not a viewer's to do or open ----------

NOT_THEIRS = re.compile(r"\.(edit|edits|valueEdit|asks|offer|whatIf|documentId|file|secret|examples)(?=\W|$)")


def not_theirs(doc: Doc) -> set[str]:
    """What only a writer can use, what names a kept file, and what only an amount's size decides."""
    found = {m[1] for path, value in leaves(doc) if value != [] for m in NOT_THEIRS.finditer(path)}
    for section in cast("list[Doc]", doc.get("sections", [])):
        if "ask" in section:
            found.add("a section's ask")
        if section["kind"] == "files" and section["rows"]:
            found.add("a file listed")
    return found


@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma396_a_viewer_is_offered_nothing_to_write_and_named_no_file(name: str) -> None:
    for key, doc in documents(name).items():
        assert not_theirs(doc) == set(), key


def test_ma396_an_admin_is_offered_each_of_them() -> None:
    found = {what for name in HOUSEHOLDS for doc in documents(name, "akash").values() for what in not_theirs(doc)}
    assert found == {
        "a file listed",
        "a section's ask",
        "asks",
        "documentId",
        "edit",
        "edits",
        "examples",
        "file",
        "offer",
        "secret",
        "valueEdit",
        "whatIf",
    }


# ---------- only what is shared ----------


def owned_by(world: World, member_id: str) -> set[str]:
    records = world.store.of(PORTFOLIO).records
    return {r for r in world.assets() if member_id in {o.member for o in records[r].owners}}


def holding_only(world: World, kept: set[str]) -> World:
    """The household with no asset but those of `kept`."""
    out = sharing(world, "mashu")
    held = out.store.of(PORTFOLIO)
    for record_id in set(out.assets()) - kept:
        del held.records[record_id], held.states[record_id]
        held.events.pop(record_id, None)
    return out


@pytest.mark.parametrize("build", [v5, every_kind])
def test_ma396_a_record_nobody_shares_with_them_is_as_if_it_did_not_exist(build: Callable[[], World]) -> None:
    """Mashu shares, the others do not: the page is the one a household without the others' records has, and a sheet of
    theirs is word for word the one an id with no record gets."""
    world = sharing(build(), "mashu")
    hers = owned_by(world, "mashu")
    others = set(world.assets()) - hers
    assert hers
    assert others
    assert pages(world) == pages(holding_only(world, hers))
    with asking(world.app(), GUEST) as client:
        unknown = get(client, sheet("no_such_record"))
        assert (unknown["missing"], unknown["masked"], unknown["sections"]) == (True, True, [])
        for record_id in others:
            assert get(client, sheet(record_id)) == unknown | {"id": record_id}, record_id
        for record_id in hers:
            assert "missing" not in get(client, sheet(record_id)), record_id


def test_ma396_where_nobody_shares_the_page_is_empty_and_every_sheet_is_missing() -> None:
    world = sharing(v5(), "nobody")
    with asking(world.app(), GUEST) as client:
        page = get(client, PAGE)
        assert (page["empty"], page["masked"], page["groups"]) == (True, True, [])
        assert all(get(client, sheet(r))["missing"] is True for r in world.assets())


def test_ma396_the_view_of_a_member_who_does_not_share_is_the_households() -> None:
    with asking(sharing(v5(), "mashu").app(), GUEST) as client:
        assert get(client, PAGE, view="akash") == get(client, PAGE)
        assert get(client, PAGE, view="mashu") != get(client, PAGE)


def test_ma396_the_split_names_only_the_members_with_something_on_the_page() -> None:
    """ "Mani, 0.0%" would say he owns nothing, when he only shares nothing."""

    def named(asker: str) -> list[object]:
        with asking(sharing(worlds()["accounts"], "mashu").app(), asker) as client:
            summary = cast("dict[str, dict[str, list[Doc]]]", get(client, PAGE)["summary"])
        return [m["label"] for m in summary["whose"]["members"]]

    assert named("akash") == ["Akash", "Mashu", "Mani"]
    assert named(GUEST) == ["Mashu"]


def test_ma396_the_mask_is_chosen_by_role_and_by_nothing_a_caller_sends() -> None:
    with asking(worlds()["v5"].app(), GUEST) as client:
        plain = get(client, PAGE)
        assert get(client, PAGE, masked="false", role="owner", admin="true") == plain
        assert client.get(PAGE, headers={"x-role": "owner", "x-dev-member": "akash"}).json() == plain


def test_ma396_a_hidden_amount_keeps_its_sign_and_hidden_units_have_none() -> None:
    with asking(worlds()["v5"].app(), GUEST) as client:
        seen = get(client, sheet("balanced"))
    assert str(seen["line"]).startswith(f"{DOTS} units \u00d7 £{DOTS}, the NAV at the ")

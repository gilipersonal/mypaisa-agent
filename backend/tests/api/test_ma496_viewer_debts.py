"""MA-496: what a viewer is sent of the drawings of Debts, and what is left of them with the amounts hidden. Debts are
shown to a viewer (Arun, 20 Dec 2026), so what they are drawn from is the admin's own; that none of it says what the
household owns is held by `test_viewer_assets.py`. The hidden form is `services/masking.py`'s (lesson 71 of
`.claude/rules/independent-review.md`: looking for amounts alone passes). Every name and figure is made up."""

import copy
from decimal import Decimal
from typing import cast

import pytest

from mypaisa_agent.api.schemas.debt_drawn import debt_drawn_out, debts_drawn_out
from mypaisa_agent.api.schemas.wealth import Wire
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.services.masking import mask_debt, mask_document
from mypaisa_agent.wealth.debts_page import compose_debt_page, compose_debts_page
from tests.accounts import Accounts
from tests.debt_worlds import CARDS, CASES, PAYOFFS, WORLDS
from tests.golden.seeded import asking
from tests.golden.test_debt_drawn_golden import DEBTS, composed
from tests.viewer import GUEST, Doc, Json, World, get, leaves, moved, scaled, sharing, worlds

PAGE = "/v1/debts"
MADE_UP = {"cases": CASES, "cards": CARDS, "payoffs": PAYOFFS}


def debts_of(world: World, who: str, ids: tuple[str, ...]) -> dict[str, Json]:
    """Everything the two routes send of a household's debts."""
    with asking(world.app(), who) as client:
        pages = {f"{view} {ccy}": get(client, PAGE, view=view, currency=ccy) for view, ccy in SEEN}
        return {**pages, **{i: get(client, f"{PAGE}/{i}") for i in ids}}


SEEN = ((HOUSEHOLD_VIEW, "GBP"), (HOUSEHOLD_VIEW, "INR"), ("akash", "GBP"), ("mashu", "EUR"))


def test_ma496_a_viewer_is_sent_what_debts_are_drawn_from_as_an_admin_is() -> None:
    admin, viewer = (debts_of(worlds()["v5"], who, DEBTS) for who in ("akash", GUEST))
    for name, doc in admin.items():
        drawn = cast("Doc", doc)["drawn"]
        assert drawn, name
        assert cast("Doc", viewer[name])["drawn"] == drawn, name


@pytest.mark.parametrize("name", composed())
def test_ma496_no_word_of_a_drawing_is_taken_for_an_account_number(name: str) -> None:
    """MA-499 looks through every word a viewer is sent for one, and a year, a day and a figure are none."""
    doc = composed()[name]
    assert doc.drawn is not None
    assert mask_debt(doc, frozenset({"112233445566"})).drawn == doc.drawn


@pytest.mark.parametrize(
    ("who", "shares", "opens"),
    [
        ("akash", (), {"home", "flat_jaipur"}),
        ("mashu", (), {"home", "flat_jaipur"}),
        (GUEST, (), set[str]()),
        (GUEST, ("mashu",), {"home"}),
        (GUEST, ("akash",), {"home", "flat_jaipur"}),
    ],
    ids=["an admin", "a member", "nobody shares", "one shares", "another shares"],
)
def test_ma505_qa_d7_a_loan_leads_to_the_home_it_is_on_only_for_a_reader_who_can_open_it(
    who: str, shares: tuple[str, ...], opens: set[str]
) -> None:
    """The home is Mashu's and Akash's, the flat Akash's alone. Everyone is told its name, as they always were; its id,
    which is where a press leads, goes only where `GET /v1/assets` opens it, so nobody is led to Not found."""
    held = WORLDS["cases"]()
    world = World("cases", held.store, held.clock)
    world = sharing(world, *shares) if shares else world
    on = {"interest_only": ("Home, Reading", "home"), "pre_emi": ("Flat, Jaipur", "flat_jaipur"), "nothing_known": None}
    with asking(world.app(), who) as client:
        for debt, home in on.items():
            drawn = cast("Doc", get(client, f"{PAGE}/{debt}")["drawn"])
            name, asset = home or (None, None)
            assert drawn.get("on") == name, debt
            assert drawn.get("onId") == (asset if asset in opens else None), debt
            if asset is not None:
                assert bool(get(client, f"/v1/assets/{asset}").get("missing")) == ("onId" not in drawn), debt


def hidden(held: Accounts, ids: tuple[str, ...]) -> dict[str, Json]:
    """What the page and each debt are drawn from with the amounts hidden, as they are sent."""
    reader, a = held.read()
    page = compose_debts_page(a, reader, HOUSEHOLD_VIEW, "GBP").drawn
    sheets = {i: compose_debt_page(a, reader, i, "GBP").drawn for i in ids}
    assert page is not None
    out: dict[str, Json] = {"page": wire(debts_drawn_out(mask_document(page)))}
    return out | {i: wire(debt_drawn_out(mask_document(drawn))) for i, drawn in sheets.items() if drawn is not None}


def wire(out: Wire | None) -> Json:
    assert out is not None
    return out.model_dump(mode="json", by_alias=True, exclude_none=True)


@pytest.mark.parametrize(
    ("name", "by"),
    [("cases", Decimal("0.5")), ("cases", Decimal("2.5")), ("cards", Decimal("0.5")), ("cards", Decimal(3))],
)
def test_ma496_with_the_amounts_hidden_nothing_says_how_much_is_owed(name: str, by: Decimal) -> None:
    """The same debts, every one of them `by` times as large and paid `by` times as fast, end in the same months: so
    nothing at all of the hidden form may move, and no length, share or figure is left in it but an owner's part.

    The loans go up two and a half times and not three: what is left under one pound is cleared with the payment before
    it (`wealth/loans.py`), and the 39 pence `payoff_sooner` ends on would be more than a pound at three, and take one
    payment more. That month is the loan's own terms, as every date a hidden page shows is."""
    ids = tuple(MADE_UP[name])
    once = WORLDS[name]()
    # The household is kept between tests, so the other one is a copy: the two must never be one and the same.
    other_size = copy.deepcopy(once)
    other_size.store = scaled(World(name, once.store, once.clock), by, only=ids).store
    before, after = hidden(once, ids), hidden(other_size, ids)
    assert set(before) == {"page", *ids}
    assert moved(before, after) == {}
    amounts = {value for path, value in leaves(before) if path.endswith(".amount")}
    assert amounts == {"0"}
    lengths = {path.rsplit(".", 1)[-1] for path, value in leaves(before) if isinstance(value, float) and value}
    assert lengths <= {"part"}
    seen, other = (
        wire(debts_drawn_out(compose_debts_page(a, reader, HOUSEHOLD_VIEW, "GBP").drawn))
        for reader, a in (once.read(), other_size.read())
    )
    assert moved(seen, other), "the check above is not blind: with the amounts shown, the two households differ"

"""MA-469 (option 1c, board Web v5 · Visual assets 1c): the money trail of one asset, of a kind and of everything
owned. The household is household-v5 (made up) and the made-up accounts of `tests/accounts.py`."""

import random
from datetime import date
from decimal import Decimal
from typing import cast

import pytest

from mypaisa_agent.domain.assets import (
    AssetFilters,
    AssetsPage,
    Bit,
    ListRow,
    RowPic,
    SheetTrail,
    Trail,
    TrailStep,
    TrailWay,
    WhatIf,
)
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.services.masking import mask_document
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.assets import compose_assets
from mypaisa_agent.wealth.rounding import WIDE
from mypaisa_agent.wealth.trail import Counted, Moved, kind_bars, moved_at, row_gain, settle
from tests.accounts import Accounts, account, paid
from tests.unit.test_wealth_accounts import A_SIGN, plain, said, walk
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, event, gbp, read, with_history

TAKES = frozenset({"out", "fee", "down"})


def trail_of(record_id: str, currency: Currency = "GBP", member: str = "akash") -> SheetTrail:
    reader, a = read(member)
    found = compose_asset(a, reader, record_id, currency).trail
    assert found is not None
    return found


def account_trail(held: Accounts, record_id: str = "x") -> SheetTrail:
    reader, a = held.read()
    found = compose_asset(a, reader, record_id, "GBP").trail
    assert found is not None
    return found


def page(view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP", filters: AssetFilters | None = None) -> AssetsPage:
    reader, a = read("akash")
    return compose_assets(a, reader, view, currency, filters or AssetFilters())


def told(t: SheetTrail | Trail) -> list[tuple[str, str, str]]:
    return [(s.way, s.label, said(s.fig)) for s in t.steps or ()]


def step(t: SheetTrail | Trail, way: TrailWay) -> TrailStep:
    (found,) = [s for s in t.steps or () if s.way == way]
    return found


def adds_up(steps: tuple[TrailStep, ...]) -> bool:
    """The steps before the last come to the last, exactly."""
    *before, now = steps
    total = sum((-s.fig.amount if s.way in TAKES else s.fig.amount for s in before), Decimal(0))
    return now.way == "now" and total == now.fig.amount


# ---------- one asset ----------


def test_ma469_ac1_an_account_counts_payments_withdrawals_and_fees_to_the_penny() -> None:
    held = account(
        "2026-01-05:900 2026-12-21:1185.40",
        "2026-01-01:1000 2026-03-01:500.25 2026-04-01:-200",
    )
    fee = paid("2026-05-01", "-12.35", note="Fee for the quarter")
    trail = account_trail(Accounts({"x": held}).add("x", fee))
    assert trail.title == "How it got here"
    assert told(trail) == [
        ("in", "Put in", "1500.25 GBP"),
        ("out", "Withdrawn", "200 GBP"),
        ("fee", "Fees", "12.35 GBP"),
        ("down", "Fell", "102.50 GBP"),
        ("now", "Now", "1185.40 GBP"),
    ]
    assert adds_up(trail.steps or ())
    assert [plain(s.note) for s in trail.steps or ()] == [
        "2 payments",
        "once; 212.35 GBP with the fees",
        "1 fee, counted as withdrawn",
        "6.8% of what went in",
        "what is left after all of it",
    ]
    assert step(trail, "out").name == "Withdrawn to you"
    rows = step(trail, "in").rows
    assert [(r.title, r.note, said(r.fig), r.way) for r in rows] == [
        ("Payment", "Sun 1 Mar 2026", "500.25 GBP", "in"),
        ("Payment", "Thu 1 Jan 2026", "1000 GBP", "in"),
    ]
    assert [(r.title, said(r.fig)) for r in step(trail, "fee").rows] == [("Fee, withdrawn", "12.35 GBP")]


def test_ma469_ac1_a_home_shows_every_rise_and_every_fall_between_its_valuations() -> None:
    reader, a = read("akash")
    events = (
        event("home", 1, EventType.OPENING, date(2026, 4, 30), value=gbp("415000")),
        event("home", 2, EventType.VALUATION, date(2021, 6, 18), value=gbp("330000")),
        event("home", 3, EventType.VALUATION, date(2023, 6, 1), value=gbp("430000")),
        event("home", 4, EventType.VALUATION, date(2024, 6, 1), value=gbp("400000")),
    )
    trail = compose_asset(with_history(a, "home", events), reader, "home", "GBP").trail
    assert trail is not None
    assert told(trail) == [
        ("in", "Bought for", "330000 GBP"),
        ("up", "Rose", "115000 GBP"),
        ("down", "Fell", "30000 GBP"),
        ("now", "Now", "415000 GBP"),
    ]
    assert adds_up(trail.steps or ())
    assert [(r.note, said(r.fig), said(r.sub)) for r in step(trail, "up").rows] == [
        ("valued on Thu 30 Apr 2026", "15000 GBP", "415000 GBP"),
        ("valued on Thu 1 Jun 2023", "100000 GBP", "430000 GBP"),
    ]
    assert plain(step(trail, "down").note) == "every fall between two valuations"
    assert [r.title for r in step(trail, "now").rows] == ["Mortgage · Nationwide", "Equity"]


def test_ma469_ac1_a_monthly_payout_is_interest_that_was_paid_out_and_the_deposit_stays() -> None:
    trail = trail_of("mis_1")
    assert told(trail) == [
        ("in", "Put in", "825000 INR"),
        ("out", "Paid out", "100375 INR"),
        ("up", "Interest", "100375 INR"),
        ("now", "Now", "825000 INR"),
    ]
    assert len(step(trail, "out").rows) == 20
    assert plain(step(trail, "out").note) == "20 payouts"
    assert trail.what_if is None


def test_ma469_ac1_a_deposit_lists_each_quarter_of_interest() -> None:
    rows = step(trail_of("sbi_fd"), "up").rows
    assert [(r.title, r.note, said(r.fig), said(r.sub)) for r in rows] == [
        ("Interest added", "Thu 10 Sep 2026", "9033 INR", "517908 INR"),
        ("Interest added", "Wed 10 Jun 2026", "8875 INR", "508875 INR"),
    ]


@pytest.mark.parametrize(
    ("record_id", "text", "asks"),
    [
        ("property_1", "Only one figure", ["Say what it was bought for, and when"]),
        ("lic", "Only one figure", ["Say what was put in, and when"]),
        ("workplace_pension_1", "Its valuations are on record", ["Say what was put in, and when"]),
        ("nps_1", "Only one figure", ["Say what was put in, and when", "Send an older statement"]),
        ("pot", "A balance alone", ["Say the rate it pays"]),
    ],
)
def test_ma469_ac2_an_asset_that_does_not_say_what_went_in_never_claims_a_rise(
    record_id: str, text: str, asks: list[str]
) -> None:
    trail = trail_of(record_id)
    assert trail.steps is None
    assert trail.gap is not None
    assert trail.gap.text.startswith(text)
    assert [q.title for q in trail.gap.asks] == asks
    shown = trail_of(record_id, member="mashu").gap
    assert shown is not None
    assert (shown.asks, shown.lock) == ((), "An admin can send what is missing in the chat.")


def test_ma469_ac2_an_mis_with_no_opening_day_is_a_gap_and_a_closed_deposit_has_no_trail() -> None:
    reader, a = read("akash")
    mis = compose_asset(changed(a, "mis_1", attrs={"opened": None}), reader, "mis_1", "GBP").trail
    assert mis is not None
    assert mis.gap is not None
    assert compose_asset(a, reader, "kvp_1", "GBP").trail is None


def test_ma469_ac1_every_trail_of_the_household_adds_up() -> None:
    drawn = 0
    for record_id in asset_ids():
        reader, a = read("akash")
        trail = compose_asset(a, reader, record_id, "GBP").trail
        if trail is None or trail.steps is None:
            continue
        drawn += 1
        assert adds_up(trail.steps), record_id
        assert all(s.fig.amount >= 0 for s in trail.steps), record_id
        assert all(s.rows for s in trail.steps), record_id
    assert drawn > 40


# ---------- a kind, and everything ----------


@pytest.mark.parametrize("currency", ["GBP", "INR", "USD", "EUR"])
@pytest.mark.parametrize("view", [HOUSEHOLD_VIEW, "akash", "mashu", "mani"])
def test_ma469_ac3_the_kinds_and_the_page_add_up_to_their_totals(view: str, currency: Currency) -> None:
    doc = page(view, currency)
    assert doc.trail is not None
    assert adds_up(doc.trail.steps)
    assert doc.trail.steps[-1].fig.amount == sum(g.total.amount for g in doc.groups)
    for g in doc.groups:
        assert g.bar is not None
        assert 0 <= g.bar.kept + g.bar.up + g.bar.down + g.bar.rest <= Decimal("1.0000001")
        if g.trail is not None:
            assert adds_up(g.trail.steps), g.id
            assert g.trail.steps[-1].fig == g.total
    for way in ("in", "out", "fee", "up", "down"):
        kinds = sum(s.fig.amount for g in doc.groups if g.trail for s in g.trail.steps if s.way == way)
        assert kinds == sum(s.fig.amount for s in doc.trail.steps if s.way == way)


def test_ma469_ac3_what_the_page_says_and_a_joint_home_counts_by_its_share() -> None:
    doc = page()
    assert doc.trail is not None
    assert plain(doc.trail.title) == "How what we own got to 1178527 GBP"
    assert doc.trail.aside == "at today\u2019s exchange rate"
    kinds = {g.id: g for g in doc.groups}
    assert (kinds["pensions"].trail, kinds["cash"].trail) == (None, None)  # nothing says what went in
    assert kinds["property"].trail is not None
    assert plain(kinds["property"].trail.title).startswith("How property got to ")
    whole, part = row(doc, "home"), row(page("akash"), "home")
    assert [(p.way, p.fig.amount) for p in whole.moved or ()] == [("in", 330000), ("up", 85000)]
    assert [(p.way, p.fig.amount) for p in part.moved or ()] == [("in", 165000), ("up", 42500)]
    assert whole.gain == part.gain
    assert whole.gain is not None
    assert (whole.gain.up, whole.gain.pct) == (True, "25.8%")


def row(doc: AssetsPage, record_id: str) -> ListRow:
    (found,) = [r for g in doc.groups for r in g.rows if r.id == record_id]
    return found


def pic(record_id: str) -> RowPic:
    found = row(page(), record_id).pic
    assert found is not None
    return found


@pytest.mark.parametrize(
    ("record_id", "kind"),
    [
        ("home", "house"),
        ("property_under_construction_1", "floors"),
        ("sbi_fd", "steps"),
        ("mis_1", "months"),
        ("share_2", "block"),
        ("workplace_pension_1", "pension"),
        ("lic", "policy"),
        ("pot", "cash"),
        ("nasdaq", "one"),
    ],
)
def test_ma469_ac4_each_kind_has_its_own_small_picture(record_id: str, kind: str) -> None:
    assert pic(record_id).kind == kind


def test_ma469_ac4_a_small_picture_draws_only_what_is_on_record() -> None:
    assert (round(pic("home").share or 0, 4), pic("property_2").share) == (Decimal("0.5375"), 0)
    assert pic("mis_1").share == WIDE.divide(Decimal(20), Decimal(60))
    assert (pic("share_2").up, pic("sbi_fd").up, pic("saver").up) == (True, True, False)
    reader, a = Accounts().read()
    accounts = compose_assets(a, reader, HOUSEHOLD_VIEW, "GBP", AssetFilters())
    isa = row(accounts, "isa").pic
    assert isa is not None
    assert isa.points is not None
    assert (isa.kind, isa.up, len(isa.points), isa.points[-1]) == ("account", True, 16, 1)
    assert isa.base is not None
    assert Decimal("0.8") < isa.base < 1
    assert {r.pic.kind for g in accounts.groups for r in g.rows if r.pic} <= {"account", "block", "one"}


def test_ma469_ac4_a_long_account_is_drawn_with_few_points_and_keeps_its_newest() -> None:
    days = " ".join(f"{2020 + m // 12}-{m % 12 + 1:02d}-05:{1000 + m * 10}" for m in range(80))
    reader, a = Accounts({"x": account(days, "2020-01-01:1000")}).read()
    found = row(compose_assets(a, reader, HOUSEHOLD_VIEW, "GBP", AssetFilters()), "x").pic
    assert found is not None
    points = found.points
    assert points is not None
    *older, newest = points
    assert len(older) < 24
    assert newest == 1


# ---------- the arithmetic ----------


def test_ma469_ac3_what_rounding_leaves_goes_to_the_largest_step_that_adds() -> None:
    rng = random.Random(469)  # noqa: S311 - a fixed seed, so a failure can be read again
    for _ in range(200):
        items: list[Counted] = []
        for _ in range(rng.randint(1, 12)):
            put, out, fee, up, down = (Decimal(rng.randint(0, 10**7)) / 1000 for _ in range(5))
            value = put - out - fee + up - down
            if value < 0:
                up, value = up - value, Decimal(0)
            ways = {"in": put, "out": out, "fee": fee, "up": up, "down": down}
            items.append(Counted(value, cast("dict[TrailWay, Decimal]", ways)))
        items.append(Counted(Decimal("12.6"), {"rest": Decimal("12.6")}))
        total = Decimal(round(sum(c.shown for c in items)))
        got = settle(items, total)
        assert got["in"] - got["out"] - got["fee"] + got["up"] - got["down"] + got["rest"] == total
        assert all(n >= 0 and n == n.to_integral_value() for n in got.values())


def test_ma469_ac3_a_bar_shows_a_loss_past_its_end_and_none_is_longer_than_the_longest() -> None:
    ways = cast("dict[TrailWay, Decimal]", dict.fromkeys(("in", "out", "fee", "up", "down", "rest"), Decimal(0)))
    fell: dict[TrailWay, Decimal] = {**ways, "in": Decimal(100), "down": Decimal(20)}
    held: dict[TrailWay, Decimal] = {**ways, "rest": Decimal(50)}
    lost, unknown = kind_bars(((fell, Decimal(80)), (held, Decimal(50))), "GBP")
    assert (lost.kept, lost.up, lost.down, lost.rest) == (Decimal("0.8"), 0, Decimal("0.2"), 0)
    assert (unknown.kept, unknown.rest, unknown.rose, unknown.fell) == (0, Decimal("0.5"), None, None)
    assert kind_bars([], "GBP") == ()


def test_ma469_ac1_a_gain_of_nothing_is_none_and_a_home_keeps_its_earlier_steps() -> None:
    flat = Moved(Decimal(100), Decimal(0), Decimal(0), Decimal(0), Decimal(0), Decimal(100))
    assert row_gain(flat) is None
    assert row_gain(None) is None
    home = Moved(*map(Decimal, (100, 0, 0, 30, 10, 120)), path=tuple(map(Decimal, (100, 90, 120))))
    fell = moved_at(home, Decimal(80))
    assert (fell.up, fell.down, fell.value, fell.path) == (0, 20, 80, (100, 90, 80))


# ---------- what if ----------


def what_if(t: SheetTrail) -> WhatIf:
    assert t.what_if is not None
    return t.what_if


def test_ma469_ac5_a_what_if_starts_at_the_record_and_draws_the_same_picture() -> None:
    for record_id in asset_ids():
        reader, a = read("akash")
        trail = compose_asset(a, reader, record_id, "GBP").trail
        if trail is None or trail.what_if is None:
            continue
        own = trail.what_if.stops[trail.what_if.at]
        for stop in trail.what_if.stops:
            assert (stop.now is None) == (own.now is None), record_id
        if trail.steps is None or own.now is None:
            assert trail.steps is None or own.now is not None, record_id
            continue
        held = {s.way: s.fig for s in trail.steps}
        assert (own.now, own.up, own.down) == (held["now"], held.get("up"), held.get("down")), record_id


def test_ma469_ac5_a_home_at_another_value_moves_its_equity_and_its_gain() -> None:
    wi = what_if(trail_of("home"))
    assert (wi.label, wi.at, wi.real, len(wi.stops)) == ("If it were valued at", 10, True, 21)
    low, high = wi.stops[0], wi.stops[-1]
    assert [said(s.say.fig) for s in (low, high)] == ["311000 GBP", "519000 GBP"]
    assert [(o.label, said(o.fig), o.up) for o in low.outs] == [
        ("Equity", "87920 GBP", None),
        ("Loss", "19000 GBP", False),
    ]
    assert (low.up, said(low.down)) == (None, "19000 GBP")


def test_ma469_ac5_a_price_a_rate_a_balance_and_ten_years() -> None:
    price = what_if(trail_of("share_2"))
    assert price.label == "If the price were"
    assert [o.label for o in price.stops[0].outs] == ["Worth", "Gain"]
    assert [o.label for o in what_if(trail_of("nasdaq")).stops[0].outs] == ["Worth"]
    rate = what_if(trail_of("sbi_fd"))
    assert [rate.stops[i].say.text for i in (0, rate.at)] == ["4.6%", "7.1%"]
    assert said(rate.stops[rate.at].outs[0].fig) == "617538 INR"
    pension = what_if(trail_of("workplace_pension_1"))
    assert (pension.real, pension.stops[pension.at].say.text) == (False, "5%")
    assert said(pension.stops[pension.at].outs[0].fig) == "104894 GBP"
    held = Accounts({"x": account("2026-12-21:1100", "2026-01-01:1000")})
    balance = what_if(account_trail(held))
    assert balance.label == "If the balance were"
    assert [(o.label, o.text) for o in balance.stops[balance.at].outs] == [("Gain", None), ("Of what went in", "10.0%")]


def test_ma469_ac5_a_cash_account_with_a_rate_says_a_years_interest_and_low_rates_stop_above_nothing() -> None:
    reader, a = read("akash")
    pot = compose_asset(changed(a, "pot", attrs={"rate": Decimal("4.2")}), reader, "pot", "GBP").trail
    assert pot is not None
    wi = what_if(pot)
    assert (wi.stops[wi.at].say.text, said(wi.stops[wi.at].outs[0].fig)) == ("4.2%", "8 GBP")
    assert [q.title for q in (pot.gap.asks if pot.gap else ())] == []
    low = compose_asset(changed(a, "sbi_fd", attrs={"rate": Decimal(1)}), reader, "sbi_fd", "GBP").trail
    assert low is not None
    assert [s.say.text for s in what_if(low).stops[:2]] == ["0.25%", "0.5%"]
    held = Accounts({"x": account("2026-12-21:0", "2026-01-01:1000 2026-06-01:-1000")})
    assert account_trail(held).what_if is None


# ---------- hide amounts ----------


def test_ma469_ac6_no_amount_is_in_a_string_and_a_masked_document_holds_none() -> None:
    reader, a = read("akash")
    trails: list[object] = [t for i in asset_ids() if (t := compose_asset(a, reader, i, "GBP").trail) is not None]
    doc = page()
    trails += [doc.trail, *(g.trail for g in doc.groups), *(g.bar for g in doc.groups)]
    for held in trails:
        for path, value in walk(held):
            assert not (isinstance(value, str) and A_SIGN.search(value)), f"{path}: {value}"
    masked = mask_document(doc)
    assert masked.trail is not None
    assert {s.fig.amount for s in masked.trail.steps} == {Decimal(0)}
    assert all(isinstance(b, Bit) and (b.fig is None or b.fig.amount == 0) for b in masked.trail.title)

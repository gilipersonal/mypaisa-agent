"""MA-217: one asset's sheet (`wealth/asset_sheet.py`), a port of `web/src/lib/stub/asset-sheet.ts` with 2c, read from
household-v5 as the seed writes it (the seed's own plan run into the in-memory fakes, then read as the service reads it:
`services/assets.py`'s `AssetsReader`). Every sheet the stub draws is covered: the fund, the deposit, the property, the
flat being built, the pension, cash, the priced holding and the rest; and the missing sheet. The words are the board's;
the parity goldens (`tests/golden/`) hold every sheet whole against the stub's."""

import asyncio
import re
from collections import Counter
from collections.abc import Iterator
from datetime import date, datetime, timedelta
from decimal import Decimal
from functools import cache

import pytest
from pydantic import BaseModel

from mypaisa_agent.api.schemas.assets import record_sheet_out
from mypaisa_agent.domain.asset_sheet import (
    AssetSheet,
    CalloutSection,
    ChartSection,
    EventsSection,
    FilesSection,
    MaturitySection,
    PayoutSection,
    PayoutsSection,
    SheetSection,
    SingleSection,
    StatsSection,
)
from mypaisa_agent.domain.assets import AssetFigures, Stat
from mypaisa_agent.domain.home import Holding, Reader
from mypaisa_agent.domain.kinds import EventType, Liquidity
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig, RecordEdit
from mypaisa_agent.domain.records import Event, EventSource, Owner, RecordStatus
from mypaisa_agent.services.assets import AssetsReader
from mypaisa_agent.wealth.asset_sheet import (
    asset_of,
    builder_of,
    compose_asset,
    count_word,
    lender_of,
    liquid_chip,
    lock_line,
    pct_of,
    term_words,
    time_to,
)
from mypaisa_agent.wealth.deposits import payout_days
from mypaisa_agent.wealth.parts import paise_fig
from mypaisa_agent.wealth.rounding import WIDE
from tests.fakes import FakeKinds, FakeMembers, FakeRates, FakeRecords, FakeSettings
from tests.golden.seeded import seeded
from tests.seedkit import PORTFOLIO

NOW = "2026-12-02"  # household-v5's day
CURRENCIES: tuple[Currency, ...] = ("GBP", "INR", "USD", "EUR")
AT = datetime(2026, 12, 2, 9, 0).astimezone()


@cache
def read(member_id: str = "akash") -> tuple[Reader, AssetFigures]:
    """household-v5 as the seed writes it, read for `member_id` as the service reads it."""
    store, clock = seeded()
    reader = AssetsReader(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=clock,
    )
    return asyncio.run(reader.read(Principal(portfolio_id=PORTFOLIO, member_id=member_id)))


def sheet(record_id: str, currency: Currency = "GBP", member_id: str = "akash") -> AssetSheet:
    reader, a = read(member_id)
    return compose_asset(a, reader, record_id, currency)


def holding(record_id: str) -> Holding:
    found = asset_of(read()[1], record_id)
    assert found is not None
    return found


def changed(
    a: AssetFigures, record_id: str, *, attrs: dict[str, object] | None = None, **record: object
) -> AssetFigures:
    """`a` with one record's view attributes changed (None removes one) and its record's fields replaced."""

    def change(x: Holding) -> Holding:
        if x.record.record_id != record_id:
            return x
        state = x.state
        if attrs is not None:
            merged = {k: v for k, v in {**state.attrs, **attrs}.items() if v is not None}
            state = state.model_copy(update={"attrs": merged})
        return x.model_copy(update={"state": state, "record": x.record.model_copy(update=record)})

    figures = a.figures.model_copy(update={"holdings": tuple(change(x) for x in a.figures.holdings)})
    return a.model_copy(update={"figures": figures, "others": tuple(change(x) for x in a.others)})


def with_history(a: AssetFigures, record_id: str, events: tuple[Event, ...]) -> AssetFigures:
    return a.model_copy(update={"history": {**a.history, record_id: events}})


def event(record_id: str, seq: int, kind: EventType, day: date, **payload: Money | str) -> Event:
    return Event(
        record_id=record_id,
        seq=seq,
        type=kind,
        effective_date=day,
        payload=dict(payload),
        source=EventSource.MIGRATION,
        actor="system:migration",
        recorded_at=AT,
    )


def gbp(amount: str) -> Money:
    return Money(amount=Decimal(amount), currency="GBP")


def sections(s: AssetSheet, kind: type[SheetSection]) -> list[SheetSection]:
    return [x for x in s.sections if isinstance(x, kind)]


def stats_of(s: AssetSheet, title: str | None = None) -> StatsSection:
    found = [x for x in s.sections if isinstance(x, StatsSection) and x.title == title]
    assert len(found) == 1
    return found[0]


def stat(section: StatsSection, stat_id: str) -> Stat:
    (found,) = [x for x in section.stats if x.id == stat_id]
    return found


def events_of(s: AssetSheet) -> EventsSection:
    (found,) = sections(s, EventsSection)
    assert isinstance(found, EventsSection)
    return found


def chart_of(s: AssetSheet) -> ChartSection:
    (found,) = sections(s, ChartSection)
    assert isinstance(found, ChartSection)
    return found


def figs(node: object) -> Iterator[Fig]:
    """Every amount in a sheet, wherever it sits."""
    if isinstance(node, Fig):
        yield node
    elif isinstance(node, BaseModel):
        for name in type(node).model_fields:
            yield from figs(getattr(node, name))
    elif isinstance(node, tuple):
        parts: tuple[object, ...] = node  # pyright: ignore[reportUnknownVariableType] - a sheet's tuples hold its parts
        for item in parts:
            yield from figs(item)


def asset_ids() -> list[str]:
    _, a = read()
    return [x.record.record_id for x in (*a.figures.holdings, *a.others) if x.spec.side.value == "asset"]


# ---------- which sheet, and every one of them ----------


def test_ma217_ac2_each_asset_is_drawn_by_its_kinds_sheet_in_the_stubs_order() -> None:
    assert Counter(builder_of(holding(i)) for i in asset_ids()) == {
        "other": 35,
        "holding": 26,
        "cash": 17,
        "pension": 5,
        "property": 4,
        "building": 1,
        "deposit": 1,
        "fund": 1,
        "mis": 3,  # MA-450: household-v5's three MIS have their own sheet
    }
    expected = {
        "ppfas": "fund",
        "sbi_fd": "deposit",
        "home": "property",
        "property_under_construction_1": "building",
        "workplace_pension_1": "pension",
        "sipp_asha": "pension",
        "savings_account_1": "cash",
        "cash_1": "cash",
        "nasdaq": "holding",
        "balanced": "holding",
        "share_2": "holding",
        "lic": "other",
        "mutual_fund_1": "other",
        "fixed_deposit_1": "other",
        "mis_1": "mis",
    }
    assert {i: builder_of(holding(i)) for i in expected} == expected


@pytest.mark.parametrize("currency", CURRENCIES)
def test_ma217_ac5_every_asset_answers_its_sheet_with_whole_figures(currency: Currency) -> None:
    ids = asset_ids()
    assert len(ids) == 93  # 87 open and 6 matured
    for record_id in ids:
        s = sheet(record_id, currency)
        x = holding(record_id)
        assert not s.missing
        assert s.value == Fig(amount=x.state.value.amount.quantize(Decimal(1)), currency=x.record.ccy)
        assert (s.alt is None) == (x.record.ccy == currency)
        assert s.ask == f"Ask about {s.title}"
        assert s.update == f"Update {s.title}"
        assert s.sections
        assert s.over.startswith(f"{s.over.split(' · ')[0]} · ")
        for f in figs(s):
            # A price or a NAV has its pence or paise; every other figure is whole.
            assert f.amount.as_tuple().exponent in {0, -2}
        priced = [st.fig for sec in sections(s, StatsSection) if isinstance(sec, StatsSection) for st in sec.stats]
        exact = [f for f in figs(s) if f.amount.as_tuple().exponent == -2]
        if x.record.kind != "mis":  # MA-450: an MIS payout keeps its paise, and its totals and shares with it
            # only the price or NAV stat is to the penny, what went in and out in the XIRR's working (MA-462), and the
            # money trail's steps, which add up as recorded (MA-469)
            worked = [*(figs(s.xirr.working) if s.xirr else ()), *figs(s.trail)]
            assert all(f in priced or f in worked for f in exact)


def test_ma217_ac2_an_id_with_no_asset_is_the_missing_sheet() -> None:
    for record_id in ("no_such_record", "hdfc"):  # nothing there, and a debt
        s = sheet(record_id, "INR")
        assert s.missing
        assert s.title == "Not found"
        assert s.sub == ""  # Q3: never "Illustrative figures"
        assert s.value == Fig(amount=Decimal(0), currency="INR")
        assert (s.chips, s.sections, s.xirr, s.lock, s.ask, s.update) == ((), (), None, None, "", "")
        assert s.admin
    assert not sheet("no_such_record", member_id="mashu").admin


def test_ma217_ac4_only_a_record_that_takes_an_xirr_wears_the_chip() -> None:
    wears = {i for i in asset_ids() if sheet(i).xirr is not None}
    for i in ("ppfas", "workplace_pension_1", "nasdaq", "mutual_fund_1", "ppf"):
        assert i in wears
    for i in ("nps_1", "sipp_asha"):
        assert i not in wears  # MA-471: a pension with one value shows no yearly growth, not the default's
    for i in ("home", "property_under_construction_1", "sbi_fd", "lic", "savings_account_1", "fixed_deposit_1"):
        assert i not in wears  # Q4 a: a property's CAGR and a deposit's terms carry only their method


def test_ma217_ac4_a_member_who_is_not_an_admin_reads_the_lock_and_no_pencil() -> None:
    s = sheet("home", member_id="mashu")
    assert not s.admin
    assert s.lock == "Only an admin corrects a figure; Akash is one. Ask about any figure in the chat."
    assert s.value_edit is None
    assert stats_of(s, "The property").aside == "as recorded"
    assert all(x.edit is None for x in stats_of(s, "The property").stats)
    admin = sheet("home")
    assert admin.lock is None
    assert admin.value_edit is not None
    assert stats_of(admin, "The property").aside == "tap a figure to correct it"


def test_ma217_ac4_who_to_ask_when_there_are_two_admins_or_none() -> None:
    reader, a = read()
    h = a.figures
    two = h.model_copy(update={"members": tuple(m.model_copy(update={"role": Role.ADMIN}) for m in h.members[:2])})
    assert lock_line(two) == "Only an admin corrects a figure; Akash and Mashu are. Ask about any figure in the chat."
    none = a.model_copy(
        update={"figures": h.model_copy(update={"members": (Member(member_id="x", role=Role.MEMBER),)})}
    )
    fund = compose_asset(none, reader, "ppfas", "GBP")
    assert events_of(fund).rows[1].note == "went through, An admin said so"
    (ask,) = sections(compose_asset(none, reader, "saver", "GBP"), CalloutSection)
    assert isinstance(ask, CalloutSection)
    assert "MyPaisa asks an admin on the day" in ask.text


# ---------- a fund on a SIP ----------


def test_ma217_ac9_the_fund_grows_its_own_dated_flows_at_their_xirr() -> None:
    s = sheet("ppfas")
    assert s.title == "Parag Parikh Flexi Cap"
    assert s.sub == "Direct Growth · MF folio · CAMS"
    assert s.over == "Mutual fund · India · Mashu\u2019s"
    assert s.line == "6,437.512 units \u00d7 ₹87.30, the NAV at the Fri 23 Oct close."  # S15: the figure day's close
    assert s.secret == "6,437.512"  # noqa: S105 - the units a privacy screen hides, not a password
    assert [c.text for c in s.chips] == ["Liquid", "SIP ₹10,000 on the 10th"]
    assert s.chips[1].hidden == "SIP on the 10th"
    assert s.xirr is not None
    assert s.xirr.text == "XIRR 10.7% · From pay-ins"
    assert [x.kind for x in s.sections] == ["chart", "stats", "events", "details", "files"]  # no working section (2c)

    chart = chart_of(s).chart
    assert len(chart.value) == 46
    # Each SIP grown at the XIRR they solve to ends at the value on record: the rate is what makes them meet.
    assert abs(chart.value[-1][1] - WIDE.divide(Decimal(561_995), Decimal(600_000))) < Decimal("1E-15")
    assert chart.dashed is not None
    assert chart.dashed[-1] == (Decimal(1), WIDE.divide(Decimal(460_000), Decimal(600_000)))
    assert [t.label for t in chart.ys] == ["₹2 lakh", "₹4 lakh", "₹6 lakh"]
    assert [t.label for t in chart.xs] == ["Jan 2023", "2024", "2025", "2026", "Oct"]
    assert [x.text for x in chart.legend] == ["Value, each SIP grown at its XIRR", "Paid in, ₹10,000 a month"]

    stats = stats_of(s)
    assert stats.cols == 3
    assert [x.id for x in stats.stats] == ["paid", "gain", "head"]  # the XIRR stat went (S5)
    assert stat(stats, "paid").note == "46 SIPs since Jan 2023"
    assert stat(stats, "gain").note == "▲ 22.2% on what went in"
    assert stat(stats, "head").label == "In pounds"
    assert stat(stats, "head").note == "paid in £4,175"

    events = events_of(s)
    assert events.aside == "46 SIPs so far"
    every = events.history
    assert every is not None
    assert (every.open, every.title, sum(len(y.rows) for y in every.years)) == ("Show all 46 SIPs", "Every SIP", 46)
    assert [y.label for y in every.years] == ["2026", "2025", "2024", "2023"]
    assert [(e.id, e.title, e.note) for e in events.rows] == [
        ("next", "Next: Thu 10 Dec", "MyPaisa asks an admin whether it went through"),
        ("sip-1", "SIP · Sat 10 Oct 2026", "went through, Akash said so"),
        ("sip-2", "SIP · Thu 10 Sep 2026", "went through"),
        ("first", "First SIP · Tue 10 Jan 2023", "46 in all, ₹10,000 each"),
    ]
    (files,) = sections(s, FilesSection)
    assert isinstance(files, FilesSection)
    assert files.rows == ()  # S6: the made-up statement went


def payment_signs(s: AssetSheet) -> tuple[dict[tuple[str, Decimal], str | None], dict[tuple[str, Decimal], str | None]]:
    """The sign of each payment by its day and its amount: as Events says it on the page, and as its full list does."""
    e = events_of(s)
    assert e.history is not None
    whole = {(x.on or x.day, x.fig.amount): x.fig.pre for y in e.history.years for x in y.rows}
    shown = {(x.title.rpartition(" · ")[2], x.fig.amount): x.fig.pre for x in e.rows if x.fig is not None}
    return shown, whole


def test_ma501_qa_a7_a_payment_has_one_sign_on_the_page_and_in_its_full_list() -> None:
    """A SIP was taken away on the page and added in the list of every SIP."""
    sheets = [sheet(i) for i in asset_ids()]
    listed = [s for s in sheets if any(isinstance(x, EventsSection) and x.history for x in s.sections)]
    assert {s.id for s in listed} == {"ppfas", "mis_1", "mis_2", "mis_3"}
    for s in listed:
        shown, whole = payment_signs(s)
        both = shown.keys() & whole.keys()
        assert len(both) >= 3, s.id
        assert {k: shown[k] for k in both} == {k: whole[k] for k in both}, s.id
    sips = {x.id: x.fig.pre for x in events_of(sheet("ppfas")).rows if x.fig is not None}
    assert sips == {"next": None, "sip-1": "+", "sip-2": "+", "first": "+"}


def test_ma217_ac9_the_funds_stats_in_its_own_money_or_another() -> None:
    assert [x.id for x in stats_of(sheet("ppfas", "INR")).stats] == ["paid", "gain"]
    assert stats_of(sheet("ppfas", "INR")).cols == 2
    assert stat(stats_of(sheet("ppfas", "EUR")), "head").label == "In euros"


def test_ma217_ac2_a_fund_with_no_dated_flow_is_one_value_on_record() -> None:
    reader, a = read()
    opening = a.history["ppfas"][0]
    s = compose_asset(with_history(a, "ppfas", (opening,)), reader, "ppfas", "GBP")
    assert isinstance(s.sections[0], SingleSection)
    assert stat(stats_of(s), "paid").note == "as recorded"
    events = events_of(s)
    assert [e.id for e in events.rows] == ["next"]
    assert events.history is None
    assert events.aside == "0 SIPs so far"
    assert s.xirr is not None
    assert s.xirr.method == "default"


def test_ma217_ac2_a_fund_with_no_invested_figure_counts_its_flows() -> None:
    reader, a = read()
    s = compose_asset(changed(a, "ppfas", attrs={"invested": None}), reader, "ppfas", "GBP")
    assert stat(stats_of(s), "paid").fig == Fig(amount=Decimal(460_000), currency="INR")


def test_ma217_ac2_a_fund_with_no_nav_keeps_its_own_line_and_hides_its_units() -> None:
    reader, a = read()
    s = compose_asset(changed(a, "ppfas", attrs={"nav": None}), reader, "ppfas", "GBP")
    assert s.line is None
    assert s.secret == "6,437.512"  # noqa: S105 - the units a privacy screen hides, not a password


def test_ma217_ac2_a_funds_next_sip_is_this_month_or_the_next() -> None:
    reader, a = read()
    later = changed(a, "ppfas", attrs={"sip_day": Decimal(28)})
    assert events_of(compose_asset(later, reader, "ppfas", "GBP")).rows[0].title == "Next: Mon 28 Dec"
    earlier = changed(a, "ppfas", attrs={"sip_day": Decimal(1)})
    assert events_of(compose_asset(earlier, reader, "ppfas", "GBP")).rows[0].title == "Next: Fri 1 Jan"


# ---------- a fixed deposit ----------


def test_ma217_ac2_the_deposit_steps_each_quarter_to_its_maturity_value() -> None:
    s = sheet("sbi_fd")
    assert s.line == (
        "₹5,00,000 at 7.1%, compounded each quarter since Tue 10 Mar 2026. Interest was last added on Thu 10 Sep."
    )
    assert [c.text for c in s.chips] == ["Locked until Sat 10 Mar 2029"]
    chart = chart_of(s).chart
    assert chart.steps is True
    assert len(chart.value) == 13  # the principal and twelve quarters
    assert [(d.amount, d.pre, d.below) for d in chart.dots] == [
        (Fig(amount=Decimal(517_908), currency="INR"), "Now ", True),
        (Fig(amount=Decimal(617_538), currency="INR"), None, None),
    ]
    assert [t.label for t in chart.xs] == ["Mar 2026", "Mar 2027", "Mar 2028", "Mar 2029"]

    figures = stats_of(s)
    assert stat(figures, "at").note == "£5,605 at today\u2019s rate"
    assert stat(figures, "interest").fig == Fig(amount=Decimal(117_538), currency="INR")
    assert stat(figures, "matures").note == "3 years from opening"
    assert stat(stats_of(sheet("sbi_fd", "INR")), "at").note == "the engine\u2019s"

    terms = stats_of(s, "Terms")
    assert [(x.id, x.text) for x in terms.stats] == [
        ("principal", None),
        ("rate", "7.1%"),
        ("opened", "10 Mar 2026"),
        ("term", "3 years"),
    ]
    rate = stat(terms, "rate").edit
    assert rate is not None
    assert (rate.current, rate.unit) == ("7.1", "%")
    assert all(x.edit is None for x in stats_of(sheet("sbi_fd", member_id="mashu"), "Terms").stats)

    events = events_of(s)
    assert [(e.title, e.note) for e in events.rows] == [
        ("Interest added · Thu 10 Sep 2026", "second quarter"),
        ("Interest added · Wed 10 Jun 2026", "first quarter"),
        ("Opened · Tue 10 Mar 2026", "for 3 years at 7.1%"),
    ]
    assert events.foot == "Next interest: Thu 10 Dec 2026."
    (ask,) = sections(s, CalloutSection)
    assert isinstance(ask, CalloutSection)
    assert "MyPaisa asks Akash on the day, Sat 10 Mar 2029" in ask.text


def test_ma217_ac2_a_deposit_past_its_fourth_quarter_or_its_end() -> None:
    reader, a = read()
    long_ago = changed(a, "sbi_fd", attrs={"opened": "2024-03-10", "maturity_date": "2026-09-10", "at_maturity": None})
    s = compose_asset(long_ago, reader, "sbi_fd", "GBP")
    events = events_of(s)
    notes = [e.note for e in events.rows]
    assert notes[:6] == ["a quarter"] * 6  # the tenth to the fifth, newest first
    assert notes[6:] == [
        "fourth quarter",
        "third quarter",
        "second quarter",
        "first quarter",
        "for 3 years at 7.1%",
    ]  # 30 months: 2.5 years, a half up
    assert events.foot is None  # nothing left to add


# ---------- a property ----------


def test_ma217_ac2_a_home_its_mortgage_its_halves_and_its_next_valuation() -> None:
    s = sheet("home")
    assert s.sub == "Valued Thu 30 Apr"
    assert s.value_note == "valued Thu 30 Apr"
    assert [c.text for c in s.chips] == ["Locked", "Valuation due Sun 6 Dec"]
    stats = stats_of(s, "The property")
    assert [x.id for x in stats.stats] == ["bought", "gain", "mortgage", "equity", "half", "valued"]
    assert stat(stats, "gain").note == "▲ 25.8% on the price"
    assert stat(stats, "mortgage").label == "Mortgage on it"
    assert stat(stats, "mortgage").note == "Nationwide, joint"  # the board's link by id (S9)
    assert stat(stats, "half").note == "Akash\u2019s and Mashu\u2019s"
    assert stat(stats, "valued").note == "due again Sun 6 Dec"
    assert [(e.id, e.note) for e in events_of(s).rows] == [
        ("checkin", "Is £415,000 still about right? Not answered yet"),
        ("valued", "Akash, in the chat"),
        ("bought", "Akash and Mashu, half each"),
    ]
    chart = chart_of(s).chart
    assert chart.steps is False
    assert [t.label for t in chart.ys] == ["£400k"]
    assert [t.label for t in chart.xs] == ["Jun 2021", "2024", "Dec 2026"]


def test_ma217_ac2_a_property_overdue_its_loan_and_one_bought_unrecorded() -> None:
    pune = sheet("pune")
    assert [c.text for c in pune.chips] == ["Locked", "Valuation overdue since 15 Jul"]
    stats = stats_of(pune, "The property")
    assert stat(stats, "mortgage").label == "Loan on it"
    assert stat(stats, "mortgage").note == "HDFC, Akash\u2019s"
    assert stat(stats, "valued").note == "overdue since Wed 15 Jul"
    tattvam = stats_of(sheet("property_1"), "The property")
    assert stat(tattvam, "mortgage").note == "SBI, Akash\u2019s"
    assert stat(tattvam, "valued").label == "On record since"  # MA-493: nobody gave the day it was valued
    assert stat(tattvam, "valued").note == "when it was valued is not on record"
    assert stat(stats_of(sheet("property_2"), "The property"), "mortgage").note == "none on record"


def no_price(a: AssetFigures, record_id: str, **attrs: object) -> AssetFigures:
    """`a` with the record's purchase taken off (no `bought_for`, no `bought_on`) and `attrs` set."""
    return changed(a, record_id, attrs={"bought_for": None, "bought_on": None, **attrs})


def test_ma445_item1_a_property_with_one_valuation_today_and_no_price_shows_one_value_and_no_bought() -> None:
    reader, a = read()
    today = a.figures.today.isoformat()
    s = compose_asset(no_price(a, "property_1", valued=today), reader, "property_1", "INR")
    assert [x.kind for x in s.sections] == ["single", "stats", "events", "details"]
    (one,) = sections(s, SingleSection)
    assert isinstance(one, SingleSection)
    assert one.title == "One value on record"
    stats = stats_of(s, "The property")
    # No price is made up from the value: no Bought, no Gain on paper; the loan, equity, shares and last valued stay.
    assert [x.id for x in stats.stats] == ["mortgage", "equity", "half", "valued"]
    assert stat(stats, "mortgage").note == "SBI, Akash\u2019s"
    assert stat(stats, "valued").note == "the one valuation on record"
    assert [r.id for r in events_of(s).rows] == ["valued"]
    assert "Bought" not in s.model_dump_json()
    assert all(f.pre != "▲ " for f in figs(s))


def test_ma445_item1_household_v5s_undated_flats_with_no_price_show_one_value() -> None:
    for record_id in ("property_1", "property_2"):
        for currency in ("GBP", "INR"):
            s = sheet(record_id, currency)
            assert [x.kind for x in s.sections] == ["single", "stats", "events", "details"], (record_id, currency)
            assert {"bought", "gain"}.isdisjoint(x.id for x in stats_of(s, "The property").stats)


def test_ma445_item1_a_purchase_and_a_valuation_on_one_day_are_one_point_but_the_price_stays() -> None:
    reader, a = read()
    bought_on = holding("home").state.attrs["bought_on"]
    s = compose_asset(changed(a, "home", attrs={"valued": bought_on}), reader, "home", "GBP")
    assert [x.kind for x in s.sections] == ["single", "stats", "events", "details"]
    assert [x.id for x in stats_of(s, "The property").stats][:2] == ["bought", "gain"]
    assert [r.id for r in events_of(s).rows] == ["checkin", "valued", "bought"]


def test_ma445_item1_a_price_with_no_valuation_day_is_one_point() -> None:
    reader, a = read()
    bare = with_history(changed(a, "home", attrs={"valued": None}), "home", a.history["home"][:1])  # no valuation's day
    s = compose_asset(bare, reader, "home", "GBP")
    assert s.sections[0].kind == "single"


def test_ma445_item1_a_purchase_and_a_valuation_on_two_days_still_draw_the_chart() -> None:
    assert sheet("home").sections[0].kind == "chart"
    assert sheet("pune").sections[0].kind == "chart"


def test_ma217_ac2_a_property_below_its_price_shows_the_loss() -> None:
    reader, a = read()
    s = compose_asset(changed(a, "home", attrs={"bought_for": gbp("500000")}), reader, "home", "GBP")
    gain = stat(stats_of(s, "The property"), "gain")
    assert gain.up is False
    assert gain.label == "Loss on paper"
    assert gain.fig == Fig(amount=Decimal(85_000), currency="GBP", pre="▼ ")  # MA-493: the arrow says it, no minus
    assert gain.note == "▼ 17.0% on the price"


# ---------- a flat being built ----------


FLAT = "property_under_construction_1"
PAID_WORDS = ("paid so far", "Paid so far", "Still to pay", "still to pay", "paid towards the price", "Possession")


def words_of(s: AssetSheet) -> str:
    """Every word the sheet says, as one text: its head, chips and sections."""
    return s.model_dump_json()


def test_ma444_a_flat_being_built_shows_its_valuation_dated_with_its_own_note() -> None:
    s = sheet(FLAT)
    assert s.value == Fig(amount=Decimal(3_413_684), currency="INR")  # household-v5's stored figure, the valuation
    assert s.value_note == "valued Wed 2 Dec 2026"
    assert s.line == (
        "Akash's valuation of the flat, an estimate. The money paid towards it is followed on the SBI loan."
    )
    assert s.sub == "Being built · handover 2029"
    # Q1 c: no payment schedule
    assert [x.kind for x in s.sections] == ["single", "stats", "events", "details", "files"]
    assert s.value_edit is None  # not corrected in place: Arun's question on MA-444


def test_ma445_item2_a_flat_being_built_has_events_after_its_stats_and_before_its_files() -> None:
    s = sheet(FLAT, "INR")
    kinds = [x.kind for x in s.sections]
    assert kinds.index("stats") < kinds.index("events") < kinds.index("files")
    events = events_of(s)
    assert (events.title, events.aside) == ("Events", "1 event")
    assert [(r.id, r.icon, r.title, r.note, r.fig) for r in events.rows] == [
        (
            "valued",
            "house",
            "Valuation · Wed 2 Dec 2026",
            "Akash, in the chat",
            Fig(amount=Decimal(3_413_684), currency="INR"),
        )
    ]


def test_ma445_item2_a_flat_being_built_builds_its_events_as_a_property_does() -> None:
    reader, a = read()
    inr = Money(amount=Decimal(6_500_000), currency="INR")
    attrs: dict[str, object] = {
        "valued": "2026-12-02",
        "valuation_due": "2100-01-04",
        "bought_on": "2019-07-01",
        "bought_for": inr,
    }
    flat = events_of(compose_asset(changed(a, FLAT, attrs=attrs), reader, FLAT, "INR"))
    house = events_of(compose_asset(changed(a, "property_1", attrs=attrs), reader, "property_1", "INR"))
    assert [r.id for r in flat.rows] == ["checkin", "valued", "bought"]
    # The same rows, each in the same words; only the value each asks about differs.
    assert [(r.id, r.icon, r.title) for r in flat.rows] == [(r.id, r.icon, r.title) for r in house.rows]
    assert flat.rows[-1] == house.rows[-1]
    assert flat.rows[-1].fig == Fig(amount=Decimal(6_500_000), currency="INR")
    assert "Is ₹34,13,684 still about right?" in (flat.rows[0].note or "")


def test_ma444_a_flat_being_built_says_nothing_of_what_is_paid_so_far() -> None:
    for currency in CURRENCIES:
        said = words_of(sheet(FLAT, currency))
        assert [w for w in PAID_WORDS if w in said] == [], currency
    assert all(x.id not in {"paid", "left"} for x in stats_of(sheet(FLAT), "The flat").stats)


def test_ma444_a_flat_being_built_wears_being_built_and_its_handover_never_locked() -> None:
    s = sheet(FLAT)
    assert [(c.tone, c.icon, c.text) for c in s.chips] == [
        ("neutral", "construction", "Being built"),
        ("neutral", "key-round", "Handover 2029"),
        ("pause", "circle-question-mark", "An estimate"),
    ]
    assert holding(FLAT).record.liquidity is Liquidity.LOCKED  # the list and the totals still count it locked


def test_ma444_the_flat_block_holds_the_loan_the_equity_each_share_and_the_handover() -> None:
    stats = stats_of(sheet(FLAT), "The flat")
    assert stats.aside == "as recorded"
    assert [(x.id, x.label, x.fig, x.text, x.note) for x in stats.stats] == [
        (
            "loan",
            "Loan on it",
            Fig(amount=Decimal(2_312_064), currency="INR"),
            None,
            "SBI, Akash\u2019s · drawn of ₹71,40,000 sanctioned",
        ),
        ("equity", "Equity", Fig(amount=Decimal(1_101_620), currency="INR"), None, "the valuation less the loan"),
        (
            "half",
            "Each third",
            Fig(amount=Decimal(1_137_895), currency="INR"),
            None,
            "of the valuation: Akash\u2019s, Mashu\u2019s and Mani\u2019s",
        ),
        ("valued", "Last valued", None, "Wed 2 Dec", "Akash\u2019s estimate"),
        ("handover", "Handover", None, "2029", "expected"),
        (
            "price",
            "At completion",
            Fig(amount=Decimal(9_830_000), currency="INR"),
            None,
            "the price with its charges; not its value",
        ),
    ]


def test_ma444_the_equity_is_the_valuation_less_the_loan_drawn() -> None:
    s = sheet(FLAT, "GBP")
    stats = stats_of(s, "The flat")
    loan, equity = stat(stats, "loan").fig, stat(stats, "equity").fig
    assert loan is not None
    assert equity is not None
    assert equity == Fig(amount=WIDE.subtract(s.value.amount, loan.amount), currency="INR")
    assert equity.amount == Decimal(1_101_620)
    reader, a = read()
    unlinked = compose_asset(changed(a, "home_loan_2", attrs={"linked": None}), reader, FLAT, "INR")
    assert [x.id for x in stats_of(unlinked, "The flat").stats if x.id in {"loan", "equity"}] == []


@pytest.mark.parametrize(
    ("possession", "shown", "note"),
    [
        ("2029-06", "June 2029", "expected, in about 2\u00bd years"),  # 30 months from Dec 2026
        ("2027-12", "December 2027", "expected, in about 1 year"),
        ("2028-03", "March 2028", "expected, in about 1\u00bd years"),  # 15 months: a half rounded up
        ("2027-05", "May 2027", "expected, in about 5 months"),
        ("2027-01", "January 2027", "expected, in about 1 month"),
        ("2026-12", "December 2026", "expected"),  # this month: no count
        ("2026-03", "March 2026", "expected"),  # gone
        ("2029", "2029", "expected"),  # a year alone: as written, no count
        ("2029-13", "2029-13", "expected"),  # not a month: as written
        ("2029-ab", "2029-ab", "expected"),
        ("mid 2029", "mid 2029", "expected"),
    ],
)
def test_ma444_the_handover_reads_a_month_and_counts_the_time_to_it(possession: str, shown: str, note: str) -> None:
    reader, a = read()
    s = compose_asset(changed(a, FLAT, attrs={"expected_possession": possession}), reader, FLAT, "INR")
    assert f"Handover {shown}" in [c.text for c in s.chips]
    assert s.sub == f"Being built · handover {shown}"
    handover = stat(stats_of(s, "The flat"), "handover")
    assert (handover.text, handover.note) == (shown, note)


def test_ma444_a_flat_being_built_with_little_on_record() -> None:
    reader, a = read()
    bare = changed(
        a,
        FLAT,
        attrs={"at_completion": None, "expected_possession": None, "estimate": None, "value_note": None},
    )
    bare = changed(bare, "home_loan_2", attrs={"sanctioned": None})
    s = compose_asset(bare, reader, FLAT, "INR")
    assert s.sub == "Being built"
    assert s.line == "Akash's own estimate of what the flat is worth."  # the basis, given its full stop
    assert [c.text for c in s.chips] == ["Being built"]
    stats = stats_of(s, "The flat")
    assert [x.id for x in stats.stats] == ["loan", "equity", "half", "valued"]
    assert stat(stats, "loan").note == "SBI, Akash\u2019s"
    assert stat(stats, "valued").note == "the one valuation on record"
    alone = changed(bare, "home_loan_2", attrs={"linked": None})
    alone = changed(
        alone,
        FLAT,
        owners=(Owner(member="akash", share_pct=Decimal(100)),),
        attrs={"estimate_basis": None, "valued": None, "valuation_due": "2027-03-01"},
    )
    s = compose_asset(alone, reader, FLAT, "INR")
    assert s.line is None
    assert s.value_note == "on record since Wed 2 Dec 2026"  # MA-493: no day it was valued, and never today's
    stats = stats_of(s, "The flat")
    assert [x.id for x in stats.stats] == ["valued"]  # no loan, so no equity; one owner, so no share
    assert stat(stats, "valued").note == "due again Mon 1 Mar"
    overdue = compose_asset(changed(alone, FLAT, attrs={"valuation_due": "2026-11-01"}), reader, FLAT, "INR")
    assert stat(stats_of(overdue, "The flat"), "valued").note == "overdue since Sun 1 Nov"


def test_ma444_a_joint_loan_on_a_flat_being_built_says_joint() -> None:
    reader, a = read()
    joint = changed(
        a,
        "home_loan_2",
        owners=(Owner(member="akash", share_pct=Decimal(50)), Owner(member="mashu", share_pct=Decimal(50))),
    )
    stats = stats_of(compose_asset(joint, reader, FLAT, "INR"), "The flat")
    assert stat(stats, "loan").note == "SBI, joint · drawn of ₹71,40,000 sanctioned"


# ---------- a priced holding, cash and the rest ----------


def test_ma217_ac2_a_priced_holding_is_its_units_times_the_close() -> None:
    nasdaq = sheet("nasdaq")
    assert nasdaq.line == "0.4983 shares \u00d7 £1,027.40, the price at the Tue 1 Dec close."
    assert nasdaq.secret == "0.4983"  # noqa: S105 - the units, not a password
    stats = stats_of(nasdaq, "The holding")
    assert stats.aside == "tap the shares to correct them"
    assert [(x.label, x.note) for x in stats.stats] == [
        ("Shares", "in the ISA"),
        ("Price", "the Tue 1 Dec close"),
        ("Whose", "all of it"),
    ]
    assert stat(stats, "price").fig == Fig(amount=Decimal("1027.40"), currency="GBP")
    assert events_of(nasdaq).rows[0].note == "0.4983 shares \u00d7 £1,027.40"
    balanced = sheet("balanced")
    assert balanced.line == "1234.518 units \u00d7 £18.57, the NAV at the Tue 1 Dec close."
    assert stat(stats_of(balanced, "The holding"), "units").label == "Units"
    assert stat(stats_of(sheet("robotics"), "The holding"), "units").note == "in the general investment account"
    assert stat(stats_of(sheet("share_2"), "The holding"), "units").note == "in the Demat · HDFC Securities"
    assert stat(stats_of(sheet("share_2"), "The holding"), "whose").note == "shared"
    member = stats_of(sheet("nasdaq", member_id="mashu"), "The holding")
    assert member.aside == "as recorded"
    assert stat(member, "units").edit is None


def test_ma217_ac2_a_holding_with_no_account_and_no_price_day() -> None:
    reader, a = read()
    bare = changed(a, "nasdaq", attrs={"account": None})
    rates = bare.figures.rates.model_copy(update={"prices_close": None})
    bare = bare.model_copy(update={"figures": bare.figures.model_copy(update={"rates": rates})})
    s = compose_asset(bare, reader, "nasdaq", "GBP")
    assert stat(stats_of(s, "The holding"), "units").note == "in the account"
    assert s.line == "0.4983 shares \u00d7 £1,027.40, the price at the Tue 1 Dec close."  # the rates' own day


def test_ma217_ac2_cash_is_liquid_now_as_recorded() -> None:
    account = sheet("savings_account_1")
    assert account.value_note == "as recorded"
    assert stat(stats_of(account, "The account"), "access").text == "Instant"
    assert stats_of(account, "The account").aside == "tap the balance to correct it"
    assert events_of(account).rows[0].title == "Balance on record"
    assert stat(stats_of(sheet("cash_1"), "The account"), "access").text == "A pot"
    assert stat(stats_of(sheet("savings_account_12"), "The account"), "whose").note == "shared"


def test_ma217_ac2_any_other_record_shows_the_figures_it_holds() -> None:
    lic = stats_of(sheet("lic", "INR"), "The record")
    assert [(x.id, x.note) for x in lic.stats] == [
        ("assured", "paid at maturity"),
        ("premium", "next Sun 28 Mar 2027"),
        ("matures", "MyPaisa asks on the day"),
        ("value", "surrender value"),
        ("whose", "all of it"),
    ]
    assert stat(lic, "premium").fig == Fig(amount=Decimal(42_000), currency="INR", post=" a year")
    fund = stats_of(sheet("mutual_fund_1"), "The record")
    assert [x.id for x in fund.stats] == ["value", "whose"]  # "XIRR Not yet" went (S5)
    saver = sheet("saver")
    assert stat(stats_of(saver, "The record"), "matures").note == "within the year"
    (ask,) = sections(saver, CalloutSection)
    assert isinstance(ask, CalloutSection)
    assert (
        ask.text == "Renew it, or pay it out: nothing is decided yet. MyPaisa asks Mashu on the day, Mon 14 Dec 2026."
    )
    ppf = stats_of(sheet("ppf"), "The record")
    assert stat(ppf, "rate").text == "7.1%"
    assert stat(ppf, "rate").note == "a year, credited each 31 Mar"
    matured = sheet("fixed_deposit_1", "INR")
    assert [c.text for c in matured.chips] == ["Matured"]
    assert matured.sub == "Matured · SBI FD"
    assert stat(stats_of(matured, "The record"), "matures").note == "matured"
    assert stat(stats_of(matured, "The record"), "at").note == "the engine\u2019s"


def test_ma217_ac2_a_records_premium_rate_and_maturity_when_it_holds_less() -> None:
    reader, a = read()
    bare = changed(a, "lic", attrs={"premium_due": None})
    bare = changed(bare, "ppf", attrs={"credited": None})
    assert stat(stats_of(compose_asset(bare, reader, "lic", "GBP"), "The record"), "premium").note == "each year"
    assert stat(stats_of(compose_asset(bare, reader, "ppf", "GBP"), "The record"), "rate").note == "a year"


# ---------- the small words ----------


def test_ma217_ac2_the_liquid_chip_names_how_a_record_can_be_reached() -> None:
    assert liquid_chip(holding("nasdaq"), NOW).text == "Liquid"
    assert liquid_chip(holding("kvp_1"), NOW).text == "Matured"  # from its status, though the seed holds it liquid
    assert liquid_chip(holding("nps_1"), NOW).text == "Locked until 60"
    assert liquid_chip(holding("lic"), NOW).text == "Locked until Fri 28 Mar 2031"
    assert liquid_chip(holding("home"), NOW).text == "Locked"
    locked = holding("nasdaq").model_copy(
        update={"record": holding("nasdaq").record.model_copy(update={"liquidity": Liquidity.LOCKED})}
    )
    assert liquid_chip(locked, NOW).text == "Locked"
    assert liquid_chip(holding("lic"), "2031-03-28").text == "Locked until Fri 28 Mar 2031"
    assert liquid_chip(holding("lic"), "2031-03-29").text == "Was due Fri 28 Mar 2031"


def over(a: AssetFigures, record_id: str, status: RecordStatus) -> AssetFigures:
    """`a` with the record closed or sold, and out of the open ones, as the service reads an ended one."""
    x = asset_of(a, record_id)
    assert x is not None
    done = x.model_copy(
        update={
            "state": x.state.model_copy(update={"status": status}),
            "record": x.record.model_copy(update={"status": status}),
        }
    )
    rest = tuple(h for h in a.figures.holdings if h.record.record_id != record_id)
    figures = a.figures.model_copy(update={"holdings": rest})
    return a.model_copy(update={"figures": figures, "others": (*a.others, done)})


@pytest.mark.parametrize(
    ("record_id", "status", "sub"),
    [
        ("sbi_fd", RecordStatus.CLOSED, "Closed · India"),
        ("lic", RecordStatus.CLOSED, "Closed · India"),
        ("mis_1", RecordStatus.CLOSED, "Monthly income · closed"),
        ("nps_1", RecordStatus.CLOSED, "Closed · on "),
        ("infosys", RecordStatus.SOLD, "Sold · "),
        ("home", RecordStatus.SOLD, "Valued "),
    ],
)
def test_ma491_the_line_under_the_title_of_a_record_that_is_over_names_no_day_to_come(
    record_id: str, status: RecordStatus, sub: str
) -> None:
    reader, a = read()
    s = compose_asset(over(a, record_id, status), reader, record_id, "GBP")
    assert s.sub.startswith(sub)
    assert [c.text for c in s.chips if any(w in c.text for w in ("Matures", "until", "Opens", "due"))] == []
    assert not any(isinstance(x, CalloutSection) for x in s.sections)


@pytest.mark.parametrize("record_id", ["sbi_fd", "saver"])
def test_ma491_the_question_is_asked_until_the_day_and_not_after_it(record_id: str) -> None:
    reader, a = read()
    day = date.fromisoformat(str(holding(record_id).state.attrs["maturity_date"]))

    def read_on(today: date) -> AssetSheet:
        return compose_asset(on_day(a, today), reader, record_id, "GBP")

    assert any(isinstance(x, CalloutSection) for x in read_on(day).sections)
    after = read_on(day + timedelta(days=1))
    assert not any(isinstance(x, CalloutSection) for x in after.sections)
    assert after.sub.startswith("Was due ")


def test_ma217_ac2_whose_a_record_is_with_its_real_split() -> None:
    assert sheet("share_2").over == "Share · India · Akash 74.51% and Mashu 25.49%"
    assert sheet("property_under_construction_1").over.endswith("Akash, Mashu and Mani, a third each")
    assert stat(stats_of(sheet("savings_account_12"), "The account"), "whose") == Stat(
        id="whose", label="Whose", text="Akash and Mashu, half each", note="shared"
    )


def test_ma217_ac2_a_loans_lender_comes_from_its_name() -> None:
    assert lender_of("Home loan · SBI (Tattvam)") == "SBI"
    assert lender_of("Mortgage · Nationwide") == "Nationwide"
    assert lender_of("Mortgage") == "Mortgage"
    assert lender_of("Loan · HDFC (Pune) · joint") == "HDFC"
    assert lender_of("Loan · HDFC ()") == "HDFC ()"  # an empty note is not one
    assert lender_of("Loan · HDFC (a\nb)") == "HDFC (a\nb)"  # nor one across a line


def test_ma217_ac2_counts_percentages_and_the_year_ahead_in_words() -> None:
    assert [count_word(n) for n in (1, 2, 12, 13, 0)] == ["one", "two", "twelve", "13", "0"]
    assert pct_of(Decimal(101_995), Decimal(460_000)) == "22.2%"
    assert pct_of(Decimal(1), Decimal(0)) == "0.0%"
    assert pct_of(Decimal(-1), Decimal(40)) == "-2.5%"


# ---------- an MIS deposit (MA-450, board Web v4 · An MIS deposit) ----------


def inr(amount: str) -> Money:
    return Money(amount=Decimal(amount), currency="INR")


def on_day(a: AssetFigures, day: date) -> AssetFigures:
    """`a` read on another household day."""
    return a.model_copy(update={"figures": a.figures.model_copy(update={"today": day})})


def mis(a: AssetFigures | None = None, currency: Currency = "INR", member_id: str = "akash") -> AssetSheet:
    reader, base = read(member_id)
    return compose_asset(a or base, reader, "mis_1", currency)


def kind_of[K: BaseModel](s: AssetSheet, kind: type[K]) -> K:
    (found,) = [x for x in s.sections if isinstance(x, kind)]
    return found


def owners_of(s: AssetSheet) -> StatsSection:
    return stats_of(s, "Owners")


BOARD_OWNERS = (Owner(member="akash", share_pct=Decimal(50)), Owner(member="mani", share_pct=Decimal(50)))


def board_mis(payout: str | None = "1850") -> AssetFigures:
    """household-v5 with `mis_1` made the board's own: ₹3,00,000 at 7.4%, Akash and Mani half each."""
    _, a = read()
    attrs: dict[str, object] = {"principal": inr("300000"), "rate": Decimal("7.4"), "monthly_payout": None}
    if payout is not None:
        attrs["monthly_payout"] = inr(payout)
    return changed(a, "mis_1", attrs=attrs, owners=BOARD_OWNERS)


def test_ma450_ac3_payouts_fall_monthly_on_the_opening_day_from_a_month_on_to_maturity() -> None:
    days = payout_days("2025-04-02", "2030-04-02")
    assert len(days) == 60
    assert (days[0], days[19], days[20], days[-1]) == ("2025-05-02", "2026-12-02", "2027-01-02", "2030-04-02")


def test_ma450_ac3_a_payout_past_a_months_end_is_held_to_its_last_day_in_a_leap_year_too() -> None:
    days = payout_days("2027-01-31", "2028-07-31")
    assert days[:4] == ("2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31")
    assert "2028-02-29" in days
    assert (days[-1], len(days)) == ("2028-07-31", 18)
    assert payout_days("2024-01-30", "2024-04-30") == ("2024-02-29", "2024-03-30", "2024-04-30")
    assert payout_days("2026-12-02", "2026-12-30") == ()


def test_ma450_ac1_the_head_is_the_principal_with_monthly_income_and_matures_and_no_locked_chip() -> None:
    s = mis(currency="GBP")
    assert (s.value, s.alt, s.value_note) == (
        Fig(amount=Decimal(825_000), currency="INR"),
        Fig(amount=Decimal(7488), currency="GBP"),
        "the principal",
    )
    assert [(c.icon, c.text) for c in s.chips] == [("banknote", "Monthly income"), ("calendar", "Matures April 2030")]
    assert s.sub == "Monthly income · matures April 2030"
    assert s.line == (
        "Put in on Wed 2 Apr 2025 for five years. The principal stays at ₹8,25,000: the interest is paid out each "
        "month, never added to it."
    )
    assert [type(x).__name__ for x in s.sections] == [
        "PayoutSection",
        "PayoutsSection",
        "MaturitySection",
        "StatsSection",
        "EventsSection",
        "KeyDetailsSection",  # MA-452: just above Files
        "FilesSection",  # MA-148: a deposit's kept files, the MIS's included
    ]


def test_ma450_ac2_the_payout_keeps_its_paise_beside_the_rate_a_year_joined_in_words() -> None:
    p = kind_of(mis(currency="GBP"), PayoutSection)
    assert p.aside == "on the 2nd of each month"
    assert [(x.label, x.fig.amount if x.fig else x.text, x.note) for x in p.stats] == [
        ("Paid out", Decimal("5018.75"), "a month"),
        ("Rate", "7.3%", "a year"),
    ]
    assert p.text == ("7.3% a year on ₹8,25,000 is ₹60,225 a year, paid monthly: ₹5,018.75 on the 2nd of each month.")
    assert p.foot == "£46 a month at today\u2019s rate, £1 = ₹110.18"
    assert kind_of(mis(), PayoutSection).foot is None


def test_ma450_ac3_twenty_of_sixty_paid_on_the_households_day_each_total_a_count_times_the_payout() -> None:
    p = kind_of(mis(), PayoutsSection)
    assert (p.paid, p.so_far, p.to_come, p.ahead) == (
        "20 of 60 paid",
        Fig(amount=Decimal(100_375), currency="INR", post=" so far"),
        "40 to come",
        Fig(amount=Decimal(200_750), currency="INR", post=" more"),
    )
    assert (p.steps, p.done) == (60, 20)
    assert [(y.label, y.span) for y in p.years] == [
        ("2025", 8),
        ("2026", 12),
        ("2027", 12),
        ("2028", 12),
        ("2029", 12),
        ("2030", 4),
    ]
    assert [(x.label, x.text, x.note) for x in p.stats] == [
        ("Opened", "Wed 2 Apr 2025", "the payouts fall on the 2nd"),
        ("Last payout", "Wed 2 Dec 2026", "₹5,018.75, the 20th"),
        ("Next payout", "Sat 2 Jan 2027", "₹5,018.75, the 21st of 60"),
    ]


def test_ma450_ac3_a_payout_is_paid_on_its_own_day_not_the_day_before() -> None:
    _, a = read()
    before = kind_of(mis(on_day(a, date(2026, 12, 1))), PayoutsSection)
    assert (before.paid, before.done, before.so_far.amount) == ("19 of 60 paid", 19, Decimal("95356.25"))
    none = mis(on_day(a, date(2025, 4, 20)))
    p = kind_of(none, PayoutsSection)
    assert (p.paid, p.so_far.amount, p.stats[1].text, p.stats[1].note) == (
        "0 of 60 paid",
        Decimal(0),
        "None yet",
        "the first on Fri 2 May 2025",
    )
    e = events_of(none)
    assert ([r.id for r in e.rows], e.aside, e.history) == (["opened"], "1 event", None)


def test_ma450_ac4_past_maturity_every_payout_is_paid_and_the_principal_came_back() -> None:
    _, a = read()
    s = mis(on_day(a, date(2030, 5, 1)))
    assert [c.text for c in s.chips] == ["Monthly income", "Matured April 2030"]
    p = kind_of(s, PayoutsSection)
    assert (p.paid, p.ahead.amount, p.stats[2].text, p.stats[2].note) == (
        "60 of 60 paid",
        Decimal(0),
        "None",
        "all 60 paid",
    )
    m = kind_of(s, MaturitySection)
    assert (m.aside, m.head) == ("matured", "₹8,25,000 came back on Tue 2 Apr 2030")
    assert events_of(s).foot is None


def test_ma450_ac4_at_maturity_the_principal_comes_back_with_every_payout_counted() -> None:
    m = kind_of(compose_asset(read()[1], read()[0], "mis_3", "INR"), MaturitySection)
    assert (m.title, m.aside, m.head) == (
        "At maturity",
        "in 3 years and 4 months",
        "₹5,56,000 comes back on Tue 2 Apr 2030",
    )
    assert m.text == (
        "with the last of the 60 payouts. Over the five years the deposit pays ₹1,87,650 in all: 60 payouts of "
        "₹3,127.50."
    )


@pytest.mark.parametrize(
    ("day", "shown"),
    [
        ("2030-04-02", "in 3 years and 4 months"),
        ("2027-12-02", "in 1 year"),
        ("2027-02-01", "in 1 month"),
        ("2026-12-30", "within the month"),
        ("2026-12-02", "today"),
        ("2026-12-01", "matured"),
    ],
)
def test_ma450_ac4_how_long_until_maturity_in_whole_months(day: str, shown: str) -> None:
    assert time_to("2026-12-02", day) == shown


def test_ma450_ac5_one_owner_has_the_whole_payout() -> None:
    o = owners_of(mis())
    assert (o.aside, o.cols) == ("one owner", 2)
    assert [(x.label, x.fig.amount if x.fig else x.text, x.note) for x in o.stats] == [
        ("Whose", "Mani\u2019s", "all of it"),
        ("Mani\u2019s payout", Decimal("5018.75"), "all of it"),
    ]


def test_ma450_ac2_ac5_the_boards_own_figures_each_half_of_the_principal_and_the_payout() -> None:
    s = mis(board_mis(), "GBP")
    assert kind_of(s, PayoutSection).text == (
        "7.4% a year on ₹3,00,000 is ₹22,200 a year, paid monthly: ₹1,850 on the 2nd of each month."
    )
    assert kind_of(s, PayoutSection).foot == "£17 a month at today\u2019s rate, £1 = ₹110.18"
    p = kind_of(s, PayoutsSection)
    assert (p.so_far.amount, p.ahead.amount) == (Decimal(37_000), Decimal(74_000))
    o = owners_of(s)
    assert (o.aside, o.cols) == ("half each", 3)
    assert [(x.label, x.fig.amount if x.fig else x.text, x.note) for x in o.stats] == [
        ("Whose", "Akash and Mani", "a joint deposit"),
        ("Each half", Decimal(150_000), "of the principal: Akash\u2019s and Mani\u2019s"),
        ("Each half of the payout", Decimal(925), "counted in each one\u2019s own view"),
    ]


def test_ma450_ac5_unequal_owners_each_see_their_payout_by_their_share() -> None:
    _, a = read()
    split = (Owner(member="akash", share_pct=Decimal(60)), Owner(member="mani", share_pct=Decimal(40)))
    o = owners_of(mis(changed(a, "mis_1", owners=split)))
    assert o.aside == "shared"
    assert [(x.label, x.fig.amount if x.fig else x.text) for x in o.stats] == [
        ("Whose", "Akash and Mani"),
        ("Akash\u2019s payout", Decimal("3011.25")),
        ("Mani\u2019s payout", Decimal("2007.50")),
    ]


def test_ma450_ac6_events_name_the_last_three_payouts_the_first_and_the_opening() -> None:
    e = events_of(mis())
    assert [(r.id, r.icon, r.title, r.note) for r in e.rows] == [
        ("2026-12-02", "banknote", "Payout · Wed 2 Dec 2026", "paid out"),
        ("2026-11-02", "banknote", "Payout · Mon 2 Nov 2026", "paid out"),
        ("2026-10-02", "banknote", "Payout · Fri 2 Oct 2026", "paid out"),
        ("first", "calendar-check", "First payout · Fri 2 May 2025", "20 so far, ₹5,018.75 each"),
        ("opened", "flag", "Opened · Wed 2 Apr 2025", "for 5 years at 7.3%"),
    ]
    assert all(r.fig == Fig(amount=Decimal("5018.75"), currency="INR", pre="+") for r in e.rows[:4])
    assert (e.aside, e.foot) == ("21 events", "Next payout: Sat 2 Jan 2027.")
    every = e.history
    assert every is not None
    assert (every.open, every.title) == ("Show all 20 payouts", "Every payout")
    assert [(y.label, len(y.rows)) for y in every.years] == [("2026", 12), ("2025", 8)]
    assert every.years[0].said[0].fig == Fig(amount=Decimal(60225), currency="INR")
    assert every.worked is not None
    assert (every.worked.title, every.worked.source) == ("Worked out from the deposit\u2019s terms", None)
    assert every.worked.text[1].text == " at 7.3% a year, opened Wed 2 Apr 2025"
    three = events_of(mis(on_day(read()[1], date(2025, 7, 2))))
    assert [r.id for r in three.rows] == ["2025-07-02", "2025-06-02", "2025-05-02", "opened"]


@pytest.mark.parametrize(("member_id", "pencil"), [("akash", "0"), ("mashu", None)])
def test_ma505_an_mis_with_no_rate_on_record_says_so_and_never_0(member_id: str, pencil: str | None) -> None:
    """What it pays is on record and its rate is not: "0% a year on ₹8,25,000 is ₹0 a year" stood beside ₹5,018.75 a
    month. The pencil stays, for its picture's own rate fact is corrected by it (`rate_fact`)."""
    _, a = read()
    s = mis(changed(a, "mis_1", attrs={"rate": None}), member_id=member_id)
    p = kind_of(s, PayoutSection)
    assert [(x.label, x.fig.amount if x.fig else x.text, x.note) for x in p.stats] == [
        ("Paid out", Decimal("5018.75"), "a month"),
        ("Rate", "Not on record", ""),
    ]
    assert (p.stats[1].edit.current if isinstance(p.stats[1].edit, RecordEdit) else None) == pencil
    assert p.text == "₹5,018.75 on the 2nd of each month. Its rate is not on record."
    e = events_of(s)
    assert e.rows[-1].note == "for 5 years"
    assert e.history is not None
    assert e.history.worked is not None
    assert "".join(b.text or "" for b in e.history.worked.text) == ", opened Wed 2 Apr 2025"
    assert not re.search(r"(?<![\d.,])0(\.0+)?%", s.model_dump_json())


def test_ma505_an_mis_with_no_rate_and_no_payout_on_record_pays_nothing_made_up() -> None:
    """Nothing says what it pays, so no payout of ₹0 is counted: what is on record alone, its rate and its opening day
    still corrected in place."""
    _, a = read()
    s = mis(changed(a, "mis_1", attrs={"rate": None, "monthly_payout": None}))
    assert not [x for x in s.sections if isinstance(x, PayoutSection | PayoutsSection | MaturitySection)]
    found = {x.id: x for x in stats_of(s, "The record").stats}
    assert found["rate"].text == "Not on record"
    assert {i for i, x in found.items() if x.edit is not None} == {"rate", "opened"}


def test_ma450_ac7_with_no_monthly_payout_the_rate_over_twelve_and_each_total_exact() -> None:
    _, a = read()
    bare = changed(a, "mis_1", attrs={"principal": inr("100000"), "rate": Decimal("7.4"), "monthly_payout": None})
    s = mis(bare)
    assert kind_of(s, PayoutSection).stats[0].fig == Fig(amount=Decimal("616.67"), currency="INR")
    p = kind_of(s, PayoutsSection)
    # 20 x (7,400 / 12) is 12,333.33, never 20 x 616.67 (12,333.40).
    assert (p.so_far.amount, p.ahead.amount) == (Decimal("12333.33"), Decimal("24666.67"))


def test_ma450_ac7_an_admin_corrects_the_principal_the_rate_and_the_opening_in_place() -> None:
    s = mis()
    assert s.value_edit is not None
    assert (s.value_edit.field, s.value_edit.kind, s.value_edit.current, s.value_edit.lead) == (
        "principal",
        "amount",
        "825000",
        "₹",
    )
    rate = kind_of(s, PayoutSection).stats[1].edit
    opened = kind_of(s, PayoutsSection).stats[0].edit
    assert rate is not None
    assert opened is not None
    assert (rate.field, rate.kind, rate.current, rate.unit) == ("rate", "rate", "7.3", "%")
    assert (opened.field, opened.kind, opened.current) == ("opened", "date", "2025-04-02")
    member = mis(member_id="mashu")
    assert member.value_edit is None
    every = [st for sec in member.sections for st in getattr(sec, "stats", ())]
    assert [st.id for st in every if st.edit is not None] == []
    assert member.lock is not None


def test_ma450_ac7_amounts_keep_their_paise_to_two_places_and_whole_ones_none() -> None:
    assert paise_fig(Decimal("5018.75"), "INR") == Fig(amount=Decimal("5018.75"), currency="INR")
    assert paise_fig(Decimal("616.6666"), "INR").amount == Decimal("616.67")
    assert paise_fig(Decimal("2509.375"), "INR").amount == Decimal("2509.38")  # a half rounded up
    whole = paise_fig(Decimal("100375.00"), "INR").amount
    assert (whole, whole.as_tuple().exponent) == (Decimal(100_375), 0)
    assert term_words(60) == "five years"
    assert term_words(12) == "one year"
    assert term_words(18) == "18 months"


def test_ma450_ac7_the_wire_carries_the_paise_and_every_new_section() -> None:
    wire = record_sheet_out(mis()).model_dump(mode="json", by_alias=True, exclude_none=True)
    kinds = [x["kind"] for x in wire["sections"]]
    assert kinds == ["payout", "payouts", "maturity", "stats", "events", "details", "files"]
    payout, payouts = wire["sections"][0], wire["sections"][1]
    assert payout["stats"][0]["fig"] == {"amount": "5018.75", "currency": "INR"}
    assert (payouts["soFar"], payouts["ahead"]["amount"], payouts["toCome"]) == (
        {"amount": "100375", "currency": "INR", "post": " so far"},
        "200750",
        "40 to come",
    )
    assert payouts["years"][0] == {"label": "2025", "span": 8}

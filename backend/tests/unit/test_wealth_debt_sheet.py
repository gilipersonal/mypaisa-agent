"""MA-447: one debt's sheet composed from household-v5 as the seed writes it (`buildDebtSheet`): the HDFC loan worked
out from its schedule, with its years and its what-ifs; the mortgage ahead of its plan after the £5,000 overpaid; the
car loan; the card's last statement; a loan the records hold with no history; the rate an admin is offered to correct
and the lock a member reads instead; and the missing sheet for an id with no debt. The parity gate compares every
sheet with the stub's whole document; these name the board's words. Every person and figure in household-v5 is made
up."""

import re
from datetime import UTC, datetime
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import ChartSection, EventsSection, FilesSection, LineChart, StatsSection
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.debt_sheet import BarsSection, DebtSheet, WhatIf, WhatIfsSection
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.kinds import DraftValue
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.debt_sheet import compose_debt
from mypaisa_agent.wealth.debts import month_year
from mypaisa_agent.wealth.deposits import add_months
from tests.accounts import money
from tests.home_page import Item, household, loan, with_terms
from tests.unit.test_wealth_asset_sheet import changed
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_returns import v5_assets

GUEST = Member(member_id="guest", role=Role.VIEWER, joined_at=datetime(2026, 12, 2, 9, tzinfo=UTC))
LOCK = "Only an admin corrects a figure; Akash is one. Ask about any figure in the chat."


@pytest.fixture(scope="module")
def v5() -> AssetFigures:
    return v5_assets()


def sheet(v5: AssetFigures, record_id: str, who: str = "akash", currency: Currency = "GBP") -> DebtSheet:
    return compose_debt(v5, reader_for(who, v5), record_id, currency)


def stats_of(s: DebtSheet) -> StatsSection:
    (found,) = [x for x in s.sections if isinstance(x, StatsSection)]
    return found


def events_of(s: DebtSheet) -> EventsSection:
    (found,) = [x for x in s.sections if isinstance(x, EventsSection)]
    return found


def test_the_hdfc_loan_is_worked_out_from_its_schedule(v5: AssetFigures) -> None:
    s = sheet(v5, "hdfc")
    assert (s.kind, s.missing, s.title, s.over, s.sub, s.value_note) == (
        "debt",
        False,
        "Home loan · HDFC",
        "Home loan · India · Akash\u2019s",
        "On the Pune flat · ends Jul 2030",
        "left to pay",
    )
    assert s.value == Fig(amount=Decimal(1484587), currency="INR")
    assert s.alt == Fig(amount=Decimal(13474), currency="GBP")
    assert s.line == (
        "Of ₹40,00,000 borrowed at 8.5% over 15 years, EMIs from Wed 5 Aug 2015. 136 EMIs paid, no prepayments."
    )
    assert [c.text for c in s.chips] == ["On its original plan", "Ends Jul 2030"]
    assert [x.kind for x in s.sections] == ["chart", "stats", "bars", "whatifs", "events", "details", "files"]
    stats = stats_of(s)
    assert [(t.id, t.note) for t in stats.stats] == [
        ("payment", "on the 5th · £358 · not autopay"),
        ("rate", "a year"),
        ("ends", "the 180th EMI, Fri 5 Jul 2030"),
        ("interest", "at 8.5% · £2,256"),
        ("paid", "since Aug 2015"),
        ("repaid", "of ₹40,00,000"),
    ]
    assert stats.cols == 3
    assert stats.aside == "tap the rate to correct it"
    rate = stats.stats[1]
    assert rate.edit is not None
    assert (rate.edit.record_id, rate.edit.field, rate.edit.kind, rate.edit.current, rate.edit.unit) == (
        "hdfc",
        "rate",
        "rate",
        "8.5",
        "%",
    )
    assert [r.title for r in events_of(s).rows] == [
        "Next: Sat 5 Dec",
        "EMI · Thu 5 Nov 2026",
        "EMI · Mon 5 Oct 2026",
        "Borrowed · first EMI Wed 5 Aug 2015",
    ]


def test_ma505_the_row_of_what_was_borrowed_says_so_in_pounds_as_in_rupees(v5: AssetFigures) -> None:
    last = events_of(sheet(v5, "mortgage")).rows[-1]
    assert (last.title, last.fig and last.fig.amount) == ("Borrowed · first payment Thu 1 Jul 2021", 265000)


def test_the_hdfc_years_and_what_ifs(v5: AssetFigures) -> None:
    s = sheet(v5, "hdfc", currency="INR")
    (bars,) = [x for x in s.sections if isinstance(x, BarsSection)]
    labels = [y.label for y in bars.years]
    assert (labels[0], labels[-1], len(labels)) == ("2015", "2030", 16)
    assert max(y.interest + y.principal for y in bars.years) == 1
    now = [y for y in bars.years if y.now]
    assert [y.label for y in now] == ["2026"]
    assert all(y.ahead for y in bars.years if y.label > "2026")
    assert [t.label for t in bars.stats] == ["2026, interest", "2026, principal"]
    assert bars.stats[0].note == "Dec from the schedule"
    assert bars.note.startswith("Calendar years, 2015 to 2030: 2015 has five EMIs and 2030 seven, the last on ")
    (ifs,) = [x for x in s.sections if isinstance(x, WhatIfsSection)]
    assert [(r.id, r.saves) for r in ifs.rows] == [
        ("nre", "Saves \u20b969,849 in interest"),
        ("lower", "Saves \u20b935,157 in interest"),
        ("fd", "Saves \u20b936,385 in interest"),
    ]
    assert ifs.rows[0].note == (
        "Paid after the Sat 5 Dec EMI, when the balance is \u20b914,55,713: ends Dec 2029, 7 months sooner, at the "
        "same EMI"
    )
    assert ifs.rows[1].note == "The EMI falls to \u20b933,572 instead"
    assert ifs.rows[2].note == (
        "Sat 10 Mar 2029: clears the loan, 16 months sooner, with \u20b923,689 of the FD left over"
    )
    assert ifs.note.startswith("What-ifs only: nothing changes unless Akash says so in the chat.")
    (files,) = [x for x in s.sections if isinstance(x, FilesSection)]
    assert [(f.name, f.note) for f in files.rows] == [
        ("HDFC statement, Nov 2026.pdf", "PDF · the balance after the 5 Nov EMI")
    ]


@pytest.mark.parametrize("ends", ["2026-12-05", "2026-12-01", "2026-12-31"])
def test_ma459_a_rupee_loan_in_its_last_month_composes_with_no_what_if_left_to_prepay(
    v5: AssetFigures, ends: str
) -> None:
    """MA-459: with its end in the current month one EMI is left, which clears the loan: nothing is owed after it, so no
    prepayment could shorten it or lower an EMI, and the what-ifs are not drawn. The rest of the sheet is."""
    s = sheet(changed(v5, "hdfc", attrs={"ends": ends}), "hdfc", currency="INR")
    assert [x.kind for x in s.sections] == ["chart", "stats", "bars", "events", "details", "files"]
    assert s.sub.endswith("ends Dec 2026")
    assert next(t.note for t in stats_of(s).stats if t.id == "ends") == "the 137th EMI, Sat 5 Dec 2026"
    one_more = sheet(changed(v5, "hdfc", attrs={"ends": "2027-01-05"}), "hdfc", currency="INR")
    assert "whatifs" in [x.kind for x in one_more.sections]


def test_the_mortgage_is_ahead_of_its_plan_after_the_overpayment(v5: AssetFigures) -> None:
    s = sheet(v5, "mortgage")
    assert s.over == "Mortgage · UK · Akash and Mashu, half each"
    assert s.line == (
        "Of £265,000 borrowed at 4.39% over 25 years, payments from Thu 1 Jul 2021. 66 payments made, and "
        "£5,000 overpaid on Fri 1 Mar 2024."
    )
    assert [c.text for c in s.chips] == ["8 months ahead of plan", "Ends Oct 2045"]
    assert [x.kind for x in s.sections] == ["chart", "stats", "events", "details", "files"]
    stats = stats_of(s)
    assert stats.title == "The mortgage"
    assert [(t.id, t.fig.amount if t.fig else t.text) for t in stats.stats] == [
        ("payment", 1456),
        ("rate", "4.39%"),
        ("then", "Variable"),
        ("ends", "Oct 2045"),
        ("below", 5640),
        ("interest", 104668),
    ]
    overpaid = [r for r in events_of(s).rows if r.id == "overpaid"]
    assert [r.note for r in overpaid] == ["shortened the term by 8 months; saves £8,064 in interest"]
    (chart,) = [x for x in s.sections if isinstance(x, ChartSection)]
    assert [i.text for i in chart.chart.legend] == [
        "Balance, as paid, with the £5,000 overpaid in Mar 2024",
        "The original plan, to Jun 2046",
    ]
    assert chart.chart.dashed is not None
    assert len(chart.chart.dashed) == 300 + 1  # the plan's 300 payments, after what was borrowed
    assert chart.chart.dots[0].pre == "Now "


def test_the_car_loan_frees_its_payment_once_paid(v5: AssetFigures) -> None:
    s = sheet(v5, "car")
    assert s.sub == "Ends Feb 2029"
    assert [c.text for c in s.chips] == ["On its original plan", "Ends Tue 20 Feb 2029"]  # within three years: the day
    stats = stats_of(s)
    assert stats.cols == 4
    assert [(t.id, t.note) for t in stats.stats][2:] == [
        ("interest", "over 27 payments"),
        ("frees", "a month, from Mar 2029"),
    ]
    (chart,) = [x for x in s.sections if isinstance(x, ChartSection)]
    assert [i.text for i in chart.chart.legend] == ["Paid down", "The schedule ahead"]


def test_the_card_is_its_last_statement(v5: AssetFigures) -> None:
    s = sheet(v5, "card")
    assert (s.value_note, s.sub) == ("owed today", "Clear today · Tue 1 Dec statement not in yet")
    assert s.line == (
        "Clear today. The Sun 1 Nov statement\u2019s £1,458 was paid in full, so nothing is owed "
        "and no interest is charged."
    )
    assert [c.text for c in s.chips] == ["Paid in full", "Tue 1 Dec statement not in yet"]
    assert [x.kind for x in s.sections] == ["stats", "events", "details", "files"]
    assert [r.id for r in events_of(s).rows] == ["next", "paid", "statement"]
    assert events_of(s).rows[0].note == "due Sun 20 Dec; MyPaisa asks then: in full, the minimum, or part?"
    assert all(t.edit is None for t in stats_of(s).stats)  # a card has no pencil


def test_a_pre_emi_loan_with_no_history_runs_to_its_planned_payoff(v5: AssetFigures) -> None:
    s = sheet(v5, "home_loan_2")
    assert s.sub == "On Flat, Merlin Ivy (under construction) · ends Jan 2030"
    assert s.line == (
        "₹23,12,064 left to pay at 8.55%, ₹16,473 a month. Pre-EMI: interest only on what is drawn, until "
        "possession. An estimate: drawn so far: the stages due by the end of 2026."
    )
    assert [c.text for c in s.chips] == ["Ends Jan 2030", "An estimate"]
    assert [x.kind for x in s.sections] == ["single", "stats", "events", "details", "files"]
    assert [(t.id, t.note) for t in stats_of(s).stats] == [
        ("payment", "a month · £150 · autopay"),
        ("rate", "interest only, until it is paid off"),
        ("sanctioned", "₹23,12,064 drawn so far"),
        ("ends", "the planned payoff"),
        ("interest", "at 8.55%"),
    ]


def test_a_loan_with_no_payment_or_rate_says_only_what_the_records_hold(v5: AssetFigures) -> None:
    s = sheet(v5, "personal_loan_1")
    assert s.line == "£7,381 left to pay. The balance on the app at the start of the month."
    stats = stats_of(s)
    assert stats.aside == "as recorded"  # no rate on record to correct
    assert [(t.id, t.text, t.note) for t in stats.stats] == [("ends", "Sep 2027", "the planned payoff")]
    changing = sheet(v5, "car_loan_1")
    assert stats_of(changing).stats[0].note == "from Dec 2026 · autopay"


def test_a_member_who_is_not_an_admin_reads_the_lock_and_no_pencil(v5: AssetFigures) -> None:
    s = sheet(v5, "mortgage", who="mashu")
    assert (s.admin, s.lock) == (False, LOCK)
    assert stats_of(s).aside == "as recorded"
    assert all(t.edit is None for t in stats_of(s).stats)
    assert sheet(v5, "mortgage").lock is None


def test_a_viewer_is_shown_the_sheet_with_the_lock(v5: AssetFigures) -> None:
    """Arun, 20 Dec 2026: Debts are shown to viewers too; a viewer corrects nothing."""
    s = compose_debt(v5, Reader(member=GUEST, tabs=()), "hdfc", "GBP")
    assert (s.missing, s.admin, s.lock, s.value) == (False, False, LOCK, sheet(v5, "hdfc").value)


@pytest.mark.parametrize("record_id", ["no_such_record", "ppfas", "home"])
def test_an_id_with_no_debt_is_the_missing_sheet(v5: AssetFigures, record_id: str) -> None:
    """An asset's id, or none at all: never "Illustrative figures" (MA-217 Q3)."""
    s = compose_debt(v5, reader_for("akash", v5), record_id, "INR")
    assert s == DebtSheet(
        id=record_id,
        missing=True,
        over="",
        title="Not found",
        sub="",
        value=Fig(amount=Decimal(0), currency="INR"),
        chips=(),
        sections=(),
        admin=True,
        ask="",
        update="",
    )


def test_a_closed_debt_is_reachable_by_its_sheet(v5: AssetFigures) -> None:
    (car,) = [h for h in v5.figures.holdings if h.record.record_id == "bnpl_1"]
    closed = car.model_copy(update={"state": car.state.model_copy(update={"status": RecordStatus.CLOSED})})
    moved = v5.model_copy(
        update={
            "figures": v5.figures.model_copy(
                update={"holdings": tuple(h for h in v5.figures.holdings if h.record.record_id != "bnpl_1")}
            ),
            "others": (*v5.others, closed),
        }
    )
    s = compose_debt(moved, reader_for("akash", moved), "bnpl_1", "GBP")
    assert (s.missing, s.title, s.ask, s.update) == (False, "Monzo Flex", "Ask about Monzo Flex", "Update Monzo Flex")


def test_ma464_a_loans_history_adds_up_and_an_overpayment_stands_alone(v5: AssetFigures) -> None:
    (events,) = [s for s in sheet(v5, "mortgage").sections if isinstance(s, EventsSection)]
    every = events.history
    assert every is not None
    rows = [r for y in every.years for r in y.rows]
    assert (every.open, every.title, len(rows)) == ("Show all 66 payments", "Every payment", 67)
    (lump,) = [r for r in rows if r.what == "Overpaid"]
    assert len({r.fig.amount for r in rows if r is not lump}) == 1  # each payment is the same without the lump
    assert every.sub[1].fig is not None
    # The exact payments, added up and then rounded (MA-496): 66 rounded ones and the lump come to £30 less.
    assert (every.sub[1].fig.amount, sum(r.fig.amount for r in rows)) == (101126, 101096)
    assert every.sub[1].fig.amount == sum(b.fig.amount for y in every.years for b in y.said[:1] if b.fig)
    assert [y.label for y in every.years] == sorted((y.label for y in every.years), reverse=True)
    assert every.worked is not None
    assert (every.worked.title, every.worked.source) == ("Worked out from the loan\u2019s terms", None)


# ---------- MA-480: a planned payoff kept, and payments not yet recorded, on one loan's page ----------


def sheet_of(item: Item) -> DebtSheet:
    """A made-up loan's sheet on 24 December 2026."""
    reader, a = household({"x": item}).read()
    return compose_debt(a, reader, "x", "GBP")


def notes(s: DebtSheet) -> dict[str, tuple[object, str | None]]:
    return {t.id: (t.fig.amount if t.fig else t.text, t.note) for t in stats_of(s).stats}


def chart_of(s: DebtSheet) -> LineChart:
    (found,) = [x.chart for x in s.sections if isinstance(x, ChartSection)]
    assert isinstance(found, LineChart)
    return found


def car(made: int, owed: int = 6000) -> Item:
    """£7,200 at 0% over 72 months, £100 on the 5th since January 2026: £6,000 is left once twelve are paid."""
    return with_terms(
        loan("Car loan", owed, "car_loan", rate="0", pays=100),
        first_payment="2026-01-05",
        payment_day=5,
        principal=money("7200"),
        term_months=72,
        payments_made=made,
    )


def home_loan(pays: str, **terms: DraftValue) -> Item:
    """£100,000 at 5%, whose interest is £416.67 a month, to be cleared in September 2027."""
    return with_terms(loan("Home loan", 100_000, "home_loan", rate="5", pays=pays), planned_payoff="2027-09", **terms)


def test_ma480_a_loan_with_payments_not_yet_recorded_is_on_its_plan_and_ends_with_it() -> None:
    s = sheet_of(car(6))
    assert [c.text for c in s.chips] == ["On its original plan", "Ends Dec 2031"]
    assert notes(s)["interest"][1] == "over 60 payments"
    assert notes(s)["frees"][1] == "a month, from Jan 2032"
    assert events_of(s).rows[0].title == "Next: Tue 5 Jan"
    assert s.line is not None
    assert s.line.endswith("6 payments made, 60 to go.")  # what is on record, and what is still to come


@pytest.mark.parametrize(("made", "asked"), [(12, "January"), (11, "December")])
def test_ma480_one_loans_page_asks_about_the_last_payment_not_on_record(made: int, asked: str) -> None:
    first = events_of(sheet_of(car(made))).rows[0]
    assert (first.title, first.note) == ("Next: Tue 5 Jan", f"MyPaisa asks: was {asked}\u2019s EMI paid?")


def test_ma480_the_chart_marks_today_where_the_schedule_ahead_takes_over() -> None:
    """The line runs on from the last payment on record to today's balance, and the mark stands at its end."""
    lagging, kept = chart_of(sheet_of(car(6))), chart_of(sheet_of(car(12)))
    assert (len(lagging.value), len(kept.value)) == (1 + 6 + 1, 1 + 12)
    assert lagging.value[-1] == kept.value[-1]
    assert (lagging.dots, lagging.dashed) == (kept.dots, kept.dashed)


def test_ma480_a_loan_behind_its_plan_is_not_said_to_be_on_it() -> None:
    """Six payments on record and six not paid: £6,600 is left, and it ends six months after its plan."""
    s = sheet_of(car(6, owed=6600))
    assert [c.text for c in s.chips] == ["Ends Jun 2032"]


def test_ma480_a_lagging_mortgage_says_of_its_plan_what_a_recorded_one_does(v5: AssetFigures) -> None:
    lagging, kept = (
        sheet(changed(v5, "mortgage", attrs={"payments_made": Decimal(60)}), "mortgage"),
        sheet(v5, "mortgage"),
    )
    assert (lagging.chips, stats_of(lagging).stats) == (kept.chips, stats_of(kept).stats)
    for s in (lagging, kept):
        (overpaid,) = [r for r in events_of(s).rows if r.id == "overpaid"]
        assert overpaid.note == "shortened the term by 8 months; saves £8,064 in interest"


def test_ma480_a_lagging_rupee_loans_years_and_last_emi_are_the_calendars(v5: AssetFigures) -> None:
    """The months no one recorded are still in their year, from the schedule, never left out of its interest."""
    lagging, kept = sheet(changed(v5, "hdfc", attrs={"payments_made": Decimal(130)}), "hdfc"), sheet(v5, "hdfc")
    assert notes(lagging)["ends"] == notes(kept)["ends"] == ("Jul 2030", "the 180th EMI, Fri 5 Jul 2030")
    (bars,), (kept_bars,) = ([x for x in s.sections if isinstance(x, BarsSection)] for s in (lagging, kept))
    assert bars.years == kept_bars.years
    assert [t.fig for t in bars.stats] == [t.fig for t in kept_bars.stats]
    assert [t.note for t in bars.stats] == ["Jun, Jul, Aug, Sep, Oct, Nov and Dec from the schedule", "12 EMIs"]
    assert bars.note == kept_bars.note


@pytest.mark.parametrize(("pays", "rate"), [("416.67", "interest only, until it is paid off"), ("417", "a year")])
def test_ma480_a_loan_with_no_history_ends_at_its_planned_payoff_whatever_it_pays(pays: str, rate: str) -> None:
    s = sheet_of(home_loan(pays))
    assert (s.sub, [c.text for c in s.chips]) == ("Ends Sep 2027", ["Ends Sep 2027"])
    assert notes(s)["ends"] == ("Sep 2027", "the planned payoff")
    assert notes(s)["rate"] == ("5%", rate)


@pytest.mark.parametrize("pays", ["416.67", "417"])
def test_ma480_a_loan_with_its_terms_says_its_end_is_the_planned_payoff(pays: str) -> None:
    s = sheet_of(home_loan(pays, first_payment="2026-01-01", principal=money("100000"), payments_made=12))
    assert s.line is not None
    assert "over 2 years" in s.line  # 21 months to its payoff, never a hundred years
    assert [c.text for c in s.chips] == ["On its original plan", "Ends Wed 1 Sep 2027"]
    (payoff,) = [r for r in events_of(s).rows if r.id == "payoff"]
    assert payoff.title == "Planned payoff · Sep 2027"
    note = stats_of(s).note
    assert note is not None
    assert "the end date are worked out from the terms" not in note
    assert "the end is the planned payoff on record" in note


def test_ma480_a_planned_payoff_is_not_put_down_to_an_overpayment(v5: AssetFigures) -> None:
    """The mortgage planned to be cleared in June 2028: still eight months ahead for its £5,000, and no more."""
    s = sheet(changed(v5, "mortgage", attrs={"planned_payoff": "2028-06"}), "mortgage")
    assert [c.text for c in s.chips] == ["8 months ahead of plan", "Ends Thu 1 Jun 2028"]
    note = stats_of(s).note
    assert note is not None
    assert "the end is the planned payoff on record" in note
    assert "Interest left counts 4.39% after the fixed rate ends" in note
    (overpaid,) = [r for r in events_of(s).rows if r.id == "overpaid"]
    assert overpaid.note == "shortened the term by 8 months; saves £8,064 in interest"


def test_ma480_what_ifs_run_to_the_planned_payoff_and_offer_no_lower_emi(v5: AssetFigures) -> None:
    """Whatever is prepaid, what is left is cleared in January 2028, so no EMI is worked out to reach it."""
    s = sheet(changed(v5, "hdfc", attrs={"planned_payoff": "2028-01"}), "hdfc", currency="INR")
    assert notes(s)["ends"] == ("Jan 2028", "the planned payoff")
    (ifs,) = [x for x in s.sections if isinstance(x, WhatIfsSection)]
    assert [r.id for r in ifs.rows] == ["nre", "fd"]
    assert "ends Jan 2028, 0 months sooner" in ifs.rows[0].note
    assert "0 months sooner" in ifs.rows[1].note  # the deposit matures in 2029, after the payoff
    assert ifs.rows[1].saves == "Saves ₹0 in interest"


# ---------- MA-482: a payment that changed since the first, on one loan's page ----------


def changing(start: str, to: str = "200") -> Item:
    """The £100 car loan, twelve paid to December 2026, that pays `to` from the month `start`."""
    return with_terms(car(12), payment_change_from=start, payment_change_amount=money(to))


def paid_in(s: DebtSheet) -> dict[str, object]:
    """What each of the sheet's events says was, or will be, paid."""
    return {r.id: r.fig.amount if r.fig else None for r in events_of(s).rows}


@pytest.mark.parametrize(
    ("start", "now", "last", "frees"),
    [
        ("2026-09", 200, 200, 200),  # changed since: the payment in force, never the one it started with
        ("2027-01", 200, 100, 200),  # changes with the next payment: the last was still the first one's
        ("2027-02", 100, 100, 200),  # still to come: it frees what it pays when it ends
        ("2040-01", 100, 100, 100),  # after the loan ends: never paid
    ],
)
def test_ma482_a_loans_page_shows_each_months_own_payment(start: str, now: int, last: int, frees: int) -> None:
    s = sheet_of(changing(start))
    assert (notes(s)["payment"][0], notes(s)["frees"][0]) == (now, frees)
    assert (paid_in(s)["next"], paid_in(s)["last"]) == (now, last)


def rupee(v5: AssetFigures, start: str, to: str) -> DebtSheet:
    """The made-up HDFC loan, paid to November 2026 and next on 5 December, that pays `to` from `start`."""
    return sheet(
        changed(v5, "hdfc", attrs={"payment_change_from": start, "payment_change_amount": money(to, "INR")}),
        "hdfc",
        currency="INR",
    )


def test_ma482_a_rupee_loans_last_two_emis_are_each_their_own_months(v5: AssetFigures) -> None:
    first = notes(sheet(v5, "hdfc", currency="INR"))["payment"][0]
    s = rupee(v5, "2026-11", "50000")
    assert notes(s)["payment"][0] == 50000
    assert {k: paid_in(s)[k] for k in ("next", "last", "before")} == {"next": 50000, "last": 50000, "before": first}


def what_ifs_of(s: DebtSheet) -> dict[str, WhatIf]:
    (found,) = [x for x in s.sections if isinstance(x, WhatIfsSection)]
    return {r.id: r for r in found.rows}


def end_without(row: WhatIf, ends: str) -> str:
    """When the loan would end with no prepayment, as a what-if's words give it: its end and the months it is sooner."""
    found = re.search(r"(\d+) months? sooner", row.note)
    assert found is not None
    return add_months(ends, int(found[1]))


@pytest.mark.parametrize(
    ("start", "to", "ends", "nre_ends"),
    [
        ("2026-06", "60000", "2029-03", "2028-11"),  # in force already
        ("2027-06", "60000", "2029-05", "2029-01"),  # part way through the months they cover
        ("2027-06", "30000", "2030-07", "2030-07"),  # to a lower one: its end date clears what is left either way
    ],
)
def test_ma482_the_what_ifs_run_on_the_payments_of_the_months_they_cover(
    v5: AssetFigures, start: str, to: str, ends: str, nre_ends: str
) -> None:
    """What they are sooner than is the end the page itself gives."""
    s = rupee(v5, start, to)
    assert notes(s)["ends"][0] == month_year(f"{ends}-01")
    nre = what_ifs_of(s)["nre"]
    assert f"ends {month_year(f'{nre_ends}-01')}, " in nre.note
    assert end_without(nre, nre_ends) == ends


def test_ma482_a_lower_emi_is_offered_only_below_every_emi_still_to_come(v5: AssetFigures) -> None:
    """One EMI that keeps the end date, against two: said to fall only when it is under both."""
    kept = what_ifs_of(rupee(v5, "2026-06", "60000"))
    assert kept["nre"].note.endswith(" at the same EMI")
    assert "lower" in kept
    rising = what_ifs_of(rupee(v5, "2027-06", "60000"))  # one EMI to its end would be above the one paid now
    assert rising["nre"].note.endswith(" at the same EMIs")
    assert "lower" not in rising
    assert "lower" not in what_ifs_of(rupee(v5, "2026-06", "30000"))  # its end date clears it, not this EMI
    assert "lower" in what_ifs_of(rupee(v5, "2027-06", "41000"))  # barely more, and the prepayment outweighs it


def test_ma482_the_history_and_the_line_follow_each_months_own_payment() -> None:
    """£100 a month to August 2026 and £200 from September: eight of the one and four of the other are £1,600."""
    s = sheet_of(with_terms(changing("2026-09"), principal=money("7600")))
    every = events_of(s).history
    assert every is not None
    assert [r.fig.amount for y in every.years for r in y.rows] == [200] * 4 + [100] * 8
    line = chart_of(s)
    assert line.value[-1][1] == line.dots[0].y  # the line as paid reaches the £6,000 left


def test_ma482_a_rupee_loans_years_add_up_each_months_own_emi(v5: AssetFigures) -> None:
    (bars,) = [x for x in rupee(v5, "2026-11", "50000").sections if isinstance(x, BarsSection)]
    first = notes(sheet(v5, "hdfc", currency="INR"))["payment"][0]
    assert isinstance(first, Decimal)
    assert abs(sum(t.fig.amount for t in bars.stats if t.fig) - (10 * first + 2 * 50000)) <= 10

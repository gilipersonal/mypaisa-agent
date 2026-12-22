"""MA-447: one debt's sheet composed from household-v5 as the seed writes it (`buildDebtSheet`): the HDFC loan worked
out from its schedule, with its years and its what-ifs; the mortgage ahead of its plan after the £5,000 overpaid; the
car loan; the card's last statement; a loan the records hold with no history; the rate an admin is offered to correct
and the lock a member reads instead; and the missing sheet for an id with no debt. The parity gate compares every
sheet with the stub's whole document; these name the board's words. Every person and figure in household-v5 is made
up."""

from datetime import UTC, datetime
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import ChartSection, EventsSection, FilesSection, StatsSection
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.debt_sheet import BarsSection, DebtSheet, WhatIfsSection
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.debt_sheet import compose_debt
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
    assert (s.value_note, s.sub) == ("owed today", "Clear today · next statement Tue 1 Dec")
    assert s.line == (
        "Clear today. The Sun 1 Nov statement\u2019s £1,458 was paid in full on Fri 20 Nov, so nothing is owed "
        "and no interest is charged."
    )
    assert [c.text for c in s.chips] == ["Paid in full", "Next statement Tue 1 Dec"]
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
    assert every.sub[1].fig.amount == sum(r.fig.amount for r in rows)
    assert [y.label for y in every.years] == sorted((y.label for y in every.years), reverse=True)
    assert every.worked is not None
    assert (every.worked.title, every.worked.source) == ("Worked out from the loan\u2019s terms", None)

"""MA-496 (docs/backend/debts-page-design.md, sections 5, 6 and 8): every place that speaks of a debt says the same true
thing of it: its row and Coming up on Debts, Debts' own card block, its sheet's chips, figures, events and lines, and
its drawing. A day that has gone is never still to come, a loan that is over has nothing to come, an end nobody recorded
is never promised, and only a statement is ever paid in full. Every name and figure is made up (`tests/debt_worlds.py`)
."""

import re
from collections.abc import Iterator
from dataclasses import replace
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import (
    ChartSection,
    EventsSection,
    KeyDetail,
    KeyDetailsSection,
    SingleSection,
    StatsSection,
)
from mypaisa_agent.domain.assets import DatedRow, Stat
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.debt_drawn import DebtOnPage
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.debts import CardSummary, DebtRow, DebtsPage
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.debts_page import compose_debt_page, compose_debts_page
from mypaisa_agent.wealth.xirr_steps import APOSTROPHE
from tests.accounts import Accounts
from tests.debt_worlds import (
    HARD,
    Owed,
    card,
    cards,
    cases,
    closed,
    on_terms,
    overpaid,
    owing,
    owing_world,
    payoffs,
    repaid,
)
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_debt_drawn import debt, of, page_of, read_on, shown

NAME = "x"
CARD_BILLS = ("owed", "part", "spent_since")


def both(owed: Owed, day: str | None = None) -> tuple[DebtsPage, DebtSheet]:
    return seen(of(x=owed), NAME, day)


def seen(held: Accounts, record_id: str, day: str | None = None) -> tuple[DebtsPage, DebtSheet]:
    """Debts, and the debt's own page."""
    reader, a = read_on(held, day)
    return compose_debts_page(a, reader, "household", "GBP"), compose_debt_page(a, reader, record_id, "GBP")


def words_in(model: object) -> Iterator[str]:
    """Every string a document holds."""
    if isinstance(model, str):
        yield model
    elif isinstance(model, DomainModel):
        for name in type(model).model_fields:
            yield from words_in(getattr(model, name))
    elif isinstance(model, tuple):
        for v in model:  # pyright: ignore[reportUnknownVariableType]
            yield from words_in(v)  # pyright: ignore[reportUnknownArgumentType]


def drawn_debts(page: DebtsPage) -> tuple[DebtOnPage, ...]:
    assert page.drawn is not None
    return page.drawn.debts


def row_in(page: DebtsPage, record_id: str = NAME) -> DebtRow:
    return next(r for g in page.groups for r in g.rows if r.id == record_id)


def stats(sheet: DebtSheet) -> dict[str, Stat]:
    return {s.id: s for x in sheet.sections if isinstance(x, StatsSection) for s in x.stats}


def events(sheet: DebtSheet) -> dict[str, DatedRow]:
    return {r.id: r for x in sheet.sections if isinstance(x, EventsSection) for r in x.rows}


def details(sheet: DebtSheet) -> dict[str, KeyDetail]:
    return {r.id: r for x in sheet.sections if isinstance(x, KeyDetailsSection) for r in x.rows}


def chips(sheet: DebtSheet) -> list[str]:
    return [c.text for c in sheet.chips]


def said(sheet: DebtSheet) -> str:
    assert sheet.drawn is not None
    return shown(sheet.drawn.end.say)


def card_of(page: DebtsPage) -> CardSummary:
    assert page.summary.card is not None
    return page.summary.card


def chart_words(page: DebtsPage) -> str:
    """What the chart at the top says under a debt's name."""
    assert page.summary.chart is not None
    return next(p.sub for p in page.summary.chart.switches[0].parts if p.id == NAME)


# ---------- a card's next statement, once its day has come ----------

LATE = card("Card", 60, statement=("2026-11-24", 60, 5, "2026-12-19"), then=("2026-12-28", "2027-01-22"))


@pytest.mark.parametrize("day", ["2026-12-28", "2027-01-05"])
def test_ma496_a_statement_whose_day_has_come_is_not_in_yet_everywhere(day: str) -> None:
    page, sheet = both(LATE, day)
    for r in (next(r for r in card_of(page).rows if r.id == "next"), events(sheet)["next"]):
        assert (r.title, r.text, r.chip) == ("Next statement \u00b7 Mon 28 Dec", "not in yet", None)
        assert r.note.startswith("due Fri 22 Jan; MyPaisa asks then")
    assert stats(sheet)["next"].note == "not in yet; due Fri 22 Jan"
    assert "Mon 28 Dec statement not in yet" in chips(sheet)
    assert sheet.sub == "Owed today \u00b7 Mon 28 Dec statement not in yet"
    assert row_in(page).note.endswith(" \u00b7 Mon 28 Dec statement not in yet")
    assert chart_words(page) == "revolving \u00b7 Mon 28 Dec statement not in yet"
    assert page.coming_up[0].note.endswith("The amount comes from the Mon 28 Dec statement, which is not in yet")
    every = " | ".join((*words_in(page), *words_in(sheet)))
    assert "to come" not in every
    assert "next statement Mon 28 Dec" not in every


def test_ma496_a_statement_still_to_come_is_said_to_come() -> None:
    page, sheet = both(LATE)
    row = events(sheet)["next"]
    assert row.chip is not None
    assert (row.chip.text, row.text) == ("Next", "to come")
    assert "Next statement Mon 28 Dec" in chips(sheet)
    assert row_in(page).note.endswith(" \u00b7 next statement Mon 28 Dec")


def test_ma496_a_bill_whose_due_day_has_gone_is_not_coming_up() -> None:
    page, sheet = both(LATE, "2027-01-23")
    assert page.coming_up == ()
    assert events(sheet)["next"].note == "was due Fri 22 Jan"
    assert stats(sheet)["next"].note == "not in yet; was due Fri 22 Jan"


def test_ma496_a_statement_that_is_in_is_nobodys_next_one() -> None:
    page, sheet = both(
        card("Card", 60, statement=("2026-12-20", 60, 5, "2027-01-14"), then=("2026-12-20", "2027-01-14"))
    )
    assert "next" not in {r.id for r in card_of(page).rows}
    assert "next" not in events(sheet)
    assert "next" not in stats(sheet)
    assert not any("ext statement" in w for w in (*words_in(page), *words_in(sheet)))


# ---------- a loan that is over ----------

TO_COME = ("Next", "next", "Due", "to come", "Interest left", "Then frees", "to go", "On its original plan", "Ends ")


@pytest.mark.parametrize(
    ("record_id", "over", "drawn"),
    [
        ("nothing_left", "Paid off Oct 2026", "It was paid off in Oct 2026."),
        ("closed", "Closed Sep 2026", "It was closed in Sep 2026."),
    ],
)
def test_ma496_a_loan_that_is_over_says_so_and_nothing_is_to_come(record_id: str, over: str, drawn: str) -> None:
    page, sheet = seen(cases(), record_id)
    assert (chips(sheet), sheet.sub, said(sheet)) == ([over], over, drawn)
    held = stats(sheet)
    assert list(held) == ["payment", "rate", "ends"]
    assert f"{held['ends'].label} {held['ends'].text}" == over
    assert held["payment"].note == "a month, while it ran"
    assert list(events(sheet)) == ["last", "first"]
    assert events(sheet)["last"].note == "the last on record"
    assert sheet.line is not None
    assert sheet.line.endswith(f"12 payments made. {over}.")
    assert "over 1 year," in sheet.line
    chart = next(x.chart for x in sheet.sections if isinstance(x, ChartSection))
    assert (chart.dashed, [x.text for x in chart.legend]) == (None, ["Paid down"])
    heard = [w for w in words_in(sheet) if not w.startswith("Save writes")]
    for w in TO_COME:
        assert not any(w in x for x in heard), w
    assert record_id not in {r.id for r in page.coming_up}


def test_ma496_the_row_of_a_loan_with_nothing_left_says_it_is_paid_off() -> None:
    page, _ = seen(cases(), "nothing_left")
    assert row_in(page, "nothing_left").note == "Akash \u00b7 paid off Oct 2026"


def test_ma496_a_loan_that_is_over_has_a_month_only_where_its_record_gives_one() -> None:
    """Twelve of sixty payments are on record, and nothing is left: how the rest was paid, and when, nobody said."""
    early = on_terms("Loan", principal=5000, rate="6", pays=100, first="2026-01-10", made=12, left=0)
    page, sheet = both(early)
    assert (chips(sheet), sheet.sub, said(sheet)) == (["Paid off"], "Paid off", "Nothing is left to pay.")
    assert "ends" not in stats(sheet)
    assert row_in(page).note == "Akash \u00b7 paid off"
    _, bare = both(owing("Loan", 0, payment=90, planned_payoff="2027-03", ends="2027-05-31"))
    assert (chips(bare), bare.sub, events(bare)) == (["Paid off"], "Paid off", {})
    assert list(stats(bare)) == ["payment"]
    assert bare.line == "\u00a30 left to pay. Paid off."
    assert not any(isinstance(x, SingleSection) for x in bare.sections), "no statement of it is to come"


def test_ma496_a_loan_closed_with_a_balance_on_record_is_closed_and_not_paid_off() -> None:
    _, sheet = both(closed(on_terms("Loan", principal=5000, rate="6", pays=200, first="2026-02-01", made=5)))
    assert (chips(sheet), sheet.value_note) == (["Closed Dec 2026"], "last on record")
    assert not any("aid off" in w for w in words_in(sheet))
    _, bare = both(closed(owing("Loan", 700, planned_payoff="2027-03")))
    assert bare.line == "\u00a3700 was the last figure on record. Closed Dec 2026."
    assert events(bare) == {}


def test_ma496_a_closed_card_waits_for_no_statement() -> None:
    _, sheet = both(
        closed(card("Card", 0, statement=("2026-11-24", 60, 5, "2026-12-19"), then=("2026-12-28", "2027-01-22")))
    )
    assert (chips(sheet), sheet.sub) == (["Closed Dec 2026", "Paid in full"], "Closed Dec 2026")
    assert "next" not in events(sheet)
    assert said(sheet) == "It was closed in Dec 2026."


# ---------- a planned payoff that has gone by ----------


def test_ma496_a_planned_payoff_that_has_gone_is_never_still_to_come() -> None:
    page, sheet = seen(cases(), "payoff_gone")
    told = (
        "No payment on record. Its planned payoff, Oct 2026, has passed and 3000 is still owed. What is left is taken "
        "as cleared in Jan 2027 until a new payoff is recorded."
    )
    assert said(sheet) == told
    assert page.drawn is not None
    assert shown(debt(page.drawn, "payoff_gone").end.say) == told
    row = events(sheet)["payoff"]
    assert (row.title, row.note, row.text) == (
        "Planned payoff \u00b7 Oct 2026",
        "its month has gone and the loan is still owed; no new one is on record",
        "passed",
    )
    assert chips(sheet) == ["Planned payoff Oct 2026 has passed"]
    assert sheet.sub == "Planned payoff Oct 2026 has passed"
    ends = stats(sheet)["ends"]
    assert (ends.text, ends.note) == ("Jan 2027", "taken as cleared; planned for Oct 2026")
    assert row_in(page, "payoff_gone").note == "Akash \u00b7 was to be paid off Oct 2026"
    every = " | ".join((*words_in(page), *words_in(sheet)))
    assert "Family loan cleared at its planned payoff" not in every
    assert "Family loan taken as cleared: its planned payoff has passed" in every
    assert "Family loan ends" not in every


def test_ma496_the_household_is_not_promised_to_be_free_on_a_payoff_that_has_gone() -> None:
    page, sheet = both(owing("Family loan", 3000, planned_payoff="2026-10"))
    free = page.summary.hero.parts[2]
    assert (free.id, free.text, free.note) == ("free", "Jan 2027", "the Family loan is taken as cleared")
    assert chart_words(page) == "planned payoff was Oct 2026"
    assert "to come" not in " ".join(words_in(sheet))


def test_ma496_a_loan_on_its_terms_says_the_same_of_a_payoff_that_has_gone() -> None:
    owed = on_terms("Loan", principal=5000, rate="6", pays=100, first="2026-01-10", made=12, planned_payoff="2027-03")
    _, sheet = both(owed, "2027-04-23")
    assert "Planned payoff Mar 2027 has passed" in chips(sheet)
    assert not any(c.startswith("Ends") for c in chips(sheet))
    assert events(sheet)["payoff"].text == "passed"
    note = next(x.note for x in sheet.sections if isinstance(x, StatsSection))
    assert note == (
        "The payment is worked out from the terms, so it is not edited itself. The planned payoff on record, Mar 2027, "
        "has passed: what is left is taken as cleared in May 2027 until a new one is recorded."
    )


def test_ma496_a_payoff_planned_for_this_month_has_not_passed() -> None:
    page, sheet = both(owing("Loan", 3000, planned_payoff="2026-12"))
    assert said(sheet) == (
        "No payment on record. Its planned payoff, Dec 2026, is this month and 3000 is still owed. What is left is "
        "taken as cleared in Jan 2027 until a new payoff is recorded."
    )
    assert (events(sheet)["payoff"].text, chips(sheet)) == ("this month", ["Planned payoff Dec 2026"])
    assert row_in(page).note == "Akash \u00b7 to be paid off Dec 2026"


def test_ma496_a_last_payment_after_a_payoff_that_has_gone_is_not_before_it() -> None:
    _, sheet = both(owing("Loan", 90, payment=100, planned_payoff="2026-10"))
    assert said(sheet) == "Its last payment is in Jan 2027. Its planned payoff was Oct 2026."


# ---------- an end date and nothing else ----------


def test_ma496_an_end_date_alone_is_said_to_be_one_everywhere() -> None:
    page, sheet = seen(cases(), "date_alone")
    assert said(sheet) == "No payment and no payoff on record. Its end date is May 2027."
    assert (chips(sheet), sheet.sub) == (["Ends May 2027"], "Ends May 2027")
    ends = stats(sheet)["ends"]
    assert (ends.text, ends.note) == ("May 2027", "its end date on record")
    assert (
        sheet.line
        == "\u00a31,200 left to pay. Its record says it ends in May 2027; how it gets paid off is not on record."
    )
    assert row_in(page, "date_alone").note == "Mashu \u00b7 ends May 2027"
    assert not any("o end" in w or w == "Not on record" for w in words_in(sheet))


def test_ma496_an_end_date_alone_that_has_gone_is_not_still_to_come() -> None:
    page, sheet = both(owing("Loan", 500, ends="2027-01-31"), "2027-02-01")
    assert (chips(sheet), sheet.sub) == (["Was to end Jan 2027"], "Was to end Jan 2027")
    assert stats(sheet)["ends"].note == "its end date on record, which has gone"
    assert row_in(page).note == "Akash \u00b7 was to end Jan 2027"
    assert chart_words(page) == "was to end Jan 2027"


def test_ma496_a_loan_with_nothing_known_still_says_its_end_is_not_on_record() -> None:
    _, sheet = seen(cases(), "nothing_known")
    assert (chips(sheet), sheet.sub, stats(sheet)["ends"].text) == (["No end on record"], "", "Not on record")


# ---------- a loan with its terms, and no rate among them ----------

A_ZERO_RATE = re.compile(r"(?<![\d.,])0(\.0+)?%")
OF_A_RATE = re.compile(r"\binterest\b|\bthe rate\b", re.IGNORECASE)
NO_RATE = {
    "in pounds": on_terms("Loan", principal=3600, rate=None, pays=100, first="2026-01-10", made=12),
    "in rupees": on_terms(
        "Loan", "home_loan", principal=1200000, rate=None, pays=20000, first="2024-01-05", made=36, ccy="INR"
    ),
    "overpaid": on_terms(
        "Loan", principal=3600, rate=None, pays=100, first="2026-01-10", made=12, events=(overpaid("2026-04-02", 500),)
    ),
    "with a payoff": on_terms(
        "Loan", principal=3600, rate=None, pays=100, first="2026-01-10", made=12, planned_payoff="2027-06"
    ),
    "past its payoff": on_terms(
        "Loan", principal=3600, rate=None, pays=100, first="2026-01-10", made=12, planned_payoff="2026-10"
    ),
    "closed": closed(on_terms("Loan", principal=1200, rate=None, pays=100, first="2025-10-10", made=12)),
}


@pytest.mark.parametrize("name", NO_RATE)
def test_ma505_a_loan_with_its_terms_and_no_rate_on_record_says_no_rate_and_no_interest(name: str) -> None:
    """ "0%" is a rate somebody recorded. With none on record nothing says one, nothing says what its interest comes to,
    and an admin is not told to tap a rate that is not there: as the sheet of a loan with no history has it. Only the
    pencil that adds one speaks of it (R2-f104)."""
    reader, a = read_on(of(x=NO_RATE[name]))
    for currency in ("GBP", "INR"):
        sheet = compose_debt_page(a, reader, NAME, currency)
        pencil = set(words_in(details(sheet)["rate"]))
        words = [w.replace("so no interest is counted", "") for w in words_in(sheet) if w not in pencil]
        assert [w for w in words if A_ZERO_RATE.search(w) or OF_A_RATE.search(w)] == []
        assert not stats(sheet).keys() & {"rate", "interest"}
        assert {s.aside for s in sheet.sections if isinstance(s, StatsSection) and s.title == "The loan"} == {
            "as recorded"
        }


def test_ma505_a_loan_with_no_rate_on_record_reads_as_a_sentence_without_it() -> None:
    _, sheet = both(NO_RATE["in pounds"])
    assert sheet.line == (
        "Of \u00a33,600 borrowed over 3 years, payments from Sat 10 Jan 2026. 12 payments made, 24 to go."
    )
    assert events(sheet)["first"].note == "over 3 years"
    assert list(stats(sheet)) == ["payment", "frees"]
    assert "No rate is on record, so no interest is counted." in " ".join(words_in(sheet))
    _, more = both(NO_RATE["overpaid"])
    assert events(more)["overpaid"].note == "shortened the term by 5 months"
    _, rupees = both(NO_RATE["in rupees"])
    assert list(stats(rupees)) == ["payment", "ends", "repaid"]
    assert not {"bars", "whatifs"} & {x.kind for x in rupees.sections}, "both are about its interest"


@pytest.mark.parametrize("name", NO_RATE)
def test_r2_f104_an_admin_adds_the_missing_rate_of_a_loan_on_its_own_page(name: str) -> None:
    """R2-f104: a loan with its terms and no rate says so among its details, with the pencil that adds it, and nowhere
    shows a rate. One with a rate is corrected where the rate stands, and only there."""
    it = NO_RATE[name]
    _, sheet = both(it)
    row = details(sheet)["rate"]
    assert (row.label, row.value, row.blank) == ("Rate", "Not on record", True)
    assert row.edit is not None
    assert (row.edit.field, row.edit.kind, row.edit.current) == ("rate", "rate", "0")
    assert list(details(sheet))[-1] == "read_from"
    _, rated = both(replace(it, attrs={**it.attrs, "rate": Decimal(0)}))
    assert "rate" not in details(rated)
    assert stats(rated)["rate"].edit is not None


def test_r2_f104_a_member_who_corrects_nothing_is_offered_no_rate_to_add() -> None:
    _, a = read_on(of(x=NO_RATE["in pounds"]))
    assert "rate" not in details(compose_debt_page(a, reader_for("mashu", a), NAME, "GBP"))


@pytest.mark.parametrize("name", ["in pounds", "in rupees"])
def test_ma505_a_rate_of_nothing_on_record_is_still_said_to_be_0(name: str) -> None:
    it = NO_RATE[name]
    _, sheet = both(replace(it, attrs={**it.attrs, "rate": Decimal(0)}))
    assert stats(sheet)["rate"].text == "0%"
    assert " borrowed at 0% over " in (sheet.line or "")
    assert stats(sheet)["interest"].fig == Fig(amount=Decimal(0), currency=it.ccy)


def test_ma505_a_mortgage_past_its_fixed_rate_with_none_on_record_has_no_rate_to_count_after_it() -> None:
    """The one loan whose fixed rate ends on a day of its own (`FIXED_UNTIL`), on its sheet and on Debts."""
    for rate, says in (("4.5", True), (None, False)):
        it = on_terms(
            "Mortgage \u00b7 Willow", "mortgage", principal=180000, rate=rate, pays=1000, first="2024-02-01", made=35
        )
        held = owing_world({"mortgage": it})
        page, sheet = seen(held, "mortgage")
        words = " ".join((*words_in(page), *words_in(sheet)))
        assert ("Interest left counts" in words) == says
        assert not A_ZERO_RATE.search(words)


# ---------- a card with no statement, and one in credit ----------


def test_ma496_only_a_statement_is_paid_in_full() -> None:
    page, sheet = seen(cards(), "no_statement")
    assert (chips(sheet), sheet.line) == (["Nothing owed"], "Clear today. No statement is on record.")
    assert row_in(page, "no_statement").note == "Akash \u00b7 nothing owed"
    assert not any("in full" in w for w in words_in(sheet))
    _, owes = seen(cards(), "owed_no_statement")
    assert (chips(owes), owes.line) == ([], "Owed today. \u00a3210 is owed, and no statement is on record.")
    assert row_in(page, "owed_no_statement").note == "Akash \u00b7 \u00a3210 owed, no statement on record"
    _, nothing = both(card("Card", 0, statement=("2026-12-04", 0, 0, "2026-12-29")))
    assert (chips(nothing), nothing.line) == (
        ["Nothing owed"],
        "Clear today. The Fri 4 Dec statement\u2019s balance was nothing.",
    )
    assert "paid" not in events(nothing)


def test_ma496_a_card_in_credit_says_so_and_never_that_less_than_nothing_is_owed() -> None:
    page, sheet = seen(cards(), "credit")
    assert (sheet.sub, sheet.value_note, sheet.value.amount) == ("In credit today", "in credit", -35)
    assert chips(sheet) == ["In credit", "Paid in full"]
    assert sheet.line == (
        "Nothing owed today. \u00a335 is in credit, and the Wed 2 Dec statement\u2019s \u00a3120 was paid in full."
    )
    assert row_in(page, "credit").note == "Mashu \u00b7 \u00a335 in credit"
    assert events(sheet)["paid"].title == "Paid in full"
    assert not any("-\u00a3" in w or "\u2212\u00a3" in w for w in (*words_in(page), *words_in(sheet)))
    lone, _ = both(card("Lotus card", -35, statement=("2026-12-02", 120, 25, "2026-12-27")))
    assert card_of(lone).lead == "Nothing owed today."


# ---------- a debt that was closed ----------

CLOSED_CARDS = {
    "with its statement": (
        HARD["closed_owing"],
        "\u00a375 was the last figure on record. The Thu 26 Nov statement\u2019s balance was \u00a375.",
        ("0", "none on record"),
    ),
    "part paid": (
        HARD["closed_owing_part"],
        "\u00a375 was the last figure on record. The Thu 26 Nov statement\u2019s balance was \u00a3100.",
        ("25", "on record"),
    ),
    "with no statement": (
        HARD["closed_bare"],
        "\u00a340 was the last figure on record. No statement is on record.",
        None,
    ),
    "paid and spent on since": (
        closed(card("Card", 85, statement=("2026-12-01", 300, 25, "2026-12-26"), events=(repaid("2026-12-15", 300),))),
        (
            "\u00a385 was the last figure on record. "
            "The Tue 1 Dec statement\u2019s \u00a3300 was paid in full on Tue 15 Dec."
        ),
        ("300", "in full, Tue 15 Dec"),
    ),
    "after a statement for nothing": (
        closed(card("Card", 85, statement=("2026-12-10", 0, 0, "2027-01-04"))),
        "\u00a385 was the last figure on record. The Thu 10 Dec statement\u2019s balance was \u00a30.",
        ("0", "nothing to pay"),
    ),
    "clear": (
        HARD["closed_clear"],
        "The Thu 26 Nov statement\u2019s \u00a375 was paid in full, so nothing is owed and no interest is charged.",
        ("75", "in full"),
    ),
    "with nothing": (closed(card("Card", 0)), "No statement is on record.", None),
    "in credit": (
        closed(card("Card", -35, statement=("2026-12-02", 120, 25, "2026-12-27"))),
        "\u00a335 is in credit, and the Wed 2 Dec statement\u2019s \u00a3120 was paid in full.",
        ("120", "in full"),
    ),
}


@pytest.mark.parametrize("name", CLOSED_CARDS)
def test_r2_f501_a_closed_card_is_read_out_as_its_own_page_shows_it(name: str) -> None:
    """R2-f501: a card closed with a balance was read out as "Owed today" under a page that says "last on record", and
    what is paid of its statement was "not yet"."""
    it, line, paid = CLOSED_CARDS[name]
    _, sheet = both(it)
    assert sheet.line == f"Closed Dec 2026. {line}"
    shown_paid = stats(sheet).get("paid")
    assert (shown_paid and shown_paid.fig and (str(shown_paid.fig.amount), shown_paid.note)) == paid


def test_r2_f501_no_closed_debt_is_said_to_be_owed_today_or_not_paid_yet() -> None:
    over = [i for i in HARD if i.startswith("closed_")]
    assert len(over) > 8
    for record_id in over:
        _, sheet = both(HARD[record_id])
        words = [sheet.line or "", *(w for s in stats(sheet).values() for w in words_in(s))]
        assert not [w for w in words if re.search(r"\btoday\b|not yet|so far", w, re.IGNORECASE)], record_id


# ---------- every made-up household ----------


@pytest.mark.parametrize("world", [cases, cards, payoffs])
def test_ma496_no_day_or_month_that_has_gone_is_said_to_be_to_come(world: type) -> None:
    held = world()
    page, drawn = page_of(held)
    today = "2026-12-24"
    for d in drawn.debts:
        assert d.next is None or d.next.day >= today
        _, sheet = seen(held, d.id)
        for r in events(sheet).values():
            if r.text == "to come":
                assert sheet.drawn is not None
                mark = {m.id: m.day for m in getattr(sheet.drawn.draw, "marks", ())}.get(r.id)
                assert mark is None or mark > today[: len(mark)], (d.id, r.title)
    assert {r.id for r in page.coming_up} >= {d.id for d in drawn.debts if d.next is not None}


def test_ma496_what_is_left_of_a_statement_is_coming_up_until_it_is_paid_and_then_the_next_one() -> None:
    page, _ = seen(cards(), "owed")
    rows = {r.id: r for r in page.coming_up}
    bills = {i: (rows[i].title, (f := rows[i].fig) and f.amount) for i in CARD_BILLS}
    assert bills == {
        "owed": ("Mon 4 Jan · Everyday card bill", 610),  # its statement, not the £640 owed with what came after
        "part": ("Tue 29 Dec · Travel card bill", 900),  # what its payments have left
        "spent_since": ("Tue 26 Jan · Willow card bill", None),  # paid, so the next one
    }
    nexts = {d.id: d.next.day for d in drawn_debts(page) if d.next is not None}
    assert (nexts["owed"], nexts["part"], nexts["spent_since"]) == ("2027-01-04", "2026-12-29", "2027-01-26")


def test_ma496_a_card_is_not_said_to_have_on_its_statement_what_is_not() -> None:
    page = seen(cards(), "owed")[0]
    assert row_in(page, "owed").note == "Akash · £640 owed · next statement Sun 10 Jan"
    _, sheet = seen(cards(), "owed")
    assert sheet.line == f"Owed today. £640 is owed. The Thu 10 Dec statement{APOSTROPHE}s balance was £610."
    _, sheet = seen(cards(), "spent_since")
    paid = f"The Tue 1 Dec statement{APOSTROPHE}s £300 was paid in full on Tue 15 Dec."
    assert sheet.line == f"Owed today. £85 is owed. {paid}"
    assert events(sheet)["paid"].title == "Paid in full · Tue 15 Dec"
    whole = card("x", 610, statement=("2026-12-10", 610, 25, "2027-01-04"))
    assert "£610 on the statement" in (row_in(both(whole)[0]).note or "")


def test_ma496_no_month_frees_a_household_with_a_loan_that_has_no_end() -> None:
    free = {p.id: p for p in seen(cases(), "closed")[0].summary.hero.parts}["free"]
    assert (free.text, free.note) == ("No end date", "no end is on record")
    assert seen(cards(), "owed")[0].summary.hero.line.startswith("No loan is owed. ")


def test_ma496_a_payment_that_does_not_clear_a_loan_is_not_said_to_be_missing() -> None:
    assert stats(seen(cases(), "below_interest")[1])["ends"].note == "its payment does not clear it"
    assert stats(seen(cases(), "nothing_known")[1])["ends"].note == "no payment or payoff on record"


def test_ma505_qa2_d2_a_loan_its_end_date_clears_of_a_sum_is_not_ahead_of_its_plan() -> None:
    """A rate corrected upward: its payments leave a sum its end date asks for at once. It ends sooner than its plan by
    money still to be found, which no chip and no event calls being ahead. The sum is sent with its end."""
    terms = {"principal": 20000, "rate": 9, "pays": 250, "first": "2022-01-05", "made": 60}
    early = overpaid("2024-03-01", 1000)
    for more in ({"ends": "2029-06-05"}, {"ends": "2029-06-05", "planned_payoff": "2028-06"}):
        _, sheet = both(on_terms("Loan · Fern", **terms, events=(early,), **more))  # type: ignore[arg-type]
        assert sheet.drawn is not None
        assert sheet.drawn.end.lump is not None
        assert sheet.drawn.end.lump.amount > 1000
        words = " ".join(words_in(sheet))
        assert "ahead of plan" not in words
        assert "shortened the term" not in words
        assert events(sheet)["overpaid"].note == "all of it came off the loan"
    _, sheet = both(on_terms("Loan · Fern", **terms, events=(early,)))  # type: ignore[arg-type]
    assert any("ahead of plan" in c.text for c in sheet.chips), "one its payments clear sooner is ahead of it"
    assert events(sheet)["overpaid"].note.startswith("shortened the term by ")


@pytest.mark.parametrize("left", [0, "0.40"])
def test_ma505_qa2_d2_a_loan_with_nothing_left_and_an_end_date_still_to_come_has_its_page(left: int | str) -> None:
    """Nothing is left to pay, so no last payment says what is left to find: the page is read and says no such thing."""
    _, sheet = both(
        on_terms(
            "Loan · Fern", principal=3000, rate=9, pays=500, first="2026-04-05", made=7, left=left, ends="2029-06-05"
        )
    )
    assert sheet.drawn is not None
    assert sheet.drawn.end.lump is None

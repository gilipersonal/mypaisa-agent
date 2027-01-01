"""MA-496 (docs/backend/debts-page-design.md, sections 5, 6 and 11): what the Debts page is drawn from. Each hard case
is a debt of `tests/debt_worlds.py`, or one made here on terms of its own; the figures shown are added up again, and
every length is held to the run-off's own readings. Every name and figure is made up."""

from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.bits import Bit
from mypaisa_agent.domain.debt_drawn import DebtEnd, DebtOnPage, DebtsDrawn
from mypaisa_agent.domain.debts import DebtsPage
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.debt_drawn import a_day, rail_of
from mypaisa_agent.wealth.debts_page import compose_debts_page
from tests.accounts import Accounts
from tests.debt_worlds import Owed, card, cards, cases, many, on_terms, one, overpaid, owing, owing_world, payoffs
from tests.fakes import TickingClock
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_returns import v5_assets

ROUNDING = Decimal("0.00005")


def shown(text: Sequence[Bit]) -> str:
    """The words with their figures in them, whole."""
    return "".join(b.text if b.text is not None else f"{b.fig.amount if b.fig else ''}" for b in text)


def read_on(held: Accounts, day: str | None = None) -> tuple[Reader, AssetFigures]:
    """What the household reads as on `day`: its own, or a later one with nothing recorded since."""
    if day is not None:
        held.clock = TickingClock(datetime.fromisoformat(f"{day}T09:00:00").replace(tzinfo=UTC))
    return held.read()


def page_of(
    held: Accounts, view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP", day: str | None = None
) -> tuple[DebtsPage, DebtsDrawn]:
    reader, a = read_on(held, day)
    page = compose_debts_page(a, reader, view, currency)
    assert page.drawn is not None
    return page, page.drawn


def of(**debts: Owed) -> Accounts:
    return owing_world(debts)


def debt(drawn: DebtsDrawn, record_id: str) -> DebtOnPage:
    return next(d for d in drawn.debts if d.id == record_id)


def end_of(owed: Owed, day: str | None = None) -> DebtEnd:
    return debt(page_of(of(x=owed), day=day)[1], "x").end


def amount(fig: Fig | None) -> Decimal:
    return Decimal(0) if fig is None else fig.amount


PAGES: Mapping[str, tuple[DebtsPage, DebtsDrawn]] = {
    "cases": page_of(cases()),
    "cases in rupees": page_of(cases(), currency="INR"),
    "cases, a member's": page_of(cases(), "mashu"),
    "cards": page_of(cards()),
    "one": page_of(one()),
    "many": page_of(many()),
    "many, a member's": page_of(many(), "akash", "INR"),
    "payoffs": page_of(payoffs()),
    "payoffs, a member's": page_of(payoffs(), "mashu"),
}


def v5_page(view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP") -> tuple[DebtsPage, DebtsDrawn]:
    a = v5_assets()
    page = compose_debts_page(a, reader_for("akash", a), view, currency)
    assert page.drawn is not None
    return page, page.drawn


EVERY = {
    **PAGES,
    "v5": v5_page(),
    "v5 in rupees": v5_page(currency="INR"),
    "v5, his": v5_page("akash"),
    "v5, hers": v5_page("mashu", "EUR"),
}
each_page = pytest.mark.parametrize(("page", "drawn"), EVERY.values(), ids=EVERY)


# ---------- what is shown adds up ----------


@each_page
def test_ma496_every_debts_figure_adds_up_to_what_is_owed(page: DebtsPage, drawn: DebtsDrawn) -> None:
    left = page.summary.hero.total.amount
    for d in drawn.debts:
        left -= d.now.amount
        assert amount(d.after) == left, d.id
        assert d.after is None or d.after.amount != 0
    assert left == 0


@each_page
def test_ma496_every_length_is_the_run_offs_own_reading(page: DebtsPage, drawn: DebtsDrawn) -> None:
    """On the page's one scale, each month's figure of a loan is its length, to the unit the rounding moves."""
    months = page.summary.runoff.months
    top = next((amount(d.now) / d.size for d in drawn.debts if d.size > 0), Decimal(1))
    for d in drawn.debts:
        if not d.lefts:
            assert not any(x.id == d.id for m in months for x in m.loans), d.id
            continue
        assert len(d.lefts) == (len(months) if d.at is None else d.at + 1)
        for month, length in zip(months, d.lefts, strict=False):
            read = next((x.fig.amount for x in month.loans if x.id == d.id), Decimal(0))
            assert abs(length * top - read) <= 2 + top * ROUNDING, (d.id, month.month)
        assert list(d.lefts) == sorted(d.lefts, reverse=True), "nothing owed ever grows"
        assert (d.lefts[-1] == 0) == (d.at is not None)
        assert all(0 <= n <= 1 for n in d.lefts)


@each_page
def test_ma496_a_debt_ends_where_the_run_off_last_has_it(page: DebtsPage, drawn: DebtsDrawn) -> None:
    months = page.summary.runoff.months
    for d in drawn.debts:
        if d.at is None:
            assert d.end.month is None
            continue
        assert months[d.at].month == d.end.month
        assert months[d.at].label == d.end.label
        assert not any(x.id == d.id for m in months[d.at :] for x in m.loans)


@each_page
def test_ma496_the_ends_count_every_loan_that_ends_and_free_what_it_pays(page: DebtsPage, drawn: DebtsDrawn) -> None:
    ending = [d for d in drawn.debts if d.at is not None]
    assert sorted(i for e in drawn.ends for i in e.ids) == sorted(d.id for d in ending)
    assert [e.at for e in drawn.ends] == sorted({d.at for d in ending if d.at is not None})
    gone = 0
    for e in drawn.ends:
        gone += len(e.ids)
        held = [debt(drawn, i) for i in e.ids]
        assert e.gone == gone
        assert amount(e.frees) == sum(amount(d.end.frees) for d in held)
        assert amount(e.lump) == sum(amount(d.end.lump) for d in held)
    monthly = next(s.fig for s in page.summary.hero.parts if s.id == "month")
    assert sum(amount(d.pay.fig if d.pay else None) for d in drawn.debts) == amount(monthly)
    open_ones = [d for d in drawn.debts if d.pay is not None and d.at is None]
    assert sum(amount(e.frees) for e in drawn.ends) == amount(monthly) - sum(
        amount(d.pay.fig if d.pay else None) for d in open_ones
    )
    assert drawn.loans == len([d for d in drawn.debts if d.lefts])


@each_page
def test_ma496_each_month_says_how_much_less_is_owed_than_today(page: DebtsPage, drawn: DebtsDrawn) -> None:
    months = page.summary.runoff.months
    assert len(drawn.months) == len(months)
    for less, month in zip(drawn.months, months, strict=True):
        assert less.less.amount == page.summary.hero.total.amount - month.left.amount


@each_page
def test_ma496_the_scale_is_the_largest_borrowed_or_owed_and_nothing_passes_it(
    page: DebtsPage, drawn: DebtsDrawn
) -> None:
    lengths = [n for d in drawn.debts for n in (d.size, *([] if d.was is None else [d.was]))]
    assert max(lengths) == 1
    assert min(lengths) >= 0
    del page


@each_page
def test_ma496_the_debts_are_in_order_the_largest_first(page: DebtsPage, drawn: DebtsDrawn) -> None:
    figs = [d.now.amount for d in drawn.debts]
    assert figs == sorted(figs, reverse=True)
    del page


def test_ma496_two_owed_the_same_go_by_name_and_a_card_that_owes_nothing_is_last() -> None:
    _, drawn = page_of(
        of(
            c=card("A card", 0),
            z=owing("Zebra loan", 500),
            a=owing("Apple loan", 500),
            s=on_terms("Sofa", principal=100, rate="0", pays=50, first="2026-09-01", made=2),
        )
    )
    assert [d.id for d in drawn.debts] == ["a", "z", "s", "c"]


# ---------- what is said of a debt ----------


def test_ma496_a_debts_part_of_all_owed_is_the_charts_to_one_place() -> None:
    _, drawn = PAGES["cases"]
    assert debt(drawn, "interest_only").pct == "66.0%"
    assert debt(drawn, "nothing_left").pct is None


def test_ma496_shares_are_said_in_the_households_view_and_only_of_more_than_one_owner() -> None:
    _, drawn = PAGES["cases"]
    assert [(s.id, s.part) for s in debt(drawn, "three_owners").shares] == [
        ("akash", Decimal("0.5")),
        ("mashu", Decimal("0.3")),
        ("mani", Decimal("0.2")),
    ]
    assert debt(drawn, "overpaid").shares == ()
    assert {d.id for d in drawn.debts if d.shares} == {"interest_only", "three_owners"}
    _, hers = PAGES["cases, a member's"]
    assert not any(d.shares for d in hers.debts)
    assert debt(hers, "three_owners").who == "Joint"


def test_ma496_a_joint_loan_in_a_members_view_is_their_share_and_the_whole_on_its_own_page() -> None:
    _, his = EVERY["v5, his"]
    whole, part = debt(v5_page()[1], "mortgage"), debt(his, "mortgage")
    assert (whole.now.amount, part.now.amount) == (223080, 111540)
    assert part.pay is not None
    assert part.pay.fig.amount == 728
    assert part.size == whole.size, "his half of what was borrowed is his page's scale"


def test_ma496_a_debt_kept_in_another_currency_says_what_it_pays_in_its_own_too() -> None:
    rupees = debt(PAGES["cases"][1], "pre_emi").pay
    assert rupees is not None
    assert (rupees.fig.currency, rupees.own) == ("GBP", Fig(amount=Decimal(10150), currency="INR"))
    same = debt(PAGES["cases in rupees"][1], "pre_emi").pay
    assert same is not None
    assert same.own is None


def test_ma496_what_is_next_is_the_row_of_coming_up() -> None:
    page, drawn = v5_page()
    rows = {r.id: r.title for r in page.coming_up}
    for d in drawn.debts:
        assert (d.next is not None) == (d.id in rows)
        assert d.next is None or rows[d.id].endswith(f" · {d.next.what}")
    nxt = debt(drawn, "card").next
    assert nxt is not None
    assert (nxt.day, nxt.what) == ("2026-12-20", "Barclaycard bill")


def test_ma496_a_bill_whose_day_has_gone_is_not_next() -> None:
    held = of(
        c=card("Everyday card", 0, statement=("2026-11-10", 90, 5, "2026-12-05"), then=("2026-12-10", "2027-01-04"))
    )
    assert debt(page_of(held)[1], "c").next is not None
    assert debt(page_of(held, day="2027-01-05")[1], "c").next is None


def test_ma496_a_payment_on_the_31st_is_on_a_day_there_is() -> None:
    held = of(x=owing("Loan", 900, payment=100, payment_day=31))
    nxt = debt(page_of(held, day="2027-02-02")[1], "x").next
    assert nxt is not None
    assert nxt.day == "2027-02-28"
    assert (a_day("2028-02-31"), a_day("2027-04-30"), a_day("2027-02")) == ("2028-02-29", "2027-04-30", "2027-02")


def test_ma496_a_home_being_built_is_read_from_its_records_and_never_from_a_name() -> None:
    built = owing("Home loan · Lotus", 100000, "home_loan", ccy="INR", planned_payoff="2029-09", linked="flat_jaipur")
    part_drawn = owing(
        "Home loan", 100000, "home_loan", sanctioned=300000, rate="6", payment=500, planned_payoff="2029-09"
    )
    whole = owing("Home loan", 100000, "home_loan", sanctioned=100000, rate="6", payment=500, planned_payoff="2029-09")
    named = owing("Home loan (pre-EMI, under construction)", 100000, "home_loan", planned_payoff="2029-09")
    _, drawn = page_of(of(built=built, part=part_drawn, whole=whole, named=named))
    assert {d.id for d in drawn.debts if d.being_built} == {"built", "part"}


def test_ma496_a_name_comes_apart_where_it_says_who_a_debt_is_with() -> None:
    _, drawn = PAGES["cases"]
    assert (debt(drawn, "overpaid").title, debt(drawn, "overpaid").by) == ("Car loan", "Harbour")
    assert (debt(drawn, "nothing_known").title, debt(drawn, "nothing_known").by) == ("Old loan", None)


# ---------- the page's own notes ----------


@pytest.mark.parametrize(
    ("top", "step"),
    [("9999", None), ("10000", "10000"), ("70000", "10000"), ("70001", "20000"), ("265000", "50000"), ("0", None)],
)
def test_ma496_the_rail_is_the_first_step_that_leaves_seven_or_fewer(top: str, step: str | None) -> None:
    rail = rail_of(Decimal(top), "GBP")
    assert (None if rail is None else rail.fig.amount) == (None if step is None else Decimal(step))
    assert rail is None or 0 < rail.y <= 1


def test_ma496_a_debt_past_every_step_still_has_a_rail() -> None:
    rail = rail_of(Decimal(900_000_000), "INR")
    assert rail is not None
    assert rail.fig.amount == 100_000_000


def test_ma496_loans_with_no_rate_are_counted_in_words() -> None:
    assert v5_page()[1].rate_note == "Five loans have no rate on record, so they add nothing to the interest left."
    assert PAGES["one"][1].rate_note == "One loan has no rate on record, so it adds nothing to the interest left."
    assert PAGES["many"][1].rate_note is None
    zero = page_of(of(x=owing("Plan", 900, "bnpl", rate="0", payment=100)))[1]
    assert zero.rate_note is None, "0% is a rate on record"


def test_ma496_one_debt_and_twenty_five_have_the_same_shapes_and_none_has_nothing_drawn() -> None:
    assert len(PAGES["one"][1].debts) == 1
    assert len(PAGES["many"][1].debts) == 25
    reader, a = owing_world({}).read()
    page = compose_debts_page(a, reader, HOUSEHOLD_VIEW, "GBP")
    assert (page.empty, page.drawn) == (True, None)


# ---------- which end wins (section 6), and what it says ----------


@pytest.mark.parametrize(
    ("record_id", "said"),
    [
        ("interest_only", "It pays interest only. All of it is cleared in Jun 2031, the planned payoff."),
        ("payoff_sooner", "What its payments leave is cleared in Mar 2028, the planned payoff."),
        ("date_sooner", "What its payments leave is cleared in Jun 2028, its end date."),
        ("off_its_terms", "Its last payment is in Jun 2029."),
        ("three_owners", "No end on record. Its payments clear it in Apr 2029."),
        ("below_interest", "Its payment does not cover the interest, and no payoff is planned."),
        ("nothing_known", "No payment and no end on record."),
        ("date_alone", "No payment and no payoff on record. Its end date is May 2027."),
        ("nothing_left", "It was paid off in Oct 2026."),
        (
            "payoff_gone",
            (
                "No payment on record. Its planned payoff, Oct 2026, has passed and 3000 is still owed. What is left "
                "is taken as cleared in Jan 2027 until a new payoff is recorded."
            ),
        ),
    ],
)
def test_ma496_a_debt_says_how_it_ends(record_id: str, said: str) -> None:
    assert shown(debt(PAGES["cases"][1], record_id).end.say) == said


def test_ma496_the_month_the_payments_clear_it_wins_over_a_later_date_and_both_are_said() -> None:
    end = end_of(owing("Phone plan", 375, "bnpl", payment=125, ends="2027-05"))
    assert (end.how, end.month, end.label, end.recorded) == ("payments", "2027-03", "Mar 2027", "May 2027")
    assert shown(end.say) == "Its payments clear it in Mar 2027. On record it ends May 2027."
    assert end.lump is None


def test_ma496_a_date_on_record_that_has_gone_is_said_as_gone() -> None:
    plan = owing("Phone plan", 375, "bnpl", payment=125, payment_day=1, ends="2027-01")
    assert end_of(plan).how == "date"
    late = end_of(plan, day="2027-02-02")
    assert (late.how, late.label, late.recorded) == ("payments", "May 2027", "Jan 2027")
    assert shown(late.say) == "Its payments clear it in May 2027. On record it was to end in Jan 2027."
    alone = owing("Loan", 500, ends="2027-01-31")
    assert shown(end_of(alone).say).endswith("Its end date is Jan 2027.")
    assert shown(end_of(alone, day="2027-02-01").say).endswith("Its end date was Jan 2027.")


def test_ma496_a_planned_payoff_the_payments_beat_is_said_beside_the_month_they_clear_it() -> None:
    end = end_of(owing("Loan", 600, payment=200, planned_payoff="2028-01"))
    assert (end.how, end.month, end.recorded, end.lump) == ("payments", "2027-03", "Jan 2028", None)
    assert shown(end.say) == "Its payments clear it in Mar 2027, before its planned payoff in Jan 2028."
    same = end_of(owing("Loan", 600, payment=200, planned_payoff="2027-03"))
    assert (same.how, same.recorded) == ("payments", None)
    assert shown(same.say) == "Its last payment is in Mar 2027, the month of its planned payoff."


def test_ma496_a_planned_payoff_that_has_gone_clears_what_is_left_with_the_next_payment() -> None:
    owed = on_terms("Loan", principal=5000, rate="6", pays=100, first="2026-01-10", made=12, planned_payoff="2027-03")
    assert end_of(owed).label == "Mar 2027"
    late = end_of(owed, day="2027-04-23")
    assert (late.how, late.label, late.recorded) == ("payoff", "May 2027", "Mar 2027")
    assert shown(late.say) == (
        "Its planned payoff, Mar 2027, has passed and 4075 is still owed. What its payments leave is taken as cleared "
        "in May 2027 until a new payoff is recorded."
    )


def test_ma496_what_is_cleared_at_once_is_the_lump_and_never_the_payment() -> None:
    _, drawn = PAGES["cases"]
    whole = debt(drawn, "pre_emi")
    assert whole.end.lump == whole.now, "all of it, in the figure the page has for it"
    part = debt(drawn, "payoff_sooner")
    assert part.end.lump is not None
    assert part.end.frees is not None
    assert 0 < part.end.lump.amount < part.now.amount
    paid_off = debt(drawn, "overpaid").end
    assert paid_off.lump is None


def test_ma496_interest_with_no_payoff_planned_is_said_to_be_interest_only() -> None:
    end = end_of(owing("Loan", 12000, rate="6", payment=60))
    assert (end.how, end.month) == ("none", None)
    assert shown(end.say) == "It pays interest only, and no payoff is planned."
    short = end_of(owing("Loan", 12000, rate="6", payment=40, planned_payoff="2029-01"))
    assert shown(short.say) == (
        "Its payment does not cover the interest. What is left is cleared in Jan 2029, the planned payoff."
    )


def test_ma496_a_payment_that_changes_frees_the_new_one() -> None:
    owed = owing("Car finance", 6000, "car_loan", payment=300, payment_change_from="2027-06", payment_change_amount=350)
    d = debt(page_of(of(x=owed))[1], "x")
    assert d.pay is not None
    assert d.end.frees is not None
    assert (d.pay.fig.amount, d.end.frees.amount) == (300, 350)


def test_ma496_a_card_has_no_chain_and_no_end_and_is_on_the_scale() -> None:
    _, drawn = PAGES["cards"]
    owed = debt(drawn, "owed")
    assert (owed.end.how, owed.at, owed.lefts, owed.pay) == ("revolving", None, (), None)
    assert owed.size > 0
    assert drawn.loans == 0
    credit = debt(drawn, "credit")
    assert (credit.now.amount, credit.size, credit.pct) == (-35, 0, None)


def test_ma496_overpaid_twice_in_a_month_is_counted_twice() -> None:
    twice = on_terms(
        "Loan",
        principal=5000,
        rate="6",
        pays=200,
        first="2026-06-01",
        made=7,
        events=(overpaid("2026-08-09", 300), overpaid("2026-08-20", 500)),
    )
    once = on_terms(
        "Loan", principal=5000, rate="6", pays=200, first="2026-06-01", made=7, events=(overpaid("2026-08-09", 800),)
    )
    assert twice.left == once.left
    ends = [end_of(x) for x in (twice, once)]
    assert ends[0] == ends[1]


def test_ma496_it_says_which_day_it_is_drawn_on() -> None:
    assert page_of(one())[1].today == "2026-12-24"
    assert v5_page()[1].today == "2026-12-02"


# ---------- what a debt is, for its picture and for the search (MA-503, MA-502) ----------


def test_ma503_every_debt_says_what_it_is_where_and_the_home_it_bought() -> None:
    held = owing_world(
        {
            "a": owing("Mortgage · Willow", 90000, "mortgage"),
            "b": owing("Home loan · Lotus", 80000, "home_loan", ccy="INR", linked="flat_jaipur"),
            "c": owing("Home loan · Banyan", 70000, "home_loan", ccy="INR", linked="home"),
            "d": owing("Phone plan", 300, "bnpl"),
            "e": card("Everyday card", 20),
        }
    )
    _, drawn = page_of(held)
    assert {d.id: (d.what, d.where, d.form) for d in drawn.debts} == {
        "a": ("mortgage", "GB", "house"),
        "b": ("home_loan_building", "IN", "building"),
        "c": ("home_loan", "IN", "house"),
        "d": ("bnpl", "GB", None),
        "e": ("credit_card", "GB", None),
    }


@each_page
def test_ma503_a_loan_being_built_is_the_word_and_the_flag_alike(page: DebtsPage, drawn: DebtsDrawn) -> None:
    for d in drawn.debts:
        assert (d.what == "home_loan_building") == (d.being_built and d.kind == "home_loan"), d.id
    del page


@pytest.mark.parametrize(
    ("name", "held"),
    [
        ("Home loan · Lotus Bank (Park Road)", "Lotus Bank"),
        ("Car loan · Harbour", "Harbour"),
        ("Car loan · Harbour (van, left open", "Harbour"),
        ("Old loan", None),
        ("Old loan · (Park Road)", None),
        ("Personal loan · Mashu", None),
    ],
)
def test_ma502_who_a_debt_is_with_is_its_lender_alone(name: str, held: str | None) -> None:
    """The place in its brackets stays in `by`; a member's name after the dot is no lender."""
    assert debt(page_of(of(x=owing(name, 500)))[1], "x").held == held


@each_page
def test_ma502_the_types_count_every_debt_and_add_up_to_what_is_owed(page: DebtsPage, drawn: DebtsDrawn) -> None:
    assert sum(t.count for t in drawn.types) == len(drawn.debts)
    assert sum(t.fig.amount for t in drawn.types) == page.summary.hero.total.amount
    for t in drawn.types:
        held = [d for d in drawn.debts if d.what == t.what]
        assert (t.count, t.fig.amount) == (len(held), sum(d.now.amount for d in held))
    assert len({t.what for t in drawn.types}) == len(drawn.types)
    figs = [t.fig.amount for t in drawn.types]
    assert figs == sorted(figs, reverse=True)


def test_ma502_two_types_that_owe_the_same_go_in_the_words_order() -> None:
    _, drawn = page_of(of(p=owing("Plan", 500, "bnpl"), c=owing("Car", 500, "car_loan"), x=card("Card", 0)))
    assert [(t.what, t.count) for t in drawn.types] == [("car_loan", 1), ("bnpl", 1), ("credit_card", 1)]


def test_ma505_a_scale_may_be_cut_finer_than_the_pages() -> None:
    fine = rail_of(Decimal(265000), "GBP", 15)
    assert fine is not None
    assert fine.fig.amount == 20000

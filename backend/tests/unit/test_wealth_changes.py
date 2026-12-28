"""MA-492 (option 3a): what rose or fell, in one shape: the maker of a `Change`, then every place that sends one: a row,
a kind, the page, the steps of a trail, and Home's months, loans and deposits. The households are household-v5 and the
made-up ones of `tests/accounts.py`, `tests/pensions.py` and `tests/home_page.py`; no figure here is anyone's."""

import re
from collections.abc import Iterator
from decimal import Decimal
from typing import cast

import pytest
from pydantic import BaseModel

from mypaisa_agent.domain.assets import AssetFilters, AssetsPage, Change, ListRow, SheetTrail, Trail, TrailStep
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.home_page import HomeMonths, Stat
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.assets import compose_assets
from mypaisa_agent.wealth.changes import change, cleared, of_loan, of_month, of_page, of_record, of_some, to_come
from mypaisa_agent.wealth.debts import month_year
from mypaisa_agent.wealth.home_page import compose_home
from mypaisa_agent.wealth.parts import paise_fig
from mypaisa_agent.wealth.rounding import sum_of
from tests import home_page as homes
from tests.accounts import Accounts, account, paid
from tests.home_page import Item, deposit, household, loan
from tests.pensions import FOUR_TOTALS, MONTHLY, Pot, monthly, pensions
from tests.unit.test_wealth_assets import CURRENCIES, VIEWS, group, page

SIGN = re.compile("[\u25b2\u25bc+\u2212-]")
MONTH = re.compile(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}\b")


def d(n: str | int) -> Decimal:
    return Decimal(n)


def made(c: Change | None) -> Change:
    assert c is not None
    return c


def told(c: Change | None) -> tuple[str, bool, int, str | None, str | None, str | None]:
    c = made(c)
    return c.way, c.good, int(c.fig.amount), c.pct, c.size, c.words


def note(c: Change | None) -> str:
    """The sentence as it reads, in pounds: "£1,240 more than the £10,000 put in"."""
    return "".join(b.text or (f"\u00a3{b.fig.amount:,}" if b.fig else "") for b in made(c).note)


def changes_in(value: object) -> Iterator[Change]:
    """Every change in a document, at any depth."""
    if isinstance(value, Change):
        yield value
    elif isinstance(value, BaseModel):
        for name in type(value).model_fields:
            yield from changes_in(getattr(value, name))
    elif isinstance(value, tuple):
        for item in cast("tuple[object, ...]", value):
            yield from changes_in(item)


# ---------- one maker ----------


@pytest.mark.parametrize(
    ("gain", "pct", "size"),
    [
        ("9.99", "10.0%", "small"),
        ("10", "10.0%", "medium"),
        ("49.99", "50.0%", "medium"),
        ("50", "50.0%", "large"),
        ("100", "100.0%", "large"),
        ("161.4", "161.4%", "large"),
        ("0.5", "0.5%", "small"),
    ],
)
def test_ma492_the_size_is_the_per_cents_before_it_is_rounded(gain: str, pct: str, size: str) -> None:
    for n in (d(gain) * 100, -d(gain) * 100):
        c = made(change(n, "GBP", base=d(10000)))
        assert (c.pct, c.size) == (pct, size)


def test_ma492_the_size_is_never_from_the_pounds() -> None:
    assert made(change(d(900_000), "GBP", base=d(10_000_000))).size == "small"
    assert made(change(d(6), "GBP", base=d(10))).size == "large"


def test_ma492_an_asset_up_is_good_and_a_debt_down_is_good() -> None:
    assert [told(change(d(n), "GBP", base=d(1000), owed=owed))[:3] for n in (200, -200) for owed in (False, True)] == [
        ("up", True, 200),
        ("up", False, 200),
        ("down", False, 200),
        ("down", True, 200),
    ]


def test_ma492_what_did_not_move_has_no_change() -> None:
    assert change(d(0), "GBP", base=d(1000)) is None
    assert change(d("0.4"), "GBP", base=d(1)) is None  # it would read "£0"
    assert change(d("-0.4"), "GBP", base=d(1)) is None
    assert made(change(d("0.40"), "GBP", base=d(1), shown=paise_fig)).fig.amount == d("0.40")
    assert change(d("0.004"), "GBP", base=d(1), shown=paise_fig) is None


def test_ma492_with_nothing_to_measure_against_it_is_an_amount_alone() -> None:
    for base in (d(0), d(-500)):
        assert told(change(d(200), "GBP", base=base)) == ("up", True, 200, None, None, None)


def test_ma492_a_move_too_small_to_read_as_a_per_cent_never_says_none() -> None:
    assert made(change(d(5), "GBP", base=d(100_000))).pct == "under 0.1%"
    assert made(change(d(50), "GBP", base=d(100_000))).pct == "0.1%"


def test_ma492_a_debt_is_all_paid_off_only_when_nothing_is_left() -> None:
    owes = Decimal(319303)
    assert [
        made(change(left - owes, "GBP", base=owes, owed=True)).pct for left in (d(0), d(44), d(319), d(-10_000))
    ] == ["100%", "over 99.9%", "99.9%", "103.1%"]


def test_ma492_the_amount_is_a_size_with_no_sign_and_no_triangle() -> None:
    fell = made(change(d(-1240), "INR", base=d(10_000)))
    assert (fell.fig.amount, fell.fig.currency, fell.fig.pre, fell.fig.post) == (1240, "INR", None, None)
    assert SIGN.search(fell.pct or "") is None


def test_ma492_a_sum_rounded_to_add_up_is_measured_before_it_was() -> None:
    """£3 of £31 is 9.7%; the £2.60 of £31.40 it was is 8.3%, whatever else the page rounds."""
    c = made(of_some(d(3), d(31), 2, "GBP", exact=(d("2.60"), d("31.40"))))
    assert told(c) == ("up", True, 3, "8.3%", "small", None)
    assert note(c) == "8.3% of the £31 put in, gained on 2 records"
    assert made(of_page(d(3), d(0), d(31), "GBP", told=2, untold=0, exact=(d("2.60"), d("31.40")))).pct == "8.3%"


# ---------- a record ----------


def test_ma492_a_record_is_measured_against_what_went_in() -> None:
    assert note(of_record(d(1240), d(10_000), d(0), "GBP")) == "£1,240 more than the £10,000 put in"
    assert note(of_record(d(-1240), d(10_000), d(0), "GBP")) == "£1,240 less than the £10,000 put in"
    assert note(of_record(d(1240), d(10_000), d(500), "GBP")) == (
        "£1,240 more than the £10,000 put in, counting the £500 withdrawn"
    )
    assert of_record(d(1240), d(0), d(0), "GBP") is None


def row(doc: AssetsPage, record_id: str) -> ListRow:
    (found,) = [r for g in doc.groups for r in g.rows if r.id == record_id]
    return found


def test_ma492_a_row_says_its_change_as_its_gain_does() -> None:
    for view in VIEWS:
        for g in page(view).groups:
            for r in g.rows:
                assert (r.gain is None) == (r.change is None), r.id
                if r.gain is None or r.change is None:
                    continue
                assert (r.gain.up, r.gain.pct) == (r.change.way == "up", r.change.pct), r.id
                assert r.change.good == r.gain.up, r.id
                assert r.change.fig.currency == r.fig.currency, r.id


def test_ma492_a_rows_change_is_at_the_views_share_of_it() -> None:
    whole, half = row(page(), "home").change, row(page("mashu"), "home").change
    assert told(whole) == ("up", True, 85000, "25.8%", "medium", None)
    assert note(whole) == "£85,000 more than the £330,000 paid for it"
    assert told(half) == ("up", True, 42500, "25.8%", "medium", None)
    assert note(half) == "£42,500 more than the £165,000 paid for it"


def test_ma492_a_pension_grew_by_an_amount_of_nothing_on_record() -> None:
    reader, a = pensions({"x": Pot(monthly(MONTHLY), FOUR_TOTALS)}).read()
    doc = compose_assets(a, reader, HOUSEHOLD_VIEW, "GBP", AssetFilters())
    r = row(doc, "x")
    assert r.gain is not None
    assert r.gain.fig is not None
    assert told(r.change) == ("up", True, int(r.gain.fig.amount), None, None, None)
    assert note(r.change) == f"£{r.gain.fig.amount:,} more than was paid in, over the time payments are on record"
    assert doc.groups[0].changes == (r.change,)
    assert doc.change is None  # never a part of what went in (MA-471), so the page counts none of it


# ---------- a kind and the page ----------


def test_ma492_a_kind_says_what_rose_then_what_fell_and_on_how_many() -> None:
    changes = group(page(), "investments").changes
    assert changes is not None
    assert [told(c) for c in changes] == [
        ("up", True, 53640, "58.2%", "large", None),
        ("down", False, 4593, "5.0%", "small", None),
    ]
    assert [note(c) for c in changes] == [
        "58.2% of the £92,184 put in, gained on 21 records",
        "5.0% of the £92,184 put in, lost on 2 records",
    ]
    homes_rose = group(page(), "property").changes
    assert homes_rose is not None
    assert [note(c) for c in homes_rose] == [
        "32.4% of the £388,994 paid for the homes with a price on record, gained on 2 records"
    ]
    assert group(page(), "cash").changes is None
    assert group(page(), "pensions").changes is None  # none has two values on record


def test_ma492_one_record_and_no_base_read_plainly() -> None:
    assert note(of_some(d(50), d(500), 1, "GBP")) == "10.0% of the £500 put in, gained on 1 record"
    assert note(of_some(d(-50), d(0), 2, "GBP")) == "lost on 2 records"


def test_ma492_the_page_is_what_rose_less_what_fell_and_says_what_it_leaves_out() -> None:
    c = page().change
    assert told(c) == ("up", True, 177169, "32.2%", "medium", "gained, on record")
    assert note(c) == (
        "£181,762 up and £4,593 down, on the 44 records that say what went in. "
        "The other 43 do not, so nothing here counts them."
    )
    assert (
        note(of_page(d(0), d(20), d(100), "GBP", told=1, untold=0))
        == "£20 down, on the 1 record that says what went in."
    )
    assert told(of_page(d(0), d(20), d(100), "GBP", told=1, untold=1))[-1] == "lost, on record"
    assert note(of_page(d(20), d(0), d(100), "GBP", told=2, untold=1)).endswith(
        "The other 1 does not, so nothing here counts them."
    )
    assert of_page(d(20), d(20), d(100), "GBP", told=2, untold=0) is None


@pytest.mark.parametrize("filters", [AssetFilters(), AssetFilters(country="IN"), AssetFilters(kind="investments")])
@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma492_the_kinds_add_up_to_the_page_and_every_bar_says_the_same(
    view: str, currency: Currency, filters: AssetFilters
) -> None:
    doc = page(view, currency, filters)
    net = d(0)
    for g in doc.groups:
        assert g.bar is not None
        rose = [c.fig for c in g.changes or () if c.way == "up"]
        fell = [c.fig for c in g.changes or () if c.way == "down"]
        assert rose == ([g.bar.rose] if g.bar.rose else [])
        assert fell == ([g.bar.fell] if g.bar.fell else [])
        net += sum_of([f.amount for f in rose]) - sum_of([f.amount for f in fell])
    if net == 0:
        assert doc.change is None
        return
    c = made(doc.change)
    assert (c.fig.amount, c.way == "up", c.good, c.fig.currency) == (abs(net), net > 0, net > 0, currency)


# ---------- the steps of a trail ----------


def step(t: Trail | SheetTrail | None, way: str) -> TrailStep:
    assert t is not None
    (found,) = [s for s in t.steps or () if s.way == way]
    return found


def test_ma492_only_what_rose_and_what_fell_are_changes_in_a_trail() -> None:
    doc = page()
    for t in (doc.trail, *(g.trail for g in doc.groups)):
        if t is None:
            continue
        for s in t.steps:
            if s.way in {"up", "down"}:
                assert (made(s.change).fig, made(s.change).way) == (s.fig, s.way)
            else:
                assert s.change is None
    rose = step(doc.trail, "up")
    assert note(rose.change) == "34.8% of the £160,899 put in, gained on 25 records"
    # as many as the page lists under the step
    listed = [r for g in doc.groups for r in g.rows if any(p.way == "up" for p in r.moved or ())]
    assert len(listed) == 25


def test_ma492_a_sheets_step_is_to_the_penny_and_measured_as_its_row_is() -> None:
    held = account("2026-06-30:2400 2026-12-21:2585.40", "2026-01-05:2500 2026-07-01:500.25 2026-08-03:-200")
    accounts = Accounts({"x": held}).add("x", paid("2026-09-01", "-12.35", note="Fee for the quarter"))
    reader, a = accounts.read()
    t = compose_asset(a, reader, "x", "GBP").trail
    fell = step(t, "down")
    assert fell.fig.amount == d("202.50")
    assert told(fell.change)[:2] == ("down", False)
    assert (made(fell.change).fig, made(fell.change).pct, made(fell.change).size) == (fell.fig, "6.7%", "small")
    assert note(fell.change) == ("£202.50 less than the £3,000.25 put in, counting the £212.35 withdrawn")
    r = row(compose_assets(a, reader, HOUSEHOLD_VIEW, "GBP", AssetFilters()), "x")
    assert (made(r.change).pct, made(r.change).size) == ("6.7%", "small")


# ---------- Home ----------


def home(held: Accounts, view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP") -> HomeMonths:
    h, reader = homes.figures(held)
    found = compose_home(h, reader, view, currency).page
    assert found is not None
    return found


BOARD = homes.board()
OWES_MORE = homes.owes_more()
CLEARS = loan("Loan", 5000, pays=100)  # fifty payments from January 2027


@pytest.mark.parametrize("held", [BOARD, OWES_MORE, homes.nothing_ends(), homes.nothing_owed()])
@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma492_every_month_is_measured_against_today(held: Accounts, view: str, currency: Currency) -> None:
    p = home(held, view, currency)
    today, last = p.months[0], p.months[-1]
    for i, month in enumerate(p.months):
        to = month if i else last
        by = to.label
        for sent, now, then, owed in (
            (month.owed_change, to.owed.amount, today.owed.amount, True),
            (month.net_change, to.net.amount, today.net.amount, False),
        ):
            if now == then:
                assert sent is None
                continue
            c = made(sent)
            assert (c.fig.amount, c.way) == (abs(now - then), "up" if now > then else "down")
            assert c.good == ((now < then) if owed else (now > then))
            assert (c.pct is None) == (c.size is None) == (then <= 0)
            assert by in note(c)
            assert (c.words or "").endswith("than today" if i else f"by {by}")


def test_ma492_the_boards_today_says_what_is_on_its_way_and_a_month_how_far_it_has_come() -> None:
    p = home(BOARD)
    today, may = p.months[0], next(m for m in p.months if m.label == "May 2027")
    assert told(today.owed_change) == ("down", True, 245573, "76.9%", "large", "less owed by Oct 2045")
    assert note(today.owed_change) == "76.9% less than the £319,303 owed today, by Oct 2045 if every payment is made"
    assert told(today.net_change) == ("up", True, 245573, "28.6%", "medium", "more by Oct 2045")
    assert note(today.net_change) == "28.6% more than today\u2019s £859,224, by Oct 2045 if every payment is made"
    assert made(may.owed_change).words == "less owed than today"
    assert made(may.net_change).words == "more than today"


def test_ma492_with_nothing_of_ours_today_net_worth_rises_by_an_amount_alone() -> None:
    c = home(OWES_MORE).months[0].net_change
    assert told(c) == ("up", True, 245573, None, None, "more by Oct 2045")
    assert note(c) == "£245,573 more than today, by Oct 2045 if every payment is made"


def test_ma492_when_every_loan_is_paid_off_all_of_what_is_owed_is() -> None:
    c = home(household({"savings": Item("Savings", "savings_account", 50000), "l": CLEARS})).months[0].owed_change
    assert told(c) == ("down", True, 5000, "100%", "large", "less owed by Feb 2031")
    assert note(c) == "All £5,000 owed today is paid off, by Feb 2031 if every payment is made"


def test_ma492_a_debt_that_grows_is_up_and_bad() -> None:
    c = of_month(d(1100), d(1000), "GBP", "May 2027", owed=True, ahead=False)
    assert told(c) == ("up", False, 100, "10.0%", "medium", "more owed than today")
    n = of_month(d(900), d(1000), "GBP", "May 2027", owed=False, ahead=True)
    assert told(n) == ("down", False, 100, "10.0%", "medium", "less by May 2027")
    assert note(of_loan(d(1100), d(1000), "GBP", "May 2027")) == "£100 more owed by May 2027 than today\u2019s £1,000"


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma492_a_loan_empties_until_all_of_it_is_paid_off(view: str, currency: Currency) -> None:
    for x in home(BOARD, view, currency).loans:
        today = x.left[0].fig.amount
        assert x.left[0].change is None  # today itself
        for left in x.left[1:]:
            if left.fig.amount == today:
                assert left.change is None
            else:
                assert told(left.change)[:3] == ("down", True, today - left.fig.amount)
                assert told(left.change)[-1] == "less owed than today"
                assert MONTH.search(note(left.change))
        if x.at_month is None:
            assert x.cleared is None  # it stays, so nothing says it is paid off
        else:
            assert told(x.cleared) == ("down", True, int(today), "100%", "large", "paid off")
            assert note(x.cleared).endswith(f"owed today is paid off by {x.end_label}")


def stat(p: HomeMonths, stat_id: str) -> Stat | None:
    return next((s for s in p.total.stats if s.id == stat_id), None)


def test_ma492_still_to_come_says_by_when_the_last_deposit_pays() -> None:
    s = stat(home(BOARD), "to_come")
    assert s is not None
    assert told(s.change) == ("up", True, 25802, "2.2%", "small", "by Nov 2029")
    assert note(s.change) == "2.2% more than today\u2019s £1,178,527, once every deposit has paid out by Nov 2029"
    assert all(x.change is None for x in home(BOARD).total.stats if x.id != "to_come")


def test_ma492_still_to_come_with_no_day_to_say_it_by_is_the_figure_alone() -> None:
    saver = deposit("Saver", 1000, "2027-03-01", 1050, ccy="GBP")
    undated = Item("Bond", "fixed_deposit", 1000, sums={"at_maturity": 1100})
    gone_by = deposit("Old saver", 1000, "2026-03-01", 1050, ccy="GBP")
    for items in ({"a": saver, "b": undated}, {"a": gone_by}):
        s = stat(home(household(items)), "to_come")
        assert s is not None
        assert s.fig.amount > 0
        assert s.change is None
    paid_back = stat(home(household({"a": deposit("Saver", 1000, "2027-03-01", 900, ccy="GBP")})), "to_come")
    assert paid_back is not None
    assert told(paid_back.change) == ("down", False, 100, "10.0%", "medium", "by Mar 2027")


def test_ma492_home_builders_with_nothing_owned_today() -> None:
    assert (
        note(to_come(d(50), d(0), "GBP", "Mar 2027"))
        == "£50 more than today, once every deposit has paid out by Mar 2027"
    )
    assert cleared(d(0), "GBP", "Mar 2027") is None
    assert month_year("2027-03") == "Mar 2027"


# ---------- every one of them ----------


def test_ma492_no_change_anywhere_is_nothing_or_has_a_sign_and_a_forecast_says_by_when() -> None:
    owed = household({"savings": Item("Savings", "savings_account", 50000), "l": CLEARS})
    documents = [page(view, currency) for view in VIEWS for currency in CURRENCIES]
    ahead = [home(held, view) for held in (BOARD, OWES_MORE, owed) for view in VIEWS]
    found = [c for doc in (*documents, *ahead) for c in changes_in(doc)]
    assert len(found) > 1000
    for c in found:
        assert c.fig.amount > 0
        assert (c.fig.pre, c.fig.post) == (None, None)
        assert (c.pct is None) == (c.size is None)
        assert SIGN.search((c.pct or "") + (c.words or "")) is None
        assert not re.search("[£₹$€]", " ".join([c.words or "", *(b.text or "" for b in c.note)]))
        assert c.note
    for doc in ahead:
        for c in changes_in(doc):
            assert MONTH.search(note(c)), c

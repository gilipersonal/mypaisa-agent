"""MA-459 (investments-design §3): every investment together: the combined curve, the combined return with each of its
edge cases, the group's totals against the list's own, and the lists once an account is held."""

from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import CurveSection, ReturnCell, ReturnsSection, SingleSection
from mypaisa_agent.domain.assets import AssetFilters, AssetsPage, ListGroup, XirrWorking
from mypaisa_agent.domain.investments import AccountRow, InvestmentsPage
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.services.masking import mask_document
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.assets import compose_assets
from mypaisa_agent.wealth.investments import compose_investments
from mypaisa_agent.wealth.own_owe import compose_own_owe
from mypaisa_agent.wealth.returns import growth_of
from mypaisa_agent.wealth.xirr_words import xirr_chip
from tests.accounts import BOARD, Accounts, Board, account, dated, only, paid
from tests.unit.test_wealth_accounts import A_SIGN, plain, said, walk

MINUS = "\u2212"
MASHUS = "Mashu\u2019s Stocks and Shares ISA"
MANIS = "Mani\u2019s Demat account"
CURRENCIES: tuple[Currency, ...] = ("GBP", "INR", "USD", "EUR")


def page_of(
    held: Accounts, view: str = "household", currency: Currency = "GBP", member: str = "akash"
) -> InvestmentsPage:
    reader, a = held.read(member)
    return compose_investments(a, reader, view, currency)


def list_of(held: Accounts, view: str = "household", currency: Currency = "GBP") -> AssetsPage:
    reader, a = held.read()
    return compose_assets(a, reader, view, currency, AssetFilters())


def group_of(page: AssetsPage) -> ListGroup:
    (found,) = [g for g in page.groups if g.id == "investments"]
    return found


def curve_of(page: InvestmentsPage) -> CurveSection:
    (found,) = [s for s in page.sections if isinstance(s, CurveSection)]
    return found


def cell(page: InvestmentsPage, cell_id: str) -> ReturnCell:
    (returns,) = [s for s in page.sections if isinstance(s, ReturnsSection)]
    (found,) = [c for c in returns.cells if c.id == cell_id]
    return found


def foot_of(page: InvestmentsPage) -> list[str]:
    (returns,) = [s for s in page.sections if isinstance(s, ReturnsSection)]
    return [plain(line) for line in returns.foot or ()]


def working(page: InvestmentsPage) -> XirrWorking:
    chip = cell(page, "xirr").chip
    assert chip is not None
    return chip.working


def rows_of(page: InvestmentsPage) -> dict[str, AccountRow]:
    return {r.id: r for g in page.groups for r in g.rows}


@pytest.fixture(scope="module")
def board() -> Accounts:
    return Accounts()


# ---------- the board's figures ----------


def test_ma459_the_group_is_the_boards(board: Accounts) -> None:
    page = page_of(board)
    assert (page.over, page.title) == ("6 accounts · Akash, Mashu and Mani · UK and India", "Investments")
    assert (said(page.total), said(page.alt), page.alt_note) == ("59140 GBP", "6505400 INR", "£1 = ₹110 today")
    put, out, gain, xirr = (cell(page, i) for i in ("put_in", "taken_out", "gain", "xirr"))
    assert (said(put.fig), plain(put.note)) == ("52600 GBP", "5 of the 6 accounts")
    assert (said(out.fig), plain(out.note)) == ("1500 GBP", "from Akash\u2019s Stocks and Shares ISA")
    assert (gain.label, said(gain.fig), gain.pct, gain.up) == ("Gain", "▲ 6040 GBP", "11.5%", True)
    assert (xirr.text, plain(xirr.note)) == ("7.0%", "a year, part assumed: 4 solved, 2 at the default 6%")
    assert xirr.chip is not None
    assert (xirr.chip.text, xirr.chip.tone) == ("2 of 6 default", "pause")
    (left_out,) = foot_of(page)
    assert left_out == (
        "Mani\u2019s Demat account (220000 INR, 2000 GBP) is in the total but not in the gain: nothing says yet what "
        "was put in."
    )
    assert [(g.label, said(g.total), [r.id for r in g.rows]) for g in page.groups] == [
        ("Akash", "44180 GBP", ["isa", "demat", "gia"]),
        ("Mashu", "12960 GBP", ["isa_m", "folio"]),
        ("Mani", "2000 GBP", ["demat_m"]),
    ]


def test_ma459_the_combined_return_says_what_was_solved_and_what_was_assumed(board: Accounts) -> None:
    w = working(page_of(board))
    assert w.title == "XIRR 7.0% a year, part of it assumed"
    assert w.parts is not None
    assert [(p.label, said(p.fig), p.share_text, p.note) for p in w.parts] == [
        (
            "Solved: 7.18%",
            "48500 GBP",
            "82.0%",
            "4 accounts with dated payments, solved together over 92 flows",
        ),
        (
            "Assumed: 6.00%",
            "10640 GBP",
            "18.0%",
            f"2 accounts with no dated payment in, {MASHUS} and {MANIS}, at the household\u2019s default",
        ),
    ]
    assert plain(w.sum) == "(48500 GBP × 7.18% + 10640 GBP × 6.00%) ÷ 59140 GBP = 6.97%"  # noqa: RUF001 - as shown


def test_ma459_the_return_is_one_rate_in_every_currency(board: Accounts) -> None:
    for currency in CURRENCIES:
        page = page_of(board, currency=currency)
        w = working(page)
        assert (cell(page, "xirr").text, cell(page, "gain").pct) == ("7.0%", "11.5%"), currency
        assert w.parts is not None
        assert [p.label for p in w.parts] == ["Solved: 7.18%", "Assumed: 6.00%"], currency
        assert sum(p.fig.amount for p in w.parts) == page.total.amount, currency


def test_ma459_a_plain_sum_of_the_boards_own_payments_gives_the_solved_rate(board: Accounts) -> None:
    """The pooled 7.18% against a bisection in floats over the board's payments, rupees at 110."""
    flows: list[tuple[int, float]] = []
    for i in ("isa", "gia", "demat", "folio"):
        rate = 110 if BOARD[i].ccy == "INR" else 1
        flows += [(d.toordinal(), -float(n) / rate) for d, n in dated(BOARD[i].flows)]
        day, value = dated(BOARD[i].balances)[-1]
        flows.append((day.toordinal(), float(value) / rate))
    first = min(d for d, _ in flows)
    low, high = -0.9, 1.0
    for _ in range(200):
        mid = (low + high) / 2
        net = sum(n / (1 + mid) ** ((d - first) / 365.25) for d, n in flows)
        low, high = (mid, high) if net > 0 else (low, mid)
    parts = working(page_of(board)).parts
    assert parts is not None
    assert parts[0].label == f"Solved: {low * 100:.2f}%"


def test_ma459_each_row_is_in_its_own_currency_and_says_its_day(board: Accounts) -> None:
    rows = rows_of(page_of(board))
    demat, isa_m, demat_m = rows["demat"], rows["isa_m"], rows["demat_m"]
    assert (demat.sub, said(demat.put_in), said(demat.fig), said(demat.alt)) == (
        "Tulsi Securities · India",
        "880000 INR",
        "1100000 INR",
        "10000 GBP",
    )
    assert (demat.when, isa_m.when, demat_m.when) == ("today", "on Fri 18 Dec 2026", "on Wed 30 Sep 2026")
    assert isa_m.gain is not None
    assert (isa_m.gain.word, said(isa_m.gain.fig), isa_m.gain.pct) == ("Loss", "▼ 360 GBP", f"{MINUS}4.0%")
    assert (isa_m.xirr.text, isa_m.xirr.tone, isa_m.alt) == ("6% · Default", "pause", None)
    assert (demat_m.put_in, demat_m.gain) == (None, None)
    assert rows["gia"].xirr.text == f"XIRR {MINUS}5.4%"


# ---------- the combined curve ----------


def test_ma459_a_dot_falls_only_on_a_day_a_balance_was_recorded_and_adds_the_last_known_of_each(
    board: Accounts,
) -> None:
    curve = curve_of(page_of(board))
    drawn = {i: dated(BOARD[i].balances) for i in ("isa", "gia", "demat", "folio")}
    recorded = sorted({d for held in drawn.values() for d, _ in held})
    assert [p.day for p in curve.points] == [d.isoformat() for d in recorded]
    for p, day in zip(curve.points, recorded, strict=True):
        total = gain = Decimal(0)
        for i, held in drawn.items():
            known = [(d, n) for d, n in held if d <= day]
            if not known:
                continue  # it joins at its first balance
            last, n = known[-1]
            rate = Decimal(110 if BOARD[i].ccy == "INR" else 1)
            net = sum((x for d, x in dated(BOARD[i].flows) if d <= last), Decimal(0))
            total += n / rate
            gain += (n - net) / rate
        assert p.balance.amount == round(total), p.day
        assert p.gain is not None
        assert (-p.gain.fig.amount if p.gain.word == "Loss" else p.gain.fig.amount) == round(gain), p.day


def test_ma459_todays_dot_is_the_boards_and_the_curve_says_how_it_adds(board: Accounts) -> None:
    curve = curve_of(page_of(board))
    today = curve.points[-1]
    assert today.gain is not None
    assert (said(today.balance), said(today.money_in)) == ("48500 GBP", "42100 GBP")
    assert (said(today.gain.fig), today.gain.pct) == ("▲ 6400 GBP", "14.7%")
    assert [s.day for s in curve.steps] == [p.day for p in curve.points]
    assert curve.marks == ()
    assert "Last known balance" in curve.foot
    assert "rupees at today\u2019s rate" in curve.foot
    assert curve.foot.endswith("The other 2 accounts are not in it.")
    tax = next(r for r in curve.ranges if r.id == "tax")
    assert (tax.start, plain(tax.said)) == (
        "2026-04-05",
        "From 38020 GBP on Sun 5 Apr 2026: 5600 GBP paid in, and the investments gained ▲ 4880 GBP.",
    )


def test_ma459_a_range_an_account_joins_in_does_not_call_its_older_payments_paid_in() -> None:
    held = Accounts(
        {
            "a": account("2025-12-31:1000 2026-12-01:1100", "2025-01-05:900"),
            "b": account("2026-06-30:500 2026-12-01:550", "2020-01-05:400"),
        }
    )
    by_id = {r.id: r for r in curve_of(page_of(held)).ranges}
    assert by_id["1y"].off is None
    assert by_id["1y"].said is None  # b joins in June; its 400 was paid in years ago
    assert plain(by_id["6m"].said).startswith("From 1500 GBP on Tue 30 Jun 2026: nothing paid in")


def test_ma459_a_group_all_in_india_keeps_indias_tax_year() -> None:
    page = page_of(Accounts(only("demat", "folio")))
    tax = next(r for r in curve_of(page).ranges if r.id == "tax")
    assert tax.xs[0].label == "1 Apr"
    assert page.over == "2 accounts · Akash and Mashu · India"


def test_ma459_no_account_with_a_history_is_no_curve(board: Accounts) -> None:
    (first, _) = page_of(board, view="mani").sections
    assert isinstance(first, SingleSection)
    assert first.title == "No curve yet"
    balances_only = page_of(Accounts({"a": account("2026-06-30:5 2026-12-01:6")})).sections[0]
    assert isinstance(balances_only, SingleSection)


# ---------- the return's edges (section 3's table) ----------


SOLVED = account("2026-01-01:1000 2026-12-21:1210", "2025-12-21:1100")
UNDATED = account("2026-12-21:900", invested="1000")


def test_ma459_every_account_solved_has_nothing_assumed() -> None:
    page = page_of(Accounts({"a": SOLVED, "b": SOLVED}))
    xirr = cell(page, "xirr")
    assert (xirr.text, plain(xirr.note)) == ("10.0%", "a year, from 2 payments")
    assert xirr.chip is not None
    assert (xirr.chip.text, xirr.chip.tone, xirr.chip.working.parts) == ("From pay-ins", "neutral", None)
    w = xirr.chip.working  # both balances were read on one day, so every payment is listed, with whose it is
    assert w.payments is not None
    assert [(r.what, said(r.paid), said(r.worth)) for r in w.payments.rows] == [
        ("Akash\u2019s Account", "1100 GBP", "1210 GBP"),
        ("Akash\u2019s Account", "1100 GBP", "1210 GBP"),
    ]
    assert (said(w.payments.total.paid), said(w.payments.total.worth)) == ("2200 GBP", "2420 GBP")
    assert plain(cell(page, "put_in").note) == "both accounts"
    assert w.lead is not None
    assert w.lead[-1].text == " today. That is what these accounts hold."


def test_ma462_ac6_accounts_read_on_different_days_say_how_they_join_and_claim_no_total() -> None:
    other = account("2026-01-01:1000 2026-12-18:1210", "2025-12-21:1100")
    w = working(page_of(Accounts({"a": SOLVED, "b": other})))
    assert (w.payments, w.steps) == (None, None)
    assert w.intro is not None
    assert "open an account to see its payments add up" in w.intro


def test_ma462_ac6_the_one_account_is_its_own_working_in_the_pages_currency() -> None:
    held = Accounts(only("demat"))
    ours = working(page_of(held))
    reader, a = held.read("akash")
    (holding,) = [h for h in a.figures.holdings if h.record.record_id == "demat"]
    chip = xirr_chip(a, reader, holding, growth_of(holding, a.history["demat"], a.settings))
    assert chip is not None
    own = chip.working
    assert ours.payments is not None
    assert own.payments is not None
    assert [(r.day, r.what, r.span) for r in ours.payments.rows] == [(r.day, r.what, r.span) for r in own.payments.rows]
    assert (ours.title, said(ours.payments.total.worth)) == (own.title, "10000 GBP")  # 11,00,000 rupees at 110


def test_ma459_no_account_solved_is_the_default_and_says_not_earned_below_what_went_in() -> None:
    xirr = cell(page_of(Accounts({"a": UNDATED})), "xirr")
    assert (xirr.text, plain(xirr.note)) == ("6.0%", "assumed, not earned: the accounts are below what went in")
    assert xirr.chip is not None
    assert (xirr.chip.method, xirr.chip.text) == ("default", "Default")
    unknown = cell(page_of(Accounts({"a": account("2026-12-21:900")})), "xirr")
    assert plain(unknown.note) == "assumed until the dates are on record"


def test_ma459_an_account_with_withdrawals_alone_is_at_the_default() -> None:
    drawn = account("2026-12-21:900", "2026-05-05:-50")
    page = page_of(Accounts({"a": SOLVED, "b": drawn}))
    chip = cell(page, "xirr").chip
    assert chip is not None
    assert chip.text == "1 of 2 default"


def test_ma459_an_account_now_worth_nothing_still_counts_what_went_in() -> None:
    lost = account("2026-01-01:500 2026-12-21:0", "2025-12-21:1100")
    page = page_of(Accounts({"a": SOLVED, "b": lost}))
    assert (cell(page, "gain").label, said(cell(page, "gain").fig)) == ("Loss", "▼ 990 GBP")
    assert cell(page, "xirr").text == f"{MINUS}45.0%"  # 2,200 in a year ago, 1,210 back
    assert working(page).parts is None


def test_ma459_flows_that_cannot_be_solved_are_not_worked_out_and_never_the_default() -> None:
    absurd = account("2026-12-20:1 2026-12-21:900000", "2026-12-20:1")
    page = page_of(Accounts({"a": absurd, "b": UNDATED}))
    xirr = cell(page, "xirr")
    assert (xirr.text, plain(xirr.note)) == ("Not worked out", "the flows on record give no yearly rate")
    assert xirr.chip is not None
    assert (xirr.chip.text, xirr.chip.tone, xirr.chip.working.parts) == ("Not worked out", "pause", None)
    gone = cell(page_of(Accounts({"a": account("2026-01-01:5 2026-12-21:0", "2025-12-21:1100")})), "xirr")
    assert gone.text == "Not worked out"
    assert gone.chip is not None
    assert "all go one way" in (gone.chip.working.intro or "")


def test_ma459_nothing_left_to_weigh_is_not_worked_out() -> None:
    xirr = cell(page_of(Accounts({"a": account("2026-06-01:5"), "b": account("2026-06-01:7")})), "xirr")
    assert xirr.text == "6.0%"
    empty = Accounts({"a": account("2026-06-01:0")})
    none = cell(page_of(empty), "xirr")
    assert (none.text, plain(none.note)) == ("Not worked out", "there is no balance to weigh it by")
    assert foot_of(page_of(empty)) == [
        "Akash\u2019s Account (0 GBP) is in the total but not in the gain: nothing says yet what was put in."
    ]


def test_ma459_a_payment_no_balance_holds_yet_is_counted_in_the_foot_alone() -> None:
    held = Accounts(only("isa_m", "gia")).add("isa_m", paid("2026-12-19", "500"), paid("2026-12-20", "500"))
    page = page_of(held)
    assert foot_of(page) == ["2 payments made after an account\u2019s last balance are left out here."]
    assert said(cell(page, "put_in").fig) == "17000 GBP"
    assert page.total.amount == page_of(Accounts(only("isa_m", "gia"))).total.amount


def test_ma459_past_three_accounts_a_line_counts_them() -> None:
    page = page_of(Accounts({f"a{i}": account(f"2026-12-21:{i}00") for i in range(1, 5)} | {"b": SOLVED}))
    assert foot_of(page) == ["4 accounts are in the total but not in the gain: nothing says yet what was put in."]
    parts = working(page).parts
    assert parts is not None
    assert parts[1].note == "4 accounts with no dated payment in at the household\u2019s default"


# ---------- a view, a share, a fund among them ----------


HALVES = (Owner(member="akash", share_pct=Decimal(50)), Owner(member="mashu", share_pct=Decimal(50)))
JOINT = account("2026-01-01:1000 2026-12-21:1210", "2025-12-21:1100", owners=HALVES, attrs={"held_with": "Elm Invest"})


def test_ma459_a_members_view_counts_their_share_and_the_return_is_the_same() -> None:
    held = Accounts({"mine": SOLVED, "ours": JOINT})
    whole, mine = page_of(held), page_of(held, view="akash")
    assert (said(whole.total), said(mine.total)) == ("2420 GBP", "1815 GBP")
    assert [(g.label, said(g.total)) for g in whole.groups] == [("Akash", "1210 GBP"), ("Akash and Mashu", "1210 GBP")]
    row = rows_of(mine)["ours"]
    assert (said(row.fig), said(row.put_in)) == ("605 GBP", "550 GBP")
    assert row.gain is not None
    assert (said(row.gain.fig), row.gain.pct) == ("▲ 55 GBP", "10.0%")
    assert (cell(whole, "xirr").text, cell(mine, "xirr").text) == ("10.0%", "10.0%")
    assert group_of(list_of(held, view="akash")).rows[1].note == "Your half · UK"
    assert group_of(list_of(held)).rows[1].note == "Joint · UK"


FUND = Board(
    owner="akash",
    ccy="GBP",
    country="GB",
    kind="oeic",
    attrs={"name": "Index fund", "account": "ISA", "units_held": Decimal(10)},
    balances="2026-06-01:1000",
    invested="800",
)


def test_ma459_a_fund_tracked_alone_is_counted_with_the_accounts_and_they_are_investments() -> None:
    page = page_of(Accounts({"isa": BOARD["isa"], "fund": FUND}))
    assert page.over == "2 investments · Akash · UK"
    assert (said(page.total), said(cell(page, "put_in").fig)) == ("28060 GBP", "24800 GBP")
    assert plain(cell(page, "put_in").note) == "both investments"
    assert rows_of(page)["fund"].sub == "ISA · UK"
    assert working(page).title == "XIRR 9.2% a year, part of it assumed"


# ---------- the list, Home and the kinds ----------


def test_ma459_the_pages_total_is_the_lists_own_in_every_view_and_currency() -> None:
    more = dict(BOARD) | {
        "cash": Board("akash", "INR", "IN", {"name": "Savings"}, "2026-12-01:77777", kind="cash"),
        "fund": FUND,
        "ours": JOINT,
    }
    held = Accounts(more)
    for view in ("household", "akash", "mashu", "mani"):
        for currency in CURRENCIES:
            page = page_of(held, view, currency)
            group = group_of(list_of(held, view, currency))
            assert page.total == group.total, (view, currency)
            assert sum(g.total.amount for g in page.groups) == page.total.amount, (view, currency)
            assert {r.id for r in group.rows} == set(rows_of(page)), (view, currency)


def test_ma459_the_list_names_all_investments_and_what_they_gained_once_an_account_is_held(board: Accounts) -> None:
    group = group_of(list_of(board))
    assert group.overview is not None
    assert (group.overview.label, group.overview.href) == ("All investments", "/assets/investments")
    assert group.line == "6 accounts · ▲ 11.5%"
    assert [r.note for r in group.rows][:3] == ["Akash · UK", "Akash · India", "Mashu · UK"]
    assert group_of(list_of(board, view="akash")).rows[0].note == "Akash · UK"
    assert group_of(list_of(Accounts(only("gia")))).line == "1 account · ▼ 11.0%"
    assert group_of(list_of(Accounts(only("demat_m")))).line == "1 account"
    assert group_of(list_of(Accounts({"isa": BOARD["isa"], "fund": FUND}))).line.startswith("2 investments · ▲ ")
    flat = Accounts({"a": account("2026-12-21:5", invested="5")})
    assert group_of(list_of(flat)).line == "1 account · 0.0%"
    without = group_of(list_of(Accounts({"fund": FUND})))
    assert without.overview is None
    assert "account" not in without.line


def test_ma459_the_chart_and_home_say_investments_once_an_account_is_held(board: Accounts) -> None:
    def called(held: Accounts) -> tuple[str, str]:
        chart = list_of(held).summary.chart
        assert chart is not None
        reader, a = held.read()
        (ring,) = compose_own_owe(a.figures, reader, "household", "GBP").kinds
        return chart.switches[0].parts[0].sub, ring.note

    assert called(board) == ("6 investments", "6 investments")
    assert called(Accounts(only("gia"))) == ("1 investment", "1 investment")
    assert called(Accounts({"fund": FUND})) == ("1 fund or share", "1 fund or share")


def test_ma459_the_methods_card_names_one_account_at_the_default() -> None:
    methods = list_of(Accounts(only("isa_m"))).summary.methods
    assert methods is not None
    assert methods.rows[0].note == "6% a year: the investment account with no dated pay-ins"


# ---------- an empty group, a reader, the mask ----------


def test_ma459_nothing_on_record_says_how_to_begin_and_a_reader_who_can() -> None:
    held = Accounts({})
    page = page_of(held)
    assert (page.empty, page.sections, page.groups, page.total.amount) == (True, (), (), 0)
    assert page.empty_text is not None
    assert "for you, Mashu or Mani, in pounds or rupees" in page.empty_text
    assert "An admin adds one" in (page_of(held, member="mashu").empty_text or "")
    assert page_of(held, view="mani").empty_text == "No investment is on record in this view."


def test_ma459_the_rate_beside_the_total_is_the_days(board: Accounts) -> None:
    assert [page_of(board, currency=c).alt_note for c in CURRENCIES] == [
        "£1 = ₹110 today",
        "£1 = ₹110 today",
        "£1 = $1.25 today",
        "£1 = €1.17 today",
    ]


def test_ma459_no_section_of_the_page_holds_an_amount_in_a_string_and_a_masked_one_none_at_all(
    board: Accounts,
) -> None:
    page = page_of(board)
    strings = [(p, n) for p, n in walk(page) if isinstance(n, str) and p.startswith("$.sections")]
    assert not [(p, n) for p, n in strings if ".ys[" not in p and A_SIGN.search(n)]
    masked = mask_document(page)
    assert not [n for p, n in walk(masked) if isinstance(n, str) and A_SIGN.search(n) and p != "$.alt_note"]
    assert {n for p, n in walk(masked) if p.endswith(".amount") and isinstance(n, Decimal)} == {Decimal(0)}


def test_ma459_a_solved_account_reads_the_same_on_its_sheet_and_in_the_group(board: Accounts) -> None:
    reader, a = board.read()
    rows = rows_of(page_of(board))
    for record_id, row in rows.items():
        sheet = compose_asset(a, reader, record_id, "GBP")
        (returns,) = [s for s in sheet.sections if isinstance(s, ReturnsSection)]
        by_id = {c.id: c for c in returns.cells}
        assert row.fig == sheet.value, record_id
        assert row.put_in == by_id["put_in"].fig, record_id
        assert (None if row.gain is None else (row.gain.fig, row.gain.pct)) == (
            None if by_id["gain"].fig is None else (by_id["gain"].fig, by_id["gain"].pct)
        ), record_id

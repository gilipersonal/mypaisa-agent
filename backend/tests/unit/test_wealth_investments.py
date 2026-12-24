"""The Investments on the Assets page once an account is held (MA-459): the kind's line, what the chart and Home call
them, and what the methods card names. Each opens straight to its own sheet, and nothing leads to a page of them all
(MA-476). An account's own figures are held in `test_wealth_accounts.py`."""

from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFilters, AssetsPage, ListGroup
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.assets import compose_assets
from mypaisa_agent.wealth.own_owe import compose_own_owe
from tests.accounts import BOARD, Accounts, Board, account, only

HALVES = (Owner(member="akash", share_pct=Decimal(50)), Owner(member="mashu", share_pct=Decimal(50)))
JOINT = account("2026-01-01:1000 2026-12-21:1210", "2025-12-21:1100", owners=HALVES, attrs={"held_with": "Elm Invest"})
FUND = Board(
    owner="akash",
    ccy="GBP",
    country="GB",
    kind="oeic",
    attrs={"name": "Index fund", "account": "ISA", "units_held": Decimal(10)},
    balances="2026-06-01:1000",
    invested="800",
)


def list_of(held: Accounts, view: str = "household", currency: Currency = "GBP") -> AssetsPage:
    reader, a = held.read()
    return compose_assets(a, reader, view, currency, AssetFilters())


def group_of(page: AssetsPage) -> ListGroup:
    (found,) = [g for g in page.groups if g.id == "investments"]
    return found


@pytest.fixture(scope="module")
def board() -> Accounts:
    return Accounts()


def test_ma459_the_list_says_how_many_there_are_and_what_they_gained_once_an_account_is_held(board: Accounts) -> None:
    group = group_of(list_of(board))
    assert group.line == "6 accounts · ▲ 11.5%"
    assert [r.note for r in group.rows][:3] == ["Akash · UK", "Akash · India", "Mashu · UK"]
    assert group_of(list_of(board, view="akash")).rows[0].note == "Akash · UK"
    assert group_of(list_of(Accounts(only("gia")))).line == "1 account · ▼ 11.0%"
    assert group_of(list_of(Accounts(only("demat_m")))).line == "1 account"
    assert group_of(list_of(Accounts({"isa": BOARD["isa"], "fund": FUND}))).line.startswith("2 investments · ▲ ")
    flat = Accounts({"a": account("2026-12-21:5", invested="5")})
    assert group_of(list_of(flat)).line == "1 account · 0.0%"
    assert "account" not in group_of(list_of(Accounts({"fund": FUND}))).line


def test_ma459_a_joint_account_says_whose_it_is_in_each_view() -> None:
    held = Accounts({"isa": BOARD["isa"], "ours": JOINT})
    assert group_of(list_of(held, view="akash")).rows[1].note == "Your half · UK"
    assert group_of(list_of(held)).rows[1].note == "Joint · UK"


def test_ma476_ac1_an_investment_opens_straight_to_its_own_sheet_and_no_row_opens_them_all(board: Accounts) -> None:
    group = group_of(list_of(board))
    assert {r.href for r in group.rows} == {f"/assets/{i}" for i in BOARD}
    assert "All investments" not in group.model_dump_json()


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

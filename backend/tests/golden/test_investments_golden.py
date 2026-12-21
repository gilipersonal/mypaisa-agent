"""MA-459 (investments-design §1.8): the investment goldens, `tests/golden/investments/*.json`, one document a file as
the api answers it for the picked board's six made-up accounts (`tests/accounts.py`), and for two households made to
show what the board does not: one with nothing on record, and one account whose records disagree.

The backend writes them and the web's tests render the same files, so no second implementation of these pages exists
to drift. To write them again after a change made on purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_investments_golden.py

and read the diff. `cases.json` says what each file shows, who asked and where."""

import json
import os
from collections.abc import Callable
from decimal import Decimal
from pathlib import Path
from typing import NamedTuple, cast

import pytest

from mypaisa_agent.domain.inside import Part, inside_text
from tests.accounts import BOARD, NOW, Accounts, account, amended, paid
from tests.fakes import TickingClock
from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import app_for, asking

GOLDEN = Path(__file__).parent / "investments"
CASES = GOLDEN / "cases.json"
WRITE = os.environ.get("MP_WRITE_GOLDEN") == "1"


def six() -> Accounts:
    return Accounts()


def nothing() -> Accounts:
    return Accounts({})


def disagreeing() -> Accounts:
    """One account whose records do not agree: a total given that differs from the dated payments, a payment made after
    the last balance, one amended to its pence, and parts read on another day that do not add up, two by units."""
    parts = inside_text(
        (
            Part("World Index Fund", Decimal(4100), None),
            Part("Example Ltd", Decimal(1250), Decimal("1250.5")),
            Part("Cash in the account", Decimal(400), None),
        )
    )
    held = account(
        "2026-03-31:5200 2026-06-30:5400 2026-11-30:6000",
        "2025-01-06:3000 2026-01-05:2500 2026-05-11:-250 2026-12-04:500",
        invested="9000",
        attrs={"name": "Share dealing account", "held_with": "Harbour Invest", "inside": parts},
    )
    return Accounts({"dealing": held}).add("dealing", paid("2026-08-03", "512"), amended(8, "2026-08-04", "512.37"))


class Case(NamedTuple):
    file: str
    shows: str
    path: str
    household: Callable[[], Accounts] = six
    asker: str = "akash"
    currency: str = "GBP"
    view: str | None = None


def page(name: str, shows: str, **more: object) -> Case:
    case = Case(f"page.{name}.json", shows, "/v1/investments", view="household")
    return case._replace(**more)


def sheet(record_id: str, shows: str, **more: object) -> Case:
    case = Case(f"sheet.{record_id}.GBP.json", shows, f"/v1/assets/{record_id}")
    return case._replace(**more)


LISTED = (
    page("household.GBP", "Every account together, as the board draws it"),
    page("household.INR", "The same in rupees", currency="INR"),
    page("household.USD", "The same in dollars", currency="USD"),
    page("household.EUR", "The same in euros", currency="EUR"),
    page("mashu.GBP", "One member's accounts: one solved, one at the default", view="mashu"),
    page("mani.GBP", "One account with one balance: no curve, nothing known, the default", view="mani"),
    page("reader.GBP", "Every account, for a member who is not an admin", asker="mashu"),
    page("empty.GBP", "No investment on record", household=nothing),
    page("disagreeing.GBP", "One account, all of it solved, a payment left out", household=disagreeing),
    sheet("isa", "The full sheet: 16 balances, 43 payments in four rows, one taken out"),
    sheet("gia", "A loss: a negative XIRR, a struck range"),
    sheet("demat", "A rupee account beside pounds"),
    sheet("folio", "One run of 36 payments; nothing on record of what is inside"),
    sheet("isa_m", "A total put in and no dates: two bars, the default, below what went in"),
    sheet("demat_m", "One balance and nothing put in, for a member who is not an admin", asker="mani"),
    sheet("isa", "The same account with the page in rupees", file="sheet.isa.INR.json", currency="INR"),
    sheet(
        "dealing",
        "Records that disagree: a total given, a payment after the last balance, pence, parts that do not add up",
        household=disagreeing,
    ),
    Case(
        "assets.household.GBP.json",
        "The Assets page with accounts: All investments above the list, and the kind's line",
        "/v1/assets",
        view="household",
    ),
)


def index() -> list[Json]:
    keys = ("file", "shows", "path", "asker", "currency", "view")
    return [{k: getattr(c, k) for k in keys} for c in LISTED]


def answer(case: Case) -> Json:
    """The case's document as the api answers it."""
    held = case.household()
    held.clock = TickingClock(NOW)
    params = {"currency": case.currency} | ({} if case.view is None else {"view": case.view})
    with asking(app_for(held.store, held.clock), case.asker) as client:
        response = client.get(case.path, params=params)
    assert response.status_code == 200, f"{case.file}: {response.status_code} {response.text}"
    return cast("Json", response.json())


def text_of(doc: Json) -> str:
    return json.dumps(doc, ensure_ascii=False, indent=2, sort_keys=True) + "\n"


@pytest.mark.parametrize("case", LISTED, ids=[c.file for c in LISTED])
def test_ma459_the_api_answers_each_investment_golden(case: Case) -> None:
    api, file = answer(case), GOLDEN / case.file
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(text_of(api), encoding="utf-8")
    found = differences(api, json.loads(file.read_text(encoding="utf-8")))
    assert not found, f"{case.file} differs in {len(found)} places:\n" + "\n".join(found)


def test_ma459_the_investment_goldens_are_whole() -> None:
    """Fails closed: the index lists every file, every file is listed, and each of the board's accounts has a sheet."""
    if WRITE:
        CASES.write_text(text_of(index()), encoding="utf-8")
    assert json.loads(CASES.read_text(encoding="utf-8")) == index()
    assert {p.name for p in GOLDEN.glob("*.json")} == {c.file for c in LISTED} | {CASES.name}
    assert {f"sheet.{i}.GBP.json" for i in BOARD} <= {c.file for c in LISTED}
    assert len({c.file for c in LISTED}) == len(LISTED)

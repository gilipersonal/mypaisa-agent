"""MA-496 (docs/backend/debts-page-design.md): what Debts and every debt's own page are drawn from, as the api answers
household-v5 (made up). The stub has none, so the backend writes `tests/golden/debt-drawn/*.json`. A file named as
one of `tests/golden/debts/` holds only `drawn`, to be laid over that one, which the stub writes; a `world.*` file is a
whole document of a made-up household (`tests/debt_worlds.py`), for the cases household-v5 lacks. `hidden.json` holds
the hidden form of each, by the file's name, which the page's Hide amounts must make of it
(`web/src/lib/components/debts/hide.ts`). To write them again after a change made on purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_debt_drawn_golden.py

and read the diff."""

import json
from functools import cache
from pathlib import Path
from typing import cast

import pytest

from mypaisa_agent.api.schemas.debt_drawn import debt_drawn_out, debts_drawn_out
from mypaisa_agent.api.schemas.debts import debt_sheet_out, debts_page_out
from mypaisa_agent.api.schemas.wealth import Wire
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.debt_drawn import CardDraw
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.debts import DebtsPage
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Reader
from mypaisa_agent.services.masking import mask_document
from mypaisa_agent.wealth.debts_page import compose_debt_page, compose_debts_page
from tests.debt_worlds import HARD, WORLDS
from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import app_for, asking, seeded
from tests.golden.test_home_page_golden import WRITE, text_of
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_returns import v5_assets
from tests.viewer import Doc, get

GOLDEN = Path(__file__).parent / "debt-drawn"
PAGE = "/v1/debts"
VIEWS = ((HOUSEHOLD_VIEW, "GBP"), (HOUSEHOLD_VIEW, "INR"), ("akash", "GBP"), ("mashu", "GBP"))
DEBTS = (
    "mortgage",
    "car",
    "hdfc",
    "home_loan_1",
    "home_loan_2",
    "car_loan_1",
    "personal_loan_1",
    "personal_loan_2",
    "bnpl_1",
    "card",
)
# The households drawn whole: every page of these, and the page alone of the others. `hard` is what the web's tests of a
# debt's words are held to (`web/src/lib/components/debts/loan/hard.ts`, MA-505).
WHOLE = ("cases", "cards", "hard")


def held_to(name: str, doc: Json) -> None:
    file = GOLDEN / f"{name}.json"
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(text_of(doc), encoding="utf-8")
    found = differences(doc, cast("Json", json.loads(file.read_text(encoding="utf-8"))))
    assert not found, f"{file.name} differs in {len(found)} places:\n" + "\n".join(found[:40])


def wire(out: Wire | None) -> Doc:
    assert out is not None
    return cast("Doc", out.model_dump(mode="json", by_alias=True, exclude_none=True))


@cache
def composed() -> dict[str, DebtsPage | DebtSheet]:
    """Every document the goldens hold, by its file's name, before it goes out."""
    a = v5_assets()
    out: dict[str, DebtsPage | DebtSheet] = {}

    def page(name: str, reader: Reader, of: AssetFigures, view: str, currency: str) -> None:
        out[name] = compose_debts_page(of, reader, view, currency)  # type: ignore[arg-type]

    akash = reader_for("akash", a)
    for view, currency in VIEWS:
        page(f"debts.akash.{view}.{currency}", akash, a, view, currency)
    for record_id in DEBTS:
        out[f"debt.akash.{record_id}.GBP"] = compose_debt_page(a, akash, record_id, "GBP")
    for name, world in WORLDS.items():
        reader, of = world().read()
        page(f"world.{name}", reader, of, HOUSEHOLD_VIEW, "GBP")
        for h in (*of.figures.holdings, *of.others) if name in WHOLE else ():
            sheet = compose_debt_page(of, reader, h.record.record_id, "GBP")
            if not sheet.missing:
                out[f"world.{name}.{h.record.record_id}"] = sheet
    return out


def sent(doc: DebtsPage | DebtSheet) -> Doc:
    return wire(debts_page_out(doc) if isinstance(doc, DebtsPage) else debt_sheet_out(doc))


def hidden(doc: DebtsPage | DebtSheet) -> Doc:
    """What it is drawn from, in its hidden form."""
    if isinstance(doc, DebtsPage):
        assert doc.drawn is not None
        return wire(debts_drawn_out(mask_document(doc.drawn)))
    assert doc.drawn is not None
    return wire(debt_drawn_out(mask_document(doc.drawn)))


@pytest.mark.parametrize("name", composed())
def test_ma496_what_each_page_is_drawn_from_is_the_golden(name: str) -> None:
    doc = sent(composed()[name])
    held_to(name, doc if name.startswith("world.") else {"drawn": doc["drawn"]})


def test_ma496_hidden_every_page_is_the_golden_the_web_is_held_to() -> None:
    held_to("hidden", {name: hidden(doc) for name, doc in composed().items()})


def test_ma496_the_api_answers_with_what_the_goldens_hold() -> None:
    """The files are written from the wealth maths, so the routes are asked too."""
    with asking(app_for(*seeded()), "akash") as client:
        for view, currency in VIEWS:
            page = get(client, PAGE, view=view, currency=currency)
            assert page["drawn"] == sent(composed()[f"debts.akash.{view}.{currency}"])["drawn"]
        for record_id in DEBTS:
            assert (
                get(client, f"{PAGE}/{record_id}")["drawn"] == sent(composed()[f"debt.akash.{record_id}.GBP"])["drawn"]
            )
        assert "drawn" not in get(client, PAGE, view="mani"), "a member who owes nothing has nothing drawn"
        assert "drawn" not in get(client, f"{PAGE}/nothing"), "nor has a debt that is not there"


def test_ma496_a_debt_is_drawn_the_same_whatever_currency_the_page_is_in() -> None:
    a = v5_assets()
    for record_id in DEBTS:
        in_rupees = compose_debt_page(a, reader_for("akash", a), record_id, "INR")
        held = composed()[f"debt.akash.{record_id}.GBP"]
        assert isinstance(held, DebtSheet)
        assert in_rupees.drawn == held.drawn


# Each hard debt as its name says it is: how it is drawn, what is left, whether it is closed, how many payments its
# months hold as made and how many balances were read of it; a card, the day of its statement.
HARD_IS: dict[str, tuple[str, int, bool, int | str | None, int]] = {
    "closed_with_balance": ("clear", 4116, True, 5, 0),
    "closed_mostly_paid": ("clear", 2225, True, 12, 0),
    "closed_same_month": ("clear", 1268, True, 6, 0),
    "closed_readings": ("clear", 7400, True, 0, 3),
    "paid_readings": ("clear", 0, False, 0, 3),
    "closed_readings_nothing": ("clear", 0, True, 0, 3),
    "closed_alone": ("clear", 300, True, 0, 0),
    "nothing_alone": ("clear", 0, False, 0, 0),
    "rate_no_payment": ("open", 5000, False, 0, 0),
    "rate_readings": ("open", 4100, False, 0, 3),
    "under_interest": ("level", 12000, False, 0, 0),
    "under_interest_open": ("open", 12000, False, 0, 0),
    "no_rate_payoff": ("repays", 4000, False, 0, 0),
    "terms_no_rate": ("repays", 2400, False, 0, 2),
    "behind_plan": ("repays", 1833, False, 3, 0),
    "for_nothing": ("card", 0, False, "2026-12-10", 0),
    "for_nothing_spent": ("card", 85, False, "2026-12-10", 0),
    "closed_owing": ("card", 75, True, "2026-11-26", 0),
    "closed_owing_part": ("card", 75, True, "2026-11-26", 0),
    "closed_clear": ("card", 0, True, "2026-11-26", 0),
    "closed_bare": ("card", 40, True, None, 0),
    "no_day": ("card", 0, False, "2026-11-26", 0),
    "today": ("card", 300, False, "2026-12-24", 0),
    "today_clear": ("card", 0, False, "2026-12-24", 0),
}


def test_ma505_the_hard_debts_the_web_is_tested_on_are_the_servers_own_and_what_their_names_say() -> None:
    """The web read these from a file of its own, made once by hand from the server's answers, and one had gone stale.
    They are goldens now, so the words of a page are tested on what the api sends today."""
    assert HARD_IS.keys() == HARD.keys()
    found: dict[str, tuple[str, int, bool, int | str | None, int]] = {}
    for record_id in HARD:
        sheet = composed()[f"world.hard.{record_id}"]
        assert isinstance(sheet, DebtSheet)
        assert sheet.drawn is not None
        draw, left = sheet.drawn.draw, int(sheet.value.amount)
        shut = any(c.text.startswith("Closed ") for c in sheet.chips)
        if isinstance(draw, CardDraw):
            found[record_id] = ("card", left, shut, draw.statement.day if draw.statement else None, 0)
        else:
            found[record_id] = (draw.way, left, shut, sum(y.made for y in draw.years), len(draw.reads))
    assert found == HARD_IS


def test_ma496_the_set_is_whole() -> None:
    assert {f.stem for f in GOLDEN.glob("*.json")} == {*composed(), "hidden"}
    laid_over = {f.name for f in (GOLDEN.parent / "debts").glob("*.json")}
    assert {f"{n}.json" for n in composed() if not n.startswith("world.")} <= laid_over

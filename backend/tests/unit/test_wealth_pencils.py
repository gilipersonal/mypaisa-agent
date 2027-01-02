"""MA-459: every pencil's `current` is what the record holds, as the correction route reads it (`wealth/corrections.py`
`current_text`), so a Save's `seen` is never a figure a sheet made up. Checked on every sheet of household-v5 as it is,
and again with each of its record's optional fields missing, when a composer falls back to something else to draw."""

import re
from collections.abc import Iterator

import pytest

from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding
from mypaisa_agent.domain.kinds import FieldType, Side
from mypaisa_agent.domain.overview import RecordEdit
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.corrections import ALIASES, FigureFollows, current_text, figure_of
from mypaisa_agent.wealth.debt_sheet import compose_debt
from mypaisa_agent.wealth.debts_page import compose_debt_page, compose_debts_page
from tests.unit.test_wealth_accounts import walk
from tests.unit.test_wealth_asset_sheet import changed
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_returns import v5_assets


@pytest.fixture(scope="module")
def v5() -> AssetFigures:
    return v5_assets()


def every(a: AssetFigures) -> tuple[Holding, ...]:
    return (*a.figures.holdings, *a.others)


def sheet(a: AssetFigures, holding: Holding) -> AssetSheet | DebtSheet:
    compose = compose_asset if holding.spec.side is Side.ASSET else compose_debt
    return compose(a, reader_for("akash", a), holding.record.record_id, "GBP")


def made_up(a: AssetFigures, record_id: str) -> Iterator[tuple[str, str, str, str]]:
    """Each pencil on the record's sheet whose `current` is not what the record holds: (record, field, shown, held)."""
    holding = next(h for h in every(a) if h.record.record_id == record_id)
    for _, edit in walk(sheet(a, holding)):
        if not isinstance(edit, RecordEdit):
            continue
        try:
            figure = figure_of(holding.spec, holding.state, edit.field, a.history.get(record_id, ()))
            held = current_text(figure.type, figure.stands)
        except FigureFollows:  # held back, so never compared by the route; its pencil still says what is on record
            name = ALIASES.get(edit.field, edit.field)
            field = holding.spec.field(name)
            assert field is not None
            if field.type is FieldType.DECIMAL:
                continue  # units keep every place they have, where the route's text has two
            held = current_text(field.type, holding.state.attrs.get(name))
        if edit.current != held:
            yield record_id, edit.field, edit.current, held


def test_ma459_every_pencil_of_household_v5_holds_the_records_own_figure(v5: AssetFigures) -> None:
    found = [x for h in every(v5) for x in made_up(v5, h.record.record_id)]
    assert found == []


def test_ma459_a_pencil_on_a_missing_field_is_empty_never_a_figure_the_sheet_fell_back_to(v5: AssetFigures) -> None:
    found: list[tuple[str, str, str, str]] = []
    tried = 0
    for h in every(v5):
        editable = {f.name for f in h.spec.fields if f.editable and not f.required}
        for name in sorted(editable & h.state.attrs.keys()):
            found.extend(made_up(changed(v5, h.record.record_id, attrs={name: None}), h.record.record_id))
            tried += 1
    assert tried > 100
    assert found == []


A_ZERO_RATE = re.compile(r'[^"]*(?<![\d.,])0(?:\.0+)?%[^"]*')


def test_ma505_a_record_with_no_rate_on_record_is_nowhere_said_to_have_one_of_0(v5: AssetFigures) -> None:
    """Every record of household-v5 that has a rate, without it: its own page, and Debts, say no "0%" they did not say
    with it. One that somebody recorded as 0 still does (`test_wealth_debt_words.py`)."""

    def zeros(a: AssetFigures, holding: Holding) -> set[str]:
        reader, record_id = reader_for("akash", a), holding.record.record_id
        asset = holding.spec.side is Side.ASSET
        page = compose_asset_page if asset else compose_debt_page
        docs = (page(a, reader, record_id, "GBP"), compose_debts_page(a, reader, HOUSEHOLD_VIEW, "GBP"))
        return {w for doc in docs for w in A_ZERO_RATE.findall(doc.model_dump_json())}

    rated = [h for h in every(v5) if "rate" in h.state.attrs]
    assert {h.spec.side for h in rated} == {Side.ASSET, Side.DEBT}
    for h in rated:
        bare = changed(v5, h.record.record_id, attrs={"rate": None})
        assert zeros(bare, h) <= zeros(v5, h), h.record.record_id

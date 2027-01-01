"""What a record is, as its picture says it (MA-503): every kind of the catalogue has its word, a home is what its
record, then its name, then its country says, and the same word is on its row, on its island and on its page. Read from
household-v5 as the seed writes it, with made-up names where a case needs its own."""

from typing import get_args

import pytest

from mypaisa_agent.domain.assets import AssetFigures, AssetFilters
from mypaisa_agent.domain.bits import What
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import KindSpec, Side
from mypaisa_agent.seed.catalogue import load_catalogue, newest
from mypaisa_agent.wealth import valuation
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.isles import compose_assets_page
from mypaisa_agent.wealth.what import HOME_FORMS, debt_what, form_of, form_of_home, home_form, what_of
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, holding, read

CATALOGUE = newest(load_catalogue())
HOMES = {
    "home": ("house", "country"),
    "pune": ("flat", "name"),
    "property_1": ("flat", "name"),
    "property_2": ("flat", "country"),
}
# The kinds whose picture goes by another word.
RENAMED = {"endowment": "life_policy", "commodity_etc": "commodity", "property_under_construction": "building"}


def of_kind(spec: KindSpec) -> Holding:
    """A made-up record of a kind, in the United Kingdom."""
    x = holding("cash_1")
    record = x.record.model_copy(update={"kind": spec.kind, "kind_version": spec.version, "country": "GB"})
    return x.model_copy(update={"record": record, "spec": spec})


def called(name: str, kind: str = "property", country: str = "GB", form: str | None = None) -> Holding:
    x = of_kind(CATALOGUE[kind])
    said = {"name": name} if form is None else {"name": name, "form": form}
    record = x.record.model_copy(update={"country": country, "attrs": said})
    return x.model_copy(update={"record": record, "state": x.state.model_copy(update={"attrs": said})})


# ---------- every kind has its word ----------


@pytest.mark.parametrize("kind", [k for k, s in CATALOGUE.items() if s.side is Side.ASSET])
def test_ma503_every_kind_of_asset_has_a_picture(kind: str) -> None:
    what = what_of(of_kind(CATALOGUE[kind]))
    assert what in get_args(What)
    assert what == ("house" if kind == "property" else RENAMED.get(kind, kind))


@pytest.mark.parametrize("kind", [k for k, s in CATALOGUE.items() if s.side is Side.DEBT])
def test_ma503_every_kind_of_debt_has_a_picture_of_its_own(kind: str) -> None:
    assert debt_what(kind, being_built=False) == kind, "none of the catalogue's is only another loan"
    assert debt_what(kind, being_built=True) == ("home_loan_building" if kind == "home_loan" else kind)


def test_ma503_a_kind_with_no_picture_is_a_fault_and_never_another_things() -> None:
    with pytest.raises(ValueError, match="a kind with no picture: made_up"):
        what_of(of_kind(CATALOGUE["cash"].model_copy(update={"kind": "made_up"})))
    assert debt_what("made_up", being_built=False) == "other_loan"


# ---------- a home ----------


@pytest.mark.parametrize(("record_id", "said"), HOMES.items())
def test_ma503_household_v5s_homes_are_what_their_names_and_countries_say(
    record_id: str, said: tuple[str, str]
) -> None:
    assert home_form(holding(record_id)) == said
    assert what_of(holding(record_id)) == said[0]


@pytest.mark.parametrize(
    ("name", "country", "is_a"),
    [
        ("Villa by the lake", "GB", ("villa", "name")),
        ("PLOT 14, Lotus Park", "IN", ("plot", "name")),
        ("Apartment, Elm Court", "GB", ("flat", "name")),
        ("A flat in Rose House", "GB", ("flat", "name")),  # the first word that says so
        ("Flatiron Court", "GB", ("house", "country")),  # a whole word, never a part of one
        ("Our home", "IN", ("flat", "country")),
        ("Our home", "GB", ("house", "country")),
    ],
)
def test_ma503_a_home_with_none_on_record_goes_by_its_name_then_its_country(
    name: str, country: str, is_a: tuple[str, str]
) -> None:
    assert home_form(called(name, country=country)) == is_a


@pytest.mark.parametrize("form", HOME_FORMS)
def test_ma503_what_the_record_says_wins_over_its_name_and_its_country(form: str) -> None:
    home = called("Flat, Pune", country="IN", form=form)
    assert home_form(home) == (form, "record")
    assert (what_of(home), form_of_home(home)) == (form, form)


def test_ma503_the_words_a_record_takes_are_the_words_a_home_is() -> None:
    """`valuation.py` holds its own four, as `what.py` reads it by way of `rows.py`: the two never part."""
    assert valuation.FORMS == HOME_FORMS


def test_ma503_a_loan_is_drawn_with_the_very_home_it_bought() -> None:
    assert form_of_home(holding("home")) == "house"
    assert form_of_home(holding("property_under_construction_1")) == "building"
    assert form_of_home(holding("cash_1")) is None
    assert form_of_home(None) is None


def test_ma503_silver_is_the_one_variation_an_asset_has() -> None:
    assert form_of(called("Silver ETF", "commodity_etc")) == "silver"
    assert form_of(called("Gold ETF", "commodity_etc")) is None
    assert form_of(called("Silverstone fund", "commodity_etc")) is None
    assert form_of(called("Silver Lake House", "property")) is None, "a home's own form is its `what`"


# ---------- where it is sent ----------


def pages(a: AssetFigures) -> dict[str, list[tuple[str, str, str | None]]]:
    """What each asset is, where and of which form, by its id: as its row, its island and its page each say it."""
    reader, _ = read()
    page = compose_assets_page(a, reader, "household", "GBP", AssetFilters())
    assert page.isles is not None
    said: dict[str, list[tuple[str, str, str | None]]] = {}
    for x in (*(r for g in page.groups for r in g.rows), *(t for k in page.isles.kinds for t in k.things)):
        said.setdefault(x.id, []).append((x.what, x.where, x.form))
    for record_id, each in said.items():
        sheet = compose_asset_page(a, reader, record_id, "GBP")
        assert sheet.what is not None
        assert sheet.where is not None
        each.append((sheet.what, sheet.where, sheet.form))
    return said


def test_ma503_a_row_an_island_and_a_page_say_the_same_of_every_asset() -> None:
    _, a = read()
    said = pages(a)
    assert set(said) == {i for i in asset_ids() if holding(i) in a.figures.holdings}
    for record_id, each in said.items():
        x = holding(record_id)
        assert each == [(what_of(x), x.record.country, form_of(x))] * 3, record_id
    assert said["property_under_construction_1"][0] == ("building", "IN", None)
    assert said["home"][0] == ("house", "GB", None)


def test_ma503_a_home_told_it_is_a_villa_is_one_everywhere() -> None:
    _, a = read()
    assert pages(changed(a, "home", attrs={"form": "villa"}))["home"] == [("villa", "GB", None)] * 3


def test_ma503_the_page_of_no_record_is_of_no_thing() -> None:
    reader, a = read()
    sheet = compose_asset_page(a, reader, "nothing_here", "GBP")
    assert sheet.missing
    assert (sheet.what, sheet.where, sheet.form) == (None, None, None)

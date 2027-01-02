"""What a record is, as its picture says it (MA-503): one of the words of `domain/bits.py`'s `What`, sent with every
record a page lists, so that a door draws a flat for a flat and a fixed deposit for a fixed deposit.

A record's kind says it for all but a property, whose own `form` does (house, flat, villa or plot). A property recorded
before it had one is read from its name, then from its country: the household's British homes are houses and its Indian
ones flats. A test walks the catalogue, so a kind with no word here fails. Pure: no I/O."""

from collections.abc import Mapping
from typing import Final, Literal, cast, get_args

from mypaisa_agent.domain.bits import AssetWhat, DebtWhat, Form
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.wealth.record_words import BEING_BUILT
from mypaisa_agent.wealth.rows import name_of, text_attr

HomeForm = Literal["house", "flat", "villa", "plot"]
HOME_FORMS: Final[tuple[HomeForm, ...]] = get_args(HomeForm)
PROPERTY: Final = "property"
HOME_LOAN: Final = "home_loan"

# The kinds whose picture has another word than the kind.
RENAMED: Final[Mapping[str, AssetWhat]] = {"endowment": "life_policy", "commodity_etc": "commodity"}
WHATS: Final[frozenset[str]] = frozenset(get_args(AssetWhat))
DEBTS: Final[frozenset[str]] = frozenset({"mortgage", HOME_LOAN, "car_loan", "personal_loan", "bnpl", "credit_card"})
# The words in a property's name that say what it is.
SAID: Final[Mapping[str, HomeForm]] = {
    "house": "house",
    "flat": "flat",
    "apartment": "flat",
    "villa": "villa",
    "plot": "plot",
}


def words_of(text: str) -> list[str]:
    """The words of `text` in small letters: what stands between anything that is not a letter."""
    return "".join(c if c.isalpha() else " " for c in text.lower()).split()


def form_from(text: str) -> HomeForm | None:
    """The first word of `text` that says what a property is, in any case, or None."""
    return next((SAID[word] for word in words_of(text) if word in SAID), None)


def home_form(holding: Holding) -> tuple[HomeForm, Literal["record", "name", "country"]]:
    """What a property is, and what says so: its own `form`, else its name, else its country."""
    recorded = text_attr(holding, "form")
    if recorded in HOME_FORMS:
        return recorded, "record"
    named = form_from(name_of(holding))
    if named is not None:
        return named, "name"
    return ("flat" if holding.record.country == "IN" else "house"), "country"


def what_of(holding: Holding) -> AssetWhat:
    """What an asset is."""
    kind = holding.record.kind
    if kind in BEING_BUILT:
        return "building"
    if kind == PROPERTY:
        return home_form(holding)[0]
    if kind in RENAMED:
        return RENAMED[kind]
    if kind not in WHATS:
        msg = f"a kind with no picture: {kind}"
        raise ValueError(msg)
    return cast("AssetWhat", kind)


def debt_what(kind: str, *, being_built: bool) -> DebtWhat:
    """What a debt is; `being_built` is whether the home it is for still is."""
    if kind == HOME_LOAN and being_built:
        return "home_loan_building"
    return cast("DebtWhat", kind) if kind in DEBTS else "other_loan"


def form_of(holding: Holding) -> Form | None:
    """The variation an asset's picture takes: a commodity whose name says silver is that."""
    silver = holding.record.kind == "commodity_etc" and "silver" in words_of(name_of(holding))
    return "silver" if silver else None


def form_of_home(home: Holding | None) -> Form | None:
    """The variation a loan's picture takes: the very home it bought, when that is on record."""
    if home is None:
        return None
    if home.record.kind in BEING_BUILT:
        return "building"
    return home_form(home)[0] if home.record.kind == PROPERTY else None

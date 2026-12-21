"""Every investment together (MA-459, docs/backend/investments-design.md §2), mirroring the web's `InvestmentsPage` in
`web/src/lib/wealth/records.ts`: the curve of every account with a history, the combined return, and each account under
whose it is.

As the other documents: names are snake_case here and the wire's camelCase (`api/schemas/investments.py`); an amount is
a `Fig`; no amount is in a string of a section. The one string with a rate in it is `alt_note` ("£1 = ₹110 today"),
which is the day's, not the household's. The wealth maths composes it (`wealth/investments.py`). Pure: no I/O."""

from typing import Annotated

from pydantic import Field

from mypaisa_agent.domain.asset_sheet import CurveSection, GainFig, ReturnsSection, SingleSection
from mypaisa_agent.domain.assets import XirrMark
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig

type InvestmentsPart = Annotated[CurveSection | SingleSection | ReturnsSection, Field(discriminator="kind")]


class AccountRow(DomainModel):
    """One investment, in its own currency: `sub` who holds it and where ("Elm Invest · UK"); `put_in` and `gain` absent
    while nothing says what went in; `alt` its balance in the page's currency; `when` its balance's day."""

    id: str
    href: str
    name: str
    sub: str
    put_in: Fig | None = None
    gain: GainFig | None = None
    xirr: XirrMark
    fig: Fig
    alt: Fig | None = None
    when: str


class AccountGroup(DomainModel):
    """The investments of one owner, or of the same owners together; the groups' totals add up to the page's."""

    label: str
    total: Fig
    rows: tuple[AccountRow, ...]


class InvestmentsPage(DomainModel):
    """`empty` while no investment is in the view, with `empty_text` saying how to begin."""

    empty: bool
    empty_text: str | None = None
    admin: bool
    over: str
    title: str
    total: Fig
    alt: Fig
    alt_note: str
    currency: Currency
    ask: str
    update: str
    sections: tuple[InvestmentsPart, ...]
    aside: str
    groups: tuple[AccountGroup, ...]

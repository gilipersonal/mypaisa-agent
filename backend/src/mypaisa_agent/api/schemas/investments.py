"""Every investment together on the wire (MA-459): `InvestmentsPage`, as the web's types name it
(`web/src/lib/wealth/records.ts`), with the sheet's own sections (`api/schemas/assets.py`). As Assets' documents:
camelCase, a ratio a JSON number, an amount a decimal string, an optional field omitted and never null."""

from typing import Annotated

from pydantic import Field
from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.assets import (
    CurveSection,
    GainFig,
    ReturnsSection,
    SingleSection,
    XirrMark,
    curve_out,
    fig_out,
    gain_out,
    mark_out,
    returns_out,
)
from mypaisa_agent.api.schemas.wealth import Fig, Wire
from mypaisa_agent.domain import asset_sheet as s
from mypaisa_agent.domain import investments as d
from mypaisa_agent.domain.money import Currency

type InvestmentsSection = Annotated[CurveSection | SingleSection | ReturnsSection, Field(discriminator="kind")]


class AccountRow(Wire):
    id: str
    href: str
    name: str
    sub: str
    put_in: Fig | SkipJsonSchema[None] = None
    gain: GainFig | SkipJsonSchema[None] = None
    xirr: XirrMark
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    when: str


class AccountGroup(Wire):
    label: str
    total: Fig
    rows: list[AccountRow]


class InvestmentsPage(Wire):
    """Every investment together (GET /v1/investments)."""

    empty: bool
    empty_text: str | SkipJsonSchema[None] = None
    admin: bool
    over: str
    title: str
    total: Fig
    alt: Fig
    alt_note: str
    currency: Currency
    ask: str
    update: str
    sections: list[InvestmentsSection]
    aside: str
    groups: list[AccountGroup]


def _section(x: d.InvestmentsPart) -> InvestmentsSection:
    match x:
        case s.CurveSection():
            return curve_out(x)
        case s.ReturnsSection():
            return returns_out(x)
        case s.SingleSection():
            return SingleSection(kind=x.kind, title=x.title, text=x.text)


def _row(r: d.AccountRow) -> AccountRow:
    return AccountRow(
        id=r.id,
        href=r.href,
        name=r.name,
        sub=r.sub,
        put_in=None if r.put_in is None else fig_out(r.put_in),
        gain=None if r.gain is None else gain_out(r.gain),
        xirr=mark_out(r.xirr),
        fig=fig_out(r.fig),
        alt=None if r.alt is None else fig_out(r.alt),
        when=r.when,
    )


def investments_page_out(doc: d.InvestmentsPage) -> InvestmentsPage:
    return InvestmentsPage(
        empty=doc.empty,
        empty_text=doc.empty_text,
        admin=doc.admin,
        over=doc.over,
        title=doc.title,
        total=fig_out(doc.total),
        alt=fig_out(doc.alt),
        alt_note=doc.alt_note,
        currency=doc.currency,
        ask=doc.ask,
        update=doc.update,
        sections=[_section(x) for x in doc.sections],
        aside=doc.aside,
        groups=[
            AccountGroup(label=g.label, total=fig_out(g.total), rows=[_row(r) for r in g.rows]) for g in doc.groups
        ],
    )

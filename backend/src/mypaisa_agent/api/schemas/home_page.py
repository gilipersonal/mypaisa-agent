"""Home, pick a month, on the wire (MA-477, docs/backend/home-month-design.md §2): `GET /v1/home`'s document, as the
web's `web/src/lib/wealth/home.ts` names its fields, so the generated client reads it with no cast.

The rules are `api/schemas/wealth.py`'s: camelCase, an amount a decimal string, a share or a place a number from 0 to 1,
an optional field left out and never null, `masked` present only when true. Each class starts `Home`, for the published
schema already has a `Stat` and a `LoanLeft` of other pages. Built from the domain's document (`domain/home_page.py`) by
`home_out`.

A share goes out to four places (`_place`). That is finer than a pixel of any chart, and a share in full would give a
viewer the two whole amounts it divides, which their masked copy hides. Four places hide neither amount from someone who
knows the other: a viewer reads what is owed on Debts, so their copy has no share of owed against owned at all
(`services/home_page.py`)."""

from decimal import Decimal
from typing import Literal

from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.assets import ChartTick
from mypaisa_agent.api.schemas.bits import Bit, Change, bits_out, changed, true_or_none
from mypaisa_agent.api.schemas.isles import Isles, isles_out
from mypaisa_agent.api.schemas.wealth import Fig, ViewOption, Wire, fig_out
from mypaisa_agent.domain import asset_sheet
from mypaisa_agent.domain import home_page as d
from mypaisa_agent.domain import overview as o
from mypaisa_agent.domain.bits import AssetWhat, DebtWhat, Form
from mypaisa_agent.domain.money import Currency


class HomeTotalFig(Wire):
    """The total in one currency; `rate` is left out for the pound."""

    currency: Currency
    fig: Fig
    rate: str | SkipJsonSchema[None] = None


class HomeStat(Wire):
    id: Literal["ready", "maturity", "to_come"]
    label: str
    note: str
    fig: Fig
    change: Change | SkipJsonSchema[None] = None


class HomeTotal(Wire):
    label: str
    kept: str
    figs: list[HomeTotalFig]
    stats: list[HomeStat]


class HomeMonthRead(Wire):
    """The page at one month. What is owed against what is owned, and its two percentages, are left out for a viewer."""

    label: str
    owed: Fig
    net: Fig
    up: float
    owed_share: float | SkipJsonSchema[None] = None
    owed_pct: str | SkipJsonSchema[None] = None
    ours_pct: str | SkipJsonSchema[None] = None
    owed_change: Change | SkipJsonSchema[None] = None
    net_change: Change | SkipJsonSchema[None] = None


class HomeLine(Wire):
    xs: list[ChartTick]
    ys: list[ChartTick]
    flat: Fig | SkipJsonSchema[None] = None
    flat_up: float
    flat_text: str | SkipJsonSchema[None] = None
    clear_text: str
    clear_short: str


class HomeLoanLeft(Wire):
    fig: Fig
    share: float
    change: Change | SkipJsonSchema[None] = None


class HomeLoan(Wire):
    """A loan or a card with a balance; `atMonth` is left out for one that stays as it is. MA-504: `pays` its part of
    what is paid this month, `partPct` its part of what is owed in words."""

    id: str
    name: str
    short: str
    href: str
    what: DebtWhat
    where: str
    form: Form | SkipJsonSchema[None] = None
    whose: str
    payment: Fig | SkipJsonSchema[None] = None
    stays: str | SkipJsonSchema[None] = None
    ends: str
    end_label: str | SkipJsonSchema[None] = None
    at_month: int | SkipJsonSchema[None] = None
    left: list[HomeLoanLeft]
    part: float | SkipJsonSchema[None] = None
    part_pct: str | SkipJsonSchema[None] = None
    pays: float | SkipJsonSchema[None] = None
    cleared: Change | SkipJsonSchema[None] = None


class HomePayoutStory(Wire):
    rate: str | SkipJsonSchema[None] = None
    put: Fig | SkipJsonSchema[None] = None
    earned: Fig | SkipJsonSchema[None] = None
    opened: str | SkipJsonSchema[None] = None
    gone: float | SkipJsonSchema[None] = None
    says: str | SkipJsonSchema[None] = None


class HomePayout(Wire):
    """What pays out and when. MA-504: `ready` is what is ready to spend once its day's payouts are in."""

    id: str
    name: str
    href: str
    gets: Fig
    note: str | SkipJsonSchema[None] = None
    whose: str
    day: str
    at_month: int | SkipJsonSchema[None] = None
    so_far: Fig
    ready: Fig
    on: str
    days: int
    wait: str
    place: str
    term: str | SkipJsonSchema[None] = None
    what: AssetWhat
    where: str
    form: Form | SkipJsonSchema[None] = None
    digits: str | SkipJsonSchema[None] = None
    share: float | SkipJsonSchema[None] = None
    story: HomePayoutStory | SkipJsonSchema[None] = None


class HomePaidTogether(Wire):
    on: str
    gets: Fig
    story: HomePayoutStory


class HomePayouts(Wire):
    """`items` are the soonest, whole days of them, and `total` what they come to; MA-504: `rest` is every later one the
    reader could open, in order, and `more` how many come later in all, which may be more than `rest` holds."""

    items: list[HomePayout]
    rest: list[HomePayout]
    total: Fig
    more: int
    together: list[HomePaidTogether] | SkipJsonSchema[None] = None


class HomeSlice(Wire):
    """A kind of what is owned. MA-504: `of`, on a member's or a country's pick, is that pick's part of the kind."""

    id: str
    label: str
    tone: Literal["c1", "c2", "c3", "c4", "c5"]
    fig: Fig
    share: float
    pct: str
    of: float | SkipJsonSchema[None] = None


class HomeBar(Wire):
    id: str
    label: str
    fig: Fig
    share: float
    pct: str


class HomeOwnedRow(Wire):
    """One of the largest. MA-504: `side` is its width beside the largest's. MA-503: `drawn`, only on a home being
    built, is how much of its loan is drawn, 0 to 1."""

    id: str
    name: str
    tone: Literal["c1", "c2", "c3", "c4", "c5"]
    note: str
    fig: Fig
    href: str
    what: AssetWhat
    where: str
    form: Form | SkipJsonSchema[None] = None
    side: float | SkipJsonSchema[None] = None
    drawn: float | SkipJsonSchema[None] = None


class HomeOwnCard(Wire):
    title: str
    fig: Fig
    note: str
    link: str
    href: str
    kinds: list[HomeSlice]


class HomeWhoseCard(Wire):
    sub: str
    sub_fig: Fig | SkipJsonSchema[None] = None
    members: list[HomeBar]
    countries: list[HomeBar]


class HomeLargestCard(Wire):
    title: str
    rows: list[HomeOwnedRow]


class HomePick(Wire):
    """The three cards of what is owned with one part picked: `id` is "all", "kind:<class>", "member:<id>" or
    "country:<code>"."""

    id: str
    own: HomeOwnCard
    whose: HomeWhoseCard
    largest: HomeLargestCard


class HomeHouseLoan(Wire):
    id: str
    tall: float


class HomeHouse(Wire):
    """MA-504: what is owed, over the house of what is owned. `even` in a viewer's copy alone: every loan alike."""

    wide: float
    loans: list[HomeHouseLoan]
    even: Literal[True] | SkipJsonSchema[None] = None


class HomeOutgoingStep(Wire):
    """`none` when nothing is owed any more. A step at 0 without it: something is still owed, and no monthly payment is
    on record for it."""

    at_month: int
    fig: Fig
    says: list[Bit] | SkipJsonSchema[None] = None
    none: Literal[True] | SkipJsonSchema[None] = None


class HomeOutgoing(Wire):
    """MA-504: what is paid each month, `steps[0]` today's, a step where it changes; `interest` all still to pay."""

    steps: list[HomeOutgoingStep]
    interest: Fig | SkipJsonSchema[None] = None


class HomeMonths(Wire):
    """`months[0]` is today and `picks[0]` is "all"; `line`, `staysText` and `noneText` go with `debt`. `house` is left
    out when nothing is owned, `outgoing` when nothing is owed."""

    total: HomeTotal
    owed_label: str
    net_label: str
    months: list[HomeMonthRead]
    debt: Literal["falls", "stays", "none"]
    line: HomeLine | SkipJsonSchema[None] = None
    stays_text: str | SkipJsonSchema[None] = None
    none_text: str | SkipJsonSchema[None] = None
    loans: list[HomeLoan]
    payouts: HomePayouts | SkipJsonSchema[None] = None
    picks: list[HomePick]
    house: HomeHouse | SkipJsonSchema[None] = None
    outgoing: HomeOutgoing | SkipJsonSchema[None] = None
    isles: Isles | SkipJsonSchema[None] = None


class Home(Wire):
    """Home, pick a month (GET /v1/home). `page` is left out for a household with no records; `masked` as on the
    Overview."""

    empty: bool
    head: str
    view: str
    views: list[ViewOption]
    currency: Currency
    rate: str
    foot: str
    page: HomeMonths | SkipJsonSchema[None] = None
    masked: Literal[True] | SkipJsonSchema[None] = None


# ---------- from the domain's document ----------


def _fig(f: o.Fig | None) -> Fig | None:
    return None if f is None else fig_out(f)


def _place(n: Decimal) -> float:
    return float(round(n, 4))


def _place_or_none(n: Decimal | None) -> float | None:
    return None if n is None else _place(n)


def _tick(t: asset_sheet.ChartTick) -> ChartTick:
    return ChartTick(label=t.label, at=_place(t.at), amount=t.amount)


def _total(t: d.Total) -> HomeTotal:
    return HomeTotal(
        label=t.label,
        kept=t.kept,
        figs=[HomeTotalFig(currency=f.currency, fig=fig_out(f.fig), rate=f.rate) for f in t.figs],
        stats=[
            HomeStat(id=s.id, label=s.label, note=s.note, fig=fig_out(s.fig), change=changed(s.change)) for s in t.stats
        ],
    )


def _month(m: d.Month) -> HomeMonthRead:
    return HomeMonthRead(
        label=m.label,
        owed=fig_out(m.owed),
        net=fig_out(m.net),
        up=_place(m.up),
        owed_share=_place_or_none(m.owed_share),
        owed_pct=m.owed_pct,
        ours_pct=m.ours_pct,
        owed_change=changed(m.owed_change),
        net_change=changed(m.net_change),
    )


def _line(line: d.Line) -> HomeLine:
    return HomeLine(
        xs=[_tick(t) for t in line.xs],
        ys=[_tick(t) for t in line.ys],
        flat=_fig(line.flat),
        flat_up=_place(line.flat_up),
        flat_text=line.flat_text,
        clear_text=line.clear_text,
        clear_short=line.clear_short,
    )


def _loan(loan: d.HomeLoan) -> HomeLoan:
    return HomeLoan(
        id=loan.id,
        name=loan.name,
        short=loan.short,
        href=loan.href,
        what=loan.what,
        where=loan.where,
        form=loan.form,
        whose=loan.whose,
        payment=_fig(loan.payment),
        stays=loan.stays,
        ends=loan.ends,
        end_label=loan.end_label,
        at_month=loan.at_month,
        left=[HomeLoanLeft(fig=fig_out(x.fig), share=_place(x.share), change=changed(x.change)) for x in loan.left],
        part=_place_or_none(loan.part),
        part_pct=loan.part_pct,
        pays=_place_or_none(loan.pays),
        cleared=changed(loan.cleared),
    )


def _story(s: d.PayoutStory) -> HomePayoutStory:
    return HomePayoutStory(
        rate=s.rate,
        put=_fig(s.put),
        earned=_fig(s.earned),
        opened=s.opened,
        gone=_place_or_none(s.gone),
        says=s.says,
    )


def _payout(p: d.Payout) -> HomePayout:
    return HomePayout(
        id=p.id,
        name=p.name,
        href=p.href,
        gets=fig_out(p.gets),
        note=p.note,
        whose=p.whose,
        day=p.day,
        at_month=p.at_month,
        so_far=fig_out(p.so_far),
        ready=fig_out(p.ready),
        on=p.on,
        days=p.days,
        wait=p.wait,
        place=p.place,
        term=p.term,
        what=p.what,
        where=p.where,
        form=p.form,
        digits=p.digits,
        share=_place_or_none(p.share),
        story=None if p.story is None else _story(p.story),
    )


def _payouts(p: d.Payouts) -> HomePayouts:
    return HomePayouts(
        items=[_payout(x) for x in p.items],
        rest=[_payout(x) for x in p.rest],
        total=fig_out(p.total),
        more=p.more,
        together=[HomePaidTogether(on=t.on, gets=fig_out(t.gets), story=_story(t.story)) for t in p.together] or None,
    )


def _bar(b: d.Bar) -> HomeBar:
    return HomeBar(id=b.id, label=b.label, fig=fig_out(b.fig), share=_place(b.share), pct=b.pct)


def _own(c: d.OwnCard) -> HomeOwnCard:
    return HomeOwnCard(
        title=c.title,
        fig=fig_out(c.fig),
        note=c.note,
        link=c.link,
        href=c.href,
        kinds=[
            HomeSlice(
                id=s.id,
                label=s.label,
                tone=s.tone,
                fig=fig_out(s.fig),
                share=_place(s.share),
                pct=s.pct,
                of=_place_or_none(s.of),
            )
            for s in c.kinds
        ],
    )


def _pick(p: d.Pick) -> HomePick:
    return HomePick(
        id=p.id,
        own=_own(p.own),
        whose=HomeWhoseCard(
            sub=p.whose.sub,
            sub_fig=_fig(p.whose.sub_fig),
            members=[_bar(b) for b in p.whose.members],
            countries=[_bar(b) for b in p.whose.countries],
        ),
        largest=HomeLargestCard(
            title=p.largest.title,
            rows=[
                HomeOwnedRow(
                    id=r.id,
                    name=r.name,
                    tone=r.tone,
                    note=r.note,
                    fig=fig_out(r.fig),
                    href=r.href,
                    what=r.what,
                    where=r.where,
                    form=r.form,
                    side=_place_or_none(r.side),
                    drawn=_place_or_none(r.drawn),
                )
                for r in p.largest.rows
            ],
        ),
    )


def _house(h: d.House) -> HomeHouse:
    return HomeHouse(
        wide=_place(h.wide),
        loans=[HomeHouseLoan(id=x.id, tall=_place(x.tall)) for x in h.loans],
        even=true_or_none(h.even),
    )


def _outgoing(x: d.Outgoing) -> HomeOutgoing:
    return HomeOutgoing(
        steps=[
            HomeOutgoingStep(
                at_month=s.at_month, fig=fig_out(s.fig), says=bits_out(s.says) or None, none=true_or_none(s.none)
            )
            for s in x.steps
        ],
        interest=_fig(x.interest),
    )


def _months(page: d.HomeMonths) -> HomeMonths:
    return HomeMonths(
        total=_total(page.total),
        owed_label=page.owed_label,
        net_label=page.net_label,
        months=[_month(m) for m in page.months],
        debt=page.debt,
        line=None if page.line is None else _line(page.line),
        stays_text=page.stays_text,
        none_text=page.none_text,
        loans=[_loan(loan) for loan in page.loans],
        payouts=None if page.payouts is None else _payouts(page.payouts),
        picks=[_pick(p) for p in page.picks],
        house=None if page.house is None else _house(page.house),
        outgoing=None if page.outgoing is None else _outgoing(page.outgoing),
        isles=isles_out(page.isles),
    )


def home_out(doc: d.Home) -> Home:
    return Home(
        empty=doc.empty,
        head=doc.head,
        view=doc.view,
        views=[ViewOption(id=v.id, label=v.label) for v in doc.views],
        currency=doc.currency,
        rate=doc.rate,
        foot=doc.foot,
        page=None if doc.page is None else _months(doc.page),
        masked=True if doc.masked else None,
    )

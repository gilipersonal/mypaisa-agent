"""Home, pick a month (MA-477, docs/backend/home-month-design.md §2): total wealth, what is owed each month until the
last loan ends, what pays out next, and what is owned by kind, member and country, ready for each part a member picks.

Names are snake_case here; the wire (`api/schemas/home_page.py`) is the web's camelCase. An amount is a `Fig`, so a
viewer's document is masked by the services' walk; a share or a place is a `Decimal` from 0 to 1. `at_month` points into
`HomeMonths.months`. The wealth maths composes it (`wealth/home_page.py`). Pure: no I/O."""

from decimal import Decimal
from typing import Literal

from mypaisa_agent.domain.asset_sheet import ChartTick
from mypaisa_agent.domain.assets import Change
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.bits import AssetWhat, Bit, DebtWhat, Form
from mypaisa_agent.domain.isles import Isles
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig, ViewOption

type KindTone = Literal["c1", "c2", "c3", "c4", "c5"]


class TotalFig(DomainModel):
    """The total in one currency; `rate` is "£1 = ₹110.18", left out for the pound."""

    currency: Currency
    fig: Fig
    rate: str | None = None


class Stat(DomainModel):
    id: Literal["ready", "maturity", "to_come"]
    label: str
    note: str
    fig: Fig
    change: Change | None = None


class Total(DomainModel):
    """The headline: the same total in every currency, and what stands under it. `kept` is said beside it while a month
    ahead is picked, for what is owned is never grown."""

    label: str
    kept: str
    figs: tuple[TotalFig, ...]
    stats: tuple[Stat, ...]


class Month(DomainModel):
    """The page at one month. `owed_change` and `net_change` are how far each has come from today; today's own say what
    is on its way, at the last month (MA-492). `up` is how high the line stands; `owed_share` what is owed against what
    is owned, held to 1; the two percentages add up to 100 unless more is owed than owned. A viewer's copy has none of
    the three (`services/home_page.py`)."""

    label: str
    owed: Fig
    net: Fig
    up: Decimal
    owed_share: Decimal | None = None
    owed_pct: str | None = None
    ours_pct: str | None = None
    owed_change: Change | None = None
    net_change: Change | None = None


class Line(DomainModel):
    """What the line of what is owed is drawn on. `flat` is the part with no end worked out, `flat_up` how high it
    stands, and `flat_text` the words after its figure."""

    xs: tuple[ChartTick, ...]
    ys: tuple[ChartTick, ...]
    flat: Fig | None = None
    flat_up: Decimal
    flat_text: str | None = None
    clear_text: str
    clear_short: str


class LoanLeft(DomainModel):
    """What is left of a loan at a month, and that against what is owed on it today; `change` how far it has come from
    today, absent today itself (MA-492)."""

    fig: Fig
    share: Decimal
    change: Change | None = None


class HomeLoan(DomainModel):
    """A loan or a card with a balance. `left` runs from today to the month before it is paid off, `at_month`; one that
    stays as it is has no `at_month` and a `left` for every month. `cleared` is all of it paid off, from `at_month` on
    (MA-492). `part` is its part of what is owed today, 0 to 1, and `part_pct` that in words, a hundred between them;
    `pays` its part of what is paid this month, absent when it has no payment (MA-504). A viewer's copy has none of the
    three (MA-484). `what`, `where` and `form` are its picture (MA-503): what it is, its country, and the home it
    bought."""

    id: str
    name: str
    short: str
    href: str
    what: DebtWhat
    where: str
    form: Form | None = None
    whose: str
    payment: Fig | None = None
    stays: str | None = None
    ends: str
    end_label: str | None = None
    at_month: int | None = None
    left: tuple[LoanLeft, ...]
    part: Decimal | None = None
    part_pct: str | None = None
    pays: Decimal | None = None
    cleared: Change | None = None


class PayoutStory(DomainModel):
    """How what was put in became the payout (MA-483): `put` and `earned` add up to its `gets`; `rate` a year, "6.6%";
    `opened` the day it opened, and `gone` how far through its time it is, 0 to 1. What the record does not hold is left
    out, and `says` then tells why there is no sum."""

    rate: str | None = None
    put: Fig | None = None
    earned: Fig | None = None
    opened: str | None = None
    gone: Decimal | None = None
    says: str | None = None


class Payout(DomainModel):
    """What pays out and when. `note` says what `gets` is when it is no maturity value; `so_far` is it and every one
    above it; `at_month` is left out when it falls past the last month. `on` is the day itself, `days` how far it is
    from the household's today and `wait` that in words. `place`, `term` and `digits` are the name in its parts, and
    `share` is of the soonest ones together, left out of a viewer's copy (MA-481) and of every later one. `ready` is
    what is ready to spend once all of the day's payouts are in, the same on every row of one day (MA-504). `what`,
    `where` and `form` are its picture (MA-503)."""

    id: str
    name: str
    href: str
    gets: Fig
    note: str | None = None
    whose: str
    day: str
    at_month: int | None = None
    so_far: Fig
    ready: Fig
    on: str
    days: int
    wait: str
    place: str
    term: str | None = None
    what: AssetWhat
    where: str
    form: Form | None = None
    digits: str | None = None
    share: Decimal | None = None
    story: PayoutStory | None = None


class PaidTogether(DomainModel):
    """The payouts of one day added up (MA-483): what they pay and how that came to be, for a day whose every payout is
    a sum of what was put in and what it earned. Its rate and its time are there when they all have the same."""

    on: str
    gets: Fig
    story: PayoutStory


class Payouts(DomainModel):
    """`items` are the soonest to pay out, whole days of them, `total` what they come to and `together` the days that
    two or more of them share. `rest` is every later one the reader could open, in order, and `more` how many come later
    in all (MA-504): a viewer's `rest` is shorter than that wherever a member keeps their detail to themselves."""

    items: tuple[Payout, ...]
    rest: tuple[Payout, ...] = ()
    total: Fig
    more: int
    together: tuple[PaidTogether, ...] = ()


class Slice(DomainModel):
    """A kind of what is owned; `id` is the pick a tap on it makes. `of`, on a member's or a country's pick, is that
    pick's part of the kind, 0 to 1 (MA-504): how much of the kind's own room in the house is theirs."""

    id: str
    label: str
    tone: KindTone
    fig: Fig
    share: Decimal
    pct: str
    of: Decimal | None = None


class Bar(DomainModel):
    """A member's or a country's part of what is owned; `id` is the pick a tap on it makes."""

    id: str
    label: str
    fig: Fig
    share: Decimal
    pct: str


class OwnedRow(DomainModel):
    """One of the largest. `side` is how wide it is drawn beside the largest of its card, whose own is 1: the square
    root of its part of that one, so the sizes drawn are to each other as the amounts are (MA-504). `what`, `where` and
    `form` are its picture (MA-503), and `drawn`, for a home being built and nothing else, how much of its loan is
    drawn, 0 to 1, as on its island: how far its walls stand."""

    id: str
    name: str
    tone: KindTone
    note: str
    fig: Fig
    href: str
    what: AssetWhat
    where: str
    form: Form | None = None
    side: Decimal | None = None
    drawn: Decimal | None = None


class OwnCard(DomainModel):
    """`fig` and `note` are the line under the title; `link` and `href` its way on."""

    title: str
    fig: Fig
    note: str
    link: str
    href: str
    kinds: tuple[Slice, ...]


class WhoseCard(DomainModel):
    sub: str
    sub_fig: Fig | None = None
    members: tuple[Bar, ...]
    countries: tuple[Bar, ...]


class LargestCard(DomainModel):
    title: str
    rows: tuple[OwnedRow, ...]


class Pick(DomainModel):
    """The three cards of what is owned with one part picked: `id` is "all", "kind:<class>", "member:<id>" or
    "country:<code>". The group that holds the pick keeps the whole; the others show the pick's part alone."""

    id: str
    own: OwnCard
    whose: WhoseCard
    largest: LargestCard


class HouseLoan(DomainModel):
    id: str
    tall: Decimal


class House(DomainModel):
    """What is owed, hung over the house of what is owned as a cloth (MA-504). `wide` is the cloth's width against the
    house's, never under 0.24, so a small debt can still be seen; `tall` each loan's height on it today against the
    house's, so the cloth covers as much of the house as is owed of what is owned, and never more than all of it. At a
    month a loan stands at its `tall` times its `left` there. `even` is a viewer's copy: every loan is drawn alike, and
    nothing here is drawn to an amount."""

    wide: Decimal
    loans: tuple[HouseLoan, ...]
    even: bool = False


class OutgoingStep(DomainModel):
    """What is paid each month from `at_month` until the next step. `says` sets it against today's, absent today itself
    and when it is today's again. `none` is when nothing is owed any more, known where the figure is hidden. At 0 with
    `none` false something is still owed, and no monthly payment is on record for it."""

    at_month: int
    fig: Fig
    says: tuple[Bit, ...] = ()
    none: bool = False


class Outgoing(DomainModel):
    """What the loans take each month, today and after each change (MA-504): a loan paid off, or a payment that changes.
    Today's, and `interest`, all that is still to pay at today's rates, are Debts' own. `interest` is absent when none
    is known."""

    steps: tuple[OutgoingStep, ...]
    interest: Fig | None = None


class HomeMonths(DomainModel):
    """`months[0]` is today and `picks[0]` is "all". `debt` is "falls" when a loan clears, "stays" when none does, and
    "none" when nothing is owed: `line`, `stays_text` and `none_text` go with each. `isles` is what is owned as
    islands and what is owed as stones, absent when there is neither (MA-497). `house` is what is owed against what is
    owned, absent when nothing is owned, and `outgoing` what is paid each month, absent when nothing is owed
    (MA-504)."""

    total: Total
    owed_label: str
    net_label: str
    months: tuple[Month, ...]
    debt: Literal["falls", "stays", "none"]
    line: Line | None = None
    stays_text: str | None = None
    none_text: str | None = None
    loans: tuple[HomeLoan, ...]
    payouts: Payouts | None = None
    picks: tuple[Pick, ...]
    house: House | None = None
    outgoing: Outgoing | None = None
    isles: Isles | None = None


class Home(DomainModel):
    """`page` is left out for a household with no records. `masked` is set when the services masked it for a viewer."""

    empty: bool
    head: str
    view: str
    views: tuple[ViewOption, ...]
    currency: Currency
    rate: str
    foot: str
    page: HomeMonths | None = None
    masked: bool = False

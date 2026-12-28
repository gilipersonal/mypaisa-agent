"""The Assets page, and the parts one asset's sheet shares with it (MA-217, home-slice-design §12), mirroring the web's
`web/src/lib/wealth/records.ts` for what the api emits.

Names are snake_case here; the wire (`api/schemas/assets.py`) is the web's camelCase. An amount is a `Fig` with its
currency; a ratio (a share) is a `Decimal` here and a JSON number on the wire; an optional field is `None` here and
omitted on the wire. The wealth maths composes the page (`wealth/assets.py`) and each XIRR's words
(`wealth/xirr_words.py`) from `AssetFigures`. The stub's `stale` (prices behind) is never emitted by the api, so it has
no field here. Pure: no I/O."""

from collections.abc import Mapping
from decimal import Decimal
from typing import Literal

from pydantic import model_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.home import Holding, HouseholdFigures
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig, RecordEdit
from mypaisa_agent.domain.records import Event

KindId = Literal["property", "pensions", "investments", "deposits", "cash"]
GroupTone = Literal["c1", "c2", "c3", "c4", "c5"]
# The methods that take an XIRR.
XirrMethod = Literal["xirr", "valuation_xirr", "default"]
# How a record's growth is shown: an XIRR method, or a kind's growth that takes none (MA-217 Q4 a).
ShownMethod = Literal["xirr", "default", "fixed_maturity", "valuation_xirr", "valuation_cagr", "none"]


# What a payment was: money put in, money withdrawn, or a fee, which counts as money withdrawn (MA-468).
PaymentWay = Literal["in", "out", "fee"]


class AssetFilters(DomainModel):
    kind: KindId | Literal["all"] = "all"
    country: Literal["all", "UK", "IN"] = "all"
    matures: Literal["any", "year", "five", "later", "none"] = "any"


class RecChip(DomainModel):
    """A record's chip; `hidden` is what a screen reader hears in its place, when that differs from `text`."""

    tone: Literal["pause", "add", "neutral", "liquid", "hold"]
    icon: str | None = None
    text: str
    hidden: str | None = None


class Bit(DomainModel):
    """A piece of a sentence (MA-459): words or an amount, exactly one of them, so no amount sits in a string and
    masking the figures masks the sentence. `strong` is the piece the sentence turns on (MA-462)."""

    text: str | None = None
    fig: Fig | None = None
    strong: bool = False

    @model_validator(mode="after")
    def _one(self) -> Bit:
        if (self.text is None) == (self.fig is None):
            msg = "a piece of a sentence is words or an amount"
            raise ValueError(msg)
        return self


# ---------- an XIRR and how it was worked out (2c) ----------


class XirrMark(DomainModel):
    """The method chip as a row wears it: a mark, never a button (the row is one link). `text` is "XIRR 6% · Default";
    `tone` is `pause` for the default and for an XIRR that could not be worked out (MA-217 Q4 c), else `neutral`."""

    method: XirrMethod
    text: str
    tone: Literal["neutral", "pause"]


class WorkingRow(DomainModel):
    """One line of the working's table: a flow or a valuation. `fig` is its amount, or `text` stands in its place;
    `years` how far it sits from the first flow ("1.65", "…", "left out")."""

    label: str
    fig: Fig | None = None
    text: str | None = None
    years: str
    strong: bool = False


class XirrOffer(DomainModel):
    """An admin's offer: it opens the chat on the record with `ask`, never a form."""

    label: str
    note: str
    ask: str


class WorkingTry(DomainModel):
    """A rate the engine might have tried (MA-462): what the payments come to at it, how long its bar is against the
    longest ("82.4%"), and how far that is from the balance ("£2,209 short"), or "matches". `hidden` stands in the
    note's place while amounts are hidden: "too low"."""

    rate: str
    fig: Fig
    bar: str
    note: Bit
    hidden: str
    fits: bool = False


class WorkingFormula(DomainModel):
    """The formula every payment goes through (MA-467), as the page sets it out: `worth` is what it gives, "Worth
    today" or "Worth then"; `down` when the rate is a loss."""

    worth: str
    down: bool = False


class WorkingExample(DomainModel):
    """One payment put through the formula, line by line (MA-467). Each line follows from the ones above it on a
    calculator, as they are written. `name` is its button ("First", "Withdrawn", "Fee", "Newest"); `years` the time it
    was in and `counted` the days it was counted from; `sign` and `rate` the formula's own; `growth` what one unit came
    to; `kept` the part of the bar the payment is ("73.3%"), and `change` what the rate added or took, absent when it
    moved by less than is shown."""

    name: str
    way: PaymentWay
    label: str
    paid: Fig
    on: str
    years: str
    counted: str
    sign: Literal["+", "\u2212"]
    rate: str
    growth: str
    worth: Fig
    kept: str
    change: Fig | None = None
    up: bool = False
    note: str | None = None


class WorkingStep(DomainModel):
    """One step of how a rate was reached (MA-462). `missing` marks what is not on record; `estimate` names a payment
    whose amount was estimated; `tries` are the rates on either side of the one that fits; `formula` and `examples` are
    the steps that show how each payment is grown (MA-467)."""

    title: str
    text: tuple[Bit, ...]
    missing: bool = False
    estimate: tuple[Bit, ...] | None = None
    tries: tuple[WorkingTry, ...] | None = None
    formula: WorkingFormula | None = None
    examples: tuple[WorkingExample, ...] | None = None


class RowSource(DomainModel):
    """Where a payment or a balance came from (MA-463): `file` the kept file it opens and `n` its number among those
    that gave something, neither when the reader may not open it; `changed` when it was corrected since. `mark` is a
    detail's name among what the file gave (`rate`), whose line the file opens at; a payment's is its row's own id."""

    kind: Literal["file", "typed", "estimate"]
    file: str | None = None
    n: int | None = None
    mark: str | None = None
    changed: bool = False


class WorkingPayment(DomainModel):
    """A payment as the working lists it: its day, how long it was in ("3 yr 6 mo"), and what it comes to at the rate.
    `what` says it when it is not a plain payment in ("withdrawn"); `way` its colour."""

    day: str
    way: PaymentWay
    what: str | None = None
    estimate: bool = False
    span: str
    paid: Fig
    worth: Fig
    source: RowSource | None = None


class WorkingTotal(DomainModel):
    label: str
    paid: Fig
    worth: Fig


class WorkingPayments(DomainModel):
    """Every payment behind a rate, none folded away, down to a total that is the balance (MA-462)."""

    label: str
    heads: tuple[str, str, str, str]
    rows: tuple[WorkingPayment, ...]
    total: WorkingTotal


class XirrWorking(DomainModel):
    """What the chip's popover (a sheet on a phone) shows, every word the backend's. A return from payments, and the
    default in its place, opens with `lead` and its `steps`, then `payments` (MA-462); a pension's, and one not worked
    out, with `intro`, its `heads` and `rows` and the engine's `solve`. An admin gets `offer`, a member who is not an
    admin `lock`."""

    title: str
    intro: str | None = None
    lead: tuple[Bit, ...] | None = None
    steps: tuple[WorkingStep, ...] | None = None
    payments: WorkingPayments | None = None
    heads: tuple[str, str, str] | None = None
    rows: tuple[WorkingRow, ...] = ()
    solve: tuple[str, ...] = ()
    note: str | None = None
    offer: XirrOffer | None = None
    lock: str | None = None


class XirrChip(XirrMark):
    """The method chip on the record: the button that opens its working."""

    working: XirrWorking


# ---------- the money trail (MA-469, option 1c) ----------

# What a step of the trail did to the money: put in, withdrawn to the member, a fee (withdrawn too), a rise, a fall,
# what is held with no word of what went in, and what is there now.
TrailWay = Literal["in", "out", "fee", "up", "down", "rest", "now"]
PicKind = Literal[
    "house", "floors", "steps", "months", "block", "account", "pension", "income", "policy", "cash", "one"
]


# ---------- a rise or a fall, and a record's two tags (MA-492, MA-491; docs/backend/asset-page-design.md) ----------

ChangeSize = Literal["small", "medium", "large"]
NatureId = Literal["immovable", "movable"]
LiquidityId = Literal["liquid", "marketable", "fixed_term", "locked_in", "illiquid"]


class Change(DomainModel):
    """A figure that rose or fell (MA-492). `way` is where the figure went and `good` what that means for the household:
    a debt that came down is down and good. `fig` is by how much, its size alone; `pct` that of what it is measured
    against ("12.4%") and `size` how big it is, from the per cent and never from the pounds: under 10% small, 10% up to
    50% medium, 50% and over large. `words` stand beside it ("less owed by Oct 2045") and say by when, for anything that
    has not happened yet; `note` is what a press on it says. A figure that did not move has no `Change` at all; one
    with nothing on record to be measured against, as what a pension grew by, has one with no `pct` and no `size`."""

    way: Literal["up", "down"]
    good: bool
    fig: Fig
    pct: str | None = None
    size: ChangeSize | None = None
    words: str | None = None
    note: tuple[Bit, ...] = ()


class Tags(DomainModel):
    """A record's two tags (MA-491): whether it can be moved, and how soon it is money. `when` stands after the second
    word ("14 Apr 2027", "until 57", "until Apr 2034", "matured") and `says` is that in a sentence for this record
    ("Pays on Wed 14 Apr 2027."); both absent when there is nothing to add. What the words mean is the door's copy."""

    nature: NatureId
    liquidity: LiquidityId
    when: str | None = None
    says: str | None = None


class TagTotal(DomainModel):
    """How many of the records on the page carry a word, and what they add up to in the page's currency. Those of
    `nature` add up to the page's total, and so do those of `liquidity`."""

    id: NatureId | LiquidityId
    count: int
    total: Fig


class TagPart(DomainModel):
    """A kind's part by how soon it is money: `share` is of the kind's own total, and the parts add up to it."""

    id: LiquidityId
    count: int
    fig: Fig
    share: Decimal


class TrailRow(DomainModel):
    """One thing a step is made of: a payment, a valuation's change, a quarter's interest, the loan on a home. `fig` is
    never below nothing, `way` says which way it went (absent on a part of what is there now); `sub` is the figure it
    left ("the valuation"); `source` the file that gave it."""

    id: str
    title: str
    note: str
    way: TrailWay | None = None
    fig: Fig
    sub: Fig | None = None
    source: RowSource | None = None


class TrailStep(DomainModel):
    """A step: `label` under its bar, `name` in the reading above ("Withdrawn to you"), `note` what it counts, `fig`
    how much, never below nothing. The steps add up to `now`, to the penny."""

    way: TrailWay
    label: str
    name: str
    note: tuple[Bit, ...] = ()
    fig: Fig
    rows: tuple[TrailRow, ...] = ()
    change: Change | None = None


class Trail(DomainModel):
    """How the money got to what it is now. The steps start at nothing and end at `now`, the last of them."""

    title: tuple[Bit, ...]
    aside: str | None = None
    steps: tuple[TrailStep, ...]


class WhatIfOut(DomainModel):
    """What follows. `key` names the figure of the picture it stands in for while it is tried (`PicSum.key`)."""

    label: str
    fig: Fig | None = None
    text: str | None = None
    up: bool | None = None
    key: str | None = None


class TriedStep(DomainModel):
    """A quarter of a deposit at the rate tried: what it would add, what it would come to, and its height."""

    added: Fig
    value: Fig
    y: Decimal


class WhatIfStop(DomainModel):
    """One place of the slider: what is supposed (`say`), what follows, and the steps it changes, where it changes the
    picture: `up` and `down` absent when there is none, `now` absent when the picture stays. `heights` are the lengths
    of the record's own picture at it (MA-489), in the order its drawing gives them, 0 to 1 of the largest the slider
    reaches, so the scale stays put while it moves; `steps` a deposit's quarters in their place."""

    say: Bit
    outs: tuple[WhatIfOut, ...]
    up: Fig | None = None
    down: Fig | None = None
    now: Fig | None = None
    heights: tuple[Decimal, ...] | None = None
    steps: tuple[TriedStep, ...] | None = None


class WhatIf(DomainModel):
    """One figure supposed otherwise, each stop worked out here: only to look at, never saved. `at` is the stop the
    record stands at; a growth rate the record does not hold is no `real` one, so there is nothing to go back to."""

    label: str
    at: int
    real: bool = True
    stops: tuple[WhatIfStop, ...]


class GapAsk(DomainModel):
    """What would fill a gap, and the words its button opens the chat with."""

    title: str
    note: str
    ask: str


class TrailGap(DomainModel):
    """A record that says only what it is worth: the one figure, its day, and what would fill in the rest. `asks` is
    empty for a member who does not write, and `lock` says who does."""

    fig: Fig
    day: str
    text: str
    asks: tuple[GapAsk, ...] = ()
    lock: str | None = None


class SheetTrail(DomainModel):
    """A record's own trail: its steps, or the gap in their place, and its what-if; for a home, a pension or cash its
    what-if alone."""

    title: str
    steps: tuple[TrailStep, ...] | None = None
    gap: TrailGap | None = None
    what_if: WhatIf | None = None


class TrailPart(DomainModel):
    """A record's part of one step of the page's trail, in the page's currency."""

    way: TrailWay
    fig: Fig


class RowGain(DomainModel):
    """What a record rose or fell by: of what went in (`pct`, "12.4%"), or a pension's amount (`fig`, MA-471), its size
    alone: exactly one of them."""

    up: bool
    pct: str | None = None
    fig: Fig | None = None

    @model_validator(mode="after")
    def _one(self) -> RowGain:
        if (self.pct is None) == (self.fig is None):
            msg = "a row's gain is a part of what went in or an amount"
            raise ValueError(msg)
        return self


class RowPic(DomainModel):
    """A record's small picture: what it is (`kind`), and only what is on record of it. `share` is the loan on a house,
    the floors drawn, the term gone, the payouts made, or the part of a block that was put in; `points` an account's
    balances or a pension's values (MA-471), 0 to 1 of the highest, and `base` the money still in, on the same scale."""

    kind: PicKind
    share: Decimal | None = None
    up: bool | None = None
    points: tuple[Decimal, ...] | None = None
    base: Decimal | None = None


class KindTrail(DomainModel):
    """A kind's line in the list: its bar's four parts, of the largest kind's bar, and what rose and fell."""

    kept: Decimal
    up: Decimal
    down: Decimal
    rest: Decimal
    rose: Fig | None = None
    fell: Fig | None = None


# ---------- the list ----------


class GroupRest(DomainModel):
    """The line under a kind's first rows for the rows below the fold: "The other 21 funds", with their total and their
    part of the kind's, 0 to 1 (MA-484)."""

    label: str
    total: Fig
    part: Decimal | None = None


class ListRow(DomainModel):
    """`lead` is the two letters that stand for the record until it has an icon (MA-241); `alt` the value in the other
    currency; `rest_if`, on a row past the first rows, the rest line its kind leaves when the row is chosen and shown
    above the fold: the door works out no figure (MA-217 S14). `part` is its part of its kind's total, 0 to 1
    (MA-484). `tags` are its two (MA-491), and `about` its note without the day or the age its tag already says;
    `change` what it rose or fell by (MA-492), as `gain` says it for a door that draws no badge."""

    id: str
    href: str
    lead: str
    name: str
    note: str
    chip: RecChip | None = None
    xirr: XirrMark | None = None
    fig: Fig
    alt: Fig | None = None
    when: str | None = None
    period: str | None = None
    rest_if: GroupRest | None = None
    gain: RowGain | None = None
    pic: RowPic | None = None
    moved: tuple[TrailPart, ...] | None = None
    part: Decimal | None = None
    tags: Tags | None = None
    about: str | None = None
    change: Change | None = None


class KindNoun(DomainModel):
    one: str
    many: str


class ShowAll(DomainModel):
    label: str
    href: str


class ListGroup(DomainModel):
    """A kind's rows. `share` is the kind's part of what the view owns, 0 to 1, and `share_text` it in words; `line`
    the kind line ("1 from pay-ins · 29 at the default"); `rest` the line for the rows below the fold; `split` its total
    by how soon it is money (MA-491); `changes` what its records rose by and what they fell by, in that order, each only
    when there is one (MA-492)."""

    id: KindId
    label: str
    tone: GroupTone
    total: Fig
    rows: tuple[ListRow, ...]
    name: str
    noun: KindNoun
    count: int
    share: Decimal
    share_text: str
    line: str
    rest: GroupRest | None = None
    all: ShowAll | None = None
    bar: KindTrail | None = None
    trail: Trail | None = None
    split: tuple[TagPart, ...] | None = None
    changes: tuple[Change, ...] | None = None


class FilterOption(DomainModel):
    id: str
    title: str
    sub: str | None = None
    count: int


class FilterMenu(DomainModel):
    id: Literal["kind", "country", "matures"]
    label: str
    heading: str
    value: str
    value_label: str | None = None
    options: tuple[FilterOption, ...]
    footer: str | None = None


# ---------- the summary ----------


class Stat(DomainModel):
    """A figure and its name: `fig`, or `text` in its place; `up` whether a change went up; `edit` set when the reader
    corrects it in place; `source` the kept file it was read from (MA-466)."""

    id: str
    label: str
    fig: Fig | None = None
    text: str | None = None
    up: bool | None = None
    note: str
    edit: RecordEdit | None = None
    source: RowSource | None = None


class SummaryHero(DomainModel):
    over: str
    aside: str
    under: str | None = None
    total: Fig
    alt: Fig | None = None
    line: str
    parts: tuple[Stat, ...]


class KindBar(DomainModel):
    """`share` is the kind's part of the total, 0 to 1."""

    id: KindId
    label: str
    tone: GroupTone
    fig: Fig
    share: Decimal
    share_text: str


class DatedChip(DomainModel):
    tone: Literal["info", "add", "pause"]
    text: str


class DatedRow(DomainModel):
    """A dated line, on Maturing next and in a sheet's Events: `fig` its amount and `sub` the same in another currency
    (or `sub_text` in words); `text` stands where there is no figure; `under` the heading it sits under in the full
    list, its month or its year (MA-465)."""

    id: str
    icon: str
    title: str
    note: str
    fig: Fig | None = None
    sub: Fig | None = None
    sub_text: str | None = None
    text: str | None = None
    chip: DatedChip | None = None
    under: str | None = None


class Split(DomainModel):
    label: str
    fig: Fig
    note: str


class Maturing(DomainModel):
    rows: tuple[DatedRow, ...]
    foot: str


class Whose(DomainModel):
    title: str
    members: tuple[Split, ...]
    places: tuple[Split, ...]
    foot: str | None = None


class RecordTo(DomainModel):
    record: str


class KindTo(DomainModel):
    kind: str


class ViewTo(DomainModel):
    """Where a chart's part goes: a member's own view of the page (MA-446)."""

    view: str


# ---------- the chart at the top of the page (MA-446, option A) ----------

PartTone = Literal["c1", "c2", "c3", "c4", "c5", "owed"]
SwitchId = Literal["kind", "owner", "loan", "member"]


class PartLine(DomainModel):
    """A line of a part's panel: `label`, then its `fig` (and `alt`, the same in another currency) or `text` in its
    place; `note` the line under the label; `to` the record it opens. In a `fact` list the lines are the fact's values
    ("Akash £325,719"); in a `rows` list each is a row of its own."""

    label: str
    fig: Fig | None = None
    alt: Fig | None = None
    text: str | None = None
    note: str | None = None
    to: RecordTo | None = None


class PartList(DomainModel):
    """A part of a panel: one labelled fact whose lines are read together ("Whose", "Where", "Payment"), or rows
    under a heading ("The largest")."""

    title: str
    kind: Literal["fact", "rows"]
    lines: tuple[PartLine, ...]


class ChartPart(DomainModel):
    """One part of the bar, and its panel: `fig` in the page's currency and `alt` in rupees (in pounds when the page is
    in rupees); `share` its part of the whole, 0 to 1, and `share_text` it in words; `sub` the line under its name in
    the list; `head` the line beside its name in the panel; `lists` what it holds; `to` and `open` where its one button
    goes and what the button says, absent when the reader has nowhere to go."""

    id: str
    label: str
    sub: str
    head: str
    tone: PartTone
    fig: Fig
    alt: Fig | None = None
    share: Decimal
    share_text: str
    lists: tuple[PartList, ...]
    to: KindTo | ViewTo | RecordTo | None = None
    open: str | None = None


class PartSwitch(DomainModel):
    """One way of splitting the bar. `line` says the whole and the split ("£1,178,527, by kind."), `hidden` the same
    with amounts hidden ("What we own, by kind."); the parts' figures add up to the whole."""

    id: SwitchId
    label: str
    line: str
    hidden: str
    parts: tuple[ChartPart, ...]


class PartCross(DomainModel):
    """What two parts have in common (MA-484): `a` a part of the first switch, `b` one of the second, and `share` the
    two together of the whole, 0 to 1."""

    a: str
    b: str
    share: Decimal


class PartsChart(DomainModel):
    """The card at the top of Assets and Debts: a bar of the whole, split by a switch; `of` is what a share is of, "of
    what we own"; `foot` the line under it; `cross` the whole split both ways at once, for a bar with two switches."""

    title: str
    of: str
    switches: tuple[PartSwitch, ...]
    foot: str | None = None
    cross: tuple[PartCross, ...] | None = None


class LookRow(DomainModel):
    """A line of Needs a look, and where a press goes: a record's sheet or a kind's page."""

    id: str
    icon: str
    title: str
    note: str
    to: RecordTo | KindTo


class MethodRow(DomainModel):
    method: XirrMethod
    label: str
    count: str
    note: str


class XirrMethods(DomainModel):
    """The summary card "How each XIRR is worked out": one row per method with a count over 0, pay-ins, valuations,
    then the default; `foot` counts the records that take no XIRR, absent when none do."""

    title: str
    aside: str
    rows: tuple[MethodRow, ...]
    foot: str | None = None


class AssetsSummary(DomainModel):
    hero: SummaryHero
    by_kind: tuple[KindBar, ...] | None = None
    methods: XirrMethods | None = None
    maturing: Maturing
    whose: Whose | None = None
    foot: str | None = None
    look: tuple[LookRow, ...] | None = None
    chart: PartsChart | None = None


# ---------- the page ----------


class NoMatch(DomainModel):
    line: str
    text: str


class Few(DomainModel):
    title: str
    text: str


class KindPeriod(DomainModel):
    """A kind page's period: `share` is its part of the kind's total, 0 to 1."""

    id: str
    label: str
    short: str
    count: int
    total: Fig
    share: Decimal


class AssetsPage(DomainModel):
    """`empty` while the household has no assets; `matching` the words over a filtered list, and `no_match` set when
    the filters match nothing; `few` set for a household with few records; `periods` set on a kind's page; `trail` how
    the money got to what it is (MA-469), absent while no record says what went in; `masked` when the api hid the
    amounts from a viewer (MA-396); `tags` how many records on the page carry each word and what they add up to, a word
    no record carries left out (MA-491); `change` what the records that say what went in rose or fell by (MA-492)."""

    empty: bool
    head: str
    admin: bool
    admin_name: str
    filters: AssetFilters
    menus: tuple[FilterMenu, ...]
    matching: str | None = None
    no_match: NoMatch | None = None
    groups: tuple[ListGroup, ...]
    summary: AssetsSummary
    currency: Currency
    few: Few | None = None
    periods: tuple[KindPeriod, ...] | None = None
    trail: Trail | None = None
    masked: bool = False
    tags: tuple[TagTotal, ...] = ()
    change: Change | None = None


# ---------- what the page is composed from ----------


class AssetFigures(DomainModel):
    """What Assets is composed from: Home's read plus the household's settings and every record's events.

    `figures` holds the members (ordered), the open holdings (assets and debts), the rates and today; `history` each
    non-deleted record's events, in `seq` order, by record id; `others` the matured, closed or sold records, reachable
    by the sheet only. A deleted record is in neither."""

    figures: HouseholdFigures
    settings: HouseholdSettings
    history: Mapping[str, tuple[Event, ...]]
    others: tuple[Holding, ...]

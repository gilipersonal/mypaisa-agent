"""An asset's page as one picture with everything round it (MA-489, 1a; docs/backend/asset-page-design.md §3).

`Picture` is what every kind shares: the sentence over the drawing at rest, the sentence for each part of it that can be
pressed, the figures round it, and the sum under it. `draw` is the drawing itself, told apart by `kind`; a record that
is only its graph or its one line keeps the section it leads with, and `draw` is then absent.

**The door works nothing out.** An amount is a `Fig`, or a `Bit` in a sentence; a length is 0 to 1 of the drawing's own
scale, which starts at nothing; a day is its ISO date with its words beside it. What is not on record is not drawn.

**Keys.** A part of the drawing, the figures it lights and the sentence it shows are joined by a key, a closed word for
each drawing (its class says them). `owner:<n>`, `value:<n>`, `step:<n>`, `year:<n>`, `day:<n>` and `month:<n>` number
from 0 in the order their own tuple gives them; `ask:<n>` in the order of `asks`.

**A viewer** (`services/masking.py`) is sent neither what sets a hidden amount against one they may read, so a sentence
or a figure marked `apart` goes (its `quiet` is read instead, where a sentence has one) and so do `owned` and `owed`;
nor a holding's two sides or a graph's columns, any two of which give the third back. A deposit's quarters, a plan's
months, a home's values and a policy's three heights keep their days and their labels, with every amount and height 0.
With amounts hidden, `quiet` is the sentence at rest.

Names are snake_case here; the wire (`api/schemas/pictures.py`) is the web's camelCase. Pure: no I/O."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from mypaisa_agent.domain.assets import Bit, Change, GapAsk, RowSource
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.overview import Fig, RecordEdit

# ---------- what is round it ----------


class PicSay(DomainModel):
    """The sentence shown while the part `key` is lit. `apart` when it sets what is owned against what is owed, or
    says how large a part of a whole the record is: it goes with amounts hidden, and `quiet`, what may still be said,
    stands in its place."""

    key: str
    text: tuple[Bit, ...]
    apart: bool = False
    quiet: tuple[Bit, ...] | None = None


class PicFact(DomainModel):
    """A figure round the picture: `fig`, `text` or `change`, exactly one, and `sub`, a few words under it. `lights` are
    the keys it lights, the first when it is pressed. `counts` marks a text that is a number of shares or units, which
    goes with the amounts since a price is public; `rate` a rate, which stays readable; `drawn` what the picture already
    says, so a phone leaves it out; `apart` as a sentence's. `edit` is its pencil, `source` the kept file it came from,
    and `href` where its own page is."""

    id: str
    label: str
    fig: Fig | None = None
    text: str | None = None
    change: Change | None = None
    sub: tuple[Bit, ...] = ()
    lights: tuple[str, ...] = ()
    counts: bool = False
    rate: bool = False
    drawn: bool = False
    apart: bool = False
    edit: RecordEdit | None = None
    source: RowSource | None = None
    href: str | None = None


class PicSum(DomainModel):
    """One figure of the sum under the picture, and the sign after it; the last has none, and the one before it "="."""

    key: str
    label: str
    fig: Fig
    sign: Literal["+", "\u2212", "="] | None = None


class PicNote(DomainModel):
    """Something to know about the record that no figure says ("When it matures"), opened from the foot of the page."""

    label: str
    title: str
    text: tuple[Bit, ...]


class PicOwner(DomainModel):
    """An owner's part of the record: `share` is of its value."""

    name: str
    share: Decimal
    fig: Fig


# ---------- the drawings ----------


class FlatDraw(DomainModel):
    """A flat being built: part owned, part the bank's. `drawn` is how much of the loan sanctioned has been drawn, and
    `months` how many are left to `handover`. A What if tries (its value, what of it is owned).
    Keys: own loan drawn each owner:<n> handover done value."""

    kind: Literal["flat"] = "flat"
    owned: Decimal | None = None
    owed: Decimal | None = None
    owners: tuple[PicOwner, ...]
    drawn: Decimal | None = None
    handover: str | None = None
    months: int | None = None
    done: Fig | None = None


class PicValue(DomainModel):
    """A value on record, its height against the largest, and whether it is what was paid for it."""

    day: str
    label: str
    fig: Fig
    y: Decimal
    bought: bool = False


class HomeDraw(DomainModel):
    """A finished home: the lender's part of it, each owner's, and every value on record, oldest first. `due` is when it
    is next to be valued. `put_y` is how high all that was put in stands, when it is more than the price: its gain is
    drawn above that. A What if tries (its value, what of it is owned).
    Keys: own loan each owner:<n> bought gain value value:<n>."""

    kind: Literal["home"] = "home"
    owned: Decimal | None = None
    owed: Decimal | None = None
    put_y: Decimal | None = None
    owners: tuple[PicOwner, ...]
    values: tuple[PicValue, ...]
    due: str | None = None


class SliceDraw(DomainModel):
    """A record with one figure: its part of `of` ("the cash the household can use now"), which `count` records add up
    to, and what is in the others. `taken` is the day of the figure. `pieces` name what is not on record yet, a missing
    piece each, one for each of the picture's `asks`. Keys: share rest each owner:<n> age access from whose ask:<n>."""

    kind: Literal["slice"] = "slice"
    share: Decimal
    of: str
    total: Fig
    count: int
    others: Fig | None = None
    owners: tuple[PicOwner, ...]
    taken: str | None = None
    taken_label: str | None = None
    pieces: tuple[str, ...] = ()


class PicStep(DomainModel):
    """A quarter: the interest it adds, what the deposit is then worth, and that against its value at maturity."""

    day: str
    label: str
    added: Fig
    value: Fig
    y: Decimal
    done: bool = False


class StepsDraw(DomainModel):
    """A deposit that compounds: what was put in, a step a quarter, and a flight of stairs a year (`years`, each with
    the interest it adds). `gone` and `days` are its days so far and in all.
    Keys: in interest land sofar days whose step:<n> year:<n>."""

    kind: Literal["steps"] = "steps"
    put_y: Decimal | None = None
    steps: tuple[PicStep, ...]
    years: tuple[Fig, ...] = ()
    gone: int
    days: int


class PicDay(DomainModel):
    """A day that matters. `what` tells a payout, a premium, a year's interest going in, a year passed, and the last."""

    day: str
    label: str
    what: Literal["payout", "premium", "credit", "year", "end"]
    done: bool = False


class PayoutsDraw(DomainModel):
    """An MIS: a calendar leaf a payout, torn off once it is paid. `next` is its place in `leaves`.
    Keys: paid come all month next back in whose year:<n>, twelve payouts a year from the first."""

    kind: Literal["payouts"] = "payouts"
    leaves: tuple[PicDay, ...]
    paid: int
    next: int | None = None


class TermDraw(DomainModel):
    """A policy, a PPF or a certificate: today's value, the sum assured and what it pays at maturity on one scale, and
    the days between. `since` is how many months ago it matured; `counted` whether it is still in the totals;
    `given_up` whether today's value is, on its record, what giving it up pays.
    Keys: now cover end premiums rate open in whose day:<n>; once it has matured, end out where whose."""

    kind: Literal["term"] = "term"
    scheme: Literal["endowment", "ulip", "ppf", "certificate", "other"]
    now_y: Decimal | None = None
    cover_y: Decimal | None = None
    end_y: Decimal | None = None
    days: tuple[PicDay, ...] = ()
    since: int | None = None
    counted: bool = True
    given_up: bool = False


class HoldingDraw(DomainModel):
    """Shares or units held at a price: as wide as the number and as tall as the price. `put_y` is the price paid on the
    same scale, `up` whether today's is over it. A What if tries (the price, the price paid).
    Keys: put gain value price whose."""

    kind: Literal["holding"] = "holding"
    held: str
    noun: str
    price: Fig
    price_y: Decimal | None = None
    put: Fig | None = None
    put_y: Decimal | None = None
    up: bool | None = None


class PicMonth(DomainModel):
    """A month of a plan: what has gone in by then and what it is worth, both on one scale."""

    day: str
    label: str
    paid_in: Fig
    worth: Fig
    in_y: Decimal
    y: Decimal


class PlanDraw(DomainModel):
    """A fund bought every month: a step a payment, and the line of what they are worth. A What if tries (what it is
    worth, what went in). Keys: put gain value whose month:<n>."""

    kind: Literal["plan"] = "plan"
    months: tuple[PicMonth, ...]
    count: int


class GraphCol(DomainModel):
    """A column at a graph's end, on the graph's own scale: from `low` to `high`."""

    key: Literal["then", "in", "out", "gain", "now"]
    label: str
    fig: Fig
    good: bool | None = None
    low: Decimal
    high: Decimal


class GraphRead(DomainModel):
    """The columns for one range of the graph, at its newest point, or at `day`, a point in it."""

    range: str
    day: str | None = None
    cols: tuple[GraphCol, ...]


class GraphYear(DomainModel):
    """What a year added, and that against the year that added most."""

    label: str
    change: Change
    y: Decimal


class GraphDraw(DomainModel):
    """The graph an account or a pension already leads with (its `curve` or `grew` section), and the columns at its end.
    `says` holds one `rest:<range>` for each range that can be drawn, shown while it is chosen, and one `at:<day>` for
    each point. A What if tries, on a scale that reaches the slider's highest: for an account (what went in, that less
    what came out, the balance); for a pension (today's value, the value supposed); and last, what the "all" range's own
    places are multiplied by to stand on it. Keys: then in out gain now payments balances values years growth later."""

    kind: Literal["graph"] = "graph"
    of: Literal["account", "pension"]
    reads: tuple[GraphRead, ...]
    years: tuple[GraphYear, ...] = ()


type Drawing = Annotated[
    FlatDraw | HomeDraw | SliceDraw | StepsDraw | PayoutsDraw | TermDraw | HoldingDraw | PlanDraw | GraphDraw,
    Field(discriminator="kind"),
]


class Picture(DomainModel):
    """`rest` is the sentence while nothing is lit, and `event` the key that the newest event lights. `today` is the
    household's day, which every drawing counts from. `quiet` is what stands in for `rest` with amounts hidden, sent
    only where `rest` gives a share or sets what is owned against what is owed."""

    today: str
    rest: tuple[Bit, ...]
    quiet: tuple[Bit, ...] | None = None
    says: tuple[PicSay, ...] = ()
    facts: tuple[PicFact, ...] = ()
    sums: tuple[PicSum, ...] = ()
    asks: tuple[GapAsk, ...] = ()
    notes: tuple[PicNote, ...] = ()
    event: str | None = None
    draw: Drawing | None = None

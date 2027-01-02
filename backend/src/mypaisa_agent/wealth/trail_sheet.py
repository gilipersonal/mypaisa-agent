"""An investment's or a deposit's money trail on its sheet (MA-469, option 1c): the steps that got it to what it is
now, what each is made of from the records, and a what-if; or, for a record that says only what it is worth, that one
figure and what would fill in the rest. A home, a pension or cash has only its what-if (`takes_money`). The arithmetic
is `wealth/trail.py`'s.

**A what-if** supposes one figure otherwise and works the picture out again, a stop at a time, so the page works out
nothing (rule 2): a home's value, a holding's price, an account's balance, a compounding deposit's rate; and, with no
picture to change, a pension's growth and a cash account's rate. It is only to look at: nothing is saved.

No amount is in a string: a row's words name the thing, its figures are `Fig`s. Pure."""

from collections.abc import Callable, Sequence
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.assets import (
    Bit,
    GapAsk,
    SheetTrail,
    TrailGap,
    TrailRow,
    TrailStep,
    TrailWay,
    WhatIf,
    WhatIfOut,
    WhatIfStop,
)
from mypaisa_agent.domain.home import Holding, HouseholdFigures
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Event
from mypaisa_agent.wealth.accounts import day_text
from mypaisa_agent.wealth.changes import of_record
from mypaisa_agent.wealth.curve import gain_pct, whole, words
from mypaisa_agent.wealth.deposits import Quarter, deposit_value, quarters
from mypaisa_agent.wealth.parts import paise_fig
from mypaisa_agent.wealth.record_words import ACCOUNT_KINDS, BEING_BUILT, shown_name
from mypaisa_agent.wealth.returns import Growth, counted_flows, way_of
from mypaisa_agent.wealth.rounding import WIDE, js_round
from mypaisa_agent.wealth.rows import money_attr, name_of, number_attr, text_attr
from mypaisa_agent.wealth.sources import Sources
from mypaisa_agent.wealth.tags import HELD_KINDS, ran_until
from mypaisa_agent.wealth.totals import amount_of
from mypaisa_agent.wealth.trail import (
    CASH,
    HUNDRED,
    LABELS,
    NAMES,
    Moved,
    loan_against,
    moved_at,
    payouts_of,
    read_moved,
    takes_money,
)
from mypaisa_agent.wealth.valuations import dated_valuations
from mypaisa_agent.wealth.words import day_label, fixed_pct, plural, rate_pct_text

TITLE: Final = "How it got here"
TRY_TITLE: Final = "Try another figure"
GAP_TITLE: Final = "What is on record"
ONE_FIGURE: Final = "Only one figure is on record, so nothing here says whether it rose or fell."
CASH_FIGURE: Final = "A balance alone does not say how much of it is interest."
NOTHING_ADDED: Final = "An admin can send what is missing in the chat."
WAYS: Final[tuple[TrailWay, ...]] = ("in", "out", "fee", "up", "down")
PAID: Final[dict[TrailWay, str]] = {"in": "Payment", "out": "Withdrawal", "fee": "Fee, withdrawn"}
TWO: Final = 2
SIDES: Final = 10  # stops on each side of the record's own figure
HOME_STEP: Final = Decimal("0.025")  # to a quarter less and a quarter more
BALANCE_STEP: Final = Decimal("0.03")
PRICE_STEP: Final = Decimal("0.05")
RATE_STEP: Final = Decimal("0.25")
HALF: Final = Decimal("0.5")
QUARTERLY: Final = "quarterly"
A_QUARTER_ROUNDED: Final = Decimal("0.005")  # what rounding one quarter's interest to the penny can move it by
TEN_YEARS: Final = 10
GROWTH_START: Final = 10  # the stop at 5% a year
CASH_TOP: Final = 16  # the stop at 8% a year


class Read(NamedTuple):
    """A record as its trail reads it."""

    h: HouseholdFigures
    holding: Holding
    events: Sequence[Event]
    growth: Growth
    sources: Sources
    admin: bool

    @property
    def ccy(self) -> Currency:
        return self.holding.record.ccy

    @property
    def today(self) -> str:
        return self.h.today.isoformat()

    @property
    def until(self) -> str:
        """The last day it ran, which its payouts and its interest are counted to."""
        return ran_until(self.holding, self.events, self.today)

    @property
    def kind(self) -> str:
        return self.holding.record.kind

    @property
    def is_home(self) -> bool:
        return self.kind == "property" or self.kind in BEING_BUILT


def fig(n: Decimal, ccy: Currency) -> Fig:
    return paise_fig(n, ccy)


def long_day(day: str) -> str:
    return day_label(day, with_year=True)


def sheet_trail(r: Read) -> SheetTrail | None:
    """The record's trail and its what-if, or what stands in the trail's place; for a record that takes no money, its
    what-if alone, or None."""
    m = read_moved(r.holding, r.events, r.growth, r.today)
    what_if = what_if_of(r, m)
    if not takes_money(r.holding):
        return None if what_if is None else SheetTrail(title=TRY_TITLE, what_if=no_picture(what_if))
    if m is None:
        return SheetTrail(title=GAP_TITLE, gap=gap_of(r), what_if=what_if)
    return SheetTrail(title=TITLE, steps=steps_of(r, m), what_if=what_if)


# ---------- the steps ----------


def steps_of(r: Read, m: Moved) -> tuple[TrailStep, ...]:
    out: list[TrailStep] = []
    for way in WAYS:
        n = m.ways[way]
        if way != "in" and n <= 0:
            continue
        out.append(
            TrailStep(
                way=way,
                label=label_of(r, way),
                name=label_of(r, way) if way != "out" or payouts_of(r.holding, r.until) else NAMES[way],
                note=note_of(r, m, way),
                fig=fig(n, r.ccy),
                rows=rows_of(r, m, way),
                change=of_record(m.gain, m.put_in, m.left, r.ccy, shown=fig) if way in {"up", "down"} else None,
            )
        )
    now = TrailStep(
        way="now",
        label=LABELS["now"],
        name=NAMES["now"],
        note=(words("what is left after all of it" if len(out) > 1 else "no rise or fall is on record"),),
        fig=fig(m.value, r.ccy),
        rows=now_rows(r, m),
    )
    return (*out, now)


def label_of(r: Read, way: TrailWay) -> str:
    """A deposit earns interest, and an MIS pays out."""
    if way == "out" and payouts_of(r.holding, r.until) is not None:
        return "Paid out"
    if way == "up" and money_attr(r.holding, "principal") is not None:
        return "Interest"
    return LABELS[way]


def note_of(r: Read, m: Moved, way: TrailWay) -> tuple[Bit, ...]:
    count = sum(1 for e in counted_flows(r.holding, r.events) if way_of(e) == way)
    match way:
        case "in":
            return (words(plural(count, "payment") if count else began(r)),)
        case "out":
            payouts = payouts_of(r.holding, r.until)
            if payouts is not None:
                return (words(plural(len(payouts.paid), "payout")),)
            times = "once" if count == 1 else plural(count, "time")
            if m.fee <= 0:
                return (words(times),)
            return (words(f"{times}; "), Bit(fig=fig(WIDE.add(m.out, m.fee), r.ccy)), words(" with the fees"))
        case "fee":
            return (words(f"{plural(count, 'fee')}, counted as withdrawn"),)
        case _:
            pct = gain_pct(m.gain.copy_abs(), m.put_in) if m.put_in > 0 else None
            return (words(f"{pct} of what went in"),) if pct is not None else ()


def began(r: Read) -> str:
    """When it was opened, "on 14 Mar 2016", or that the total is as recorded. Only what opened a deposit went in on
    that one day: a total put in, a policy's and a PPF's may have gone in over years, so they are "since" it."""
    day = text_attr(r.holding, "opened")
    if not day:
        return "as recorded"
    at_once = money_attr(r.holding, "invested") is None and r.kind not in HELD_KINDS
    return f"{'on' if at_once else 'since'} {long_day(day)}"


# ---------- what a step is made of ----------


def rows_of(r: Read, m: Moved, way: TrailWay) -> tuple[TrailRow, ...]:
    paid = [e for e in reversed(counted_flows(r.holding, r.events)) if way_of(e) == way]
    if way in PAID and paid:
        return tuple(
            TrailRow(
                id=f"event.{e.seq}",
                title=PAID[way],
                note=day_text(e.day),
                way=way,
                fig=fig(e.amount, r.ccy),
                source=r.sources.of(e),
            )
            for e in paid
        )
    match way:
        case "in":
            return (first_row(r, way),)
        case "out":
            return payout_rows(r)
        case _:
            return change_rows(r, m, way)


def first_row(r: Read, way: TrailWay) -> TrailRow:
    """The one amount that began it: a deposit's principal, or the total put in."""
    for field, title in (("invested", "Total put in"), ("principal", "Opened with")):
        n = money_attr(r.holding, field)
        if n is not None:
            return TrailRow(
                id=field, title=title, note=began(r), way=way, fig=fig(n, r.ccy), source=r.sources.of_field(field)
            )
    msg = "a trail with no payment has a total or a principal"
    raise ValueError(msg)


def payout_rows(r: Read) -> tuple[TrailRow, ...]:
    payouts = payouts_of(r.holding, r.until)
    if payouts is None:
        return ()
    each = fig(payouts.each, r.ccy)
    return tuple(
        TrailRow(id=f"payout.{day}", title="Payout", note=long_day(day), way="out", fig=each)
        for day in reversed(payouts.paid)
    )


def change_rows(r: Read, m: Moved, way: TrailWay) -> tuple[TrailRow, ...]:
    """What a rise or a fall is: each quarter's interest, or the one sum."""
    terms = terms_of(r.holding)
    if way == "up" and terms is not None:
        done = [q for q in quarters(*terms) if q.day <= r.until]
        if done and js_round(done[-1].value) == js_round(m.value):
            return tuple(
                TrailRow(
                    id=f"interest.{q.day}",
                    title="Interest added",
                    note=long_day(q.day),
                    way="up",
                    fig=whole(added, r.ccy),
                    sub=whole(q.value, r.ccy),
                )
                for q, added in reversed(list(zip(done, added_shown(terms[0], done), strict=True)))
            )
    return (
        TrailRow(
            id="change", title=change_title(r, m), note=change_note(r), way=way, fig=fig(m.gain.copy_abs(), r.ccy)
        ),
    )


def change_title(r: Read, m: Moved) -> str:
    if money_attr(r.holding, "principal") is not None:
        return "Interest so far"
    if is_priced(r):
        return "The price now, against what was paid"
    return "What is there now, and what left" if m.out + m.fee > 0 else "What is there now"


def change_note(r: Read) -> str:
    if payouts_of(r.holding, r.until) is not None:
        return "all of it paid out, so the deposit stays as it was"
    if money_attr(r.holding, "principal") is not None:
        return "the value now, less what was put in"
    return "the price moves each day" if is_priced(r) else "less what went in"


def is_priced(r: Read) -> bool:
    return price_of(r.holding) is not None


def price_of(holding: Holding) -> tuple[Decimal, Decimal] | None:
    """A holding's units and its price at the close."""
    units = number_attr(holding, "units_held")
    price = number_attr(holding, "price") or number_attr(holding, "nav")
    return None if units is None or price is None or units <= 0 or price <= 0 else (units, price)


def now_rows(r: Read, m: Moved) -> tuple[TrailRow, ...]:
    title = "Balance" if r.kind in ACCOUNT_KINDS else "Value"
    return (TrailRow(id="now", title=title, note=f"on {day_text(r.holding.state.as_of)}", fig=fig(m.value, r.ccy)),)


# ---------- a record with one figure ----------


def gap_of(r: Read) -> TrailGap:
    asks = asks_of(r)
    return TrailGap(
        fig=Fig(amount=js_round(amount_of(r.holding)), currency=r.ccy),
        day=day_text(r.holding.state.as_of),
        text=CASH_FIGURE if r.kind in CASH else ONE_FIGURE,
        asks=asks if r.admin else (),
        lock=NOTHING_ADDED if asks and not r.admin else None,
    )


def asks_of(r: Read) -> tuple[GapAsk, ...]:
    """What the kind can hold that this record does not, and what each would show: never something it has no place
    for."""
    name = shown_name(r.holding.record.record_id, name_of(r.holding))
    has = r.holding.spec.field
    out: list[GapAsk] = []
    if has("invested") is not None or has("principal") is not None:
        out.append(
            GapAsk(
                title="Say what was put in, and when",
                note="Then it shows its gain or its loss.",
                ask=f"Add what was put into {name}, and when",
            )
        )
    if r.kind in CASH and has("rate") is not None and number_attr(r.holding, "rate") is None:
        out.append(
            GapAsk(
                title="Say the rate it pays",
                note="Then it shows a year\u2019s interest.",
                ask=f"Add the rate {name} pays",
            )
        )
    if r.kind in ACCOUNT_KINDS and len(dated_valuations(r.holding, r.events)) < TWO:
        out.append(
            GapAsk(
                title="Send an older statement",
                note="Then its value has two dates, and a line between them.",
                ask=f"Add an older value of {name}, with its day",
            )
        )
    return tuple(out)


# ---------- what if ----------


def terms_on_record(holding: Holding) -> tuple[Decimal, Decimal, str, str] | None:
    """A deposit's principal, its rate as a fraction, and its two days, however its interest is added."""
    principal, rate = money_attr(holding, "principal"), number_attr(holding, "rate")
    opened, matures = text_attr(holding, "opened"), text_attr(holding, "maturity_date")
    if principal is None or rate is None or not opened or not matures:
        return None
    return principal, WIDE.divide(rate, HUNDRED), opened, matures


def terms_of(holding: Holding) -> tuple[Decimal, Decimal, str, str] | None:
    """`terms_on_record` of a deposit that compounds each quarter: its record says "quarterly", and the amount at
    maturity it holds, if it holds one, is what each quarter's interest comes to. Every sum here is a quarter's, so a
    deposit that compounds in another way, or that pays another amount, has none of them."""
    terms, word = terms_on_record(holding), text_attr(holding, "compounding")
    if terms is None or word is None or word.strip().lower() != QUARTERLY:
        return None
    at = money_attr(holding, "at_maturity")
    if at is None or comes_to(terms, at):
        return terms
    end = quarters(*terms)[-1:]
    # "Quarterly" is on record, so an amount kept in whole rupees or pounds is held to the whole one.
    return terms if end and at == js_round(at) == js_round(end[0].value) else None


def comes_to(terms: tuple[Decimal, Decimal, str, str], at: Decimal) -> bool:
    """Whether compounding each quarter comes to `at`, to the penny. It may be out by half a penny a quarter and no
    more: that is what a bank that rounds each quarter's interest to the penny, where `quarters` rounds none, can make.
    Whole pounds would not do: a small deposit's yearly interest is the same as its quarterly to the pound."""
    qs = quarters(*terms)
    if not qs:
        return False
    off = WIDE.subtract(qs[-1].value, at).copy_abs()
    return off <= WIDE.multiply(A_QUARTER_ROUNDED, Decimal(len(qs)))


def added_shown(principal: Decimal, qs: Sequence[Quarter]) -> tuple[Decimal, ...]:
    """What each quarter adds, whole: what the values shown before and after it leave, so that a step's three figures
    add up, and all the steps to the interest in all."""
    values = [js_round(n) for n in (principal, *(q.value for q in qs))]
    return tuple(WIDE.subtract(after, values[i]) for i, after in enumerate(values[1:]))


def what_if_of(r: Read, m: Moved | None) -> WhatIf | None:  # noqa: PLR0911 - one return per what-if
    value = amount_of(r.holding)
    if value <= 0:
        return None
    if (terms := terms_of(r.holding)) is not None and m is not None:
        return rate_stops(r, m, terms) if terms[1] > 0 else None  # at no rate there is none to try round it
    if m is not None and r.kind in ACCOUNT_KINDS:
        return value_stops(r, m, "If the balance were", BALANCE_STEP)
    if r.is_home and m is not None:
        return value_stops(r, m, "If it were valued at", HOME_STEP)
    if (priced := price_of(r.holding)) is not None:
        return price_stops(r, m, *priced)
    if number_attr(r.holding, "unlocks_at") is not None:
        return growth_stops(r, value)
    rate = number_attr(r.holding, "rate")
    return cash_stops(r, value, rate) if r.kind in CASH and rate is not None else None


def drawn(m: Moved, ccy: Currency, say: Bit, outs: Sequence[WhatIfOut]) -> WhatIfStop:
    """A stop that changes the picture."""
    return WhatIfStop(
        say=say,
        outs=tuple(outs),
        up=fig(m.up, ccy) if m.up > 0 else None,
        down=fig(m.down, ccy) if m.down > 0 else None,
        now=fig(m.value, ccy),
    )


def no_picture(w: WhatIf) -> WhatIf:
    """A what-if on a sheet with no trail: what comes of each stop, and no steps to redraw."""
    stops = tuple(WhatIfStop(say=x.say, outs=x.outs) for x in w.stops)
    return WhatIf(label=w.label, at=w.at, real=w.real, stops=stops)


def gain_out(m: Moved, ccy: Currency) -> WhatIfOut:
    up = m.gain >= 0
    return WhatIfOut(label="Gain" if up else "Loss", fig=whole(m.gain.copy_abs(), ccy), up=up)


def round_to(n: Decimal, near: Decimal) -> Decimal:
    """A supposed amount in round figures: to three of `near`'s own places, "£412,000"."""
    place = Decimal(1).scaleb(max(0, near.adjusted() - 2))
    return WIDE.multiply(js_round(WIDE.divide(n, place)), place)


def around(value: Decimal, by: Decimal, at: Callable[[Decimal], WhatIfStop], own: WhatIfStop) -> tuple[WhatIfStop, ...]:
    """Ten stops below the record's own figure, itself, and ten above."""
    out: list[WhatIfStop] = []
    for k in range(-SIDES, SIDES + 1):
        n = WIDE.multiply(value, WIDE.add(Decimal(1), WIDE.multiply(by, Decimal(k))))
        out.append(own if k == 0 else at(n))
    return tuple(out)


def value_stops(r: Read, m: Moved, label: str, by: Decimal) -> WhatIf:
    """A home's value, or an account's balance."""
    loan = loan_against(r.h, r.holding.record.record_id) if r.is_home else None
    owed = amount_of(loan) if loan is not None and loan.record.ccy == r.ccy else None

    def stop(value: Decimal) -> WhatIfStop:
        at = moved_at(m, value)
        outs = [gain_out(at, r.ccy)]
        if owed is not None:
            outs.insert(0, WhatIfOut(label="Equity", fig=whole(WIDE.subtract(value, owed), r.ccy)))
        elif at.put_in > 0:
            outs.append(WhatIfOut(label="Of what went in", text=gain_pct(at.gain.copy_abs(), at.put_in)))
        return drawn(at, r.ccy, Bit(fig=fig(value, r.ccy)), outs)

    return WhatIf(label=label, at=SIDES, stops=around(m.value, by, lambda n: stop(round_to(n, m.value)), stop(m.value)))


def price_stops(r: Read, m: Moved | None, units: Decimal, price: Decimal) -> WhatIf:
    """A holding at another price: the same units, worth more or less."""

    def stop(at_price: Decimal, value: Decimal, at: Moved | None) -> WhatIfStop:
        say = Bit(fig=paise_fig(at_price, r.ccy))
        worth = WhatIfOut(label="Worth", fig=whole(value, r.ccy))
        return WhatIfStop(say=say, outs=(worth,)) if at is None else drawn(at, r.ccy, say, (worth, gain_out(at, r.ccy)))

    def other(n: Decimal) -> WhatIfStop:
        supposed = paise_fig(n, r.ccy).amount
        value = WIDE.multiply(units, supposed)
        return stop(supposed, value, None if m is None else moved_at(m, js_round(value)))

    own = stop(price, amount_of(r.holding), m)
    return WhatIf(label="If the price were", at=SIDES, stops=around(price, PRICE_STEP, other, own))


def rates_tried(own: Decimal) -> list[Decimal]:
    """The rates a deposit's what-if tries, in per cent, lowest first: `own` and a quarter of a point apart round it."""
    rates = [WIDE.add(own, WIDE.multiply(RATE_STEP, Decimal(k))) for k in range(-SIDES, SIDES + 1)]
    return [pct for pct in rates if pct > 0]


def rate_stops(r: Read, m: Moved, terms: tuple[Decimal, Decimal, str, str]) -> WhatIf:
    """A deposit at another rate: its interest so far, and what it pays at maturity."""
    principal, rate, opened, matures = terms
    own = WIDE.multiply(rate, HUNDRED)

    def stop(pct: Decimal) -> WhatIfStop:
        at_rate = WIDE.divide(pct, HUNDRED)
        qs = quarters(principal, at_rate, opened, matures)
        end = qs[-1].value if qs else principal
        value = m.value if pct == own else js_round(deposit_value(principal, at_rate, opened, matures, r.until))
        outs = (
            WhatIfOut(label="At maturity", fig=whole(end, r.ccy)),
            WhatIfOut(label="Interest in all", fig=whole(WIDE.subtract(end, principal), r.ccy), up=True),
        )
        return drawn(moved_at(m, value), r.ccy, words(rate_pct_text(pct)), outs)

    kept = rates_tried(own)
    return WhatIf(label="If the rate were", at=kept.index(own), stops=tuple(stop(pct) for pct in kept))


def growth_stops(r: Read, value: Decimal) -> WhatIf:
    """A pension in ten years, at so much a year: nothing the record says, so nothing to go back to."""

    def stop(k: int) -> WhatIfStop:
        pct = WIDE.multiply(HALF, Decimal(k))
        base = WIDE.add(Decimal(1), WIDE.divide(pct, HUNDRED))
        end = WIDE.multiply(value, WIDE.power(base, TEN_YEARS))
        return WhatIfStop(
            say=words(fixed_pct(pct, 1)),
            outs=(
                WhatIfOut(label="In 10 years", fig=whole(end, r.ccy)),
                WhatIfOut(label="Of it, growth", fig=whole(WIDE.subtract(end, value), r.ccy), up=True if k else None),
            ),
        )

    stops = tuple(stop(k) for k in range(SIDES * 2 + 1))
    return WhatIf(label="If it grew each year by", at=GROWTH_START, real=False, stops=stops)


def cash_stops(r: Read, value: Decimal, rate: Decimal) -> WhatIf:
    """A year's interest on today's balance at another rate."""
    rates = sorted({*(WIDE.multiply(HALF, Decimal(k)) for k in range(CASH_TOP + 1)), rate})
    stops = tuple(
        WhatIfStop(
            say=words(rate_pct_text(pct)),
            outs=(
                WhatIfOut(
                    label="Interest in a year",
                    fig=whole(WIDE.divide(WIDE.multiply(value, pct), HUNDRED), r.ccy),
                    up=True if pct else None,
                ),
            ),
        )
        for pct in rates
    )
    return WhatIf(label="If the rate were", at=rates.index(rate), stops=stops)

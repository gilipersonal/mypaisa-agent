"""An XIRR in steps, then every payment (MA-462, MA-467: Arun's picks, 22 Dec 2026; board Web v5 · XIRR formula).

One sentence says what the rate means: the same payments, on the same days, in an account paying it, come to the
balance. Four steps say how it was reached: the formula; one of the payments put through it, line by line; the same for
all of them, and the one rate that fits, beside one too low and one too high; and how long the average pound was in, and
so why the yearly rate is not the plain gain. Then every payment,
with how long it was in and what it comes to at the rate, down to a total that is the balance: nothing is folded away,
so the sum can be checked line by line.

**The sums.** A payment is grown from its own day to the balance's day, `amount x (1 + r)^years`, years as the solver
counts them (`returns.years_between`). At the solved rate they add up to the balance, because that is what solving means
(the flows' net present value at `r`, taken to the balance's day). Each line is rounded to the penny on its own, so the
lines can add up to a penny or two more or less; the total is the balance itself, and the foot says so when they do.

**The example** is the first payment, the largest withdrawn (a fee when nothing else was) and the newest, the reader's
choice of which. Each line is written with the fewest digits at which the next one follows from it as it is written, so
nobody checking it on a calculator is a pound out (`_digits`). It comes to the whole pound, and to the penny under 100.

**The rates tried** are round ones on either side of the answer, far enough from it to miss: multiples of 5% near
nothing, of 25% past 25%, of 100% past 100%. They illustrate the solve; the solver took its own steps.

**How long the average pound was in** is each payment's amount times its years, a withdrawal's counted off, over what
went in. Every amount is a figure, never words, so hiding amounts hides it. Pure."""

from collections.abc import Callable, Sequence
from datetime import date
from decimal import ROUND_CEILING, ROUND_FLOOR, ROUND_HALF_UP, Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.assets import (
    Bit,
    PaymentWay,
    RowSource,
    WorkingExample,
    WorkingFormula,
    WorkingPayment,
    WorkingPayments,
    WorkingStep,
    WorkingTotal,
    WorkingTry,
    XirrWorking,
)
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.fx import MONEY_WORDS
from mypaisa_agent.wealth.returns import HUNDRED, LOW, YEAR_DAYS, years_between
from mypaisa_agent.wealth.rounding import ONE, WIDE, clamp_share, js_round, sum_of
from mypaisa_agent.wealth.words import CENTS, day_label, places_pct, plural

MINUS: Final = "\u2212"  # the board's minus sign, U+2212
APOSTROPHE: Final = "\u2019"
MONTHS_A_YEAR: Final = Decimal(12)
TWICE: Final = 2
TENTH: Final = Decimal("0.1")
# Up to each size of rate (a percentage), the round step the rates tried are multiples of; past the last, 100.
TRIED: Final = ((Decimal(25), Decimal(5)), (Decimal(100), Decimal(25)))
FAR: Final = Decimal(100)
SMALL_MONEY: Final[dict[Currency, tuple[str, str]]] = {
    "GBP": ("penny", "a few pence"),
    "INR": ("paisa", "a few paise"),
    "USD": ("cent", "a few cents"),
    "EUR": ("cent", "a few cents"),
}
HUNDREDS: Final = Decimal(100)  # from here an example comes to the whole pound, below it to the penny
MORE_PLACES: Final = 14  # how many digits the rate (from four) and the years (from two) may gain between them
GROWTH_PLACES: Final = range(3, 13)
NAMED: Final[dict[PaymentWay, str]] = {"in": "Payment", "out": "Withdrawn", "fee": "Fee, withdrawn"}
ITS_VALUE: Final = "Its value"
COMES_OFF: Final = "Money withdrawn grows the same way, then comes off the total."
FOOT: Final = f"Worked out by MyPaisa{APOSTROPHE}s engine, not by the AI. A year is 365.25 days."


class Paid(NamedTuple):
    """A payment that counts: in above nothing, out below it. `what` says it when it is not a plain payment in, and
    `kind` which it was, when it was more than its sign says: a fee. `is_value` when it is what a pension was worth at
    the start, counted as money in and never said to have been paid in (MA-471)."""

    day: date
    amount: Decimal
    what: str | None = None
    estimate: bool = False
    source: RowSource | None = None
    kind: PaymentWay | None = None
    is_value: bool = False

    @property
    def way(self) -> PaymentWay:
        return self.kind or ("in" if self.amount > 0 else "out")


class Solved(NamedTuple):
    """What was solved: the payments in day order, the balance and its day, and the yearly rate, a fraction."""

    payments: Sequence[Paid]
    closing: date
    balance: Decimal
    rate: Decimal
    ccy: Currency
    today: date
    writes: bool  # whether who reads it may correct a payment
    accounts: int = 1  # how many accounts the payments and the balance are of

    @property
    def put_in(self) -> Decimal:
        return sum_of([p.amount for p in self.payments if p.amount > 0])

    @property
    def taken_out(self) -> Decimal:
        return sum_of([-p.amount for p in self.payments if p.amount < 0])

    @property
    def fees(self) -> Decimal:
        return sum_of([-p.amount for p in self.payments if p.way == "fee"])

    def years(self, p: Paid) -> Decimal:
        return years_between(p.day, self.closing)

    def grown(self, p: Paid, rate: Decimal) -> Decimal:
        """What the payment comes to by the balance's day at a yearly rate."""
        return WIDE.multiply(p.amount, WIDE.power(WIDE.add(ONE, rate), self.years(p)))

    def comes_to(self, rate: Decimal) -> Decimal:
        return sum_of([self.grown(p, rate) for p in self.payments])


def _say(text: str) -> Bit:
    return Bit(text=text)


def _strong(text: str) -> Bit:
    return Bit(text=text, strong=True)


def _pence(n: Decimal) -> Decimal:
    return n.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE)


def paid_fig(n: Decimal, ccy: Currency) -> Fig:
    """An amount as it was paid, to the penny and whole when it has none; one below nothing after the minus sign."""
    held = _pence(n)
    amount = js_round(held) if held == held.to_integral_value() else held
    return Fig(amount=amount.copy_abs(), currency=ccy, pre=MINUS if held < 0 else None)


def rate_words(rate: Decimal) -> str:
    """The rate as the figure shows it, with no sign: "9.4%"."""
    return places_pct(WIDE.multiply(rate, HUNDRED).copy_abs(), 1)


def span_words(years: Decimal) -> str:
    """How long, in years and months: "3 yr 6 mo", "3 yr", "7 mo"; under half a month, in days."""
    months = int(WIDE.multiply(years, MONTHS_A_YEAR).to_integral_value(rounding=ROUND_HALF_UP, context=WIDE))
    if months == 0:
        return plural(int(js_round(WIDE.multiply(years, YEAR_DAYS))), "day")
    whole, rest = divmod(months, int(MONTHS_A_YEAR))
    return " ".join(([f"{whole} yr"] if whole else []) + ([f"{rest} mo"] if rest else []))


def rates_tried(rate: Decimal) -> tuple[Decimal | None, Decimal]:
    """A round rate below the answer and one above it, both fractions; none below when the answer is at the floor."""
    pct = WIDE.multiply(rate, HUNDRED)
    step = next((s for up_to, s in TRIED if pct.copy_abs() < up_to), FAR)
    half = WIDE.divide(step, Decimal(2))

    def multiple(n: Decimal, way: str) -> Decimal:
        times = WIDE.divide(n, step).to_integral_value(rounding=way, context=WIDE)
        return WIDE.divide(WIDE.multiply(times, step), HUNDRED)

    low = max(multiple(WIDE.subtract(pct, half), ROUND_FLOOR), LOW)
    return (low if low < rate else None), multiple(WIDE.add(pct, half), ROUND_CEILING)


# ---------- the parts ----------


def _when(s: Solved) -> str:
    """ "today", or the balance's own day when it was read before today."""
    return "today" if s.closing == s.today else f"on {day_label(s.closing.isoformat(), with_year=True)}"


def _lead(s: Solved) -> tuple[Bit, ...]:
    return (
        _say(f"Put the same payments, on the same days, into an account {'losing' if s.rate < 0 else 'paying'} "),
        _strong(f"{rate_words(s.rate)} a year"),
        _say(" and you would have "),
        Bit(fig=Fig(amount=js_round(s.balance), currency=s.ccy), strong=True),
        _say(f" {_when(s)}. That is what {'this one holds' if s.accounts == 1 else 'these accounts hold'}."),
    )


def _estimates(s: Solved) -> tuple[Bit, ...] | None:
    held = [p for p in s.payments if p.estimate]
    if not held:
        return None
    one = len(held) == 1
    who = "Correct" if s.writes else "An admin can correct"
    where = "the page" if s.accounts == 1 else f"the account{APOSTROPHE}s page"
    fix = f"{who} {'it' if one else 'them'} on {where}"
    if one:
        day = day_label(held[0].day.isoformat(), with_year=True)
        return (
            Bit(fig=paid_fig(held[0].amount, s.ccy)),
            _say(f" on {day} is an estimate. {fix} and the rate follows."),
        )
    return (_say(f"{len(held)} payments are estimates. {fix} and the rate follows."),)


def _went_in(s: Solved) -> list[Bit]:
    there = sum_of([p.amount for p in s.payments if p.is_value])
    ins = sum(1 for p in s.payments if p.amount > 0 and not p.is_value)
    outs = sum(1 for p in s.payments if p.amount < 0)
    text: list[Bit] = []
    if there > 0:
        text = [Bit(fig=paid_fig(there, s.ccy), strong=True), _say(" there at the start. ")]
    if ins > 0 or not text:
        text += [
            Bit(fig=paid_fig(WIDE.subtract(s.put_in, there), s.ccy), strong=True),
            _say(" in, in one payment. " if ins == 1 else f" in, over {ins} payments. "),
        ]
    if outs == 0:
        text.append(_say("Nothing came out."))
    else:
        times = "once" if outs == 1 else ("twice" if outs == TWICE else f"{outs} times")
        text += [Bit(fig=paid_fig(s.taken_out, s.ccy), strong=True), _say(f" withdrawn, {times}")]
        if s.fees == s.taken_out:
            text.append(_say(", all of it fees."))
        elif s.fees > 0:
            text += [_say(", "), Bit(fig=paid_fig(s.fees, s.ccy), strong=True), _say(" of it fees.")]
        else:
            text.append(_say("."))
    return text


def _places(n: Decimal, places: int) -> Decimal:
    return n.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP, context=WIDE)


def _plain(n: Decimal) -> str:
    """A number as it is written on a line, with no zeros after its last digit."""
    text = f"{n:f}"
    return text.rstrip("0").rstrip(".") if "." in text else text


class _Digits(NamedTuple):
    """The lines of an example as they are written."""

    rate: Decimal
    years: Decimal
    growth: Decimal


def _digits(s: Solved, p: Paid, worth: Callable[[Decimal], Decimal]) -> _Digits:
    """The fewest digits at which the written rate and years give the written growth, and the written growth the written
    worth."""
    years = s.years(p)
    growth = WIDE.power(WIDE.add(ONE, s.rate), years)
    paid = _pence(p.amount.copy_abs())
    out = _Digits(s.rate, years, growth)
    for more, extra in ((m, e) for m in range(MORE_PLACES) for e in range(m + 1)):
        rate, held = _places(s.rate, 4 + extra), _places(years, 2 + more - extra)
        again = WIDE.power(WIDE.add(ONE, rate), held)
        for g in GROWTH_PLACES:
            out = _Digits(rate, held, _places(again, g))
            if out.growth != _places(growth, g):
                break  # more digits only move them further apart: the rate and the years need more
            if worth(WIDE.multiply(paid, out.growth)) == worth(WIDE.multiply(paid, growth)):
                return out
    return out


def _example(s: Solved, name: str, p: Paid) -> WorkingExample:
    paid = _pence(p.amount.copy_abs())
    worth = js_round if paid >= HUNDREDS else _pence
    lines = _digits(s, p, worth)
    came = worth(WIDE.multiply(paid, lines.growth))
    moved = WIDE.subtract(came, paid)
    share = WIDE.divide(min(paid, came), max(paid, came))
    days = (s.closing - p.day).days
    return WorkingExample(
        name=name,
        way=p.way,
        label=ITS_VALUE if p.is_value else NAMED[p.way],
        paid=paid_fig(paid, s.ccy),
        on=day_label(p.day.isoformat(), with_year=True),
        whose=p.what if s.accounts > 1 else None,
        years=_plain(lines.years),
        counted=f"{days:,} day{'' if days == 1 else 's'} \u00f7 365.25",
        sign=MINUS if lines.rate < 0 else "+",
        rate=_plain(lines.rate.copy_abs()),
        growth=_plain(lines.growth),
        worth=paid_fig(came, s.ccy),
        kept=places_pct(WIDE.multiply(share, HUNDRED), 1),
        change=None if moved == 0 else paid_fig(moved.copy_abs(), s.ccy),
        up=moved > 0,
        note=None if p.amount > 0 else COMES_OFF,
    )


def _examples(s: Solved) -> tuple[WorkingExample, ...]:
    """The first payment, the largest withdrawn and the newest, each once."""
    first, newest = s.payments[0], s.payments[-1]
    out = [p for p in s.payments if p.way == "out"] or [p for p in s.payments if p.way == "fee"]
    taken = min(out, key=lambda p: p.amount) if out else None
    picked = [("First", first)]
    if taken is not None and taken is not first:
        picked.append(("Fee" if taken.way == "fee" else "Withdrawn", taken))
    if newest is not first and newest is not taken:
        picked.append(("Newest", newest))
    return tuple(_example(s, name, p) for name, p in picked)


def _how_long(s: Solved) -> WorkingStep:
    """The plain gain beside how long the money was in, and which way that moves the yearly rate, said only when it did
    move that way by as much as the two figures show."""
    put_in = s.put_in
    total = WIDE.divide(WIDE.subtract(WIDE.add(s.balance, s.taken_out), put_in), put_in)
    average = WIDE.divide(sum_of([WIDE.multiply(p.amount, s.years(p)) for p in s.payments]), put_in)
    word = "loss" if total < 0 else "gain"
    same_way = (total < 0) == (s.rate < 0)
    plain, yearly = (WIDE.multiply(n, HUNDRED).copy_abs().quantize(TENTH, ROUND_HALF_UP, WIDE) for n in (total, s.rate))
    smaller = same_way and average >= 1 and yearly < plain
    bigger = same_way and average < 1 and yearly > plain
    one = MONEY_WORDS[s.ccy][1]
    if smaller:
        so = f", so one year{APOSTROPHE}s share of it is smaller."
    elif bigger:
        so = f", so the {word} for a full year is bigger."
    else:
        so = f". The yearly rate counts each {one} for the time it was in."
    return WorkingStep(
        title=f"{'How it compares with' if yearly == plain else 'Why it is not'} the plain {word}",
        text=(
            _say(f"{plain}% is the whole {word} so far. The average {one} "),
            _say(f"{'has been' if s.closing == s.today else 'had been'} in for {'only ' if bigger else ''}"),
            _strong(span_words(average)),
            _say(so),
        ),
    )


def _tries(s: Solved) -> tuple[WorkingTry, ...]:
    """What the payments come to at each rate tried, against the balance. Whole pounds, or to the penny when a miss is
    too small to show in them; a bar starts at nothing, so the lengths compare truly."""
    low, high = rates_tried(s.rate)
    tried = [(r, s.balance if r == s.rate else s.comes_to(r)) for r in (low, s.rate, high) if r is not None]
    top = max(v for _, v in tried)
    whole = all(r == s.rate or js_round(v) != js_round(s.balance) for r, v in tried)
    shown = js_round if whole else _pence
    out: list[WorkingTry] = []
    for r, v in tried:
        text = places_pct(WIDE.multiply(r, HUNDRED), 0)
        fig = Fig(amount=shown(v).copy_abs(), currency=s.ccy, pre=MINUS if shown(v) < 0 else None)
        bar = places_pct(WIDE.multiply(clamp_share(v, top), HUNDRED), 1)
        if r == s.rate:
            rate = f"{MINUS if r < 0 else ''}{rate_words(r)}"
            out.append(WorkingTry(rate=rate, fig=fig, bar=bar, note=_say("matches"), hidden="matches", fits=True))
            continue
        off = WIDE.subtract(shown(v), shown(s.balance))
        miss = Fig(amount=off.copy_abs(), currency=s.ccy, post=" short" if off < 0 else " over")
        out.append(
            WorkingTry(rate=text, fig=fig, bar=bar, note=Bit(fig=miss), hidden="too low" if r < s.rate else "too high")
        )
    return tuple(out)


def _payments(s: Solved) -> tuple[WorkingPayments, str]:
    """Every payment, oldest first, and the total they come to; then the foot, which owns up to the rounding."""
    n, today = len(s.payments), s.closing == s.today
    rows = tuple(
        WorkingPayment(
            day=day_label(p.day.isoformat(), with_year=True),
            way=p.way,
            what=p.what,
            estimate=p.estimate,
            span=span_words(s.years(p)),
            paid=paid_fig(p.amount, s.ccy),
            worth=paid_fig(s.grown(p, s.rate), s.ccy),
            source=p.source,
        )
        for p in s.payments
    )
    added = sum_of([_pence(s.grown(p, s.rate)) for p in s.payments])
    one, few = SMALL_MONEY[s.ccy]
    foot = (
        FOOT
        if added == _pence(s.balance)
        else f"{FOOT} Each line is rounded to the {one}, so adding them by hand can differ by {few}."
    )
    label = "Check it: the one payment" if n == 1 else f"Check it: all {n} payments"
    return (
        WorkingPayments(
            label=label,
            heads=("Date", "Paid", "Time in", "Worth today" if today else "Worth then"),
            rows=rows,
            total=WorkingTotal(
                label="Together",
                paid=paid_fig(WIDE.subtract(s.put_in, s.taken_out), s.ccy),
                worth=paid_fig(s.balance, s.ccy),
            ),
        ),
        foot,
    )


def steps_working(s: Solved) -> XirrWorking:
    """How a solved XIRR was reached: what it means, the four steps, and every payment."""
    payments, foot = _payments(s)
    balance = f"today{APOSTROPHE}s balance" if s.closing == s.today else "the balance"
    n, today = len(s.payments), s.closing == s.today
    formula = WorkingStep(
        title="The formula",
        text=(_say("Each payment grows by the rate for every year it was in."),),
        formula=WorkingFormula(worth="Worth today" if today else "Worth then", down=s.rate < 0),
    )
    worked = WorkingStep(title="Worked out on one payment", text=(), examples=_examples(s))
    they, do = ("it comes", "it does") if n == 1 else ("they come", "they do")
    fits = WorkingStep(
        title="The one rate that fits" if n == 1 else f"The same for all {n}, added up",
        text=(
            *_went_in(s),
            _say(f" The XIRR is the one rate at which {they} to {balance}. The engine tries rates until {do}."),
        ),
        estimate=_estimates(s),
        tries=_tries(s),
    )
    return XirrWorking(
        title=f"XIRR: how {MINUS if s.rate < 0 else ''}{rate_words(s.rate)} a year is worked out",
        lead=_lead(s),
        steps=(formula, worked, fits, _how_long(s)),
        payments=payments,
        note=foot,
    )

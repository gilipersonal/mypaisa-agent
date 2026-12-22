"""An investment account (MA-459, docs/backend/investments-design.md §§1 to 3): what its ledger says, and the sections
of its sheet: the curve, its returns, every payment and balance by date, and what is inside it.

**What counts.** The figures stand at the account's last balance. Every payment made by that balance's day counts,
whatever order it was recorded in; one made after it is listed, left out of every figure, and named in the foot. Put in
is the sum of the counted payments where there is any, else the total the record gives (`invested`), else not known.
Gain is the balance, plus what was taken out, less what was put in, and its percentage is of what was put in.

**No amount in a string.** A sentence that needs one is made of `Bit`s, and units are a `Secret`, so masking the figures
masks the sheet (`services/masking.py`); an edit's `current` goes with the pencil it belongs to.

**A pencil** on a payment or a balance names its event, `event.<seq>.amount` and `event.<seq>.day`, and holds the entry
as it stands (`wealth/ledger.py`), exactly, as a correction sends it. A run of payments has none.

It imports neither the page's composer nor the sheets', which both call it. Every sum is in `WIDE`. Pure."""

from collections.abc import Mapping, Sequence
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    CurveMark,
    CurveSection,
    History,
    HistoryRow,
    InsidePart,
    InsideSection,
    LedgerBalances,
    LedgerEdits,
    LedgerPayments,
    LedgerRow,
    LedgerSection,
    ReturnCell,
    ReturnsSection,
    Secret,
    SheetSection,
    SingleSection,
    WentInRow,
    WentInSection,
)
from mypaisa_agent.domain.assets import AssetFigures, Bit, PaymentWay, RowSource, XirrChip
from mypaisa_agent.domain.home import Holding, Reader
from mypaisa_agent.domain.inside import Part, read_inside
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import RecordEdit
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event
from mypaisa_agent.wealth.curve import (
    DOWN,
    TWO_BALANCES,
    UP,
    Curve,
    Dot,
    Told,
    amount,
    curve_section,
    gain_fig,
    gain_pct,
    whole,
    words,
)
from mypaisa_agent.wealth.deposits import months_from
from mypaisa_agent.wealth.folds import first_rows
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, in_head
from mypaisa_agent.wealth.history import history_of_rows
from mypaisa_agent.wealth.ledger import Entry, entries
from mypaisa_agent.wealth.parts import beside_fig, paise_fig
from mypaisa_agent.wealth.returns import MONEY_IN, Growth, counted_flows, moves_of, way_of
from mypaisa_agent.wealth.rounding import WIDE, ZERO, clamp_share, js_round, sum_of
from mypaisa_agent.wealth.rows import money_attr, name_of, text_attr
from mypaisa_agent.wealth.sources import Sources
from mypaisa_agent.wealth.totals import INDIA, amount_of
from mypaisa_agent.wealth.words import COUNTRY_SHORT, day_label, grouped_units, percent_text, places_pct, plural
from mypaisa_agent.wealth.xirr_words import FROM_WORDS, xirr_chip

INVESTED: Final = "invested"
INSIDE: Final = "inside"
TENTH: Final = Decimal("0.1")
RUN_FROM: Final = 3  # equal payments in this many months running are one row
NO_GAIN: Final = "0.0%"
MINUS: Final = "\u2212"  # the board's minus sign

# A payment as an admin's pencil names it.
NAMED: Final[dict[PaymentWay, str]] = {"in": "Payment", "out": "Withdrawal", "fee": "Fee"}

SAVE: Final = "Save writes a correction with its audit row."
BALANCE_NOTE: Final = f"{SAVE} The gain and the return follow it."
PAYMENT_NOTE: Final = f"{SAVE} The balance stays as recorded; the gain and the return follow the payment."
OLD_BALANCE_NOTE: Final = f"{SAVE} The curve and that day's gain follow it."
PUT_IN_NOTE: Final = f"{SAVE} The gain and its percentage follow it."

JOIN_LINE: Final = "Between them the line is only a join: MyPaisa never fills in a balance it was not given."
WANT_DATES: Final = (
    "For the curve and a real XIRR, send the list of payments and withdrawals with their dates, and any past balances "
    "you have."
)
WANT_BALANCES: Final = "A curve needs at least two balances. Send any past balances you have, each with its day."
ONE_ALONE: Final = "A curve needs at least two balances. A gain or loss needs what was put in."
SEND_BOTH: Final = "Send both in the chat."
ADMIN_SENDS: Final = "An admin can send both in the chat."
NOTHING_INSIDE: Final = (
    "Not on record. A statement that lists the funds or shares fills this in; the balance is counted once either way."
)
ASSUMED: Final = "assumed until the dates are on record"
NOT_EARNED: Final = "assumed, not earned: this account is below what went in"


class Account(NamedTuple):
    """An investment as its ledger reads: its balances, oldest first; its payments in and out by day (`moves`), and the
    ones its figures count (`counted`); and how it grows."""

    holding: Holding
    growth: Growth
    balances: tuple[Entry, ...]
    moves: tuple[Entry, ...]
    counted: tuple[Entry, ...]

    @property
    def ccy(self) -> Currency:
        return self.holding.record.ccy

    @property
    def value(self) -> Decimal:
        return amount_of(self.holding)

    @property
    def as_of(self) -> date:
        return self.holding.state.as_of

    @property
    def paid(self) -> tuple[Entry, ...]:
        """The counted payments in."""
        return tuple(e for e in self.counted if e.type in MONEY_IN)

    @property
    def later(self) -> tuple[Entry, ...]:
        """What moved after the last balance: listed, and counted in nothing."""
        counted = {e.seq for e in self.counted}
        return tuple(e for e in self.moves if e.seq not in counted)

    @property
    def put_in(self) -> Decimal | None:
        """The dated payments where there is any, else the total given, else not known."""
        if self.paid:
            return sum_of([e.amount for e in self.paid])
        given = money_attr(self.holding, INVESTED)
        return given if given is not None and given > 0 else None

    @property
    def taken_out(self) -> Decimal:
        return sum_of([e.amount for e in self.counted if e.type not in MONEY_IN])

    @property
    def fees(self) -> Decimal:
        """The part of what was withdrawn that was fees."""
        return sum_of([e.amount for e in self.counted if e.is_fee])

    @property
    def gain(self) -> Decimal | None:
        """The balance, plus what was taken out, less what was put in; not known without a balance or what went in."""
        put_in = self.put_in
        if put_in is None or not self.balances:
            return None
        return WIDE.subtract(WIDE.add(self.value, self.taken_out), put_in)

    def dot(self, balance: Entry) -> Dot:
        """A balance with what had been paid in and taken out by its day."""
        by = [e for e in self.counted if e.day <= balance.day]
        return Dot(
            balance.day,
            balance.amount,
            sum_of([e.amount for e in by if e.type in MONEY_IN]),
            sum_of([e.amount for e in by if e.type not in MONEY_IN]),
        )


def balances_of(events: Sequence[Event]) -> tuple[Entry, ...]:
    """The record's balances, oldest first, one to a day (`wealth/ledger.py`), so the last is the record's figure. An
    opening of nothing is no balance; it stands only where the record's figure is still it, over older balances."""
    held = sorted((e for e in entries(events) if e.is_balance), key=lambda e: e.day)
    newest = held[-1:]
    kept = [e for e in held if not e.is_empty or [e] == newest]
    return () if all(e.is_empty for e in kept) else tuple(kept)


def read_account(holding: Holding, events: Sequence[Event], growth: Growth) -> Account:
    return Account(
        holding=holding,
        growth=growth,
        balances=balances_of(events),
        moves=tuple(moves_of(events)),
        counted=tuple(counted_flows(holding, events)),
    )


class Gained(NamedTuple):
    """Several accounts' put in, taken out and gain, in one currency, unrounded: over the accounts that say what was put
    in, and no other."""

    put_in: Decimal
    taken_out: Decimal
    fees: Decimal
    gain: Decimal


def gained(held: Sequence[tuple[Account, Decimal]], rates: DayRates, head: Currency) -> Gained | None:
    """What `held` made together, each account at the share of it that counts, in `head`; None when none of them says
    what was put in."""
    known = [(a, w, put, gain) for a, w in held if (put := a.put_in) is not None and (gain := a.gain) is not None]
    if not known:
        return None

    def counts(n: Decimal, a: Account, w: Decimal) -> Decimal:
        return in_head(WIDE.multiply(n, w), a.ccy, head, rates)

    return Gained(
        put_in=sum_of([counts(put, a, w) for a, w, put, _ in known]),
        taken_out=sum_of([counts(a.taken_out, a, w) for a, w, _, _ in known]),
        fees=sum_of([counts(a.fees, a, w) for a, w, _, _ in known]),
        gain=sum_of([counts(gain, a, w) for a, w, _, gain in known]),
    )


# ---------- the sheet ----------


class View(NamedTuple):
    """Who reads the account's sheet, and in which currency beside its own."""

    a: AssetFigures
    reader: Reader
    account: Account
    head: Currency
    sources: Sources | None = None

    @property
    def admin(self) -> bool:
        return self.reader.member.writes

    @property
    def ccy(self) -> Currency:
        return self.account.ccy

    def source(self, e: Entry) -> RowSource | None:
        return None if self.sources is None else self.sources.of(e)

    def beside(self, n: Decimal) -> list[Bit]:
        """The same in the head's currency, when the account is not held in it."""
        fig = beside_fig(n, self.ccy, self.head, self.a.figures.rates)
        return [] if fig is None else [Bit(fig=fig)]


def day_text(day: date) -> str:
    return day_label(day.isoformat(), with_year=True)


def over_line(who: str, holding: Holding) -> str:
    """ "Akash · UK · Harbour Invest": whose, where, and who holds it when the record says."""
    country = COUNTRY_SHORT.get(holding.record.country, holding.record.country)
    return " · ".join(x for x in (who, country, text_attr(holding, "held_with")) if x)


def money_edit(v: View, field: str, label: str, current: Decimal, note: str) -> RecordEdit | None:
    """An admin's pencil on an amount, holding it exactly as it stands."""
    if not v.admin:
        return None
    return RecordEdit(
        record_id=v.account.holding.record.record_id,
        field=field,
        kind="amount",
        label=label,
        current=decimal_text(current),
        lead=CURRENCY_SYMBOL[v.ccy],
        currency=v.ccy,
        note=note,
    )


def balance_edit(v: View) -> RecordEdit | None:
    """The pencil on the balance at the head of the sheet."""
    return money_edit(v, "value", "Balance", v.account.value, BALANCE_NOTE)


def account_sections(v: View) -> tuple[SheetSection, ...]:
    """The sheet above its key details: the curve (or what stands in its place), the returns, every payment and balance
    once there is a payment or a second balance, and what is inside."""
    out: list[SheetSection] = [_lead(v), _returns(v)]
    if v.account.moves or len(v.account.balances) >= TWO_BALANCES:
        out.append(_ledger(v))
    out.append(_inside(v))
    return tuple(out)


def _lead(v: View) -> CurveSection | WentInSection | SingleSection:
    held = len(v.account.balances)
    if held >= TWO_BALANCES:
        return account_curve(v)
    if held == 1 and v.account.put_in is not None:
        return _went_in(v, v.account.put_in)
    sends = SEND_BOTH if v.admin else ADMIN_SENDS
    if held == 0:
        return SingleSection(kind="single", title="No balance on record", text=f"{ONE_ALONE} {sends}")
    day = day_text(v.account.balances[0].day)
    return SingleSection(kind="single", title="One balance on record", text=f"{day}. {ONE_ALONE} {sends}")


def account_curve(v: View) -> CurveSection:
    """The account's own curve: a dot at each balance, and the money in stepping at each day something was paid in or
    taken out. With no payment on record it is the balances alone."""
    a = v.account
    dots = [a.dot(b) for b in a.balances]
    steps: list[tuple[date, Decimal]] = []
    for day in dict.fromkeys(e.day for e in a.counted):
        upto = [e.amount if e.type in MONEY_IN else -e.amount for e in a.counted if e.day <= day]
        steps.append((day, sum_of(upto)))
    dated = bool(a.paid)
    n = len(dots)
    aria = (
        f"The balance{' against the money in' if dated else ''}, at {n} recorded balances from {day_text(dots[0].day)} "
        f"to {day_text(dots[-1].day)}"
    )
    if dated:
        last = dots[-1]
        way = "down" if last.gain < 0 else "up"
        aria += f", {way} {gain_pct(last.gain, last.paid).removeprefix(MINUS)} by the last"
    return curve_section(
        Curve(
            dots=dots,
            steps=steps if dated else [],
            marks=[CurveMark(day=e.day.isoformat(), way=way_of(e)) for e in a.counted],
            ccy=a.ccy,
            today=v.a.figures.today,
            india=a.holding.record.country == INDIA,
        ),
        Told(
            title="Balance against money in" if dated else "Balances on record",
            foot=f"Drawn from the {n} balances on record, a dot at each. {JOIN_LINE}",
            aria=f"{aria}.",
        ),
    )


def _went_in(v: View, put_in: Decimal) -> WentInSection:
    a = v.account
    largest = max(put_in, a.value)
    dated = bool(a.paid)
    ask = f"Send the {'past balances' if dated else 'dated payments and past balances'} for {name_of(a.holding)}"
    return WentInSection(
        kind="went_in",
        title="What went in, and today",
        aside=plural(len(a.paid), "payment") if dated else "no dates yet",
        rows=tuple(
            WentInRow(label=label, fig=whole(n, a.ccy), share=clamp_share(n, largest))
            for label, n in (("Put in", put_in), ("Balance", a.value))
        ),
        text=WANT_BALANCES if dated else WANT_DATES,
        ask=ask if v.admin else None,
    )


# ---------- the returns ----------


def _put_in_cell(v: View) -> ReturnCell:
    a, put_in = v.account, v.account.put_in
    if put_in is None:
        why = "none by the last balance" if a.moves else "no payment sent yet"
        return ReturnCell(id="put_in", label="Put in", text="Not on record", note=(words(why),))
    if a.paid:
        beside, count = v.beside(put_in), plural(len(a.paid), "payment")
        note = (*beside, words(f" · {count}" if beside else count))
        return ReturnCell(id="put_in", label="Put in", fig=whole(put_in, a.ccy), note=note)
    beside = v.beside(put_in)
    return ReturnCell(
        id="put_in",
        label="Put in",
        fig=whole(put_in, a.ccy),
        note=(*beside, words(" · the total, no dates" if beside else "the total, no dates")),
        edit=money_edit(v, INVESTED, "Put in", put_in, PUT_IN_NOTE),
    )


def fees_said(fees: Decimal, out: Decimal, ccy: Currency, sep: str = " · ") -> tuple[Bit, ...]:
    """How much of what was withdrawn was fees, to the penny, so they are never lost in it (MA-468)."""
    if fees <= 0:
        return ()
    if fees == out:
        return (words(f"{sep}all of it fees"),)
    return (words(sep), Bit(fig=paise_fig(fees, ccy)), words(" of it fees"))


def _taken_out_cell(v: View) -> ReturnCell:
    a = v.account
    out = [e for e in a.counted if e.type not in MONEY_IN]
    if out:
        when = f"once, on {day_text(out[0].day)}" if len(out) == 1 else f"{len(out)} times"
        beside = v.beside(a.taken_out)
        return ReturnCell(
            id="taken_out",
            label="Withdrawn",
            fig=whole(a.taken_out, a.ccy),
            note=(
                *beside,
                words(f" · {when}" if beside else when),
                *fees_said(a.fees, a.taken_out, a.ccy),
            ),
        )
    if a.put_in is None:
        return ReturnCell(id="taken_out", label="Withdrawn", text="Not on record")
    said = "no withdrawal on record" if a.paid else "none given"
    return ReturnCell(id="taken_out", label="Withdrawn", text="Nothing", note=(words(said),))


def gain_cell(gain: Decimal | None, put_in: Decimal | None, ccy: Currency, beside: Sequence[Bit] = ()) -> ReturnCell:
    """Gain or Loss, its size and its part of what went in; "Not known" while nothing says what was put in."""
    if gain is None or put_in is None:
        why = "needs what was put in" if put_in is None else "needs a balance"
        return ReturnCell(id="gain", label="Gain or loss", text="Not known", note=(words(why),))
    g = gain_fig(gain, put_in, ccy)
    note = (words("of what went in · "), *beside) if beside else (words("of what went in"),)
    return ReturnCell(id="gain", label=g.word, fig=g.fig, up=g.up, pct=g.pct, note=note)


def _chip(v: View) -> XirrChip | None:
    """The chip under the figure, so it says only how the figure came: "From pay-ins", "Default"."""
    chip = xirr_chip(v.a, v.reader, v.account.holding, v.account.growth, v.sources)
    return None if chip is None else chip.model_copy(update={"text": FROM_WORDS[chip.method]})


def rate_way(rate_pct: Decimal) -> bool | None:
    """Whether a measured rate is a rise or a fall as it is shown, for its colour; an assumed one is neither."""
    shown = rate_pct.quantize(TENTH, rounding=ROUND_HALF_UP, context=WIDE)
    return None if shown.is_zero() else shown > 0


def _xirr_cell(v: View) -> ReturnCell:
    g, a = v.account.growth, v.account
    if g.rate_pct is None:
        one_way = g.solve is not None and g.solve.reason == "one_sided"
        why = "the flows on record all go one way" if one_way else "the flows on record meet at no yearly rate"
        return ReturnCell(id="xirr", label="XIRR", text="Not worked out", note=(words(why),), chip=_chip(v))
    if g.method == "default":
        below = a.gain is not None and js_round(a.gain) < 0
        note = NOT_EARNED if below else ASSUMED
    else:
        note = f"a year, from {plural(len(a.counted), 'payment')}"
    return ReturnCell(
        id="xirr",
        label="XIRR",
        text=places_pct(g.rate_pct, 1),
        up=rate_way(g.rate_pct) if g.method != "default" else None,
        note=(words(note),),
        chip=_chip(v),
    )


def _foot(v: View) -> tuple[tuple[Bit, ...], ...]:
    """What the figures do not say: a total given that differs from the dated payments, and what moved after the last
    balance."""
    a, out = v.account, list[tuple[Bit, ...]]()
    given = money_attr(a.holding, INVESTED)
    dated = sum_of([e.amount for e in a.paid])
    # the difference of the two figures as they are shown, so the sentence adds up; less than one unit is none
    off = WIDE.subtract(js_round(given), js_round(dated)) if a.paid and given is not None else ZERO
    if given is not None and not off.is_zero():
        out.append(
            (
                words("The total given, "),
                amount(given, a.ccy),
                words(", is "),
                amount(off.copy_abs(), a.ccy),
                words(f" {'more' if off > 0 else 'less'} than the dated payments, which are what counts here."),
            )
        )
    after = [
        (sum_of([e.amount for e in a.later if (e.type in MONEY_IN) is way_in]), said)
        for way_in, said in ((True, " paid in"), (False, " withdrawn"))
    ]
    told = [(n, said) for n, said in after if n > 0]
    if told:
        bits: list[Bit] = []
        for n, said in told:
            bits += [*([words(" and ")] if bits else []), amount(n, a.ccy), words(said)]
        verb = "is" if len(a.later) == 1 else "are"
        when = f" on {day_text(a.later[0].day)}" if len(a.later) == 1 else ""
        out.append(
            (
                *bits,
                words(f"{when}, after the last balance of {day_text(a.as_of)}, {verb} listed below and left out here."),
            )
        )
    return tuple(out)


def _paid_bits(e: Entry, a: Account) -> tuple[Bit, ...]:
    return (amount(e.amount, a.ccy),)


def _returns(v: View) -> ReturnsSection:
    a = v.account
    beside = [] if a.gain is None else v.beside(a.gain.copy_abs())
    cells = [_put_in_cell(v), _taken_out_cell(v), gain_cell(a.gain, a.put_in, a.ccy, beside), _xirr_cell(v)]
    if a.paid:
        first, last = a.paid[0], a.paid[-1]
        cells.append(ReturnCell(id="first", label="First payment", text=day_text(first.day), note=_paid_bits(first, a)))
        if last != first:
            cells.append(ReturnCell(id="last", label="Last payment", text=day_text(last.day), note=_paid_bits(last, a)))
    return ReturnsSection(kind="returns", cells=tuple(cells), foot=_foot(v) or None)


# ---------- the payments and balances ----------


def runs_of(moves: Sequence[Entry]) -> list[tuple[Entry, ...]]:
    """The payments, oldest first, with three or more equal ones in as many months running, and nothing between them,
    held together; every other one is alone."""
    chains: list[list[Entry]] = []
    for e in moves:
        last = chains[-1][-1] if chains else None
        follows = (
            last is not None
            and last.type in MONEY_IN
            and e.type in MONEY_IN
            and last.amount == e.amount
            and months_from(last.day.isoformat(), e.day.isoformat()) == 1
        )
        if follows:
            chains[-1].append(e)
        else:
            chains.append([e])
    out: list[tuple[Entry, ...]] = []
    for chain in chains:
        out.extend([tuple(chain)] if len(chain) >= RUN_FROM else [(e,) for e in chain])
    return out


def _edits(v: View, e: Entry, what: str, note: str) -> LedgerEdits | None:
    """An admin's two pencils on one entry: its amount and its day, each as it stands."""
    field = f"event.{e.seq}"
    figure = money_edit(v, f"{field}.amount", f"{what} of {day_text(e.day)}", e.amount, note)
    if figure is None:
        return None
    day = RecordEdit(
        record_id=figure.record_id,
        field=f"{field}.day",
        kind="date",
        label=f"Date of the {what.lower()}",
        current=e.day.isoformat(),
        note=note,
    )
    return LedgerEdits(amount=figure, day=day)


def _payment_row(v: View, e: Entry, title: str) -> LedgerRow:
    paid = e.type in MONEY_IN
    return LedgerRow(
        id=f"event.{e.seq}",
        title=(words(title),),
        note=(words(day_text(e.day)),),
        fig=paise_fig(e.amount, v.ccy, "+" if paid else MINUS),
        way=way_of(e),
        alt=beside_fig(e.amount, v.ccy, v.head, v.a.figures.rates),
        edits=_edits(v, e, NAMED[way_of(e)], PAYMENT_NOTE),
        source=v.source(e),
    )


def _run_row(v: View, run: Sequence[Entry]) -> LedgerRow:
    total = sum_of([e.amount for e in run])
    return LedgerRow(
        id=f"run.{run[0].seq}",
        title=(amount(run[0].amount, v.ccy), words(f" a month, {len(run)} times")),
        note=(words(f"{day_text(run[0].day)} to {day_text(run[-1].day)}"),),
        fig=paise_fig(total, v.ccy, "+"),
        way="in",
        alt=beside_fig(total, v.ccy, v.head, v.a.figures.rates),
    )


def _payments(v: View) -> LedgerPayments | None:
    moves = v.account.moves
    if not moves:
        return None
    runs = runs_of(moves)
    first = next((e.seq for e in moves if e.type in MONEY_IN), None)
    titles: dict[int, str] = {}
    for run in runs:
        for e in run:
            if e.type not in MONEY_IN:
                titles[e.seq] = "Fee, withdrawn" if e.is_fee else "Withdrawn"
            elif len(run) > 1:
                titles[e.seq] = "Monthly payment"
            else:
                titles[e.seq] = "Opening payment" if e.seq == first else "Payment"
    single = {e.seq: _payment_row(v, e, titles[e.seq]) for e in moves}
    folded = [single[r[0].seq] if len(r) == 1 else _run_row(v, r) for r in reversed(runs)]
    short = folded[: first_rows(len(folded))]
    n = len(moves)
    return LedgerPayments(
        label=f"Payments · {n}", runs=tuple(short), history=_history(v, titles) if len(short) < n else None
    )


def _history(v: View, titles: Mapping[int, str]) -> History | None:
    """Every payment, newest first, by calendar year, each with its mark and an admin's pencils (MA-464)."""
    moves = list(reversed(v.account.moves))
    by_id = {f"event.{e.seq}": e for e in moves}

    def said(rows: Sequence[HistoryRow]) -> tuple[Bit, ...]:
        return in_and_out([by_id[r.id] for r in rows], v.ccy)

    n = plural(len(moves), "payment")
    return history_of_rows(
        [
            HistoryRow(
                id=f"event.{e.seq}",
                day=day_label(e.day.isoformat()),
                on=day_text(e.day),
                what=titles[e.seq],
                fig=paise_fig(e.amount, v.ccy, "+" if e.type in MONEY_IN else MINUS),
                way=way_of(e),
                source=v.source(e),
                edits=_edits(v, e, NAMED[way_of(e)], PAYMENT_NOTE),
            )
            for e in moves
        ],
        open_label=f"Show all {n}",
        title="Every payment",
        sub=(words(f"{n}: "), *in_and_out(moves, v.ccy)),
        said=said,
        foot=() if v.sources is None else v.sources.foot(moves),
    )


def in_and_out(moves: Sequence[Entry], ccy: Currency) -> tuple[Bit, ...]:
    """ "£1,200 in, £300 withdrawn, £12.50 of it fees", each left out at nothing."""
    put = sum_of([e.amount for e in moves if e.type in MONEY_IN])
    out = sum_of([e.amount for e in moves if e.type not in MONEY_IN])
    said = [amount(put, ccy), words(" in")] if put > 0 else []
    if out > 0:
        said += [*([words(", ")] if said else []), amount(out, ccy), words(" withdrawn")]
        said += fees_said(sum_of([e.amount for e in moves if e.is_fee]), out, ccy, ", ")
    return tuple(said)


def _balance_row(v: View, e: Entry) -> LedgerRow:
    dot = v.account.dot(e)
    known = dot.paid > 0
    newest = e == v.account.balances[-1]
    return LedgerRow(
        id=f"event.{e.seq}",
        title=(words(day_text(e.day)),),
        note=(amount(dot.net, v.ccy), words(" in by then")) if known else (),
        fig=paise_fig(e.amount, v.ccy),
        gain=gain_fig(dot.gain, None, v.ccy) if known else None,
        edits=_edits(v, e, "Balance", BALANCE_NOTE if newest else OLD_BALANCE_NOTE),
        source=v.source(e),
        under=str(e.day.year),
    )


def _ledger(v: View) -> LedgerSection:
    rows = tuple(_balance_row(v, e) for e in reversed(v.account.balances))
    n = len(rows)
    return LedgerSection(
        kind="ledger",
        title="Payments and balances",
        aside="newest first",
        payments=_payments(v),
        balances=LedgerBalances(
            label=f"Balances · {n}",
            first=first_rows(n),
            rows=rows,
            more=f"Show all {n} balances" if n > first_rows(n) else None,
        ),
    )


# ---------- what is inside ----------


def _part_row(part: Part, balance: Decimal, ccy: Currency) -> InsidePart:
    shared = part.value is not None and balance > 0
    value = part.value if part.value is not None else ZERO
    return InsidePart(
        name=part.name,
        fig=None if part.value is None else whole(part.value, ccy),
        units=None if part.units is None else Secret(text=grouped_units(part.units)),
        share=clamp_share(value, balance) if shared else None,
        share_text=percent_text(value, balance) if shared else None,
    )


def _inside(v: View) -> InsideSection:
    """The account's parts, each beside its part of the balance, and whether they add up to it. Where they do not, or
    were read on another day, the foot says their day."""
    a, title = v.account, "Inside this account"
    held = text_attr(a.holding, INSIDE)
    if held is None:
        return InsideSection(kind="inside", title=title, rows=(), empty=NOTHING_INSIDE)
    parts = read_inside(held)
    read_on = a.holding.state.attrs_as_of.get(INSIDE, a.holding.state.opened_on)
    valued = [p.value for p in parts if p.value is not None]
    count = plural(len(parts), "part")
    off = WIDE.subtract(js_round(sum_of(valued)), js_round(a.value))  # as both are shown, so the sentence adds up
    adds_up = len(valued) == len(parts) and off.is_zero()
    foot: tuple[Bit, ...] | None = None
    if len(valued) == len(parts) and not adds_up:
        foot = (
            words(f"As read on {day_text(read_on)}. The parts come to "),
            amount(sum_of(valued), a.ccy),
            words(", "),
            amount(off.copy_abs(), a.ccy),
            words(f" {'more' if off > 0 else 'less'} than the balance."),
        )
    elif not adds_up or read_on != a.as_of:
        foot = (words(f"As read on {day_text(read_on)}."),)
    return InsideSection(
        kind="inside",
        title=title,
        aside=f"{count}, adding up to the balance" if adds_up else count,
        rows=tuple(_part_row(p, a.value, a.ccy) for p in parts),
        foot=foot,
    )


# ---------- the kind line ----------


def arrow_pct(gain: Decimal, put_in: Decimal) -> str:
    """The kind line's gain: "▲ 11.5%", "▼ 4.0%"; "0.0%" for none."""
    pct = gain_pct(gain, put_in)
    return pct if pct == NO_GAIN else f"{DOWN if gain < 0 else UP}{pct.removeprefix(MINUS)}"


def accounts_line(n: int, every: bool, made: Gained | None) -> str:  # noqa: FBT001 - whether every one is an account
    """The Investments kind's line once an account is held: "6 accounts · ▲ 11.5%"; "investments" where a fund or a
    share is among them."""
    count = plural(n, "account" if every else "investment")
    return count if made is None else f"{count} · {arrow_pct(made.gain, made.put_in)}"

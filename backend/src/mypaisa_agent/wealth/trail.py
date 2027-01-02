"""The money trail (MA-469, option 1c, Arun's pick of 22 Dec 2026; board Web v5 · Visual assets 1c): one picture for
an investment or a deposit, for either kind and for the two together. What was put in, less what was withdrawn and the
fees, plus what rose, less what fell, is what is there now.

**Investments and deposits only** (Arun, 22 Dec 2026: "the put in put out is only there for investments. and
deposits property won't have it. Cash also won't have it."): `takes_money`. A pension is neither,
so it has none. What a home rose or fell by since its price still shows, in its row and in its kind's bar; a pension's
row shows what it grew by as an amount, never as a part of what went in (MA-471, `wealth/pension.py`).

**Only what the record holds.** What went in is, for an investment account, its dated payments or the total it gives
(`wealth/accounts.py`); for any other record, the total or the principal it gives, else the dated payments its XIRR
solves. A record that says none of these has no trail (`read_moved` is None): on the page its whole value stands apart
as `rest`, "no gain on record", and is never called a rise.

**It adds up.** A record's steps add up to its value exactly. A kind's, in the page's currency, are rounded and add up
to the kind's total as the list shows it (`settle`), and the page's are the kinds' own sums, so they add up to the
page's.

A fee is money withdrawn like any other and still named for what it was (MA-468). An MIS pays its interest out, so its
payouts are both a rise and money withdrawn, and the principal stays. A home's rises and falls are counted between each
two of its valuations.

No amount is in a string (`services/masking.py`). Every sum is in `WIDE`. Pure."""

from collections.abc import Callable, Mapping, Sequence
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.assets import Change, KindTrail, RowGain, RowPic, Trail, TrailPart, TrailStep, TrailWay
from mypaisa_agent.domain.home import Holding, HouseholdFigures
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Event
from mypaisa_agent.wealth.accounts import read_account
from mypaisa_agent.wealth.changes import PAID_FOR_IT, PUT_IN, of_pension, of_record, of_some
from mypaisa_agent.wealth.curve import amount, gain_pct, whole, words
from mypaisa_agent.wealth.deposits import payout_days
from mypaisa_agent.wealth.own_owe import ring_class
from mypaisa_agent.wealth.pension import read_pension
from mypaisa_agent.wealth.record_words import ACCOUNT_KINDS, BEING_BUILT, LINKED_BY_ID
from mypaisa_agent.wealth.returns import Growth, counted_flows, way_of
from mypaisa_agent.wealth.rounding import WIDE, ZERO, clamp_share, js_round, sum_of
from mypaisa_agent.wealth.rows import is_pension, money_attr, number_attr, pays_income, text_attr
from mypaisa_agent.wealth.tags import POLICIES, PROPERTY, ran_until
from mypaisa_agent.wealth.totals import amount_of
from mypaisa_agent.wealth.valuations import dated_valuations
from mypaisa_agent.wealth.words import CENTS, day_of

HUNDRED: Final = Decimal(100)
MONTHS_A_YEAR: Final = Decimal(12)
ORDER: Final[tuple[TrailWay, ...]] = ("in", "out", "fee", "up", "down", "rest")
# the steps that add to what is there now; the others take from it
ADDS: Final[frozenset[TrailWay]] = frozenset({"in", "up", "rest"})
MIS: Final = "mis"
TAKES_MONEY: Final = frozenset({"investments", "deposits"})  # the kinds money is put into and taken out of
CASH: Final = frozenset({"cash", "savings_account", "current_account", "rent_deposit"})
TWO_BALANCES: Final = 2
POINTS_SHOWN: Final = 24  # a small picture's line needs no more points than this

LABELS: Final[Mapping[TrailWay, str]] = {
    "in": "Put in",
    "out": "Withdrawn",
    "fee": "Fees",
    "up": "Rose",
    "down": "Fell",
    "rest": "Not known",
    "now": "Now",
}
NAMES: Final[Mapping[TrailWay, str]] = {**LABELS, "out": "Withdrawn to you", "rest": "No gain on record"}
PAGE_NOTES: Final[Mapping[TrailWay, str]] = {
    "in": "every payment on record",
    "out": "to you, payouts included",
    "fee": "taken by the accounts, counted as withdrawn",
    "up": "gains and interest",
    "down": "losses",
    "rest": "what went in is not on record for these",
    "now": "what is left after all of it",
}


# ---------- one record ----------


def takes_money(holding: Holding) -> bool:
    """Whether the record has a money trail: an investment or a deposit, never a home, a pension or cash."""
    return ring_class(holding) in TAKES_MONEY


class Moved(NamedTuple):
    """What a record's money did, in its own currency, each amount to its pence and none below nothing: `put_in` less
    `out`, `fee` and `down`, plus `up`, is `value`. `path` is a home's price and each valuation since."""

    put_in: Decimal
    out: Decimal
    fee: Decimal
    up: Decimal
    down: Decimal
    value: Decimal
    path: tuple[Decimal, ...] = ()

    @property
    def gain(self) -> Decimal:
        return WIDE.subtract(self.up, self.down)

    @property
    def left(self) -> Decimal:
        """What has been withdrawn, the fees with it."""
        return WIDE.add(self.out, self.fee)

    @property
    def ways(self) -> dict[TrailWay, Decimal]:
        return {"in": self.put_in, "out": self.out, "fee": self.fee, "up": self.up, "down": self.down}


def shown_value(value: Decimal) -> Decimal:
    """A value as the trail counts it: to its pence as recorded, or whole, as the sheet's head shows it, when it was
    worked out and has more places than that."""
    held = value.quantize(CENTS, context=WIDE)
    return held if held == value else js_round(value)


def _net(put_in: Decimal, out: Decimal, fee: Decimal, value: Decimal) -> Moved:
    """One rise or one fall: what is there now and what left, less what went in."""
    gain = WIDE.subtract(sum_of([value, out, fee]), put_in)
    return Moved(put_in, out, fee, max(gain, ZERO), max(-gain, ZERO), value)


def _stepped(path: Sequence[Decimal]) -> Moved:
    """A home: each rise and each fall between two of its figures, its price first and its value last."""
    changes = [WIDE.subtract(path[i], path[i - 1]) for i in range(1, len(path))]
    ups = sum_of([c for c in changes if c > 0])
    downs = sum_of([-c for c in changes if c < 0])
    return Moved(path[0], ZERO, ZERO, ups, downs, path[-1], tuple(path))


def moved_at(m: Moved, value: Decimal) -> Moved:
    """The same record were it worth `value` now: what went in and what left stay as they are."""
    return _stepped((*m.path[:-1], value)) if m.path else _net(m.put_in, m.out, m.fee, value)


class Payouts(NamedTuple):
    """A deposit that pays its interest out: what each payout is, and the days of those paid by today."""

    each: Decimal
    paid: tuple[str, ...]
    total: int


def payouts_of(holding: Holding, today: str) -> Payouts | None:
    """An MIS's payouts, or any deposit's that names its monthly payout, as its sheet works them out; None for a
    deposit that pays none out, or that does not say when it opened and matures."""
    opened, matures = text_attr(holding, "opened"), text_attr(holding, "maturity_date")
    each = money_attr(holding, "monthly_payout")
    principal, rate = money_attr(holding, "principal"), number_attr(holding, "rate")
    if each is None and holding.record.kind == MIS and principal is not None and rate is not None:
        each = WIDE.divide(WIDE.multiply(principal, rate), WIDE.multiply(HUNDRED, MONTHS_A_YEAR))
    if each is None or opened is None or matures is None:
        return None
    days = payout_days(opened, matures)
    return Payouts(each, tuple(d for d in days if d <= today), len(days))


def home_path(holding: Holding, events: Sequence[Event]) -> tuple[Decimal, ...] | None:
    """A home's price and each figure recorded after it, the last its value now; None with no price."""
    price = money_attr(holding, "bought_for")
    if price is None:
        return None
    bought = text_attr(holding, "bought_on")
    start = day_of(bought) if bought else None
    since = [
        v.amount for v in dated_valuations(holding, events) if v.day is not None and (start is None or v.day > start)
    ]
    return (price, *since[:-1], shown_value(amount_of(holding)))


def read_moved(holding: Holding, events: Sequence[Event], growth: Growth, today: str) -> Moved | None:
    """What the record's money did, or None when it does not say what went in. A pension's is over the widest stretch
    whose payments are on record (`wealth/pension.py`, MA-471), what was there at its start counted as put in."""
    if is_pension(holding):
        return _pension_moved(holding, events)
    value = shown_value(amount_of(holding))
    if holding.record.kind in ACCOUNT_KINDS:
        account = read_account(holding, events, growth)
        if account.put_in is None or account.gain is None:
            return None
        return _net(account.put_in, WIDE.subtract(account.taken_out, account.fees), account.fees, value)
    moves = counted_flows(holding, events)
    by = {way: sum_of([e.amount for e in moves if way_of(e) == way]) for way in ("in", "out", "fee")}
    path = home_path(holding, events)
    if path is not None:
        return _net(WIDE.add(path[0], by["in"]), by["out"], by["fee"], value) if moves else _stepped(path)
    put = next((n for f in ("invested", "principal") if (n := money_attr(holding, f)) is not None), None)
    payouts = payouts_of(holding, ran_until(holding, events, today))
    if payouts is not None and put is not None:
        by["out"] = WIDE.multiply(payouts.each, Decimal(len(payouts.paid))).quantize(CENTS, context=WIDE)
        return _net(put, by["out"], ZERO, value)
    if put is None and growth.method == "xirr" and by["in"] > 0:
        put = by["in"]
    pays_out = payouts is not None or holding.record.kind == MIS  # and does not say what went in, or since when
    return None if put is None or pays_out else _net(put, by["out"], by["fee"], value)


def _pension_moved(holding: Holding, events: Sequence[Event]) -> Moved | None:
    grown = read_pension(holding, events).grown()
    if grown is None:
        return None
    base, paid = js_round(grown.base), js_round(grown.paid)
    return _net(WIDE.add(base, max(paid, ZERO)), max(-paid, ZERO), ZERO, js_round(grown.value))


def amount_gain(m: Moved | None, ccy: Currency, part: Decimal) -> RowGain | None:
    """What a pension grew by, an amount at the view's `part` of it: "▲ £4,016"; None as `row_gain`'s (MA-471)."""
    gain = ZERO if m is None else js_round(WIDE.multiply(m.gain, part))
    return None if gain.is_zero() else RowGain(up=gain > 0, fig=Fig(amount=gain.copy_abs(), currency=ccy))


def row_gain(m: Moved | None) -> RowGain | None:
    """What a record gained of what went in, "▲ 12.4%"; None when it is not known, or came to nothing."""
    if m is None or m.put_in <= 0 or js_round(m.gain).is_zero():
        return None
    return RowGain(up=m.gain > 0, pct=gain_pct(m.gain.copy_abs(), m.put_in))


def row_change(holding: Holding, m: Moved | None, part: Decimal) -> Change | None:
    """The same gain with its amount, at the view's `part` of the record, and how big it is (MA-492); a pension's an
    amount alone, as `amount_gain`'s."""
    if m is None:
        return None
    gain, ccy = WIDE.multiply(m.gain, part), holding.record.ccy
    if is_pension(holding):
        return of_pension(gain, ccy)
    at_its_price = ring_class(holding) == PROPERTY and m.put_in == money_attr(holding, "bought_for")
    put = PAID_FOR_IT if at_its_price else PUT_IN
    return of_record(gain, WIDE.multiply(m.put_in, part), WIDE.multiply(m.left, part), ccy, put=put)


# ---------- a record's small picture ----------


def loan_against(h: HouseholdFigures, record_id: str) -> Holding | None:
    """The first open debt drawn against the record, or one the board links to it by id (S9)."""
    by_id = LINKED_BY_ID.get(record_id, ())
    return next(
        (
            d
            for d in h.holdings
            if d.spec.side is Side.DEBT and (record_id in linked_ids(d) or d.record.record_id in by_id)
        ),
        None,
    )


def linked_ids(holding: Holding) -> list[str]:
    """The records a debt is drawn against, from its `linked` text: ids split at commas (`linkedIds`)."""
    return [x.strip() for x in (text_attr(holding, "linked") or "").split(",") if x.strip()]


def _loan_beside(h: HouseholdFigures, home: Holding) -> Holding | None:
    """The loan a home was bought with, where it is kept in the home's own money and so can be set against it."""
    loan = loan_against(h, home.record.record_id)
    return loan if loan is not None and loan.record.ccy == home.record.ccy else None


def drawn_of(h: HouseholdFigures, holding: Holding) -> Decimal | None:
    """How much of its loan a home still being built has drawn, 0 to 1, which is how far its walls stand in a list, on
    its island and among Home's largest (MA-503, MA-504). Nothing where no loan, or no limit, is on record to say;
    None for anything that is not being built."""
    if holding.record.kind not in BEING_BUILT:
        return None
    loan = _loan_beside(h, holding)
    limit = None if loan is None else money_attr(loan, "sanctioned")
    return clamp_share(amount_of(loan), limit) if loan is not None and limit else ZERO


def row_pic(h: HouseholdFigures, holding: Holding, events: Sequence[Event], growth: Growth, m: Moved | None) -> RowPic:  # noqa: PLR0911 - one return per picture
    """What the record is, drawn small, from what is on record alone: a kind with no picture of its own, or with only
    its one figure, is a box with a gap round it."""
    kind, value = holding.record.kind, amount_of(holding)
    if (drawn := drawn_of(h, holding)) is not None:
        return RowPic(kind="floors", share=drawn)
    if kind == "property":
        loan = _loan_beside(h, holding)
        return RowPic(kind="house", share=clamp_share(ZERO if loan is None else amount_of(loan), value))
    if kind in ACCOUNT_KINDS:
        return _account_pic(holding, events, growth, m)
    today = h.today.isoformat()
    if (payouts := payouts_of(holding, today)) is not None and payouts.total:
        return RowPic(kind="months", share=clamp_share(Decimal(len(payouts.paid)), Decimal(payouts.total)))
    if number_attr(holding, "unlocks_at") is not None:
        return _pension_pic(holding, events)
    if kind in CASH:
        return RowPic(kind="cash")
    if kind in POLICIES:
        return RowPic(kind="policy")
    opened, matures = text_attr(holding, "opened"), text_attr(holding, "maturity_date")
    if opened and matures and opened < matures:
        gone, term = (day_of(today) - day_of(opened)).days, (day_of(matures) - day_of(opened)).days
        return RowPic(kind="steps", share=clamp_share(Decimal(gone), Decimal(term)), up=m is not None and m.gain > 0)
    if m is not None and (m.put_in > 0 or m.value > 0):
        return RowPic(kind="block", share=_kept_of(m), up=m.gain >= 0)
    return RowPic(kind="one")


def _thinned(amounts: Sequence[Decimal]) -> Sequence[Decimal]:
    """Amounts, oldest first, as many as a small line needs, the newest always among them."""
    step = -(-len(amounts) // POINTS_SHOWN)
    return amounts[::-1][::step][::-1]


def _pension_pic(holding: Holding, events: Sequence[Event]) -> RowPic:
    """A pension's values as a small line, or its arch with only one; one that pays an income has a step (MA-471)."""
    if pays_income(holding):
        return RowPic(kind="income")
    shown = _thinned([v.amount for v in read_pension(holding, events).values])
    top = max(shown, default=ZERO)
    if len(shown) < TWO_BALANCES or top <= 0:
        return RowPic(kind="pension")
    return RowPic(kind="pension", points=tuple(clamp_share(n, top) for n in shown))


def _account_pic(holding: Holding, events: Sequence[Event], growth: Growth, m: Moved | None) -> RowPic:
    balances = [b.amount for b in read_account(holding, events, growth).balances]
    if len(balances) < TWO_BALANCES:
        return RowPic(kind="one") if m is None else RowPic(kind="block", share=_kept_of(m), up=m.gain >= 0)
    shown = _thinned(balances)
    top = max(shown)
    if top <= 0:
        return RowPic(kind="one")
    base = None if m is None else clamp_share(WIDE.subtract(m.put_in, m.out + m.fee), top)
    points = tuple(clamp_share(b, top) for b in shown)
    return RowPic(kind="account", up=m is None or m.gain >= 0, points=points, base=base)


def _kept_of(m: Moved) -> Decimal:
    """The solid part of a block: what is left of what went in, of what is there now; for a loss, the other way
    round."""
    less, more = sorted((WIDE.subtract(m.put_in, m.out + m.fee), m.value))
    return clamp_share(less, more)


# ---------- a kind, and the page ----------


class Counted(NamedTuple):
    """A record as the view counts it: its value in the page's currency, unrounded, and each way at the same share of
    it; all of it `rest` when what went in is not on record."""

    shown: Decimal
    ways: dict[TrailWay, Decimal]


def counted(m: Moved | None, shown: Decimal, share: Callable[[Decimal], Decimal]) -> Counted:
    """`shown` is the record's value as the list counts it, and `share` takes an amount of its own to the same: the
    view's part of it, in the page's currency."""
    if m is None:
        return Counted(shown, {"rest": shown})
    ways: dict[TrailWay, Decimal] = {way: share(n) for way, n in m.ways.items()}
    return Counted(shown, ways)


def parts_of(c: Counted, head: Currency) -> tuple[TrailPart, ...]:
    """The record's part of each step it is in, as its row under the step shows it."""
    return tuple(
        TrailPart(way=way, fig=whole(c.ways[way], head)) for way in ORDER if js_round(c.ways.get(way, ZERO)) > 0
    )


def _signed(way: TrailWay, n: Decimal) -> Decimal:
    return n if way in ADDS else -n


def settle(items: Sequence[Counted], total: Decimal) -> dict[TrailWay, Decimal]:
    """A kind's steps, each a whole amount, adding up to `total`, the kind's own figure in the list: each is rounded,
    and what rounding left over goes to the largest step that adds."""
    ways: dict[TrailWay, Decimal] = {way: js_round(sum_of([c.ways.get(way, ZERO) for c in items])) for way in ORDER}
    left = WIDE.subtract(total, sum_of([_signed(way, ways[way]) for way in ORDER]))
    largest: TrailWay = "in"
    for way in ORDER:
        if way in ADDS and ways[way] > ways[largest]:
            largest = way
    ways[largest] = max(ZERO, WIDE.add(ways[largest], left))
    return ways


def known(ways: Mapping[TrailWay, Decimal]) -> bool:
    """Whether anything is known of what went in: with nothing known there is no trail to draw."""
    return any(ways.get(way, ZERO) > 0 for way in ORDER if way != "rest")


def moved_by(items: Sequence[Counted], way: TrailWay) -> int:
    """How many of the records are in a step: those whose part of it the page shows (`parts_of`)."""
    return sum(1 for c in items if js_round(c.ways.get(way, ZERO)) > 0)


def exactly(items: Sequence[Counted], way: TrailWay) -> Decimal:
    """What the records come to in a step before it is rounded."""
    return sum_of([c.ways.get(way, ZERO) for c in items])


def changes_of(
    items: Sequence[Counted], ways: Mapping[TrailWay, Decimal], head: Currency, put: str = PUT_IN
) -> dict[TrailWay, Change]:
    """What the records rose by and what they fell by, each of what went into all of them; one that is nothing left
    out."""
    signed: dict[TrailWay, Decimal] = {"up": ways["up"], "down": -ways["down"]}
    made: dict[TrailWay, Change] = {}
    for way, n in signed.items():
        exact = (exactly(items, way), exactly(items, "in"))
        if (c := of_some(n, ways["in"], moved_by(items, way), head, put=put, exact=exact)) is not None:
            made[way] = c
    return made


def page_trail(  # noqa: PLR0913 - whose money, its records and steps, and what they come to
    what: str,
    items: Sequence[Counted],
    ways: Mapping[TrailWay, Decimal],
    total: Decimal,
    head: Currency,
    *,
    abroad: bool,
) -> Trail | None:
    """A kind's trail, or the page's: "How investments got to £77,431". With money held `abroad`, every step is at
    today's exchange rate, what went in years ago too, and it says so."""
    if not known(ways):
        return None
    changed = changes_of(items, ways, head)
    steps = [
        step(way, whole(ways[way], head), PAGE_NOTES[way]).model_copy(update={"change": changed.get(way)})
        for way in ORDER
        if way == "in" or ways[way] > 0
    ]
    return Trail(
        title=(words(f"How {what} got to "), amount(total, head)),
        aside="at today\u2019s exchange rate" if abroad else "since the first record",
        steps=(*steps, step("now", whole(total, head), PAGE_NOTES["now"])),
    )


def step(way: TrailWay, fig: Fig, note: str) -> TrailStep:
    """A step in its usual words."""
    return TrailStep(way=way, label=LABELS[way], name=NAMES[way], note=(words(note),), fig=fig)


def summed(kinds: Sequence[Mapping[TrailWay, Decimal]]) -> dict[TrailWay, Decimal]:
    return {way: sum_of([k[way] for k in kinds]) for way in ORDER}


def value_alone(ways: Mapping[TrailWay, Decimal], total: Decimal) -> dict[TrailWay, Decimal]:
    """A kind with no money trail, as its bar shows it: its value in one plain part, and what rose or fell of it."""
    return {**ways, "rest": WIDE.subtract(total, min(ways["up"], total))}


def kind_bars(kinds: Sequence[tuple[Mapping[TrailWay, Decimal], Decimal]], head: Currency) -> tuple[KindTrail, ...]:
    """Each kind's bar in the list, all on one scale: what is left of what went in, what rose, what fell (past the
    end, for it is gone) and what has no gain on record. The longest is the whole width."""
    longest = max((WIDE.add(total, ways["down"]) for ways, total in kinds), default=ZERO)

    def part(n: Decimal) -> Decimal:
        return clamp_share(n, longest)

    out: list[KindTrail] = []
    for ways, total in kinds:
        rest = min(ways["rest"], total)
        up = min(ways["up"], WIDE.subtract(total, rest))
        out.append(
            KindTrail(
                kept=part(WIDE.subtract(total, WIDE.add(rest, up))),
                up=part(up),
                down=part(ways["down"]),
                rest=part(rest),
                rose=whole(ways["up"], head) if ways["up"] > 0 else None,
                fell=whole(ways["down"], head) if ways["down"] > 0 else None,
            )
        )
    return tuple(out)

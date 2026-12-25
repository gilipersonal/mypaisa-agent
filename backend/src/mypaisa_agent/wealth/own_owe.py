"""What we own and owe, composed from the household's figures (MA-388, home-slice-design §6.5; MA-359, board Web v4 ·
Home charts): what is owned by kind and what is owed by loan, one double ring on one scale, in the currency the member
reads totals in. Ported from the stub's `buildOwnOwe` (`web/src/lib/stub/home-charts.ts`), word for word.

A kind is the record's class (`spec.grouping.class_name`): property, pensions, investments, deposits or cash, round the
ring in the board's order. An asset of any other class sits with the investments, as the stub's `kindOf` puts a kind it
does not know there. In pounds and rupees each record counts in that money, a rupee record as its rupees; in dollars
and euros each is its pounds at the day's rate, and the totals are the pound totals converted, as Home's are."""

from collections.abc import Sequence
from decimal import Decimal
from typing import Literal, NamedTuple

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig, OwnOwe, PaidRow, RingPart
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.wealth.fx import convert, to_gbp
from mypaisa_agent.wealth.home import resolve_view
from mypaisa_agent.wealth.record_words import ACCOUNT_KINDS, SHORT_LOANS
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round, largest_remainder, ratio, sum_of
from mypaisa_agent.wealth.rows import name_of, name_of_member, number_attr, short_name, statement_of, text_attr
from mypaisa_agent.wealth.totals import RUPEE, Weighed, amount_of, assets_of, debts_of, weighed
from mypaisa_agent.wealth.words import HUNDRED, capital, day_label, day_parts, plural, tenths_text

type RingTone = Literal["c1", "c2", "c3", "c4", "c5"]
KEY = "Outer ring: what is owned, by kind. Inner ring: what is owed, on the same scale."
KEY_APART = "Outer ring: what is owned, by kind. Inner ring: what is owed, by loan."
ASIDE_APART = "By kind and by loan"
KEY_NOTHING_OWED = "Outer ring: what is owned, by kind. Nothing is owed, so the inner ring is empty."
HALF = Decimal("0.5")
TENTHS = Decimal(1000)
OTHERWISE = "investments"  # where an asset of a class the ring does not name sits (`home-charts.ts` `kindOf`)


class RingKind(NamedTuple):
    id: str
    label: str
    tone: RingTone


# The kinds round the ring, in the board's order, each with its chart colour.
KINDS: tuple[RingKind, ...] = (
    RingKind("property", "Property", "c1"),
    RingKind("pensions", "Pensions", "c2"),
    RingKind("investments", "Investments", "c4"),
    RingKind("deposits", "Deposits", "c5"),
    RingKind("cash", "Cash", "c3"),
)
RING_CLASSES = frozenset(k.id for k in KINDS)


class Whose(NamedTuple):
    own: str
    owe: str
    what: str
    owes: str


def whose(h: HouseholdFigures, reader: Reader, view: str) -> Whose:
    """Whose it is: "We own" for the household, "I own" in the reader's own tab, else "<name> owns"."""
    if view == HOUSEHOLD_VIEW:
        return Whose("We own", "We owe", "what we own", "what we owe")
    if view == reader.member.member_id:
        return Whose("I own", "I owe", "what I own", "what I owe")
    name = name_of_member(h, view)
    return Whose(f"{name} owns", f"{name} owes", f"what {name} owns", f"what {name} owes")


def share_text(share: Decimal) -> str:
    """A share as a row writes it: one decimal, and never "0.0%" for something that is there."""
    tenths = js_round(WIDE.multiply(share, TENTHS))
    return "under 0.1%" if share > 0 and tenths == 0 else f"{tenths_text(tenths)}%"


def ring_class(holding: Holding) -> str:
    """The kind of the ring an asset sits in: its class, or the investments for a class the ring does not name."""
    class_name = holding.spec.grouping.class_name
    return class_name if class_name in RING_CLASSES else OTHERWISE


def kind_note(kind: str, items: Sequence[Weighed]) -> str:
    n = len(items)
    if kind == "property":
        half = ", half each" if all(x.weight == HALF for x in items) else ""
        return f"{n} {'home' if n == 1 else 'homes'}{half}"
    if kind == "pensions":
        ages = list(dict.fromkeys(number_attr(x.holding, "unlocks_at") for x in items))
        age = ages[0] if len(ages) == 1 else None
        return f"{n}, locked until {decimal_text(age)}" if age is not None else f"{n} pensions"
    if kind == "investments":
        if any(
            x.holding.record.kind in ACCOUNT_KINDS for x in items
        ):  # an account is neither a fund nor a share (MA-459)
            return plural(n, "investment")
        return "1 fund or share" if n == 1 else f"{n} funds and shares"
    if kind == "deposits":
        return "1 fixed term" if n == 1 else f"{n} fixed terms"
    return "1 account or pot" if n == 1 else f"{n} accounts and pots"


def loan_note(holding: Holding, w: Decimal) -> str:
    """A loan's note: "Ends Oct 2045"; "Half · ends Oct 2045" for a half share; "No end date"."""
    ends = text_attr(holding, "ends")
    end = day_parts(ends) if ends else None
    words = f"ends {end.month} {end.year}" if end is not None else "no end date"
    if w == 1:
        return capital(words)
    return f"{'Half' if w == HALF else f'{decimal_text(js_round(WIDE.multiply(w, HUNDRED)))}%'} · {words}"


class Display(NamedTuple):
    """The currency the member reads totals in, at the day's rates: in pounds and rupees each record counts in that
    money; in dollars and euros each is its pounds at the day's rate, and a total is the pound total converted."""

    currency: Currency
    rates: DayRates

    def of(self, value: Decimal, holding: Holding) -> Decimal:
        """`value` of the holding's currency as it counts here, unrounded."""
        ccy = holding.record.ccy
        if ccy == self.currency:
            return value
        return WIDE.multiply(to_gbp(value, ccy, self.rates), self.rates.per_pound[self.currency])

    def counted(self, items: Sequence[Weighed]) -> Decimal:
        """The view's part of `items`, as they count here, unrounded."""
        return sum_of([WIDE.multiply(self.of(amount_of(x.holding), x.holding), x.weight) for x in items])

    def total(self, items: Sequence[Weighed]) -> Decimal:
        """The view's part of `items` as a whole figure: in pounds and rupees their own sum, rounded once; in dollars
        and euros their pound sum, rounded once, then converted, rounded once."""
        if self.currency in {POUND, RUPEE}:
            return js_round(self.counted(items))
        return convert(js_round(sum_of([x.gbp for x in items])), POUND, self.currency, self.rates)


def _fig(n: Decimal, currency: Currency) -> Fig:
    return Fig(amount=js_round(n), currency=currency)


def compose_own_owe(h: HouseholdFigures, reader: Reader, view: str, currency: Currency) -> OwnOwe:
    """What we own and owe for `reader`, in `view` (the household when the reader has no tab for it) and `currency`."""
    known = resolve_view(reader, view)
    words = whose(h, reader, known)
    display = Display(currency, h.rates)
    held = weighed(assets_of(h), known, h.rates)
    owing = weighed(debts_of(h), known, h.rates)
    live = [x for x in owing if amount_of(x.holding) > 0]
    own_gbp = sum_of([x.gbp for x in held])
    owe_gbp = sum_of([x.gbp for x in live])
    own_shown, owe_shown = display.total(held), display.total(live)

    if not held and not owing:
        return OwnOwe(
            state="empty",
            aside="No records yet",
            own_label=words.own,
            owe_label=words.owe,
            of_own=f"of {words.what}",
            own=_fig(ZERO, currency),
            owe=_fig(ZERO, currency),
            owe_share=ZERO,
            owe_share_text="0%",
            kinds=(),
            loans=(),
            paid=(),
            nothing_owed=True,
            key=KEY,
            aria="Nothing owned or owed is on record yet",
        )

    scale = max(own_gbp, owe_gbp)
    kinds = _kinds(held, own_gbp, scale, display, own_shown)
    loans = _loans(live, owe_gbp, scale, display)
    nothing_owed = not loans
    paid = () if nothing_owed else tuple(_paid(x.holding, currency) for x in owing if amount_of(x.holding) == 0)
    owe_share = ratio(owe_gbp, own_gbp)
    owe_share_text = f"{decimal_text(js_round(WIDE.multiply(owe_share, HUNDRED)))}%"
    own_aria = f"{capital(words.what)}, by kind: {', '.join(f'{k.label} {k.share_text}' for k in kinds)}."
    owe_aria = (
        " Nothing is owed."
        if nothing_owed
        else f" {capital(words.owes)} is {owe_share_text} of {words.what}: "
        + ", ".join(f"{loan.label} {loan.share_text} of it" for loan in loans)
        + "."
    )
    return OwnOwe(
        state="ready",
        aside="Nothing is owed" if nothing_owed else f"{owe_share_text} of {words.what} is owed",
        own_label=words.own,
        owe_label=words.owe,
        of_own=f"of {words.what}",
        own=_fig(own_shown, currency),
        owe=_fig(owe_shown, currency),
        owe_share=owe_share,
        owe_share_text=owe_share_text,
        kinds=kinds,
        loans=loans,
        paid=paid,
        nothing_owed=nothing_owed,
        key=KEY_NOTHING_OWED if nothing_owed else KEY,
        aria=own_aria + owe_aria,
    )


def apart(doc: OwnOwe) -> OwnOwe:
    """What we own and owe with neither set against the other, for a viewer, who reads what is owed on Debts and may not
    be told what is owned (MA-479): no share of one in the other, in figures or in words, and each ring a whole of its
    own, for on one scale a loan's arc is the loan over what is owned."""
    unmeasured = doc.model_copy(update={"owe_share": None, "owe_share_text": None})
    if doc.nothing_owed:
        return unmeasured
    kinds, loans = _whole(doc.kinds), _whole(doc.loans)
    lists = ((doc.own_label, "by kind", kinds), (doc.owe_label, "by loan", loans))
    said = [f"{who}, {how}: {', '.join(f'{p.label} {p.share_text}' for p in of)}." for who, how, of in lists if of]
    return unmeasured.model_copy(
        update={"aside": ASIDE_APART, "key": KEY_APART, "kinds": kinds, "loans": loans, "aria": " ".join(said)}
    )


def _whole(ring: Sequence[RingPart]) -> tuple[RingPart, ...]:
    """A ring on a scale of its own: each part's arc is its share of the ring."""
    at = ZERO
    parts: list[RingPart] = []
    for part in ring:
        parts.append(part.model_copy(update={"start": at, "arc": part.share}))
        at = WIDE.add(at, part.share)
    return tuple(parts)


def _kinds(
    held: Sequence[Weighed], own_gbp: Decimal, scale: Decimal, display: Display, own_shown: Decimal
) -> tuple[RingPart, ...]:
    """What the view owns, by kind, in the board's order: each kind's figure rounded by largest remainder so the kinds
    add up to what is owned; its share of what is owned and its arc on the scale both rings share."""
    groups = [(k, items) for k in KINDS if (items := [x for x in held if ring_class(x.holding) == k.id])]
    shown = largest_remainder([display.counted(items) for _, items in groups], own_shown)
    kinds: list[RingPart] = []
    at = ZERO
    for (k, items), part in zip(groups, shown, strict=True):
        gbp = sum_of([x.gbp for x in items])
        share, arc = ratio(gbp, own_gbp), ratio(gbp, scale)
        kinds.append(
            RingPart(
                id=k.id,
                label=k.label,
                note=kind_note(k.id, items),
                fig=_fig(part, display.currency),
                share=share,
                share_text=share_text(share),
                start=at,
                arc=arc,
                tone=k.tone,
                href="/assets",
            )
        )
        at = WIDE.add(at, arc)
    return tuple(kinds)


def _loans(live: Sequence[Weighed], owe_gbp: Decimal, scale: Decimal, display: Display) -> tuple[RingPart, ...]:
    """What the view owes, by loan, the largest first. A loan goes by its name before its lender, unless another loan
    the view owes goes by the same: then its whole name. In pounds a loan held in another currency keeps its own, its
    pounds beside it (the board's)."""
    short = [_short_loan(x.holding) for x in live]
    loans: list[RingPart] = []
    at = ZERO
    for x in sorted(live, key=lambda x: x.gbp, reverse=True):  # stable: ties keep their order
        holding, w, gbp = x.holding, x.weight, x.gbp
        ccy = holding.record.ccy
        own = _short_loan(holding)
        share, arc = ratio(gbp, owe_gbp), ratio(gbp, scale)
        in_own = display.currency == POUND and ccy != POUND
        if in_own:
            fig, alt = _fig(WIDE.multiply(amount_of(holding), w), ccy), _fig(gbp, POUND)
        else:
            fig, alt = _fig(WIDE.multiply(display.of(amount_of(holding), holding), w), display.currency), None
        loans.append(
            RingPart(
                id=holding.record.record_id,
                label=name_of(holding) if short.count(own) > 1 else own,
                note=loan_note(holding, w),
                fig=fig,
                alt=alt,
                share=share,
                share_text=share_text(share),
                start=at,
                arc=arc,
                tone="owed",
                href="/debts",
            )
        )
        at = WIDE.add(at, arc)
    return tuple(loans)


def _paid(holding: Holding, currency: Currency) -> PaidRow:
    """A card with nothing owed on it, listed so the list is whole."""
    statement = statement_of(holding)
    return PaidRow(
        id=holding.record.record_id,
        label=short_name(name_of(holding)),
        note=f"Paid {statement.paid} on {day_label(statement.due)}" if statement is not None else "Nothing owed",
        fig=_fig(ZERO, currency),
    )


def _short_loan(holding: Holding) -> str:
    known = SHORT_LOANS.get(holding.record.record_id)
    return known if known is not None else short_name(name_of(holding))

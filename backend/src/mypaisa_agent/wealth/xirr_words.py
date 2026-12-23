"""Each XIRR's words (MA-217, picked option 2c; home-slice-design §12): the method chip a row wears, the record's chip
with its working, the kind lines' counts, and the summary card "How each XIRR is worked out". Every word is the
contract's (§6.4) and Arun's answers' of 11 Dec 2026: Q4 c for an XIRR that cannot be worked out, Q4 d for a method
that more than one record takes, and the pension's default words (S16) exactly as decision.md records them. Since
MA-462 (Arun, 22 Dec 2026, option 1a) a return over payments is told in steps with every payment (`xirr_steps.py`), and
the default says which part of the sum is missing. A pension's sheet says it in plain words since MA-471, always as an
estimate: its steps start from what it was worth, and money paid in between two days counts on the middle one.

A default rate is written as the household set it ("6%"); a measured one to one place ("10.7%", S13). A rate is the
record's own: its flows and valuations are in its own currency, and so are the working's amounts."""

from collections.abc import Sequence

from mypaisa_agent.domain.assets import (
    AssetFigures,
    Bit,
    MethodRow,
    WorkingStep,
    XirrChip,
    XirrMark,
    XirrMethod,
    XirrMethods,
    XirrOffer,
    XirrWorking,
)
from mypaisa_agent.domain.home import Holding, Reader
from mypaisa_agent.domain.kinds import EventType, GrowthMethod
from mypaisa_agent.wealth.fx import MONEY_WORDS
from mypaisa_agent.wealth.ledger import Entry, entries
from mypaisa_agent.wealth.own_owe import ring_class
from mypaisa_agent.wealth.pension import Part, Rated, read_pension, short_text, span_text
from mypaisa_agent.wealth.record_words import ACCOUNT_KINDS, KIND_NOUNS, kind_word, shown_name
from mypaisa_agent.wealth.returns import MONEY_IN, Growth, counted_flows, way_of
from mypaisa_agent.wealth.rounding import ZERO
from mypaisa_agent.wealth.rows import is_pension, money_attr, name_of, name_of_member
from mypaisa_agent.wealth.sources import Sources, is_estimate
from mypaisa_agent.wealth.words import day_label, list_words, one_place_pct, plural, rate_pct_text
from mypaisa_agent.wealth.xirr_steps import Paid, Solved, paid_fig, steps_working

MINUS = "\u2212"  # the board's minus sign, U+2212
APOSTROPHE = "\u2019"  # the board's apostrophe, U+2019
FROM_WORDS: dict[XirrMethod, str] = {"xirr": "From pay-ins", "valuation_xirr": "From valuations", "default": "Default"}
NOT_WORKED_OUT = "XIRR · Not worked out"

LOCK = "Only an admin adds pay-ins or valuations; ask one in the chat."
PAYMENTS_LOCK = "Only an admin adds payments. Ask one of them in the chat."
PAY_INS_OFFER = (
    "Give MyPaisa the past payments",
    "Opens the chat: a statement, screenshots, or the payments with their dates. Each comes back as a card to confirm.",
)
STATEMENT_OFFER = (
    "Send MyPaisa an earlier statement",
    "Opens the chat: an earlier statement with its date. It comes back as a card to confirm.",
)
NO_ROOT_INTRO = (
    "The dated flows on record do not meet at one yearly rate between \u221299% and 1,000%, so no XIRR is shown."
)
ONE_SIDED_INTRO = "The flows on record all go one way, so no XIRR can be worked out."
PENSION_UNSOLVED = "Yearly growth not worked out"
PAID_UNKNOWN_INTRO = (
    "What was paid in is not on record. Without it, money paid in would look like growth, so no rate is shown."
)
FIRST_VALUE = "Its value on that day"
METHODS_TITLE = "How each XIRR is worked out"


def _xirr_method(g: Growth) -> XirrMethod | None:
    match g.method:
        case "xirr" | "valuation_xirr" | "default":
            return g.method
        case _:
            return None


def _measured(g: Growth) -> bool:
    """An XIRR the engine worked out: over pay-ins or over valuations, with its rate."""
    return g.method in {"xirr", "valuation_xirr"} and g.rate_pct is not None


def _unsolved(g: Growth) -> bool:
    return g.method in {"xirr", "valuation_xirr"} and g.rate_pct is None


def rate_shown(g: Growth) -> str:
    """The rate as the chip writes it: the household's default as it is set ("6%"), a measured rate to one place
    ("10.7%"), one below nothing with the board's minus sign (U+2212). A growth with no rate has none to show: a
    `ValueError`."""
    if g.rate_pct is None:
        msg = "a growth with no rate has no rate to show"
        raise ValueError(msg)
    return rate_pct_text(g.rate_pct) if g.method == "default" else signed_words(one_place_pct(g.rate_pct))


def signed_words(text: str) -> str:
    """A number's words with the board's minus sign, U+2212, before one below nothing."""
    return text.replace("-", MINUS, 1) if text.startswith("-") else text


def xirr_mark(g: Growth) -> XirrMark | None:
    """The method chip a row wears: "XIRR 6% · Default" in the pause tone, "XIRR 10.7% · From pay-ins" and "XIRR 18.8%
    · From valuations" neutral, "XIRR · Not worked out" in the pause tone (Q4 c); none for a kind that takes no XIRR."""
    method = _xirr_method(g)
    if method is None:
        return None
    if g.rate_pct is None:
        return XirrMark(method=method, text=NOT_WORKED_OUT, tone="pause")
    return XirrMark(
        method=method,
        text=f"XIRR {rate_shown(g)} · {FROM_WORDS[method]}",
        tone="pause" if method == "default" else "neutral",
    )


# ---------- the working ----------


def _offer(reader: Reader, holding: Holding, pay_ins: bool) -> tuple[XirrOffer | None, str | None]:  # noqa: FBT001
    """An admin's offer, which opens the chat on the record; for anyone else the lock line."""
    if not reader.member.writes:
        return None, PAYMENTS_LOCK if pay_ins else LOCK
    name = shown_name(holding.record.record_id, name_of(holding))
    if pay_ins:
        label, note = PAY_INS_OFFER
        return XirrOffer(label=label, note=note, ask=f"Give the past payments for {name}"), None
    label, note = STATEMENT_OFFER
    return XirrOffer(label=label, note=note, ask=f"Send an earlier statement for {name}"), None


def payments_of(a: AssetFigures, holding: Holding, sources: Sources | None = None) -> list[Paid]:
    """The record's payments that count, in day order, each as the working lists it (MA-462), with where it came from
    when the sheet knows (MA-463)."""
    history = a.history.get(holding.record.record_id, ())
    by_seq = {e.seq: e for e in history}
    said = {EventType.WITHDRAWAL: "withdrawn", EventType.SELL: "sold"}
    return sorted(
        (
            Paid(
                e.day,
                e.amount if e.type in MONEY_IN else -e.amount,
                "fee, withdrawn" if e.is_fee else said.get(e.type),
                is_estimate(e, by_seq),
                None if sources is None else sources.of(e),
                way_of(e),
            )
            for e in counted_flows(holding, history)
        ),
        key=lambda p: p.day,
    )


def _payments_working(
    a: AssetFigures, reader: Reader, holding: Holding, g: Growth, sources: Sources | None
) -> XirrWorking:
    """A measured XIRR over the record's payments, in steps (`wealth/xirr_steps.py`)."""
    paid, closing = payments_of(a, holding, sources), g.flows[-1]
    if g.solve is None or g.solve.rate is None or len(paid) != len(g.flows) - 1:
        msg = "the working's payments are the record's own, and its rate is solved over them"
        raise ValueError(msg)
    return steps_working(
        Solved(
            payments=paid,
            closing=closing.day,
            balance=closing.amount,
            rate=g.solve.rate,
            ccy=holding.record.ccy,
            today=a.figures.today,
            writes=reader.member.writes,
        )
    )


def assumed_lead(rate: str) -> tuple[Bit, ...]:
    """Why the household's default stands where a rate would."""
    return (
        Bit(text="Nothing on record says "),
        Bit(text="when", strong=True),
        Bit(
            text=f" the money went in, so there is no rate to find. MyPaisa uses the household{APOSTROPHE}s default of "
        ),
        Bit(text=f"{rate} a year", strong=True),
        Bit(text=" until it does."),
    )


def assumed_title(rate: str) -> str:
    return f"XIRR: {rate} is assumed, not worked out"


def _assumed_working(reader: Reader, holding: Holding, g: Growth) -> XirrWorking:
    """The default for a record with no dated payment: what a rate needs, and which part is not on record (MA-462)."""
    rate, ccy = rate_shown(g), holding.record.ccy
    given, state = money_attr(holding, "invested"), holding.state
    known = given is not None and given > 0
    offer, lock = _offer(reader, holding, pay_ins=True)
    return XirrWorking(
        title=assumed_title(rate),
        lead=assumed_lead(rate),
        steps=(
            WorkingStep(
                title="What went in",
                text=(Bit(fig=paid_fig(given, ccy), strong=True), Bit(text=", given as one total."))
                if given is not None and known
                else (Bit(text="Not on record."),),
                missing=not known,
            ),
            WorkingStep(
                title=f"How long each {MONEY_WORDS[ccy][1]} was in",
                text=(Bit(text="Not on record. This is what is missing."),),
                missing=True,
            ),
            WorkingStep(
                title="What it is worth",
                text=(
                    Bit(fig=paid_fig(state.value.amount, ccy), strong=True),
                    Bit(text=f" on {day_label(state.as_of.isoformat(), with_year=True)}."),
                ),
            ),
        ),
        offer=offer,
        lock=lock,
    )


def _working(a: AssetFigures, reader: Reader, holding: Holding, g: Growth, sources: Sources | None) -> XirrWorking:
    if _unsolved(g):
        offer, lock = _offer(reader, holding, pay_ins=g.method == "xirr")
        return XirrWorking(title="XIRR not worked out", intro=_no_rate(g), offer=offer, lock=lock)
    if g.method == "xirr":
        return _payments_working(a, reader, holding, g, sources)
    return _assumed_working(reader, holding, g)


def _no_rate(g: Growth) -> str:
    return ONE_SIDED_INTRO if g.solve is not None and g.solve.reason == "one_sided" else NO_ROOT_INTRO


def xirr_chip(
    a: AssetFigures, reader: Reader, holding: Holding, g: Growth, sources: Sources | None = None
) -> XirrChip | None:
    """The record's method chip, the button that opens its working; none for a kind that takes no XIRR."""
    if is_pension(holding):
        return _pension_chip(a, reader, holding, g, sources)
    mark = xirr_mark(g)
    if mark is None:
        return None
    return XirrChip(
        method=mark.method, text=mark.text, tone=mark.tone, working=_working(a, reader, holding, g, sources)
    )


# ---------- a pension's (MA-471) ----------


def _part_words(p: Part, entry: Entry) -> str | None:
    """What a pension's payment is called in its working: the two days a total was paid between, else as any other's."""
    if p.is_total:
        first, last = (day_label(d.isoformat(), with_year=True) for d in (p.start, p.end))
        said = "Paid in" if p.amount > 0 else "Taken out"
        return f"{said} between {first} and {last}, counted on the middle day"
    if entry.is_fee:
        return "fee, withdrawn"
    return None if p.amount > 0 else "withdrawn"


def _pension_working(
    a: AssetFigures, reader: Reader, holding: Holding, g: Growth, sources: Sources | None
) -> XirrWorking:
    """A pension's yearly growth in steps: what it was worth at the start of the stretch, then every payment since."""
    history = a.history.get(holding.record.record_id, ())
    rated = read_pension(holding, history).rated()
    if not isinstance(rated, Rated) or g.solve is None or g.solve.rate is None:
        msg = "a pension's working is of a rate that was solved"
        raise ValueError(msg)
    standing = entries(history)
    by_seq = {e.seq: e for e in standing}
    first = rated.first
    entry = next((e for e in reversed(standing) if e.is_balance and e.day == first.day), None)
    start = Paid(
        first.day,
        first.amount,
        FIRST_VALUE,
        source=None if sources is None or entry is None else sources.of(entry),
        is_value=True,
    )
    paid = [
        Paid(
            p.day,
            p.amount,
            _part_words(p, by_seq[p.seq]),
            source=None if sources is None else sources.of(by_seq[p.seq]),
            kind=way_of(by_seq[p.seq]),
        )
        for p in rated.payments
    ]
    return steps_working(
        Solved(
            payments=[start, *paid] if first.amount > 0 else paid,
            closing=rated.newest.day,
            balance=rated.newest.amount,
            rate=g.solve.rate,
            ccy=holding.record.ccy,
            today=a.figures.today,
            writes=reader.member.writes,
        )
    )


def _pension_no_rate(a: AssetFigures, holding: Holding, g: Growth) -> str:
    reason = None if g.solve is None else g.solve.reason
    if reason == "paid_unknown":
        return PAID_UNKNOWN_INTRO
    pension = read_pension(holding, a.history.get(holding.record.record_id, ()))
    if reason == "paid_too_short" and (first := pension.rated_from()) is not None:
        return (
            f"What was paid in is on record for only {short_text(first.day, pension.values[-1].day)}. A yearly rate "
            "from so short a time would mislead, so no rate is shown."
        )
    total = pension.unplaced()
    if reason != "paid_too_broad" or total is None:
        return _no_rate(g)
    return (
        f"What was paid in is on record only as a total over {span_text(total)}. Without knowing roughly when, a "
        "yearly rate would be a guess, so no rate is shown."
    )


def _pension_chip(
    a: AssetFigures, reader: Reader, holding: Holding, g: Growth, sources: Sources | None
) -> XirrChip | None:
    """How a pension grew a year, in plain words: "Grew about 7.4% a year · Estimate", or that it is not worked out.
    None with only one value, where the household's default would say nothing about it, nor for one that pays an
    income."""
    if g.method != "valuation_xirr":
        return None
    if g.rate_pct is None:
        offer, lock = _offer(reader, holding, pay_ins=False)
        working = XirrWorking(title=PENSION_UNSOLVED, intro=_pension_no_rate(a, holding, g), offer=offer, lock=lock)
        return XirrChip(method=g.method, text=PENSION_UNSOLVED, tone="pause", working=working)
    size = one_place_pct(g.rate_pct.copy_abs())
    way = "Fell" if g.rate_pct < 0 and size != one_place_pct(ZERO) else "Grew"
    return XirrChip(
        method=g.method,
        text=f"{way} about {size} a year · Estimate",
        tone="pause",
        working=_pension_working(a, reader, holding, g, sources),
    )


def _values_note(g: Growth) -> str:
    """How a pension's rate was found, or what it needs, after its name on the summary card."""
    reason = None if g.solve is None else g.solve.reason
    if reason == "paid_unknown":
        return "what was paid in is not on record, so no XIRR"
    if reason == "paid_too_broad":
        return "when money was paid in is not on record, so no XIRR"
    if reason == "paid_too_short":
        return "what was paid in is on record for under a year, so no XIRR"
    return "XIRR over its values and what was paid in"


# ---------- the counts ----------


def method_parts(growths: Sequence[Growth]) -> list[str]:
    """A kind line's counts of how its XIRRs came, each only when there is one: "1 from pay-ins", "1 from
    valuations", "29 at the default" (§6.4), then "1 not worked out" (Q4 c; the lead's rule of 11 Dec 2026, the
    board's group g28)."""
    pay_ins = sum(1 for g in growths if g.method == "xirr" and _measured(g))
    valuations = sum(1 for g in growths if g.method == "valuation_xirr" and _measured(g))
    default = sum(1 for g in growths if g.method == "default")
    unsolved = sum(1 for g in growths if _unsolved(g))
    counted = (
        (pay_ins, "from pay-ins"),
        (valuations, "from valuations"),
        (default, "at the default"),
        (unsolved, "not worked out"),
    )
    return [f"{n} {words}" for n, words in counted if n > 0]


def _takes(n: int, what: str) -> str:
    """ "1 record takes one", "36 records take one"."""
    return f"{plural(n, 'record')} {'takes' if n == 1 else 'take'} {what}"


def _whose(a: AssetFigures, holding: Holding, shown: Sequence[tuple[Holding, Growth]]) -> str:
    """ "Akash\u2019s " when another record shown has the same name, else nothing."""
    name = shown_name(holding.record.record_id, name_of(holding))
    twins = [
        h
        for h, _ in shown
        if h.record.record_id != holding.record.record_id and shown_name(h.record.record_id, name_of(h)) == name
    ]
    if not twins or not holding.record.owners:
        return ""
    return f"{name_of_member(a.figures, holding.record.owners[0].member)}{APOSTROPHE}s "


def _default_groups(defaults: Sequence[Holding]) -> str:
    """The records at the default by Home's kind, the largest group first, then by their words: "29 investments, the
    PPF and the SIPP"."""
    groups: dict[str, list[Holding]] = {}
    for h in defaults:
        groups.setdefault(ring_class(h), []).append(h)
    said: list[tuple[int, str]] = []
    for kind, items in groups.items():
        if len(items) == 1:
            word = kind_word(items[0].record.kind)
            said.append((1, f"the {word.lower() if items[0].record.kind in ACCOUNT_KINDS else word}"))
        else:
            noun = KIND_NOUNS.get(kind)
            many = noun.many if noun is not None else kind
            said.append((len(items), f"{len(items)} {many}"))
    said.sort(key=lambda s: (-s[0], s[1]))
    return list_words([words for _, words in said])


def methods_card(a: AssetFigures, view: str, shown: Sequence[tuple[Holding, Growth]]) -> XirrMethods | None:  # noqa: ARG001 - the view is the one `shown` is in
    """The summary card "How each XIRR is worked out", over the records shown: how many take an XIRR, one row per
    method that any takes, and how many take none; none when no record shown takes an XIRR. A record whose XIRR could
    not be worked out (Q4 c) is counted under its method, as the stub counts it."""
    pay_ins = [(h, g) for h, g in shown if g.method == "xirr"]
    valuations = [(h, g) for h, g in shown if g.method == "valuation_xirr"]
    defaults = [(h, g) for h, g in shown if g.method == "default"]
    taking = len(pay_ins) + len(valuations) + len(defaults)
    if taking == 0:
        return None
    rows: list[MethodRow] = []
    if pay_ins:
        h, g = pay_ins[0]
        note = (
            f"{shown_name(h.record.record_id, name_of(h))}: XIRR over {len(g.flows)} dated flows"
            if len(pay_ins) == 1
            else f"XIRR over each one{APOSTROPHE}s dated flows"
        )
        rows.append(MethodRow(method="xirr", label=FROM_WORDS["xirr"], count=plural(len(pay_ins), "record"), note=note))
    if valuations:
        h, g = valuations[0]
        note = (
            f"{_whose(a, h, shown)}{shown_name(h.record.record_id, name_of(h))}: {_values_note(g)}"
            if len(valuations) == 1
            else f"XIRR over each one{APOSTROPHE}s values and what was paid in"
        )
        rows.append(
            MethodRow(
                method="valuation_xirr",
                label=FROM_WORDS["valuation_xirr"],
                count=plural(len(valuations), "record"),
                note=note,
            )
        )
    if defaults:
        rate = rate_pct_text(a.settings.default_growth_pct)
        flows = _default_groups([h for h, _ in defaults if h.spec.growth is GrowthMethod.XIRR_OR_DEFAULT])
        pensions = sum(1 for h, _ in defaults if h.spec.growth is GrowthMethod.VALUATION_XIRR)
        one_valuation = "a pension with one valuation" if pensions == 1 else f"{pensions} pensions with one valuation"
        if flows and pensions:
            note = f"{rate} a year: {flows} with no dated pay-ins, and {one_valuation}"
        elif flows:
            note = f"{rate} a year: {flows} with no dated pay-ins"
        else:
            note = f"{rate} a year: {one_valuation}"
        rows.append(
            MethodRow(method="default", label=FROM_WORDS["default"], count=plural(len(defaults), "record"), note=note)
        )
    none = len(shown) - taking
    foot = (
        f"Property grows at its valuations or the household{APOSTROPHE}s {rate_pct_text(a.settings.property_cagr_pct)} "
        f"CAGR, a deposit by its terms, and cash not at all: {_takes(none, 'no XIRR')}."
        if none > 0
        else None
    )
    return XirrMethods(title=METHODS_TITLE, aside=_takes(taking, "one"), rows=tuple(rows), foot=foot)

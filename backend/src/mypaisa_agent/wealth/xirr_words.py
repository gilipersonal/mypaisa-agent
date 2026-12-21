"""Each XIRR's words (MA-217, picked option 2c; home-slice-design §12): the method chip a row wears, the record's chip
with its working, the kind lines' counts, and the summary card "How each XIRR is worked out". Every word is the
contract's (§6.4) and Arun's answers' of 11 Dec 2026: Q4 c for an XIRR that cannot be worked out, Q4 d for a method
that more than one record takes, and the pension's default words (S16) exactly as decision.md records them.

A default rate is written as the household set it ("6%"); a measured one to one place ("10.7%", S13). A rate is the
record's own: its flows and valuations are in its own currency, and so are the working's amounts."""

from collections.abc import Sequence
from decimal import Decimal

from mypaisa_agent.domain.assets import (
    AssetFigures,
    MethodRow,
    WorkingRow,
    XirrChip,
    XirrMark,
    XirrMethod,
    XirrMethods,
    XirrOffer,
    XirrWorking,
)
from mypaisa_agent.domain.home import Holding, Reader
from mypaisa_agent.domain.kinds import EventType, GrowthMethod
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, MONEY_WORDS
from mypaisa_agent.wealth.ledger import Entry
from mypaisa_agent.wealth.own_owe import ring_class
from mypaisa_agent.wealth.record_words import ACCOUNT_KINDS, KIND_NOUNS, kind_word, shown_name
from mypaisa_agent.wealth.returns import MONEY_IN, Flow, Growth, Valuation, counted_flows, year_text, years_between
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round, sum_of
from mypaisa_agent.wealth.rows import money_attr, name_of, name_of_member, number_attr
from mypaisa_agent.wealth.words import day_label, fixed_pct, list_words, one_place_pct, ordinal, plural, rate_pct_text

MINUS = "\u2212"  # the board's minus sign, U+2212
APOSTROPHE = "\u2019"  # the board's apostrophe, U+2019
FROM_WORDS: dict[XirrMethod, str] = {"xirr": "From pay-ins", "valuation_xirr": "From valuations", "default": "Default"}
NOT_WORKED_OUT = "XIRR · Not worked out"
LISTED = 6  # up to this many flows before the closing value are listed one by one
ENDS = 2  # past that, the first two and the last two, with the rest in one line between them
STEP_PLACES = 3

PAY_INS_HEADS = ("Date and flow", "Amount", "Years")
VALUATIONS_HEADS = ("Date and valuation", "Amount", "Years")
PAY_INS_NOTE = (
    "Years count 365.25 days. Newton\u2019s method, with bisection if it ever strays. Claude only puts it into words."
)
VALUATIONS_INTRO = (
    "Each dated valuation, the first as money in and the newest as money out. The engine finds the yearly rate that "
    "makes them meet."
)
# S17: the measured pension's footnote, the board's.
VALUATIONS_NOTE = (
    "Whatever was paid in between the two valuations counts as growth here, so this is the pension\u2019s growth with "
    "its contributions in it. Years count 365.25 days; Claude only puts it into words."
)
SOLVE_LINE = "solve  Σ flow ÷ (1 + r)^years = 0"
LOCK = "Only an admin adds pay-ins or valuations; ask one in the chat."
PAY_INS_OFFER = (
    "Give MyPaisa the past pay-ins",
    "Opens the chat: a statement, the pay-ins with their dates, or an estimate. Each comes back as a card to confirm.",
)
STATEMENT_OFFER = (
    "Send MyPaisa an earlier statement",
    "Opens the chat: an earlier statement with its date. It comes back as a card to confirm.",
)
NO_ROOT_INTRO = (
    "The dated flows on record do not meet at one yearly rate between \u221299% and 1,000%, so no XIRR is shown."
)
ONE_SIDED_INTRO = "The flows on record all go one way, so no XIRR can be worked out."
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


def _fig(amount: Decimal, currency: Currency, pre: str | None = None) -> Fig:
    return Fig(amount=js_round(amount), currency=currency, pre=pre)


def _step_texts(g: Growth) -> list[str]:
    """Each Newton step as a percentage to three places, a step that reads as the last one left out."""
    out: list[str] = []
    for step in g.solve.steps if g.solve is not None else ():
        text = signed_words(fixed_pct(WIDE.multiply(step, Decimal(100)), STEP_PLACES))
        if not out or out[-1] != text:
            out.append(text)
    return out


def _solve_lines(g: Growth, what: str, currency: Currency | None) -> tuple[str, ...]:
    """The engine's solve. An account's says its flows net to nothing (`currency` None, MA-459): none of its strings
    holds an amount, not even one of nothing."""
    steps = _step_texts(g)
    nothing = "nothing" if currency is None else f"{CURRENCY_SYMBOL[currency]}0"
    return (
        SOLVE_LINE,
        f"newton {' → '.join(steps)}",
        f"check  at r = {steps[-1]} the {len(g.flows)} {what} net to {nothing}",
        f"shown  {rate_shown(g)} a year",
    )


def _offer(reader: Reader, holding: Holding, pay_ins: bool) -> tuple[XirrOffer | None, str | None]:  # noqa: FBT001
    """An admin's offer, which opens the chat on the record; for anyone else the lock line."""
    if not reader.member.writes:
        return None, LOCK
    name = shown_name(holding.record.record_id, name_of(holding))
    if pay_ins:
        label, note = PAY_INS_OFFER
        return XirrOffer(label=label, note=note, ask=f"Give the past pay-ins for {name}"), None
    label, note = STATEMENT_OFFER
    return XirrOffer(label=label, note=note, ask=f"Send an earlier statement for {name}"), None


def _is_sip(holding: Holding, paid: Entry) -> bool:
    """A pay-in of the record's SIP amount on its SIP day."""
    amount, day = money_attr(holding, "sip_amount"), number_attr(holding, "sip_day")
    return (
        paid.type in MONEY_IN
        and amount is not None
        and day is not None
        and paid.amount == amount
        and paid.day.day == day
    )


def _flow_word(holding: Holding, paid: Entry) -> str:
    if _is_sip(holding, paid):
        return "SIP"
    match paid.type:
        case EventType.CONTRIBUTION:
            return "pay-in"
        case EventType.BUY:
            return "buy"
        case EventType.SELL:
            return "sell"
        case _:
            return "pay-out"


def _flow_row(flow: Flow, word: str, first: Flow, currency: Currency) -> WorkingRow:
    return WorkingRow(
        label=f"{day_label(flow.day.isoformat(), with_year=True)} · {word}",
        fig=_fig(abs(flow.amount), currency, MINUS if flow.amount < 0 else "+"),
        years=year_text(years_between(first.day, flow.day)),
    )


def _pay_in_rows(a: AssetFigures, holding: Holding, g: Growth) -> tuple[WorkingRow, ...]:
    """Up to six flows one by one; past that the first two, one line for the rest, the last two; then the value at the
    close."""
    currency = holding.record.ccy
    events = counted_flows(holding, a.history.get(holding.record.record_id, ()))
    paid, closing = g.flows[:-1], g.flows[-1]
    if len(events) != len(paid):
        msg = "the working's flows are the record's pay-ins and pay-outs"
        raise ValueError(msg)
    first = g.flows[0]
    rows = [_flow_row(f, _flow_word(holding, e), first, currency) for f, e in zip(paid, events, strict=True)]
    if len(paid) > LISTED:
        middle = list(zip(paid[ENDS:-ENDS], events[ENDS:-ENDS], strict=True))
        sips = all(_is_sip(holding, e) for _, e in middle)
        sip_day = number_attr(holding, "sip_day")
        n = len(middle)
        label = (
            f"{n} more SIPs, one on each {ordinal(int(sip_day))}"
            if sips and sip_day is not None
            else f"{n} more pay-ins and pay-outs"
        )
        ins = all(f.amount < 0 for f, _ in middle)
        outs = all(f.amount > 0 for f, _ in middle)
        pre = MINUS if ins else ("+" if outs else None)
        summed = sum_of([abs(f.amount) for f, _ in middle])
        rows = [*rows[:ENDS], WorkingRow(label=label, fig=_fig(summed, currency, pre), years="…"), *rows[-ENDS:]]
    rows.append(
        WorkingRow(
            label=f"{day_label(closing.day.isoformat(), with_year=True)} · value at the close",
            fig=_fig(closing.amount, currency, "+"),
            years=year_text(years_between(first.day, closing.day)),
            strong=True,
        )
    )
    return tuple(rows)


def _valuation_label(v: Valuation) -> str:
    when = "No date" if v.day is None else day_label(v.day.isoformat(), with_year=True)
    return f"{when} · {v.note}"


def _valuation_rows(holding: Holding, g: Growth) -> tuple[WorkingRow, ...]:
    """The first valuation as money in, the newest as money out (Q4 b: any between show in Events only), then the
    undated figure, left out (Q1 b)."""
    currency = holding.record.ccy
    dated = [v for v in g.valuations if v.day is not None]
    first, newest = dated[0], dated[-1]
    rows = [
        WorkingRow(label=_valuation_label(first), fig=_fig(first.amount, currency, MINUS), years=year_text(ZERO)),
        WorkingRow(
            label=_valuation_label(newest),
            fig=_fig(newest.amount, currency, "+"),
            years=year_text(years_between(g.flows[0].day, g.flows[-1].day)),
        ),
    ]
    if g.undated is not None:
        rows.append(
            WorkingRow(label=_valuation_label(g.undated), fig=_fig(g.undated.amount, currency), years="left out")
        )
    return tuple(rows)


def _default_working(reader: Reader, holding: Holding, g: Growth) -> XirrWorking:
    rate = rate_shown(g)
    shown = f"shown  {rate} a year, the default"
    if holding.spec.growth is GrowthMethod.VALUATION_XIRR:
        dated = [v for v in g.valuations if v.day is not None]
        one = dated[0].day if len(dated) == 1 else None
        found = "found  none" if one is None else f"found  {len(dated)}, {day_label(one.isoformat(), with_year=True)}"
        offer, lock = _offer(reader, holding, pay_ins=False)
        return XirrWorking(
            title=f"XIRR {rate} a year, the default",
            intro=(
                "No second dated valuation is on record, so this uses the household\u2019s default growth of "
                f"{rate} a year. Send an earlier statement with its date and the real XIRR replaces it."
            ),
            rows=(),
            solve=("rule   2 or more dated valuations → XIRR", found, shown),
            offer=offer,
            lock=lock,
        )
    offer, lock = _offer(reader, holding, pay_ins=True)
    return XirrWorking(
        title=f"XIRR {rate} a year, the default",
        intro=(
            "No dated pay-ins or pay-outs are on record, so this uses the household\u2019s default growth of "
            f"{rate} a year. Add a pay-in with its date and the real XIRR replaces it."
        ),
        rows=(),
        solve=("rule   dated flows → XIRR over them", "found  no dated flow on record", shown),
        offer=offer,
        lock=lock,
    )


def _working(a: AssetFigures, reader: Reader, holding: Holding, g: Growth) -> XirrWorking:
    currency = holding.record.ccy
    if _unsolved(g):
        offer, lock = _offer(reader, holding, pay_ins=g.method == "xirr")
        one_sided = g.solve is not None and g.solve.reason == "one_sided"
        return XirrWorking(
            title="XIRR not worked out",
            intro=ONE_SIDED_INTRO if one_sided else NO_ROOT_INTRO,
            rows=(),
            solve=(),
            offer=offer,
            lock=lock,
        )
    if g.method == "xirr":
        return XirrWorking(
            title=f"XIRR {rate_shown(g)} a year, from pay-ins",
            intro=(
                f"Every {MONEY_WORDS[currency][1]} in and out, dated, with today\u2019s value as the last flow. The "
                "engine finds the yearly rate at which they net to nothing."
            ),
            heads=PAY_INS_HEADS,
            rows=_pay_in_rows(a, holding, g),
            solve=_solve_lines(g, "flows", None if holding.spec.backdated else currency),
            note=PAY_INS_NOTE,
        )
    if g.method == "valuation_xirr":
        return XirrWorking(
            title=f"XIRR {rate_shown(g)} a year, from valuations",
            intro=VALUATIONS_INTRO,
            heads=VALUATIONS_HEADS,
            rows=_valuation_rows(holding, g),
            solve=_solve_lines(g, "valuations", currency),
            note=VALUATIONS_NOTE,
        )
    return _default_working(reader, holding, g)


def xirr_chip(a: AssetFigures, reader: Reader, holding: Holding, g: Growth) -> XirrChip | None:
    """The record's method chip, the button that opens its working; none for a kind that takes no XIRR."""
    mark = xirr_mark(g)
    if mark is None:
        return None
    return XirrChip(method=mark.method, text=mark.text, tone=mark.tone, working=_working(a, reader, holding, g))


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
            f"{_whose(a, h, shown)}{shown_name(h.record.record_id, name_of(h))}: XIRR over {len(g.flows)} dated "
            "valuations"
            if len(valuations) == 1
            else f"XIRR over each one{APOSTROPHE}s dated valuations"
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

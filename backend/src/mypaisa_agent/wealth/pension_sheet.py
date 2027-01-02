"""A pension's own page (MA-471, option 1a "How it grew", Arun's pick of 23 Dec 2026; docs/backend/pension-design.md
§3, board Web v5 · A pension 1a): one graph of what it was worth, with what was there at the start, what was paid in and
what investing added or lost told apart; its own details; and the files the figures came from.

- **A point is a value on record,** never one worked out between two, and one read off a picture says so. Its three
  parts are there only where what was paid in is on record (`wealth/pension.py`); each is shown whole, and they add up.
- **The scale** starts from nothing, or, when the lowest height drawn is over half the highest, from a round line below
  it, and the foot then says so.
- **What cannot be told is said,** in the range's foot: growth not split out, a total nobody can place in time, a figure
  with no date.
- **The details** are only those the record has: no row is ever blank.
- No amount is in a string: each is a `Fig`, or a label on the scale flagged as one (`services/masking.py`). A height
  and a share stay, as they do on an account's curve. A viewer's scale is the graph's own (`own_scale`, MA-396): lines
  at round amounts would give the hidden ones back.

Every sum is in `WIDE`. Pure."""

from collections.abc import Sequence
from datetime import date, timedelta
from decimal import ROUND_CEILING, ROUND_FLOOR, Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    ChartTick,
    GaveMark,
    GrewPart,
    GrewPoint,
    GrewRange,
    GrewSection,
    IncomeSection,
    KeyDetail,
    KeyDetailsSection,
    OneValueSection,
)
from mypaisa_agent.domain.assets import Bit, RowSource
from mypaisa_agent.domain.home import Holding, HouseholdFigures
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.sources import event_name
from mypaisa_agent.wealth.accounts import day_text
from mypaisa_agent.wealth.curve import DOWN, UP, amount, place, scale_text, whole, words
from mypaisa_agent.wealth.deposits import months_before
from mypaisa_agent.wealth.key_details import (
    ACCOUNT_NOTE,
    ADMIN_ASIDE,
    READER_ASIDE,
    grouped,
    shown_in_full,
    text_edit,
)
from mypaisa_agent.wealth.key_details import SAVE_NOTE as TEXT_NOTE
from mypaisa_agent.wealth.ledger import NOTE, Entry, is_read_off, newest_balance
from mypaisa_agent.wealth.parts import paise_fig
from mypaisa_agent.wealth.pension import (
    Pension,
    RangeId,
    Split,
    Stretch,
    Value,
    months_apart,
    span_text,
)
from mypaisa_agent.wealth.record_words import kind_word, shown_name
from mypaisa_agent.wealth.returns import MONEY_IN
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share, js_round
from mypaisa_agent.wealth.rows import money_attr, name_of, number_attr, owner_names, pays_income, text_attr
from mypaisa_agent.wealth.sources import DETAILS_FROM, MINUS, Sources, said_of
from mypaisa_agent.wealth.valuations import Valuation
from mypaisa_agent.wealth.words import (
    MONTHS,
    capital,
    day_of,
    list_words,
    plural,
    possessive,
    rate_pct_text,
    short_day,
)

GREW_TITLE: Final = "How it grew"
DETAILS_TITLE: Final = "Pension details"
FILES_TITLE: Final = "Where the figures came from"
ABOUT: Final = "\u2248 "  # an estimate's sign
RANGE_LABELS: Final[dict[RangeId, str]] = {"3m": "3M", "1y": "1Y", "3y": "3Y", "5y": "5Y", "all": "All"}
SPANS: Final[dict[RangeId, str]] = {"3m": "3 months", "1y": "1 year", "3y": "3 years", "5y": "5 years"}
MONTHLY: Final = timedelta(days=35)  # values this far apart on average are read month by month, further, one by one
NEWEST_IS_NOW: Final = timedelta(days=31)  # a newest value older than this names its day
READ_MONTHS: Final = "Drag along the graph to read any month."
READ_VALUES: Final = "Drag along the graph to read each value on record."
UNTOLD: Final = " How much of this was paid in is not on record for these dates, so growth is not split out."
TWELVE: Final = 12

# The scale (`boards.js` `scale`): the steps tried, in tenths of the span's power of ten.
STEPS: Final = tuple(Decimal(n) for n in ("1", "2", "2.5", "5", "10", "20", "25", "50"))
HEADROOM: Final = Decimal("1.015")
FOOTROOM: Final = Decimal("0.35")
HALF: Final = Decimal("0.5")
MOST_LINES, FEW_LINES = 6, 3
CROWDED, SPARSE = Decimal("0.2"), Decimal("0.3")
# An axis label's room across the graph: so much a letter, and a gap.
LETTER: Final = Decimal("0.025")
GAP: Final = Decimal("0.03")
EARLY_MONTHS: Final = 3  # January to March name their year
ALL_STEPS: Final = (1, 3, 6)  # the months between two labels of a short record's whole graph
ALL_LABELS: Final = 5

ONE_HEAD: Final = "One value so far"
ONE_TEXT: Final = "so there is no growth to show yet"
ONE_NOTE: Final = (
    "Send a picture of the provider\u2019s own graph, or an older statement. What it was worth on other days, what "
    "was paid in and the growth are then shown."
)
INCOME_TITLE: Final = "What it will pay"
INCOME_NOTE: Final = (
    "There is no pot, so nothing grows here and it is not added to what we own. It is listed with the pensions, "
    "and counts as income later."
)
TYPE_WORDS: Final = {"workplace_pension": "Workplace", "sipp": "SIPP", "nps": "NPS"}
FINAL_SALARY: Final = "Final salary"
NPS: Final = "nps"
PRAN: Final = "PRAN"
# What a file gave a pension, in a sentence.
FIELD_PHRASES: Final = {
    "held_with": "the provider",
    "unlocks_at": "the age it opens",
    "employer": "the employer",
    "fund": "what it is invested in",
    "charge_pct": "the charges",
    "projected_income": "what it may pay later",
    "income_year": "what it pays a year",
    "lump_sum": "the lump sum",
    "invested": "the total paid in",
    "undated_value": "a figure with no date",
    "started": "the start date",
    "last_paid": "the last pay-in",
}
# A provider's forecast (MA-474): one thing a file gives, however many of its three figures it gave, each with its mark.
FORECAST_LABELS: Final = {
    "forecast_age": "Forecast age",
    "forecast_pot": "Forecast pot",
    "forecast_income": "Forecast income",
}
NO_DAY: Final = "No day given, so not counted in paid in"
GRAPH_MARK: Final = "graph"
GRAPH_GAVE: Final = "the graph, read off its line"


# ---------- the scale ----------


class Scale(NamedTuple):
    low: Decimal
    high: Decimal
    step: Decimal

    def at(self, n: Decimal) -> Decimal:
        """A height, 0 to 1 up the scale."""
        return place(clamp_share(WIDE.subtract(n, self.low), WIDE.subtract(self.high, self.low)))


def _lines_down(n: Decimal, step: Decimal, way: str) -> Decimal:
    return WIDE.multiply(WIDE.divide(n, step).to_integral_value(rounding=way, context=WIDE), step)


def _best_of(low: Decimal, highest: Decimal, power: Decimal) -> Scale | None:
    """Of the steps tried at one power of ten, the scale that leaves the least empty graph above the line; None when
    every one of them needs over six."""
    best: tuple[Decimal, Scale] | None = None
    for factor in STEPS:
        step = WIDE.multiply(factor, power)
        foot = _lines_down(low, step, ROUND_FLOOR)
        head = _lines_down(WIDE.multiply(highest, HEADROOM), step, ROUND_CEILING)
        span = WIDE.subtract(head, foot)
        lines = int(WIDE.divide(span, step))
        waste = WIDE.divide(WIDE.subtract(head, highest), span)
        if lines >= MOST_LINES:
            waste = WIDE.add(waste, CROWDED)
        elif lines < FEW_LINES:
            waste = WIDE.add(waste, SPARSE)
        if lines <= MOST_LINES and (best is None or waste < best[0]):
            best = (waste, Scale(foot, head, step))
    return None if best is None else best[1]


def scale_of(heights: Sequence[Decimal]) -> Scale:
    """The scale that leaves the least empty graph above the line, with at most six steps (`boards.js` `scale`): from
    nothing, or from a round line below the lowest height when that is over half the highest. Values that hardly moved
    need steps wider than their own span, which the board never drew: the next power of ten up is tried."""
    lowest, highest = min(heights), max(heights)
    if highest <= 0:
        return Scale(ZERO, ONE, ONE)
    low = ZERO
    if lowest < highest and lowest > WIDE.multiply(highest, HALF):
        low = WIDE.subtract(lowest, WIDE.multiply(WIDE.subtract(highest, lowest), FOOTROOM))
    power = max(ONE, ONE.scaleb(WIDE.subtract(highest, low).adjusted() - 1))
    while (found := _best_of(low, highest, power)) is None:  # a wide enough step always leaves two lines or one
        power = power.scaleb(1)
    return found


def own_scale_of(heights: Sequence[Decimal]) -> Scale:
    """A viewer's scale (MA-396): the same room, but from the graph's own lowest and highest, never a round amount."""
    lowest, highest = min(heights), max(heights)
    if highest <= 0:
        return Scale(ZERO, ONE, ONE)
    low = ZERO
    if lowest < highest and lowest > WIDE.multiply(highest, HALF):
        low = WIDE.subtract(lowest, WIDE.multiply(WIDE.subtract(highest, lowest), FOOTROOM))
    high = WIDE.multiply(highest, HEADROOM)
    return Scale(low, high, WIDE.subtract(high, low))


def _ys(scale: Scale, ccy: Currency) -> tuple[ChartTick, ...]:
    out: list[ChartTick] = []
    at = scale.low
    while at <= scale.high:
        out.append(ChartTick(label=scale_text(at, ccy), at=scale.at(at), amount=True))
        at = WIDE.add(at, scale.step)
    return tuple(out)


# ---------- the days ----------


def _across(day: date, first: date, newest: date) -> Decimal:
    return place(clamp_share(Decimal((day - first).days), Decimal((newest - first).days)))


def _month_and_day(day: date) -> str:
    return f"{MONTHS[day.month - 1]} {day.day}"


def _month(day: date) -> str:
    return f"{MONTHS[day.month - 1]}{f' {day.year}' if day.month <= EARLY_MONTHS else ''}"


def _back_from(newest: date, months: int, step: int) -> list[date]:
    """The newest day and the same day every `step` months before it, back to `months`, oldest first."""
    return [months_before(newest, k) for k in range(months, -1, -step)]


def _marks(s: Stretch) -> list[tuple[date, str]]:
    """The days named under a range: every month's for 3 months, every third for a year, else each 1 January; for a
    whole record too short to hold two of those, its months."""
    first, newest = s.values[0].day, s.values[-1].day
    if s.id == "3m":
        return [(d, _month_and_day(d)) for d in _back_from(newest, 3, 1)]
    if s.id == "1y":
        return [(d, _month(d)) for d in _back_from(newest, TWELVE, 3)]
    years = [(d, str(y)) for y in range(first.year, newest.year + 1) if (d := date(y, 1, 1)) >= first]
    if s.id != "all" or len(years) > 1:
        return years
    months = months_apart(first, newest)
    if months == 0:
        return [(first, _month_and_day(first)), (newest, _month_and_day(newest))]
    step = next((n for n in ALL_STEPS if months // n < ALL_LABELS), ALL_STEPS[-1])
    named = _month_and_day if step == 1 else _month
    return [(d, named(d)) for d in _back_from(newest, months - months % step, step)]


def _xs(s: Stretch) -> tuple[ChartTick, ...]:
    """The days under a range, counted back from the newest, every second or third only where they would touch."""
    first, newest = s.values[0].day, s.values[-1].day
    marks = [(_across(d, first, newest), text) for d, text in _marks(s) if d >= first][::-1]
    if not marks:
        return ()
    room = WIDE.add(WIDE.multiply(LETTER, Decimal(max(len(text) for _, text in marks))), GAP)
    kept = marks
    for every in range(1, len(marks) + 1):
        kept = marks[::every]
        if all(WIDE.subtract(kept[i - 1][0], kept[i][0]) >= room for i in range(1, len(kept))):
            break
    return tuple(ChartTick(label=text, at=at) for at, text in reversed(kept))


# ---------- a range ----------


def _shares(x: Split) -> tuple[Decimal, Decimal, Decimal]:
    """The bar's three pieces, 0 to 1, adding up to 1 (`boards.js` `sum`). Money taken out comes off what was there. A
    loss is drawn past what is left: what was there and what was paid in share the value, and the rest is the loss."""
    base, paid, value, grew = js_round(x.base), js_round(x.paid), js_round(x.value), x.grew
    there = WIDE.add(base, paid)
    if paid < 0:
        base, paid = max(there, ZERO), ZERO
    lengths = WIDE.add(base, paid) if grew < 0 else value
    if lengths <= 0:
        return ONE, ZERO, ZERO
    if grew < 0:
        base = min(base, value)
        paid = WIDE.subtract(value, base)
    first, second = place(clamp_share(base, lengths)), place(clamp_share(paid, lengths))
    return first, second, WIDE.subtract(ONE, WIDE.add(first, second))


def _parts(x: Split, there: str, ccy: Currency) -> tuple[GrewPart, ...]:
    about = ABOUT if x.is_estimate else ""
    paid, grew = js_round(x.paid), x.grew
    arrow = "" if grew.is_zero() else (UP if grew > 0 else DOWN)
    shares = _shares(x)
    return (
        GrewPart(kind="base", label=there, fig=whole(x.base, ccy), share=shares[0]),
        GrewPart(
            kind="paid",
            label="Taken out since" if paid < 0 else "Paid in since",
            fig=whole(paid.copy_abs(), ccy, about or None),
            share=shares[1],
        ),
        GrewPart(
            kind="grew",
            label="Lost by investing" if grew < 0 else "Grown by investing",
            fig=whole(grew.copy_abs(), ccy, f"{about}{arrow}" or None),
            up=None if grew.is_zero() else grew > 0,
            share=shares[2],
        ),
    )


def _off(p: Pension, s: Stretch) -> str:
    first = p.values[0].day
    if first > s.start:
        return f"the first value on record is {day_text(first)}"
    return f"no value on record near {day_text(s.start)}"


def _foot(p: Pension, s: Stretch, scale: Scale, ccy: Currency, *, own_scale: bool) -> tuple[Bit, ...]:
    first, newest = s.values[0].day, s.values[-1].day
    apart = (newest - first) / (len(s.values) - 1)
    out = [words(READ_VALUES if apart > MONTHLY else READ_MONTHS)]
    if scale.low > 0 and own_scale:
        out.append(words(" This view does not start at zero."))
    elif scale.low > 0:
        out += [words(" This view starts at "), Bit(fig=paise_fig(scale.low, ccy)), words(", not zero.")]
    if not s.is_told:
        out.append(words(UNTOLD))
    elif (total := p.longest_total(first, newest)) is not None:
        said = " What was paid in is on record only as a total over "
        out.append(words(f"{said}{span_text(total)}, so the day of each is not known."))
    return tuple(out)


def _range(p: Pension, s: Stretch, ccy: Currency, today: date, *, own_scale: bool) -> GrewRange:
    label = RANGE_LABELS[s.id]
    if not s.values:
        return GrewRange(id=s.id, label=label, off=_off(p, s))
    first, newest = s.values[0], s.values[-1]
    splits = [p.split(s, v) for v in s.values]
    heights = [v.amount for v in s.values]
    heights += [h for x in splits if x is not None for h in (x.base, WIDE.add(x.base, x.paid))]
    scale = own_scale_of(heights) if own_scale else scale_of(heights)
    there = f"There on {day_text(first.day)}" if s.id == "all" else f"There {SPANS[s.id]} ago"
    change = WIDE.subtract(js_round(newest.amount), js_round(first.amount))
    now = " now" if today - newest.day <= NEWEST_IS_NOW else f" on {day_text(newest.day)}"

    def point(v: Value, x: Split | None) -> GrewPoint:
        return GrewPoint(
            day=v.day.isoformat(),
            label=day_text(v.day),
            x=_across(v.day, first.day, newest.day),
            y=scale.at(v.amount),
            fig=whole(v.amount, ccy),
            note="that day, read off the picture" if v.read_off else "that day",
            paid_y=None if x is None else scale.at(WIDE.add(x.base, x.paid)),
            parts=() if x is None else _parts(x, there, ccy),
        )

    return GrewRange(
        id=s.id,
        label=label,
        over=f"Since {day_text(first.day)}" if s.id == "all" else f"In {SPANS[s.id]}",
        change=whole(change.copy_abs(), ccy),
        word="less" if change < 0 else "more",
        said=(amount(first.amount, ccy), words(" then, "), amount(newest.amount, ccy), words(now)),
        base_y=scale.at(first.amount) if s.is_told else None,
        xs=_xs(s),
        ys=_ys(scale, ccy),
        foot=_foot(p, s, scale, ccy, own_scale=own_scale),
        points=tuple(point(v, x) for v, x in zip(s.values, splits, strict=True)),
    )


def grew_section(
    p: Pension, ccy: Currency, today: date, undated: Valuation | None, *, own_scale: bool = False
) -> GrewSection:
    """How a pension of two values or more grew, opening on the widest range there is; `own_scale` for a viewer."""
    ranges = [_range(p, s, ccy, today, own_scale=own_scale) for s in p.stretches()]
    widest = max(i for i, r in enumerate(ranges) if r.off is None)
    if undated is not None:
        left_out = (
            words(" "),
            Bit(fig=paise_fig(undated.amount, ccy)),
            words(", a figure with no date, is on record and left out."),
        )
        ranges[widest] = ranges[widest].model_copy(update={"foot": (*ranges[widest].foot, *left_out)})
    first, newest = p.values[0].day, p.values[-1].day
    return GrewSection(
        kind="grew",
        title=GREW_TITLE,
        start=ranges[widest].id,
        ranges=tuple(ranges),
        aria=f"What the pension was worth from {day_text(first)} to {day_text(newest)}, "
        f"{len(p.values)} values on record",
    )


# ---------- the other shapes ----------


def one_value_section(holding: Holding, *, admin: bool) -> OneValueSection:
    name = shown_name(holding.record.record_id, name_of(holding))
    return OneValueSection(
        kind="one_value",
        title=GREW_TITLE,
        head=ONE_HEAD,
        text=ONE_TEXT,
        note=ONE_NOTE,
        ask=f"Send a picture of the graph for {name}" if admin else None,
    )


def age_of(holding: Holding) -> str:
    """The age the pension opens at, or pays from."""
    return decimal_text(number_attr(holding, "unlocks_at") or ZERO)


def _forecast_age(holding: Holding) -> str:
    """The age a provider's forecast is for, which the write service holds beside every forecast on record."""
    return decimal_text(number_attr(holding, "forecast_age") or ZERO)


def income_section(holding: Holding) -> IncomeSection:
    month = WIDE.divide(money_attr(holding, "income_year") or ZERO, Decimal(TWELVE))
    return IncomeSection(
        kind="income",
        title=INCOME_TITLE,
        fig=Fig(amount=js_round(month), currency=holding.record.ccy, post=" a month"),
        now="Now",
        begins=f"From {age_of(holding)}",
        note=INCOME_NOTE,
    )


# ---------- the details ----------


def number_label(holding: Holding) -> str:
    if pays_income(holding):
        return "Member number"
    return PRAN if holding.record.kind == NPS else "Pension number"


def _number_named(holding: Holding) -> str:
    """The number's label within a sentence: "pension number", "member number", "PRAN"."""
    label = number_label(holding)
    return label if label == PRAN else label.lower()


def _number_row(holding: Holding, *, admin: bool) -> KeyDetail | None:
    number = text_attr(holding, "account_number")
    if number is None:
        return None
    label = number_label(holding)
    is_digits = "".join(number.split()).isdecimal()
    return KeyDetail(
        id="account_number",
        label=label,
        value=grouped(number) if is_digits else number,
        private=True,
        edit=text_edit(holding, admin, "account_number", label, ACCOUNT_NOTE if is_digits else TEXT_NOTE),
    )


def details_section(h: HouseholdFigures, holding: Holding, *, admin: bool) -> KeyDetailsSection:
    """What the pension says of itself, and nothing it does not: no scheme, opening date, maturity or nominee, and no
    empty row. A provider's forecast (MA-474) names its own age, never the one the pension opens at, and whose estimate
    it is; it and a last pay-in with no day are read here alone, so neither reaches a total, the graph or a rate."""
    income, ccy, age = pays_income(holding), holding.record.ccy, age_of(holding)
    kind = holding.record.kind
    started = text_attr(holding, "started")
    forecast_age = _forecast_age(holding)
    whose = possessive(text_attr(holding, "held_with") or "the provider")

    def text_row(field: str, label: str) -> KeyDetail | None:
        value = text_attr(holding, field)
        if value is None:
            return None
        return KeyDetail(id=field, label=label, value=value, edit=text_edit(holding, admin, field, label))

    def money_row(field: str, label: str, note: str, post: str | None = None) -> KeyDetail | None:
        n = money_attr(holding, field)
        if n is None:
            return None
        return KeyDetail(
            id=field, label=label, value="", fig=Fig(amount=js_round(n), currency=ccy, post=post), note=note
        )

    charge = number_attr(holding, "charge_pct")
    rows = (
        _number_row(holding, admin=admin),
        text_row("held_with", "Provider"),
        KeyDetail(
            id="type",
            label="Type",
            value=FINAL_SALARY if income else TYPE_WORDS.get(kind, kind_word(kind)),
        ),
        KeyDetail(id="whose", label="Belongs to", value=owner_names(h, holding.record.owners)),
        KeyDetail(id="unlocks_at", label="Pays from" if income else "Opens at", value=age),
        text_row("employer", "Employer"),
        text_row("fund", "Invested in"),
        None
        if charge is None
        else KeyDetail(id="charge_pct", label="Charges", value=f"{rate_pct_text(charge)} a year"),
        money_row("projected_income", "May pay later", f"from {age}, the provider\u2019s estimate", " a year"),
        money_row("lump_sum", "Lump sum", f"at {age}, if taken"),
        None if started is None else KeyDetail(id="started", label="Started", value=_short(day_of(started))),
        money_row("last_paid", "Last pay-in", NO_DAY),
        money_row("forecast_pot", "Forecast pot", f"At {forecast_age}, {whose} estimate"),
        money_row("forecast_income", "Forecast income", f"From {forecast_age}, {whose} estimate", " a year"),
    )
    shown = tuple(r for r in rows if r is not None)
    return KeyDetailsSection(
        kind="details",
        title=DETAILS_TITLE,
        aside=ADMIN_ASIDE if admin else READER_ASIDE,
        rows=shown,
        foot=shown_in_full(_number_named(holding)) if any(r.private for r in shown) else None,
    )


# ---------- what a file gave ----------


class FileGave(NamedTuple):
    """What one file gave a pension: its values written as figures, those read off its graph, its payments, each
    newest first, and its details."""

    values: list[Entry]
    graph: list[Entry]
    payments: list[Entry]
    fields: list[str]


def _is_graph(sources: Sources, e: Entry) -> bool:
    """A value read off a graph's line, and not corrected since."""
    return e.is_balance and e.set_by == e.seq and is_read_off(sources.events[e.seq].payload.get(NOTE))


def _file_gave(sources: Sources, document_id: str) -> FileGave:
    found = sources.entries_of(document_id)
    graph = [e for e in found if _is_graph(sources, e)]
    values = [e for e in found if e.is_balance and e not in graph]
    return FileGave(values, graph, [e for e in found if not e.is_balance], sources.fields_of(document_id))


def _short(day: date) -> str:
    return f"{short_day(day.isoformat())} {day.year}"


def _when(e: Entry) -> str:
    """ "23 Dec 2026", or "23 Dec 2021 to 23 Dec 2026" for a payment known only as a total between two days."""
    return _short(e.day) if e.since is None else f"{_short(e.since)} to {_short(e.day)}"


def _phrase(holding: Holding, field: str) -> str:
    if field == "account_number":
        return f"the {_number_named(holding)}"
    if field in FORECAST_LABELS:
        return f"the forecast at {_forecast_age(holding)}"
    return FIELD_PHRASES.get(field, f"the {field.replace('_', ' ')}")


def gave(sources: Sources, document_id: str) -> tuple[Bit, ...]:
    """What a file gave a pension, in a sentence: "Gave the value, the pension number, what was paid in, and the graph,
    read off its line."; () when nothing says it gave anything. No amount is in it: the marks hold them."""
    x = _file_gave(sources, document_id)
    newest = newest_balance(sources.standing)
    said: list[str] = []
    if len(x.values) == 1:
        said.append("the value" if x.values[0] == newest else f"the value on {day_text(x.values[0].day)}")
    elif x.values:
        said.append(f"{len(x.values)} values")
    said += dict.fromkeys(_phrase(sources.holding, f) for f in x.fields)  # a forecast's figures are said once
    if any(e.type in MONEY_IN for e in x.payments):
        said.append("what was paid in")
    if any(e.type not in MONEY_IN for e in x.payments):
        said.append("what was taken out")
    if not said and not x.graph and text_attr(sources.holding, DETAILS_FROM) == document_id:
        said.append("the key details")
    if not x.graph:
        return (Bit(text=f"Gave {list_words(said)}."),) if said else ()
    return (Bit(text=f"Gave {', '.join([*said, f'and {GRAPH_GAVE}' if said else GRAPH_GAVE])}."),)


def marks(sources: Sources, document_id: str) -> tuple[GaveMark, ...]:
    """Every figure a file gave a pension, with where it is read on the photo when that is known. The values read off
    its graph are one mark, the line they were read off."""
    x, ccy = _file_gave(sources, document_id), sources.holding.record.ccy

    def mark(what: str, label: str, fig: Fig | None = None, text: str | None = None) -> GaveMark:
        spot = sources.given[what].place
        return GaveMark(id=what, label=label, fig=fig, text=text, top=spot.top, height=spot.height)

    def payment(e: Entry) -> GaveMark:
        is_in = e.type in MONEY_IN
        label = f"{'Paid in' if is_in else 'Taken out'}, {_when(e)}"
        return mark(event_name(e.seq), label, paise_fig(e.amount, ccy, "+" if is_in else MINUS))

    def detail(field: str) -> GaveMark:
        if field == "account_number":  # the number itself is private, and a mark's words are not
            return mark(field, number_label(sources.holding))
        fig, text = said_of(field, sources.holding.state.attrs.get(field))
        label = FORECAST_LABELS.get(field) or capital(_phrase(sources.holding, field).removeprefix("the "))
        return mark(field, label, fig, text)

    out = [mark(event_name(e.seq), f"The value, {_short(e.day)}", paise_fig(e.amount, ccy)) for e in x.values]
    out += [payment(e) for e in x.payments]
    if x.graph:
        spots = [spot for e in x.graph if (spot := sources.given[event_name(e.seq)].place).top is not None]
        top = min((p.top for p in spots if p.top is not None), default=None)
        foot = max((p.top + p.height for p in spots if p.top is not None and p.height is not None), default=None)
        out.append(
            GaveMark(
                id=GRAPH_MARK,
                label="The graph",
                text=f"{plural(len(x.graph), 'value')} read off its line",
                top=top,
                height=None if top is None or foot is None else foot - top,
            )
        )
    return (*out, *(detail(f) for f in x.fields))


def value_source(sources: Sources) -> RowSource | None:
    """The file the newest value came from, naming what it lights on the photo: the value's own line, or the graph's
    when it was read off it."""
    newest = newest_balance(sources.standing)
    source = sources.of(newest) if newest is not None else None
    if newest is None or source is None or source.file is None:
        return source
    return source.model_copy(update={"mark": GRAPH_MARK if _is_graph(sources, newest) else event_name(newest.seq)})

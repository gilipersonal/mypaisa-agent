"""Home's Overview, composed from the household's figures (MA-388, home-slice-design §6.4): the hero, What we own and
owe, each country, each member, liquid and locked, how the debts run off, what matures next and the largest assets,
each card ported from the stub function that draws it (`web/src/lib/stub/overview.ts`), word for word.

The cards the stub still draws from its own figures (`HELD_CARDS`) are held: the backend emits a place-holder in their
place (`held_card`), and the web fills it from the stub. Arun's answer D2 (11 Dec 2026, "Never show the words"): the
head and the foot never say "Illustrative figures"."""

from collections.abc import Collection, Sequence
from decimal import Decimal

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import (
    AxisTick,
    CardRow,
    Chip,
    DueItem,
    DuePart,
    Fig,
    Hero,
    LinkPart,
    ListPart,
    Meter,
    MetersPart,
    Overview,
    OwnOwePart,
    Part,
    RecordRow,
    RowsPart,
    RunoffItem,
    RunoffPart,
    StackItem,
    StackPart,
    StartItem,
    TextPart,
    ViewOption,
    WealthCard,
)
from mypaisa_agent.domain.rates import POUND
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, MONEY_WORDS, convert, rate_pair
from mypaisa_agent.wealth.record_words import SHORT_NAMES, lead_of
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share, js_round
from mypaisa_agent.wealth.rows import (
    asset_note,
    joint_line,
    money_attr,
    name_of,
    name_of_member,
    number_attr,
    owner_names,
    runoff_name,
    shared_as,
    statement_of,
    text_attr,
    value_edit,
)
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.tags import Named, named_of, side_of, was_due
from mypaisa_agent.wealth.totals import (
    INDIA,
    RUPEE,
    UK,
    Totals,
    amount_of,
    assets_of,
    debts_of,
    gbp_of,
    in_display,
    total_of,
    totals,
    weighed,
)
from mypaisa_agent.wealth.words import (
    COUNTRY_LONG,
    COUNTRY_SHORT,
    NUMBER_WORDS,
    day_label,
    day_parts,
    list_words,
    month_before,
    months_between,
    number_word,
    percent_text,
    plural,
    rate_pct_text,
)

# The cards the stub still draws in api mode (home-slice-design §6.4, §12.3): held here, filled by the web.
HELD_CARDS: tuple[str, ...] = ("due", "cash-flow", "moved", "saving", "invested-owed")
HOUSEHOLD_LABEL = "Household"
FOOT = "Figures from the engine and the price registry; nothing here can trade."
EMPTY_LINE = "Tell MyPaisa about one thing you own or owe, in your own words. The engine does the sums."
# Each member's share, in the board's words: never a pronoun picked by name (MA-380).
SHARE_LINE = "their own records and their share of the joint ones"
JOINT_NAMED = 3  # the joint records By member names before it counts the rest
LARGEST = 5
# The board writes a curly apostrophe (U+2019) in its words; it is spelt as its escape here.
SAVE_NOTE = "Save writes a correction with its audit row. Net worth follows, the engine\u2019s figure."
CARD_CLASS = "cards"
AXIS_STEP = 5  # the run-off axis marks every fifth year
TENTHS = Decimal(1000)
TEN = Decimal(10)


def money(n: Decimal, currency: Currency, pre: str | None = None, post: str | None = None) -> Fig:
    """A whole figure with the words that travel with it (`overview.ts` `money`): an empty word is left out."""
    return Fig(amount=js_round(n), currency=currency, pre=pre or None, post=post or None)


def country_short(code: str) -> str:
    """A country's short name, "UK" or "India"; a country the stub does not know reads as its code."""
    return COUNTRY_SHORT.get(code, code)


def held_card(card_id: str) -> WealthCard:
    """The place-holder for a card the stub still draws (home-slice-design §6.4)."""
    return WealthCard(id=card_id, title="", aside="", parts=())


def resolve_view(reader: Reader, view: str) -> str:
    """`view` when it is the household or one of the reader's tabs; else the household (§4.5, AC3)."""
    return view if view == HOUSEHOLD_VIEW or view in reader.tabs else HOUSEHOLD_VIEW


def views_of(h: HouseholdFigures, reader: Reader) -> tuple[ViewOption, ...]:
    """Household; Me when the reader has their own tab; then each other tab by name, in the members' order."""
    me = reader.member.member_id
    views = [ViewOption(id=HOUSEHOLD_VIEW, label=HOUSEHOLD_LABEL)]
    if me in reader.tabs:
        views.append(ViewOption(id=me, label="Me"))
    views.extend(ViewOption(id=tab, label=name_of_member(h, tab)) for tab in reader.tabs if tab != me)
    return tuple(views)


# ---------- the hero ----------


def rate_line(h: HouseholdFigures, currency: Currency) -> str:
    """The rate the figures in force are at, and its day (MA-213): in pounds the rupee's, which the rupee records
    convert at; in rupees, dollars or euros, that currency's; then the close the prices are at, when it is known."""
    pair = rate_pair(RUPEE if currency == POUND else currency, h.rates)
    line = f"{pair} · ECB reference rate, {day_label(h.rates.day.isoformat())}"
    close = h.rates.prices_close
    return line if close is None else f"{line} · prices at the {day_label(close.isoformat())} close"


def hero(h: HouseholdFigures, currency: Currency, d: Totals) -> Hero:
    """Net worth in the member's currency (`netWorth`'s own figure: what Assets and Debts total in it, the one less the
    other), the records it is across, and the rate and close it is at (`overview.ts` `hero`, with no change)."""
    over = f"Net worth · {day_label(h.today.isoformat())}"
    rate = rate_line(h, currency)
    if not h.holdings:
        return Hero(over=over, line=EMPTY_LINE, rate=rate)
    places = list(dict.fromkeys(x.record.country for x in [*assets_of(h), *debts_of(h)]))
    where = "the UK and India" if len(places) > 1 else ("India" if places[0] == INDIA else "the UK")
    return Hero(
        over=over,
        net=money(d.net, currency),
        line=f"Across {plural(d.n_assets + d.n_debts, 'record')} in {where}",
        rate=rate,
    )


# ---------- the cards ----------


def own_owe_card(view: str, currency: Currency) -> WealthCard:
    """Home's chart card (MA-359): it reads its own document for the view and currency it names."""
    return WealthCard(
        id="own-owe",
        title="What we own and owe",
        aside="",
        parts=(OwnOwePart(kind="ownowe", view=view, currency=currency),),
    )


def by_country(h: HouseholdFigures, view: str, t: Totals, d: Totals, c: Currency) -> WealthCard:
    def count(country: str) -> str:
        assets = sum(1 for x in assets_of(h) if x.record.country == country and weight(x.record.owners, view) > 0)
        debts = sum(1 for x in debts_of(h) if x.record.country == country and weight(x.record.owners, view) > 0)
        return f"{plural(assets, 'asset')}, {'1 loan' if debts == 1 else plural(debts, 'debt')}"

    inr = c == RUPEE
    uk_rest, india_rest = f"{count(UK)}, held in pounds", f"{count(INDIA)}, held in rupees{'' if inr else ':'}"
    uk = Meter(
        label=COUNTRY_LONG[UK],
        fig=money(d.uk, c),
        share=clamp_share(t.uk, t.net),
        tone="meter",
        note=f"{percent_text(t.uk, t.net)} · {uk_rest}",
        rest=uk_rest,
        aria=f"{COUNTRY_LONG[UK]} {percent_text(t.uk, t.net)}",
    )
    india = Meter(
        label=COUNTRY_LONG[INDIA],
        fig=money(d.ind, c),
        share=clamp_share(t.ind, t.net),
        tone="meter",
        note=f"{percent_text(t.ind, t.net)} · {india_rest}",
        rest=india_rest,
        note_fig=None if inr else money(t.ind_inr, RUPEE),
        aria=f"{COUNTRY_LONG[INDIA]} {percent_text(t.ind, t.net)}",
    )
    return WealthCard(
        id="by-country",
        title="By country",
        aside=f"in {MONEY_WORDS[c][0]}",
        parts=(MetersPart(kind="meters", items=(uk, india)),),
    )


def joint_words(h: HouseholdFigures, *, apart: bool = False) -> str:
    """The joint records, the largest first, as By member names them (MA-380): built from the records and their
    owners, so a third member's share is named as the others are. `apart` ranks what is owned and then what is owed, so
    the order says of no asset that it is worth more than a loan (MA-479)."""

    def ranked_of(held: Sequence[Holding]) -> list[Holding]:
        joint = [x for x in held if len(x.record.owners) > 1]
        return sorted(joint, key=lambda x: gbp_of(x, h.rates), reverse=True)  # stable: ties keep their order

    owned, owed = assets_of(h), debts_of(h)
    ranked = [*ranked_of(owned), *ranked_of(owed)] if apart else ranked_of([*owned, *owed])
    if not ranked:
        return "No joint records: each is one member\u2019s."
    named = [f"{name_of(x)}, {shared_as(h, x.record.owners)}" for x in ranked[:JOINT_NAMED]]
    more = len(ranked) - len(named)
    listed = "; ".join([*named, *([f"and {plural(more, 'more record')}"] if more > 0 else [])])
    return f"Joint, by share: {listed}."


def by_member(h: HouseholdFigures, t: Totals, d: Totals, c: Currency) -> WealthCard:
    meters = tuple(
        Meter(
            label=m.name,
            fig=money(shown.net, c),
            share=clamp_share(m.net, t.net),
            tone="meter",
            note=f"{percent_text(m.net, t.net)} · {SHARE_LINE}",
            rest=SHARE_LINE,
            aria=f"{m.name} {percent_text(m.net, t.net)}",
        )
        for m, shown in zip(t.members, d.members, strict=True)
    )
    return WealthCard(
        id="by-member",
        title="By member",
        aside="joint records by share",
        parts=(
            MetersPart(kind="meters", items=meters),
            TextPart(kind="text", text=joint_words(h), to_viewer=joint_words(h, apart=True)),
        ),
    )


def _matures(x: Holding) -> str:
    return text_attr(x, "maturity_date") or ""


def due_words(n: int) -> str:
    """The records whose day has gone by, as their tags say it (MA-491): "1 was due", "2 were due"."""
    return f"{n} {'was' if n == 1 else 'were'} due"


def fixed_words(n: int, due: int = 0) -> str:
    """The fixed terms, counted: "20 pay out at maturity"; "18 pay out at maturity, 2 were due" when `due` of them have
    seen their day go by."""
    coming = n - due
    paying = f"{coming} {'pays' if coming == 1 else 'pay'} out at maturity"
    said = [paying] if coming or not due else []
    return ", ".join([*said, due_words(due)] if due else said)


def locked_words(n: Named, ages: Collection[Decimal]) -> str:
    """What is locked, by name: "one home, and one pension that unlocks at 57", "two pensions that unlock at 57 and 60".
    A count too large for a word puts them all in digits."""
    count = str if max(n) >= len(NUMBER_WORDS) else number_word
    at = f" at {list_words([decimal_text(age) for age in sorted(set(ages))])}" if ages else ""
    said = [
        f"{count(k)} {one if k == 1 else many}"
        for k, one, many in (
            (n.homes, "home", "homes"),
            (n.pensions, f"pension that unlocks{at}", f"pensions that unlock{at}"),
            (n.policies, "policy", "policies"),
            (n.ppfs, "PPF", "PPFs"),
        )
        if k > 0
    ]
    return ", and ".join(part for part in (", ".join(said[:-1]), *said[-1:]) if part)


def liquidity(h: HouseholdFigures, view: str, t: Totals, d: Totals, c: Currency) -> WealthCard:
    """Liquid now, fixed term and locked, of what the view owns, each record where its tag puts it (`tags.py`); the next
    fixed term to pay out; the homes, pensions, policies and PPFs that are locked."""
    today = h.today.isoformat()
    mine = [x for x in assets_of(h) if weight(x.record.owners, view) > 0]
    locked = [x for x in mine if side_of(x, today) == "locked"]
    terms = [x for x in mine if side_of(x, today) == "fixed"]
    paying = [
        (x, at_maturity)
        for x in terms
        if _matures(x) >= today and (at_maturity := money_attr(x, "at_maturity")) is not None
    ]
    paying.sort(key=lambda pair: _matures(pair[0]))  # stable: the first of a day is the one listed first
    ages = [age for x in locked if (age := number_attr(x, "unlocks_at")) is not None]
    locked_note = locked_words(named_of(locked), ages)

    def pc(n: Decimal) -> str:
        return f"{decimal_text(WIDE.divide(js_round(WIDE.multiply(clamp_share(n, t.own), TENTHS)), TEN))}%"

    fixed_note = fixed_words(t.n_fixed, sum(1 for x in terms if was_due(x, today)))
    if paying:
        after, at_maturity = paying[0]
        short = SHORT_NAMES.get(after.record.record_id)
        fixed = StackItem(
            label="Fixed term",
            fig=money(d.fixed, c),
            share=clamp_share(t.fixed, t.own),
            tone="chart-5",
            note=f"{fixed_note}; next {short if short is not None else name_of(after)},",
            note_fig=money(at_maturity, after.record.ccy),
            note_after=f"on {day_label(_matures(after))}",
        )
    else:
        fixed = StackItem(
            label="Fixed term",
            fig=money(d.fixed, c),
            share=clamp_share(t.fixed, t.own),
            tone="chart-5",
            note=fixed_note,
        )
    stack = StackPart(
        kind="stack",
        aria=f"Liquid now {pc(t.liquid)}, fixed term {pc(t.fixed)}, locked {pc(t.locked)} of what we own",
        items=(
            StackItem(
                label="Liquid now",
                fig=money(d.liquid, c),
                share=clamp_share(t.liquid, t.own),
                tone="chart-2",
                note=f"{plural(t.n_liquid, 'record')}: cash, savings, funds and shares",
            ),
            fixed,
            StackItem(
                label="Locked",
                fig=money(d.locked, c),
                share=clamp_share(t.locked, t.own),
                tone="chart-4",
                note=locked_note or "nothing locked",
            ),
        ),
    )
    return WealthCard(
        id="liquidity", title="Liquid and locked", aside=f"{percent_text(t.locked, t.own)} is locked", parts=(stack,)
    )


def debt_note(h: HouseholdFigures, x: Holding) -> str:
    """A debt's note: where, whose, and a fixed rate's term, as "UK · joint 50% each · fixed 4.39% to 30 Jun 2028 ·"."""
    owners = x.record.owners
    whose = f"joint {decimal_text(owners[0].share_pct)}% each" if len(owners) > 1 else owner_names(h, owners)
    rate, rate_note = number_attr(x, "rate"), text_attr(x, "rate_note")
    fixed = ""
    if rate is not None and rate_note is not None and rate_note.startswith("fixed to "):
        fixed = f" · fixed {rate_pct_text(rate)} {rate_note[len('fixed ') :].split(',')[0]}"
    return f"{country_short(x.record.country)} · {whose}{fixed} ·"


def runoff(h: HouseholdFigures, view: str, d: Totals, c: Currency) -> WealthCard:
    today = h.today.isoformat()
    loans: list[tuple[Holding, Decimal, str, int]] = []
    for x in debts_of(h):
        w, ends = weight(x.record.owners, view), text_attr(x, "ends")
        if w > 0 and amount_of(x) > 0 and ends:
            loans.append((x, w, ends, months_between(today, ends)))
    loans.sort(key=lambda loan: loan[3])  # stable: ties keep their order
    span = loans[-1][3] if loans else 0
    items: list[RunoffItem] = []
    for x, w, ends, months in loans:
        payment = money_attr(x, "payment")
        name = name_of(x)
        items.append(
            RunoffItem(
                id=x.record.record_id,
                name=runoff_name(name),
                fig=money(WIDE.multiply(amount_of(x), w), x.record.ccy),
                share=clamp_share(Decimal(months), Decimal(span)),
                note=debt_note(h, x),
                note_fig=None if payment is None else money(payment, x.record.ccy, post=" a month"),
                ends=f"paid off {day_label(ends, with_year=True)}",
                aria=f"{name.split(' · ')[0].strip()}, {plural(months, 'month')} left",
            )
        )
    axis: list[AxisTick] = []
    if loans:
        last_ends = loans[-1][2]
        start, end = h.today.year, day_parts(last_ends).year
        axis.append(AxisTick(label="Now", at=ZERO))
        year = -(-(start + 1) // AXIS_STEP) * AXIS_STEP
        while year < int(end):
            at = clamp_share(Decimal(months_between(today, f"{year}-01-01")), Decimal(span))
            axis.append(AxisTick(label=str(year), at=at))
            year += AXIS_STEP
        last = day_parts(last_ends)
        axis.append(AxisTick(label=f"{last.month} {last.year}", at=ONE))
    return WealthCard(
        id="runoff",
        title="What we owe, and how it runs off",
        aside="in all",
        aside_fig=money(d.owe, c),
        parts=(RunoffPart(kind="runoff", items=tuple(items), axis=tuple(axis)), _cleared_card(h, view)),
    )


def _cleared_card(h: HouseholdFigures, view: str) -> TextPart:
    """A card whose last statement was paid in full, with that statement; else the run-off's own line. No day is said:
    the day it was due is not the day it was paid (MA-496)."""
    tail = "Each loan frees its payment when it ends."
    for x in debts_of(h):
        statement = statement_of(x)
        if (
            x.spec.grouping.class_name == CARD_CLASS
            and amount_of(x) == 0
            and statement is not None
            and statement.balance > 0
            and weight(x.record.owners, view) > 0
        ):
            return TextPart(
                kind="text",
                text=f"{name_of(x)}: nothing owed; {month_before(statement.day or statement.due)}'s",
                fig=money(statement.balance, x.record.ccy),
                after=f"was paid in full. {tail}",
            )
    return TextPart(kind="text", text=tail)


def maturing(h: HouseholdFigures, view: str) -> WealthCard:
    """Every asset in the view with a maturity day, the soonest first: what it pays then, or the sum a policy assures,
    or what it is worth now."""
    items: list[DueItem] = []
    for x in sorted((x for x in assets_of(h) if _matures(x) and weight(x.record.owners, view) > 0), key=_matures):
        ccy = x.record.ccy
        who = f"{country_short(x.record.country)} · {owner_names(h, x.record.owners)}"
        now = f"{who} · {rate_pct_text(number_attr(x, 'rate'))} · now"
        at_maturity, assured = money_attr(x, "at_maturity"), money_attr(x, "sum_assured")
        if at_maturity is not None:
            asks = Chip(tone="pause", text="Asks you")
            item = _matures_on(x, now, money(amount_of(x), ccy), asks, fig=money(at_maturity, ccy))
        elif assured is not None:
            item = _matures_on(x, f"{who} · sum assured", money(assured, ccy), Chip(tone="neutral", text="Policy"))
        else:
            item = _matures_on(x, now, money(amount_of(x), ccy), Chip(tone="neutral", text=x.record.kind.upper()))
        items.append(item)
    return WealthCard(
        id="maturing",
        title="Maturing next",
        aside="what the fixed terms pay",
        parts=(DuePart(kind="due", items=tuple(items)),),
    )


def _matures_on(x: Holding, note: str, note_fig: Fig, chip: Chip, fig: Fig | None = None) -> DueItem:
    p = day_parts(_matures(x))
    return DueItem(
        id=x.record.record_id,
        today=False,
        weekday=p.weekday,
        day=p.day,
        month=p.month,
        year=p.year,
        title=name_of(x),
        note=note,
        note_fig=note_fig,
        fig=fig,
        chip=chip,
    )


def largest(h: HouseholdFigures, reader: Reader, view: str, c: Currency) -> WealthCard:
    """The five largest assets in the view, by their pounds, each in its own currency with the member's beside it when
    that differs ("≈ £97,778" in pounds; plain in rupees, dollars and euros); the rest counted in one line."""
    ranked = sorted(weighed(assets_of(h), view, h.rates), key=lambda x: x.gbp, reverse=True)  # stable
    top, others = ranked[:LARGEST], ranked[LARGEST:]
    rows: list[RecordRow] = []
    for x in top:
        a, w = x.holding, x.weight
        ccy = a.record.ccy
        name = name_of(a)
        part = WIDE.multiply(amount_of(a), w)
        edit = value_edit(reader, a, SAVE_NOTE)
        rows.append(
            RecordRow(
                id=a.record.record_id,
                lead=lead_of(a.record.record_id, name),
                name=name,
                place=f"{country_short(a.record.country)} · {CURRENCY_SYMBOL[ccy]}",
                joint=joint_line(h, a.record.owners),
                note=asset_note(h, a),
                fig=money(part, ccy),
                alt=None if ccy == c else money(convert(part, ccy, c, h.rates), c, "≈ " if c == POUND else None),
                # The pencil corrects the record's own value, so it shows only where the row shows all of it (MA-201).
                edit=edit if w == 1 else None,
            )
        )
    parts: list[Part] = [RowsPart(kind="rows", items=tuple(rows))]
    if others:
        parts.append(
            TextPart(
                kind="text",
                text=f"{plural(len(others), 'more record')},",
                fig=money(total_of(others, c, h.rates), c),
                after="in all.",
            )
        )
    parts.append(LinkPart(kind="link", text="All assets", href="/assets"))
    return WealthCard(id="largest", title="Largest assets", aside="each in its own currency", parts=tuple(parts))


# ---------- an empty household ----------

SAY_IT = WealthCard(
    id="say-it",
    title="Say it the way you would to a friend",
    aside="in the chat",
    parts=(
        TextPart(
            kind="text",
            text=(
                '"£5,000 in Monzo savings, instant access." "Our flat in Pune, bought for 65 lakh in 2015." "The '
                'mortgage with Nationwide, £1,456 a month." The agent asks only what is missing, one thing at a time, '
                "and nothing is saved until you Confirm."
            ),
        ),
        TextPart(
            kind="text",
            text=(
                "Your net worth, each country, each member, what is liquid and what is due will build here as records "
                "arrive, in pounds or rupees."
            ),
        ),
    ),
)
START = WealthCard(
    id="start",
    title="Or start from one of these",
    aside="each opens the chat",
    parts=(
        ListPart(
            kind="list",
            items=(
                StartItem(
                    id="savings",
                    icon="piggy-bank",
                    title="A savings account or cash",
                    note="Which bank, and roughly how much",
                    action="Open in chat",
                ),
                StartItem(
                    id="property",
                    icon="house",
                    title="A property, in the UK or India",
                    note="Where, whose, and what it is worth to you",
                    action="Open in chat",
                ),
                StartItem(
                    id="debt",
                    icon="landmark",
                    title="A loan, a mortgage or a card",
                    note="Who lends, the payment, and when it ends",
                    action="Open in chat",
                ),
                StartItem(
                    id="statement",
                    icon="file-text",
                    title="A statement or a screenshot",
                    note="A PDF, CSV or picture; the agent reads it and asks",
                    action="Open in chat",
                ),
            ),
        ),
        TextPart(
            kind="text",
            text="No form here creates a record: each of these starts a conversation, and only Confirm saves.",
        ),
    ),
)


# ---------- the Overview ----------


def compose_overview(h: HouseholdFigures, reader: Reader, view: str, currency: Currency) -> Overview:
    """Home's Overview for `reader`, in `view` (the household when the reader has no tab for it) and `currency`
    (`overview.ts` `buildOverview`, with the stub's own cards held)."""
    known = resolve_view(reader, view)
    t, d = totals(h, known), in_display(h, known, currency)  # shares are of the pounds, figures in the currency
    views = views_of(h, reader)
    who = next((v.label for v in views if v.id == known), HOUSEHOLD_LABEL)
    own_owe = CardRow(layout="one", columns=((own_owe_card(known, currency),),))
    rows: Sequence[CardRow]
    if not h.holdings:
        rows = (own_owe, CardRow(layout="one", columns=((SAY_IT, START),)))
    else:
        left = [held_card("cash-flow"), by_country(h, known, t, d, currency)]
        if known == HOUSEHOLD_VIEW:
            left.append(by_member(h, t, d, currency))
        right = [liquidity(h, known, t, d, currency), held_card("due"), runoff(h, known, d, currency)]
        rows = (
            own_owe,
            CardRow(layout="two", columns=(tuple(left), tuple(right))),
            CardRow(layout="two", columns=((maturing(h, known),), (largest(h, reader, known, currency),))),
        )
    return Overview(
        empty=not h.holdings,
        head=f"{who} · {day_label(h.today.isoformat())}",
        view=known,
        views=views,
        currency=currency,
        hero=hero(h, currency, d),
        rows=tuple(rows),
        foot=FOOT,
    )

"""The turning islands of Home and Assets (MA-497, docs/backend/isles-design.md): what is owned as five islands with its
records standing on them, and what is owed as stones.

Nothing is added up here. An island is Assets' own group and its part of Assets' chart (`wealth/assets.py`), what a
member or a country has of it is Home's own picks (`wealth/home_page.py`), and a stone is Home's own loan, so an island
never says a figure its page does not. What is worked out here is only a length, a part of one figure over another, and
the short words a picture has room for. A viewer's lengths are taken out by the services (`UNDRAWN`). What search reads
beside them (MA-502) is who each record is with, when a home being built is handed over, and the finer types of an
island, which share out the island's own total. Pure: no I/O."""

from collections.abc import Callable, Mapping, Sequence
from decimal import ROUND_HALF_UP, Decimal
from typing import Final, NamedTuple, get_args

from mypaisa_agent.domain.assets import (
    AssetFigures,
    AssetFilters,
    AssetsPage,
    Change,
    ChartPart,
    KindId,
    LiquidityId,
    ListGroup,
    ListRow,
)
from mypaisa_agent.domain.bits import AssetWhat
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.home_page import Bar, Home, HomeLoan, Pick
from mypaisa_agent.domain.isles import (
    Isle,
    IslePart,
    Isles,
    IslesOf,
    IslesOfKind,
    IsleSoon,
    IsleStone,
    IsleThing,
    IsleType,
)
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.assets import compose_assets, matures, owner_name, possession_month
from mypaisa_agent.wealth.charts import days_between
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL
from mypaisa_agent.wealth.home import resolve_view
from mypaisa_agent.wealth.home_page import (
    ALL,
    Ctx,
    Owned,
    Piece,
    compose_home,
    country_bars,
    owned,
    picks_of,
    whole_bars,
    worth,
)
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.parts import alt_of
from mypaisa_agent.wealth.record_words import BEING_BUILT, kind_word
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share, sum_of
from mypaisa_agent.wealth.rows import money_attr, name_of, place_in, text_attr
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.tags import NO_DATE
from mypaisa_agent.wealth.totals import RUPEE, amount_of, assets_of, debts_of, member_name, owned_in, share_held
from mypaisa_agent.wealth.words import plural

UNDER_A_HOME: Final = frozenset({"mortgage", "home_loan"})  # the debts that bought a home
BY_WHAT: Final = frozenset({"mortgage", "car_loan"})  # those a small label calls by what they are, not by their lender
YEAR_TEXT: Final = len("2029")
PRICED: Final[frozenset[AssetWhat]] = frozenset({"share", "mutual_fund", "oeic", "etf", "commodity"})
WHOSE: Final[frozenset[KindId]] = frozenset({"pensions", "cash"})  # the things told apart by whose they are
# The door's word for each tag (`web/src/lib/wealth/tags.ts`), as a part of an island is called.
SOON_WORDS: Final[Mapping[LiquidityId, str]] = {
    "liquid": "Liquid",
    "marketable": "Marketable",
    "fixed_term": "Fixed term",
    "locked_in": "Locked in",
    "illiquid": "Illiquid",
}


# ---------- short words ----------


class Step(NamedTuple):
    """From how much an amount is said in this unit, once rounded; what one of them is; to how fine; and its word."""

    least: Decimal
    each: Decimal
    fine: Decimal
    word: str


WHOLE, TENTH, HUNDREDTH = ONE, Decimal("0.1"), Decimal("0.01")
STEPS: Final = (
    Step(Decimal(999_995_000), Decimal(1_000_000_000), HUNDREDTH, "bn"),
    Step(Decimal(999_500), Decimal(1_000_000), HUNDREDTH, "m"),
    Step(Decimal(9_950), Decimal(1_000), WHOLE, "k"),
    Step(Decimal(1_000), Decimal(1_000), TENTH, "k"),
)
RUPEE_STEPS: Final = (
    Step(Decimal(9_995_000), Decimal(10_000_000), HUNDREDTH, " Cr"),
    Step(Decimal(100_000), Decimal(100_000), TENTH, " L"),
)


def brief(f: Fig) -> str:
    """A figure in the few letters a row of five has room for: "£655k", "£1.18m", "₹23.9 L", "₹7.22 Cr". One too small
    to shorten is said whole. Rounded once, from the figure shown."""
    for step in RUPEE_STEPS if f.currency == RUPEE else STEPS:
        if f.amount >= step.least:
            n = WIDE.divide(f.amount, step.each).quantize(step.fine, rounding=ROUND_HALF_UP, context=WIDE)
            return f"{CURRENCY_SYMBOL[f.currency]}{n:,}{step.word}"
    return format_money(f.amount, f.currency, whole=True)


OPENS, CLOSES = "([", ")]"
MARKS: Final = ("…", "..", "*", "•", "#")  # what stands for the digits of an account number that are not shown
SAID_BEFORE: Final = frozenset({"a/c", "acc", "acct", "account", "ending", "ends"})
BETWEEN: Final = frozenset({"in", "no", "number"})
LONG, FOUR, SOME = 6, 4, 3  # digits in one word that are an account number; in a group of one; and after its name


def _outside(name: str) -> str:
    """What stands in no brackets; a bracket never closed takes the rest with it."""
    out, depth = list[str](), 0
    for letter in name:
        if letter in OPENS:
            depth += 1
        elif letter in CLOSES:
            depth = max(0, depth - 1)
        elif depth == 0:
            out.append(letter)
    return "".join(out)


def _numbers(words: Sequence[str]) -> set[int]:
    """Which of `words` could be an account number, whole or the end of one: many digits in a word, a few behind dots,
    stars or crosses or after the word for it, or digits in fours. "Nifty 500" and "Term Deposit 5 yr" have none."""
    found = set[int]()
    for i, word in enumerate(words):
        n, low = sum(c.isdigit() for c in word), word.lower()
        if n and (n >= LONG or low.startswith("xx") or any(m in word for m in MARKS)):
            found.add(i)
        if len(word) == n == FOUR and i + 1 < len(words) and words[i + 1].isdigit():
            found |= {i, i + 1}
        at = i - 1
        while at > 0 and words[at].lower().strip(".:") in BETWEEN:
            at -= 1
        if n >= SOME and at >= 0 and words[at].lower().strip(".:") in SAID_BEFORE:
            found |= set(range(at, i + 1))
    return found


def bare(name: str) -> str:
    """A name with nothing in brackets and nothing that could be an account number."""
    words = _outside(name).split()
    numbers = _numbers(words)
    return " ".join(w for i, w in enumerate(words) if i not in numbers).strip(" ·,-")


def first_of(name: str) -> str:
    """A name before its first dot: "Savings · Lotus Bank" is "Savings"."""
    return bare(name.partition(" · ")[0])


# ---------- what the islands are made from ----------


class Ring(NamedTuple):
    """Whose islands, and what they are made from: Assets' page, Home's picks by id and what it splits them from, each
    asset by its record's id, and the largest amount among the islands and the stones."""

    c: Ctx
    a: AssetFigures
    page: AssetsPage
    picks: Mapping[str, Pick]
    own: Owned
    records: Mapping[str, Holding]
    most: Decimal


def of_kind(kind: str) -> Callable[[Piece], bool]:
    return lambda piece: piece.kind == kind


def id_of(bar_id: str) -> str:
    """The id in a pick's: "akash" of "member:akash"."""
    return bar_id.partition(":")[2]


# ---------- the things ----------


def thing_short(r: Ring, kind: KindId, x: Holding, row: ListRow) -> str:
    """What a small label can say of a record: a deposit's day, as its tag says it, so a day gone by reads as gone by
    (lesson 72); else its name before its first dot, and whose it is where that is what tells it apart and the name does
    not say so already."""
    when = row.tags.when if row.tags is not None else None
    if kind == "deposits" and when is not None and when != NO_DATE:
        return when
    name = first_of(row.name) or kind_word(x.record.kind)
    if kind not in WHOSE or r.c.view != HOUSEHOLD_VIEW:
        return name
    owners = x.record.owners
    whose = "Joint" if len(owners) > 1 else owner_name(r.a, owners)
    return name if whose.lower() in name.lower().split() else f"{name} · {whose}"


def went(change: Change | None, now: Decimal) -> tuple[Decimal | None, Decimal | None]:
    """How much of what a record is worth now it rose by, and how much it fell by, each held to the whole: from its own
    change and nothing else, so neither when it has none. One that fell to nothing fell by all of it."""
    if change is None:
        return None, None
    by = clamp_share(change.fig.amount, now) if now > 0 else ONE
    return (by, ZERO) if change.way == "up" else (ZERO, by)


def gone_of(x: Holding, today: str) -> Decimal | None:
    """How far a record is from the day it opened to the day it pays; None with either not on record."""
    opened, day = text_attr(x, "opened"), matures(x)
    if not opened or not day or opened >= day:
        return None
    return clamp_share(Decimal(days_between(opened, today)), Decimal(days_between(opened, day)))


def owners_of(h: HouseholdFigures, x: Holding) -> tuple[str, ...]:
    """The members a record counts for, in the household's order."""
    ids = dict.fromkeys([*(m.member_id for m in h.members), *(o.member for o in x.record.owners)])
    return tuple(i for i in ids if weight(x.record.owners, i) > 0)


def held_at(r: Ring, x: Holding, row: ListRow) -> str | None:
    """The bank, provider or broker a record is with (MA-502): what its record says, else what stands after the last dot
    of its name ("Savings · Lotus Bank"), where that is not a member's name ("Savings · Mashu"). A fund's or a share's
    name ends in its plan ("Flexi Cap · Direct Growth"), so only its record says it. Never in brackets and never an
    account number; None where neither says."""
    said = text_attr(x, "held_with")
    if said is None and row.what in PRICED:
        return None
    if said is None:
        _, dot, last = row.name.rpartition(" · ")
        said = last if dot else ""
        if said.strip().casefold() in {member_name(m).casefold() for m in r.c.h.members}:
            return None
    return bare(said) or None


def handed_over(x: Holding) -> str | None:
    """When a home being built is handed over, as a year or a month: "2029", "2029-06" (MA-502). None for a record that
    says it any other way, which its note still does, and for one that is not being built."""
    text = text_attr(x, "expected_possession") or ""
    if x.record.kind not in BEING_BUILT:
        return None
    a_year = len(text) == YEAR_TEXT and text.isascii() and text.isdigit()
    return text if a_year or possession_month(x) is not None else None


def things_of(r: Ring, group: ListGroup) -> tuple[IsleThing, ...]:
    """Every record of a kind, in its rows' order, the largest first. One overdrawn or worth nothing has no size."""
    held = [(row, r.records[row.id]) for row in group.rows]
    values = [r.c.counts(amount_of(x), x) for _, x in held]
    largest = max(values)

    def thing(row: ListRow, x: Holding, value: Decimal) -> IsleThing:
        up, down = went(row.change, WIDE.multiply(amount_of(x), weight(x.record.owners, r.c.view)))
        return IsleThing(
            id=row.id,
            name=row.name,
            short=thing_short(r, group.id, x, row),
            href=row.href,
            fig=row.fig,
            alt=row.alt,
            note=row.note,
            part=clamp_share(value, largest),
            up=up,
            down=down,
            built=False if x.record.kind in BEING_BUILT else None,
            drawn=row.pic.share if row.pic is not None and row.pic.kind == "floors" else None,
            pays=matures(x) or None,
            gone=gone_of(x, r.c.today),
            locked=row.tags is not None and row.tags.liquidity == "locked_in",
            tags=row.tags,
            change=row.change,
            who=owners_of(r.c.h, x),
            where=row.where,
            what=row.what,
            form=row.form,
            held=held_at(r, x, row),
            handover=handed_over(x),
        )

    return tuple(thing(row, x, value) for (row, x), value in zip(held, values, strict=True))


# ---------- the islands ----------


def parts_of(
    bars: Sequence[Bar], things: Sequence[IsleThing], held: Callable[[IsleThing, str], bool]
) -> list[IslePart]:
    """An island's bars on Home, each with how many of its things it finds; one that finds none is left out."""
    counts = [sum(1 for t in things if held(t, id_of(bar.id))) for bar in bars]
    return [
        IslePart(id=id_of(bar.id), label=bar.label, fig=bar.fig, share=bar.share, count=n)
        for bar, n in zip(bars, counts, strict=True)
        if n
    ]


def types_of(r: Ring, group: ListGroup) -> tuple[IsleType, ...]:
    """What an island's records are (MA-502), each with how many and what they come to, which add up to the island: a
    type of one record kept in the page's own money says that record's own figure, and the others take what rounding
    leaves. The largest first; a viewer, who is sent no amount, gets them in `What`'s order, as the size of one would
    tell it is worth more than the next."""
    by: dict[AssetWhat, list[Holding]] = {}
    for row in group.rows:
        by.setdefault(row.what, []).append(r.records[row.id])
    words: list[AssetWhat] = [w for w in get_args(AssetWhat) if w in by]
    figs = share_held(
        [sum_of([r.c.counts(amount_of(x), x) for x in by[w]]) for w in words],
        [len(by[w]) == 1 and by[w][0].record.ccy == r.c.ccy for w in words],
        group.total.amount,
        r.c.ccy,
    )
    types = [
        IsleType(what=w, count=len(by[w]), fig=Fig(amount=n, currency=r.c.ccy))
        for w, n in zip(words, figs, strict=True)
    ]
    if r.c.reader.member.role is Role.VIEWER:
        return tuple(types)
    return tuple(sorted(types, key=lambda t: t.fig.amount, reverse=True))  # stable: ties keep the words' order


def isle_of(r: Ring, group: ListGroup, part: ChartPart, of: str) -> Isle:
    things, pick = things_of(r, group), r.picks.get(f"kind:{group.id}")
    return Isle(
        id=group.id,
        tone=group.tone,
        label=group.name,
        count=part.sub,
        fig=group.total,
        alt=part.alt,
        brief=brief(group.total),
        pct=f"{group.share_text} {of}",
        part=clamp_share(group.total.amount, r.most),
        changes=group.changes or (),
        who=() if pick is None else tuple(parts_of(pick.whose.members, things, lambda t, i: i in t.who)),
        where=() if pick is None else tuple(parts_of(pick.whose.countries, things, lambda t, i: t.where == i)),
        soon=tuple(
            IsleSoon(id=s.id, label=SOON_WORDS[s.id], fig=s.fig, share=s.share, count=s.count)
            for s in group.split or ()
        ),
        types=types_of(r, group),
        href=f"/assets/kind/{group.id}",
        things=things,
    )


# ---------- a member's or a country's part of them all ----------


def alts_of(c: Ctx) -> Mapping[str, Fig]:
    """Each member's and each country's figure in the currency beside the page's, as Home says it on a page in that
    currency."""
    beside = c._replace(ccy=alt_of(c.ccy))
    total, own = owned_in(c.h, c.view, beside.ccy), owned(beside)
    return {bar.id: bar.fig for bar in (*whole_bars(beside, own, total), *country_bars(beside, own, own.pieces, total))}


def shares_of(
    r: Ring, kinds: Sequence[Isle], bars: Sequence[Bar], held: Callable[[IsleThing, str], bool]
) -> list[IslesOf]:
    """The members or the countries, each with its part of every island: across the islands only where Home shows the
    reader that member's own part."""
    top = max((bar.fig.amount for bar in bars), default=ZERO)
    alts: Mapping[str, Fig] = alts_of(r.c) if bars else {}
    things = [t for k in kinds for t in k.things]
    there: list[KindId] = [k.id for k in kinds]

    def theirs(bar: Bar) -> Sequence[Piece]:
        at = id_of(bar.id)
        return r.own.members[at] if bar.id.startswith("member:") else [p for p in r.own.pieces if p.country == at]

    def split(bar: Bar) -> tuple[IslesOfKind, ...]:
        pick = r.picks.get(bar.id)
        if pick is None:
            return ()
        pieces = theirs(bar)
        slices = {id_of(x.id): x for x in pick.own.kinds}
        return tuple(
            IslesOfKind(
                id=k,
                share=slices[k].share,
                of_isle=clamp_share(worth(pieces, of_kind(k)), worth(r.own.pieces, of_kind(k))),
                fig=slices[k].fig,
                brief=brief(slices[k].fig),
            )
            for k in there
        )

    return [
        IslesOf(
            id=id_of(bar.id),
            label=bar.label,
            fig=bar.fig,
            alt=alts.get(bar.id),
            pct=bar.pct,
            share=clamp_share(bar.fig.amount, top),
            count=plural(sum(1 for t in things if held(t, id_of(bar.id))), "record"),
            kinds=split(bar),
        )
        for bar in bars
    ]


# ---------- the stones ----------


def stone_short(x: Holding, loan: HomeLoan) -> str:
    """What a small label can say of a debt: what a mortgage or a car loan is, and for the rest what tells it apart, the
    place in its brackets, or its lender where they say only how it is paid."""
    name, kind = name_of(x), x.record.kind
    what, _, place = name.partition(" · ")
    if kind in BY_WHAT or not place:
        return first_of(name) or bare(loan.short) or kind_word(kind)
    _, _, inside = name.partition("(")
    home = bare(place_in(inside.partition(")")[0])) if kind in UNDER_A_HOME else ""
    return home or bare(place) or bare(what) or kind_word(kind)


def stones_of(
    loans: Sequence[HomeLoan], debts: Mapping[str, Holding], most: Decimal, *, homes: bool
) -> tuple[IsleStone, ...]:
    """What is owed, the largest first, no two called the same where Home's buttons tell them apart."""
    shorts = [stone_short(debts[loan.id], loan) for loan in loans]

    def stone(loan: HomeLoan, short: str) -> IsleStone:
        x = debts[loan.id]
        borrowed, today = money_attr(x, "principal"), loan.left[0].fig
        return IsleStone(
            id=loan.id,
            name=loan.name,
            short=short if shorts.count(short) == 1 else bare(loan.short) or short,
            href=loan.href,
            fig=today,
            part=clamp_share(today.amount, most),
            on="property" if homes and x.record.kind in UNDER_A_HOME else None,
            repaid=clamp_share(WIDE.subtract(borrowed, amount_of(x)), borrowed) if borrowed else None,
        )

    stones = [stone(loan, short) for loan, short in zip(loans, shorts, strict=True)]
    return tuple(sorted(stones, key=lambda s: s.fig.amount, reverse=True))  # stable: ties keep Home's order


# ---------- the documents ----------


def isles_of(
    a: AssetFigures, reader: Reader, view: str, page: AssetsPage, loans: Sequence[HomeLoan] | None = None
) -> Isles | None:
    """The islands of `page`, which is Assets with no filter set, and with Home's `loans` the stones; None when there is
    neither."""
    chart = page.summary.chart
    if chart is None:
        msg = "the islands are of the whole page, never of what a filter leaves of it"
        raise ValueError(msg)
    c = Ctx(a.figures, reader, resolve_view(reader, view), page.currency, a.figures.today.isoformat())
    own = owned(c)
    groups = [g for g in page.groups if worth(own.pieces, of_kind(g.id)) > 0]
    if not groups and not loans:
        return None
    r = Ring(
        c=c,
        a=a,
        page=page,
        picks={p.id: p for p in picks_of(c, owned_in(c.h, c.view, c.ccy))},
        own=own,
        records={x.record.record_id: x for x in assets_of(c.h)},
        most=max([ZERO, *(g.total.amount for g in groups), *(x.left[0].fig.amount for x in loans or ())]),
    )
    parts = {p.id: p for p in chart.switches[0].parts}
    kinds = [isle_of(r, g, parts[g.id], chart.of) for g in groups]
    whole = r.picks.get(ALL)
    stones = None
    if loans is not None:
        debts = {x.record.record_id: x for x in debts_of(c.h)}
        stones = stones_of(loans, debts, r.most, homes=any(k.id == "property" for k in kinds))
    return Isles(
        today=c.today,
        kinds=tuple(kinds),
        stones=stones,
        members=() if whole is None else tuple(shares_of(r, kinds, whole.whose.members, lambda t, i: i in t.who)),
        places=() if whole is None else tuple(shares_of(r, kinds, whole.whose.countries, lambda t, i: t.where == i)),
    )


def compose_assets_page(
    a: AssetFigures, reader: Reader, view: str, currency: Currency, filters: AssetFilters
) -> AssetsPage:
    """Assets, with the islands of the whole view when no filter is set."""
    page = compose_assets(a, reader, view, currency, filters)
    return page if filters != AssetFilters() else page.model_copy(update={"isles": isles_of(a, reader, view, page)})


def compose_home_page(
    h: HouseholdFigures, reader: Reader, view: str, currency: Currency, a: AssetFigures | None
) -> Home:
    """Home, with the islands of `a`: what Assets is composed from for the same reader, so an island lists no record a
    viewer is not told of. With none of it, or for a viewer who is told of no asset of a household that has some, there
    are no islands: Home's own bars say more."""
    doc = compose_home(h, reader, view, currency)
    if doc.page is None or a is None or (assets_of(h) and not assets_of(a.figures)):
        return doc
    assets = compose_assets(a, reader, view, currency, AssetFilters())
    isles = isles_of(a, reader, view, assets, doc.page.loans)
    return doc.model_copy(update={"page": doc.page.model_copy(update={"isles": isles})})

"""The Assets page, composed from the household's figures (MA-217, home-slice-design §12): what is owned in Home's five
kinds, largest first, with its three filters, and the summary beside it (what we own, by kind, how each XIRR is worked
out, what matures next, whose and where, what needs a look). A port of the stub's `buildAssets`
(`web/src/lib/stub/assets.ts`), function for function and word for word, with the picked option 2c and Arun's answers
of 11 Dec 2026:

- every record that takes an XIRR wears its method chip (`xirr_words.py`), in place of "No buy history" and of the
  note's "XIRR x%" (S5); the kind lines count the methods, and Needs a look no longer lists records with no buy history;
- a row past the first rows carries the rest line it leaves when chosen (S14), so the door works out no figure;
- the head never says "Illustrative figures" (Q3);
- prices are never a close behind in the api (S10), and the stub's session marks ("Corrected today", "Added today")
  are the stub's own, so neither is emitted.

The sums are Home's (`totals.py`): each record in the head's currency (in pounds and rupees each record counts in that
money; in dollars and euros a total is the pound total converted), each split rounded by largest remainder so it adds
up to the total shown. A day is compared as ISO text, as the stub compares it."""

from collections.abc import Callable, Mapping, Sequence
from datetime import date
from decimal import Decimal
from typing import Literal, NamedTuple

from mypaisa_agent.domain.assets import (
    AssetFigures,
    AssetFilters,
    AssetsPage,
    AssetsSummary,
    Change,
    ChartPart,
    DatedRow,
    Few,
    FilterMenu,
    FilterOption,
    GroupTone,
    KindBar,
    KindId,
    KindNoun,
    KindPeriod,
    KindTo,
    KindTrail,
    LiquidityId,
    ListGroup,
    ListRow,
    LookRow,
    Maturing,
    NatureId,
    NoMatch,
    PartCross,
    PartLine,
    PartList,
    PartsChart,
    RecChip,
    RecordTo,
    ShowAll,
    Split,
    Stat,
    SummaryHero,
    TagPart,
    TagTotal,
    Trail,
    TrailWay,
    Whose,
)
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, Reader
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.accounts import accounts_line, gained, read_account
from mypaisa_agent.wealth.changes import PAID_FOR_THEM, PUT_IN, of_page, of_pension
from mypaisa_agent.wealth.folds import Fold
from mypaisa_agent.wealth.fx import MONEY_WORDS, convert, in_head, rate_pair, to_gbp
from mypaisa_agent.wealth.home import due_words, fixed_words, resolve_view
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.own_owe import ring_class, share_text
from mypaisa_agent.wealth.parts import (
    Amounts,
    Whole,
    alt_of,
    beside_fig,
    cross,
    figure_lines,
    of_words,
    split,
    switch,
    tone_at,
    view_link,
)
from mypaisa_agent.wealth.parts import Split as PartSplit
from mypaisa_agent.wealth.pension import yearly_income
from mypaisa_agent.wealth.record_words import ACCOUNT_KINDS, BEING_BUILT, KIND_NOUNS, record_lead_of, shown_name
from mypaisa_agent.wealth.returns import Growth, growth_of
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round, largest_remainder, ratio, sum_of
from mypaisa_agent.wealth.rows import (
    is_pension,
    money_attr,
    name_of,
    name_of_member,
    number_attr,
    opens_text,
    pays_income,
    text_attr,
)
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.tags import LIQUIDITIES, NATURES, CardTotal, named_of, side_of, tags_of, was_due
from mypaisa_agent.wealth.totals import RUPEE, amount_of, assets_of, member_name, share_out
from mypaisa_agent.wealth.trail import (
    TAKES_MONEY,
    Counted,
    Moved,
    amount_gain,
    changes_of,
    counted,
    exactly,
    kind_bars,
    page_trail,
    parts_of,
    read_moved,
    row_change,
    row_gain,
    row_pic,
    settle,
    summed,
    takes_money,
    value_alone,
)
from mypaisa_agent.wealth.words import (
    MONTH_NAMES,
    day_label,
    day_parts,
    fixed_pct,
    list_words,
    plural,
    short_day,
    tenths_text,
)
from mypaisa_agent.wealth.xirr_words import method_parts, methods_card, xirr_mark

type MaturesId = Literal["year", "five", "later", "none"]

APOSTROPHE = "\u2019"  # the board's apostrophe, U+2019
UK = "GB"  # the seed writes the United Kingdom by its ISO code; the filters and the stub say UK
INDIA = "IN"


class Kind(NamedTuple):
    id: KindId
    label: str
    tone: GroupTone


KINDS: tuple[Kind, ...] = (
    Kind("property", "Property", "c1"),
    Kind("pensions", "Pensions", "c2"),
    Kind("investments", "Investments", "c4"),
    Kind("deposits", "Deposits", "c5"),
    Kind("cash", "Cash", "c3"),
)
# Up to twelve records the page lists them all under their kinds, with nothing to fold (board 7).
FEW = 12
KIND_NOUN: Mapping[str, KindNoun] = KIND_NOUNS  # what one and many of a kind are called (`assets.ts`)
NUMBER_WORDS = (
    "No",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
)
COUNTRY_WORD: Mapping[str, str] = {UK: "UK", INDIA: "India"}
FILTER_COUNTRY: Mapping[str, str] = {"UK": UK, "IN": INDIA}  # a filter's country as the records hold it
KIND_LABEL: Mapping[str, str] = {
    "all": "All kinds",
    "property": "Property",
    "pensions": "Pensions",
    "investments": "Investments",
    "deposits": "Deposits",
    "cash": "Cash",
}
MATURES_TITLE: Mapping[str, str] = {
    "any": "Any time",
    "year": "Within a year",
    "five": "1 to 5 years",
    "later": "After 5 years",
    "none": "No date",
}
MATURES_WORDS: Mapping[str, str] = {
    "any": "",
    "year": "matures within a year",
    "five": "matures in 1 to 5 years",
    "later": "matures or unlocks after 5 years",
    "none": "nothing matures or unlocks",
}
MATURES_BOTH: Mapping[str, str] = {
    "any": "",
    "year": "maturing within a year",
    "five": "maturing in 1 to 5 years",
    "later": "maturing or unlocking after 5 years",
    "none": "with no maturity date",
}
FOOT_MATURES = (
    "A maturity is a date the records hold. MyPaisa asks on the day what happened: renewed, paid out or moved."
)
MENU_MATURES_FOOT = f"A maturity is a date the records hold: a deposit{APOSTROPHE}s end, or the age a pension unlocks."
COUNTRY_FOOT = f"Where a record is held. Each is counted in its own currency; the totals are in the head{APOSTROPHE}s."
MATURING_ICON: Mapping[str, str] = {
    "fixed_saver": "piggy-bank",
    "endowment": "shield",
    "ppf": "landmark",
    "fixed_deposit": "landmark",
}
# The last period on Deposits' page of its own: a deposit with no maturity day (MA-383).
NO_DAY = ("none", "No maturity day", "No maturity day")
PROPERTY_KIND = "property"
SHARE_PARTS = Decimal(10000)  # a share is sent to a ten-thousandth of the whole
MATURITY_DATE = "maturity_date"
UNLOCKS_AT = "unlocks_at"
VALUATION_DUE = "valuation_due"
DIGITS = frozenset("0123456789")
MONTH_TEXT = len("2029-06")
# The shares a record splits into that have a word: the noun after "Your" and as said of each owner.
FRACTIONS: tuple[tuple[Decimal, str, str], ...] = (
    (Decimal(50), "half", "half"),
    (WIDE.divide(Decimal(100), Decimal(3)), "third", "a third"),
    (Decimal(25), "quarter", "a quarter"),
    (Decimal(20), "fifth", "a fifth"),
    (WIDE.divide(Decimal(200), Decimal(3)), "two thirds", "two thirds"),
    (Decimal(75), "three quarters", "three quarters"),
)
FRACTION_WITHIN = Decimal("0.01")
NAMED_JOINT = 3  # past this many shares, or records at one share, the foot counts them
THOUSAND = Decimal(1000)
# MA-446: what a kind's records are called in the chart's list and panel ("5 homes", "30 funds and shares").
CHART_NOUN: Mapping[KindId, KindNoun] = {
    "property": KindNoun(one="home", many="homes"),
    "pensions": KindNoun(one="pension", many="pensions"),
    "investments": KindNoun(one="fund or share", many="funds and shares"),
    "deposits": KindNoun(one="fixed term", many="fixed terms"),
    "cash": KindNoun(one="account or pot", many="accounts and pots"),
}
# MA-459: once an account is held the Investments are neither all funds nor all shares.
WITH_ACCOUNTS = KindNoun(one="investment", many="investments")
LARGEST = 3  # a kind's panel lists its three largest records
OWNER_LINE = "their own, and their share of each joint record"


# ---------- reading a record ----------


def matures(holding: Holding) -> str | None:
    """The day the record matures, as ISO text, when it has one."""
    return text_attr(holding, MATURITY_DATE)


def unlocks_at(holding: Holding) -> Decimal | None:
    return number_attr(holding, UNLOCKS_AT)


def is_account(holding: Holding) -> bool:
    """An investment account (MA-459)."""
    return holding.record.kind in ACCOUNT_KINDS


def kind_of(holding: Holding) -> KindId:
    """Home's kind for the record (`home-charts.ts` `kindOf`, the ring's class)."""
    kind = ring_class(holding)
    return next(k.id for k in KINDS if k.id == kind)


def possession_month(holding: Holding) -> tuple[int, int] | None:
    """A flat being built's handover as a year and a month (MA-444), when its `expected_possession` is written as a
    month, "2029-06"; None for any other text, or none."""
    text = text_attr(holding, "expected_possession") or ""
    year, month = text[:4], text[5:]
    if len(text) != MONTH_TEXT or text[4] != "-" or not DIGITS.issuperset(year + month):
        return None
    if not 1 <= int(month) <= len(MONTH_NAMES):
        return None
    return int(year), int(month)


def handover_of(holding: Holding) -> str | None:
    """When a flat being built is handed over (MA-444), from its `expected_possession`: a month written "2029-06" as
    "June 2029", any other text as the record writes it ("2029"); None when the record has none."""
    text = text_attr(holding, "expected_possession")
    if not text:
        return None
    month = possession_month(holding)
    return f"{MONTH_NAMES[month[1] - 1]} {month[0]}" if month else text


def being_built_line(holding: Holding) -> str:
    """A flat being built's line under its name, on its row and its sheet (MA-444): "Being built · handover June
    2029", or "Being built" with no handover on record."""
    handover = handover_of(holding)
    return f"Being built · handover {handover}" if handover else "Being built"


def owner_name(a: AssetFigures, owners: Sequence[Owner]) -> str:
    """The first owner's name, as the household calls them."""
    return name_of_member(a.figures, owners[0].member) if owners else ""


def shown(holding: Holding) -> str:
    """The record's name on the page (`nameOf`)."""
    return shown_name(holding.record.record_id, name_of(holding))


# ---------- figures ----------


def fig(n: Decimal, currency: Currency, pre: str | None = None, post: str | None = None) -> Fig:
    """A whole figure (`record-parts.ts` `fig`): an empty word is left out."""
    return Fig(amount=js_round(n), currency=currency, pre=pre or None, post=post or None)


def total_in(raw: Decimal, gbp: Decimal, head: Currency, rates: DayRates) -> Decimal:
    """A total in the head's currency: in pounds and rupees the sum of what each record is in it, rounded once; in
    dollars and euros the pound total converted (`totalIn`)."""
    if head in {POUND, RUPEE}:
        return js_round(raw)
    return convert(js_round(gbp), POUND, head, rates)


def pct_text(share: Decimal) -> str:
    """A share as a percentage to one place, its zero kept, a half rounded up: "58.8%", "9.0%" (`exact.ts`
    `pctText`)."""
    return f"{tenths_text(js_round(WIDE.multiply(share, THOUSAND)))}%"


# ---------- whose ----------


def _fraction(percent: Decimal) -> tuple[Decimal, str, str] | None:
    return next((f for f in FRACTIONS if abs(WIDE.subtract(f[0], percent)) < FRACTION_WITHIN), None)


def share_noun(percent: Decimal) -> str:
    """A member's share of a record as the noun after "Your": "half", "third", "quarter", or "74.51%"."""
    found = _fraction(percent)
    return found[1] if found is not None else fixed_pct(percent, 2)


def share_word(percent: Decimal) -> str:
    """A share as said of one owner: "half", "a third", "74.51%"."""
    found = _fraction(percent)
    return found[2] if found is not None else fixed_pct(percent, 2)


def _share_of(owners: Sequence[Owner], member_id: str) -> Decimal:
    return next((o.share_pct for o in owners if o.member == member_id), ZERO)


def whose_split(a: AssetFigures, owners: Sequence[Owner]) -> str:
    """Whose a record is, with its real split: "A\u2019s", "A and B, half each", "A, B and C, a third each", "A 74.51%
    and B 25.49%"."""
    if len(owners) <= 1:
        return f"{owner_name(a, owners)}{APOSTROPHE}s"
    words = [share_word(o.share_pct) for o in owners]
    names = list_words([name_of_member(a.figures, o.member) for o in owners])
    if all(w == words[0] for w in words):
        return f"{names}, {words[0]} each"
    return list_words([f"{name_of_member(a.figures, o.member)} {share_word(o.share_pct)}" for o in owners])


def view_owner(a: AssetFigures, reader: Reader, view: str) -> str:
    """Whose a view's share is, inside a sentence: "your", "Mashu\u2019s"."""
    return "your" if view == reader.member.member_id else f"{name_of_member(a.figures, view)}{APOSTROPHE}s"


def view_share(a: AssetFigures, reader: Reader, view: str, owners: Sequence[Owner]) -> str:
    """A view's share of a joint record, at the start of a line: "Your half", "Mashu\u2019s third"."""
    whose = view_owner(a, reader, view)
    return f"{whose[:1].upper()}{whose[1:]} {share_noun(_share_of(owners, view))}"


def joint_share(a: AssetFigures, reader: Reader, view: str, holdings: Sequence[Holding]) -> str:
    """The share a view holds of its joint records: "your half" when every one is a half, "Mashu\u2019s share of each"
    when they differ; nothing when the view holds no joint record."""
    joint = [h for h in holdings if len(h.record.owners) > 1 and weight(h.record.owners, view) > 0]
    if not joint:
        return ""
    nouns = list(dict.fromkeys(share_noun(_share_of(h.record.owners, view)) for h in joint))
    owner = view_owner(a, reader, view)
    return f"{owner} {nouns[0]}" if len(nouns) == 1 else f"{owner} share of each"


def _joint_words(joint: Sequence[Holding], view: str) -> str:
    """The joint records a member holds, each at their share of it: "the home is half theirs"; past three shares, a
    count."""
    homes = [h for h in joint if h.record.kind == PROPERTY_KIND]

    def what(h: Holding) -> str:
        if h.record.kind == PROPERTY_KIND:
            return "the home" if len(homes) == 1 else shown(h)
        return f"the {shown(h)}"

    by_share: dict[str, list[Holding]] = {}
    for h in joint:
        by_share.setdefault(share_word(_share_of(h.record.owners, view)), []).append(h)
    if len(by_share) > NAMED_JOINT:
        return f"{plural(len(joint), 'joint record')}, each at its own share"
    said: list[str] = []
    for i, (word, items) in enumerate(by_share.items()):
        names = plural(len(items), "record") if len(items) > NAMED_JOINT else list_words([what(h) for h in items])
        verb = "is" if len(items) == 1 else "are"
        said.append(f"{names} {verb} {word} theirs" if i == 0 else f"{names} {word}")
    return list_words(said)


# ---------- the records in a view ----------


class Held(NamedTuple):
    """A record in the view: how much of it counts, that part in its own currency, in pounds and in the head's
    currency (unrounded), and how it grows."""

    holding: Holding
    weight: Decimal
    value: Decimal
    gbp: Decimal
    shown: Decimal
    growth: Growth
    moved: Moved | None = None


class Page(NamedTuple):
    """Who reads the page, in which view and currency, and what it is composed from."""

    a: AssetFigures
    reader: Reader
    view: str
    head: Currency


def held_in(a: AssetFigures, view: str, head: Currency, growths: Mapping[str, Growth]) -> list[Held]:
    """The household's open assets that count in `view`, in their order (`heldIn`)."""
    rates = a.figures.rates
    out: list[Held] = []
    for h in assets_of(a.figures):
        w = weight(h.record.owners, view)
        if w <= 0:
            continue
        value = WIDE.multiply(amount_of(h), w)
        out.append(
            Held(
                holding=h,
                weight=w,
                value=value,
                gbp=to_gbp(value, h.record.ccy, rates),
                shown=in_head(value, h.record.ccy, head, rates),
                growth=(growth := growths[h.record.record_id]),
                moved=read_moved(h, a.history.get(h.record.record_id, ()), growth, a.figures.today.isoformat()),
            )
        )
    return out


def _years_on(day: str, years: int) -> str:
    """A day some years on, as ISO text (`yearsOn`): the Matures filter's edges."""
    return f"{int(day[:4]) + years}{day[4:10]}"


def _calendar(iso: str) -> str:
    """`iso` as the calendar reads it: a 29 February in a year with none is 1 March, as JavaScript's `Date.UTC` has
    it."""
    try:
        date.fromisoformat(iso)
    except ValueError:
        if iso[5:] != "02-29":
            raise
        return f"{iso[:4]}-03-01"
    return iso


def matures_of(holding: Holding, today: str) -> MaturesId:
    """When the record matures, seen from `today`: within a year, in one to five years, or later; a pension unlocks
    later; anything else has no date (`maturesOf`)."""
    day = matures(holding)
    if day:
        if day <= _years_on(today, 1):
            return "year"
        if day <= _years_on(today, 5):
            return "five"
        return "later"
    return "later" if unlocks_at(holding) is not None else "none"


def _matches(x: Held, f: AssetFilters, today: str) -> bool:
    return (
        (f.kind == "all" or kind_of(x.holding) == f.kind)
        and (f.country == "all" or x.holding.record.country == FILTER_COUNTRY[f.country])
        and (f.matures == "any" or matures_of(x.holding, today) == f.matures)
    )


def _chip(holding: Holding, today: str) -> RecChip | None:
    """A valuation overdue or due (`chipOf`; the stub's session marks and its prices behind are its own)."""
    due = text_attr(holding, VALUATION_DUE)
    if due is None:
        return None
    if due < today:
        return RecChip(tone="pause", icon="clock", text=f"Valuation overdue since {short_day(due)}")
    return RecChip(tone="pause", icon="clock", text=f"Valuation due {day_label(due)}")


def account_note(a: AssetFigures, reader: Reader, holding: Holding, view: str) -> str:
    """An investment account's line, in every view (MA-459): "Akash · UK", "Joint · UK", "Your half · India"."""
    record = holding.record
    if len(record.owners) == 1:
        who = owner_name(a, record.owners)
    else:
        who = "Joint" if view == HOUSEHOLD_VIEW else view_share(a, reader, view, record.owners)
    return f"{who} · {COUNTRY_WORD.get(record.country, record.country)}"


def _day_words(holding: Holding, day: str, today: str) -> str:
    """When the record matures, in its line: "matures Mon 14 Dec", "matures Mar 2031", "was due Thu 10 Dec 2026"."""
    if was_due(holding, today):
        return f"was due {day_label(day, with_year=True)}"
    p = day_parts(day)
    return f"matures {day_label(day)}" if matures_of(holding, today) == "year" else f"matures {p.month} {p.year}"


def note_of(a: AssetFigures, reader: Reader, holding: Holding, view: str, *, dated: bool = True) -> str:
    """The line under a record's name (`noteOf`, without its XIRR: the chip says it, S5): whose, where, the account,
    and when it matures or opens. A flat being built says so, and when it is handed over, in their place (MA-444);
    an investment account always says whose it is and where, "Akash · UK" (MA-459). Not `dated`, it leaves the day it
    matures and the age it opens at to its tag, which says them (MA-491)."""
    record = holding.record
    if record.kind in BEING_BUILT:
        return being_built_line(holding)
    if is_account(holding):
        return account_note(a, reader, holding, view)
    joint = len(record.owners) > 1
    parts: list[str] = []
    if view == HOUSEHOLD_VIEW:
        parts.append("Joint" if joint else owner_name(a, record.owners))
    elif joint:
        parts.append(view_share(a, reader, view, record.owners))
    if record.country == INDIA or record.kind == PROPERTY_KIND:
        parts.append(COUNTRY_WORD.get(record.country, record.country))
    account = text_attr(holding, "account")
    if kind_of(holding) == "investments" and record.country == UK and account:
        parts.append(account)
    opens = opens_text(holding)
    if opens is not None and (dated or pays_income(holding)):  # the day an income starts is no day it opens
        parts.append(opens)
    day = matures(holding)
    if day and dated:
        parts.append(_day_words(holding, day, a.figures.today.isoformat()))
    line = " · ".join(p for p in parts if p)
    if line:
        return line
    return "Yours" if view == reader.member.member_id else f"{name_of_member(a.figures, view)}{APOSTROPHE}s"


class Period(NamedTuple):
    id: str
    label: str
    short: str


def period_of(day: str, today: str) -> Period:
    """The period a day falls in, seen from today: this month, then the quarters to the end of next year, then the
    year after, then everything later; a quarter already begun starts at next month (`periodOf`). A day in a month gone
    by has a period of its own, before them all, since this month is not when it was due (MA-491)."""
    ty, tm = int(today[:4]), int(today[5:7])
    y, m = int(day[:4]), int(day[5:7])

    def month(k: int) -> str:
        return day_parts(f"2000-{k:02d}-01").month

    if (y, m) < (ty, tm):
        return Period("past", f"Was due before {MONTH_NAMES[tm - 1]} {ty}", f"Before {month(tm)} {ty}")
    if (y, m) == (ty, tm):
        return Period("m0", f"This month, {MONTH_NAMES[tm - 1]} {ty}", f"{month(tm)} {ty}")
    if y <= ty + 1:
        q = (m - 1) // 3
        start = max(q * 3 + 1, tm + 1) if y == ty else q * 3 + 1
        end = q * 3 + 3
        span = month(start) if start == end else f"{month(start)} to {month(end)}"
        return Period(f"q{y}-{q + 1}", f"{span} {y}", f"{span} {y}")
    if y == ty + 2:
        return Period(f"y{y}", str(y), str(y))
    later = f"{ty + 3} and later"
    return Period("later", later, later)


def row_of(p: Page, x: Held) -> ListRow:
    """A record's row (`rowOf`), with its method chip (2c)."""
    a, reader, view, head = p
    h, rates = x.holding, a.figures.rates
    today = a.figures.today.isoformat()
    day = matures(h)
    period = period_of(day, today).id if day else (NO_DAY[0] if kind_of(h) == "deposits" else None)
    income = pays_income(h)  # a year of it stands where the value would, with nothing beside it
    tags = tags_of(h, today)
    return ListRow(
        id=h.record.record_id,
        href=f"/assets/{h.record.record_id}",
        lead=record_lead_of(h.record.record_id, name_of(h)),
        name=shown(h),
        note=note_of(a, reader, h, view),
        chip=_chip(h, today),
        xirr=xirr_mark(x.growth),
        fig=yearly_income(h, x.weight) if income else fig(x.value, h.record.ccy),
        alt=None if income else beside_fig(x.value, h.record.ccy, head, rates),
        when=day or None,
        period=period,
        gain=amount_gain(x.moved, h.record.ccy, x.weight) if is_pension(h) else row_gain(x.moved),
        pic=row_pic(a.figures, h, a.history.get(h.record.record_id, ()), x.growth, x.moved),
        moved=parts_of(counted_in(p, x), head) if takes_money(h) else None,
        tags=tags,
        about=note_of(a, reader, h, view, dated=tags.when is None),
        change=row_change(h, x.moved, x.weight),
    )


def counted_in(p: Page, x: Held) -> Counted:
    """The record as the page's trail counts it (MA-469): the view's part of it, in the page's currency."""
    rates = p.a.figures.rates
    return counted(x.moved, x.shown, lambda n: in_head(WIDE.multiply(n, x.weight), x.holding.record.ccy, p.head, rates))


def _valuation_parts(items: Sequence[Held], today: str) -> list[str]:
    """What needs a look first on a kind line: one valuation overdue by name, several by count, or the first due."""
    dues = [(x, text_attr(x.holding, VALUATION_DUE)) for x in items]
    overdue = [x for x, due in dues if due is not None and due < today]
    due = [(x, d) for x, d in dues if d is not None and d >= today]
    if len(overdue) == 1:
        return [f"{shown(overdue[0].holding)}{APOSTROPHE}s valuation is overdue"]
    if len(overdue) > 1:
        return [f"{len(overdue)} valuations are overdue"]
    if due:
        return [f"{shown(due[0][0].holding)}{APOSTROPHE}s valuation is due {day_label(due[0][1])}"]
    return []


def kind_line(a: AssetFigures, kind: KindId, items: Sequence[Held]) -> str:
    """One plain line for a kind (`kindLine`, with 2c's counts); the Investments' says how many and what they gained
    once an account is held (MA-459). Else what needs a look first, a valuation overdue or due,
    what was due, what matures this month, how many next year, how each XIRR came, when they unlock, cash ready today,
    how many in India; the first two of these, the methods' counts kept whole when they start within them."""
    if any(is_account(x.holding) for x in items):
        read = [
            (read_account(x.holding, a.history.get(x.holding.record.record_id, ()), x.growth), x.weight) for x in items
        ]
        return accounts_line(
            len(items), all(is_account(x.holding) for x in items), gained(read, a.figures.rates, POUND)
        )
    today = a.figures.today.isoformat()
    n = len(items)
    parts = _valuation_parts(items, today)
    month = today[:7]
    due = sum(1 for x in items if was_due(x.holding, today))
    if due > 0:
        parts.append(due_words(due))
    this_month = sum(1 for x in items if (d := matures(x.holding)) and d[:7] == month and d >= today)
    if this_month > 0:
        parts.append(f"{this_month} {'matures' if this_month == 1 else 'mature'} this month")
    next_year = str(int(today[:4]) + 1)
    in_next = sum(1 for x in items if (matures(x.holding) or "").startswith(next_year))
    if in_next > 0:
        parts.append(f"{in_next} in {next_year}")
    start = len(parts)
    methods = method_parts([x.growth for x in items])
    parts.extend(methods)
    ages = list(dict.fromkeys(decimal_text(u) for x in items if (u := unlocks_at(x.holding)) is not None))
    if ages:
        parts.append(f"All unlock at {ages[0]}" if len(ages) == 1 and n > 1 else f"Unlock at {list_words(ages)}")
    if kind == "cash":
        parts.append("Ready today")
    india = sum(1 for x in items if x.holding.record.country == INDIA)
    if 0 < india < n:
        parts.append(f"{india} in India")
    elif india > 0:
        parts.append("In India" if n == 1 else "All in India")
    # The first two parts; the methods' counts, when they start within them, are kept whole (the board's "1 from
    # pay-ins · 29 at the default · 1 not worked out").
    keep = max(2, start + len(methods)) if start < 2 and methods else 2  # noqa: PLR2004 - the line's two parts
    kept = parts[:keep]
    return " · ".join(kept) or ("In the UK" if n == 1 else "All in the UK")


def abroad(p: Page, items: Sequence[Held]) -> bool:
    """Whether any of it is held in a currency other than the page's."""
    return any(x.holding.record.ccy != p.head for x in items)


class Drawn(NamedTuple):
    """What a kind's money did (MA-469): each record as the page counts it, the kind's steps, whether it has a trail
    of them, and its bar in the list."""

    items: Sequence[Counted]
    ways: Mapping[TrailWay, Decimal]
    trailed: bool
    bar: KindTrail


def split_of(items: Sequence[Held], total: Decimal, head: Currency, today: str) -> tuple[TagPart, ...]:
    """A kind's total by how soon it is money (MA-491), the soonest first: the parts add up to it, and their shares to
    the whole at the four places they are sent in. A kind worth nothing has no length to draw."""
    by: dict[LiquidityId, list[Held]] = {}
    for x in items:
        by.setdefault(tags_of(x.holding, today).liquidity, []).append(x)
    ids: list[LiquidityId] = [i for i in LIQUIDITIES if i in by]
    worth = [sum_of([x.shown for x in by[i]]) for i in ids]
    lengths = [max(n, ZERO) for n in worth]
    whole = sum_of(lengths)
    shares = largest_remainder(
        [WIDE.multiply(ratio(n, whole), SHARE_PARTS) for n in lengths], SHARE_PARTS if whole > 0 else ZERO
    )
    return tuple(
        TagPart(id=i, count=len(by[i]), fig=fig(n, head), share=WIDE.divide(share, SHARE_PARTS))
        for i, n, share in zip(ids, share_out(worth, total, head), shares, strict=True)
    )


def tag_totals(groups: Sequence[ListGroup], head: Currency) -> tuple[TagTotal, ...]:
    """How many of the records shown carry each word, and what they add up to: the kinds' own parts, so a word's total
    is that of the records the list keeps when it is pressed, and the two natures, as the five liquidities, add up to
    the page's. Only a home and a flat being built cannot be moved, and they are what is illiquid."""
    parts = [part for g in groups for part in g.split or ()]

    def of(word: NatureId | LiquidityId, kept: Sequence[TagPart]) -> TagTotal:
        return TagTotal(
            id=word, count=sum(x.count for x in kept), total=fig(sum_of([x.fig.amount for x in kept]), head)
        )

    natures: dict[NatureId, list[TagPart]] = {
        "immovable": [x for x in parts if x.id == "illiquid"],
        "movable": [x for x in parts if x.id != "illiquid"],
    }
    words = [of(i, natures[i]) for i in NATURES] + [of(i, [x for x in parts if x.id == i]) for i in LIQUIDITIES]
    return tuple(t for t in words if t.count)


def kind_changes(kind: KindId, drawn: Drawn, head: Currency) -> tuple[Change, ...] | None:
    """What a kind's records rose by, then what they fell by (MA-492): of what went into those that say what that was,
    or paid for a home; for pensions, amounts alone."""
    if kind == "pensions":
        found = (of_pension(drawn.ways["up"], head), of_pension(-drawn.ways["down"], head))
        return tuple(c for c in found if c is not None) or None
    put = PAID_FOR_THEM if kind == PROPERTY_KIND else PUT_IN
    made = changes_of(drawn.items, drawn.ways, head, put)
    return tuple(made.values()) or None


def _group(  # noqa: PLR0913, PLR0917 - a kind, its records, its total and its trail
    p: Page, kind: Kind, unsorted: Sequence[Held], kind_total: Decimal, all_gbp: Decimal, drawn: Drawn
) -> ListGroup:
    items = sorted(unsorted, key=lambda x: x.gbp, reverse=True)  # stable: ties keep their order
    noun = KIND_NOUN[kind.id]
    fold = Fold([x.shown for x in items], noun, kind_total, p.head)
    rows = [
        row_of(p, x).model_copy(update={"rest_if": fold.rest_if(i), "part": part})
        for i, (x, part) in enumerate(zip(items, fold.parts, strict=True))
    ]
    rest = fold.rest()
    share = ratio(sum_of([x.gbp for x in items]), all_gbp)
    return ListGroup(
        id=kind.id,
        label=f"{kind.label} \u00b7 {len(items)}",
        tone=kind.tone,
        total=fig(kind_total, p.head),
        rows=tuple(rows),
        name=kind.label,
        noun=noun,
        count=len(items),
        share=share,
        share_text=share_text(share),
        line=kind_line(p.a, kind.id, items),
        rest=rest,
        all=ShowAll(label=f"Show all {len(items)} {noun.many}", href=f"/assets/kind/{kind.id}")
        if rest is not None
        else None,
        bar=drawn.bar,
        trail=page_trail(kind.label.lower(), drawn.items, drawn.ways, kind_total, p.head, abroad=abroad(p, items))
        if drawn.trailed
        else None,
        split=split_of(items, kind_total, p.head, p.a.figures.today.isoformat()),
        changes=kind_changes(kind.id, drawn, p.head),
    )


class Kinds(NamedTuple):
    """The kinds with their rows, the page's own money trail, the investments' and the deposits' steps added up
    (MA-469), and what all of it rose or fell by (MA-492)."""

    groups: tuple[ListGroup, ...]
    trail: Trail | None
    change: Change | None


def page_change(
    kinds: Sequence[Mapping[TrailWay, Decimal]], items: Sequence[Counted], held: Sequence[Held], head: Currency
) -> Change | None:
    """What everything that says what went in rose by, less what it fell by (MA-492). A pension's growth is never a part
    of what was paid in (MA-471), so it is counted with those that do not say."""
    ways = summed(kinds)
    told = sum(1 for x in held if x.moved is not None and not is_pension(x.holding))
    exact = (WIDE.subtract(exactly(items, "up"), exactly(items, "down")), exactly(items, "in"))
    return of_page(ways["up"], ways["down"], ways["in"], head, told=told, untold=len(held) - told, exact=exact)


def kinds_of(p: Page, held: Sequence[Held], total: Decimal, all_gbp: Decimal) -> Kinds:
    """The kinds with their rows, largest first, each with the line for the rows below the fold, and on every row past
    the first rows the line it leaves when chosen (S14). The kinds' totals add up to `total`."""
    kinds = [(k, [x for x in held if kind_of(x.holding) == k.id]) for k in KINDS]
    kinds = [(k, items) for k, items in kinds if items]
    totals = largest_remainder([sum_of([x.shown for x in items]) for _, items in kinds], total)
    counts = [[counted_in(p, x) for x in items] for _, items in kinds]
    ways = [settle(items, part) for items, part in zip(counts, totals, strict=True)]
    moves = [k.id in TAKES_MONEY for k, _ in kinds]
    shown_ways = [w if m else value_alone(w, part) for w, m, part in zip(ways, moves, totals, strict=True)]
    bars = kind_bars(list(zip(shown_ways, totals, strict=True)), p.head)
    groups = tuple(
        _group(p, k, items, part, all_gbp, Drawn(n, w, m, bar))
        for (k, items), part, n, w, m, bar in zip(kinds, totals, counts, ways, moves, bars, strict=True)
    )
    trail = page_trail(
        list_words([k.label.lower() for (k, _), m in zip(kinds, moves, strict=True) if m]),
        [x for n, m in zip(counts, moves, strict=True) if m for x in n],
        summed([w for w, m in zip(ways, moves, strict=True) if m]),
        sum_of([part for part, m in zip(totals, moves, strict=True) if m]),
        p.head,
        abroad=abroad(p, [x for x in held if takes_money(x.holding)]),
    )
    said = [(w, n) for (k, _), w, n in zip(kinds, ways, counts, strict=True) if k.id != "pensions"]
    change = page_change([w for w, _ in said], [x for _, n in said for x in n], held, p.head)
    return Kinds(groups, trail, change)


def periods_of(a: AssetFigures, items: Sequence[Held], total: Decimal, head: Currency) -> tuple[KindPeriod, ...]:
    """The periods one kind's records mature in, soonest first, each with its count and total; a deposit with no
    maturity day in a last group of its own; the totals add up to the kind's (`periodsOf`)."""
    today = a.figures.today.isoformat()
    dated = [x for x in items if matures(x.holding)]
    if not dated:
        return ()
    undated = [x for x in items if not matures(x.holding) and kind_of(x.holding) == "deposits"]
    by_id: dict[str, tuple[Period, list[str], list[Held]]] = {}
    for x in dated:
        day = matures(x.holding) or today
        p = period_of(day, today)
        _, first, members = by_id.setdefault(p.id, (p, [day], []))
        members.append(x)
        first[0] = min(first[0], day)
    listed = sorted(by_id.values(), key=lambda v: v[1][0])
    if undated:
        listed.append((Period(*NO_DAY), [""], undated))
    totals = largest_remainder([sum_of([x.shown for x in members]) for _, _, members in listed], total)
    return tuple(
        KindPeriod(
            id=p.id,
            label=p.label,
            short=p.short,
            count=len(members),
            total=fig(part, head),
            share=ratio(part, total),
        )
        for (p, _, members), part in zip(listed, totals, strict=True)
    )


def look_of(a: AssetFigures, reader: Reader, held: Sequence[Held], view: str) -> tuple[LookRow, ...]:
    """Needs a look: a valuation overdue or due, then the deposits maturing this month (`lookOf`; 2c moves the records
    with no buy history to the methods card, S5)."""
    today = a.figures.today.isoformat()
    rows: list[LookRow] = []
    for x in held:
        day = text_attr(x.holding, VALUATION_DUE)
        if day is None:
            continue
        said = f"Valuation overdue since {day_label(day)}" if day < today else f"Valuation due {day_label(day)}"
        rows.append(
            LookRow(
                id=f"look-{x.holding.record.record_id}",
                icon="clock",
                title=shown(x.holding),
                note=f"{said} · {note_of(a, reader, x.holding, view)}",
                to=RecordTo(record=x.holding.record.record_id),
            )
        )
    month = today[:7]
    maturing = sorted(
        (x for x in held if (d := matures(x.holding)) and d[:7] == month and d >= today),
        key=lambda x: matures(x.holding) or "",
    )
    if maturing:
        title = (
            f"{shown(maturing[0].holding)} matures this month"
            if len(maturing) == 1
            else f"{len(maturing)} deposits mature this month"
        )
        days = [f"{shown(x.holding).split(' · ')[-1]} {day_label(matures(x.holding) or today)}" for x in maturing]
        rows.append(
            LookRow(
                id="look-maturing",
                icon="calendar",
                title=title,
                note=f"{list_words(days)} · MyPaisa asks on the day",
                to=KindTo(kind="deposits"),
            )
        )
    return tuple(rows)


# ---------- the filters ----------


def menus(a: AssetFigures, held: Sequence[Held], f: AssetFilters) -> tuple[FilterMenu, ...]:
    """The three filters with their counts (`menus`)."""
    today = a.figures.today.isoformat()

    def n(test: Callable[[Held], bool]) -> int:
        return sum(1 for x in held if test(x))

    ages = list(dict.fromkeys(decimal_text(u) for x in held if (u := unlocks_at(x.holding)) is not None))
    pensions = n(lambda x: unlocks_at(x.holding) is not None)
    if pensions > 0:
        later = f"{'the two pensions' if pensions == 2 else plural(pensions, 'pension')}, at {' and '.join(ages)}"  # noqa: PLR2004 - the stub's words for two
    else:
        later = "nothing yet"
    country_label = {"UK": "UK", "IN": "India"}
    return (
        FilterMenu(
            id="kind",
            label="Kind",
            heading="Kind",
            value=f.kind,
            value_label=None if f.kind == "all" else KIND_LABEL[f.kind],
            options=(
                FilterOption(id="all", title="All kinds", count=len(held)),
                *(
                    FilterOption(id=k.id, title=k.label, count=n(lambda x, k=k: kind_of(x.holding) == k.id))
                    for k in KINDS
                ),
            ),
        ),
        FilterMenu(
            id="country",
            label="Country",
            heading="Country",
            value=f.country,
            value_label=None if f.country == "all" else country_label[f.country],
            options=(
                FilterOption(id="all", title="UK and India", count=len(held)),
                FilterOption(
                    id="UK",
                    title="United Kingdom",
                    sub="held in pounds",
                    count=n(lambda x: x.holding.record.country == UK),
                ),
                FilterOption(
                    id="IN", title="India", sub="held in rupees", count=n(lambda x: x.holding.record.country == INDIA)
                ),
            ),
            footer=COUNTRY_FOOT,
        ),
        FilterMenu(
            id="matures",
            label="Matures",
            heading="Matures or unlocks",
            value=f.matures,
            value_label=None if f.matures == "any" else MATURES_TITLE[f.matures],
            options=(
                FilterOption(id="any", title="Any time", count=len(held)),
                FilterOption(
                    id="year",
                    title="Within a year",
                    sub=f"by {day_label(_calendar(_years_on(today, 1)), with_year=True)}",
                    count=n(lambda x: matures_of(x.holding, today) == "year"),
                ),
                FilterOption(
                    id="five",
                    title="1 to 5 years",
                    sub=f"by {day_label(_calendar(_years_on(today, 5)), with_year=True)}",
                    count=n(lambda x: matures_of(x.holding, today) == "five"),
                ),
                FilterOption(
                    id="later",
                    title="After 5 years",
                    sub=later,
                    count=n(lambda x: matures_of(x.holding, today) == "later"),
                ),
                FilterOption(
                    id="none",
                    title="No date",
                    sub="nothing matures or unlocks",
                    count=n(lambda x: matures_of(x.holding, today) == "none"),
                ),
            ),
            footer=MENU_MATURES_FOOT,
        ),
    )


def filter_words(f: AssetFilters) -> str:
    """What the filters chose, in words: "Deposits · India · matures within a year"."""
    words = [
        "" if f.kind == "all" else KIND_LABEL[f.kind],
        "" if f.country == "all" else COUNTRY_WORD[FILTER_COUNTRY[f.country]],
        MATURES_WORDS[f.matures],
    ]
    return " · ".join(w for w in words if w)


def no_match(f: AssetFilters) -> NoMatch:
    """What the page says when the filters match nothing (`noMatch`)."""
    held_in_words = {"UK": "the UK", "IN": "India"}
    said = [
        "" if f.kind == "all" else f"Kind is {KIND_LABEL[f.kind]}",
        "" if f.country == "all" else f"Country is {held_in_words[f.country]}",
        "" if f.matures == "any" else f"Matures is {MATURES_TITLE[f.matures]}",
    ]
    both = [
        "" if f.kind == "all" else KIND_LABEL[f.kind],
        "" if f.country == "all" else f"held in {held_in_words[f.country]}",
        MATURES_BOTH[f.matures],
    ]
    said = [s for s in said if s]
    both = [b for b in both if b]
    line = f"No record is both {list_words(both)}." if len(both) > 1 else f"No record is {both[0] if both else 'here'}."
    return NoMatch(
        line=line, text=f"{list_words(said)}. The filters only change the view; nothing here changes a record."
    )


# ---------- the summary ----------


def hero_parts(held: Sequence[Held], total: Decimal, head: Currency, today: str, *, filtered: bool) -> tuple[Stat, ...]:
    """Liquid now, fixed term and locked (`heroParts`), each record where its tag puts it: the three add up to the
    total."""

    def of(k: CardTotal) -> list[Held]:
        return [x for x in held if side_of(x.holding, today) == k]

    liquid = js_round(sum_of([x.shown for x in of("liquid")]))
    fixed = js_round(sum_of([x.shown for x in of("fixed")]))

    def filtered_note(k: int) -> str:
        if k == 0:
            return "none"
        return f"all {k}" if k == len(held) else plural(k, "record")

    locked = of("locked")
    named = named_of([x.holding for x in locked])
    nouns = (("home", "homes"), ("pension", "pensions"), ("policy", "policies"), ("PPF", "PPFs"))
    locked_note = ", ".join(
        plural(k, one, many) for k, (one, many) in zip(named, nouns, strict=True) if k > 0
    ) or plural(len(locked), "record")
    terms = of("fixed")
    n_liquid, n_fixed, n_due = len(of("liquid")), len(terms), sum(1 for x in terms if was_due(x.holding, today))
    return (
        Stat(
            id="liquid",
            label="Liquid now",
            fig=fig(liquid, head),
            note=filtered_note(n_liquid) if filtered else plural(n_liquid, "record"),
        ),
        Stat(
            id="fixed",
            label="Fixed term",
            fig=fig(fixed, head),
            note=filtered_note(n_fixed) if filtered else fixed_words(n_fixed, n_due),
        ),
        Stat(
            id="locked",
            label="Locked",
            fig=fig(WIDE.subtract(WIDE.subtract(total, liquid), fixed), head),
            note=filtered_note(len(locked)) if filtered else locked_note,
        ),
    )


def maturing(a: AssetFigures, held: Sequence[Held], head: Currency) -> tuple[DatedRow, ...]:
    """What matures next, soonest first, each record whole (`maturing`): a policy's sum assured, a deposit's value at
    maturity, or its value today. One whose day has gone by was due, and nothing is asked on a day to come (MA-491)."""
    today = a.figures.today.isoformat()
    rates = a.figures.rates
    rows: list[DatedRow] = []
    for x in sorted((x for x in held if matures(x.holding)), key=lambda x: matures(x.holding) or ""):
        h, ccy = x.holding, x.holding.record.ccy
        day = matures(h) or today
        soon = matures_of(h, today) == "year"
        who = owner_name(a, h.record.owners)
        icon = MATURING_ICON.get(h.record.kind, "calendar")
        gone = was_due(h, today)
        when = day_label(day) if soon and not gone else day_label(day, with_year=True)
        if gone:
            when = f"Was due {when}"
        assured = money_attr(h, "sum_assured")
        if assured is not None:
            premium_year = money_attr(h, "premium_year")
            premium = "" if premium_year is None else f" · premium {format_money(premium_year, ccy, whole=True)} a year"
            rows.append(
                DatedRow(
                    id=h.record.record_id,
                    icon=icon,
                    title=shown(h),
                    under=day[:4],
                    note=f"{when} · {who}{premium}",
                    fig=fig(assured, ccy),
                    sub_text="sum assured",
                )
            )
            continue
        at_maturity = money_attr(h, "at_maturity")
        if at_maturity is not None:
            asks = "MyPaisa asks then" if soon else "outcome still to be asked"
            if gone:
                asks = "nobody has said where it went"
            beside = beside_fig(at_maturity, ccy, head, rates)
            rows.append(
                DatedRow(
                    id=h.record.record_id,
                    icon=icon,
                    title=shown(h),
                    under=day[:4],
                    note=f"{when} · {who} · {asks}",
                    fig=fig(at_maturity, ccy),
                    sub=beside,
                    sub_text=None if beside is not None else "at maturity",
                )
            )
            continue
        rate = number_attr(h, "rate")
        said = "" if rate is None else f" · {fixed_pct(rate, 2)}"
        rows.append(
            DatedRow(
                id=h.record.record_id,
                icon=icon,
                title=shown(h),
                under=day[:4],
                note=f"{when} · {who}{said}",
                fig=fig(amount_of(h), ccy),
                sub_text="today",
            )
        )
    return tuple(rows)


def rate_line(a: AssetFigures, head: Currency) -> str:
    """The rate the totals are at, and its day: "£1 = ₹110.18 (ECB, Tue 1 Dec)"."""
    rates = a.figures.rates
    return f"{rate_pair(RUPEE if head == POUND else head, rates)} (ECB, {day_label(rates.day.isoformat())})"


def _member_split(a: AssetFigures, head: Currency, total: Decimal) -> tuple[Decimal, ...]:
    """The household's total split by member, each their own and their share of each joint record, rounded so the
    parts add up to it."""
    rates = a.figures.rates
    raw = [
        sum_of(
            [
                in_head(WIDE.multiply(amount_of(h), weight(h.record.owners, m.member_id)), h.record.ccy, head, rates)
                for h in assets_of(a.figures)
            ]
        )
        for m in a.figures.members
    ]
    return largest_remainder(raw, total)


def whose(p: Page, held: Sequence[Held], total: Decimal) -> Whose:
    """Whose and where (`whose`): each member's part of the household's total, then the UK and India. A viewer is told
    only of the members with something on the page (MA-396): "0.0%" of one who shares nothing would not be true."""
    a, reader, view, head = p
    members: list[Split] = []
    if view == HOUSEHOLD_VIEW:
        split = _member_split(a, head, total)
        listed = {o.member for x in held for o in x.holding.record.owners}
        everyone = reader.member.role is not Role.VIEWER
        members = [
            Split(
                label=member_name(m),
                fig=fig(part, head),
                note=f"{pct_text(ratio(part, total))} · their own, and their share of each joint record",
            )
            for m, part in zip(a.figures.members, split, strict=True)
            if m.role is not Role.VIEWER and (everyone or m.member_id in listed)
        ]
    countries = [[x for x in held if x.holding.record.country == c] for c in (UK, INDIA)]
    places = largest_remainder([sum_of([x.shown for x in xs]) for xs in countries], total)
    inr = js_round(sum_of([x.value for x in countries[1] if x.holding.record.ccy == RUPEE]))
    splits: list[Split] = []
    for i, (label, xs, part) in enumerate(zip(("United Kingdom", "India"), countries, places, strict=True)):
        rupees = f" · {format_money(inr, RUPEE, whole=True)}" if i == 1 and head != RUPEE and inr > 0 else ""
        splits.append(
            Split(
                label=label,
                fig=fig(part, head),
                note=f"{pct_text(ratio(part, total))} · {plural(len(xs), 'record')}{rupees}",
            )
        )
    joint = [h for h in assets_of(a.figures) if len(h.record.owners) > 1 and weight(h.record.owners, view) > 0]
    foot = (
        None
        if view == HOUSEHOLD_VIEW or not joint
        else f"A joint record counts at this member{APOSTROPHE}s share: {_joint_words(joint, view)}. The "
        f"household{APOSTROPHE}s view shows them whole."
    )
    return Whose(
        title="Whose and where" if view == HOUSEHOLD_VIEW else "Where",
        members=tuple(members),
        places=tuple(splits),
        foot=foot,
    )


# ---------- the chart at the top (MA-446, option A) ----------


def _whose_fact(a: AssetFigures, head: Currency, items: Sequence[Held], part: Decimal) -> PartList:
    """Whose a kind is, in the household's view: each member's own and their share of each joint record."""
    rates = a.figures.rates
    owners = [m for m in a.figures.members if m.role is not Role.VIEWER]
    amounts = [
        sum_of(
            [
                in_head(
                    WIDE.multiply(amount_of(x.holding), weight(x.holding.record.owners, m.member_id)),
                    x.holding.record.ccy,
                    head,
                    rates,
                )
                for x in items
            ]
        )
        for m in owners
    ]
    return PartList(
        title="Whose", kind="fact", lines=figure_lines(amounts, part, [member_name(m) for m in owners], head)
    )


def _where_fact(items: Sequence[Held], part: Decimal, head: Currency) -> PartList:
    """Where a kind is held: the UK, then India, then any other country in the order the records come."""
    countries = list(dict.fromkeys([UK, INDIA, *(x.holding.record.country for x in items)]))
    amounts = [sum_of([x.shown for x in items if x.holding.record.country == c]) for c in countries]
    labels = [COUNTRY_WORD.get(c, c) for c in countries]
    return PartList(title="Where", kind="fact", lines=figure_lines(amounts, part, labels, head))


def _largest(p: Page, items: Sequence[Held]) -> PartList:
    """A kind's three largest records, each in its own currency and the page's beside it, as its row says them."""
    a, reader, view, head = p
    rates = a.figures.rates
    largest = sorted(items, key=lambda x: x.gbp, reverse=True)[:LARGEST]  # stable: ties keep their order
    return PartList(
        title="Largest first",
        kind="rows",
        lines=tuple(
            PartLine(
                label=shown(x.holding),
                note=note_of(a, reader, x.holding, view),
                fig=fig(x.value, x.holding.record.ccy),
                alt=beside_fig(x.value, x.holding.record.ccy, head, rates),
                to=RecordTo(record=x.holding.record.record_id),
            )
            for x in largest
        ),
    )


def _kind_part(p: Page, kind: Kind, items: Sequence[Held], s: PartSplit, of: str) -> ChartPart:
    """A kind's part: its figure, its share, whose (in the household's view) and where it is, its largest records,
    and the button to its page."""
    a, _, view, head = p
    lists: list[PartList] = []
    if view == HOUSEHOLD_VIEW:
        lists.append(_whose_fact(a, head, items, s.head))
    lists.extend((_where_fact(items, s.head, head), _largest(p, items)))
    noun = WITH_ACCOUNTS if any(is_account(x.holding) for x in items) else CHART_NOUN[kind.id]
    count = f"{len(items)} {noun.one if len(items) == 1 else noun.many}"
    return ChartPart(
        id=kind.id,
        label=kind.label,
        sub=count,
        head=f"{count} · {of}",
        tone=kind.tone,
        fig=fig(s.head, head),
        alt=fig(s.alt, alt_of(head)),
        share=s.share,
        share_text=share_text(s.share),
        lists=tuple(lists),
        to=KindTo(kind=kind.id),
        open=f"Open {kind.label}",
    )


def _owner_parts(p: Page, every: Sequence[Held], whole: Whole) -> list[ChartPart]:
    """Each owner's part, in the household's view: the same figures as Whose and where, each owner's kinds adding up
    to it, and the button to their view when the reader has it."""
    a, reader, _, head = p
    rates, alt = a.figures.rates, alt_of(head)
    heads, alts = _member_split(a, head, whole.head), _member_split(a, alt, whole.alt)
    all_gbp = sum_of([x.gbp for x in every])
    parts: list[ChartPart] = []
    owners = [(i, m) for i, m in enumerate(a.figures.members) if m.role is not Role.VIEWER]
    for tone, (i, m) in enumerate(owners):
        if heads[i] <= 0:
            continue

        def own(x: Held, member: str = m.member_id) -> Decimal:
            return WIDE.multiply(amount_of(x.holding), weight(x.holding.record.owners, member))

        kinds = [[x for x in every if kind_of(x.holding) == k.id] for k in KINDS]
        amounts = [sum_of([in_head(own(x), x.holding.record.ccy, head, rates) for x in xs]) for xs in kinds]
        share = ratio(sum_of([to_gbp(own(x), x.holding.record.ccy, rates) for x in every]), all_gbp)
        name = member_name(m)
        to, button = view_link(reader, m.member_id, name)
        parts.append(
            ChartPart(
                id=m.member_id,
                label=name,
                sub=OWNER_LINE,
                head=OWNER_LINE,
                tone=tone_at(tone),
                fig=fig(heads[i], head),
                alt=fig(alts[i], alt),
                share=share,
                share_text=share_text(share),
                lists=(
                    PartList(
                        title="By kind",
                        kind="rows",
                        lines=figure_lines(amounts, heads[i], [k.label for k in KINDS], head),
                    ),
                ),
                to=to,
                open=button,
            )
        )
    return parts


def assets_chart(
    p: Page, every: Sequence[Held], kinds: Sequence[tuple[Kind, Sequence[Held]]], whole: Whole
) -> PartsChart:
    """The card at the top of Assets (MA-446, option A): what the view owns split by kind, and in the household's view
    by owner too, each part with its panel. The kinds' figures are the summary's by kind; the owners' are Whose and
    where's."""
    a, reader, view, head = p
    rates, alt = a.figures.rates, alt_of(head)
    own = view_words(a, reader, view).own
    of = of_words(own)

    def amounts(items: Sequence[Held]) -> Amounts:
        return Amounts(
            head=sum_of([x.shown for x in items]),
            alt=sum_of([in_head(x.value, x.holding.record.ccy, alt, rates) for x in items]),
            gbp=sum_of([x.gbp for x in items]),
        )

    splits = split([amounts(items) for _, items in kinds], whole, sum_of([x.gbp for x in every]))
    by_kind = [_kind_part(p, k, items, s, of) for (k, items), s in zip(kinds, splits, strict=True)]
    switches = [switch("kind", "Kind", total=whole.head, head=head, whole=own, by="kind", parts=by_kind)]
    owners = [m for m in a.figures.members if m.role is not Role.VIEWER]
    both: tuple[PartCross, ...] | None = None
    if view == HOUSEHOLD_VIEW and len(owners) > 1:
        by_owner = _owner_parts(p, every, whole)
        switches.append(switch("owner", "Owner", total=whole.head, head=head, whole=own, by="owner", parts=by_owner))
        ids = [part.id for part in by_owner]
        both = cross([(k.id, x.holding.record.owners, x.gbp) for k, items in kinds for x in items], ids)
    return PartsChart(title="What it is made of", of=of, switches=tuple(switches), cross=both)


def member_total(a: AssetFigures, view: str, head: Currency, growths: Mapping[str, Growth]) -> Decimal:
    """A member's total, the same figure as their part of Whose and where: the household's total split by largest
    remainder."""
    rates = a.figures.rates
    every = held_in(a, HOUSEHOLD_VIEW, head, growths)
    total = total_in(sum_of([x.shown for x in every]), sum_of([x.gbp for x in every]), head, rates)
    split = _member_split(a, head, total)
    return next((part for m, part in zip(a.figures.members, split, strict=True) if m.member_id == view), ZERO)


def view_total(p: Page, every: Sequence[Held], growths: Mapping[str, Growth]) -> Decimal:
    """What the view owns, in the page's currency, as the page's head shows it: the household's whole, or a member's
    part of it."""
    if p.view == HOUSEHOLD_VIEW:
        rates = p.a.figures.rates
        return total_in(sum_of([x.shown for x in every]), sum_of([x.gbp for x in every]), p.head, rates)
    return member_total(p.a, p.view, p.head, growths)


class ViewWords(NamedTuple):
    who: str
    own: str


def view_words(a: AssetFigures, reader: Reader, view: str) -> ViewWords:
    if view == HOUSEHOLD_VIEW:
        return ViewWords("Household", "What we own")
    if view == reader.member.member_id:
        return ViewWords("Me", "What I own")
    name = name_of_member(a.figures, view)
    return ViewWords(name, f"What {name} owns")


def admin_name(a: AssetFigures) -> str:
    """The admin a member who is not one is pointed to."""
    return next((member_name(m) for m in a.figures.members if m.writes), "An admin")


def growths_of(a: AssetFigures) -> dict[str, Growth]:
    """Each open asset's growth, by record id."""
    return {
        h.record.record_id: growth_of(h, a.history.get(h.record.record_id, ()), a.settings)
        for h in assets_of(a.figures)
    }


def compose_assets(a: AssetFigures, reader: Reader, view: str, currency: Currency, filters: AssetFilters) -> AssetsPage:
    """The Assets page for `reader`, in `view` (the household when the reader has no tab for it), in `currency` and
    with `filters` (`buildAssets`, with 2c)."""
    head = currency
    rates = a.figures.rates
    today = a.figures.today.isoformat()
    known = resolve_view(reader, view)
    page = Page(a, reader, known, head)
    words = view_words(a, reader, known)
    growths = growths_of(a)
    every = held_in(a, known, head, growths)
    all_gbp = sum_of([x.gbp for x in every])
    total = view_total(page, every, growths)
    # MA-446: the whole in the currency beside the page's, as the page would show it in that currency.
    alt = alt_of(head)
    alt_total = (
        total_in(sum_of([in_head(x.value, x.holding.record.ccy, alt, rates) for x in every]), all_gbp, alt, rates)
        if known == HOUSEHOLD_VIEW
        else member_total(a, known, alt, growths)
    )
    filtered = filters.kind != "all" or filters.country != "all" or filters.matures != "any"
    shown_held = [x for x in every if _matches(x, filters, today)] if filtered else every
    shown_total = (
        total_in(sum_of([x.shown for x in shown_held]), sum_of([x.gbp for x in shown_held]), head, rates)
        if filtered
        else total
    )
    places = list(dict.fromkeys(x.holding.record.country for x in every))
    where = "in the UK and India" if len(places) > 1 else ("in India" if places and places[0] == INDIA else "in the UK")
    who = "" if known == HOUSEHOLD_VIEW else f"{words.who} · "
    head_words = f"{who}{plural(len(every), 'asset')} {where}" if every else "No assets yet"
    rate = rate_line(a, head)
    money = MONEY_WORDS[head][0]

    if filtered:
        ccys: list[Currency] = list(dict.fromkeys(x.holding.record.ccy for x in shown_held))
        one = ccys[0] if len(ccys) == 1 and ccys[0] != head else None
        hero = SummaryHero(
            over=f"Matching · {len(shown_held)} of {plural(len(every), 'record')}",
            aside="",
            under=filter_words(filters),
            total=fig(shown_total, head),
            alt=fig(sum_of([x.value for x in shown_held]), one) if one is not None else None,
            line=f"Held in {MONEY_WORDS[one][0]}; the total is in {money} at {rate}"
            if one is not None
            else f"In {money} at {rate}",
            parts=hero_parts(shown_held, shown_total, head, today, filtered=True),
        )
    else:
        share = "" if known == HOUSEHOLD_VIEW else joint_share(a, reader, known, [x.holding for x in every])
        half = f" Joint records at {share}." if share else ""
        hero = SummaryHero(
            over=f"{words.own} · Household" if known == HOUSEHOLD_VIEW else words.own,
            aside=plural(len(every), "record"),
            total=fig(total, head),
            alt=fig(alt_total, alt),
            line=f"UK and India, in {money} at {rate}{f'.{half}' if half else ''}",
            parts=hero_parts(every, total, head, today, filtered=False),
        )

    if filtered:
        summary = AssetsSummary(
            hero=hero,
            maturing=Maturing(rows=maturing(a, shown_held, head), foot=FOOT_MATURES),
            foot=f"Filters only change the view. Clear them to see all {plural(len(every), 'record')} again; nothing "
            "here changes a record.",
        )
    else:
        kinds = [(k, [x for x in every if kind_of(x.holding) == k.id]) for k in KINDS]
        kinds = [(k, items) for k, items in kinds if items]
        kind_totals = largest_remainder([sum_of([x.shown for x in items]) for _, items in kinds], total)
        by_kind = tuple(
            KindBar(
                id=k.id,
                label=k.label,
                tone=k.tone,
                fig=fig(part, head),
                share=(share := ratio(sum_of([x.gbp for x in items]), all_gbp)),
                share_text=share_text(share),
            )
            for (k, items), part in zip(kinds, kind_totals, strict=True)
        )
        summary = AssetsSummary(
            hero=hero,
            by_kind=by_kind,
            methods=methods_card(a, known, [(x.holding, x.growth) for x in every]),
            maturing=Maturing(rows=maturing(a, every, head), foot=FOOT_MATURES),
            whose=whose(page, every, total),
            look=look_of(a, reader, every, known),
            chart=assets_chart(page, every, kinds, Whole(total, alt_total)),
        )

    n = len(every)
    few = (
        Few(
            title=f"{NUMBER_WORDS[n] if n < len(NUMBER_WORDS) else n} {'record' if n == 1 else 'records'}, so no kinds "
            "to open",
            text=f"Up to {FEW} records the page lists them all, as here. From {FEW + 1} it opens on its kinds. New "
            "records are added in the chat.",
        )
        if 0 < n <= FEW
        else None
    )
    periods = (
        periods_of(a, shown_held, shown_total, head)
        if filters.kind != "all" and any(matures(x.holding) for x in shown_held)
        else None
    )
    kinds_drawn = kinds_of(page, shown_held, shown_total, all_gbp)
    return AssetsPage(
        empty=n == 0,
        head=head_words,
        admin=reader.member.writes,
        admin_name=admin_name(a),
        filters=filters,
        menus=menus(a, every, filters),
        matching=f"{len(shown_held)} of {plural(n, 'record')}" if filtered else None,
        no_match=no_match(filters) if filtered and not shown_held else None,
        groups=kinds_drawn.groups,
        trail=kinds_drawn.trail,
        summary=summary,
        currency=head,
        few=few,
        periods=periods,
        tags=tag_totals(kinds_drawn.groups, head),
        change=kinds_drawn.change,
    )

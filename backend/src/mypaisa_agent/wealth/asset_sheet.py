"""One asset's sheet (MA-217, home-slice-design §12.2): a port of `web/src/lib/stub/asset-sheet.ts`, function for
function, with 2c's XIRR chip (`wealth/xirr_words.py`) and the fixes the contract names. Its value and the line it
draws, its figures with the ones an admin may correct, its events and its files, each in the board's words.

**Which sheet, in the stub's order:** an investment account its own (MA-459, `wealth/accounts.py`: its curve, its
returns with the XIRR's chip among them, its payments and balances, and what is inside it); a record with a SIP is a
fund; a fixed deposit with its compounding a deposit; an MIS its own (MA-450: its payout, its payouts and the principal
back at maturity); a property; a flat being built; a record that unlocks at an age a pension; a cash pot or an account
cash; a record with units a holding; anything else the record's figures. A record not on file, or a debt's id, is the
`missing` sheet.

**Where it differs from the stub, on purpose** (each named in the contract):

- every figure is a `Decimal` from the records and is rounded once, where it is shown; the deposit's quarters are
  `wealth/deposits.py`'s and the growth is `wealth/returns.py`'s (S11: never the figure set's rate);
- the XIRR is the chip, not a section: the fund's working and its XIRR stat go, and the fund's stats are three with
  "In <money>", else two; a record's "XIRR Not yet" goes (S5);
- a fund's flows are the record's own pay-ins, never made from its SIP and what was invested; the fund's line names the
  close of the record's figure day (S15); the SIP's day is an ordinal (S19); its invented file goes (S6);
- a pension is its own page since MA-471 (`wealth/pension_sheet.py`), which the stub has none of: how it grew with what
  was paid in told apart, its own details in place of the eight key ones, and what each file gave;
- a flat being built shows no payment stages until a story seeds the schedule (Q1 c), and since MA-444 (option A)
  its figure is its valuation, never what is paid so far;
- no prices are behind (S10), and no sheet here says "after the correction" or "Added today", which are the stub's
  scenes: a correction in place is its own route's (MA-459), and it answers who made it and when;
- the missing sheet never says "Illustrative figures" (Q3);
- a sheet's Files section lists the record's kept files the reader may open, newest first (MA-148,
  docs/backend/files-design.md §3), and with none is the stub's "none yet" as before; a fixed deposit's sheet ends
  with one too (decision 1).

Every sheet but the missing one and a pension's has its key details just above Files (MA-452,
`wealth/key_details.py`).

Words that name who did something are ported as they are (Q1 d), and so are the hard-coded chart scales (S20). Pure."""

from collections.abc import Sequence
from datetime import date
from decimal import ROUND_CEILING, ROUND_HALF_UP, Decimal
from typing import NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    AssetSheet,
    CalloutSection,
    ChartSection,
    EventsSection,
    FileRow,
    FilesSection,
    History,
    HistoryFrom,
    HistoryRow,
    KeyDetail,
    KeyDetailsSection,
    LegendItem,
    LineChart,
    MaturitySection,
    PayoutSection,
    PayoutsSection,
    SheetSection,
    SingleSection,
    StatsSection,
    StripYear,
)
from mypaisa_agent.domain.assets import AssetFigures, Bit, DatedChip, DatedRow, RecChip, RowSource, Stat
from mypaisa_agent.domain.documents import DocumentKind, DocumentLink
from mypaisa_agent.domain.home import Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.kinds import Liquidity, Side
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig, RecordEdit
from mypaisa_agent.domain.records import Owner, RecordStatus
from mypaisa_agent.domain.sources import SourceLink
from mypaisa_agent.wealth.accounts import (
    View,
    account_sections,
    balance_edit,
    day_text,
    in_and_out,
    over_line,
    read_account,
)
from mypaisa_agent.wealth.assets import (
    admin_name,
    being_built_line,
    handover_of,
    matures_of,
    pct_text,
    possession_month,
    share_noun,
    whose_split,
)
from mypaisa_agent.wealth.charts import Axis, days_between, dot, points, x_ticks, y_ticks
from mypaisa_agent.wealth.curve import gain_fig
from mypaisa_agent.wealth.deposits import add_months, day_in, deposit_value, months_from, payout_days, quarters
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, MONEY_WORDS, rate_pair
from mypaisa_agent.wealth.history import history_of_rows
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.key_details import before_files, key_details
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.parts import alt_of, beside_fig, paise_fig
from mypaisa_agent.wealth.pension import TWO_VALUES, read_pension, yearly_income
from mypaisa_agent.wealth.pension_sheet import (
    FILES_TITLE,
    age_of,
    details_section,
    grew_section,
    income_section,
    one_value_section,
    value_source,
)
from mypaisa_agent.wealth.pension_sheet import gave as pension_gave
from mypaisa_agent.wealth.pension_sheet import marks as pension_marks
from mypaisa_agent.wealth.record_words import ACCOUNT_KINDS, BEING_BUILT, LONG_SUB, kind_word, shown_name
from mypaisa_agent.wealth.returns import (
    MONEY_IN,
    YEAR_DAYS,
    Growth,
    counted_flows,
    growth_of,
    way_of,
)
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round, ratio, sum_of
from mypaisa_agent.wealth.rows import (
    LINE_TERMINATORS,
    member_of,
    money_attr,
    name_of,
    name_of_member,
    number_attr,
    owner_names,
    pays_income,
    text_attr,
    value_edit,
)
from mypaisa_agent.wealth.sources import Sources, read_sources
from mypaisa_agent.wealth.tags import ended_early, ended_of, ran_until, was_due
from mypaisa_agent.wealth.totals import amount_of, member_name
from mypaisa_agent.wealth.trail import linked_ids, loan_against
from mypaisa_agent.wealth.trail_sheet import Read, added_shown, sheet_trail, terms_of
from mypaisa_agent.wealth.valuations import figure_day, is_dated
from mypaisa_agent.wealth.words import (
    CENTS,
    COUNTRY_SHORT,
    MONTH_NAMES,
    capital,
    day_label,
    day_parts,
    grouped_units,
    list_words,
    month_of,
    ordinal,
    plural,
    rate_pct_text,
    short_day,
)
from mypaisa_agent.wealth.xirr_words import xirr_chip

# The board writes a curly apostrophe (U+2019) in its words; it is spelt as its escape here.
SAVE_NOTE = "Save writes a correction with its audit row. Nothing else on the record changes."
ON_RECORD = "On record since"  # a value whose own day nobody gave, and what is said of that
NO_DAY = "when it was valued is not on record"
ONE_VALUE = "A line needs two. The chart starts with the next valuation or balance."
NOT_FOUND = "Not found"
NOT_ON_RECORD = "Not on record"  # in a figure's place, where the record has none
CASH_KINDS = frozenset({"cash", "savings_account", "current_account"})
# The kinds whose units are units, not shares (the stub's HOLDINGS word: BlackRock's fund is "units").
UNIT_KINDS = frozenset({"oeic", "mutual_fund"})
QUARTER_WORDS = ("first", "second", "third", "fourth")
CHECK_IN_AT = "09:00"
HUNDRED = Decimal(100)
# The hard-coded chart scales, ported as they are (S20; a follow-up builds them from the figures).
FUND_SCALE = (Decimal(0), Decimal(600_000))
FUND_TICKS = (Decimal(200_000), Decimal(400_000), Decimal(600_000))
DEPOSIT_LOW = Decimal(480_000)
DEPOSIT_HIGH = Decimal(625_000)
DEPOSIT_TICKS = (Decimal(550_000), Decimal(600_000))
DEPOSIT_HEADROOM = Decimal("1.01")
DEPOSIT_FOOTROOM = Decimal("0.96")  # a viewer's deposit chart starts a little under what was put in (MA-396)
PROPERTY_LOW = Decimal("0.82")
PROPERTY_HIGH = Decimal("1.06")
PROPERTY_STEP_INR = Decimal(2_500_000)
PROPERTY_STEP = Decimal(100_000)
GRID_SHOWN = 2  # a property's scale shows its top two lines
FUND_YEARS = 3  # the fund's axis marks the three years after its first
TWO_VALUATIONS = 2
FUND_STATS_WITH_HEAD = 3  # paid in, the gain, and the value in the head's money
MINUS = "\u2212"  # the board's minus sign
# A count in a sentence (`assets.ts` `numberWord`): "two"; past twelve, its digits.
# A flat being built's handover note (MA-444): months to a year, then to the nearest half year, "2½".
MONTHS_A_YEAR = 12
HALF_YEAR = 6
TWO_HALVES = 2  # one year: "1 year", not "1 years"
HALF = "\u00bd"
COUNT_WORDS = ("one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve")
# A kept file's note (MA-148): what it is, then its caption, or the day it was sent and its size.
FILE_WORDS = {DocumentKind.PHOTO: "Photo", DocumentKind.PDF: "PDF"}
KB = Decimal(1000)
MB = Decimal(1_000_000)
TENTH = Decimal("0.1")


class Built(NamedTuple):
    """What a kind's builder gives the sheet: its chips and sections, and the words it sets in place of the sheet's
    own."""

    chips: tuple[RecChip, ...]
    sections: tuple[SheetSection, ...]
    line: str | None = None
    secret: str | None = None
    value_note: str | None = None
    sub: str | None = None
    value: Decimal | None = None  # the head's figure, when it is not the record's value (an MIS: its principal)
    value_edit: RecordEdit | None = None  # the head's pencil, when it corrects a field other than the value
    over: str | None = None  # the line over the title, when it is not the kind, the country and whose it is
    alt: Fig | None = None  # the figure beside the head's, when it is not the head's currency beside the record's own
    # the head's figure when it is not a value: a year's income, with nothing beside it and no pencil (MA-471)
    alone: Fig | None = None
    value_source: RowSource | None = None  # the file the head's figure was read from, when the builder knows it


class Sheet(NamedTuple):
    """One sheet's reading: the household, who reads it, the record, the currency at the head, and its growth."""

    a: AssetFigures
    reader: Reader
    holding: Holding
    head: Currency
    growth: Growth
    files: tuple[DocumentLink, ...] = ()
    links: tuple[SourceLink, ...] = ()

    @property
    def h(self) -> HouseholdFigures:
        return self.a.figures

    @property
    def sources(self) -> Sources:
        """Where the record's figures came from, as this reader may see it (MA-463)."""
        history = self.a.history.get(self.holding.record.record_id, ())
        return read_sources(self.holding, history, self.files, self.links)

    @property
    def admin(self) -> bool:
        return self.reader.member.writes

    @property
    def own_scale(self) -> bool:
        """Whether a chart is drawn on the record's own scale (MA-396). A viewer's amounts are hidden, and a height on a
        scale of round amounts gives them back: a point halfway up a chart that ends at ₹6,00,000 is ₹3,00,000."""
        return self.reader.member.role is Role.VIEWER

    @property
    def ccy(self) -> Currency:
        return self.holding.record.ccy

    @property
    def value(self) -> Decimal:
        return amount_of(self.holding)

    @property
    def today(self) -> str:
        return self.h.today.isoformat()

    @property
    def until(self) -> str:
        """The last day the record ran, which its payouts and its interest are counted to."""
        return ran_until(self.holding, self.a.history.get(self.holding.record.record_id, ()), self.today)


# ---------- small words and figures ----------


def exact(n: Decimal, currency: Currency) -> Fig:
    """An amount with its pence or paise, as a price or a NAV is written: two places, a half rounded up."""
    return Fig(amount=n.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE), currency=currency)


def money_words(n: Decimal, ccy: Currency) -> str:
    """A whole amount in words: "₹10,000" (`asset-sheet.ts` `money`)."""
    return format_money(js_round(n), ccy, whole=True)


def aside(admin: bool, what: str = "a figure") -> str:  # noqa: FBT001 - the stub's own signature
    return f"tap {what} to correct it" if admin else "as recorded"


def edit_for(admin: bool, e: RecordEdit) -> RecordEdit | None:  # noqa: FBT001 - the stub's own signature
    return e if admin else None


def held_money(holding: Holding, name: str) -> str:
    """An amount as its pencil sends it: what the record holds, "" while it holds none, never what the sheet draws in
    its place. The api refuses a Save whose `seen` is not the record's own (MA-459)."""
    amount = money_attr(holding, name)
    return "" if amount is None else decimal_text(amount)


def single() -> SingleSection:
    return SingleSection(kind="single", title="One value on record", text=ONE_VALUE)


def no_files(what: str) -> FilesSection:
    return FilesSection(
        kind="files",
        aside="none yet",
        rows=(),
        empty=f"No files yet. {what} sent in the chat is kept with this record, and opens from here.",
    )


def size_words(size: int) -> str:
    """A file's size as the sheet writes it: whole KB under 1 MB ("340 KB", at least "1 KB"), else MB to one place
    ("1.2 MB"), decimal, a half rounded up."""
    kb = (Decimal(size) / KB).quantize(ONE, rounding=ROUND_HALF_UP)
    if kb < KB:
        return f"{max(kb, ONE)} KB"
    return f"{(Decimal(size) / MB).quantize(TENTH, rounding=ROUND_HALF_UP)} MB"


def file_note(link: DocumentLink) -> str:
    """ "Photo · <caption>" when a caption was given, else "Photo · Sun 20 Dec 2026 · 1.2 MB" (the day on
    Europe/London); "PDF" for a PDF."""
    what = FILE_WORDS[link.kind]
    if link.caption is not None:
        return f"{what} \u00b7 {link.caption}"
    return f"{what} \u00b7 {day_label(link.sent_on.isoformat(), with_year=True)} \u00b7 {size_words(link.size)}"


def files_section(what: str, s: Sheet) -> FilesSection:
    """A record's kept files, newest first, "1 file" or "<n> files", each with what it gave (MA-463); with none, exactly
    `no_files(what)`."""
    if not s.files:
        return no_files(what)
    sources = s.sources
    newest = sorted(s.files, key=lambda f: (f.sent_at, f.document_id), reverse=True)
    return FilesSection(
        kind="files",
        aside=plural(len(newest), "file"),
        rows=tuple(
            FileRow(
                id=f.document_id,
                name=f.original_name,
                note=file_note(f),
                label=sources.label(f.document_id),
                gave=sources.gave(f.document_id),
                marks=sources.marks(f.document_id),
                under=month_of(f.sent_on.isoformat()),
            )
            for f in newest
        ),
    )


def lock_line(h: HouseholdFigures) -> str:
    """What a member who is not an admin is told in place of the pencils (MA-201): who can (`lockLine`)."""
    admins = [member_name(m) for m in h.members if m.writes]
    who = f"{admins[0]} is one" if len(admins) == 1 else f"{' and '.join(admins)} are"
    return f"Only an admin corrects a figure; {who}. Ask about any figure in the chat."


def liquid_chip(holding: Holding, today: str) -> RecChip:
    """Closed or sold, Matured (from the record's status), Liquid, locked until an age or a day, or locked; a day gone
    by "was due", as the record's tag has it (MA-491)."""
    ended = ended_of(holding)
    if ended is not None:
        return RecChip(tone="neutral", icon="lock", text=capital(ended))
    if holding.state.status is RecordStatus.MATURED:
        return RecChip(tone="liquid", icon="droplet", text="Matured")
    if holding.record.liquidity is Liquidity.LIQUID:
        return RecChip(tone="liquid", icon="droplet", text="Liquid")
    unlocks = number_attr(holding, "unlocks_at")
    if unlocks is not None:
        return RecChip(tone="neutral", icon="lock", text=f"Locked until {decimal_text(unlocks)}")
    matures = text_attr(holding, "maturity_date")
    if matures:
        when = "Was due" if was_due(holding, today) else "Locked until"
        return RecChip(tone="neutral", icon="lock", text=f"{when} {day_label(matures, with_year=True)}")
    return RecChip(tone="neutral", icon="lock", text="Locked")


def asks_on(s: Sheet, matures: str) -> bool:
    """Whether MyPaisa is still to ask on the record's day: it is open, and its day has not gone by."""
    return s.holding.state.status is RecordStatus.OPEN and matures >= s.today


def under_title(chips: Sequence[RecChip]) -> str:
    """What the line under a title takes from the first chip: when it matures, and never how soon it can be used, which
    the record's tag says beside it (MA-491)."""
    said = chips[0].text if chips else ""
    return "" if said in {"Liquid", "Locked"} else said.replace("Locked until ", "Matures ")


def called(h: HouseholdFigures, member_id: str, otherwise: str) -> str:
    """What the household calls a member, or `otherwise` for one it does not list (the stub's `h.member(id)?.name ??
    otherwise`)."""
    member = member_of(h, member_id)
    return member_name(member) if member is not None else otherwise


def whose_of(s: Sheet) -> Stat:
    owners = s.holding.record.owners
    return Stat(
        id="whose",
        label="Whose",
        text=whose_split(s.a, owners),
        note="shared" if len(owners) > 1 else "all of it",
    )


def equal_share(owners: Sequence[Owner]) -> str | None:
    """The noun each owner's share goes by, where a joint record is held equally ("half", "third"); else None."""
    nouns = [share_noun(o.share_pct) for o in owners]
    return nouns[0] if len(owners) > 1 and all(n == nouns[0] for n in nouns) else None


def each_share(s: Sheet, noun: str) -> Stat:
    owners = s.holding.record.owners
    return Stat(
        id="half",
        label=f"Each {noun}",
        fig=fig(WIDE.divide(s.value, Decimal(len(owners))), s.ccy),
        note=list_words([f"{name_of_member(s.h, o.member)}\u2019s" for o in owners]),
    )


def loan_on(s: Sheet) -> Holding | None:
    """The first debt drawn against the record, or a debt the board links to it by id (S9)."""
    return loan_against(s.h, s.holding.record.record_id)


def lender_of(name: str) -> str:
    """A loan's lender from its name: the part after the first " · ", less a closing note in brackets (`name.split(' ·
    ')[1]?.replace(/ \\(.+\\)$/, '')`, the leftmost " (" whose note holds no line break); the whole name when it has
    no " · "."""
    if " · " not in name:
        return name
    lender = name.split(" · ")[1]
    if lender.endswith(")"):
        at = lender.find(" (")
        while at >= 0:
            inside = lender[at + 2 : -1]
            if inside and LINE_TERMINATORS.isdisjoint(inside):
                return lender[:at]
            at = lender.find(" (", at + 1)
    return lender


def iso(day: date) -> str:
    return day.isoformat()


def grown(amount: Decimal, rate: Decimal, frm: str, to: str) -> Decimal:
    """`amount` grown at `rate` a year (a fraction) from one day to another, a year being 365.25 days."""
    years = WIDE.divide(Decimal(days_between(frm, to)), YEAR_DAYS)
    return WIDE.multiply(amount, WIDE.power(WIDE.add(ONE, rate), years))


def monthly(first: str, last: str) -> list[str]:
    """The days from `first` a month apart, on its day of the month (held to a month's last day), up to `last`'s
    month, and `last` itself in place of the final one."""
    months = months_from(first, last)
    day = int(first[8:10])
    return [last if m == months else day_in(add_months(first, m), day) for m in range(months + 1)]


def grid(axis: Axis, step: Decimal) -> list[Decimal]:
    """A scale's lines every `step` from the axis's foot to its top, the top two (`gridFor`)."""
    out: list[Decimal] = []
    v = WIDE.multiply(WIDE.divide(axis.low, step).to_integral_value(rounding=ROUND_CEILING), step)
    while v <= axis.high:
        out.append(v)
        v = WIDE.add(v, step)
    return out[-GRID_SHOWN:]


def count_word(n: int) -> str:
    """A count as a word in a sentence, "two"; past twelve, or below one, its digits (`numberWord`)."""
    return COUNT_WORDS[n - 1] if 1 <= n <= len(COUNT_WORDS) else str(n)


def pct_of(a: Decimal, b: Decimal) -> str:
    """`a` of `b` as a percentage to one place, a half rounded up, "0.0%" of nothing (`pctOf`): "22.2%"."""
    return pct_text(ratio(a, b))


def gain_stat(gain: Decimal, base: Decimal, ccy: Currency, of: str, where: str = "") -> Stat:
    """What a record gained or lost on `base`, which `of` names. The arrow says which way, so the amount is its size
    alone; one that rounds to nothing went neither way. With nothing paid there is no per cent of it."""
    g = gain_fig(gain, None, ccy)
    if g.up is None:
        note = f"worth {of}"
    elif base <= 0:
        note = f"{'more' if g.up else 'less'} than {of}"
    else:
        note = f"{g.fig.pre}{pct_of(gain.copy_abs(), base)} on {of}"
    return Stat(id="gain", label=f"{g.word}{where}", fig=g.fig, up=g.up, note=note)


def month_year(day: str) -> str:
    p = day_parts(day)
    return f"{p.month} {p.year}"


# ---------- a mutual fund on a SIP: its value grown at its XIRR ----------


def fund_sections(s: Sheet) -> Built:
    """A fund on a SIP: its value line, each dated flow grown at the XIRR they solve to, above what was paid in; what
    was paid in and the gain; its SIPs as events. The flows are the record's own (§12.2), never made up from its SIP
    and what it holds; with none, one value on record."""
    ccy, head, rates = s.ccy, s.head, s.h.rates
    amount = money_attr(s.holding, "sip_amount") or ZERO
    sip_day = int(number_attr(s.holding, "sip_day") or ONE)
    g = s.growth
    flows = [(iso(f.day), f.amount) for f in g.flows if f.what != "value"] if g.method == "xirr" else []
    days = [iso(f.day) for f in g.flows if f.what == "in"] if g.method == "xirr" else []
    n = len(flows)
    valued = iso(s.holding.state.as_of)
    first = days[0] if days else valued
    rate = g.solve.rate if g.solve is not None and g.solve.rate is not None else ZERO
    invested = money_attr(s.holding, "invested")
    if invested is None:
        invested = -sum_of([x for _, x in flows])

    sections: list[SheetSection] = []
    if n:
        series: list[tuple[str, Decimal]] = []
        paid: list[tuple[str, Decimal]] = []
        for t in monthly(first, valued):
            series.append((t, -sum_of([grown(x, rate, d, t) for d, x in flows if d <= t])))
            paid.append((t, -sum_of([x for d, x in flows if d <= t])))
        low, high = FUND_SCALE
        top = max(s.value, *(n for _, n in (*series, *paid)))
        if s.own_scale and top > 0:
            high = top
        axis = Axis(date.fromisoformat(first), date.fromisoformat(valued), low, high)
        start_year = int(first[:4])
        sections.append(
            ChartSection(
                kind="chart",
                chart=LineChart(
                    kind="line",
                    value=points(axis, series),
                    dashed=points(axis, paid),
                    ys=y_ticks(axis, FUND_TICKS, ccy),
                    xs=x_ticks(
                        axis,
                        [
                            (first, f"{day_parts(first).month} {start_year}"),
                            *[(f"{start_year + k}-01-01", str(start_year + k)) for k in range(1, FUND_YEARS + 1)],
                            (valued, day_parts(valued).month),
                        ],
                    ),
                    dots=(dot(axis, valued, s.value, fig(s.value, ccy)),),
                    legend=(
                        LegendItem(key="line", text="Value, each SIP grown at its XIRR"),
                        LegendItem(key="dash", text=f"Paid in, {money_words(amount, ccy)} a month"),
                    ),
                    aria=(
                        f"The value from {day_label(first, with_year=True)} to {day_label(valued, with_year=True)}, "
                        "each SIP grown at its XIRR, above what was paid in"
                    ),
                ),
            )
        )
    else:
        sections.append(single())

    stats = [
        Stat(
            id="paid",
            label="Paid in",
            fig=fig(invested, ccy),
            note=f"{n} SIPs since {day_parts(first).month} {first[:4]}" if n else "as recorded",
        ),
        gain_stat(WIDE.subtract(s.value, invested), invested, ccy, "what went in"),
    ]
    beside = beside_fig(s.value, ccy, head, rates)
    paid_beside = beside_fig(invested, ccy, head, rates)
    if beside is not None and paid_beside is not None:
        stats.append(
            Stat(
                id="head",
                label=f"In {MONEY_WORDS[head][0]}",
                fig=beside,
                note=f"paid in {format_money(paid_beside.amount, head, whole=True)}",
            )
        )
    sections.append(StatsSection(kind="stats", cols=3 if len(stats) == FUND_STATS_WITH_HEAD else 2, stats=tuple(stats)))

    today = s.h.today
    nxt = day_in(add_months(s.today, 1 if today.day > sip_day else 0), sip_day)
    events = [
        DatedRow(
            id="next",
            icon="calendar-clock",
            title=f"Next: {day_label(nxt)}",
            note="MyPaisa asks an admin whether it went through",
            chip=DatedChip(tone="info", text="Due"),
            fig=fig(amount, ccy),
            sub=beside_fig(amount, ccy, head, rates),
        )
    ]
    if ended_of(s.holding) is not None:  # one that is over takes no more payments
        events = []
    newest_first = days[::-1]
    if newest_first:
        events.append(
            DatedRow(
                id="sip-1",
                icon="calendar-check",
                title=f"SIP · {day_label(newest_first[0], with_year=True)}",
                note=f"went through, {admin_name(s.a)} said so",
                fig=fig(amount, ccy, "+"),
            )
        )
    if len(newest_first) > 1:
        events.append(
            DatedRow(
                id="sip-2",
                icon="calendar-check",
                title=f"SIP · {day_label(newest_first[1], with_year=True)}",
                note="went through",
                fig=fig(amount, ccy, "+"),
            )
        )
    if n:
        events.append(
            DatedRow(
                id="first",
                icon="flag",
                title=f"First SIP · {day_label(first, with_year=True)}",
                note=f"{n} in all, {money_words(amount, ccy)} each",
                fig=fig(amount, ccy, "+"),
            )
        )
    sections.extend(
        [
            EventsSection(
                kind="events",
                title="Events",
                aside=f"{n} SIPs so far",
                rows=tuple(events),
                history=fund_history(s) if n else None,
            ),
            files_section("A statement", s),  # S6: the invented file goes
        ]
    )
    on = ordinal(sip_day)
    return Built(
        chips=(
            liquid_chip(s.holding, s.today),
            RecChip(
                tone="neutral",
                icon="repeat",
                text=f"SIP {money_words(amount, ccy)} on the {on}",
                hidden=f"SIP on the {on}",
            ),
        ),
        sections=tuple(sections),
    )


def fund_history(s: Sheet) -> History | None:
    """Every SIP and withdrawal on record, newest first, with its mark (MA-464)."""
    ccy, sources = s.ccy, s.sources
    moves = sorted(
        counted_flows(s.holding, s.a.history.get(s.holding.record.record_id, ())),
        key=lambda e: (e.day, e.seq),
        reverse=True,
    )
    by_id = {f"event.{e.seq}": e for e in moves}
    sips = all(e.type in MONEY_IN for e in moves)
    n = plural(len(moves), "SIP" if sips else "payment")
    return history_of_rows(
        [
            HistoryRow(
                id=f"event.{e.seq}",
                day=day_label(iso(e.day)),
                on=day_label(iso(e.day), with_year=True),
                what="SIP" if e.type in MONEY_IN else "Withdrawn",
                fig=paise_fig(e.amount, ccy, "+" if e.type in MONEY_IN else MINUS),
                way=way_of(e),
                source=sources.of(e),
            )
            for e in moves
        ],
        open_label=f"Show all {n}",
        title="Every SIP" if sips else "Every payment",
        sub=(Bit(text=f"{n}: "), *in_and_out(moves, ccy)),
        said=lambda rows: in_and_out([by_id[r.id] for r in rows], ccy),
        foot=sources.foot(moves),
    )


# ---------- a fixed deposit compounded each quarter ----------


def deposit_terms(s: Sheet, principal: Decimal, rate_text: str, opened: str) -> tuple[Stat, ...]:
    """What was put in, at what rate and since when, each corrected in place by an admin."""
    ccy, admin = s.ccy, s.admin
    symbol = CURRENCY_SYMBOL[ccy]
    record_id = s.holding.record.record_id
    p = day_parts(opened)
    return (
        Stat(
            id="principal",
            label="Put in",
            fig=fig(principal, ccy),
            note="the principal",
            edit=edit_for(
                admin,
                RecordEdit(
                    record_id=record_id,
                    field="principal",
                    kind="amount",
                    label="Put in",
                    current=held_money(s.holding, "principal"),
                    lead=symbol,
                    currency=ccy,
                    note=SAVE_NOTE,
                ),
            ),
        ),
        Stat(
            id="rate",
            label="Rate",
            text=rate_text,
            note=f"a year, compounded {text_attr(s.holding, 'compounding') or 'quarterly'}",
            edit=edit_for(
                admin,
                RecordEdit(
                    record_id=record_id,
                    field="rate",
                    kind="rate",
                    label="Rate, a year",
                    current=rate_text.removesuffix("%"),
                    unit="%",
                    note=(
                        "Save writes a correction with its audit row. The value today and at maturity follow from the "
                        "rate."
                    ),
                ),
            ),
        ),
        Stat(
            id="opened",
            label="Opened",
            text=f"{p.day} {p.month} {p.year}",
            note=day_label(opened, with_year=True),
            edit=edit_for(
                admin,
                RecordEdit(
                    record_id=record_id,
                    field="opened",
                    kind="date",
                    label="Opened on",
                    current=text_attr(s.holding, "opened") or "",
                    note="Save writes a correction with its audit row. The term and the interest dates follow from it.",
                ),
            ),
        ),
    )


def as_recorded(s: Sheet) -> Built:
    """A deposit whose record does not say it is compounded each quarter, or holds another amount at maturity than that
    comes to: what is on record alone, its terms corrected in place, and no quarter's interest (MA-489)."""
    built = other_sections(s)
    principal, opened = money_attr(s.holding, "principal"), text_attr(s.holding, "opened")
    rate = number_attr(s.holding, "rate")
    if principal is None or not opened or rate is None:
        return built
    terms = deposit_terms(s, principal, rate_pct_text(rate), opened)
    return built._replace(
        sections=tuple(
            section.model_copy(update={"stats": (*terms, *(x for x in section.stats if x.id != "rate"))})
            if isinstance(section, StatsSection)
            else section
            for section in built.sections
        )
    )


def deposit_sections(s: Sheet) -> Built:
    """A fixed deposit compounded each quarter: a step each quarter from its principal to its maturity value, its
    terms (an admin corrects them in place), the question asked on the day, and the interest added so far. One that
    compounds in another way, or pays another amount, is `as_recorded`."""
    if terms_of(s.holding) is None:
        return as_recorded(s)
    ccy, head, today = s.ccy, s.head, s.until
    principal = money_attr(s.holding, "principal") or s.value
    opened = text_attr(s.holding, "opened") or today
    matures = text_attr(s.holding, "maturity_date") or today
    rate_pct = number_attr(s.holding, "rate") or ZERO
    r = WIDE.divide(rate_pct, HUNDRED)
    qs = quarters(principal, r, opened, matures)
    at_maturity = qs[-1].value if qs else principal
    now = deposit_value(principal, r, opened, matures, today)
    low, high = DEPOSIT_LOW, max(DEPOSIT_HIGH, WIDE.multiply(at_maturity, DEPOSIT_HEADROOM))
    if s.own_scale and principal > 0:
        low, high = WIDE.multiply(principal, DEPOSIT_FOOTROOM), WIDE.multiply(at_maturity, DEPOSIT_HEADROOM)
    axis = Axis(date.fromisoformat(opened), date.fromisoformat(matures), low, high)
    steps = [(opened, principal), *[(q.day, q.value) for q in qs]]
    years_term = int(js_round(WIDE.divide(Decimal(months_from(opened, matures)), Decimal(12))))
    rate_text = rate_pct_text(rate_pct)
    opened_year = int(opened[:4])
    anniversaries = [day_in(f"{opened_year + k}-{opened[5:7]}", int(opened[8:10])) for k in range(years_term + 1)]
    chart = LineChart(
        kind="line",
        steps=True,
        value=points(axis, steps),
        ys=y_ticks(axis, DEPOSIT_TICKS, ccy),
        xs=x_ticks(axis, [(d, month_year(d)) for d in anniversaries]),
        dots=(
            dot(axis, today, now, fig(now, ccy), "Now ", below=True),
            dot(axis, matures, at_maturity, fig(at_maturity, ccy)),
        ),
        legend=(LegendItem(key="line", text="Value, a step each quarter as interest is added"),),
        aria=(
            f"The value from {day_label(opened, with_year=True)} to {day_label(matures, with_year=True)}, a step each "
            "quarter"
        ),
    )
    terms = (
        *deposit_terms(s, principal, rate_text, opened),
        Stat(id="term", label="Term", text=plural(years_term, "year"), note=f"to {day_label(matures, with_year=True)}"),
    )
    owners = s.holding.record.owners
    asks = called(s.h, owners[0].member, "an admin")
    done = [q for q in qs if q.day <= today]
    events: list[DatedRow] = [
        DatedRow(
            id=q.day,
            icon="banknote",
            title=f"Interest added · {day_label(q.day, with_year=True)}",
            note=f"{QUARTER_WORDS[k]} quarter" if k < len(QUARTER_WORDS) else "a quarter",
            fig=fig(added, ccy, "+"),
            sub=fig(q.value, ccy),
        )
        for k, (q, added) in reversed(list(enumerate(zip(done, added_shown(principal, done), strict=True))))
    ]
    events.append(
        DatedRow(
            id="opened",
            icon="flag",
            title=f"Opened · {day_label(opened, with_year=True)}",
            note=f"for {plural(years_term, 'year')} at {rate_text}",
            fig=fig(principal, ccy),
        )
    )
    ask = CalloutSection(
        kind="callout",
        tone="ask",
        title="Still to be asked",
        text=(
            "Renew it, renew it with the interest, or pay it out: nothing is decided yet. MyPaisa asks "
            f"{asks} on the day, {day_label(matures, with_year=True)}, and a renewal starts a new deposit that "
            "follows this one."
        ),
    )
    next_q = None if ended_of(s.holding) is not None else next((q for q in qs if q.day > today), None)
    beside = beside_fig(at_maturity, ccy, head, s.h.rates)
    last_added = (
        f" Interest was last added on {day_label(done[-1].day if done else opened)}." if len(events) > 1 else ""
    )
    return Built(
        chips=(liquid_chip(s.holding, s.today),),
        line=(
            f"{money_words(principal, ccy)} at {rate_text}, compounded each quarter since "
            f"{day_label(opened, with_year=True)}.{last_added}"
        ),
        sections=(
            ChartSection(kind="chart", chart=chart),
            StatsSection(
                kind="stats",
                cols=3,
                stats=(
                    Stat(
                        id="at",
                        label="At maturity",
                        fig=fig(at_maturity, ccy),
                        note=(
                            f"{format_money(beside.amount, head, whole=True)} at today\u2019s rate"
                            if beside is not None
                            else "the engine\u2019s"
                        ),
                    ),
                    Stat(
                        id="interest",
                        label="Interest by then",
                        fig=fig(WIDE.subtract(at_maturity, principal), ccy),
                        note=f"on {money_words(principal, ccy)}",
                    ),
                    Stat(
                        id="matures",
                        label="Matures",
                        text=day_label(matures, with_year=True),
                        note=f"{plural(years_term, 'year')} from opening",
                    ),
                ),
            ),
            StatsSection(
                kind="stats",
                title="Terms",
                aside=aside(s.admin),
                cols=4,
                stats=terms,
                note=(
                    "The maturity value is worked out from the rate and the dates, so it is not edited itself: correct "
                    "the rate or a date and it follows."
                ),
                note_icon="square-function",
            ),
            *([ask] if asks_on(s, matures) else []),
            EventsSection(
                kind="events",
                title="Events",
                aside=plural(len(events), "event"),
                rows=tuple(events),
                foot=f"Next interest: {day_label(next_q.day, with_year=True)}." if next_q is not None else None,
            ),
            files_section("A deposit receipt", s),  # decision 1 (MA-148): a deposit's files, as every sheet's
        ),
    )


# ---------- an MIS deposit: a payout each month, the principal back at maturity (MA-450) ----------

PAYOUT_ROWS = 3  # the newest payouts Events names one by one
THREE_ACROSS = 3  # Owners shows three across when it has three figures
OPENED_NOTE = "Save writes a correction with its audit row. The payout days follow from it."


def paise_text(n: Decimal, ccy: Currency) -> str:
    """The same in words: "₹5,018.75", "₹1,850"."""
    amount = paise_fig(n, ccy).amount
    return format_money(amount, ccy, whole=amount.as_tuple().exponent == 0)


def month_name_year(day: str) -> str:
    """A day's month in full, with its year: "April 2030"."""
    d = date.fromisoformat(day)
    return f"{MONTH_NAMES[d.month - 1]} {d.year}"


def term_words(months: int) -> str:
    """A term in a sentence: "five years", "one year", "18 months"."""
    years, rest = divmod(months, MONTHS_A_YEAR)
    if rest or not years:
        return plural(months, "month")
    return f"{count_word(years)} {'year' if years == 1 else 'years'}"


def term_count(months: int) -> str:
    """A term in digits: "5 years", "18 months"."""
    years, rest = divmod(months, MONTHS_A_YEAR)
    return plural(months, "month") if rest or not years else plural(years, "year")


def time_to(today: str, day: str) -> str:
    """How long until `day`, in whole months: "in 3 years and 4 months", "in 4 months", "within the month"; "today",
    or "matured" once it has gone."""
    if day < today:
        return "matured"
    if day == today:
        return "today"
    months = months_from(today, day) - (1 if int(day[8:10]) < int(today[8:10]) else 0)
    years, rest = divmod(months, MONTHS_A_YEAR)
    parts = [plural(n, word) for n, word in ((years, "year"), (rest, "month")) if n]
    return f"in {' and '.join(parts)}" if parts else "within the month"


def strip_years(days: Sequence[str]) -> tuple[StripYear, ...]:
    """The years under the strip of payouts, each with how many payouts fall in it."""
    spans: dict[str, int] = {}
    for d in days:
        spans[d[:4]] = spans.get(d[:4], 0) + 1
    return tuple(StripYear(label=year, span=n) for year, n in spans.items())


def pairs_text(ccy: Currency, head: Currency, s: Sheet) -> str:
    """The rates a figure in the head's money is at: "£1 = ₹110.18", and the head's too when neither is the pound."""
    shown: dict[Currency, None] = dict.fromkeys(c for c in (ccy, head) if c != "GBP")
    return ", ".join(rate_pair(c, s.h.rates) for c in shown)


def mis_owners(s: Sheet, principal: Decimal, each: Decimal) -> StatsSection:
    """Owners (MA-450): whose it is, and each one's share of the payout a month. Held equally by two or more, as the
    board draws it: each one's share of the principal and of the payout; else each owner's payout by their share."""
    ccy, owners = s.ccy, s.holding.record.owners
    names = [name_of_member(s.h, o.member) for o in owners]
    noun = equal_share(owners)
    if len(owners) == 1:
        stats = [Stat(id="whose", label="Whose", text=whose_split(s.a, owners), note="all of it")]
        aside_text = "one owner"
    else:
        stats = [Stat(id="whose", label="Whose", text=list_words(names), note="a joint deposit")]
        aside_text = f"{noun} each" if noun is not None else "shared"
    if noun is not None:
        n = Decimal(len(owners))
        stats.extend(
            [
                Stat(
                    id="half",
                    label=f"Each {noun}",
                    fig=fig(WIDE.divide(principal, n), ccy),
                    note=f"of the principal: {list_words([f'{x}\u2019s' for x in names])}",
                ),
                Stat(
                    id="payout-share",
                    label=f"Each {noun} of the payout",
                    fig=paise_fig(WIDE.divide(each, n), ccy, post=" a month"),
                    note="counted in each one\u2019s own view",
                ),
            ]
        )
    else:
        stats.extend(
            Stat(
                id=f"payout-{o.member}",
                label=f"{name}\u2019s payout",
                fig=paise_fig(WIDE.divide(WIDE.multiply(each, o.share_pct), HUNDRED), ccy, post=" a month"),
                note="all of it" if len(owners) == 1 else f"{share_noun(o.share_pct)} of it",
            )
            for o, name in zip(owners, names, strict=True)
        )
    return StatsSection(
        kind="stats",
        title="Owners",
        aside=aside_text,
        cols=3 if len(stats) >= THREE_ACROSS else 2,
        stats=tuple(stats),
    )


def payout_history(s: Sheet, paid: Sequence[str], each: Decimal, at_rate: str) -> History | None:
    """Every payout so far, newest first, and the terms they were worked out from, with the file that gave them: no
    payout is read one by one (MA-464). `at_rate` is " at 7.4% a year", or nothing with no rate on record."""
    ccy, n = s.ccy, plural(len(paid), "payout")
    principal = money_attr(s.holding, "principal") or s.value
    opened = text_attr(s.holding, "opened") or s.today
    source = s.sources.of_terms()

    def came_to(rows: Sequence[HistoryRow]) -> tuple[Bit, ...]:
        return (Bit(fig=paise_fig(WIDE.multiply(each, Decimal(len(rows))), ccy)), Bit(text=" in"))

    return history_of_rows(
        [
            HistoryRow(
                id=d, day=day_label(d), on=day_label(d, with_year=True), what="Payout", fig=paise_fig(each, ccy, "+")
            )
            for d in reversed(paid)
        ],
        open_label=f"Show all {n}",
        title="Every payout",
        sub=(Bit(text=f"{n}: "), Bit(fig=paise_fig(WIDE.multiply(each, Decimal(len(paid))), ccy)), Bit(text=" so far")),
        said=came_to,
        worked=HistoryFrom(
            title=f"Worked out from the deposit\u2019s {'terms' if source is None else 'slip'}",
            text=(
                Bit(fig=paise_fig(principal, ccy), strong=True),
                Bit(text=f"{at_rate}, opened {day_label(opened, with_year=True)}"),
            ),
            source=source,
        ),
    )


def mis_rate(s: Sheet) -> Stat:
    """An MIS's rate with its pencil. With none on record it says so, never "0%" (MA-505), and keeps the pencil, which
    is the one its picture's own rate is corrected by (`rate_fact`)."""
    rate = number_attr(s.holding, "rate")
    return Stat(
        id="rate",
        label="Rate",
        text=NOT_ON_RECORD if rate is None else rate_pct_text(rate),
        note="" if rate is None else "a year",
        edit=edit_for(
            s.admin,
            RecordEdit(
                record_id=s.holding.record.record_id,
                field="rate",
                kind="rate",
                label="Rate, a year",
                current=rate_pct_text(rate or ZERO).removesuffix("%"),
                unit="%",
                note=SAVE_NOTE,
            ),
        ),
    )


def mis_opened(s: Sheet, opened: str) -> Stat:
    """The day an MIS was opened, which its payouts fall on, with its pencil."""
    return Stat(
        id="opened",
        label="Opened",
        text=day_label(opened, with_year=True),
        note=f"the payouts fall on the {ordinal(int(opened[8:10]))}",
        edit=edit_for(
            s.admin,
            RecordEdit(
                record_id=s.holding.record.record_id,
                field="opened",
                kind="date",
                label="Opened on",
                current=text_attr(s.holding, "opened") or "",
                note=OPENED_NOTE,
            ),
        ),
    )


def mis_as_recorded(s: Sheet, opened: str) -> Built:
    """An MIS with neither its payout nor its rate on record: nothing says what it pays, so no payout is counted
    (MA-505), and its rate and its opening day are corrected in place."""
    built = other_sections(s)
    terms = (mis_rate(s), mis_opened(s, opened))
    return built._replace(
        sections=tuple(
            section.model_copy(update={"stats": (*terms, *section.stats)})
            if isinstance(section, StatsSection)
            else section
            for section in built.sections
        )
    )


def mis_sections(s: Sheet) -> Built:
    """An MIS deposit (MA-450, board Web v4 · An MIS deposit): the principal is the value, never grown; the payout and
    its rate, joined in a sentence; the payouts paid and to come on a strip of one step a payout; the principal back at
    maturity; each owner's share; the payouts as events. The payout is the record's own monthly figure, or the principal
    at its rate a year over twelve when it holds none; payouts fall monthly on the opening's day of the month, from a
    month after it to maturity, and are paid once their day is the household's day or before; every total is a count
    times the payout, exact, its paise kept. An admin corrects the principal, the rate and the opening day in place. One
    that was closed before its day has the payouts it made by then, none to come and no principal back at maturity."""
    ccy, head, today, admin = s.ccy, s.head, s.until, s.admin
    early = ended_early(s.holding, s.a.history.get(s.holding.record.record_id, ()))
    principal = money_attr(s.holding, "principal") or s.value
    opened = text_attr(s.holding, "opened") or today
    matures = text_attr(s.holding, "maturity_date") or today
    rate_pct, recorded = number_attr(s.holding, "rate"), money_attr(s.holding, "monthly_payout")
    if rate_pct is None and recorded is None:
        return mis_as_recorded(s, opened)
    a_year = WIDE.divide(WIDE.multiply(principal, rate_pct or ZERO), HUNDRED)
    each = recorded or WIDE.divide(a_year, Decimal(MONTHS_A_YEAR))
    days = payout_days(opened, matures)
    total = len(days)
    paid = sum(1 for d in days if d <= today)
    left = 0 if early else total - paid
    months = months_from(opened, matures)
    term = term_words(months)
    each_text = paise_text(each, ccy)
    on = ordinal(int(opened[8:10]))
    record_id = s.holding.record.record_id
    beside = beside_fig(each, ccy, head, s.h.rates)
    times = WIDE.multiply

    payout = PayoutSection(
        kind="payout",
        title="The payout",
        aside=f"on the {on} of each month",
        stats=(
            Stat(id="payout", label="Paid out", fig=paise_fig(each, ccy), note="a month"),
            mis_rate(s),
        ),
        text=(
            f"{each_text} on the {on} of each month. Its rate is not on record."
            if rate_pct is None
            else f"{rate_pct_text(rate_pct)} a year on {money_words(principal, ccy)} is {paise_text(a_year, ccy)} a "
            f"year, paid monthly: {each_text} on the {on} of each month."
        ),
        foot=(
            f"{format_money(beside.amount, head, whole=True)} a month at today\u2019s rate, {pairs_text(ccy, head, s)}"
            if beside is not None
            else None
        ),
    )

    last = days[paid - 1] if paid else None
    nxt = days[paid] if left else None
    if last is not None:
        last_stat = Stat(
            id="last",
            label="Last payout",
            text=day_label(last, with_year=True),
            note=f"{each_text}, the {ordinal(paid)}",
        )
    else:
        first_note = f"the first on {day_label(days[0], with_year=True)}" if days else "none on record"
        last_stat = Stat(id="last", label="Last payout", text="None yet", note=first_note)
    if nxt is not None:
        next_stat = Stat(
            id="next",
            label="Next payout",
            text=day_label(nxt, with_year=True),
            note=f"{each_text}, the {ordinal(paid + 1)} of {total}",
        )
    else:
        note = f"it was {ended_of(s.holding)} first" if early else f"all {total} paid"
        next_stat = Stat(id="next", label="Next payout", text="None", note=note)
    payouts = PayoutsSection(
        kind="payouts",
        title="Payouts",
        aside=f"{total} in all, one a month for {term}",
        paid=f"{paid} of {total} paid",
        so_far=paise_fig(times(each, Decimal(paid)), ccy, post=" so far"),
        to_come=f"{left} to come",
        ahead=paise_fig(times(each, Decimal(left)), ccy, post=" more"),
        steps=total,
        done=paid,
        years=strip_years(days),
        aria=(
            f"{paid} of {total} monthly payouts paid, from {month_name_year(days[0])}; {left} to come, to "
            f"{month_name_year(days[-1])}"
            if days
            else "No payouts on record"
        ),
        stats=(
            mis_opened(s, opened),
            last_stat,
            next_stat,
        ),
    )

    maturity = MaturitySection(
        kind="maturity",
        title="At maturity",
        aside=time_to(s.today, matures),
        head=(
            f"{money_words(principal, ccy)} {'came' if matures < s.today else 'comes'} back on "
            f"{day_label(matures, with_year=True)}"
        ),
        text=(
            f"with the last of the {total} payouts. Over the {term} the deposit pays "
            f"{paise_text(times(each, Decimal(total)), ccy)} in all: {total} payouts of {each_text}."
        ),
    )

    rows = [
        DatedRow(
            id=d,
            icon="banknote",
            title=f"Payout · {day_label(d, with_year=True)}",
            note="paid out",
            fig=paise_fig(each, ccy, "+"),
        )
        for d in reversed(days[max(0, paid - PAYOUT_ROWS) : paid])
    ]
    if paid > PAYOUT_ROWS:
        rows.append(
            DatedRow(
                id="first",
                icon="calendar-check",
                title=f"First payout · {day_label(days[0], with_year=True)}",
                note=f"{paid} so far, {each_text} each",
                fig=paise_fig(each, ccy, "+"),
            )
        )
    rows.append(
        DatedRow(
            id="opened",
            icon="flag",
            title=f"Opened · {day_label(opened, with_year=True)}",
            note=f"for {term_count(months)}{'' if rate_pct is None else f' at {rate_pct_text(rate_pct)}'}",
            fig=fig(principal, ccy),
        )
    )
    events = EventsSection(
        kind="events",
        title="Events",
        aside=plural(paid + 1, "event"),
        rows=tuple(rows),
        history=payout_history(
            s, days[:paid], each, "" if rate_pct is None else f" at {rate_pct_text(rate_pct)} a year"
        ),
        foot=f"Next payout: {day_label(nxt, with_year=True)}." if nxt is not None else None,
    )

    ended = ended_of(s.holding)
    ends = ended or f"{'matured' if matures < today else 'matures'} {month_name_year(matures)}"
    return Built(
        chips=(
            RecChip(tone="neutral", icon="banknote", text="Monthly income"),
            RecChip(tone="neutral", icon="calendar", text=capital(ends)),
        ),
        value=principal,
        value_note="the principal",
        value_edit=edit_for(
            admin,
            RecordEdit(
                record_id=record_id,
                field="principal",
                kind="amount",
                label="Put in",
                current=held_money(s.holding, "principal"),
                lead=CURRENCY_SYMBOL[ccy],
                currency=ccy,
                note=SAVE_NOTE,
            ),
        ),
        sub=f"Monthly income · {ends}",
        line=(
            f"Put in on {day_label(opened, with_year=True)} for {term}. The principal stays at "
            f"{money_words(principal, ccy)}: the interest is paid out each month, never added to it."
        ),
        sections=(
            payout,
            payouts,
            *(() if early else (maturity,)),
            mis_owners(s, principal, each),
            events,
            files_section("A deposit receipt", s),  # MA-148's Files, on the MIS board's place (MA-450)
        ),
    )


# ---------- a property: its valuations as steps, what it is worth to each owner ----------


class Valued(NamedTuple):
    """The day a property's value is from: the one it was valued on, or, with none on record, the one its figure went on
    record. Either stays as the days pass."""

    day: str
    dated: bool

    def said(self, *, with_year: bool = False) -> str:
        return f"{'valued' if self.dated else 'on record since'} {day_label(self.day, with_year=with_year)}"

    def stat(self, due: str | None, today: str, otherwise: str) -> Stat:
        """The day, with when the next valuation is `due`; with none, what `otherwise` says of a valuation, or that the
        value has no day of its own."""
        note = otherwise if self.dated else NO_DAY
        if due:
            note = f"overdue since {day_label(due)}" if due < today else f"due again {day_label(due)}"
        return Stat(id="valued", label="Last valued" if self.dated else ON_RECORD, text=day_label(self.day), note=note)


def valued_of(s: Sheet) -> Valued:
    events = s.a.history.get(s.holding.record.record_id, ())
    day = text_attr(s.holding, "valued") or iso(figure_day(s.holding, events))
    return Valued(day, is_dated(s.holding, events))


def property_events(s: Sheet, valued: Valued) -> list[DatedRow]:
    """A property's events, newest first, and a flat being built's the same way (MA-445): the open check-in when a
    valuation is due, the valuation, and the purchase only when its price is on record (never a price made up)."""
    ccy, today = s.ccy, s.today
    value = s.value
    events: list[DatedRow] = []
    if text_attr(s.holding, "valuation_due"):
        events.append(
            DatedRow(
                id="checkin",
                icon="bell",
                title=f"Check-in · {day_label(today)}, {CHECK_IN_AT}",
                note=f"Is {money_words(value, ccy)} still about right? Not answered yet",
                text="open",
            )
        )
    events.append(
        DatedRow(
            id="valued",
            icon="house",
            title=f"{'Valuation' if valued.dated else 'Went on record'} · {day_label(valued.day, with_year=True)}",
            note=f"{admin_name(s.a)}, in the chat",
            fig=fig(value, ccy),
        )
    )
    bought_for = money_attr(s.holding, "bought_for")
    if bought_for is not None:
        bought_on = text_attr(s.holding, "bought_on") or today
        owners = s.holding.record.owners
        lead_owner = owners[0].member  # a record has an owner, always (`check_owners`)
        joint = len(owners) > 1
        who_bought = whose_split(s.a, owners).replace("\u2019s", "", 1) if joint else called(s.h, lead_owner, "")
        events.append(
            DatedRow(
                id="bought",
                icon="flag",
                title=f"Bought · {day_label(bought_on, with_year=True)}",
                note=who_bought,
                fig=fig(bought_for, ccy),
            )
        )
    return events


def property_chart(s: Sheet, bought_on: str, bought_for: Decimal, valued: str) -> LineChart:
    """A property's value as recorded: a step at its valuation from what it was bought for, to today."""
    ccy, today, value = s.ccy, s.today, s.value
    steps = [(bought_on, bought_for), (valued, bought_for), (valued, value), (today, value)]
    top = max(v for _, v in steps)
    axis = Axis(
        date.fromisoformat(bought_on),
        s.h.today,
        WIDE.multiply(bought_for, PROPERTY_LOW),
        WIDE.multiply(top, PROPERTY_HIGH),
    )
    start_year = int(bought_on[:4])
    mid = str(js_round(WIDE.divide(Decimal(start_year + s.h.today.year), Decimal(2))))
    step = PROPERTY_STEP_INR if ccy == "INR" else PROPERTY_STEP
    return LineChart(
        kind="line",
        steps=False,
        value=points(axis, steps),
        ys=y_ticks(axis, [v for v in grid(axis, step) if v > bought_for], ccy),
        xs=x_ticks(
            axis,
            [
                (bought_on, f"{day_parts(bought_on).month} {start_year}"),
                (f"{mid}-01-01", mid),
                (today, month_year(today)),
            ],
        ),
        dots=(
            dot(axis, bought_on, bought_for, fig(bought_for, ccy), "Bought "),
            dot(axis, today, value, fig(value, ccy)),
        ),
        legend=(LegendItem(key="line", text="Value as recorded, a step at each valuation"),),
        aria=f"The value from {day_label(bought_on, with_year=True)}, a step at each valuation",
    )


def bought_stats(s: Sheet, bought_for: Decimal) -> list[Stat]:
    """What a property was bought for, and its gain on paper against that price: only for a price on record."""
    ccy, today, admin, value = s.ccy, s.today, s.admin, s.value
    bought_on = text_attr(s.holding, "bought_on") or today
    return [
        Stat(
            id="bought",
            label="Bought",
            fig=fig(bought_for, ccy),
            note=day_label(bought_on, with_year=True),
            edit=edit_for(
                admin,
                RecordEdit(
                    record_id=s.holding.record.record_id,
                    field="bought",
                    kind="amount",
                    label="Bought for",
                    current=decimal_text(bought_for),
                    lead=CURRENCY_SYMBOL[ccy],
                    currency=ccy,
                    note=SAVE_NOTE,
                ),
            ),
        ),
        gain_stat(WIDE.subtract(value, bought_for), bought_for, ccy, "the price", " on paper"),
    ]


def property_sections(s: Sheet) -> Built:
    """A property: its value as recorded, a step at each valuation from what it was bought for; the gain on paper, the
    loan on it and the equity, when the two are in one currency (MA-493); each owner's equal share; when it is next
    valued.

    MA-445: the chart needs two dated points on different days, the purchase (its day, with its price on record) and the
    valuation (its day on record, not the day its figure went on record, MA-493); with fewer it is the one value on
    record. With no price on record there is no Bought and no Gain on paper: a price is never made up from the
    value."""
    ccy, today, admin = s.ccy, s.today, s.admin
    bought_day = text_attr(s.holding, "bought_on")
    bought_for = money_attr(s.holding, "bought_for")
    valued = valued_of(s)
    value = s.value
    loan = loan_on(s)
    owed, owed_ccy = (ZERO, ccy) if loan is None else (amount_of(loan), loan.record.ccy)
    due = text_attr(s.holding, "valuation_due")
    owners = s.holding.record.owners
    stats = bought_stats(s, bought_for) if bought_for is not None else []
    stats.append(
        Stat(
            id="mortgage",
            label="Loan on it" if ccy == "INR" else "Mortgage on it",
            fig=fig(owed, owed_ccy),
            note=(
                f"{lender_of(name_of(loan))}, "
                f"{'joint' if len(loan.record.owners) > 1 else whose_split(s.a, loan.record.owners)}"
                if loan is not None
                else "none on record"
            ),
        )
    )
    if owed_ccy == ccy:  # as the picture has it, a loan in another currency is set against nothing
        left = fig(WIDE.subtract(value, owed), ccy)
        stats.append(Stat(id="equity", label="Equity", fig=left, note="value less the mortgage"))
    noun = equal_share(owners)
    if noun is not None:
        stats.append(each_share(s, noun))
    stats.append(valued.stat(due, today, "the one valuation on record"))

    events = property_events(s, valued)
    chips = [RecChip(tone="neutral", icon="lock", text="Locked")]
    if due and ended_of(s.holding) is None:  # one sold or closed is valued no more
        chips.append(
            RecChip(tone="pause", icon="clock", text=f"Valuation overdue since {short_day(due)}")
            if due < today
            else RecChip(tone="pause", icon="clock", text=f"Valuation due {day_label(due)}")
        )
    dated = {d for d in (bought_day if bought_for is not None else None, valued.day if valued.dated else None) if d}
    shown: SheetSection = (
        ChartSection(kind="chart", chart=property_chart(s, bought_day, bought_for, valued.day))
        if bought_for is not None and bought_day and len(dated) >= TWO_VALUATIONS
        else single()
    )
    return Built(
        chips=tuple(chips),
        value_note=valued.said(),
        sub=capital(valued.said()),
        sections=(
            shown,
            StatsSection(kind="stats", title="The property", aside=aside(admin), cols=3, stats=tuple(stats)),
            EventsSection(kind="events", title="Events", aside=plural(len(events), "event"), rows=tuple(events)),
        ),
    )


# ---------- a flat being built: its valuation, and its handover (MA-444, option A) ----------


def handover_note(holding: Holding, today: str) -> str:
    """How far off the handover is (MA-444): "expected, in about 2½ years" when `expected_possession` is a month
    ("2029-06"), counted in whole months from today's month, in months under a year and to the nearest half year (a
    half rounded up) past it; plain "expected" for any other text, or a month already here or gone."""
    month = possession_month(holding)
    if month is None:
        return "expected"
    months = (month[0] - int(today[:4])) * MONTHS_A_YEAR + month[1] - int(today[5:7])
    if months <= 0:
        return "expected"
    if months < MONTHS_A_YEAR:
        return f"expected, in about {plural(months, 'month')}"
    halves = (months + HALF_YEAR // 2) // HALF_YEAR
    years = f"{halves // 2}{HALF if halves % 2 else ''}"
    return f"expected, in about {years} {'year' if halves == TWO_HALVES else 'years'}"


def building_sections(s: Sheet) -> Built:
    """A property under construction (MA-444, option A): its figure is its valuation, dated, with the record's own
    note as its line, never what is paid so far (the payments are followed on the loan). Chips: Being built, its
    handover, an estimate; Locked leaves the chips (the list and the totals still count it locked). One block, The
    flat: the loan drawn against it and the equity, each owner's equal share of the valuation, when it was valued, the
    handover and the price at completion; then its Events, built as a property's are (MA-445). The payment stages are
    left out until a story seeds the schedule (Q1 c). Nothing on it is corrected in place."""
    ccy, today = s.ccy, s.today
    valued = valued_of(s)
    price = money_attr(s.holding, "at_completion")
    handover = handover_of(s.holding)
    estimate = s.holding.state.attrs.get("estimate") is True
    due = text_attr(s.holding, "valuation_due")
    stats: list[Stat] = []
    loan = next(
        (d for d in s.h.holdings if d.spec.side is Side.DEBT and s.holding.record.record_id in linked_ids(d)), None
    )
    if loan is not None:
        sanctioned = money_attr(loan, "sanctioned")
        whose = "joint" if len(loan.record.owners) > 1 else whose_split(s.a, loan.record.owners)
        drawn = f" · drawn of {money_words(sanctioned, loan.record.ccy)} sanctioned" if sanctioned is not None else ""
        stats.append(
            Stat(
                id="loan",
                label="Loan on it",
                fig=fig(amount_of(loan), loan.record.ccy),
                note=f"{lender_of(name_of(loan))}, {whose}{drawn}",
            )
        )
        if loan.record.ccy == ccy:  # as a property's
            left = fig(WIDE.subtract(s.value, amount_of(loan)), ccy)
            stats.append(Stat(id="equity", label="Equity", fig=left, note="the valuation less the loan"))
    noun = equal_share(s.holding.record.owners)
    if noun is not None:
        share = each_share(s, noun)
        stats.append(share.model_copy(update={"note": f"of the valuation: {share.note}"}))
    whose_word = f"{admin_name(s.a)}\u2019s estimate" if estimate else "the one valuation on record"
    stats.append(valued.stat(due, today, whose_word))
    if handover:
        stats.append(Stat(id="handover", label="Handover", text=handover, note=handover_note(s.holding, today)))
    if price is not None:
        stats.append(
            Stat(
                id="price", label="At completion", fig=fig(price, ccy), note="the price with its charges; not its value"
            )
        )
    chips = [RecChip(tone="neutral", icon="construction", text="Being built")]
    if handover:
        chips.append(RecChip(tone="neutral", icon="key-round", text=f"Handover {handover}"))
    if estimate:
        chips.append(RecChip(tone="pause", icon="circle-question-mark", text="An estimate"))
    note = text_attr(s.holding, "value_note") or text_attr(s.holding, "estimate_basis")
    events = property_events(s, valued)  # MA-445: the property's Events, built the same way
    return Built(
        chips=tuple(chips),
        value_note=valued.said(with_year=True),
        sub=being_built_line(s.holding),
        line=(note if note.endswith(".") else f"{note}.") if note else None,
        sections=(
            single(),
            StatsSection(kind="stats", title="The flat", aside="as recorded", cols=3, stats=tuple(stats)),
            EventsSection(kind="events", title="Events", aside=plural(len(events), "event"), rows=tuple(events)),
            files_section("A demand letter", s),
        ),
    )


# ---------- the rest: a pension, a holding, a cash account, a policy ----------


def holding_sections(s: Sheet) -> Built:
    """A priced holding: its units and the price at the close, the value units times price, neither edited but the
    units."""
    ccy, admin = s.ccy, s.admin
    units = number_attr(s.holding, "units_held") or ZERO
    price = number_attr(s.holding, "price") or number_attr(s.holding, "nav") or ZERO
    word = "units" if s.holding.record.kind in UNIT_KINDS else "shares"
    account = text_attr(s.holding, "account")
    if account is not None and "GIA" in account:
        where = "in the general investment account"
    elif account is not None and "ISA" in account:
        where = "in the ISA"
    else:
        where = f"in the {account or 'account'}"
    close = s.h.rates.prices_close or s.h.rates.day
    units_text = decimal_text(units)
    price_text = format_money(price.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE), ccy)
    label = "Units" if word == "units" else "Shares"
    stats = (
        Stat(
            id="units",
            label=label,
            text=units_text,
            note=where,
            edit=edit_for(
                admin,
                RecordEdit(
                    record_id=s.holding.record.record_id,
                    field="units",
                    kind="shares",
                    label=label,
                    current=units_text,
                    note="Save writes a correction with its audit row. The value follows at the same price.",
                ),
            ),
        ),
        Stat(
            id="price",
            label="NAV" if word == "units" else "Price",
            fig=exact(price, ccy),
            note=f"the {day_label(iso(close))} close",
        ),
        whose_of(s),
    )
    return Built(
        chips=(liquid_chip(s.holding, s.today),),
        line=f"{units_text} {word} \u00d7 {price_text}, the {'NAV' if word == 'units' else 'price'} at the "
        f"{day_label(iso(close))} close.",
        secret=units_text,
        sections=(
            single(),
            StatsSection(
                kind="stats",
                title="The holding",
                aside=aside(admin, f"the {word}").replace("correct it", "correct them"),
                cols=3,
                stats=stats,
                note=(
                    f"The price comes from the market each day and the value is {word} \u00d7 price, so neither is "
                    f"edited: correct the {word} and the value follows."
                ),
                note_icon="square-function",
            ),
            EventsSection(
                kind="events",
                title="Events",
                aside="1 event",
                rows=(
                    DatedRow(
                        id="price",
                        icon="chart-line",
                        title=f"Priced · {day_label(iso(close), with_year=True)} close",
                        note=f"{units_text} {word} \u00d7 {price_text}",
                        fig=fig(s.value, ccy),
                    ),
                ),
            ),
            files_section("A statement", s),
        ),
    )


def pension_sections(s: Sheet) -> Built:
    """A pension (MA-471, `wealth/pension_sheet.py`): how it grew, or its one value, or the income it will pay; then
    its own details and the files its figures came from."""
    history = s.a.history.get(s.holding.record.record_id, ())
    p, sources, admin = read_pension(s.holding, history), s.sources, s.admin
    country = COUNTRY_SHORT.get(s.holding.record.country, s.holding.record.country)
    over = f"{owner_names(s.h, s.holding.record.owners)}\u2019s pension \u00b7 {country}"
    files = files_section("A pension statement", s)
    files = files.model_copy(
        update={
            "title": FILES_TITLE,
            "rows": tuple(
                row.model_copy(update={"gave": pension_gave(sources, row.id), "marks": pension_marks(sources, row.id)})
                for row in files.rows
                if row.id is not None
            ),
        }
    )
    details, age = details_section(s.h, s.holding, admin=admin), age_of(s.holding)
    ended = capital(ended_of(s.holding) or "")
    if pays_income(s.holding):
        return Built(
            chips=(RecChip(tone="neutral", text="Pays an income, not a pot"),),
            sections=(income_section(s.holding), details, files),
            alone=yearly_income(s.holding),
            value_source=sources.of_field("income_year"),
            value_note=f"from {age}, for life",
            sub=ended or f"Pays an income from {age}",
            over=over,
        )
    newest = p.values[-1].day if p.values else s.holding.state.as_of
    grew = len(p.values) >= TWO_VALUES
    return Built(
        chips=(RecChip(tone="neutral", icon="lock", text=ended or f"Opens at {age}"),),
        sections=(
            grew_section(p, s.ccy, s.h.today, s.growth.undated, own_scale=s.own_scale)
            if grew
            else one_value_section(s.holding, admin=admin),
            details,
            files,
        ),
        value_source=value_source(sources),
        value_note=f"on {day_text(newest)}",
        sub=f"{ended or f'Opens at {age}'} \u00b7 on {day_text(newest)}",
        over=over,
    )


def cash_sections(s: Sheet) -> Built:
    """A cash pot or an account: liquid now, its balance as the records hold it."""
    kind = s.holding.record.kind
    return Built(
        chips=(liquid_chip(s.holding, s.today),),
        value_note="as recorded",
        sections=(
            single(),
            StatsSection(
                kind="stats",
                title="The account",
                aside=aside(s.admin, "the balance"),
                cols=3,
                stats=(
                    Stat(id="access", label="Access", text="A pot" if kind == "cash" else "Instant", note="liquid now"),
                    whose_of(s),
                ),
            ),
            EventsSection(
                kind="events",
                title="Events",
                aside="1 event",
                rows=(
                    DatedRow(
                        id="balance",
                        icon="wallet",
                        title="Balance on record",
                        note="the figure the records hold",
                        fig=fig(s.value, s.ccy),
                    ),
                ),
            ),
            files_section("A statement", s),
        ),
    )


def _matures_note(s: Sheet, matures: str) -> str:
    ended = ended_of(s.holding)
    if ended is not None:
        return ended
    if matures < s.today:
        return "matured"
    return "within the year" if matures_of(s.holding, s.today) == "year" else "MyPaisa asks on the day"


def other_sections(s: Sheet) -> Built:
    """Any other record: the figures it holds (what it pays at maturity, the sum assured, the premium, the rate, when it
    matures, its value's note) and whose it is; the question asked on the day, where its maturity is to be asked."""
    ccy = s.ccy
    stats: list[Stat] = []
    at_maturity = money_attr(s.holding, "at_maturity")
    if at_maturity is not None:
        beside = beside_fig(at_maturity, ccy, s.head, s.h.rates)
        stats.append(
            Stat(
                id="at",
                label="At maturity",
                fig=fig(at_maturity, ccy),
                note=(
                    f"{format_money(beside.amount, s.head, whole=True)} at today\u2019s rate"
                    if beside is not None
                    else "the engine\u2019s"
                ),
                source=s.sources.of_field("at_maturity"),
            )
        )
    assured = money_attr(s.holding, "sum_assured")
    if assured is not None:
        stats.append(Stat(id="assured", label="Sum assured", fig=fig(assured, ccy), note="paid at maturity"))
    premium = money_attr(s.holding, "premium_year")
    if premium is not None:
        premium_due = text_attr(s.holding, "premium_due")
        stats.append(
            Stat(
                id="premium",
                label="Premium",
                fig=fig(premium, ccy, None, " a year"),
                note=f"next {day_label(premium_due, with_year=True)}" if premium_due else "each year",
            )
        )
    rate = number_attr(s.holding, "rate")
    if rate is not None:
        credited = text_attr(s.holding, "credited")
        stats.append(
            Stat(
                id="rate",
                label="Rate",
                text=rate_pct_text(rate),
                note=f"a year, credited each {short_day(credited)}" if credited else "a year",
            )
        )
    matures = text_attr(s.holding, "maturity_date")
    if matures:
        when = day_label(matures, with_year=True)
        stats.append(Stat(id="matures", label="Matures", text=when, note=_matures_note(s, matures)))
    value_note = text_attr(s.holding, "value_note")
    if value_note:
        stats.append(Stat(id="value", label="Value", fig=fig(s.value, ccy), note=value_note))
    stats.append(whose_of(s))
    sections: list[SheetSection] = [
        single(),
        StatsSection(kind="stats", title="The record", aside="as recorded", cols=3, stats=tuple(stats)),
    ]
    if matures and asks_on(s, matures) and text_attr(s.holding, "on_maturity") == "ask":
        owners = s.holding.record.owners
        asks = called(s.h, owners[0].member, "an admin")
        sections.append(
            CalloutSection(
                kind="callout",
                tone="ask",
                title="Still to be asked",
                text=(
                    f"Renew it, or pay it out: nothing is decided yet. MyPaisa asks {asks} on the day, "
                    f"{day_label(matures, with_year=True)}."
                ),
            )
        )
    sections.append(files_section("A statement", s))
    return Built(chips=(liquid_chip(s.holding, s.today),), sections=tuple(sections))


# ---------- the sheet ----------


def account_sheet(s: Sheet) -> Built:
    """An investment account (MA-459): no chips, its XIRR in its returns, and its balance's day at the head."""
    record_id = s.holding.record.record_id
    account = read_account(s.holding, s.a.history.get(record_id, ()), s.growth)
    v = View(s.a, s.reader, account, s.head, s.sources)
    other = alt_of(s.head) if s.ccy == s.head else s.head  # the board always sets a second currency beside the balance
    return Built(
        chips=(),
        alt=beside_fig(account.value, s.ccy, other, s.h.rates),
        value_note=f"on {day_text(account.as_of)}",
        value_edit=balance_edit(v),
        over=over_line(owner_names(s.h, s.holding.record.owners), s.holding),
        sections=(*account_sections(v), files_section("A statement", s)),
    )


def builder_of(holding: Holding) -> str:  # noqa: PLR0911 - one return per sheet, in the stub's order
    """Which sheet the record is drawn as: an investment account's (MA-459), then in the stub's order."""
    kind = holding.record.kind
    if kind in ACCOUNT_KINDS:
        return "account"
    if money_attr(holding, "sip_amount") is not None:
        return "fund"
    if kind == "fixed_deposit" and text_attr(holding, "compounding") is not None:
        return "deposit"
    if kind == "mis":
        return "mis"
    if kind == "property":
        return "property"
    if kind in BEING_BUILT:
        return "building"
    if number_attr(holding, "unlocks_at") is not None:
        return "pension"
    if kind in CASH_KINDS:
        return "cash"
    if number_attr(holding, "units_held") is not None:
        return "holding"
    return "other"


BUILDERS = {
    "account": account_sheet,
    "fund": fund_sections,
    "deposit": deposit_sections,
    "mis": mis_sections,
    "property": property_sections,
    "building": building_sections,
    "pension": pension_sections,
    "cash": cash_sections,
    "holding": holding_sections,
    "other": other_sections,
}


def missing_sheet(record_id: str, currency: Currency, admin: bool) -> AssetSheet:  # noqa: FBT001 - a sheet's own flag
    """The sheet of an id with no record: Not found, with nothing on it (Q3: no "Illustrative figures")."""
    return AssetSheet(
        id=record_id,
        missing=True,
        over="",
        title=NOT_FOUND,
        sub="",
        value=Fig(amount=ZERO, currency=currency),
        chips=(),
        sections=(),
        admin=admin,
        ask="",
        update="",
    )


def asset_of(a: AssetFigures, record_id: str) -> Holding | None:
    """The asset `record_id`: an open one, else a matured, closed or sold one; never a debt or a deleted record."""
    for holding in (*a.figures.holdings, *a.others):
        if holding.record.record_id == record_id and holding.spec.side is Side.ASSET:
            return holding
    return None


# The figures and details whose id on a sheet is not the name of the field they are read from.
FIELD_OF = {
    "matures": "maturity_date",
    "payout": "monthly_payout",
    "bought": "bought_for",
    "units": "units_held",
    "assured": "sum_assured",
    "premium": "premium_year",
}


def with_sources(sections: Sequence[SheetSection], sources: Sources) -> tuple[SheetSection, ...]:
    """The sections with the kept file each detail was read from beside it (MA-466): every figure and key detail whose
    field a file is said to have given. A figure worked out from others is named for none, so it has no mark."""

    def marked[T: (Stat, KeyDetail)](x: T) -> T:
        field = FIELD_OF.get(x.id, x.id)
        if field == "opened" and field not in sources.holding.state.attrs:
            field = "bought_on"  # a property opens the day it was bought (`wealth/key_details.py`)
        source = sources.of_field(field)
        return x if source is None else x.model_copy(update={"source": source})

    out: list[SheetSection] = []
    for x in sections:
        match x:
            case StatsSection() | PayoutSection() | PayoutsSection():
                out.append(x.model_copy(update={"stats": tuple(marked(stat) for stat in x.stats)}))
            case KeyDetailsSection():
                out.append(x.model_copy(update={"rows": tuple(marked(row) for row in x.rows)}))
            case _:
                out.append(x)
    return tuple(out)


def read_sheet(  # noqa: PLR0913, PLR0917 - as compose_asset's
    a: AssetFigures,
    reader: Reader,
    record_id: str,
    currency: Currency,
    files: Sequence[DocumentLink] = (),
    links: Sequence[SourceLink] = (),
) -> Sheet | None:
    """The reading of the asset `record_id`, its growth solved; None when no asset has that id. What is drawn from it,
    the sheet and the picture, shares it, so the growth is solved once. A file or a link of another record is a
    fault."""
    if any(f.record_id != record_id for f in (*files, *links)):
        msg = "a sheet lists only its own record's files"
        raise ValueError(msg)
    holding = asset_of(a, record_id)
    if holding is None:
        return None
    growth = growth_of(holding, a.history.get(record_id, ()), a.settings)
    return Sheet(a, reader, holding, currency, growth, tuple(files), tuple(links))


def compose_asset(  # noqa: PLR0913, PLR0917 - the sheet, who reads it, its files and what they gave
    a: AssetFigures,
    reader: Reader,
    record_id: str,
    currency: Currency,
    files: Sequence[DocumentLink] = (),
    links: Sequence[SourceLink] = (),
) -> AssetSheet:
    """The sheet of the asset `record_id`, in its own currency with `currency` beside it; the `missing` sheet when no
    open, matured, closed or sold asset has that id. `files` are the record's kept files the reader may open (MA-148):
    the service chooses them; `links` say which figures each
    of its files gave (MA-463); a file or a link of another record is a fault."""
    s = read_sheet(a, reader, record_id, currency, files, links)
    return missing_sheet(record_id, currency, reader.member.writes) if s is None else sheet_of(s)


def sheet_of(s: Sheet) -> AssetSheet:
    """The sheet as `compose_asset` sends it, of a record already read."""
    a, reader, holding, currency, growth = s.a, s.reader, s.holding, s.head, s.growth
    admin, h, record, record_id = s.admin, s.h, holding.record, holding.record.record_id
    built = BUILDERS[builder_of(holding)](s)
    name = shown_name(record_id, name_of(holding))
    value = built.value if built.value is not None else amount_of(holding)
    long_sub = LONG_SUB.get(record_id)
    country = COUNTRY_SHORT.get(record.country, record.country)
    sub = (
        built.sub
        or long_sub
        or " · ".join(part for part in (under_title(built.chips), text_attr(holding, "account") or country) if part)
    )
    line, secret = built.line, built.secret
    sources, sections = s.sources, built.sections
    if not any(isinstance(x, KeyDetailsSection) for x in sections):  # a pension lists its own
        sections = before_files(sections, key_details(holding, admin, s.files))
    is_principal = money_attr(holding, "principal") == value  # a deposit's head is what was put in, until it grows
    units = number_attr(holding, "units_held")
    nav = number_attr(holding, "nav")
    if builder_of(holding) == "fund" and units is not None:
        secret = grouped_units(units)
        if nav is not None:
            close = day_label(iso(holding.state.as_of))
            nav_text = format_money(nav.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE), record.ccy)
            line = f"{grouped_units(units)} units \u00d7 {nav_text}, the NAV at the {close} close."
    return AssetSheet(
        id=record_id,
        over=built.over or f"{kind_word(record.kind)} · {country} · {whose_split(a, record.owners)}",
        title=name,
        sub=sub,
        value=built.alone or fig(value, record.ccy),
        alt=None if built.alone else built.alt or beside_fig(value, record.ccy, currency, h.rates),
        value_note=built.value_note,
        value_edit=None if built.alone else built.value_edit or value_edit(reader, holding, SAVE_NOTE),
        value_source=built.value_source or (sources.of_field("principal") if is_principal else None),
        line=line,
        secret=secret,
        chips=built.chips,
        xirr=None if record.kind in ACCOUNT_KINDS else xirr_chip(a, reader, holding, growth, sources),
        sections=with_sources(sections, sources),
        trail=sheet_trail(Read(h, holding, a.history.get(record_id, ()), growth, sources, admin))
        if any(x.record.record_id == record_id for x in h.holdings)
        else None,
        admin=admin,
        lock=None if admin else lock_line(h),
        ask=f"Ask about {name}",
        update=f"Update {name}",
    )

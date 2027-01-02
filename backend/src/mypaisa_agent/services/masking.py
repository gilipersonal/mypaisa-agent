"""A viewer's documents, masked by the api as privacy mode masks them on the screens (ARCHITECTURE §11, MA-388 AC4).

The services mask from the role the household's members give the reader, never from anything the caller sends. A
masked document says so (`masked`), every amount in it is 0 whatever its currency, and no figure in it can be corrected
(every pencil is gone). Home's words stay as composed (they hold no household amount, and a test proves it), and so do
the shares that divide one hidden amount by another, which privacy mode keeps too.

A share can give a hidden amount away in two ways, and a viewer is sent neither (MA-479). A viewer reads what is owed on
Debts (the owner, 20 Dec 2026), so a share that sets what is owned against what is owed goes: what is owed of what is
owned, a loan's arc on the ring what is owned is drawn on (`apart`), a share of net worth, which is one less the other
(`Meter`), a list that ranks assets and loans together (`TextPart.to_viewer`), and a loan's part of the home it is on
(`RowPic`, MA-396). And a share sent whole is one figure over another, whose simplest fraction is those two figures, so
every number that stays is sent to four places, as Home's page sends its own: finer than a bar or a ring can show.

The walk is generic: every `Fig` at any depth is zeroed and every pencil dropped (`edit`, a sheet's `value_edit`, a
payment's `edits`), so a part added to a document later is masked without a change here. What gives an amount away and
is no `Fig` is blanked to the system's dots (MA-459): a `Secret` (how many units), a figure's own units, and a label on
a chart's amount scale (`ChartTick.amount`). A private key detail (MA-452: the account number) has its value blanked to
the system's dots, so a masked document never carries an account number. No kept file is named: a viewer opens none.

**Assets' words carry amounts** (MA-396): "£1,178,527, by kind.", a number of shares and their price, "drawn of
₹71,40,000 sanctioned". So the Assets page and an asset's sheet have every string masked too (`_worded`), whatever field
it is in: a field added later is masked with no change here, and only what names or links a thing is left as it is
(`AS_SENT`). The rules are the web's own (`web/src/lib/privacy/mask.ts`, `maskSaid` and `hideSaid`): an amount with its
sign is "£\u2022\u2022\u2022\u2022", one with none "\u2022\u2022\u2022\u2022", and in what only a screen reader
hears, "hidden". They are stricter in two ways, since the amount never reaches a viewer's door to be hidden there: a
price goes with the units it multiplies, and so does any other figure of a thousand or more that is no year, percentage
or count, or one written the way a rupee amount often is ("500/-", "4.5L"). A day's rate stays ("£1 = ₹110.18"): it is
public, and `GET /v1/rates` tells it to everyone.

**A record's chart has many shares of one amount**, and an account may hold little: at four places, sixty heights of a
balance under about £9,000 leave a short list of what it can be. So Assets' numbers go to three (`DRAWN_TO`, MA-396), as
fine as the percentage written beside them ("12.4%") and still finer than a screen draws, and only one under about a
thousand is ever narrowed.

**What only the size of an amount decides** is not sent either, though no figure is in it (MA-396): the lines of a
chart's amount scale, which stand at round amounts, so two of them give the scale back; the worked example, written to
as many digits as its payment needs; and a what-if, which has nothing to try once its figures are hidden.

**An asset's page is a picture** (MA-489, `domain/pictures.py`), sent with nothing that is drawn to an amount
(`UNDRAWN`): not a home's split, a value's height, a deposit's stairs, a policy's columns, a holding's two sides, a
plan's line, a graph's columns, nor a record's part of its kind. Any two of those give a third back, and a rate on
record then gives the principal. The drawing's days stay, and how many there are of them, so it is still drawn: a height
its shape cannot leave out is 0. A sentence or a figure that sets what is owned against what is owed, or a record
against a whole, goes (`apart`), and `quiet`, where there is one, is read in place of a sentence that does. How many
shares or units are held goes with the amounts, as on every page: a price is public.

**A record through its days** (MA-501, `Timeline`) is a second set of lengths of the same amounts, so its sizes and
lines go as the drawing's do, and a try's. Where a stop stands and how much of a term is gone are time, which the
drawing's own days say too. What a home leaves over its loan goes (`TimePair.apart`), and its stop is read in its
`quiet` words.

**An island's size is an amount** (MA-497, `domain/isles.py`): over the largest of them, or beside a debt the viewer
reads, it gives the amount away. So every island, thing and stone is sent the same size and says so (`even`), with no
part of it risen, fallen, drawn or repaid. What a member or a country has of an island is all of it or none. What its
things are (MA-502, `types`) comes largest first to a member and in the words' own order to a viewer, as the debts' does
with the amounts hidden. Who each is with stays too, as its key detail has it: a name, and no amount somebody typed in
one.

**A debt's account number** (MA-499) goes to a viewer nowhere, though Debts are shown to them in figures: its key detail
has the system's dots, as an asset's has, and so has the number wherever else a word holds it (`mask_debt`).

**Net worth rises by exactly what the debts fall by** (MA-492), and a viewer reads the debts. So Home's own mask
(`services/home_page.py`) leaves that change no per cent and no size. A gain's per cent stays, as MA-396 has it: it sets
one hidden amount against another."""

import re
from collections.abc import Callable, Collection, Iterator, Mapping
from decimal import Decimal
from typing import Final, NamedTuple, cast, get_args

from mypaisa_agent.domain.asset_sheet import (
    AssetSheet,
    ChartTick,
    CurveRange,
    GaveMark,
    GrewRange,
    KeyDetail,
    LineChart,
    Secret,
)
from mypaisa_agent.domain.assets import (
    AssetsPage,
    GroupRest,
    ListRow,
    PartsChart,
    RowPic,
    RowSource,
    SheetTrail,
    Stat,
    TagPart,
    TriedTime,
    XirrWorking,
)
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.bits import What
from mypaisa_agent.domain.debt_drawn import (
    CardStatement,
    DebtOnPage,
    DebtsDrawn,
    DebtShare,
    DebtType,
    LoanDraw,
    LoanMonth,
    LoanPay,
    LoanRead,
    LoanYear,
)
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
from mypaisa_agent.domain.overview import Fig, Meter, Overview, OwnOwe, TextPart
from mypaisa_agent.domain.pictures import (
    FlatDraw,
    GraphDraw,
    HoldingDraw,
    HomeDraw,
    PicFact,
    PicMonth,
    PicSay,
    PicStep,
    Picture,
    PicValue,
    SliceDraw,
    StepsDraw,
    TermDraw,
    Timeline,
    TimeStop,
)
from mypaisa_agent.wealth.key_details import NUMBER, not_shown, shown_in_full
from mypaisa_agent.wealth.own_owe import apart
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO
from mypaisa_agent.wealth.xirr_steps import FOOT

SENT_TO = Decimal("0.0001")
DRAWN_TO = Decimal("0.001")
EDITS = frozenset({"edit", "edits", "value_edit"})  # every field that holds a pencil, whose `current` is the figure
HIDDEN = "\u2022\u2022\u2022\u2022"  # the system's dots, as privacy mode draws every hidden figure
HEARD: Final = "hidden"  # what a screen reader hears in their place
UNITS: Final = "units"  # a figure that is a number of units, not an amount


# ---------- an amount in words (MA-396) ----------

# The web's own rules (`web/src/lib/privacy/mask.ts`), one for one; `tests/unit/test_masking_words.py` runs its cases.
_FIG: Final = r"\d+(?:,\d+)*(?:\.\d+)?"
_SIGNED: Final = re.compile(rf"[\u2212+-]?([£₹$€])\s?{_FIG}(?:\s?(?:k|m|bn|million|billion|L|Cr|lakh|crore)\b)?")
_LEAD: Final = r"(^|[^\dA-Za-z_.,:/£₹$€-])"
_END: Final = r"(?![\d:/A-Za-z]|[.,]\d)"
_MOVES: Final = (
    r"put\s+in|put|puts|paid\s+in|pay\s+in|pays\s+in|paying\s+in|paid|pay|pays|paying|spent|spend|spends|spending|"
    r"saved|save|saves|saving|invested|invest|invests|investing|deposited|depositing|withdrew|withdraw|withdraws|"
    r"withdrawn|withdrawing|transferred|transfer|transfers|transferring|sent|send|sends|sending|added|add|adds|adding|"
    r"bought|buy|buys|buying|sold|sell|sells|selling|owe|owes|owed|owing|earned|earn|earns|earning|received|receive|"
    r"receives|got|cost|costs|costing|worth|balance(?:\s+(?:of|is|was))?|salary(?:\s+(?:of|is|was))?"
)
_MONTHS: Final = (
    r"jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|"
    r"nov(?:ember)?|dec(?:ember)?"
)
_COUNTS: Final = (
    r"years?|yrs?|months?|weeks?|days?|hours?|minutes?|times?|holdings?|records?|accounts?|members?|people|more|"
    r"reminders?|alerts?|pings?|notifications?|messages?|files?|items?|questions?|cards?|plans?|goals?|loans?|kids?|"
    r"children"
)
_NOT_MONEY: Final = rf"(?!\s?%)(?!\s?(?:{_COUNTS}|{_MONTHS})\b)"
_YEAR: Final = rf"(?:19|20|21)\d\d{_END}"
# In each, group 1 is what stands before the figure and group 2 the words hidden.
_BARE: Final = (
    re.compile(rf"{_LEAD}({_FIG}\s?(?:k|lakhs?|lacs?|crores?|cr|million|billion|bn))\b", re.IGNORECASE),
    re.compile(rf"{_LEAD}({_FIG})(?=\s?(?:GBP|INR|USD|EUR|pounds?|quid|rupees?|rs|dollars?|euros?)\b)", re.IGNORECASE),
    re.compile(rf"(\b(?:GBP|INR|USD|EUR|Rs\.?)\s?)({_FIG}){_END}", re.IGNORECASE),
    re.compile(rf"{_LEAD}({_FIG}){_END}(?=\s+(?:[A-Z][\w&.'\u2019-]*\s+){{0,2}}(?:[Uu]nits?|[Ss]hares?)\b)"),
    re.compile(rf"(\b(?:{_MOVES})\s+)({_FIG}){_END}{_NOT_MONEY}", re.IGNORECASE),
    re.compile(rf"{_LEAD}({_FIG}){_END}(?=\s+(?:into|onto)\b)", re.IGNORECASE),
    # "5000 in Monzo", but never a count of records by country, which the kinds' lines say: "29 in India".
    re.compile(rf"{_LEAD}({_FIG}){_END}(?=\s+in\s+[A-Z])(?!\s+in\s+(?:India|UK)\b)"),
    # Stricter than the web's: "sold for 415000", "415,000 or so"; then "500/-", "4.5L", "40 thousand".
    re.compile(
        rf"{_LEAD}((?!{_YEAR})(?:\d{{1,3}}(?:,\d{{2,3}})+|\d{{4,}})(?:\.\d+)?){_END}{_NOT_MONEY}",
        re.IGNORECASE,
    ),
    re.compile(rf"{_LEAD}({_FIG}(?=\s?/-)|{_FIG}\s?(?:L|mn|thousand)\b)"),
)
# No amount, however large: a day's rate, "£1 = ₹110.18", which the web keeps readable too, and a count of days, "267 of
# its 1,826 days are gone. 1,559 to go." What is to go with no days before it may be money.
_STAYS: Final = re.compile(rf"[£₹$€]1 = [£₹$€]{_FIG}|{_FIG} of its {_FIG} days\b(?: are gone\. {_FIG} to go\b)?")


class _Cut(NamedTuple):
    start: int
    end: int
    put: str


def _found(text: str) -> Iterator[_Cut]:
    for m in _SIGNED.finditer(text):
        yield _Cut(m.start(), m.end(), f"{m[1]}{HIDDEN}")
    for pattern in _BARE:
        for m in pattern.finditer(text):
            yield _Cut(m.start(2), m.end(2), HIDDEN)


def _cuts(text: str) -> list[_Cut]:
    """The stretches to hide, each with its mask, in order; overlaps are joined and the earlier one's mask kept."""
    stays = [m.span() for m in _STAYS.finditer(text)]
    out: list[_Cut] = []
    for cut in sorted(_found(text), key=lambda c: (c.start, -c.end)):
        if any(start <= cut.start and cut.end <= end for start, end in stays):
            continue
        if out and cut.start < out[-1].end:
            out[-1] = out[-1]._replace(end=max(out[-1].end, cut.end))
        else:
            out.append(cut)
    return out


def _without(text: str, said: Callable[[_Cut], str]) -> str:
    parts, at = list[str](), 0
    for cut in _cuts(text):
        parts += [text[at : cut.start], said(cut)]
        at = cut.end
    return "".join([*parts, text[at:]])


def mask_words(text: str) -> str:
    """Words with every amount and every number of units in them behind the mask: "£•••• in 7 funds" (`maskSaid`)."""
    return _without(text, lambda cut: cut.put)


def hide_words(text: str) -> str:
    """The same for what only a screen reader hears: an amount is "hidden" (`hideSaid`)."""
    return _without(text, lambda _cut: HEARD)


def mask_name(text: str) -> str:
    """A name keeps its numbers ("Nifty 500 index fund") and still never shows an amount with its sign."""
    return _SIGNED.sub(lambda m: f"{m[1]}{HIDDEN}", text)


# ---------- a picture's lengths (MA-489) ----------

# What each drawing is drawn to, with the amounts hidden: gone, or 0 where its shape must hold a number, or where one
# left out says that the amount is not on record, as a policy's does. One that was not on record is still not. A kind's
# split by how soon it is money goes the same way (MA-491), as a record's part of its kind does. The islands are all the
# one size (MA-497): even one worth nothing, for its size would say so. What Debts is drawn from (MA-496) goes to a
# viewer whole, as every figure of a debt does; this is its hidden form, which the page's Hide amounts is held equal to
# (`tests/golden/debt-drawn/hidden.json`): no length, no part of a whole and no month's fall, but every date and count.


def _any(n: object) -> Decimal:
    """Whether there is some of it, as the longest length or none: how much of it there is is not said."""
    return ONE if isinstance(n, Decimal) and n > 0 else ZERO


def _as_sent(n: object) -> object:
    """An owner's part of a debt is no amount: it is said in words beside it, "half each"."""
    return n


UNDRAWN: Final[Mapping[type[DomainModel], Mapping[str, object]]] = {
    FlatDraw: {"owned": None, "owed": None},
    HomeDraw: {"owned": None, "owed": None, "put_y": None},
    PicValue: {"y": ZERO},
    SliceDraw: {"share": ZERO},
    StepsDraw: {"put_y": None, "years": ()},
    PicStep: {"y": ZERO},
    TermDraw: {"now_y": ZERO, "cover_y": ZERO, "end_y": ZERO},
    HoldingDraw: {"price_y": None, "put_y": None},
    PicMonth: {"in_y": ZERO, "y": ZERO},
    GraphDraw: {"reads": (), "years": ()},
    TimeStop: {"size": None, "line": None},
    TriedTime: {"size": None, "line": None},
    TagPart: {"share": ZERO},
    Isles: {"even": True},
    Isle: {"part": ONE, "brief": ""},
    IsleThing: {"part": ONE, "up": None, "down": None, "drawn": None},
    IslePart: {"share": ZERO},
    IsleSoon: {"share": ZERO},
    IsleStone: {"part": ONE, "repaid": None},
    IslesOf: {"share": ZERO},
    IslesOfKind: {"share": _any, "of_isle": _any, "brief": ""},
    DebtsDrawn: {"months": (), "rail": None},
    DebtOnPage: {"size": ZERO, "was": None, "pct": None, "lefts": ()},
    DebtShare: {"part": _as_sent},
    LoanDraw: {"left_y": ZERO, "course": None},
    LoanRead: {"left_y": ZERO},
    LoanYear: {"off_y": ZERO, "left_y": ZERO, "interest_y": ZERO},
    LoanMonth: {"left_y": ZERO, "plan_y": None, "cut": None},
    LoanPay: {"off_y": None, "interest_y": None},
    CardStatement: {"min_y": None, "left_y": None},
}


# ---------- the walk ----------


def _hidden_text(value: object) -> str | None:
    """The field of `value` that gives an amount or an account away in words, if it has one."""
    match value:
        case KeyDetail(private=True):
            return "value"
        case Secret():
            return "text"
        case ChartTick(amount=True):
            return "label"
        case Stat(id="units", text=str()) | GaveMark(text=str()) | PicFact(counts=True, text=str()):
            return "text"
        case HoldingDraw():
            return "held"
        case _:
            return None


def _quiet_say(say: PicSay) -> PicSay | None:
    """A sentence as a viewer reads it: what is `apart` gives way to its `quiet`, or goes when it has none."""
    if not say.apart:
        return say
    return None if say.quiet is None else PicSay(key=say.key, text=say.quiet)


def _lit(time: Timeline, keys: Collection[str]) -> Timeline:
    """The ruler with no stop lighting a sentence that went."""
    stops = (s.model_copy(update={"lights": tuple(k for k in s.lights if k in keys)}) for s in time.stops)
    return time.model_copy(update={"stops": tuple(stops)})


WORDS: Final[Mapping[str, int]] = {word: i for i, word in enumerate(get_args(What))}


def _by_word(types: Collection[IsleType | DebtType]) -> tuple[DomainModel, ...]:
    """Each sort of thing in the order of the words themselves: largest first would say which is worth more (MA-502)."""
    return tuple(_masked(t) for t in sorted(types, key=lambda t: WORDS.get(t.what, len(WORDS))))


def _told_apart(value: DomainModel) -> dict[str, object]:  # noqa: PLR0911 - one return per kind of value
    """What a viewer reads of `value` in place of what sets the owned against the owed (MA-479): a bar without its share
    of net worth, a list that does not rank the two together, a home without the part its loan is (MA-396), and a
    picture without what it says of either (MA-489), its stops on the ruler among them (MA-501). Nor is a
    record's part of its kind or of a member's sent (MA-484): with no amounts there is no piece of a bar for it."""
    match value:
        case Meter():
            return {"share": None, "note": value.rest, "aria": value.label}
        case TextPart(to_viewer=str() as said):
            return {"text": said}
        case RowPic(kind="house"):
            return {"share": None}
        case ListRow() | GroupRest():
            return {"part": None}
        case PartsChart():
            return {"cross": None}
        case Picture(rest=rest, quiet=quiet, says=says, facts=facts, time=time):
            kept = tuple(_masked(t) for s in says if (t := _quiet_say(s)) is not None)
            return {
                "rest": _masked_value(rest if quiet is None else quiet),
                "quiet": None,
                "says": kept,
                "facts": tuple(_masked(f) for f in facts if not f.apart),
                "time": time and _lit(_masked(time), {s.key for s in kept}),
            }
        case TimeStop(text=text, quiet=quiet, pairs=pairs):
            return {
                "text": _masked_value(text if quiet is None else quiet),
                "quiet": None,
                "pairs": tuple(_masked(p) for p in pairs if not p.apart),
            }
        case Isle(types=types) | DebtsDrawn(types=types):
            return {"types": _by_word(types)}
        case _:
            return {}


def _by_size(value: DomainModel) -> dict[str, object]:
    """What only the size of a hidden amount decides, gone (MA-396): a scale's lines at round amounts, a worked
    example's digits, whether adding the lines by hand comes out to the penny, and a what-if. Nor is a kept file
    named."""
    match value:
        case LineChart() | CurveRange() | GrewRange():
            return {"ys": ()}
        case XirrWorking(steps=tuple() as steps, note=note):
            kept = tuple(_masked(x) for x in steps if x.examples is None)
            return {"steps": kept, "note": FOOT if note is not None and note.startswith(FOOT) else note}
        case SheetTrail():
            return {"what_if": None}
        case KeyDetail():
            return {"document_id": None}
        case RowSource():
            return {"file": None, "n": None, "mark": None}
        case _:
            return {}


def _masked_value(value: object) -> object:
    match value:
        case Fig():
            return value.model_copy(update={"amount": ZERO})
        case DomainModel():
            return _masked(value)
        case Decimal():
            return value.quantize(SENT_TO, context=WIDE)
        case tuple():
            return tuple(_masked_value(v) for v in cast("tuple[object, ...]", value))
        case _:
            return value


def _masked[M: DomainModel](model: M) -> M:
    updates = {name: _masked_value(getattr(model, name)) for name in type(model).model_fields}
    updates.update(dict.fromkeys(EDITS & updates.keys()))
    updates.update(_told_apart(model))
    held = {name: getattr(model, name) for name in UNDRAWN.get(type(model), {})}
    lengths = {name: put(held[name]) if callable(put) else put for name, put in UNDRAWN.get(type(model), {}).items()}
    updates.update({name: put for name, put in lengths.items() if held[name] is not None})
    updates.update(_by_size(model))
    if (words := _hidden_text(model)) is not None:
        updates[words] = HIDDEN
    return model.model_copy(update=updates)


# ---------- Assets' strings and numbers (MA-396) ----------

# What names or links a thing, never a sentence: a record's or a payment's id, where a press goes, and a document's own
# closed words.
AS_SENT: Final = frozenset(
    {
        "currency",
        "href",
        "icon",
        "id",
        "key",
        "kind",
        "method",
        "on_id",
        "record",
        "tone",
        "view",
        "way",
        "where",
        "who",
    }
)
NAMES: Final = frozenset(
    {
        ("AssetSheet", "title"),
        ("InsidePart", "name"),
        ("ListRow", "name"),
        ("IsleThing", "name"),
        ("IsleThing", "short"),
        ("IsleStone", "name"),
        ("IsleStone", "short"),
    }
)
SPOKEN: Final = frozenset({"aria", "hidden"})  # what a screen reader alone hears


def _said(model: str, field: str) -> Callable[[str], str]:
    if field in AS_SENT:
        return str
    if (model, field) in NAMES:
        return mask_name
    return hide_words if field in SPOKEN else mask_words


def _worded_value(value: object, said: Callable[[str], str]) -> object:
    match value:
        case str():
            return said(value)
        case DomainModel():
            return _worded(value)
        case Decimal() if value:
            return value.quantize(DRAWN_TO, context=WIDE)
        case tuple():
            return tuple(_worded_value(v, said) for v in cast("tuple[object, ...]", value))
        case _:
            return value


def _worded[M: DomainModel](model: M) -> M:
    """The model with every string in it masked and every number to three places, at any depth."""
    of = type(model).__name__
    return model.model_copy(
        update={name: _worded_value(getattr(model, name), _said(of, name)) for name in type(model).model_fields}
    )


# ---------- a debt's account number (MA-499) ----------

# "2026-12-20", which reads as eight digits.
DAYS: Final = frozenset({"today", "day", "month", "paid_day", "due", "read"})
# Letters and digits: a shorter number is hidden in its own detail, and never looked for among the words.
LEAST_NUMBER: Final = 6
# One nobody put in its own field: digits in one run, or in fours. No amount is written so: theirs have commas.
_LONG_NUMBER: Final = r"(?<![\d,.])(?:\d{8,}|\d{4}(?: \d{4})+(?: \d{1,3})?)(?![\d,])"


def _number_out(numbers: Collection[str]) -> Callable[[str], str]:
    """Words with every one of `numbers` behind the dots, however its digits are set apart, and with any other run of
    digits as long as an account number's; and the line that says one shows in full saying that it does not."""
    held = {"".join(c for c in n if c.isalnum()) for n in numbers}
    known = [r"[\s./-]*".join(map(re.escape, n)) for n in sorted(held, key=len, reverse=True) if len(n) >= LEAST_NUMBER]
    found = re.compile("|".join([*known, _LONG_NUMBER]), re.IGNORECASE)
    return lambda text: found.sub(HIDDEN, text).replace(shown_in_full(NUMBER), not_shown(NUMBER))


def _unnumbered_value(value: object, said: Callable[[str], str]) -> object:
    match value:
        case str():
            return said(value)
        case KeyDetail(private=True):
            return _unnumbered(value, said).model_copy(update={"value": HIDDEN, "edit": None})
        case DomainModel():
            return _unnumbered(value, said)
        case tuple():
            return tuple(_unnumbered_value(v, said) for v in cast("tuple[object, ...]", value))
        case _:
            return value


def _unnumbered[M: DomainModel](model: M, said: Callable[[str], str]) -> M:
    fields = (name for name in type(model).model_fields if name not in AS_SENT | DAYS)
    return model.model_copy(update={name: _unnumbered_value(getattr(model, name), said) for name in fields})


# ---------- the documents ----------


def mask_debt[M: DomainModel](doc: M, numbers: Collection[str]) -> M:
    """Debts, or one debt's sheet, as a viewer reads it (MA-499): every figure as it is (the owner, 20 Dec 2026), and no
    account number, `numbers` being every one on record."""
    return _unnumbered(doc, _number_out(numbers))


def mask_document[M: DomainModel](doc: M) -> M:
    """Any document as a viewer reads it: every amount 0, no `edit`, every private key detail's value hidden, no share
    of net worth and no number past four places. The walk each of those below adds `masked` to."""
    return _masked(doc)


def mask_isles(isles: Isles) -> Isles:
    """The islands of Home as Assets' are masked (MA-497), its strings and its numbers too, so a viewer reads the same
    ones on both."""
    return _worded(_masked(isles))


def mask_overview(doc: Overview) -> Overview:
    """The Overview as a viewer reads it: `masked`, every amount 0, no `edit`."""
    return _masked(doc).model_copy(update={"masked": True})


def mask_own_owe(doc: OwnOwe) -> OwnOwe:
    """What we own and owe as a viewer reads it: `masked`, every amount 0, and neither set against the other."""
    return _masked(apart(doc)).model_copy(update={"masked": True})


def mask_assets(doc: AssetsPage) -> AssetsPage:
    """The Assets page as a viewer reads it (MA-396): `masked`, every amount 0, and none in its words."""
    return _worded(_masked(doc)).model_copy(update={"masked": True})


def mask_asset(doc: AssetSheet) -> AssetSheet:
    """An asset's sheet as a viewer reads it (MA-396): `masked`, every amount 0, none in its words, no number of units,
    and no what-if, so a record whose trail was one alone has none."""
    held = _worded(_masked(doc))
    trail = held.trail if held.trail is not None and (held.trail.steps or held.trail.gap) else None
    return held.model_copy(update={"masked": True, "secret": None, "trail": trail})

"""A record's key details (MA-452, board Web v4 · Key details): the section just above Files on every asset's and every
debt's sheet, the rows below always present and always in one order, each "Not applicable" where the record has none.
A pension's page lists its own instead, and only those it has (MA-471, `wealth/pension_sheet.py`). A debt has one row
more, for an admin alone, on a loan with its terms and no rate on record: Rate, just before Read from, with the pencil
that adds it (`details_of`, `wealth/debt_sheet.py`).

**The rows**, from the record's own fields (kinds' newest versions, `seed/kinds.json`):

1. Account number: `account_number`, shown in full, set in fours for reading ("5566 7700 1234"); the record keeps it
   as it was given, and the edit's `current` is that. It is `private`, so a masked document blanks it
   (`services/masking.py`). It is not `account`, which names the wrapper a record is held in ("ISA").
2. Held with: `held_with`.
3. Scheme or type: `scheme`. On a property that stands, Kind of home comes next, before the names (MA-503): the word its
   picture is drawn by, House, Flat, Villa or Plot. Where its `form` says none, the line under it says what the word is
   from, its name or its country.
4. In the names of: `holders`.
5. Opened: `opened`, else a property's `bought_on` ("the day it was bought").
6. Matures or ends: an asset's `maturity_date`, a debt's `ends` (a day, or a month for a BNPL).
7. Nominee: `nominee`, on an asset only (Arun: "Leave Nominee off debts").
8. Read from: `details_from`, a kept document's id; shown as that file's name and the day it was sent, opening it,
   when it is one of the record's kept files the reader may open; else Not applicable. It has no pencil.

**Corrections in place.** An admin gets each row's `edit` (Read from excepted), a Not applicable row's too (Arun: "On
the sheet"), wherever the record's kind holds the field as one corrected in place; a reader who does not write gets
none. Saving one is the correction route's (MA-459, `services/corrections.py`). Pure."""

from collections.abc import Sequence

from mypaisa_agent.domain.asset_sheet import FilesSection, KeyDetail, KeyDetailsSection
from mypaisa_agent.domain.documents import DocumentLink
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import FieldType, Side
from mypaisa_agent.domain.overview import RecordEdit
from mypaisa_agent.wealth.rows import text_attr
from mypaisa_agent.wealth.valuation import FORM
from mypaisa_agent.wealth.what import PROPERTY, home_form
from mypaisa_agent.wealth.words import MONTH_NAMES, day_label

TITLE = "Key details"
NOT_APPLICABLE = "Not applicable"
ADMIN_ASIDE = "tap a detail to correct it"
READER_ASIDE = "as the record holds them"
GROUP = 4  # an account number is set in fours for reading
NUMBER = "account number"  # what a section calls it but on a pension
SAVE_NOTE = "Save writes a correction with its audit row. Nothing else on the record changes."
ACCOUNT_NOTE = (
    "Digits only; the spaces are put in for reading. Save writes a correction with its audit row; nothing else on the "
    "record changes."
)
DATE_NOTE = "Save writes a correction with its audit row. Anything worked out from the date follows it."
FORM_NOTE = (
    "One word: house, flat, villa or plot. Save writes a correction with its audit row. Nothing else on the record "
    "changes."
)
FROM = {"record": None, "name": "from its name", "country": "from its country"}
NOTHING_READ = "No document was read for these details."
BOUGHT_NOTE = "the day it was bought"
OPENS_NOTE = "opens the kept file"
MONTH_LENGTH = len("2026-12")


def shown_in_full(number: str) -> str:
    """The foot of a section that holds a private number, `number` what it is called there."""
    return f"The {number} shows in full to everyone who can open this record; Hide amounts hides it."


def not_shown(number: str) -> str:
    """The same foot where the reader is a viewer, who is not sent the number and may read the rest (MA-499)."""
    return f"The {number} is not shown to a viewer."


def grouped(number: str) -> str:
    """An account number set in fours for reading, its own spaces dropped: "5566 7700 1234"."""
    kept = "".join(number.split())
    return " ".join(kept[i : i + GROUP] for i in range(0, len(kept), GROUP))


def editable(holding: Holding, name: str) -> FieldType | None:
    """The type of the record's field `name` when its kind corrects it in place; None when it does not, or has no
    such field (a record written at an older version of its kind)."""
    field = holding.spec.field(name)
    return field.type if field is not None and field.editable else None


def text_edit(holding: Holding, admin: bool, name: str, label: str, note: str = SAVE_NOTE) -> RecordEdit | None:  # noqa: FBT001 - a sheet's own flag
    if not admin or editable(holding, name) is not FieldType.TEXT:
        return None
    return RecordEdit(
        record_id=holding.record.record_id,
        field=name,
        kind="text",
        label=label,
        current=text_attr(holding, name) or "",
        note=note,
    )


def date_edit(holding: Holding, admin: bool, name: str, label: str) -> RecordEdit | None:  # noqa: FBT001 - a sheet's own flag
    if not admin or editable(holding, name) is not FieldType.DATE:
        return None
    return RecordEdit(
        record_id=holding.record.record_id,
        field=name,
        kind="date",
        label=label,
        current=text_attr(holding, name) or "",
        note=DATE_NOTE,
    )


def text_row(holding: Holding, admin: bool, row_id: str, label: str) -> KeyDetail:  # noqa: FBT001 - a sheet's own flag
    """A row read from the text field of the same name."""
    value = text_attr(holding, row_id)
    return KeyDetail(
        id=row_id,
        label=label,
        value=value or NOT_APPLICABLE,
        blank=value is None,
        edit=text_edit(holding, admin, row_id, label),
    )


def account_row(holding: Holding, admin: bool) -> KeyDetail:  # noqa: FBT001 - a sheet's own flag
    label = "Account number"
    number = text_attr(holding, "account_number")
    return KeyDetail(
        id="account_number",
        label=label,
        value=grouped(number) if number is not None else NOT_APPLICABLE,
        blank=number is None,
        private=number is not None,
        edit=text_edit(holding, admin, "account_number", label, ACCOUNT_NOTE),
    )


def form_row(holding: Holding, admin: bool) -> KeyDetail:  # noqa: FBT001 - a sheet's own flag
    """What a home is, as its picture is drawn (MA-503), and what says so when its record does not. A property written
    before its kind had the field says it too, with no pencil until its record is moved to the version that has."""
    label = "Kind of home"
    word, said_by = home_form(holding)
    return KeyDetail(
        id=FORM,
        label=label,
        value=word.capitalize(),
        note=FROM[said_by],
        edit=text_edit(holding, admin, FORM, label, FORM_NOTE),
    )


def opened_row(holding: Holding, admin: bool) -> KeyDetail:  # noqa: FBT001 - a sheet's own flag
    """The day the record opened; a property's, the day it was bought. A kind with neither field has no pencil."""
    label = "Opened"
    opened, bought = text_attr(holding, "opened"), text_attr(holding, "bought_on")
    field = "bought_on" if opened is None and holding.spec.field("bought_on") is not None else "opened"
    day = opened if field == "opened" else bought
    return KeyDetail(
        id="opened",
        label=label,
        value=day_label(day, with_year=True) if day is not None else NOT_APPLICABLE,
        note=BOUGHT_NOTE if field == "bought_on" and day is not None else None,
        blank=day is None,
        edit=date_edit(holding, admin, field, label),
    )


def end_words(day: str) -> str:
    """A maturity or an end as the sheets write it: "Tue 2 Apr 2030", or "April 2030" for a month."""
    if len(day) == MONTH_LENGTH:
        return f"{MONTH_NAMES[int(day[5:7]) - 1]} {day[:4]}"
    return day_label(day, with_year=True)


def matures_row(holding: Holding, admin: bool) -> KeyDetail:  # noqa: FBT001 - a sheet's own flag
    label = "Matures or ends"
    field = "maturity_date" if holding.spec.side is Side.ASSET else "ends"
    day = text_attr(holding, field)
    return KeyDetail(
        id="matures",
        label=label,
        value=end_words(day) if day is not None else NOT_APPLICABLE,
        blank=day is None,
        edit=date_edit(holding, admin, field, label),
    )


def read_from(holding: Holding, files: Sequence[DocumentLink]) -> DocumentLink | None:
    """The kept file the details were read from, when the reader may open it."""
    document_id = text_attr(holding, "details_from")
    return next((f for f in files if f.document_id == document_id), None) if document_id is not None else None


def read_from_row(source: DocumentLink | None) -> KeyDetail:
    if source is None:
        return KeyDetail(id="read_from", label="Read from", value=NOT_APPLICABLE, blank=True)
    return KeyDetail(
        id="read_from",
        label="Read from",
        value=f"{source.original_name}, sent {day_label(source.sent_on.isoformat(), with_year=True)}",
        note=OPENS_NOTE,
        document_id=source.document_id,
    )


def key_details(holding: Holding, admin: bool, files: Sequence[DocumentLink] = ()) -> KeyDetailsSection:  # noqa: FBT001 - a sheet's own flag
    """The record's key details for a reader who corrects in place (`admin`) or not; `files` are the record's kept
    files the reader may open, which Read from names one of."""
    if any(f.record_id != holding.record.record_id for f in files):
        msg = "key details read only their own record's files"
        raise ValueError(msg)
    source = read_from(holding, files)
    rows = [
        account_row(holding, admin),
        text_row(holding, admin, "held_with", "Held with"),
        text_row(holding, admin, "scheme", "Scheme or type"),
        *([form_row(holding, admin)] if holding.record.kind == PROPERTY else []),
        text_row(holding, admin, "holders", "In the names of"),
        opened_row(holding, admin),
        matures_row(holding, admin),
    ]
    if holding.spec.side is Side.ASSET:
        rows.append(text_row(holding, admin, "nominee", "Nominee"))
    rows.append(read_from_row(source))
    foot = [
        *([shown_in_full(NUMBER)] if text_attr(holding, "account_number") is not None else []),
        *([NOTHING_READ] if source is None else []),
    ]
    return KeyDetailsSection(
        kind="details",
        title=TITLE,
        aside=ADMIN_ASIDE if admin else READER_ASIDE,
        rows=tuple(rows),
        foot=" ".join(foot) or None,
    )


def before_files[S](sections: Sequence[S], details: KeyDetailsSection) -> tuple[S | KeyDetailsSection, ...]:
    """A sheet's sections with its key details just above Files, or last on a sheet with no Files section (a
    property's, which lists no files yet)."""
    at = next((i for i, x in enumerate(sections) if isinstance(x, FilesSection)), len(sections))
    return (*sections[:at], details, *sections[at:])

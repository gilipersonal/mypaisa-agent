"""Where each figure on a record came from (MA-463, docs/backend/files-design.md §12): a kept file, typed in, or an
estimate; and what each file gave.

A payment or a balance names the last kept file said to have given it (`domain/sources.py`), or the file its own event
came with. `changed` says it was corrected after the file was tied to it, so the file and the figure may differ.
"Typed in" is said only once some file is tied to the record: before that nothing is known about where a figure came
from, and no row says anything but "Estimate". A file the reader may not open is "in a file", with no id and no number.

The files that gave something are numbered in the order the history lists them, the one that gave the newest payment
first, so "Picture 1" is at the top of the list. No amount is written into words here: a sentence that needs one is made
of `Bit`s, so hiding amounts hides it. Pure."""

from collections.abc import Mapping, Sequence
from datetime import date, datetime
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import GaveMark
from mypaisa_agent.domain.assets import Bit, RowSource
from mypaisa_agent.domain.documents import DocumentKind, DocumentLink
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Event
from mypaisa_agent.domain.sources import Gave, SourceLink, event_name
from mypaisa_agent.wealth.ledger import NOTE, Entry, entries
from mypaisa_agent.wealth.parts import paise_fig
from mypaisa_agent.wealth.returns import MONEY_IN
from mypaisa_agent.wealth.rounding import sum_of
from mypaisa_agent.wealth.words import day_label, list_words, plural, rate_pct_text

MINUS: Final = "\u2212"
DETAILS_FROM: Final = "details_from"
FIELD_WORDS: Final = {
    "principal": "amount",
    "invested": "total put in",
    "rate": "rate",
    "opened": "opening date",
    "maturity_date": "maturity date",
    "monthly_payout": "monthly payout",
    "at_maturity": "maturity value",
    "bought_for": "price paid",
    "bought_on": "day it was bought",
    "units_held": "units",
    "sum_assured": "sum assured",
    "premium_year": "premium",
}
RATES: Final = frozenset({"rate", "charge_pct"})


class Given(NamedTuple):
    """The file that gave a figure, when it was tied to it, and where on the photo the figure is read."""

    document_id: str
    at: datetime
    place: Gave


def is_estimate(entry: Entry, events: Mapping[int, Event]) -> bool:
    """A payment recorded as an estimate (its note opens with the word) and not corrected since: a correction is what
    turns it into the real one."""
    note = events[entry.seq].payload.get(NOTE)
    return entry.set_by == entry.seq and isinstance(note, str) and note.lower().startswith("estimate")


class Sources(NamedTuple):
    """One record's figures and the files behind them, as one reader may see them."""

    holding: Holding
    standing: tuple[Entry, ...]
    events: Mapping[int, Event]
    given: Mapping[str, Given]  # by the figure's name: `event.<seq>`, or a detail's field
    files: Mapping[str, DocumentLink]  # the kept files the reader may open
    order: tuple[str, ...]  # those that gave something, numbered from 1

    def _file(self, document_id: str, *, changed: bool) -> RowSource:
        if document_id not in self.files:
            return RowSource(kind="file", changed=changed)
        return RowSource(kind="file", file=document_id, n=self.order.index(document_id) + 1, changed=changed)

    def of(self, entry: Entry) -> RowSource | None:
        """What a payment's or a balance's mark says; None when nothing is known."""
        given = self.given.get(event_name(entry.seq))
        if given is not None:
            changed = entry.set_by != entry.seq and self.events[entry.set_by].recorded_at > given.at
            return self._file(given.document_id, changed=changed)
        if is_estimate(entry, self.events):
            return RowSource(kind="estimate")
        return RowSource(kind="typed") if self.given else None

    def of_field(self, field: str) -> RowSource | None:
        """The file a detail was read from (MA-466); None when no file is said to have given it: a detail with no mark
        is not called typed in, since a slip may name it all the same."""
        given = self.given.get(field)
        if given is None:
            return None
        source = self._file(given.document_id, changed=self._corrected(field, given.at))
        return source.model_copy(update={"mark": field}) if source.file is not None else source

    def of_terms(self) -> RowSource | None:
        """The file a deposit's terms were read from: the one that gave its amount, its rate or its opening date, else
        the one its key details name."""
        for field in ("principal", "rate", "opened"):
            if (given := self.given.get(field)) is not None:
                return self._file(given.document_id, changed=self._corrected(field, given.at))
        slip = self.holding.state.attrs.get(DETAILS_FROM)
        return self._file(slip, changed=False) if isinstance(slip, str) and slip in self.files else None

    def _corrected(self, field: str, since: datetime) -> bool:
        return any(
            e.type is EventType.CORRECTION and e.payload.get("field") == field and e.recorded_at > since
            for e in self.events.values()
        )

    def foot(self, shown: Sequence[Entry]) -> tuple[Bit, ...]:
        """How many of the rows shown came from files, were typed in, or are estimates."""
        marks = [self.of(e) for e in shown]
        from_files = [m for m in marks if m is not None and m.kind == "file"]
        files = {m.file for m in from_files if m.file is not None}
        typed = sum(1 for m in marks if m is not None and m.kind == "typed")
        guessed = sum(1 for m in marks if m is not None and m.kind == "estimate")
        said: list[str] = []
        if from_files:
            pictures = all(self.files[f].kind is DocumentKind.PHOTO for f in files)
            noun = "picture" if files and pictures else "file"
            said.append(f"{len(from_files)} from {plural(len(files), noun) if files else 'files you cannot open'}")
        else:
            said.append("No file is linked to these yet")
        if typed:
            said.append(f"{typed} typed in")
        if guessed:
            said.append(f"{plural(guessed, 'estimate')}, with no file")
        return (Bit(text=" \u00b7 ".join(said)),)

    # ---------- what a file gave ----------

    def entries_of(self, document_id: str) -> list[Entry]:
        """The payments and balances the file gave, newest first."""
        gave = [e for e in self.standing if self._gave(event_name(e.seq), document_id)]
        return sorted(gave, key=lambda e: (e.day, e.seq), reverse=True)

    def _gave(self, what: str, document_id: str) -> bool:
        given = self.given.get(what)
        return given is not None and given.document_id == document_id

    def fields_of(self, document_id: str) -> list[str]:
        """The details the file gave, by their fields' names."""
        return [f for f in self.given if not f.startswith("event.") and self._gave(f, document_id)]

    def label(self, document_id: str) -> str | None:
        """ "Picture 3 of 5", or "File 3 of 5" when not every one is a photo; None for a file that gave nothing."""
        if document_id not in self.order:
            return None
        photos = all(self.files[f].kind is DocumentKind.PHOTO for f in self.order)
        noun = "Picture" if photos else "File"
        n = self.order.index(document_id) + 1
        return noun if len(self.order) == 1 else f"{noun} {n} of {len(self.order)}"

    def gave(self, document_id: str) -> tuple[Bit, ...]:
        """What the file gave the record, in a sentence; () when nothing says it gave anything."""
        ccy = self.holding.record.ccy
        found = self.entries_of(document_id)
        paid = [e for e in found if not e.is_balance]
        out: list[Bit] = []
        if paid:
            put = sum_of([e.amount for e in paid if e.type in MONEY_IN])
            taken = sum_of([e.amount for e in paid if e.type not in MONEY_IN])
            out += [Bit(text=f"Gave {plural(len(paid), 'payment')}, "), *_in_and_out(put, taken, ccy)]
            first, last = _day(paid[-1].day), _day(paid[0].day)
            out.append(Bit(text=f": {last}" if first == last else f": {first} to {last}"))
        balances = [e for e in found if e.is_balance]
        fields = [FIELD_WORDS.get(f, f.replace("_", " ")) for f in self.fields_of(document_id)]
        also = [f"the {w}" for w in fields]
        if balances:
            days = [_day(e.day) for e in balances]
            also.insert(0, f"the balance of {days[0]}" if len(days) == 1 else f"{len(days)} balances")
        if also:
            out.append(Bit(text=f"{', and ' if out else 'Gave '}{list_words(also)}"))
        if not out and self.holding.state.attrs.get(DETAILS_FROM) == document_id:
            out.append(Bit(text="Gave the key details"))
        return (*out, Bit(text=".")) if out else ()

    def marks(self, document_id: str) -> tuple[GaveMark, ...]:
        """Every figure the file gave, with where it is read on the photo when that is known."""
        ccy = self.holding.record.ccy
        out = [
            GaveMark(
                id=event_name(e.seq),
                label=_day(e.day),
                fig=paise_fig(e.amount, ccy, None if e.is_balance else "+" if e.type in MONEY_IN else MINUS),
                top=self.given[event_name(e.seq)].place.top,
                height=self.given[event_name(e.seq)].place.height,
            )
            for e in self.entries_of(document_id)
        ]
        for field in self.fields_of(document_id):
            word = FIELD_WORDS.get(field, field.replace("_", " "))
            fig, text = said_of(field, self.holding.state.attrs.get(field))
            place = self.given[field].place
            label = word[:1].upper() + word[1:]
            out.append(GaveMark(id=field, label=label, fig=fig, text=text, top=place.top, height=place.height))
        return tuple(out)


def _day(day: date) -> str:
    return day_label(day.isoformat(), with_year=True)


def said_of(field: str, value: object) -> tuple[Fig | None, str | None]:
    """A detail as the sheet writes it: money as a figure, a rate as a percentage, a date as a day."""
    match value:
        case Money():
            return paise_fig(value.amount, value.currency), None
        case Decimal():
            return None, rate_pct_text(value) if field in RATES else f"{value:f}"
        case date():
            return None, _day(value)
        case str() if field in {"opened", "maturity_date", "bought_on", "started"}:
            return None, day_label(value, with_year=True)
        case _:
            return None, None if value is None else str(value)


def _in_and_out(put: Decimal, taken: Decimal, ccy: Currency) -> list[Bit]:
    if put > 0 and taken > 0:
        return [Bit(fig=paise_fig(put, ccy)), Bit(text=" in and "), Bit(fig=paise_fig(taken, ccy)), Bit(text=" out")]
    return [Bit(fig=paise_fig(put if put > 0 else taken, ccy)), Bit(text=" in" if put > 0 else " out")]


def read_sources(
    holding: Holding, history: Sequence[Event], files: Sequence[DocumentLink] = (), links: Sequence[SourceLink] = ()
) -> Sources:
    """A record's figures and what gave them. `files` are the kept files the reader may open; `links` every link on the
    record, oldest first, a later one standing over an earlier one for the same figure."""
    events = {e.seq: e for e in history}
    standing = entries(history)
    given: dict[str, Given] = {}
    names = {event_name(e.seq) for e in standing} | set(holding.state.attrs)
    for e in standing:
        for seq in (e.seq, e.set_by):
            if (document_id := events[seq].document_id) is not None:
                name = event_name(e.seq)
                given[name] = Given(document_id, events[seq].recorded_at, Gave(what=name))
    for link in links:
        for g in link.gave:
            held = given.get(g.what)
            if g.what in names and (held is None or held.at <= link.linked_at):
                given[g.what] = Given(link.document_id, link.linked_at, g)
    openable = {f.document_id: f for f in files}
    by_day = sorted(standing, key=lambda e: (e.day, e.seq), reverse=True)
    named = [given[event_name(e.seq)].document_id for e in by_day if event_name(e.seq) in given]
    named += [g.document_id for name, g in given.items() if not name.startswith("event.")]
    slip = holding.state.attrs.get(DETAILS_FROM)
    if isinstance(slip, str):
        named.append(slip)
    order = tuple(dict.fromkeys(d for d in named if d in openable))
    return Sources(holding, standing, events, given, openable, order)

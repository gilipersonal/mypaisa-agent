"""Saying which figures a kept file gave (MA-463, docs/backend/files-design.md §12): the owner's screenshots, tied to
the payments, balances and details that were read from them.

`python -m mypaisa_agent.seed link --target local|dev --record ID --file SOURCES.json`, run through `scripts/seed.sh
link local|dev <record-id> <sources.json>` (and, on the laptop, `scripts/local/stack.sh link`). The JSON is a list, one
entry for each figure: the kept file's `document_id`, then either the `day`, the `amount` and `what` it was (`in`,
`out` or `balance`), or the `field` of a detail (`rate`, `principal`); and, for a photo, `top` and `height`, where on it
the figure is read as parts of its height.

**All or nothing.** Every entry is matched to the record as it stands before anything is written, and one that matches
no figure, or that could be more than one, refuses the whole run. Then each file's link is written through the
documents service, one audit row each; a link already there is left as it is, so a second run writes nothing.

**Whose hand** is `keep.py`'s: dev, and any household that is not household-v5, are the owner's alone. Its output is
ids and counts: never a day, an amount or a file's name, not even in a refusal, which names an entry by its place in the
list."""

from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Final, Literal, Self

from pydantic import ConfigDict, TypeAdapter, ValidationError, model_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.sources import Gave, event_name
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.seed.keep import KeepPorts, KeepRefusedError
from mypaisa_agent.wealth.ledger import Entry, entries
from mypaisa_agent.wealth.returns import MONEY_IN

type Moved = Literal["in", "out", "balance"]
type Alike = tuple[date, Decimal, Moved]
MOST_NAMED: Final = 10  # the faults a refusal lists


class SourceFigure(DomainModel):
    """One figure a file gave, as the sources file says it: a payment or a balance, or a detail."""

    model_config = ConfigDict(extra="forbid")

    document_id: str
    day: date | None = None
    amount: Decimal | None = None
    what: Moved | None = None
    field: str | None = None
    top: Decimal | None = None
    height: Decimal | None = None

    @model_validator(mode="after")
    def _one_or_the_other(self) -> Self:
        dated = (self.day, self.amount, self.what)
        if (self.field is None) == any(x is None for x in dated) or (self.field and any(dated)):
            msg = "a figure is a day, an amount and what it was, or a field"
            raise ValueError(msg)
        Gave(what="place", top=self.top, height=self.height)  # a place on the photo, or none
        return self


FIGURES: Final = TypeAdapter(tuple[SourceFigure, ...])


@dataclass(frozen=True, slots=True)
class Linked:
    """What a run did: how many figures it named, how many files gave them, and how many of the links are new."""

    figures: int
    files: int
    new: int


def read_sources(content: bytes) -> tuple[SourceFigure, ...]:
    """The sources file. A fault names an entry by its place, never what it holds."""
    try:
        figures = FIGURES.validate_json(content)
    except ValidationError as e:
        places = sorted({str(fault["loc"][0] if fault["loc"] else "file") for fault in e.errors()})
        msg = f"the sources file cannot be read: entries {', '.join(places[:MOST_NAMED])}"
        raise KeepRefusedError(msg) from None
    if not figures:
        msg = "the sources file names no figure"
        raise KeepRefusedError(msg)
    return figures


def moved(entry: Entry) -> Moved:
    if entry.is_balance:
        return "balance"
    return "in" if entry.type in MONEY_IN else "out"


def key_of(figure: SourceFigure) -> Alike | None:
    """What a payment or a balance is matched by; None for a detail."""
    if figure.day is None or figure.amount is None or figure.what is None:
        return None
    return figure.day, figure.amount, figure.what


def match_sources(
    figures: Sequence[SourceFigure], standing: Sequence[Entry], attrs: Mapping[str, object]
) -> dict[str, tuple[Gave, ...]]:
    """What each file gave, by its document's id, with every figure matched to exactly one on record. Two alike on one
    day (the same amount, the same way) are matched only by a file that shows both, in the order they were recorded."""
    alike: dict[Alike, list[Entry]] = {}
    for entry in standing:
        alike.setdefault((entry.day, entry.amount, moved(entry)), []).append(entry)
    keys = [key_of(f) for f in figures]
    asked = Counter((f.document_id, key) for f, key in zip(figures, keys, strict=True))
    used: Counter[tuple[str, object]] = Counter()
    gave: dict[str, list[Gave]] = {}
    faults: list[int] = []
    for n, (figure, key) in enumerate(zip(figures, keys, strict=True)):
        turn = used[figure.document_id, key or figure.field]
        used[figure.document_id, key or figure.field] += 1
        name: str | None = None
        if key is None:
            name = figure.field if figure.field in attrs and not turn else None
        elif len(found := alike.get(key, [])) == asked[figure.document_id, key]:
            name = event_name(found[turn].seq)
        if name is None:
            faults.append(n)
            continue
        gave.setdefault(figure.document_id, []).append(Gave(what=name, top=figure.top, height=figure.height))
    if faults:
        listed = ", ".join(str(n) for n in faults[:MOST_NAMED]) + (" ..." if len(faults) > MOST_NAMED else "")
        msg = f"{len(faults)} of {len(figures)} match no figure on record, or more than one: entries {listed}"
        raise KeepRefusedError(msg)
    return {document_id: tuple(of) for document_id, of in gave.items()}


async def link_sources(
    ports: KeepPorts, *, portfolio_id: str, record_id: str, figures: Sequence[SourceFigure], hand: bool
) -> Linked:
    """Match every figure, check every file is kept with the record, then write the links as the system. A
    `KeepRefusedError` before anything is written."""
    household = await ports.household.get(portfolio_id)
    if household is None:
        msg = f"household {portfolio_id} is not here: seed it first"
        raise KeepRefusedError(msg)
    if household.seeded_from is not SeededFrom.HOUSEHOLD_V5 and not hand:
        msg = "this household is the owner's: its files are linked only by his own hand (stack.sh link --owner)"
        raise KeepRefusedError(msg)
    state = await ports.records.state(portfolio_id, record_id)
    if state is None:
        msg = f"household {portfolio_id} has no record {record_id}"
        raise KeepRefusedError(msg)
    gave = match_sources(figures, entries(await ports.records.events(portfolio_id, record_id)), state.attrs)
    kept = {link.document_id for link in await ports.documents.of_record(portfolio_id, record_id)}
    if missing := [document_id for document_id in gave if document_id not in kept]:
        msg = f"{len(missing)} of the files are not kept with record {record_id}: {', '.join(missing[:MOST_NAMED])}"
        raise KeepRefusedError(msg)
    who = SystemActor(portfolio_id=portfolio_id)
    new = 0
    for document_id, of in gave.items():
        _, added = await ports.service.link_source(who, record_id=record_id, document_id=document_id, gave=of)
        new += added
    return Linked(figures=len(figures), files=len(gave), new=new)

"""Made-up pensions, the picked board's (MA-471; docs/design/app-v1, Web v5 · A pension 1a, whose monthly values are
`docs/design/reviews/MA-471/figures.py`'s, each as a whole amount), written through the real write service into the
fakes. No name, number or figure here is anyone's.

Each is recorded the way a real one is: opened on its newest value's day with that value, and only then given its older
values and what was paid in, every one of them dated before the opening."""

import asyncio
import dataclasses
import hashlib
from collections.abc import Mapping, Sequence
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from mypaisa_agent.api.container import Container
from mypaisa_agent.domain.documents import Document, DocumentKind, DocumentLink, Mime, document_id_for
from mypaisa_agent.domain.kinds import DraftValue, EventType
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.records import EventDraft, EventSource, OpeningDraft, Owner, RecordDraft
from mypaisa_agent.domain.sources import Gave, SourceLink, event_name
from mypaisa_agent.wealth.deposits import months_before
from mypaisa_agent.wealth.ledger import entries
from tests.accounts import AKASH, Accounts, money
from tests.fakes import FakeDocuments, TickingClock
from tests.golden.seeded import container
from tests.seedkit import PORTFOLIO

NOW = datetime(2026, 12, 23, 9, 0, tzinfo=UTC)
TODAY = date(2026, 12, 23)
READ_OFF = "Read off the graph in the provider\u2019s app"
MONTHLY = (
    "3240 3448 3650 3874 3966 4078 4179 4253 4349 4418 4582 4724 4866 5132 5426 5678 5923 6198 6500 6762 7012 "
    "7311 7467 7694 7869 8226 8585 8970 9366 9697 10079 10380 10649 10942 11220 11499 11800 12212 12593 12961 "
    "12921 12862 12780 13292 13799 14241 14750 15260 15843 16348 16773 17342 17650 18022 18470 18967 19547 20031 "
    "20371 20737 21056"
)
RUPEES = (
    "212000 219143 226559 234850 236369 237960 239710 240032 241132 242494 248008 251778 256041 264531 274990 "
    "285285 293178 303868 314656 323959 333220 341033 345629 351974 356665 369682 383109 395958 408702 421535 "
    "436245 446150 456661 466613 479208 490971 501972 518228 534757 550743 548905 544944 540598 556292 571007 "
    "589887 607162 627432 645241 664628 683621 697139 708878 725647 739428 763525 783697 801647 813464 826550 "
    "835512"
)
# What the app's own tabs give: 5, 3 and 1 years back, 3 months back, and now.
FOUR_TOTALS = (
    "2021-12-23..2023-12-23:4980 2023-12-23..2025-12-23:5700 2025-12-23..2026-09-23:2340 2026-09-23..2026-12-23:780"
)
FOUR_IN_RUPEES = (
    "2021-12-23..2023-12-23:150000 2023-12-23..2025-12-23:174000 2025-12-23..2026-09-23:72000 "
    "2026-09-23..2026-12-23:24000"
)


def monthly(amounts: str, last: date = TODAY) -> str:
    """Values on the same day of each month up to `last`, as `day:amount`."""
    held = amounts.split()
    return " ".join(f"{months_before(last, len(held) - 1 - i)}:{n}" for i, n in enumerate(held))


@dataclasses.dataclass(frozen=True)
class Pot:
    """A pension: its values as `day:amount`, oldest first, and what was paid in as `day:amount`, or
    `since..day:amount` for a total between two days; an amount below nothing was taken out. All but the newest value
    are read off a picture when `read_off`."""

    values: str
    paid: str = ""
    kind: str = "workplace_pension"
    owner: str = "akash"
    ccy: Currency = "GBP"
    country: str = "GB"
    attrs: Mapping[str, DraftValue] = dataclasses.field(default_factory=dict[str, DraftValue])
    read_off: bool = False
    owners: tuple[Owner, ...] | None = None
    version: int | None = None


def valued(day: date | str, n: Decimal | str, ccy: Currency = "GBP", note: str | None = None) -> EventDraft:
    payload: dict[str, DraftValue] = {"value": money(n, ccy)}
    if note is not None:
        payload["note"] = note
    return EventDraft(
        type=EventType.VALUATION,
        effective_date=date.fromisoformat(day) if isinstance(day, str) else day,
        payload=payload,
    )


def paid_in(days: str, n: str, ccy: Currency = "GBP") -> EventDraft:
    """What was paid in on a day, or between two as `since..day`; below nothing, taken out."""
    since, _, day = days.rpartition("..")
    payload: dict[str, DraftValue] = {"amount": money(abs(Decimal(n)), ccy)}
    if since:
        payload["since"] = since
    return EventDraft(
        type=EventType.CONTRIBUTION if Decimal(n) > 0 else EventType.WITHDRAWAL,
        effective_date=date.fromisoformat(day),
        payload=payload,
    )


def drafts(pot: Pot) -> tuple[RecordDraft, list[EventDraft]]:
    held = [item.split(":") for item in pot.values.split()]
    day, value = held[-1]
    draft = RecordDraft(
        kind=pot.kind,
        kind_version=pot.version,
        for_member=pot.owner,
        owners=pot.owners,
        country=pot.country,
        ccy=pot.ccy,
        attrs={"name": "A workplace pension", "unlocks_at": 57, **pot.attrs},
        opening=OpeningDraft(effective_date=date.fromisoformat(day), value=money(value, pot.ccy)),
    )
    note = READ_OFF if pot.read_off else None
    return draft, [
        *(valued(d, n, pot.ccy, note) for d, n in held[:-1]),
        *(paid_in(d, n, pot.ccy) for d, n in (item.split(":") for item in pot.paid.split())),
    ]


def pensions(pots: Mapping[str, Pot], now: datetime = NOW) -> Accounts:
    """A household holding `pots`, by their ids, on `now`."""
    held = Accounts({}, clock=TickingClock(now))

    async def write() -> None:
        for record_id, pot in pots.items():
            held.ids.expect(record_id)
            await held.writes.register(AKASH, drafts(pot)[0], f"open:{record_id}")

    asyncio.run(write())
    for record_id, pot in pots.items():
        held.add(record_id, *drafts(pot)[1])
    held.clock = TickingClock(now)
    return held


# ---------- the board's ----------

GREW = Pot(
    values=monthly(MONTHLY),
    paid=FOUR_TOTALS,
    read_off=True,
    attrs={
        "name": "Northgate workplace pension",
        "account_number": "NG 4410 2278",
        "held_with": "Northgate",
        "employer": "Willow Bakery",
        "fund": "Global Growth Fund",
        "charge_pct": Decimal("0.35"),
        "projected_income": money("5200"),
    },
)
LINE = dataclasses.replace(GREW, paid="")
# MA-474's board: a provider that also gives a start date, a last pay-in with no day, and a forecast for another age.
FORECAST = dataclasses.replace(
    GREW,
    attrs={
        "name": "Northgate workplace pension",
        "account_number": "NG 4410 2278",
        "held_with": "Northgate",
        "started": "2016-05-16",
        "last_paid": money("1035"),
        "forecast_age": 67,
        "forecast_pot": money("61250"),
        "forecast_income": money("3940"),
    },
)
FIVE_ONLY = Pot(
    values=(
        "2021-12-23:3240 2022-05-12:8900 2022-09-30:9150 2023-02-17:9480 2023-07-08:9900 2023-11-25:10120 "
        "2024-04-14:10980 2024-09-01:11420 2025-01-20:12260 2025-06-09:12180 2025-10-28:13740 2026-03-17:15060 "
        "2026-08-05:17980 2026-12-23:21056"
    ),
    paid="2021-12-23..2026-12-23:13800",
    read_off=True,
    attrs={"name": "Elm workplace pension", "held_with": "Elm"},
)
FELL = Pot(
    values=(
        "2024-10-24:8000 2025-01-24:9180 2025-04-24:8740 2025-07-24:9660 2025-10-24:9410 2026-01-24:9980 "
        "2026-04-24:9320 2026-07-24:9050 2026-10-24:8900"
    ),
    paid="2024-11-04:1000 2025-06-02:1000 2025-12-01:1000 2026-03-02:-450",  # listed from within a month of the first
    kind="sipp",
    owner="mashu",
    attrs={
        "name": "Fern SIPP",
        "account_number": "9000 1234 5678",
        "held_with": "Fern",
        "fund": "Small Companies Fund",
    },
)
ONE = Pot(
    values="2026-12-23:48200",
    owner="mashu",
    attrs={"name": "Harbour pension", "account_number": "HB-77120-4", "held_with": "Harbour"},
)
INCOME = Pot(
    values="2026-12-23:0",
    owner="mashu",
    attrs={
        "name": "Riverside Council pension",
        "account_number": "RC 208 114",
        "held_with": "Riverside Council",
        "unlocks_at": 65,
        "income_year": money("6480"),
        "lump_sum": money("19440"),
    },
)
NPS = Pot(
    values=monthly(RUPEES),
    paid=FOUR_IN_RUPEES,
    kind="nps",
    owner="mashu",
    ccy="INR",
    country="IN",
    read_off=True,
    attrs={
        "name": "NPS",
        "account_number": "110022003300",
        "held_with": "Lotus Pension Fund",
        "unlocks_at": 60,
    },
)
BOARD: dict[str, Pot] = {
    "grew": GREW,
    "line": LINE,
    "five_only": FIVE_ONLY,
    "fell": FELL,
    "one": ONE,
    "income": INCOME,
    "nps": NPS,
    "forecast": FORECAST,
}


# ---------- the files that gave them ----------


def keep(held: Accounts, record_id: str, name: str, gave: Sequence[Gave], sent_at: datetime | None = None) -> str:
    """A picture kept with a record, and which of its figures it gave; its id."""
    at = sent_at or NOW - timedelta(hours=1)
    sha = hashlib.sha256(name.encode()).hexdigest()
    document_id = document_id_for("akash", sha)
    doc = Document(
        document_id=document_id,
        sent_by="akash",
        original_name=f"{name}.png",
        mime=Mime.PNG,
        size=1_200_000,
        sha256=sha,
        s3_key=f"household/akash/{at:%Y/%m}/{document_id}",
        sent_at=at,
        via=EventSource.MIGRATION,
        kind=DocumentKind.PHOTO,
        caption=name,
    )
    household = held.store.of(PORTFOLIO)
    household.documents[document_id] = doc
    household.links[record_id, document_id] = DocumentLink.of(doc, record_id)
    if gave:
        source = SourceLink.of(record_id, document_id, at + timedelta(minutes=30), tuple(gave))
        household.sources[source.source_id] = source
    return document_id


def on_the_graph(held: Accounts, record_id: str) -> list[Gave]:
    """Every value read off the line of a graph, and every payment, each where the picture shows it."""
    _, figures = held.read()
    standing = entries(figures.history[record_id])
    newest = max(e.day for e in standing if e.is_balance)
    line = {"top": Decimal("0.32"), "height": Decimal("0.3")}
    return [
        *(Gave(what=event_name(e.seq), **line) for e in standing if e.is_balance and e.day < newest),
        *(
            Gave(what=event_name(e.seq), top=Decimal("0.68") + Decimal("0.03") * i, height=Decimal("0.03"))
            for i, e in enumerate(e for e in standing if not e.is_balance)
        ),
    ]


def the_value(held: Accounts, record_id: str) -> Gave:
    _, figures = held.read()
    newest = max((e for e in entries(figures.history[record_id]) if e.is_balance), key=lambda e: e.day)
    return Gave(what=event_name(newest.seq), top=Decimal("0.14"), height=Decimal("0.05"))


def board(*ids: str) -> Accounts:
    """The board's pensions, all of them or `ids`, each with the picture that gave its figures where one did."""
    held = pensions({i: pot for i, pot in BOARD.items() if not ids or i in ids})
    if not ids or "grew" in ids:
        number = Gave(what="account_number", top=Decimal("0.08"), height=Decimal("0.03"))
        keep(held, "grew", "The graph in the app", [the_value(held, "grew"), number, *on_the_graph(held, "grew")])
    if not ids or "forecast" in ids:
        gave = [Gave(what=f) for f in ("account_number", "started", "forecast_age", "forecast_pot", "forecast_income")]
        keep(
            held,
            "forecast",
            "The forecast in the app",
            [the_value(held, "forecast"), *gave, *on_the_graph(held, "forecast")],
        )
    if not ids or "one" in ids:
        keep(held, "one", "A yearly statement", [the_value(held, "one"), Gave(what="held_with")])
    if not ids or "income" in ids:
        keep(held, "income", "A benefit statement", [Gave(what="income_year"), Gave(what="lump_sum")])
    return held


def served(held: Accounts) -> Container:
    """The api's parts over the household, its kept files with them."""
    return dataclasses.replace(container(held.store, held.clock), documents=FakeDocuments(held.store))

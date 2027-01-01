"""A household as a viewer is let in to it (MA-396), and the same one owning more, to prove that nothing a viewer is
sent tells the two apart (lesson 71 of `.claude/rules/independent-review.md`: looking for amounts alone passes).

`worlds` are the households the goldens are written from, and one with an open and a closed record of every kind of
asset there is, every field of each filled in and every word anyone could have typed holding an amount.

`sharing` opens the members' detail to a viewer. `scaled` is the same household with every amount of its assets
multiplied, wherever the record keeps one: its figure, its attributes, its dated events, its price and the parts inside
it. Its debts stay as they are, for Debts tells a viewer every one of them. With `only`, some of the assets are worth
more and the rest are not, which moves a share of one hidden amount in another. The people and figures are whatever the
household handed in holds, and every one of those is made up."""

import asyncio
import copy
from collections.abc import Collection, Iterator, Mapping
from dataclasses import dataclass, replace
from datetime import date
from decimal import Decimal
from functools import cache
from typing import cast

from fastapi import FastAPI
from fastapi.testclient import TestClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.inside import Part, inside_text, read_inside
from mypaisa_agent.domain.kinds import AttrValue, DraftValue, EventType, FieldSpec, FieldType, KindSpec, Side
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.records import EventDraft, OpeningDraft, RecordDraft, RecordState, RecordStatus
from mypaisa_agent.domain.sources import Gave
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.wealth.deposits import deposit_value
from mypaisa_agent.wealth.rounding import js_round
from tests import home_page, pensions
from tests.accounts import AKASH, Accounts, account, money, paid
from tests.fakes import FakeDocuments, FakeStore, TickingClock
from tests.golden.seeded import container, seeded, with_viewer
from tests.seedkit import PORTFOLIO

type Json = object
type Doc = dict[str, Json]

PER_UNIT = frozenset({"price", "nav", "avg_cost"})
UNITS = frozenset({"units", "units_held"})
INSIDE = "inside"
GUEST = "guest"
# What someone could type in any field of words: an amount with its sign, one without, and a number of units.
SAID = "worth £98,765 or 7.5 lakh, paid 4321 for 87.125 units"


@dataclass(frozen=True)
class World:
    """A household and the clock its reads go by."""

    name: str
    store: FakeStore
    clock: TickingClock

    def app(self) -> FastAPI:
        """The shipped app over the household, its kept files with it."""
        held = replace(container(self.store, self.clock), documents=FakeDocuments(self.store))
        return create_app(Settings(environment="local", version="0.0.0-test"), held)

    def assets(self) -> list[str]:
        """Every asset's id, the closed ones among them, a deleted one not."""
        held = self.store.of(PORTFOLIO)
        sides = {(s.kind, s.version): s.side for s in held.kinds.values()}
        return sorted(
            r.record_id
            for r in held.records.values()
            if sides[r.kind, r.kind_version] is not Side.DEBT
            and held.states[r.record_id].status is not RecordStatus.DELETED
        )


def sharing(world: World, *who: str) -> World:
    """The household with the detail of `who` shared, or of every member who is no viewer when none is named."""
    store = copy.deepcopy(world.store)
    members = store.of(PORTFOLIO).members
    for member_id, member in members.items():
        shares = member.role is not Role.VIEWER and (not who or member_id in who)
        members[member_id] = member.model_copy(update={"share_detail": shares})
    return World(world.name, store, copy.deepcopy(world.clock))


def scaled(
    world: World, money: Decimal | int = 3, units: Decimal | int = 1, *, only: Collection[str] | None = None
) -> World:
    """The household with every amount of its assets, or of `only` some of them, times `money` and every number of units
    times `units`; a price follows, so that units at their price are still the amount."""
    by, of = Decimal(money), Decimal(units)
    store = copy.deepcopy(world.store)
    held = store.of(PORTFOLIO)

    def value(name: str, v: AttrValue) -> AttrValue:
        if isinstance(v, Money):
            return Money(amount=v.amount * by, currency=v.currency)
        if isinstance(v, Decimal) and name in PER_UNIT:
            return v * by / of
        if isinstance(v, Decimal) and name in UNITS:
            return v * of
        if isinstance(v, str) and name == INSIDE:
            return inside_text(
                [
                    Part(p.name, None if p.value is None else p.value * by, None if p.units is None else p.units * of)
                    for p in read_inside(v)
                ]
            )
        return v

    def values(attrs: Mapping[str, AttrValue]) -> dict[str, AttrValue]:
        return {name: value(name, v) for name, v in attrs.items()}

    for record_id in World(world.name, store, world.clock).assets() if only is None else only:
        record, state = held.records[record_id], held.states[record_id]
        held.records[record_id] = record.model_copy(update={"attrs": values(record.attrs)})
        worth = Money(amount=state.value.amount * by, currency=state.value.currency)
        more = state.model_copy(update={"value": worth, "attrs": values(state.attrs)})
        held.states[record_id] = still_on_its_terms(state, more)
        held.events[record_id] = [
            e.model_copy(update={"payload": values(e.payload)}) for e in held.events.get(record_id, [])
        ]
    return World(world.name, store, copy.deepcopy(world.clock))


def by_its_terms(held: RecordState, day: str) -> Money | None:
    """What a deposit that compounds each quarter comes to on `day`; None when its terms are not on record."""
    principal, rate = held.attrs.get("principal"), held.attrs.get("rate")
    opened, matures = held.attrs.get("opened"), held.attrs.get("maturity_date")
    if not (isinstance(principal, Money) and isinstance(rate, Decimal) and opened and matures):
        return None
    amount = deposit_value(principal.amount, rate / 100, str(opened), str(matures), day)
    return Money(amount=amount, currency=principal.currency)


def still_on_its_terms(was: RecordState, now: RecordState) -> RecordState:
    """A deposit whose maturity value its terms prove to the rupee is proved by them still: that value is worked out
    again, for three times one kept to the paisa may round to the next rupee."""
    said, day = was.attrs.get("at_maturity"), str(was.attrs.get("maturity_date"))
    before, after = by_its_terms(was, day), by_its_terms(now, day)
    if not isinstance(said, Money) or before is None or js_round(before.amount) != js_round(said.amount):
        return now
    return now.model_copy(update={"attrs": {**now.attrs, "at_maturity": after}})


def get(client: TestClient, path: str, **params: str) -> Doc:
    response = client.get(path, params=params)
    assert response.status_code == 200, f"{path} {params}: {response.text}"
    return cast("Doc", response.json())


def leaves(value: Json, path: str = "$") -> Iterator[tuple[str, Json]]:
    """Every value that holds no other, with where it sits, and every empty list or object."""
    if isinstance(value, dict) and value:
        for name, inner in cast("Doc", value).items():
            yield from leaves(inner, f"{path}.{name}")
    elif isinstance(value, list) and value:
        for i, inner in enumerate(cast("list[Json]", value)):
            yield from leaves(inner, f"{path}[{i}]")
    else:
        yield path, value


def moved(before: Json, after: Json, apart: float = 0) -> dict[str, tuple[Json, Json]]:
    """Every value that is not the same in the two documents, with where it sits: one in only one of them, a word, or a
    number further apart than `apart`."""
    then, now = dict(leaves(before)), dict(leaves(after))
    out: dict[str, tuple[Json, Json]] = {}
    for path in dict.fromkeys((*then, *now)):
        a, b = then.get(path), now.get(path)
        if isinstance(a, float | int) and isinstance(b, float | int) and abs(a - b) <= apart:
            continue
        if a != b:
            out[path] = (a, b)
    return out


# ---------- the households ----------


def v5() -> World:
    """household-v5 with a viewer. The file rounds its State Bank deposit to the whole rupee; here it is what its terms
    come to, for three times a rounded figure is a rupee away from what three times the terms come to."""
    store, clock = seeded()
    with_viewer(store, GUEST)
    states = store.of(PORTFOLIO).states
    held = states["sbi_fd"]
    exact = by_its_terms(held, "2026-12-02")
    assert exact is not None
    assert abs(exact.amount - held.value.amount) < 1
    states["sbi_fd"] = held.model_copy(update={"value": exact})
    return World("v5", store, clock)


def filled(field: FieldSpec, ccy: Currency, n: int) -> DraftValue:
    """A made-up value for a kind's field: every amount its own, and every text one with an amount in it."""
    amount = Decimal(10_000 + 137 * n) + Decimal("0.25")
    began = field.name in {"opened", "started", "bought_on", "valued"}
    words = {
        "name": "A made-up record",
        "compounding": "quarterly",
        "on_maturity": "ask",
        "account_number": "112233445566",
        "form": "villa",  # one of a home's four words, which is all its record takes (MA-503)
    }
    made: dict[FieldType, DraftValue] = {
        FieldType.MONEY: money(amount, ccy),
        FieldType.RATE: Decimal("6.25"),
        FieldType.INT: Decimal(60 if "age" in field.name or field.name == "unlocks_at" else 12),
        FieldType.DECIMAL: Decimal("125.50") if field.name in PER_UNIT else Decimal("87.125"),
        FieldType.BOOL: True,
        FieldType.MONTH: "2029-03",
        FieldType.DATE: "2024-03-15" if began else "2031-03-15",
        FieldType.INSIDE: inside_text([Part("Made-up fund", amount, Decimal(12)), Part("Cash", Decimal(150), None)]),
        FieldType.TEXT: words.get(field.name, SAID),
    }
    return made[field.type]


def every_kind() -> World:
    """An open record and a closed one of every kind of asset, in rupees and in pounds, most of them another member's,
    one read from a kept file, and a deposit with over a thousand days to go that comes to what its terms do."""
    held = Accounts({})
    latest: dict[str, KindSpec] = {s.kind: s for s in load_catalogue() if s.side is not Side.DEBT}

    async def write() -> None:
        for n, spec in enumerate(latest.values()):
            ccy: Currency = "INR" if spec.grouping.country == "IN" or n % 2 else "GBP"
            country = "IN" if ccy == "INR" else "GB"
            for status in ("open", "closed"):
                record_id = f"{spec.kind}_{status}"
                attrs = {f.name: filled(f, ccy, n * 40 + i) for i, f in enumerate(spec.fields)}
                held.ids.expect(record_id)
                draft = RecordDraft(
                    kind=spec.kind,
                    for_member="mashu" if n % 3 else "akash",
                    country=country,
                    ccy=ccy,
                    attrs=attrs,
                    opening=OpeningDraft(effective_date=date(2024, 3, 15), value=money(Decimal(20_000 + n * 311), ccy)),
                )
                await held.writes.register(AKASH, draft, f"open:{record_id}")
                if status == "closed":
                    over = EventDraft(
                        type=EventType.CLOSURE, effective_date=date(2026, 6, 1), payload={"status": "closed"}
                    )
                    await held.writes.append_event(AKASH, record_id, over, 1, f"close:{record_id}")

    asyncio.run(write())
    receipt = pensions.keep(held, "mis_open", "A receipt", [Gave(what="principal"), Gave(what="rate")])
    states = held.store.of(PORTFOLIO).states
    read = states["mis_open"]
    states["mis_open"] = read.model_copy(update={"attrs": {**read.attrs, "details_from": receipt}})
    long = states["fixed_deposit_open"]
    exact = by_its_terms(long, str(long.attrs["maturity_date"]))
    assert exact is not None
    states["fixed_deposit_open"] = long.model_copy(update={"attrs": {**long.attrs, "at_maturity": exact}})
    return World("every kind", held.store, held.clock)


def with_fees() -> World:
    x = account("2026-06-30:2400 2026-12-21:2585.40", "2026-01-05:2500 2026-07-01:500.25 2026-08-03:-200")
    held = Accounts({"x": x}).add("x", paid("2026-09-01", "-12.35", note="Fee for the quarter"))
    return World("fees", held.store, held.clock)


@cache
def worlds() -> dict[str, World]:
    """Every household a golden document is written from, and `every_kind`, each with its non-viewers' detail shared.
    Read-only: a test that changes one copies it first (`sharing`, `scaled`)."""
    accounts, pots, home = Accounts(), pensions.board(), home_page.board()
    held = [
        v5(),
        every_kind(),
        with_fees(),
        World("accounts", accounts.store, accounts.clock),
        World("pensions", pots.store, pots.clock),
        World("home board", home.store, home.clock),
    ]
    return {w.name: sharing(w) for w in held}

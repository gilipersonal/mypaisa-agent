"""MA-388 against AWS's own DynamoDB Local: the reads Home makes and the rates the seed writes, each one Query in the
household's partition and never a Scan. A day's rates are one `FX#<day>` item, written once through the write service
with its audit row, read back exactly, the newest day first; every kind version and every record's view are each read
in one paged Query, with nothing else from the partition. Each test makes a table of its own and drops it."""

from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import cast

import pytest

from mypaisa_agent.core.errors import ConflictError, DuplicateIdempotencyKeyError
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.errors import InvalidKeyError
from mypaisa_agent.registry.records import DynamoKinds, DynamoRates, DynamoRecords, DynamoUnitOfWork
from mypaisa_agent.registry.serde import from_attributes
from mypaisa_agent.repositories.records import Change
from tests.household import ARUN, DAY0, KINDS, MEERA, PID, as_principal, deposit_draft, savings_draft, valuation
from tests.integration.test_records import Recording, Stack, audit_rows, partition, sk, stack

pytestmark = pytest.mark.anyio

__all__ = ["stack"]  # the records tests' own table fixture, made and dropped per test

SYSTEM = SystemActor(portfolio_id=PID)
RATES = DayRates(
    day=date(2026, 12, 1),
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
    source="made-up rates for a test",
    prices_close=date(2026, 12, 1),
)


@dataclass
class Rates:
    stack: Stack
    rates: DynamoRates

    @property
    def client(self) -> Recording:
        return self.stack.client


@pytest.fixture
def rates(stack: Stack) -> Rates:
    return Rates(stack, DynamoRates(stack.table))


def queries_since(client: Recording, before: int) -> list[dict[str, object]]:
    return [kwargs for name, kwargs in client.calls[before:] if name == "query"]


def assert_no_scan(client: Recording) -> None:
    assert not [name for name, _ in client.calls if name == "scan"]


# ---------- the key ----------


def test_ma388_a_days_rates_are_keyed_by_the_iso_day() -> None:
    assert keys.fx_sk(date(2026, 12, 1)) == "FX#2026-12-01"
    assert keys.fx_sk(date(987, 1, 2)) == "FX#0987-01-02", "the year padded, so key order is day order"
    with pytest.raises(InvalidKeyError, match="a key's day is a date"):
        keys.fx_sk(cast("date", datetime(2026, 12, 1, 9, 0)))  # noqa: DTZ001 - a datetime is refused before its zone


def test_ma388_no_other_key_begins_with_f() -> None:
    """`begins_with(sk, "FX#")` reads the rates and nothing else: no other prefix the table holds starts with F."""
    prefixes = [v for name, v in vars(keys).items() if name.isupper() and isinstance(v, str) and len(v) > 1]
    assert keys.FX in prefixes
    assert [p for p in prefixes if p.startswith("F")] == [keys.FX]


# ---------- the rates ----------


async def test_ma388_a_days_rates_are_one_item_with_their_audit_row_and_read_back_exactly(rates: Rates) -> None:
    s = rates.stack
    assert await rates.rates.latest(PID) is None
    before = len(audit_rows(await partition(s)))
    s.clock.tick()
    await s.writes.set_rates(SYSTEM, RATES, "seed:rates:2026-12-01")
    read = await rates.rates.latest(PID)
    assert read == RATES
    assert read is not None
    assert [str(read.per_pound[c]) for c in ("GBP", "INR", "USD", "EUR")] == ["1", "110.18", "1.2485", "1.17"]
    items = await partition(s)
    (item,) = [i for i in items if sk(i).startswith(keys.FX)]
    assert sk(item) == "FX#2026-12-01"
    assert item["schema_version"] == {"N": "1"}
    stored = from_attributes(item)
    assert stored["per_pound"] == {"GBP": 1, "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")}
    assert (stored["day"], stored["prices_close"]) == ("2026-12-01", "2026-12-01")
    assert item["per_pound"].get("M", {})["EUR"].get("N") == "1.17", "a rate is stored as a number, never as text"
    rows = audit_rows(items)
    assert len(rows) == before + 1
    row = rows[-1]
    assert (row["actor"], row["via"], row["action"], row["entity"], row["entity_id"]) == (
        "system:migration",
        "migration",
        "create",
        "rates",
        "2026-12-01",
    )
    after = cast("dict[str, object]", row["after"])
    assert (after["INR"], after["USD"], after["EUR"], after["prices_close"]) == (
        "110.18",
        "1.2485",
        "1.17",
        "2026-12-01",
    )
    writes = [c for c in s.client.calls if c[0] == "transact_write_items"]
    assert len(cast("list[object]", writes[-1][1]["TransactItems"])) == 4, "the rates, the key, the row and the head"
    assert_no_scan(s.client)


async def test_ma388_a_days_rates_are_written_once(rates: Rates) -> None:
    s = rates.stack
    s.clock.tick()
    await s.writes.set_rates(SYSTEM, RATES, "seed:rates:2026-12-01")
    before = len(audit_rows(await partition(s)))
    s.clock.tick()
    euro = {**RATES.per_pound, "EUR": Decimal("1.18")}
    with pytest.raises(ConflictError):
        await s.writes.set_rates(SYSTEM, RATES.model_copy(update={"per_pound": euro}), "seed:rates:again")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await s.writes.set_rates(SYSTEM, RATES, "seed:rates:2026-12-01")
    s.clock.tick()
    with pytest.raises(ConflictError):  # the unit of work's own condition, whatever the service says
        await DynamoUnitOfWork(s.table).put_rates(
            PID,
            RATES,
            AuditEvent(
                actor="system:migration",
                via=EventSource.MIGRATION,
                action=AuditAction.CREATE,
                entity=AuditEntity.RATES,
                entity_id="2026-12-01",
            ),
            Change(idempotency_key="seed:rates:raw", request_hash="h" * 64, at=s.clock.now(), result={}),
        )
    assert await rates.rates.latest(PID) == RATES
    assert len(audit_rows(await partition(s))) == before


async def test_ma388_the_newest_day_is_one_query_newest_first_limit_one(rates: Rates) -> None:
    s = rates.stack
    for day in (date(2026, 11, 30), date(2026, 12, 2), date(2026, 12, 1)):
        s.clock.tick()
        await s.writes.set_rates(SYSTEM, RATES.model_copy(update={"day": day}), f"seed:rates:{day.isoformat()}")
    before = len(s.client.calls)
    newest = await rates.rates.latest(PID)
    assert newest is not None
    assert newest.day == date(2026, 12, 2)
    (query,) = queries_since(s.client, before)
    assert query["KeyConditionExpression"] == "#pk = :pk AND begins_with(#sk, :prefix)"
    values = cast("dict[str, object]", query["ExpressionAttributeValues"])
    assert values[":prefix"] == {"S": "FX#"}
    assert (query["Limit"], query["ScanIndexForward"], query["ConsistentRead"]) == (1, False, True)
    assert len(s.client.calls) == before + 1
    assert_no_scan(s.client)


async def test_ma388_another_households_rates_are_never_read(rates: Rates) -> None:
    s = rates.stack
    s.clock.tick()
    await s.writes.set_rates(SystemActor(portfolio_id="elsewhere"), RATES, "seed:rates:2026-12-01")
    assert await rates.rates.latest(PID) is None
    assert await rates.rates.latest("elsewhere") == RATES


# ---------- every kind version, and every record's view ----------


async def test_ma388_every_kind_version_is_one_paged_query_in_key_order(rates: Rates) -> None:
    s = rates.stack
    kinds = DynamoKinds(s.table)
    newer = KINDS[0].model_copy(update={"version": 2})
    s.clock.tick()
    await s.writes.define_kind(as_principal(ARUN), newer, "kind-newer")
    s.clock.tick()
    await s.writes.register(as_principal(ARUN), savings_draft(), "reg-1")
    before = len(s.client.calls)
    every = await kinds.all(PID)
    expected = sorted([*KINDS, newer], key=lambda k: keys.kind_sk(k.kind, k.version))
    assert every == expected
    (query,) = queries_since(s.client, before)
    values = cast("dict[str, object]", query["ExpressionAttributeValues"])
    assert values[":prefix"] == {"S": "KIND#"}
    assert query["ConsistentRead"] is True
    assert await kinds.all("elsewhere") == []
    assert_no_scan(s.client)


async def test_ma388_every_records_view_is_one_paged_query_holding_only_views(rates: Rates) -> None:
    s = rates.stack
    records = DynamoRecords(s.table)
    assert await records.states(PID) == []
    s.clock.tick()
    first = await s.writes.register(as_principal(ARUN), deposit_draft(MEERA), "reg-1")
    s.clock.tick()
    second = await s.writes.register(as_principal(ARUN), savings_draft(), "reg-2")
    s.clock.tick()
    moved = await s.writes.append_event(
        as_principal(ARUN), second.record.record_id, valuation("2100.00", DAY0), 1, "val-1"
    )
    before = len(s.client.calls)
    states = await records.states(PID)
    assert states == sorted([first.state, moved.state], key=lambda v: keys.view_sk(v.record_id))
    assert {v.record_id: v.seq for v in states} == {first.record.record_id: 1, second.record.record_id: 2}
    (query,) = queries_since(s.client, before)
    values = cast("dict[str, object]", query["ExpressionAttributeValues"])
    assert values[":prefix"] == {"S": "VIEW#RECORD#"}
    assert_no_scan(s.client)

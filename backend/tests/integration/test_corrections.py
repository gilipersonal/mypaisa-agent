"""MA-459 (docs/backend/investments-design.md §9.2, test 23) against AWS's own DynamoDB Local (MA-387): corrections
racing on the real table, where only a transaction's conditions can tell two sends of one Save apart. Each test makes a
table of its own and drops it. Every figure is made up."""

import asyncio
import os
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import date
from typing import TYPE_CHECKING

import boto3
import pytest
from botocore.exceptions import EndpointConnectionError

from local import aws, config
from mypaisa_agent.core.errors import FigureMovedError, MyPaisaError
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.records import EventDraft, OpeningDraft, RecordDraft
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.records import DynamoKinds, DynamoMembers, DynamoRecords, DynamoUnitOfWork
from mypaisa_agent.registry.serde import from_attributes, to_item
from mypaisa_agent.registry.uow import GENESIS
from mypaisa_agent.seed.catalogue import load_catalogue, newest
from mypaisa_agent.services.corrections import Correction, CorrectionService, Kept
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.wealth.valuation import fold
from tests.fakes import CountingIds, FixedClock
from tests.household import ARUN, HOUSEHOLD, PID, PRIYA, T0, as_principal, gbp
from tests.integration.scratch import scratch_table

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

pytestmark = pytest.mark.anyio

ENDPOINT = os.environ.get("MYPAISA_TEST_DYNAMODB_ENDPOINT", f"http://{config.HOST}:8000")
ACCOUNT = newest(load_catalogue())["investment_account"]
ROUNDS = 10  # a race is run this many times: one meeting proves little


@dataclass
class Stack:
    table: DynamoTable
    records: DynamoRecords
    service: CorrectionService
    account: str

    async def correct(self, asked: Correction, by: Member = ARUN) -> Kept | MyPaisaError:
        """The answer, or the refusal as a value, so a race's every outcome is held."""
        try:
            return await self.service.correct(as_principal(by), self.account, asked)
        except MyPaisaError as e:
            return e

    async def audit(self) -> list[dict[str, object]]:
        """The household's audit rows, in the order they were chained."""
        page = await self.table.query(keys.portfolio_pk(PID), sk_prefix=keys.AUDIT, consistent_read=True)
        assert page.last_evaluated_key is None
        return sorted((dict(from_attributes(i)) for i in page.items), key=lambda r: int(str(r["seq"])))


@pytest.fixture
async def stack() -> AsyncIterator[Stack]:
    raw: DynamoDBClient = boto3.client(  # pyright: ignore[reportUnknownMemberType]
        "dynamodb",
        endpoint_url=config.require_loopback(ENDPOINT),
        region_name=config.REGION,
        aws_access_key_id=aws.KEY,
        aws_secret_access_key=aws.KEY,
    )
    try:
        raw.list_tables(Limit=1)
    except EndpointConnectionError:
        pytest.fail(f"DynamoDB Local is not answering at {ENDPOINT}: start it with scripts/local/stack.sh up")
    name = f"mypaisa-test-{uuid.uuid4().hex[:12]}"
    scratch_table(raw, name)
    try:
        table, clock = DynamoTable(raw, name), FixedClock(T0)
        kinds, records, members, uow = (
            DynamoKinds(table),
            DynamoRecords(table),
            DynamoMembers(table),
            DynamoUnitOfWork(table),
        )
        writes = RecordWriteService(
            kinds=kinds, records=records, members=members, uow=uow, clock=clock, ids=CountingIds()
        )
        for member in HOUSEHOLD:
            k = keys.key(keys.portfolio_pk(PID), keys.member_sk(member.member_id))
            await table.put({**to_item(member, k), "schema_version": {"N": "1"}})
        who = as_principal(ARUN)
        await writes.define_kind(who, ACCOUNT, "kind")
        draft = RecordDraft(
            kind=ACCOUNT.kind,
            for_member="arun",
            country="GB",
            ccy="GBP",
            attrs={"name": "Made up ISA"},
            opening=OpeningDraft(effective_date=date(2026, 6, 1), value=gbp("1000")),
        )
        rid = (await writes.register(who, draft, "register")).record.record_id
        payment = EventDraft(
            type=EventType.CONTRIBUTION, effective_date=date(2025, 3, 4), payload={"amount": gbp("500")}
        )
        await writes.append_event(who, rid, payment, 1, "payment")
        service = CorrectionService(records=records, kinds=kinds, members=members, uow=uow, writes=writes, clock=clock)
        yield Stack(table, records, service, rid)
    finally:
        raw.delete_table(TableName=name)


def ask(field: str, value: str, seen: str) -> Correction:
    return Correction(field=field, value=value, seen=seen, request_id=str(uuid.uuid4()))


async def whole(s: Stack) -> None:
    """The view is the fold of the ledger, and the audit chain is unbroken."""
    events = await s.records.events(PID, s.account)
    assert [e.seq for e in events] == list(range(1, len(events) + 1))
    assert await s.records.state(PID, s.account) == fold(ACCOUNT, events)
    rows = await s.audit()
    assert [r["prev_hash"] for r in rows] == [GENESIS, *(r["hash"] for r in rows[:-1])]


async def test_ma459_one_save_sent_twice_at_once_makes_one_event_and_one_audit_row(stack: Stack) -> None:
    seen = "500"
    for n in range(ROUNDS):
        events, rows = len(await stack.records.events(PID, stack.account)), len(await stack.audit())
        value = f"5{n + 10}.37"
        asked = ask("event.2.amount", value, seen)
        both = await asyncio.gather(stack.correct(asked), stack.correct(asked))
        kept = [k for k in both if isinstance(k, Kept)]
        assert len(kept) == 2, both
        assert sorted(k.changed for k in kept) == [False, True]
        assert {k.version for k in kept} == {events + 1}
        assert len(await stack.records.events(PID, stack.account)) == events + 1
        assert len(await stack.audit()) == rows + 1
        seen = value
    await whole(stack)


async def test_ma459_the_same_save_sent_again_later_is_answered_and_writes_nothing(stack: Stack) -> None:
    asked = ask("value", "1012.37", "1000")
    first = await stack.correct(asked)
    rows = len(await stack.audit())
    again = await stack.correct(asked)
    assert isinstance(first, Kept)
    assert isinstance(again, Kept)
    assert (first.changed, again.changed, again.version) == (True, False, first.version)
    assert len(await stack.audit()) == rows
    await whole(stack)


async def test_ma459_two_doors_on_one_figure_at_once_save_one_and_refuse_the_other(stack: Stack) -> None:
    seen = "500"
    for n in range(ROUNDS):
        values = (f"6{n + 10}", f"7{n + 10}")
        both = await asyncio.gather(
            stack.correct(ask("event.2.amount", values[0], seen)),
            stack.correct(ask("event.2.amount", values[1], seen), PRIYA),
        )
        assert sum(isinstance(k, Kept) and k.changed for k in both) == 1, both
        assert sum(isinstance(k, FigureMovedError) for k in both) == 1, both
        seen = values[0] if isinstance(both[0], Kept) else values[1]
    await whole(stack)


async def test_ma459_two_doors_on_two_figures_at_once_both_save(stack: Stack) -> None:
    both = await asyncio.gather(
        stack.correct(ask("held_with", "Elm Invest", "")), stack.correct(ask("invested", "9000", ""), PRIYA)
    )
    assert all(isinstance(k, Kept) and k.changed for k in both), both
    state = await stack.records.state(PID, stack.account)
    assert state is not None
    assert (state.attrs["held_with"], state.attrs["invested"]) == ("Elm Invest", gbp("9000"))
    assert state.seq == 4
    await whole(stack)

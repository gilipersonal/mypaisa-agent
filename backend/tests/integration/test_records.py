"""MA-27, MA-33 against AWS's own DynamoDB Local (MA-387): the record adapters, the one write service and the reads,
end to end. Each test makes a table of its own and drops it; every call the table gets is recorded, so a test can
prove a question is one Query with its key condition, and that nothing is ever a Scan."""

import os
import uuid
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import Context, Decimal
from typing import TYPE_CHECKING, Any, cast

import boto3
import pytest
from botocore.exceptions import ClientError, EndpointConnectionError

from local import aws, config
from mypaisa_agent.core.errors import ConflictError, DuplicateIdempotencyKeyError, NotFoundError, OptimisticLockError
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import (
    EventType,
    FieldSpec,
    FieldType,
    Grouping,
    KindSpec,
    Liquidity,
    Side,
    ValuationMethod,
)
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import EventDraft, EventSource, OpeningDraft, RecordDraft
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable, Item
from mypaisa_agent.registry.errors import InvalidCursorError, SchemaVersionError
from mypaisa_agent.registry.pagination import CursorCodec
from mypaisa_agent.registry.records import (
    DynamoEventQueries,
    DynamoHousehold,
    DynamoKinds,
    DynamoMembers,
    DynamoRecords,
    DynamoUnitOfWork,
)
from mypaisa_agent.registry.serde import from_attributes, to_item
from mypaisa_agent.registry.uow import GENESIS, IDEMPOTENCY_RETENTION, chain_hash
from mypaisa_agent.repositories.records import Change
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.services.record_queries import RecordQueryService
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.wealth.valuation import fold
from tests.fakes import CountingIds, FakeRecords, FakeStore, FixedClock
from tests.household import (
    ARUN,
    DAY0,
    GUEST,
    HOUSEHOLD,
    KABIR,
    KINDS,
    MEERA,
    OTHER_PID,
    PID,
    PRIYA,
    T0,
    as_principal,
    correction,
    deposit_draft,
    gbp,
    joint,
    money,
    rate_change,
    savings_draft,
    txn,
    valuation,
)
from tests.integration.scratch import scratch_table
from tests.paging import EVER, events_of, questions, token_words, walk

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient
    from mypy_boto3_dynamodb.type_defs import AttributeValueTypeDef

pytestmark = pytest.mark.anyio

ENDPOINT = os.environ.get("MYPAISA_TEST_DYNAMODB_ENDPOINT", f"http://{config.HOST}:8000")
PK = keys.portfolio_pk(PID)


class Recording:
    """boto3's client, with every call it is asked to make written down first."""

    def __init__(self, client: DynamoDBClient) -> None:
        self._client = client
        self.calls: list[tuple[str, dict[str, Any]]] = []

    def __getattr__(self, name: str) -> Callable[..., Any]:
        method = cast("Callable[..., Any]", getattr(self._client, name))

        def call(**kwargs: Any) -> Any:
            self.calls.append((name, kwargs))
            return method(**kwargs)

        return call


@dataclass
class Stack:
    table: DynamoTable
    client: Recording
    clock: FixedClock
    writes: RecordWriteService
    reads: RecordQueryService
    records: DynamoRecords
    questions: DynamoEventQueries
    ids: dict[str, str] = field(default_factory=dict[str, str])


async def put_member(table: DynamoTable, portfolio_id: str, member: Member) -> None:
    """A member as the invite flow will write one (members' own writes come with their stories)."""
    k = keys.key(keys.portfolio_pk(portfolio_id), keys.member_sk(member.member_id))
    await table.put({**to_item(member, k), "schema_version": {"N": "1"}})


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
    client = Recording(raw)
    table = DynamoTable(cast("DynamoDBClient", client), name)
    clock = FixedClock(T0)
    kinds, records, members = DynamoKinds(table), DynamoRecords(table), DynamoMembers(table)
    questions = DynamoEventQueries(table, CursorCodec(b"c" * 32))
    writes = RecordWriteService(
        kinds=kinds, records=records, members=members, uow=DynamoUnitOfWork(table), clock=clock, ids=CountingIds()
    )
    reads = RecordQueryService(kinds=kinds, records=records, members=members, events=questions)
    for member in HOUSEHOLD:
        await put_member(table, PID, member)
    for i, spec in enumerate(KINDS):
        clock.tick()
        await writes.define_kind(as_principal(ARUN), spec, f"kind-{i}")
    yield Stack(table, client, clock, writes, reads, records, questions)
    raw.delete_table(TableName=name)


async def partition(s: Stack, pk: str = PK) -> list[Item]:
    items: list[Item] = []
    start: Item | None = None
    while True:
        page = await s.table.query(pk, exclusive_start_key=start, consistent_read=True)
        items.extend(page.items)
        if page.last_evaluated_key is None:
            return items
        start = page.last_evaluated_key


def sk(item: Item) -> str:
    return item["sk"].get("S", "")


# ---------- register and read back ----------


async def test_a_record_registered_reads_back_whole_with_its_view_event_and_audit_row(stack: Stack) -> None:
    stack.clock.tick()
    done = await stack.writes.register(as_principal(ARUN), deposit_draft(MEERA), "reg-1")
    rid = done.record.record_id
    assert await stack.records.get(PID, rid) == done.record
    assert await stack.records.state(PID, rid) == done.state
    assert await stack.records.events(PID, rid) == [done.event]
    assert done.record.owners[0].member == "meera"
    assert str(cast("Any", done.state.value).amount) == "100000.00"
    items = await partition(stack)
    assert all(i["schema_version"] == {"N": "1"} for i in items), [sk(i) for i in items if "schema_version" not in i]
    audit = [from_attributes(i) for i in items if sk(i).startswith(keys.AUDIT)]
    assert [(a["action"], a["entity"]) for a in audit] == [("create", "kind"), ("create", "kind"), ("create", "record")]
    (idem,) = [from_attributes(i) for i in items if sk(i) == keys.idempotency_sk("reg-1")]
    assert idem["result"] == {"record_id": rid, "version": Decimal(1)}
    assert idem["expires_at"] == int((stack.clock.now() + IDEMPOTENCY_RETENTION).timestamp())
    assert len(str(idem["request_hash"])) == 64
    assert not [c for c in stack.client.calls if c[0] == "scan"]


# ---------- history is events: nothing is overwritten ----------


async def test_a_correction_appends_and_never_overwrites(stack: Stack) -> None:
    rid = (await stack.writes.register(as_principal(ARUN), savings_draft(), "reg-1")).record.record_id
    stack.clock.tick()
    fixed = await stack.writes.append_event(as_principal(PRIYA), rid, correction("value", gbp("2005.00")), 1, "fix-1")
    events = await stack.records.events(PID, rid)
    assert [(e.seq, e.type, e.payload["value"]) for e in events] == [
        (1, EventType.OPENING, gbp("2050.00")),
        (2, EventType.CORRECTION, gbp("2005.00")),
    ]
    assert events[1].actor == "priya"
    assert events[1].recorded_at == stack.clock.now()
    stored = await stack.records.get(PID, rid)
    assert stored is not None
    assert stored.version == 2
    assert await stack.records.state(PID, rid) == fixed.state


# ---------- figures are views: every view rebuilt from its events gives the same figures ----------


async def test_every_view_rebuilt_from_its_events_from_scratch_matches(stack: Stack) -> None:
    me = as_principal(ARUN)
    savings = (await stack.writes.register(me, savings_draft(), "r1")).record.record_id
    deposit = (await stack.writes.register(me, deposit_draft(), "r2")).record.record_id
    joint_pot = (await stack.writes.register(me, savings_draft(owners=joint(ARUN, "50", MEERA, "50")), "r3")).record
    script: list[tuple[str, EventDraft]] = [
        (savings, txn(EventType.CONTRIBUTION, "200", date(2026, 11, 25))),
        (savings, valuation("2300", date(2026, 12, 1))),
        (savings, valuation("2100", date(2026, 11, 30))),  # back-dated: kept, does not win
        (savings, correction("rate", Decimal("4.4"), date(2026, 6, 1))),
        (savings, rate_change("3.9", date(2026, 5, 1))),  # back-dated: kept, moves nothing
        (savings, rate_change("4.6", date(2026, 7, 1))),  # later-dated: the rate from then on
        (deposit, correction("principal", money("120000", "INR"))),
        (deposit, txn(EventType.INTEREST, "2000", date(2026, 3, 31), "INR")),
        (deposit, valuation("125000", date(2026, 12, 1), "INR")),
        (deposit, correction("value", money("124500", "INR"), date(2026, 6, 30))),  # back-dated, and still wins
        (joint_pot.record_id, txn(EventType.FEE, "3", DAY0)),
        (joint_pot.record_id, correction("value", gbp("2047.00"))),
    ]
    versions = {savings: 1, deposit: 1, joint_pot.record_id: 1}
    for i, (rid, draft) in enumerate(script):
        stack.clock.tick()
        await stack.writes.append_event(me, rid, draft, versions[rid], f"e{i}")
        versions[rid] += 1
    for rid, version in versions.items():
        view = await stack.reads.state(me, rid)
        assert view == await stack.reads.rebuilt_state(me, rid)
        assert view.seq == version
    saved = await stack.reads.state(me, savings)
    assert (saved.value, saved.as_of) == (gbp("2300.00"), date(2026, 12, 1))
    assert (saved.attrs["rate"], saved.attrs_as_of["rate"]) == (Decimal("4.6"), date(2026, 7, 1))
    deposited = await stack.reads.state(me, deposit)
    assert (deposited.value, deposited.as_of, deposited.figure_seq) == (money("124500", "INR"), date(2026, 12, 1), 5)
    assert (await stack.reads.state(me, joint_pot.record_id)).value == gbp("2047.00")


# ---------- no migration for a new kind ----------


async def test_ma459_an_accounts_past_and_an_amendment_go_to_the_table_and_the_view_is_the_rebuild(
    stack: Stack,
) -> None:
    """MA-459 on the real table: the backdated kind reads back as it was defined, its parts as the text they were stored
    as; payments and a balance dated before the opening are taken and move nothing; and an amendment, worked out from
    the events the table holds, writes one event and one audit row saying what stood."""
    spec = next(s for s in load_catalogue() if s.kind == "investment_account")
    await stack.writes.define_kind(as_principal(ARUN), spec, "kind:account")
    assert await DynamoKinds(stack.table).get(PID, spec.kind, 1) == spec
    parts = '[["A fund","900",null],["Example Ltd",null,"12.5"]]'
    draft = RecordDraft(
        kind=spec.kind,
        for_member="arun",
        country="GB",
        ccy="GBP",
        attrs={"name": "ISA", "inside": parts},
        opening=OpeningDraft(effective_date=DAY0, value=gbp("1000")),
    )
    rid = (await stack.writes.register(as_principal(ARUN), draft, "open")).record.record_id
    past = [
        txn(EventType.CONTRIBUTION, "500", date(2023, 7, 3)),
        txn(EventType.WITHDRAWAL, "20", date(2024, 7, 3)),
        valuation("700", date(2025, 4, 5)),
    ]
    for version, event in enumerate(past, 1):
        done = await stack.writes.append_event(as_principal(ARUN), rid, event, version, f"past:{version}")
        assert (done.state.value, done.state.as_of, done.state.figure_seq) == (gbp("1000"), DAY0, 1)
    amend = EventDraft(
        type=EventType.AMENDMENT,
        effective_date=date(2024, 1, 5),
        payload={"target": 1, "amount": gbp("650.25")},
        source=EventSource.INLINE_EDIT,
    )
    done = await stack.writes.append_event(as_principal(ARUN), rid, amend, 4, "amend")
    assert (done.state.value, done.state.as_of, done.state.figure_seq) == (gbp("700"), date(2025, 4, 5), 4)
    stored = await stack.records.events(PID, rid)
    assert stored[-1].payload == {"target": Decimal(1), "amount": gbp("650.25")}
    assert await stack.records.state(PID, rid) == fold(spec, stored)
    assert done.state.attrs["inside"] == parts
    with pytest.raises(OptimisticLockError):
        await stack.writes.append_event(as_principal(ARUN), rid, amend, 4, "again")


async def test_a_new_kind_is_only_a_spec_no_table_and_no_store_code(stack: Stack) -> None:
    tables_before = cast("DynamoDBClient", stack.client).list_tables()["TableNames"]
    sukanya = KindSpec(
        kind="sukanya_samriddhi",
        version=1,
        side=Side.ASSET,
        fields=(
            FieldSpec(name="principal", type=FieldType.MONEY, required=True),
            FieldSpec(name="rate", type=FieldType.RATE, required=True, editable=True),
            FieldSpec(name="maturity_date", type=FieldType.DATE, required=True),
            FieldSpec(name="girl", type=FieldType.TEXT, required=True),
        ),
        valuation=ValuationMethod.FIXED_MATURITY,
        events=(EventType.OPENING, EventType.CONTRIBUTION, EventType.RATE_CHANGE, EventType.VALUATION),
        grouping=Grouping(class_name="government_saving", liquidity=Liquidity.LOCKED, country="IN"),
    )
    await stack.writes.define_kind(as_principal(PRIYA), sukanya, "kind-new")
    draft = deposit_draft().model_copy(
        update={
            "kind": "sukanya_samriddhi",
            "attrs": {
                "principal": money("150000", "INR"),
                "rate": Decimal("8.2"),
                "maturity_date": date(2045, 4, 1),
                "girl": "A",
            },
        }
    )
    done = await stack.writes.register(as_principal(PRIYA), draft, "reg-new")
    stack.clock.tick()
    raised = await stack.writes.append_event(
        as_principal(PRIYA),
        done.record.record_id,
        EventDraft(type=EventType.RATE_CHANGE, effective_date=DAY0, payload={"rate": Decimal("8.0")}),
        1,
        "rate-new",
    )
    assert raised.record.attrs["rate"] == Decimal("8.0")
    assert done.record.liquidity is Liquidity.LOCKED
    assert await DynamoKinds(stack.table).latest(PID, "sukanya_samriddhi") == sukanya
    assert cast("DynamoDBClient", stack.client).list_tables()["TableNames"] == tables_before


# ---------- the six questions: each one Query with its key condition ----------


@pytest.fixture
async def history(stack: Stack) -> Stack:
    """Arun's pot, Meera's pot, a joint pot and Kabir's pot, each with dated transactions and figures."""
    me = as_principal(ARUN)
    plan: dict[str, tuple[object, list[EventDraft]]] = {
        "arun": (
            savings_draft(ARUN),
            [
                txn(EventType.DIVIDEND, "12", date(2026, 11, 3)),
                txn(EventType.FEE, "1", date(2026, 11, 20)),
                valuation("2100", date(2026, 11, 30)),
                txn(EventType.CONTRIBUTION, "500", date(2026, 12, 1)),
            ],
        ),
        "meera": (savings_draft(MEERA), [txn(EventType.DIVIDEND, "7", date(2026, 11, 15))]),
        "joint": (
            savings_draft(ARUN, owners=joint(ARUN, "50", MEERA, "50")),
            [txn(EventType.FEE, "2", date(2026, 10, 31)), txn(EventType.DIVIDEND, "4", date(2026, 11, 1))],
        ),
        "kabir": (savings_draft(KABIR), [txn(EventType.CONTRIBUTION, "100", date(2026, 1, 15))]),
    }
    for name, (draft, events) in plan.items():
        stack.clock.tick()
        rid = (await stack.writes.register(me, cast("Any", draft), f"reg-{name}")).record.record_id
        stack.ids[name] = rid
        for version, event in enumerate(events, start=1):
            stack.clock.tick()
            who = PRIYA if name == "meera" else ARUN
            await stack.writes.append_event(as_principal(who), rid, event, version, f"{name}-{version}")
    await stack.table.put(  # another household's transaction, dated inside every range asked
        {
            **to_item(
                (await stack.records.events(PID, stack.ids["arun"]))[1],
                keys.key(keys.portfolio_pk(OTHER_PID), keys.txn_sk(date(2026, 11, 3), "theirs", 2)),
            ),
            "schema_version": {"N": "1"},
        }
    )
    stack.client.calls.clear()
    return stack


def one_query(s: Stack) -> dict[str, Any]:
    """The one call the question made: a Query on the household's partition, and no other call."""
    assert [name for name, _ in s.client.calls] == ["query"], s.client.calls
    (_, sent) = s.client.calls[0]
    s.client.calls.clear()
    assert sent["ExpressionAttributeValues"][":pk"] == {"S": PK}
    assert "FilterExpression" not in sent
    return sent


def between(sent: dict[str, Any]) -> tuple[str, str]:
    assert sent["KeyConditionExpression"] == "#pk = :pk AND #sk BETWEEN :lo AND :hi"
    values = sent["ExpressionAttributeValues"]
    return values[":lo"]["S"], values[":hi"]["S"]


def prefix(sent: dict[str, Any]) -> str:
    assert sent["KeyConditionExpression"] == "#pk = :pk AND begins_with(#sk, :prefix)"
    return sent["ExpressionAttributeValues"][":prefix"]["S"]


async def test_last_months_transactions_for_the_household_are_one_query(history: Stack) -> None:
    page = await history.questions.household_transactions(PID, date(2026, 11, 1), date(2026, 11, 30))
    assert between(one_query(history)) == ("TXN#2026-11-01", "TXN#2026-11-30$")
    ids = history.ids
    assert [(e.record_id, e.effective_date.isoformat(), e.type) for e in page.events] == [
        (ids["joint"], "2026-11-01", EventType.DIVIDEND),
        (ids["arun"], "2026-11-03", EventType.DIVIDEND),
        (ids["meera"], "2026-11-15", EventType.DIVIDEND),
        (ids["arun"], "2026-11-20", EventType.FEE),
    ]
    assert page.cursor is None


async def test_my_transactions_this_year_are_one_query(history: Stack) -> None:
    page = await history.questions.member_transactions(PID, "meera", date(2026, 1, 1), date(2026, 12, 31))
    assert between(one_query(history)) == ("OWNTXN#meera#2026-01-01", "OWNTXN#meera#2026-12-31$")
    ids = history.ids
    assert [(e.record_id, e.effective_date.isoformat()) for e in page.events] == [
        (ids["joint"], "2026-10-31"),
        (ids["joint"], "2026-11-01"),
        (ids["meera"], "2026-11-15"),
    ]


async def test_every_transaction_on_one_holding_is_one_query(history: Stack) -> None:
    rid = history.ids["arun"]
    page = await history.questions.record_transactions(PID, rid)
    assert prefix(one_query(history)) == f"RECTXN#{rid}#"
    assert [e.type for e in page.events] == [EventType.DIVIDEND, EventType.FEE, EventType.CONTRIBUTION]
    assert {e.record_id for e in page.events} == {rid}


async def test_dividends_or_fees_in_a_date_range_are_one_query_each(history: Stack) -> None:
    dividends = await history.questions.transactions_of_type(PID, EventType.DIVIDEND, date(2026, 11, 2), DAY0)
    assert between(one_query(history)) == ("TYPETXN#dividend#2026-11-02", "TYPETXN#dividend#2026-12-02$")
    assert [e.record_id for e in dividends.events] == [history.ids["arun"], history.ids["meera"]]
    fees = await history.questions.transactions_of_type(PID, EventType.FEE, date(2026, 1, 1), DAY0)
    assert between(one_query(history))[0] == "TYPETXN#fee#2026-01-01"
    assert [e.record_id for e in fees.events] == [history.ids["joint"], history.ids["arun"]]


async def test_a_holdings_valuation_history_is_one_query(history: Stack) -> None:
    rid = history.ids["arun"]
    page = await history.questions.valuation_history(PID, rid)
    assert prefix(one_query(history)) == f"RECVAL#{rid}#"
    assert [(e.effective_date.isoformat(), e.figure) for e in page.events] == [
        ("2026-01-01", gbp("2050.00")),
        ("2026-11-30", gbp("2100.00")),
    ]


async def test_the_changes_one_member_made_are_one_query(history: Stack) -> None:
    page = await history.questions.changes_by(PID, "priya")
    lo, hi = between(one_query(history))
    assert (lo, hi) == ("BYACTOR#priya#", "BYACTOR#priya$")
    assert [(e.record_id, e.seq) for e in page.events] == [(history.ids["meera"], 2)]
    everything = await history.questions.changes_by(PID, "arun", since=T0, until=history.clock.now())
    lo, hi = between(one_query(history))
    assert lo.startswith("BYACTOR#arun#2026-12-02T09:00:00")
    assert hi.endswith("$")
    assert len(everything.events) == 4 + 7  # the four openings and arun's seven appends; kinds are not events
    recorded = [e.recorded_at for e in everything.events]
    assert recorded == sorted(recorded)


async def test_a_question_pages_with_a_cursor_signed_for_it_alone(history: Stack) -> None:
    nov = (date(2026, 1, 1), date(2026, 12, 31))
    first = await history.questions.household_transactions(PID, *nov, limit=3)
    assert first.cursor is not None
    rest = await history.questions.household_transactions(PID, *nov, limit=3, cursor=first.cursor)
    whole = await history.questions.household_transactions(PID, *nov)
    assert first.events + rest.events == whole.events[: len(first.events) + len(rest.events)]
    with pytest.raises(InvalidCursorError):
        await history.questions.household_transactions(PID, date(2026, 2, 1), nov[1], cursor=first.cursor)
    with pytest.raises(InvalidCursorError):
        await history.questions.member_transactions(PID, "arun", *nov, cursor=first.cursor)


# ---------- isolation (§4.5, MA-33) ----------


async def test_ma217_every_event_of_the_household_is_one_query_in_key_order_holding_only_events(
    history: Stack,
) -> None:
    """MA-217 (§5): `all_events` reads every event of every record in one Query on EVENT#, in key order (record id,
    then seq); none of the index items written beside each event (TXN#, RECVAL#, BYACTOR# and the rest) and nothing of
    another household's. The in-memory fake answers the same."""
    every = await history.records.all_events(PID)
    assert prefix(one_query(history)) == keys.EVENT
    by_record = [e for rid in sorted(history.ids.values()) for e in await history.records.events(PID, rid)]
    history.client.calls.clear()
    assert every == by_record
    assert [keys.event_sk(e.record_id, e.seq) for e in every] == sorted(
        keys.event_sk(e.record_id, e.seq) for e in every
    )
    assert len(every) == 4 + 8  # four openings and the eight events appended in `history`
    index_items = [i for i in await partition(history) if not sk(i).startswith(keys.EVENT) and "seq" in i]
    assert index_items, "the history writes index items beside its events, so their absence above means something"
    store = FakeStore()
    for event in reversed(every):  # out of order, so the fake's own key order is what is checked
        store.of(PID).events.setdefault(event.record_id, []).append(event)
    assert await FakeRecords(store).all_events(PID) == every
    assert await history.records.all_events(OTHER_PID) == []


async def test_a_member_cannot_read_another_members_unshared_record(history: Stack) -> None:
    kabir = as_principal(KABIR)
    with pytest.raises(NotFoundError):
        await history.reads.record(kabir, history.ids["meera"])
    seen = {r.record_id for r in await history.reads.records(kabir)}
    assert seen == {history.ids["kabir"]}
    page = await history.reads.household_transactions(kabir, date(2026, 1, 1), date(2026, 12, 31))
    assert {e.record_id for e in page.events} == {history.ids["kabir"]}
    meera = as_principal(MEERA)
    assert history.ids["kabir"] in {r.record_id for r in await history.reads.records(meera)}  # kabir shares


async def test_another_household_is_never_read(history: Stack) -> None:
    zoe = Member(member_id="zoe", role=Role.OWNER)
    await put_member(history.table, OTHER_PID, zoe)
    theirs = as_principal(zoe, OTHER_PID)
    assert await history.reads.records(theirs) == []
    with pytest.raises(NotFoundError):
        await history.reads.record(theirs, history.ids["arun"])
    ours = await history.reads.household_transactions(as_principal(ARUN), date(2026, 11, 1), date(2026, 11, 30))
    assert "theirs" not in {e.record_id for e in ours.events}
    their_page = await history.reads.household_transactions(theirs, date(2026, 11, 1), date(2026, 11, 30))
    assert [e.record_id for e in their_page.events] == [history.ids["arun"]]  # the one item planted there, alone
    assert all(
        c[1]["ExpressionAttributeValues"][":pk"]["S"] in {PK, keys.portfolio_pk(OTHER_PID)}
        for c in history.client.calls
        if c[0] == "query"
    )


# ---------- refusals write nothing ----------


async def test_a_stale_version_and_a_replay_are_refused_with_nothing_written(stack: Stack) -> None:
    rid = (await stack.writes.register(as_principal(ARUN), savings_draft(), "reg-1")).record.record_id
    stack.clock.tick()
    await stack.writes.append_event(as_principal(ARUN), rid, valuation("2100", DAY0), 1, "v-1")
    before = await partition(stack)
    stack.clock.tick()
    with pytest.raises(OptimisticLockError):
        await stack.writes.append_event(as_principal(PRIYA), rid, valuation("9999", DAY0), 1, "v-stale")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await stack.writes.append_event(as_principal(ARUN), rid, valuation("2100", DAY0), 1, "v-1")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await stack.writes.register(as_principal(ARUN), savings_draft(), "reg-1")
    assert await partition(stack) == before


async def test_a_race_lost_inside_the_transaction_is_a_stale_version_with_nothing_written(stack: Stack) -> None:
    """Two doors read version 1; the second's own check passes, and the table's condition refuses it."""
    rid = (await stack.writes.register(as_principal(ARUN), savings_draft(), "reg-1")).record.record_id
    record = await stack.records.get(PID, rid)
    state = await stack.records.state(PID, rid)
    assert record is not None
    assert state is not None
    stack.clock.tick()
    await stack.writes.append_event(as_principal(ARUN), rid, valuation("2100", DAY0), 1, "v-1")
    before = await partition(stack)
    first = (await stack.records.events(PID, rid))[1]
    late = first.model_copy(update={"recorded_at": first.recorded_at + timedelta(seconds=5)})
    uow = DynamoUnitOfWork(stack.table)
    with pytest.raises(OptimisticLockError):
        await uow.append_event(
            PID,
            record=record.model_copy(update={"version": 2}),
            event=late,
            state=state,
            audit=AuditEvent(
                actor="priya", via=EventSource.CHAT, action=AuditAction.UPDATE, entity=AuditEntity.RECORD, entity_id=rid
            ),
            change=Change(idempotency_key="v-race", request_hash="h", at=stack.clock.now()),
        )
    assert await partition(stack) == before


async def test_an_item_at_another_schema_version_is_refused_on_read(stack: Stack) -> None:
    rid = (await stack.writes.register(as_principal(ARUN), savings_draft(), "reg-1")).record.record_id
    k = keys.key(PK, keys.record_sk(rid))
    item = await stack.table.get(k, consistent_read=True)
    assert item is not None
    await stack.table.put({**item, "schema_version": {"N": "2"}})
    with pytest.raises(SchemaVersionError):
        await stack.records.get(PID, rid)
    no_version = {name: value for name, value in item.items() if name != "schema_version"}
    await stack.table.put(no_version)
    with pytest.raises(SchemaVersionError):
        await stack.records.get(PID, rid)


async def test_a_joint_transaction_is_indexed_for_each_owner_and_the_made_result_is_kept(stack: Stack) -> None:
    rid = (
        await stack.writes.register(as_principal(ARUN), savings_draft(owners=joint(ARUN, "50", MEERA, "50")), "r")
    ).record.record_id
    stack.clock.tick()
    await stack.writes.append_event(as_principal(ARUN), rid, txn(EventType.FEE, "2", DAY0), 1, "fee")
    sks = {sk(i) for i in await partition(stack) if rid in sk(i)}
    seq = "0000000002"
    assert {
        f"TXN#2026-12-02#{rid}#{seq}",
        f"OWNTXN#arun#2026-12-02#{rid}#{seq}",
        f"OWNTXN#meera#2026-12-02#{rid}#{seq}",
        f"RECTXN#{rid}#2026-12-02#{seq}",
        f"TYPETXN#fee#2026-12-02#{rid}#{seq}",
        f"EVENT#{rid}#{seq}",
        f"VIEW#RECORD#{rid}",
        f"RECORD#{rid}",
    } <= sks
    assert await DynamoUnitOfWork(stack.table).made(PID, "fee") == {"record_id": rid, "version": Decimal(2)}
    assert await DynamoUnitOfWork(stack.table).made(PID, "never") is None
    assert await DynamoKinds(stack.table).get(PID, "savings", 9) is None
    assert await DynamoKinds(stack.table).latest(PID, "nothing") is None
    assert await DynamoMembers(stack.table).get(PID, "nobody") is None
    assert await stack.records.get(PID, "nothing") is None
    assert await stack.records.state(PID, "nothing") is None


# ---------- a member's page tokens tell nothing of what they may not see (MA-27 review) ----------


async def test_each_event_on_a_page_carries_a_mark_that_resumes_right_after_it(history: Stack) -> None:
    whole = await history.questions.household_transactions(PID, *EVER)
    assert len(whole.marks) == len(whole.events) > 3
    for i, mark in enumerate(whole.marks):
        rest = await history.questions.household_transactions(PID, *EVER, cursor=mark)
        assert rest.events == whole.events[i + 1 :]
        assert token_words(mark) >= {whole.events[i].record_id, f"{whole.events[i].seq:010d}"}
    with pytest.raises(InvalidCursorError):
        await history.questions.member_transactions(PID, "arun", *EVER, cursor=whole.marks[0])


@pytest.mark.parametrize("asker", [MEERA, KABIR, GUEST], ids=lambda m: m.member_id)
async def test_a_members_pages_hold_exactly_what_they_see_and_tokens_tell_nothing_else(
    history: Stack, asker: Member
) -> None:
    seen = {r.record_id for r in await history.reads.records(as_principal(asker))}
    hidden = set(history.ids.values()) - seen
    assert seen
    assert hidden
    members = tuple(m.member_id for m in HOUSEHOLD)
    every = questions(history.reads, as_principal(PRIYA), members)
    total_seen = 0
    for name, question in questions(history.reads, as_principal(asker), members).items():
        pages = await walk(question)
        total_seen += len(events_of(pages))
        whole = events_of(await walk(every[name], limit=1000))
        assert events_of(pages) == [e for e in whole if e.record_id in seen], name
        for page in pages:
            assert page.events or page.cursor is None, name
            assert page.marks == (), name
            if page.cursor is not None:
                assert not token_words(page.cursor) & hidden, name
    assert total_seen > 0


# ---------- the audit rows hold what the change made, and a lost race is a stale version (MA-27 review) ----------


async def test_the_audit_rows_in_the_table_hold_the_owners_dates_and_seq(stack: Stack) -> None:
    done = await stack.writes.register(as_principal(ARUN), savings_draft(owners=joint(ARUN, "60", MEERA, "40")), "r")
    stack.clock.tick()
    await stack.writes.append_event(as_principal(ARUN), done.record.record_id, valuation("2100", DAY0), 1, "v")
    rows = [from_attributes(i) for i in await partition(stack) if sk(i).startswith(keys.AUDIT)]
    created, appended = rows[-2]["after"], rows[-1]["after"]
    assert isinstance(created, dict)
    assert isinstance(appended, dict)
    assert {
        k: created[k] for k in ("kind", "kind_version", "owners", "ccy", "country", "liquidity", "opening_date")
    } == {
        "kind": "savings",
        "kind_version": Decimal(1),
        "owners": '[["arun","60"],["meera","40"]]',
        "ccy": "GBP",
        "country": "GB",
        "liquidity": "liquid",
        "opening_date": "2026-01-01",
    }
    assert {k: appended[k] for k in ("event", "seq", "effective_date")} == {
        "event": "valuation",
        "seq": Decimal(2),
        "effective_date": "2026-12-02",
    }


async def test_a_view_that_moved_between_the_reads_is_a_stale_version(stack: Stack) -> None:
    rid = (await stack.writes.register(as_principal(ARUN), savings_draft(), "reg-1")).record.record_id
    k = keys.key(PK, keys.view_sk(rid))
    view = await stack.table.get(k, consistent_read=True)
    assert view is not None
    await stack.table.put({**view, "seq": {"N": "2"}})
    before = await partition(stack)
    with pytest.raises(OptimisticLockError):
        await stack.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "v-1")
    assert await partition(stack) == before


# ---------- the table's edges round-trip, and a 32-digit share is stored as it is (MA-27 round 2) ----------

LARGEST = Decimal("9." + "9" * 37 + "E+125")  # the table's largest magnitude, 38 nines
SMALLEST = Decimal("1E-130")  # and its smallest


FACTORS = KindSpec(
    kind="factors",
    version=1,
    side=Side.ASSET,
    fields=(
        FieldSpec(name="rate", type=FieldType.RATE, editable=True),
        FieldSpec(name="high", type=FieldType.DECIMAL),
        FieldSpec(name="low", type=FieldType.DECIMAL),
    ),
    valuation=ValuationMethod.LAST_FIGURE,
    events=(EventType.OPENING, EventType.BUY, EventType.RATE_CHANGE),
    grouping=Grouping(class_name="cash", liquidity=Liquidity.LIQUID, country="GB"),
)


async def test_numbers_at_the_tables_edges_go_in_and_come_back_as_they_went(stack: Stack) -> None:
    await stack.writes.define_kind(as_principal(ARUN), FACTORS, "kind-factors")
    draft = savings_draft().model_copy(update={"kind": "factors", "attrs": {"high": LARGEST, "low": SMALLEST}})
    stack.clock.tick()
    rid = (await stack.writes.register(as_principal(ARUN), draft, "reg-f")).record.record_id
    for version, payload in enumerate(
        (
            {"amount": gbp("1"), "units": LARGEST},
            {"amount": gbp("1"), "units": SMALLEST},
        ),
        start=1,
    ):
        stack.clock.tick()
        buy = EventDraft(type=EventType.BUY, effective_date=DAY0, payload=dict(payload))
        await stack.writes.append_event(as_principal(ARUN), rid, buy, version, f"buy-{version}")
    stack.clock.tick()
    await stack.writes.append_event(as_principal(ARUN), rid, rate_change("1E-130", DAY0), 3, "rate-f")

    record, state = await stack.records.get(PID, rid), await stack.records.state(PID, rid)
    assert record is not None
    assert state is not None
    assert (record.attrs["high"], record.attrs["low"], record.attrs["rate"]) == (LARGEST, SMALLEST, SMALLEST)
    assert state.attrs["rate"] == SMALLEST
    units = [e.payload.get("units") for e in await stack.records.events(PID, rid)]
    assert units == [None, LARGEST, SMALLEST, None]
    audit_items = [i for i in await partition(stack) if sk(i).startswith(keys.AUDIT)]
    opened = from_attributes(audit_items[-4])["after"]
    assert isinstance(opened, dict)
    assert (opened["attr.high"], opened["attr.low"]) == (LARGEST, SMALLEST)
    assert_chain_holds(audit_items)


def in_full(value: AttributeValueTypeDef) -> AttributeValueTypeDef:
    """`value` with every number in it spelled in full, as DynamoDB Local spells a top-level one: its value, with no
    exponent and no trailing zeros (1E+38 as 39 digits, 2050.00 as 2050), at any depth."""
    if "N" in value:
        number = Decimal(value["N"])
        exact = Context(prec=max(1, len(number.as_tuple().digits)))
        return {"N": format(number.normalize(exact), "f")}
    if "M" in value:
        return {"M": {k: in_full(v) for k, v in value["M"].items()}}
    if "L" in value:
        return {"L": [in_full(v) for v in value["L"]]}
    return value


def assert_chain_holds(items: list[Item]) -> None:
    """Each audit row, read back with every number in it spelled in full as the table spells a top-level one, hashes
    to its own `hash`, chained to the row before it (MA-27 R3-f1). Re-spelled first (MA-27 R4-f3), because the table
    hands a nested number back as it was sent, which any writer of the number would hash alike; spelled in full, the
    walk holds only while the hash writes a number by its value (`decimal_text`), not by its text."""
    rows = [from_attributes({name: in_full(value) for name, value in item.items()}) for item in items]
    prev = GENESIS
    for row in sorted(rows, key=lambda r: cast("Decimal", r["seq"])):
        assert row["prev_hash"] == prev
        content = {k: v for k, v in row.items() if k not in {"prev_hash", "hash"}}
        assert chain_hash(prev, content) == row["hash"]
        prev = cast("str", row["hash"])


async def test_a_number_the_table_writes_out_in_full_reads_back_exactly(stack: Stack) -> None:
    """DynamoDB writes a top-level number back in full (1E+38 as 39 digits, the largest as 126); boto3's own
    38-digit context refused those as a rounding, so serde reads a number exactly as its text (MA-27 R3-f1)."""
    numbers = {"big": Decimal("1E+38"), "largest": LARGEST, "smallest": SMALLEST, "zero": Decimal(0)}
    k = keys.key("EDGE", "numbers")
    await stack.table.put(
        {"pk": {"S": k["pk"]}, "sk": {"S": k["sk"]}, **{n: {"N": str(v)} for n, v in numbers.items()}}
    )
    item = await stack.table.get(k, consistent_read=True)
    assert item is not None
    assert len(item["big"].get("N", "")) == 39  # the table wrote it out in full, as this test means it to
    assert from_attributes(item) == numbers


async def test_a_nested_number_spelled_in_full_can_be_written_again(stack: Stack) -> None:
    """A record whose nested number the table spells in full (`attrs.high`, 1E+38, as its 39 digits) is read back as a
    value the serializer and `storable` take, so the next change to it is written (MA-27 R4-f1): read as 39 digits, the
    append failed on a rounding, a 500."""
    await stack.writes.define_kind(as_principal(ARUN), FACTORS, "kind-factors")
    big = Decimal("1E+38")
    draft = savings_draft().model_copy(update={"kind": "factors", "attrs": {"high": big, "low": LARGEST}})
    stack.clock.tick()
    rid = (await stack.writes.register(as_principal(ARUN), draft, "reg-full")).record.record_id
    for sk_ in (keys.record_sk(rid), keys.view_sk(rid)):
        k = keys.key(PK, sk_)
        item = await stack.table.get(k, consistent_read=True)
        assert item is not None
        await stack.table.put({**item, "attrs": in_full(item["attrs"])})
        again = await stack.table.get(k, consistent_read=True)
        assert again is not None
        assert again["attrs"].get("M", {})["high"] == {"N": "1" + "0" * 38}  # spelled in full, as this test means it
    stack.clock.tick()
    done = await stack.writes.append_event(as_principal(ARUN), rid, rate_change("4.5", DAY0), 1, "rate-full")
    assert done.state.attrs["high"] == big
    record = await stack.records.get(PID, rid)
    assert record is not None
    assert (record.attrs["high"], record.attrs["low"]) == (big, LARGEST)


async def test_a_32_digit_share_pair_is_stored_and_audited_as_it_was_sent(stack: Stack) -> None:
    a, b = "50." + "0" * 29 + "1", "49." + "9" * 30
    done = await stack.writes.register(as_principal(ARUN), savings_draft(owners=joint(ARUN, a, MEERA, b)), "r32")
    record = await stack.records.get(PID, done.record.record_id)
    assert record is not None
    assert [o.share_pct for o in record.owners] == [Decimal(a), Decimal(b)]
    rows = [from_attributes(i) for i in await partition(stack) if sk(i).startswith(keys.AUDIT)]
    after = rows[-1]["after"]
    assert isinstance(after, dict)
    assert after["owners"] == f'[["arun","{a}"],["meera","{b}"]]'


@pytest.mark.parametrize("number", ["1E+126", "1E-131"])
async def test_the_table_itself_refuses_a_number_just_past_its_edges(stack: Stack, number: str) -> None:
    """Why `storable` checks the magnitude on its own: boto3's serializer sends these, and the table refuses them."""
    raw = cast("DynamoDBClient", stack.client)
    with pytest.raises(ClientError, match="ValidationException"):
        raw.put_item(TableName=stack.table.table_name, Item={"pk": {"S": "EDGE"}, "sk": {"S": "x"}, "n": {"N": number}})


# ---------- the household's own items, the system's alone (MA-110) ----------


def audit_rows(items: list[Item]) -> list[dict[str, object]]:
    return [from_attributes(i) for i in items if sk(i).startswith(keys.AUDIT) and sk(i) != keys.AUDIT_HEAD]


async def test_a_member_added_by_the_system_is_one_transaction_with_its_audit_row(stack: Stack) -> None:
    system = SystemActor(portfolio_id=PID)
    newcomer = Member(member_id="newcomer", role=Role.MEMBER, display_name="Newcomer")
    quiet = Member(member_id="quiet", role=Role.VIEWER)
    before = len(audit_rows(await partition(stack)))
    stack.clock.tick()
    newcomer = await stack.writes.add_member(system, newcomer, "seed:member:newcomer")
    assert newcomer.joined_at == stack.clock.now(), "stamped with when it joined (MA-388)"
    stack.clock.tick()
    quiet = await stack.writes.add_member(system, quiet, "seed:member:quiet")
    members = DynamoMembers(stack.table)
    assert await members.get(PID, "newcomer") == newcomer, "its joined_at reads back with its time zone"
    assert await members.get(PID, "quiet") == quiet, "a member with no display name reads back"
    items = await partition(stack)
    rows = audit_rows(items)
    assert len(rows) == before + 2
    assert [(r["actor"], r["via"], r["entity"], r["entity_id"]) for r in rows[-2:]] == [
        ("system:migration", "migration", "member", "newcomer"),
        ("system:migration", "migration", "member", "quiet"),
    ]
    (quiet_item,) = [i for i in items if sk(i) == keys.member_sk("quiet")]
    assert "display_name" not in quiet_item
    writes = [c for c in stack.client.calls if c[0] == "transact_write_items"]
    assert len(writes[-1][1]["TransactItems"]) == 4, "the member, its idempotency key, its audit row and the head"
    stack.clock.tick()
    with pytest.raises(ConflictError):
        await DynamoUnitOfWork(stack.table).add_member(
            PID,
            newcomer.model_copy(update={"role": Role.ADMIN}),
            AuditEvent(
                actor="system:migration",
                via=EventSource.MIGRATION,
                action=AuditAction.CREATE,
                entity=AuditEntity.MEMBER,
                entity_id="newcomer",
            ),
            Change(idempotency_key="seed:member:again", request_hash="h" * 64, at=stack.clock.now(), result={}),
        )
    assert await members.get(PID, "newcomer") == newcomer
    assert len(audit_rows(await partition(stack))) == before + 2


async def test_the_households_settings_are_written_once_with_their_audit_row(stack: Stack) -> None:
    system = SystemActor(portfolio_id=PID)
    settings = HouseholdSettings(default_growth_pct=Decimal(6), property_cagr_pct=Decimal("7.05"))
    household = DynamoHousehold(stack.table)
    assert await household.get(PID) is None
    before = len(audit_rows(await partition(stack)))
    stack.clock.tick()
    await stack.writes.set_household(system, settings, "seed:household")
    assert await household.get(PID) == settings
    rows = audit_rows(await partition(stack))
    assert [(r["actor"], r["entity"], r["entity_id"]) for r in rows[len(rows) - 1 :]] == [
        ("system:migration", "household", PID)
    ]
    stack.clock.tick()
    with pytest.raises(ConflictError):
        await stack.writes.set_household(system, settings.model_copy(update={"default_growth_pct": Decimal(9)}), "k2")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await stack.writes.set_household(system, settings, "seed:household")
    assert await household.get(PID) == settings
    assert len(audit_rows(await partition(stack))) == before + 1

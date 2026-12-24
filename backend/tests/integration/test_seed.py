"""MA-110 against AWS's own DynamoDB Local: the seed's command, run in process (`cli.main`) as `scripts/seed.sh local`
runs it, into a scratch `mypaisa-test-<hex>` table of its own, dropped after; never `mypaisa-local-core`, and never
while the owner's database is up (the conftest refuses first). Every figure the checks compare with is read from the
generator's own files (household-v5 and its scenes), never typed in here."""

import asyncio
import contextlib
import io
import json
import os
import uuid
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_UP, Decimal, localcontext
from typing import TYPE_CHECKING, cast

import boto3
import pytest
from botocore.exceptions import EndpointConnectionError

from local import aws, config
from mypaisa_agent.domain.kinds import EventType, Liquidity, Side
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Record, RecordState, RecordStatus
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable, Item
from mypaisa_agent.registry.pagination import CursorCodec
from mypaisa_agent.registry.records import DynamoEventQueries, DynamoKinds, DynamoMembers, DynamoRecords
from mypaisa_agent.registry.serde import from_attributes
from mypaisa_agent.repositories.records import DEFAULT_PAGE
from mypaisa_agent.seed import cli
from mypaisa_agent.services.record_queries import RecordQueryService
from tests.integration.test_records import assert_chain_holds
from tests.paging import events_of, walk
from tests.seedkit import PORTFOLIO, SCENES, V5, Json, v5, v5_today

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

ENDPOINT = os.environ.get("MYPAISA_TEST_DYNAMODB_ENDPOINT", f"http://{config.HOST}:8000")
PK = keys.portfolio_pk(PORTFOLIO)
SINCE = date(2023, 1, 1)
WRITES = 1 + 1 + 83 + 3 + 180  # one audit row a write: settings, rates (MA-388), kinds, members, and every event


@dataclass
class Seeded:
    client: DynamoDBClient
    table: str
    first: tuple[int, str, str]  # exit code, stdout, stderr

    def main(self) -> tuple[int, str, str]:
        out, err = io.StringIO(), io.StringIO()
        env = {"MYPAISA_SEED_ENTRY": "seed.sh", "MYPAISA_DYNAMODB_ENDPOINT": config.require_loopback(ENDPOINT)}
        argv = ["--target", "local", "--file", str(V5), "--table", self.table]
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = cli.main(argv, env)
        return code, out.getvalue(), err.getvalue()

    def items(self) -> list[Item]:
        async def read() -> list[Item]:
            found: list[Item] = []
            start: Item | None = None
            while True:
                page = await self.dynamo().query(PK, exclusive_start_key=start, consistent_read=True)
                found.extend(page.items)
                if page.last_evaluated_key is None:
                    return found
                start = page.last_evaluated_key

        return asyncio.run(read())

    def dynamo(self) -> DynamoTable:
        return DynamoTable(self.client, self.table)


@pytest.fixture(scope="module")
def seeded() -> Iterator[Seeded]:
    client: DynamoDBClient = boto3.client(  # pyright: ignore[reportUnknownMemberType]
        "dynamodb",
        endpoint_url=config.require_loopback(ENDPOINT),
        region_name=config.REGION,
        aws_access_key_id=aws.KEY,
        aws_secret_access_key=aws.KEY,
    )
    try:
        client.list_tables(Limit=1)
    except EndpointConnectionError:
        pytest.fail(f"DynamoDB Local is not answering at {ENDPOINT}: start it with scripts/local/stack.sh up")
    name = f"mypaisa-test-{uuid.uuid4().hex[:12]}"
    assert name != "mypaisa-local-core"
    aws.ensure_table(client, name)
    try:
        run = Seeded(client, name, (0, "", ""))
        run.first = run.main()
        yield run
    finally:
        client.delete_table(TableName=name)


def sk(item: Item) -> str:
    return item["sk"].get("S", "")


def by_prefix(items: list[Item]) -> Counter[str]:
    prefixes = (
        keys.VIEW_RECORD,
        keys.RECORD_TXN,
        keys.RECORD_VALUE,
        keys.RECORD,
        keys.EVENT,
        keys.KIND,
        keys.MEMBER,
        keys.AUDIT_HEAD,
        keys.AUDIT,
        keys.HOUSEHOLD,
        keys.FX,
        keys.IDEMPOTENCY,
        keys.OWNER_TXN,
        keys.TYPE_TXN,
        keys.TXN,
        keys.BY_ACTOR,
    )
    return Counter(next((p for p in prefixes if sk(i).startswith(p)), "other") for i in items)


def test_the_seed_writes_household_v5_through_the_write_service(seeded: Seeded) -> None:
    """MA-110 AC5: the seed writes household-v5 through the write service, as the system, with an audit row for each
    write, chained from the first to the last."""
    code, out, err = seeded.first
    assert code == 0, err
    assert out.splitlines()[0] == (
        f"seed local {seeded.table}: household 1 written, 0 found; rates 1 written, 0 found; kinds 83 written, "
        "0 found; members 3 written, 0 found; records 103 written, 0 found; events 180 written, 0 found; "
        "103 records verified"
    )
    items = seeded.items()
    counted = by_prefix(items)
    # 26 kinds at version 1, the 20 asset kinds at 2 (MA-388), 4 at 3 (MA-217), all 26 once more (MA-452) and the three
    # pensions twice again (MA-471, MA-474)
    assert counted[keys.KIND] == 83
    assert counted[keys.MEMBER] == 3
    assert counted[keys.HOUSEHOLD] == 1
    assert counted[keys.FX] == 1
    assert counted[keys.RECORD] == 103
    assert counted[keys.VIEW_RECORD] == 103
    assert counted[keys.EVENT] == 180
    assert counted[keys.AUDIT] == WRITES
    assert counted[keys.AUDIT_HEAD] == 1
    assert counted[keys.IDEMPOTENCY] == WRITES
    assert counted[keys.TXN] == 47
    assert counted[keys.OWNER_TXN] == 48
    assert counted[keys.RECORD_VALUE] == 127  # the pension's noted statement is a valuation of its own (MA-217)
    assert counted["other"] == 0
    rows = [from_attributes(i) for i in items if sk(i).startswith(keys.AUDIT) and sk(i) != keys.AUDIT_HEAD]
    assert sorted(cast("Decimal", r["seq"]) for r in rows) == [Decimal(n) for n in range(1, WRITES + 1)]
    assert {(r["actor"], r["via"]) for r in rows} == {("system:migration", "migration")}
    assert Counter(cast("str", r["entity"]) for r in rows) == {
        "record": 180,
        "kind": 83,
        "member": 3,
        "household": 1,
        "rates": 1,
    }
    assert_chain_holds([i for i in items if sk(i).startswith(keys.AUDIT) and sk(i) != keys.AUDIT_HEAD])
    members = [from_attributes(i) for i in items if sk(i).startswith(keys.MEMBER)]
    assert {cast("str", m["member_id"]): m.get("display_name") for m in members} == {
        cast("str", m["id"]): m["name"] for m in cast("list[Json]", v5()["members"])
    }


def test_a_second_run_writes_nothing(seeded: Seeded) -> None:
    """MA-110 AC4: a second run writes nothing: the audit head and every item are as they were."""
    before = seeded.items()
    code, out, err = seeded.main()
    assert code == 0, err
    assert out.splitlines()[0] == (
        f"seed local {seeded.table}: household 0 written, 1 found; rates 0 written, 1 found; kinds 0 written, "
        "83 found; members 0 written, 3 found; records 0 written, 103 found; events 0 written, 180 found; "
        "103 records verified"
    )
    after = seeded.items()
    head = [i for i in after if sk(i) == keys.AUDIT_HEAD]
    assert head == [i for i in before if sk(i) == keys.AUDIT_HEAD]
    assert sorted(after, key=sk) == sorted(before, key=sk)


@dataclass(frozen=True)
class Held:
    record: Record
    state: RecordState
    side: Side


def held(seeded: Seeded) -> list[Held]:
    async def read() -> list[Held]:
        table = seeded.dynamo()
        records, kinds = DynamoRecords(table), DynamoKinds(table)
        out: list[Held] = []
        for record in await records.all(PORTFOLIO):
            state = await records.state(PORTFOLIO, record.record_id)
            spec = await kinds.get(PORTFOLIO, record.kind, record.kind_version)
            assert state is not None
            assert spec is not None
            out.append(Held(record, state, spec.side))
        return out

    return asyncio.run(read())


def pounds(money: Money, per_pound: Decimal) -> Decimal:
    return money.amount if money.currency == "GBP" else money.amount / per_pound


def whole(amount: Decimal) -> Decimal:
    return amount.quantize(Decimal(1), rounding=ROUND_HALF_UP)


def test_the_seeded_household_nets_to_the_stubs_hero_in_pounds(seeded: Seeded) -> None:
    """MA-110 AC6: parity. The records the seed wrote, matured ones left out (Arun's answer A5), give the hero the web
    stub shows for household-v5: own, owe and net in pounds at the scenes' rate, each side summed exactly and rounded
    half up once, as the stub's `totals` does; and liquid. Each currency's own and owe are the file's own totals."""
    scenes = cast("Json", json.loads(SCENES.read_text(encoding="utf-8"), parse_float=Decimal))
    start = cast("dict[str, int]", cast("Json", scenes["expect"])["start"])
    per_pound = cast("Decimal", cast("Json", scenes["clock"])["gbp_inr"])
    counted = [h for h in held(seeded) if h.state.status is not RecordStatus.MATURED]
    assert len(counted) == 103 - 6
    with localcontext() as ctx:
        ctx.prec = 60
        own = whole(sum((pounds(h.state.value, per_pound) for h in counted if h.side is Side.ASSET), Decimal(0)))
        owe = whole(sum((pounds(h.state.value, per_pound) for h in counted if h.side is Side.DEBT), Decimal(0)))
        liquid = whole(
            sum(
                (
                    pounds(h.state.value, per_pound)
                    for h in counted
                    if h.side is Side.ASSET and h.record.liquidity is Liquidity.LIQUID
                ),
                Decimal(0),
            )
        )
    assert (own, owe, own - owe, liquid) == (
        start["own_gbp"],
        start["owe_gbp"],
        start["net_gbp"],
        start["liquid_gbp"],
    )
    by_ccy = cast("dict[str, dict[str, Decimal]]", cast("Json", v5()["totals"])["by_ccy"])
    for ccy, totals in by_ccy.items():
        mine = [h for h in counted if h.record.ccy == ccy]
        assert sum((h.state.value.amount for h in mine if h.side is Side.ASSET), Decimal(0)) == Decimal(totals["own"])
        assert sum((h.state.value.amount for h in mine if h.side is Side.DEBT), Decimal(0)) == Decimal(totals["owe"])


def test_the_matured_deposits_are_recorded_matured_at_their_maturity_value(seeded: Seeded) -> None:
    """Arun's answer A5: a deposit or policy past its maturity is matured, its maturity value its last figure."""
    stale = {cast("str", r["id"]): r for r in cast("list[Json]", v5()["assets"]) if r.get("stale")}
    matured = {h.record.record_id: h for h in held(seeded) if h.state.status is RecordStatus.MATURED}
    assert set(matured) == set(stale)
    for rid, h in matured.items():
        assert h.state.value.amount == stale[rid]["value"]
        assert h.state.as_of == date.fromisoformat(cast("str", stale[rid]["matures"]))
        assert h.record.status is RecordStatus.MATURED


def ask(seeded: Seeded) -> RecordQueryService:
    table = seeded.dynamo()
    return RecordQueryService(
        kinds=DynamoKinds(table),
        records=DynamoRecords(table),
        members=DynamoMembers(table),
        events=DynamoEventQueries(table, CursorCodec(b"s" * 32)),
    )


def test_the_ma_27_questions_answer_on_the_seeded_household(seeded: Seeded) -> None:
    """MA-110 AC3: the history the seed wrote answers MA-27's questions, each one Query, paged: a holding's history,
    every transaction on one holding, the changes one member made."""
    akash = Principal(portfolio_id=PORTFOLIO, member_id="akash")
    mashu = Principal(portfolio_id=PORTFOLIO, member_id="mashu")
    today = v5_today()

    async def questions() -> None:
        reads = ask(seeded)
        household = await walk(lambda n, at: reads.household_transactions(akash, SINCE, today, limit=n, cursor=at), 20)
        assert len(events_of(household)) == 47
        mine = await walk(lambda n, at: reads.member_transactions(akash, "mashu", SINCE, today, limit=n, cursor=at), 20)
        assert len(events_of(mine)) == 47
        his = await walk(lambda n, at: reads.member_transactions(akash, "akash", SINCE, today, limit=n, cursor=at), 20)
        assert [e.type for e in events_of(his)] == [EventType.PREPAYMENT]
        sips = await walk(
            lambda n, at: reads.transactions_of_type(akash, EventType.CONTRIBUTION, SINCE, today, limit=n, cursor=at),
            20,
        )
        assert len(events_of(sips)) == 46
        prepaid = await reads.transactions_of_type(akash, EventType.PREPAYMENT, SINCE, today)
        assert [e.record_id for e in prepaid.events] == ["mortgage"]
        pension = await reads.valuation_history(akash, "workplace_pension_1")
        # MA-217: it opens empty on 6 Jan 2025 and its noted statement follows that day, then the newest
        assert [(e.type, e.effective_date, e.payload.get("note")) for e in pension.events] == [
            (EventType.OPENING, date(2025, 1, 6), None),
            (EventType.VALUATION, date(2025, 1, 6), "an earlier statement"),
            (EventType.VALUATION, date(2026, 9, 2), None),
        ]
        ppfas = await walk(lambda n, at: reads.record_transactions(akash, "ppfas", limit=n, cursor=at), 20)
        assert len(events_of(ppfas)) == 46
        changes = await walk(
            lambda n, at: reads.changes_by(akash, "system:migration", limit=n, cursor=at), DEFAULT_PAGE
        )
        assert len(events_of(changes)) == 180
        assert len(changes) > 1, "the changes were read over more than one page"
        hers = await reads.records(mashu)
        assert hers
        assert all(r.owned_by("mashu") for r in hers), "a member who shares with nobody sees only her own"
        everything = await reads.records(akash)
        assert len(everything) == 103
        for record in everything:
            rebuilt = await reads.rebuilt_state(akash, record.record_id)
            assert rebuilt == await reads.state(akash, record.record_id), record.record_id

    asyncio.run(questions())

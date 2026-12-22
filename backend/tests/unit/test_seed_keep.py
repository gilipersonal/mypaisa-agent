"""MA-148 (docs/backend/files-design.md §5): the seed's `keep`, a file kept with a record before the chat takes files.

The target's guards are the seed's and the file store's (never prod, loopback on the laptop, a `mypaisa-local-*`
bucket; on dev AWS's own S3 and `mypaisa-dev-documents`); dev, and a household that is not household-v5, are the
owner's alone (refused inside Claude Code or from no terminal); the member defaults to the owner; the command keeps the
file through the documents service as the system and prints ids, never the file's name. `connect_keep` checks the
table and the bucket before anything is written. Nothing reaches AWS; every name and file here is made up."""

import asyncio
from collections.abc import Callable, Iterator
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path

import boto3
import pytest
from moto import mock_aws
from mypy_boto3_dynamodb import DynamoDBClient
from mypy_boto3_s3 import S3Client

from mypaisa_agent.core.errors import FileRefusedError
from mypaisa_agent.domain.audit import AuditEntity
from mypaisa_agent.domain.household import HouseholdSettings, SeededFrom
from mypaisa_agent.domain.kinds import Liquidity
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import EventSource, Record
from mypaisa_agent.seed import cli
from mypaisa_agent.seed.errors import SeedRefusedError, UnreachableError
from mypaisa_agent.seed.guards import DEV_BUCKET, KeepTarget, resolve_keep_target
from mypaisa_agent.seed.keep import (
    KeepPorts,
    KeepRefusedError,
    keep_file,
    owners_hand,
    refuse_unless_the_owners_hand,
)
from mypaisa_agent.seed.wiring import connect_keep
from mypaisa_agent.services.documents import DocumentService
from mypaisa_agent.services.records import RecordWriteService
from tests.fakes import (
    CountingIds,
    FakeDocuments,
    FakeFiles,
    FakeKinds,
    FakeMembers,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FakeUnitOfWork,
    FixedClock,
)

PID = "household"
PNG = b"\x89PNG\r\n\x1a\n" + b"made-up pixels"
LOCAL_ENV = {
    "MYPAISA_ENVIRONMENT": "local",
    "MYPAISA_SEED_ENTRY": "seed.sh",
    "MYPAISA_DYNAMODB_ENDPOINT": "http://127.0.0.1:8000",
    "MYPAISA_S3_ENDPOINT": "http://127.0.0.1:7070",
    "MYPAISA_DOCUMENTS_BUCKET_NAME": "mypaisa-local-documents",
}
DEV_ENV = {"MYPAISA_ENVIRONMENT": "dev", "MYPAISA_SEED_ENTRY": "seed.sh"}
NOW = FixedClock(datetime(2026, 12, 20, 10, 0, tzinfo=UTC))


def store_with(seeded_from: SeededFrom | None = SeededFrom.HOUSEHOLD_V5) -> FakeStore:
    store = FakeStore()
    store.add_member(PID, Member(member_id="akash", role=Role.OWNER))
    store.add_member(PID, Member(member_id="mashu", role=Role.MEMBER))
    household = store.of(PID)
    store.households[PID] = replace(
        household,
        settings=HouseholdSettings.model_validate(
            {"default_growth_pct": "6", "property_cagr_pct": "4", "seeded_from": seeded_from}
        ),
    )
    store.of(PID).records["sbi_fd"] = Record.model_validate(
        {
            "record_id": "sbi_fd",
            "kind": "fixed_deposit",
            "kind_version": 1,
            "owners": [{"member": "akash", "share_pct": "100"}],
            "country": "IN",
            "ccy": "INR",
            "liquidity": Liquidity.FIXED_TERM,
            "version": 1,
            "created_at": NOW.at,
            "created_by": "system:migration",
        }
    )
    return store


def ports_over(store: FakeStore, files: FakeFiles | None = None) -> KeepPorts:
    writes = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=FakeMembers(store),
        uow=FakeUnitOfWork(store),
        clock=NOW,
        ids=CountingIds("id"),
    )
    service = DocumentService(
        documents=FakeDocuments(store),
        files=files or FakeFiles(),
        members=FakeMembers(store),
        records=FakeRecords(store),
        writes=writes,
        clock=NOW,
    )
    return KeepPorts(
        service=service,
        household=FakeSettings(store),
        members=FakeMembers(store),
        records=FakeRecords(store),
        documents=FakeDocuments(store),
    )


def kept(store: FakeStore, *, member_id: str | None = None, hand: bool = False, content: bytes = PNG) -> str:
    done = asyncio.run(
        keep_file(
            ports_over(store),
            portfolio_id=PID,
            record_id="sbi_fd",
            content=content,
            name="slip.png",
            member_id=member_id,
            caption="the deposit slip",
            hand=hand,
        )
    )
    return done.document_id


# ---------- the guards ----------


def test_ma148_local_keeps_on_loopback_in_a_local_bucket() -> None:
    target = resolve_keep_target("local", table=None, portfolio=PID, env=LOCAL_ENV)
    assert (target.table, target.s3_endpoint, target.bucket) == (
        "mypaisa-local-core",
        "http://127.0.0.1:7070",
        "mypaisa-local-documents",
    )


@pytest.mark.parametrize(
    ("target", "env", "words"),
    [
        ("prod", LOCAL_ENV, "prod is never"),
        ("local", {**LOCAL_ENV, "MYPAISA_ENVIRONMENT": "prod"}, "prod is never"),
        ("staging", LOCAL_ENV, "local or dev"),
        ("dev", LOCAL_ENV, "MYPAISA_ENVIRONMENT is not dev"),
        ("local", {**LOCAL_ENV, "MYPAISA_SEED_ENTRY": ""}, "seed.sh keep"),
        ("local", {**LOCAL_ENV, "MYPAISA_DYNAMODB_ENDPOINT": "http://ddb:8000"}, "DynamoDB Local on this machine"),
        ("local", {**LOCAL_ENV, "MYPAISA_S3_ENDPOINT": "http://s3:7070"}, "S3 stand-in on this machine"),
        ("local", {k: v for k, v in LOCAL_ENV.items() if k != "MYPAISA_S3_ENDPOINT"}, "S3 stand-in"),
        ("local", {**LOCAL_ENV, "MYPAISA_DOCUMENTS_BUCKET_NAME": "mypaisa-dev-documents"}, "mypaisa-local-"),
        ("dev", {**DEV_ENV, "MYPAISA_S3_ENDPOINT": "http://127.0.0.1:7070"}, "unset MYPAISA_S3_ENDPOINT"),
        ("dev", {**DEV_ENV, "AWS_ENDPOINT_URL_S3": "http://x"}, "unset AWS_ENDPOINT_URL_S3"),
        ("dev", {**DEV_ENV, "MYPAISA_DOCUMENTS_BUCKET_NAME": "mypaisa-dev-other"}, DEV_BUCKET),
    ],
)
def test_ma148_a_keep_target_is_refused_by_its_guards(target: str, env: dict[str, str], words: str) -> None:
    with pytest.raises(SeedRefusedError, match=words):
        resolve_keep_target(target, table=None, portfolio=PID, env=env)


def test_ma148_a_local_table_and_a_dev_table_keep_their_rules() -> None:
    with pytest.raises(SeedRefusedError, match="mypaisa-local-"):
        resolve_keep_target("local", table="other", portfolio=PID, env=LOCAL_ENV)
    with pytest.raises(SeedRefusedError, match="--table is refused"):
        resolve_keep_target("dev", table="mypaisa-dev-core", portfolio=PID, env=DEV_ENV)
    with pytest.raises(SeedRefusedError, match="--portfolio"):
        resolve_keep_target("local", table=None, portfolio="a#b", env=LOCAL_ENV)
    assert resolve_keep_target("dev", table=None, portfolio=PID, env=DEV_ENV).bucket == DEV_BUCKET


@pytest.mark.parametrize(
    ("env", "interactive", "hand"),
    [
        ({}, True, True),
        ({}, False, False),
        ({"CLAUDECODE": "1"}, True, False),
        ({"CLAUDE_CODE_ENTRYPOINT": "x"}, True, False),
    ],
)
def test_ma148_whose_hand(env: dict[str, str], interactive: bool, hand: bool) -> None:  # noqa: FBT001 - a table's columns
    assert owners_hand(env, interactive=interactive) is hand


def test_ma148_dev_is_the_owners_alone() -> None:
    with pytest.raises(KeepRefusedError):
        refuse_unless_the_owners_hand("dev", {"CLAUDECODE": "1"}, interactive=True)
    with pytest.raises(KeepRefusedError):
        refuse_unless_the_owners_hand("dev", {}, interactive=False)
    refuse_unless_the_owners_hand("dev", {}, interactive=True)
    refuse_unless_the_owners_hand("local", {"CLAUDECODE": "1"}, interactive=False)  # household-v5's: checked later


# ---------- keeping ----------


def test_ma148_on_household_v5_an_agent_keeps_a_made_up_file_for_the_owner() -> None:
    store = store_with()
    document_id = kept(store)
    household = store.of(PID)
    assert household.documents[document_id].sent_by == "akash"
    assert household.documents[document_id].via is EventSource.MIGRATION
    (row,) = household.audit
    assert (row.actor, row.entity) == ("system:migration", AuditEntity.DOCUMENT)


def test_ma148_a_named_member_sends_it() -> None:
    store = store_with()
    document_id = kept(store, member_id="mashu")
    assert store.of(PID).documents[document_id].sent_by == "mashu"


@pytest.mark.parametrize("marker", [SeededFrom.OWNER, None])
def test_ma148_the_owners_household_needs_his_hand(marker: SeededFrom | None) -> None:
    store = store_with(marker)
    with pytest.raises(KeepRefusedError, match="his own hand"):
        kept(store)
    assert store.of(PID).audit == []
    assert kept(store, hand=True)


def test_ma148_no_household_no_member_and_no_owner_are_refused() -> None:
    with pytest.raises(KeepRefusedError, match="seed it first"):
        kept(FakeStore())
    store = store_with()
    with pytest.raises(KeepRefusedError, match="no member stranger"):
        kept(store, member_id="stranger")
    del store.of(PID).members["akash"]
    with pytest.raises(KeepRefusedError, match="no owner"):
        kept(store)


def test_ma148_the_services_own_refusals_follow() -> None:
    with pytest.raises(FileRefusedError):
        kept(store_with(), content=b"<html></html>")


# ---------- the command ----------


def connecting(store: FakeStore) -> Callable[[KeepTarget], KeepPorts]:
    def connect(_: KeepTarget) -> KeepPorts:
        return ports_over(store)

    return connect


def test_ma148_the_command_keeps_the_file_and_prints_ids_never_its_name(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    store = store_with()
    slip = tmp_path / "private-slip-name.png"
    slip.write_bytes(PNG)
    monkeypatch.setattr(cli, "connect_keep", connecting(store))
    argv = ["keep", "--target", "local", "--record", "sbi_fd", "--file", str(slip), "--caption", "the deposit slip"]
    assert cli.main(argv, {**LOCAL_ENV, "CLAUDECODE": "1"}, interactive=False) == 0
    out = capsys.readouterr().out
    (document_id,) = store.of(PID).documents
    assert out.startswith(f"kept document {document_id} with record sbi_fd in mypaisa-local-core")
    assert "private-slip-name" not in out
    assert "image/png" in out


def test_ma148_the_command_refuses_dev_under_claude_before_connecting(monkeypatch: pytest.MonkeyPatch) -> None:
    def no_connection(_: KeepTarget) -> KeepPorts:
        raise AssertionError

    monkeypatch.setattr(cli, "connect_keep", no_connection)
    argv = ["keep", "--target", "dev", "--record", "sbi_fd", "--file", "/nowhere.png"]
    assert cli.main(argv, {**DEV_ENV, "CLAUDECODE": "1"}, interactive=True) == cli.EXIT_REFUSED
    assert cli.main(argv, DEV_ENV, interactive=False) == cli.EXIT_REFUSED
    assert cli.main(["keep", "--target", "local"], LOCAL_ENV, interactive=True) == cli.EXIT_REFUSED  # usage


def test_ma148_the_command_refuses_the_owners_household_without_his_hand(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    store = store_with(SeededFrom.OWNER)
    slip = tmp_path / "slip.png"
    slip.write_bytes(PNG)
    monkeypatch.setattr(cli, "connect_keep", connecting(store))
    argv = ["keep", "--target", "local", "--record", "sbi_fd", "--file", str(slip)]
    assert cli.main(argv, {**LOCAL_ENV, "CLAUDECODE": "1"}, interactive=True) == cli.EXIT_REFUSED
    assert store.of(PID).documents == {}


def test_ma148_a_file_that_cannot_be_read_or_is_refused_exits_1(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    store = store_with()
    monkeypatch.setattr(cli, "connect_keep", connecting(store))
    missing = ["keep", "--target", "local", "--record", "sbi_fd", "--file", str(tmp_path / "secret-name.png")]
    assert cli.main(missing, LOCAL_ENV, interactive=False) == 1
    assert "secret-name" not in capsys.readouterr().err
    page = tmp_path / "page.html"
    page.write_bytes(b"<html></html>")
    refused = ["keep", "--target", "local", "--record", "sbi_fd", "--file", str(page)]
    assert cli.main(refused, LOCAL_ENV, interactive=False) == 1
    assert store.of(PID).documents == {}


def test_ma148_a_file_over_20_mb_is_read_only_one_byte_past_the_cap(tmp_path: Path) -> None:
    big = tmp_path / "big.pdf"
    big.write_bytes(b"%PDF-" + b"x" * 20_000_100)
    assert len(cli.read_file(big)) == 20_000_001


# ---------- the wiring ----------


@pytest.fixture
def aws(monkeypatch: pytest.MonkeyPatch) -> Iterator[tuple[DynamoDBClient, S3Client]]:
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_DEFAULT_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_S3"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)
    with mock_aws():
        make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
        dynamodb: DynamoDBClient = make("dynamodb", region_name="us-east-1")
        for table in ("mypaisa-local-core", "mypaisa-dev-core"):
            dynamodb.create_table(
                TableName=table,
                KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
                AttributeDefinitions=[
                    {"AttributeName": "pk", "AttributeType": "S"},
                    {"AttributeName": "sk", "AttributeType": "S"},
                ],
                BillingMode="PAY_PER_REQUEST",
            )
        s3: S3Client = make("s3", region_name="us-east-1")
        yield dynamodb, s3


LOCAL_TARGET = KeepTarget(
    target="local",
    table="mypaisa-local-core",
    endpoint="http://127.0.0.1:8000",
    region="us-east-1",
    portfolio=PID,
    s3_endpoint="http://127.0.0.1:7070",
    bucket="mypaisa-local-documents",
)


def test_ma148_connect_keep_checks_the_bucket_before_anything_is_written(
    aws: tuple[DynamoDBClient, S3Client],
) -> None:
    dynamodb, s3 = aws
    with pytest.raises(UnreachableError, match="no bucket mypaisa-local-documents"):
        connect_keep(LOCAL_TARGET, client=dynamodb, s3=s3)
    s3.create_bucket(Bucket="mypaisa-local-documents")
    ports = connect_keep(LOCAL_TARGET, client=dynamodb, s3=s3, clock=NOW)
    assert isinstance(ports.service, DocumentService)


def test_ma148_a_dev_s3_client_sent_elsewhere_is_refused(aws: tuple[DynamoDBClient, S3Client]) -> None:
    dynamodb, _ = aws
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    elsewhere: S3Client = make("s3", region_name="us-east-1", endpoint_url="http://127.0.0.1:7070")
    dev = replace(LOCAL_TARGET, target="dev", endpoint=None, s3_endpoint=None, table="mypaisa-dev-core")
    with pytest.raises(SeedRefusedError, match=r"dev keeps files only in https://s3\.amazonaws\.com"):
        connect_keep(dev, client=dynamodb, s3=elsewhere)

"""MA-110: the seed's guards, its command and its wiring. Every guard is a refusal with exit 2 before any client is
made: `boto3.client` is replaced by one that fails the test if it is ever called. prod is refused as a target, an
environment and a table; local writes only to loopback and a local or test table; dev only household-v5 as a git
checkout holds it, never the owner's file; and a file other than a checkout's household-v5 is refused under Claude
Code. The dev client is built under moto, never against AWS. Every environment here is the test's own mapping: none
is read from the process, and no figure file but household-v5 and copies made here is read."""

import json
import runpy
import socket
import sys
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING, Any, cast

import boto3
import pytest
from botocore.exceptions import ClientError, EndpointConnectionError, NoCredentialsError
from moto import mock_aws

from local import aws
from mypaisa_agent.seed import cli, wiring
from mypaisa_agent.seed.errors import NoTableError, SeedRefusedError, UnreachableError
from mypaisa_agent.seed.guards import (
    AWS_DYNAMODB,
    DEV_TABLE,
    LOCAL_TABLE,
    REGION,
    SeedTarget,
    is_checkout_v5,
    is_loopback,
    resolve_target,
)
from mypaisa_agent.seed.run import SeedPorts
from tests.fakes import FixedClock, client_error
from tests.household import T0
from tests.seed_fakes import World
from tests.seedkit import V5, Json, v5

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

REAL_CLIENT: object = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
LOOPBACK = "http://127.0.0.1:8000"
LOCAL_ENV = {"MYPAISA_SEED_ENTRY": "seed.sh", "MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}
DEV_ENV = {"MYPAISA_SEED_ENTRY": "seed.sh", "MYPAISA_ENVIRONMENT": "dev"}


@pytest.fixture(autouse=True)
def no_client(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    """Any client made is a failure of the test, unless a test asks for the calls (`made`)."""
    made: list[dict[str, Any]] = []

    def refuse(*args: object, **kwargs: object) -> object:
        made.append({"args": args, **kwargs})
        msg = "a client was made"
        raise AssertionError(msg)

    monkeypatch.setattr(boto3, "client", refuse)
    return made


@pytest.fixture
def owner_file(tmp_path: Path) -> Path:
    """A made-up figure file outside any checkout: what the owner's own file looks like to the guards."""
    path = tmp_path / "household-local.json"
    path.write_text(V5.read_text(encoding="utf-8"), encoding="utf-8")
    return path


def plain_v5() -> Json:
    """household-v5 read by the standard reader: its numbers written back out as the file wrote them."""
    return cast("Json", json.loads(V5.read_text(encoding="utf-8")))


@dataclass(frozen=True)
class Meta:
    """A client's `meta`: where it sends its calls."""

    endpoint_url: str = AWS_DYNAMODB
    region_name: str = REGION


@dataclass
class TableClient:
    """Answers `describe_table` with `fails`, as DynamoDB does for a table it does not hold or may not read, or as
    botocore does when nothing answers or there are no credentials."""

    fails: Exception
    meta: Meta = field(default_factory=Meta)

    def describe_table(self, **_: object) -> object:
        raise self.fails


def checkout_copy(tmp_path: Path, figures: Json, *, git: str = "dir") -> Path:
    """household-v5 at its place in a made-up git checkout (`.git` a folder, or a file as in a worktree)."""
    root = tmp_path / "checkout"
    path = root / "docs" / "design" / "figures" / "household-v5.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(figures), encoding="utf-8")
    if git == "dir":
        (root / ".git").mkdir()
    elif git == "file":
        (root / ".git").write_text("gitdir: elsewhere\n", encoding="utf-8")
    return path


def run(*argv: str, env: dict[str, str]) -> int:
    return cli.main(list(argv), env)


# ---------- the guards, each a refusal ----------


@pytest.mark.parametrize(
    ("argv", "env", "says"),
    [
        (("--target", "prod"), LOCAL_ENV, "prod is never seeded"),
        (("--target", "local"), {**LOCAL_ENV, "MYPAISA_ENVIRONMENT": "prod"}, "prod is never seeded"),
        (("--target", "dev"), {**DEV_ENV, "MYPAISA_ENVIRONMENT": "prod"}, "prod is never seeded"),
        (("--target", "local", "--table", "mypaisa-prod-core"), LOCAL_ENV, "prod is never seeded"),
        (("--target", "local", "--table", "mypaisa-test-prodlike"), LOCAL_ENV, "prod is never seeded"),
        (("--target", "staging"), LOCAL_ENV, "--target is local or dev"),
        (("--target", "dev"), LOCAL_ENV, "MYPAISA_ENVIRONMENT is not dev"),
        (("--target", "local"), {**LOCAL_ENV, "MYPAISA_ENVIRONMENT": "dev"}, "MYPAISA_ENVIRONMENT is not local"),
        (("--target", "local", "--portfolio", "has space"), LOCAL_ENV, "--portfolio is an id"),
        (("--target", "local", "--portfolio", "p#1"), LOCAL_ENV, "--portfolio is an id"),
        (("--target", "local", "--portfolio", "p" * 97), LOCAL_ENV, "--portfolio is an id"),
        (("--target", "local"), {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "run the seed through scripts/seed.sh"),
        (("--target", "local"), {**LOCAL_ENV, "MYPAISA_SEED_ENTRY": "python"}, "run the seed through scripts/seed.sh"),
        (("--target", "local"), {"MYPAISA_SEED_ENTRY": "seed.sh"}, "local needs MYPAISA_DYNAMODB_ENDPOINT"),
        (("--target", "local", "--table", "mypaisa-dev-core"), LOCAL_ENV, "a local table is mypaisa-local-* or"),
        (("--target", "local", "--table", "other"), LOCAL_ENV, "a local table is mypaisa-local-* or"),
        (("--target", "local", "--table", "mypaisa-local-UPPER"), LOCAL_ENV, "a local table is mypaisa-local-* or"),
        (("--target", "local", "--table", "mypaisa-local-" + "a" * 49), LOCAL_ENV, "a local table is"),
        (("--target", "dev"), {**DEV_ENV, "MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "unset MYPAISA_DYNAMODB_ENDPOINT"),
        (("--target", "dev"), {**DEV_ENV, "AWS_ENDPOINT_URL": LOOPBACK}, "unset AWS_ENDPOINT_URL"),
        (("--target", "dev"), {**DEV_ENV, "AWS_ENDPOINT_URL_DYNAMODB": LOOPBACK}, "unset AWS_ENDPOINT_URL_DYNAMODB"),
        (("--target", "dev"), {**DEV_ENV, "AWS_ENDPOINT_URL_DYNAMODB": ""}, "unset AWS_ENDPOINT_URL_DYNAMODB"),
        (("--target", "dev", "--table", "mypaisa-dev-core"), DEV_ENV, "--table is refused"),
        (("--target", "dev"), {**DEV_ENV, "MYPAISA_SEED_FILE": "/elsewhere.json"}, "household-v5 alone"),
    ],
)
def test_a_guard_refuses_with_exit_2_before_any_client_or_read(
    argv: tuple[str, ...], env: dict[str, str], says: str, capsys: pytest.CaptureFixture[str], no_client: list[object]
) -> None:
    """MA-110 AC1: prod is refused, and every other guard too, before anything is made or read."""
    assert run(*argv, "--file", str(V5), env=env) == 2
    err = capsys.readouterr().err
    assert err.startswith("seed: refused: ")
    assert says in err
    assert no_client == []


@pytest.mark.parametrize(
    "endpoint",
    [
        "http://localhost.evil.example:8000",
        "http://10.0.0.5:8000",
        "http://169.254.169.254",
        "http://evil.example/?h=127.0.0.1",
        "ftp://127.0.0.1:8000",
        "http://",
        "127.0.0.1:8000",
        "http://127.0.0.1.nip.io:8000",
    ],
)
def test_local_writes_only_to_loopback(endpoint: str, capsys: pytest.CaptureFixture[str]) -> None:
    """MA-110 AC1: a local seed goes only to DynamoDB Local on this machine."""
    env = {**LOCAL_ENV, "MYPAISA_DYNAMODB_ENDPOINT": endpoint}
    assert run("--target", "local", "--file", str(V5), env=env) == 2
    assert "not on this machine" in capsys.readouterr().err


@pytest.mark.parametrize("endpoint", ["http://localhost:8000", LOOPBACK, "http://[::1]:8000", "https://127.0.0.2"])
def test_a_loopback_endpoint_is_taken(endpoint: str) -> None:
    assert is_loopback(endpoint)
    target = resolve_target(
        "local", file=V5, table=None, portfolio="household", env={**LOCAL_ENV, "MYPAISA_DYNAMODB_ENDPOINT": endpoint}
    )
    assert target == SeedTarget("local", LOCAL_TABLE, endpoint, REGION, "household", V5)


def test_a_test_table_is_taken_locally() -> None:
    target = resolve_target("local", file=V5, table="mypaisa-test-ab12", portfolio="p1", env=LOCAL_ENV)
    assert (target.table, target.portfolio) == ("mypaisa-test-ab12", "p1")


def test_dev_takes_household_v5_from_a_checkout_into_its_one_table() -> None:
    target = resolve_target("dev", file=V5, table=None, portfolio="household", env=DEV_ENV)
    assert target == SeedTarget("dev", DEV_TABLE, None, "us-east-1", "household", V5)


def test_dev_never_takes_the_owners_file(owner_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """MA-110 AC1 and AC2: dev is household-v5 alone, as a checkout holds it; the owner's figures never reach it."""
    assert run("--target", "dev", "--file", str(owner_file), env=DEV_ENV) == 2
    assert "the owner's figures never reach AWS" in capsys.readouterr().err


@pytest.mark.parametrize("mark", ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"])
def test_an_owner_file_is_refused_under_claude_code(
    owner_file: Path, mark: str, capsys: pytest.CaptureFixture[str]
) -> None:
    """MA-110 AC2: the owner's figures are his alone: refused inside Claude Code and its agents."""
    assert run("--target", "local", "--file", str(owner_file), env={**LOCAL_ENV, mark: "1"}) == 2
    assert "the owner's figures are his alone" in capsys.readouterr().err


def test_household_v5_is_taken_under_claude_code() -> None:
    target = resolve_target("local", file=V5, table=None, portfolio="household", env={**LOCAL_ENV, "CLAUDECODE": "1"})
    assert target.file == V5


def test_a_dry_run_reads_household_v5_alone(owner_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert run("--target", "local", "--file", str(owner_file), "--dry-run", env={}) == 2
    assert "only household-v5 in a git checkout" in capsys.readouterr().err


def test_household_v5_is_known_only_at_its_place_in_a_checkout(tmp_path: Path) -> None:
    assert is_checkout_v5(V5)
    assert not is_checkout_v5(tmp_path / "missing.json")
    assert is_checkout_v5(checkout_copy(tmp_path / "a", plain_v5()))
    assert is_checkout_v5(checkout_copy(tmp_path / "b", plain_v5(), git="file")), "a worktree's .git is a file"
    assert not is_checkout_v5(checkout_copy(tmp_path / "c", plain_v5(), git="none"))
    folder = tmp_path / "d" / ".git"
    folder.mkdir(parents=True)
    named = tmp_path / "d" / "docs" / "design" / "figures" / "household-v5.json"
    named.mkdir(parents=True)
    assert not is_checkout_v5(named), "a folder of that name is not the file"
    other = tmp_path / "e" / "docs" / "design" / "figures" / "household-v4.json"
    other.parent.mkdir(parents=True)
    other.write_text("{}", encoding="utf-8")
    (tmp_path / "e" / ".git").mkdir()
    assert not is_checkout_v5(other)


@pytest.mark.parametrize("argv", [(), ("--target", "local"), ("--file", "x"), ("--target", "local", "--file")])
def test_a_usage_error_is_exit_2(argv: tuple[str, ...], capsys: pytest.CaptureFixture[str]) -> None:
    assert cli.main(list(argv), LOCAL_ENV) == 2
    assert "usage:" in capsys.readouterr().err


def test_help_is_exit_0(capsys: pytest.CaptureFixture[str]) -> None:
    assert cli.main(["--help"], {}) == 0
    assert "scripts/seed.sh local|dev" in capsys.readouterr().out


def test_the_module_runs_the_command(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    monkeypatch.setattr(sys, "argv", ["mypaisa_agent.seed", "--target", "prod", "--file", str(V5)])
    with pytest.raises(SystemExit) as done:
        runpy.run_module("mypaisa_agent.seed", run_name="__main__")
    assert done.value.code == 2
    assert "prod is never seeded" in capsys.readouterr().err


# ---------- the command ----------


def test_a_dry_run_prints_the_plans_counts_and_nothing_from_the_file(capsys: pytest.CaptureFixture[str]) -> None:
    assert run("--target", "local", "--file", str(V5), "--dry-run", env={"CLAUDECODE": "1"}) == 0
    out = capsys.readouterr().out.splitlines()
    assert out[0] == (
        "seed plan for local (dry run, nothing written): household 1, rates 1 (FX#2026-12-01: GBP INR USD EUR), "
        "kinds 46, members 3, records 103, events 179 (103 openings, 76 appended)"
    )
    assert out[1].startswith("left out: about (text about the set) 1; ")
    said = "\n".join(out)
    for member in cast("list[Json]", v5()["members"]):
        assert cast("str", member["name"]) not in said
    assert "561995" not in said
    assert "Parag" not in said
    rates = cast("Json", cast("Json", v5()["fx"])["rates"])
    for rate in ("GBPINR", "GBPUSD", "GBPEUR"):  # MA-388: the rates are named by their key, never their values
        assert str(rates[rate]) not in said, rate


@pytest.fixture
def world(monkeypatch: pytest.MonkeyPatch) -> World:
    """The command's `connect`, replaced by the in-memory fakes."""
    world = World.empty()
    monkeypatch.setattr(cli, "connect", lambda _target: world.ports())  # pyright: ignore[reportUnknownLambdaType, reportUnknownArgumentType]
    return world


@pytest.fixture
def fake_target(monkeypatch: pytest.MonkeyPatch, world: World) -> list[SeedTarget]:
    """The same, recording the targets it was asked for."""
    asked: list[SeedTarget] = []

    def connect(target: SeedTarget) -> SeedPorts:
        asked.append(target)
        return world.ports()

    monkeypatch.setattr(cli, "connect", connect)
    return asked


def test_a_conflict_with_what_is_stored_is_exit_1_and_nothing_is_rewritten(
    world: World, capsys: pytest.CaptureFixture[str]
) -> None:
    assert run("--target", "local", "--file", str(V5), env=LOCAL_ENV) == 0
    stored = world.household.records["home"]
    world.household.records["home"] = stored.model_copy(update={"ccy": "INR"})
    audit = len(world.household.audit)
    capsys.readouterr()
    assert run("--target", "local", "--file", str(V5), env=LOCAL_ENV) == 1
    assert (
        capsys.readouterr().err
        == "seed: SeedConflictError: record home: its ccy is stored differently from the file's\n"
    )
    assert len(world.household.audit) == audit


def test_a_run_prints_what_it_wrote_and_a_second_run_what_it_found(
    fake_target: list[SeedTarget], capsys: pytest.CaptureFixture[str]
) -> None:
    """MA-110 AC4: the command seeds, then a second run writes nothing; it prints counts, never a figure."""
    assert run("--target", "local", "--file", str(V5), env=LOCAL_ENV) == 0
    first = capsys.readouterr().out.splitlines()
    assert first[0] == (
        "seed local mypaisa-local-core: household 1 written, 0 found; rates 1 written, 0 found; kinds 46 written, "
        "0 found; members 3 written, 0 found; records 103 written, 0 found; events 179 written, 0 found; "
        "103 records verified"
    )
    assert first[1].startswith("left out: ")
    assert run("--target", "local", "--file", str(V5), env=LOCAL_ENV) == 0
    second = capsys.readouterr().out.splitlines()
    assert second[0] == (
        "seed local mypaisa-local-core: household 0 written, 1 found; rates 0 written, 1 found; kinds 0 written, "
        "46 found; members 0 written, 3 found; records 0 written, 103 found; events 0 written, 179 found; "
        "103 records verified"
    )
    assert [t.table for t in fake_target] == [LOCAL_TABLE, LOCAL_TABLE]


def test_a_refused_file_is_exit_1_naming_each_fault_with_nothing_connected(
    tmp_path: Path, fake_target: list[SeedTarget], capsys: pytest.CaptureFixture[str]
) -> None:
    figures = plain_v5()
    cast("list[Json]", figures["assets"])[0]["colour"] = "teal-77"
    path = checkout_copy(tmp_path, figures)
    assert run("--target", "local", "--file", str(path), env=LOCAL_ENV) == 1
    err = capsys.readouterr().err.splitlines()
    assert err[0] == "seed: the figure file is refused: 1 fault(s); nothing written"
    assert err[1].endswith(".colour: a key the seed does not read")
    assert "teal-77" not in "\n".join(err)
    assert fake_target == []


def test_no_table_is_exit_1_saying_what_makes_it(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def no_table(target: SeedTarget) -> SeedPorts:
        msg = f"no table {target.table}: run stack.sh up first"
        raise NoTableError(msg)

    monkeypatch.setattr(cli, "connect", no_table)
    assert run("--target", "local", "--file", str(V5), env=LOCAL_ENV) == 1
    assert capsys.readouterr().err == "seed: NoTableError: no table mypaisa-local-core: run stack.sh up first\n"


# ---------- the wiring ----------


def test_a_local_client_sends_the_dummy_pair_to_loopback(monkeypatch: pytest.MonkeyPatch) -> None:
    made: list[dict[str, object]] = []

    def client(service: str, **kwargs: object) -> object:
        made.append({"service": service, **kwargs})
        return object()

    monkeypatch.setattr(boto3, "client", client)
    wiring.client_for(SeedTarget("local", LOCAL_TABLE, LOOPBACK, REGION, "household", V5))
    wiring.client_for(SeedTarget("dev", DEV_TABLE, None, REGION, "household", V5))
    local, dev = made
    assert local["service"] == "dynamodb"
    assert (local["endpoint_url"], local["aws_access_key_id"], local["aws_secret_access_key"]) == (
        LOOPBACK,
        "local",
        "local",
    )
    assert local["region_name"] == "us-east-1"
    assert "endpoint_url" not in dev
    assert "aws_access_key_id" not in dev, "dev takes the default chain"
    assert dev["region_name"] == "us-east-1"


@pytest.mark.parametrize(
    ("target", "says"), [("local", "run stack.sh up first"), ("dev", "MA-26's Terraform makes it")]
)
def test_a_missing_table_is_named_with_what_makes_it(target: str, says: str) -> None:
    client = TableClient(client_error("ResourceNotFoundException", "DescribeTable"))
    to = SeedTarget(cast("Any", target), "mypaisa-test-x", None, REGION, "household", V5)
    with pytest.raises(NoTableError, match=f"no table mypaisa-test-x: {says}"):
        wiring.connect(to, client=cast("DynamoDBClient", client))


def test_another_failure_to_read_the_table_is_not_taken_for_a_missing_one() -> None:
    client = TableClient(client_error("AccessDeniedException", "DescribeTable"))
    with pytest.raises(ClientError):
        wiring.connect(SeedTarget("local", "t", LOOPBACK, REGION, "p", V5), client=cast("DynamoDBClient", client))


@pytest.fixture
def moto_env(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Iterator[None]:
    """moto's AWS, with a made-up key pair in the environment so the default chain never reaches a real profile."""
    monkeypatch.setattr(boto3, "client", REAL_CLIENT)  # moto's own, for these tests alone
    for name in (
        "AWS_PROFILE",
        "AWS_DEFAULT_PROFILE",
        "AWS_SESSION_TOKEN",
        "AWS_ENDPOINT_URL",
        "AWS_ENDPOINT_URL_DYNAMODB",
    ):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", str(tmp_path / "none-config"))
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", str(tmp_path / "none-credentials"))
    with mock_aws():
        yield


@pytest.mark.usefixtures("moto_env")
def test_the_dev_client_is_built_for_us_east_1_and_finds_its_table_under_moto() -> None:
    target = resolve_target("dev", file=V5, table=None, portfolio="household", env=DEV_ENV)
    with pytest.raises(NoTableError, match="no table mypaisa-dev-core: MA-26's Terraform makes it"):
        wiring.connect(target)
    client = wiring.client_for(target)
    assert client.meta.region_name == "us-east-1"
    aws.ensure_table(client, DEV_TABLE)
    ports = wiring.connect(target, clock=FixedClock(T0))
    assert isinstance(ports, SeedPorts)


# ---------- an endpoint that does not answer, and dev's endpoint (R1-a5, R1-f7) ----------


def closed_port() -> int:
    """A loopback port nothing listens on: one the system just gave out and took back."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def test_a_closed_endpoint_is_a_named_refusal_not_a_traceback(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """R1-a5: the command against DynamoDB Local that is not up ends in one line saying what to do, exit 1, with
    nothing written; never botocore's traceback."""
    monkeypatch.setattr(boto3, "client", REAL_CLIENT)  # a real client, to a loopback port nothing answers on
    env = {**LOCAL_ENV, "MYPAISA_DYNAMODB_ENDPOINT": f"http://127.0.0.1:{closed_port()}"}
    assert run("--target", "local", "--file", str(V5), env=env) == 1
    captured = capsys.readouterr()
    assert captured.err == (
        "seed: UnreachableError: DynamoDB Local is not answering at the endpoint: run stack.sh up first\n"
    )
    assert captured.out == ""


@pytest.mark.parametrize(
    ("target", "fails", "says"),
    [
        ("local", EndpointConnectionError(endpoint_url=LOOPBACK), wiring.LOCAL_DOWN),
        ("local", NoCredentialsError(), wiring.LOCAL_DOWN),
        ("dev", EndpointConnectionError(endpoint_url=AWS_DYNAMODB), wiring.DEV_DOWN),
        ("dev", NoCredentialsError(), wiring.DEV_NO_CREDENTIALS),
    ],
)
def test_an_endpoint_that_does_not_answer_or_no_credentials_is_named(target: str, fails: Exception, says: str) -> None:
    """R1-a5: botocore's own errors (BotoCoreError, NoCredentialsError among them) become an `UnreachableError` saying
    what to do; the cause stays chained for anyone who reads the traceback of a call outside the command."""
    to = SeedTarget(cast("Any", target), "mypaisa-test-x", None, REGION, "household", V5)
    with pytest.raises(UnreachableError) as raised:
        wiring.connect(to, client=cast("DynamoDBClient", TableClient(fails)))
    assert str(raised.value) == says
    assert raised.value.__cause__ is fails


@pytest.mark.parametrize(
    "meta",
    [
        Meta(endpoint_url="http://127.0.0.1:8000"),
        Meta(endpoint_url="https://dynamodb-fips.us-east-1.amazonaws.com"),
        Meta(endpoint_url="https://dynamodb.eu-west-1.amazonaws.com", region_name="eu-west-1"),
        Meta(region_name="eu-west-1"),
    ],
)
def test_a_dev_client_sent_anywhere_but_awss_own_dynamodb_in_us_east_1_is_refused(meta: Meta) -> None:
    """R1-f7: dev's client must talk to AWS's own DynamoDB in us-east-1, checked on the client itself before any
    call, so an endpoint the guards never see (an AWS config file's) is refused too."""
    client = TableClient(AssertionError("the table was read"), meta)
    target = SeedTarget("dev", DEV_TABLE, None, REGION, "household", V5)
    with pytest.raises(SeedRefusedError, match=f"dev writes only to {AWS_DYNAMODB}"):
        wiring.connect(target, client=cast("DynamoDBClient", client))


def test_a_local_client_is_not_held_to_awss_endpoint() -> None:
    client = TableClient(client_error("ResourceNotFoundException", "DescribeTable"), Meta(endpoint_url=LOOPBACK))
    target = SeedTarget("local", LOCAL_TABLE, LOOPBACK, REGION, "household", V5)
    with pytest.raises(NoTableError):
        wiring.connect(target, client=cast("DynamoDBClient", client))


@pytest.mark.usefixtures("moto_env")
def test_an_endpoint_in_the_aws_config_file_is_refused_for_dev(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """R1-f7: an `endpoint_url` in the AWS config file's profile reaches boto3 past the environment's guards; the
    command refuses the client it makes, exit 2, before it reads or writes anything."""
    config = tmp_path / "none-config"  # the file moto_env points AWS_CONFIG_FILE at
    config.write_text("[default]\nendpoint_url = http://127.0.0.1:9\n", encoding="utf-8")
    target = resolve_target("dev", file=V5, table=None, portfolio="household", env=DEV_ENV)
    assert wiring.client_for(target).meta.endpoint_url == "http://127.0.0.1:9", "the config file reached the client"
    assert run("--target", "dev", "--file", str(V5), env=DEV_ENV) == 2
    assert capsys.readouterr().err == (
        f"seed: refused: dev writes only to {AWS_DYNAMODB}: the AWS config sends this client elsewhere\n"
    )


@pytest.mark.usefixtures("moto_env")
def test_the_dev_client_built_with_no_config_talks_to_awss_own_dynamodb() -> None:
    client = wiring.client_for(resolve_target("dev", file=V5, table=None, portfolio="household", env=DEV_ENV))
    assert (client.meta.endpoint_url, client.meta.region_name) == (AWS_DYNAMODB, "us-east-1")

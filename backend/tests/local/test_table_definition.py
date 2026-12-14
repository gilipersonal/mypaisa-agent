"""The local stack's table is the one Terraform makes (MA-387): same keys, same types, on demand, the same time to live
(MA-393), and nothing else. Read from the module's own HCL, so a change to either side fails here until the other
follows. Every argument and nested block the core table may carry is named; one more (an index, a stream) fails here
until the local table has it too. The TTL block must be there, once: a module with none fails closed.

The local side is read twice: from `config`, and from a table `aws.ensure_table` makes on moto in this process, so the
code that makes the table is held to the same shape as the constants it reads."""

import re
import socket
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import TYPE_CHECKING

import boto3
import httpx
import pytest
from botocore.exceptions import ClientError
from botocore.stub import Stubber

from local import aws, config

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

MODULE = Path(__file__).resolve().parents[3] / "infra/modules/mypaisa/main.tf"
ALLOWED_ARGUMENTS = frozenset({"name", "billing_mode", "hash_key", "range_key", "deletion_protection_enabled"})
ALLOWED_BLOCKS = frozenset({"attribute", "point_in_time_recovery", "lifecycle", "ttl"})
TTL_ARGUMENTS = frozenset({"attribute_name", "enabled"})


def core_table(text: str | None = None) -> str:
    """The core table's block, its outer braces included."""
    text = MODULE.read_text(encoding="utf-8") if text is None else text
    start = text.index('resource "aws_dynamodb_table" "core"')
    depth, i = 0, text.index("{", start)
    for j in range(i, len(text)):
        depth += {"{": 1, "}": -1}.get(text[j], 0)
        if depth == 0:
            return text[i : j + 1]
    message = "the core table's block never closes"
    raise AssertionError(message)


def nested_spans(inner: str) -> list[tuple[int, int]]:
    """Where each nested block's braces open and close. Strings are masked first: the braces in one
    ("${local.prefix}-core") are text, not blocks."""
    masked = re.sub(r'"(?:\\.|[^"\\])*"', lambda m: '"' + "_" * (len(m[0]) - 2) + '"', inner)
    spans: list[tuple[int, int]] = []
    depth, opened = 0, 0
    for j, ch in enumerate(masked):
        if ch == "{":
            opened = j if depth == 0 else opened
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0:
                message = "a nested block closes twice"
                raise AssertionError(message)
            if depth == 0:
                spans.append((opened, j))
    if depth != 0 or masked.count('"') % 2:
        message = "a nested block or a string never closes"
        raise AssertionError(message)
    return spans


def split_block(block: str) -> tuple[str, list[tuple[str, str]]]:
    """The block's own top-level text, with every nested block cut out, and the nested blocks as (name, body)."""
    inner = re.sub(r"(?m)^\s*(#|//).*$", "", block.strip())
    if not (inner.startswith("{") and inner.endswith("}")):
        message = "not a block in braces"
        raise AssertionError(message)
    inner = inner[1:-1]
    top: list[str] = []
    nested: list[tuple[str, str]] = []
    done = 0
    for opened, closed in nested_spans(inner):
        before = inner[done:opened]
        head = re.search(r"([A-Za-z_][\w-]*)\s*$", before)
        if head is None:
            message = "a nested block with no name"
            raise AssertionError(message)
        top.append(before[: head.start()])
        nested.append((head[1], inner[opened + 1 : closed]))
        done = closed + 1
    top.append(inner[done:])
    return "".join(top), nested


def top_value(top: str, argument: str) -> str:
    found = re.findall(rf'(?m)^\s*{argument}\s*=\s*"([^"]*)"', top)
    if len(found) != 1:
        message = f"{argument}: {len(found)} values at the top level, not one"
        raise AssertionError(message)
    return found[0]


def assert_matches(block: str) -> None:
    """Raises AssertionError, naming what differs, unless the block is the local table's shape and holds only what the
    allow-lists name."""
    top, nested = split_block(block)
    arguments = set(re.findall(r"(?m)^\s*([A-Za-z_][\w-]*)\s*=", top))
    if extra := arguments - ALLOWED_ARGUMENTS:
        message = f"arguments the local table does not have: {sorted(extra)}"
        raise AssertionError(message)
    if extra := {name for name, _ in nested} - ALLOWED_BLOCKS:
        message = f"blocks the local table does not have: {sorted(extra)}"
        raise AssertionError(message)
    keys = (top_value(top, "hash_key"), top_value(top, "range_key"))
    if keys != tuple(name for name, _ in config.TABLE_KEYS):
        message = f"keys {keys}, the local table's {config.TABLE_KEYS}"
        raise AssertionError(message)
    billing = top_value(top, "billing_mode")
    if billing != config.TABLE_BILLING:
        message = f"billing_mode {billing}, the local table's {config.TABLE_BILLING}"
        raise AssertionError(message)
    attributes: set[tuple[str, str]] = set()
    for name, body in nested:
        if name == "attribute":
            attributes.add((top_value(body, "name"), top_value(body, "type")))
    if attributes != set(config.TABLE_ATTRIBUTES):
        message = f"attributes {sorted(attributes)}, the local table's {sorted(config.TABLE_ATTRIBUTES)}"
        raise AssertionError(message)
    assert_ttl_matches([body for name, body in nested if name == "ttl"])


def terraform_ttl(bodies: list[str]) -> tuple[str, bool]:
    """The one ttl block's attribute name and whether it is on. Anything else in it, a second block, or none at all is
    refused: the local table always has its TTL, so a module with none differs from it."""
    if len(bodies) != 1:
        message = f"ttl: {len(bodies)} blocks, not one (the local table's TTL is on {config.TABLE_TTL_ATTRIBUTE})"
        raise AssertionError(message)
    top, nested = split_block("{" + bodies[0] + "}")
    if nested:
        message = f"ttl: nested blocks the local table does not have: {sorted(name for name, _ in nested)}"
        raise AssertionError(message)
    if extra := set(re.findall(r"(?m)^\s*([A-Za-z_][\w-]*)\s*=", top)) - TTL_ARGUMENTS:
        message = f"ttl: arguments the local table does not have: {sorted(extra)}"
        raise AssertionError(message)
    enabled = re.findall(r"(?m)^\s*enabled\s*=\s*([^\s#]+)", top)
    if len(enabled) != 1 or enabled[0] not in {"true", "false"}:
        message = f"ttl enabled: {enabled}, not one true or false"
        raise AssertionError(message)
    return top_value(top, "attribute_name"), enabled[0] == "true"


def assert_ttl_matches(bodies: list[str]) -> None:
    attribute, enabled = terraform_ttl(bodies)
    if not enabled:
        message = f"ttl is off, the local table's is on {config.TABLE_TTL_ATTRIBUTE}"
        raise AssertionError(message)
    if attribute != config.TABLE_TTL_ATTRIBUTE:
        message = f"ttl attribute_name {attribute}, the local table's {config.TABLE_TTL_ATTRIBUTE}"
        raise AssertionError(message)


def test_the_local_table_has_terraforms_keys_types_and_billing_and_nothing_more() -> None:
    assert_matches(core_table())


def insert_block(block: str, addition: str) -> str:
    """The block with `addition` put in just before its closing brace."""
    return re.sub(r"\}\s*$", addition + "\n}", block)


MUTATIONS: list[tuple[Callable[[str], str], str]] = [
    (lambda b: re.sub(r'(hash_key\s*=\s*)"pk"', r'\1"id"', b), r"keys \('id', 'sk'\)"),
    (lambda b: re.sub(r'(range_key\s*=\s*)"sk"', r'\1"sort"', b), r"keys \('pk', 'sort'\)"),
    (lambda b: re.sub(r'(name\s*=\s*"sk"\s*type\s*=\s*)"S"', r'\1"N"', b), r"attributes .*'sk', 'N'"),
    (
        lambda b: re.sub(r'(billing_mode\s*=\s*)"PAY_PER_REQUEST"', r'\1"PROVISIONED"', b),
        "billing_mode PROVISIONED",
    ),
    (
        lambda b: insert_block(
            b, 'global_secondary_index {\n  name = "by-sk"\n  hash_key = "sk"\n  projection_type = "ALL"\n}'
        ),
        r"blocks .*global_secondary_index",
    ),
    (lambda b: insert_block(b, "stream_enabled = true"), r"arguments .*stream_enabled"),
    (lambda b: re.sub(r'(?m)^\s*range_key\s*=\s*"sk"\s*$', "", b), "range_key: 0 values"),
    (lambda b: re.sub(r'(attribute_name\s*=\s*)"expires_at"', r'\1"expires"', b), "ttl attribute_name expires,"),
    (lambda b: re.sub(r"(ttl\s*\{[^}]*enabled\s*=\s*)true", r"\1false", b), "ttl is off"),
    (lambda b: re.sub(r"(?m)^\s*ttl\s*\{[^}]*\}", "", b), "ttl: 0 blocks"),
    (lambda b: insert_block(b, 'ttl {\n  attribute_name = "expires_at"\n  enabled = true\n}'), "ttl: 2 blocks"),
    (lambda b: re.sub(r"(ttl\s*\{)", r'\1\n    stream_view_type = "KEYS_ONLY"', b), r"ttl: arguments .*stream_view"),
]


@pytest.mark.parametrize(
    ("mutation", "refusal"),
    MUTATIONS,
    ids=[
        "hash-key",
        "range-key",
        "attribute-type",
        "billing",
        "gsi",
        "stream",
        "no-range-key",
        "ttl-attribute",
        "ttl-off",
        "ttl-missing",
        "ttl-twice",
        "ttl-extra-argument",
    ],
)
def test_a_changed_table_is_refused(mutation: Callable[[str], str], refusal: str) -> None:
    block = core_table()
    changed = mutation(block)
    assert changed != block, "the mutation must land, or this test proves nothing"
    with pytest.raises(AssertionError, match=refusal):
        assert_matches(changed)


def test_a_key_inside_a_nested_block_is_not_read_as_the_tables() -> None:
    """With the top-level range key moved into an allowed nested block, it must not stand in for the table's own."""
    block = re.sub(r'(?m)^\s*range_key\s*=\s*"sk"\s*$', "", core_table())
    block = re.sub(r"(point_in_time_recovery\s*\{)", '\\1\n    range_key = "sk"', block)
    assert 'range_key = "sk"' in block, "the mutation must land, or this test proves nothing"
    with pytest.raises(AssertionError, match="range_key: 0 values"):
        assert_matches(block)


def test_a_module_with_no_ttl_block_is_refused() -> None:
    """Fails closed: with every ttl block taken out (or none there yet), the local table's TTL has nothing to match."""
    block = re.sub(r"(?m)^\s*ttl\s*\{[^}]*\}", "", core_table())
    with pytest.raises(AssertionError, match="ttl: 0 blocks"):
        assert_matches(block)


# ---------- the table aws.ensure_table makes: on moto in this process, at a loopback port ----------


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind((config.HOST, 0))
        return int(probe.getsockname()[1])


@pytest.fixture(scope="module")
def moto_endpoint() -> Iterator[str]:
    port = free_port()
    server = aws.start_moto(port)
    yield f"http://{config.HOST}:{port}"
    server.stop()


@pytest.fixture
def dynamodb(moto_endpoint: str) -> DynamoDBClient:
    httpx.post(f"{moto_endpoint}/moto-api/reset", timeout=5).raise_for_status()
    return aws.connect(moto_endpoint).dynamodb


def described_ttl(dynamodb: DynamoDBClient, table: str) -> tuple[str | None, str | None]:
    got = dynamodb.describe_time_to_live(TableName=table)["TimeToLiveDescription"]
    return got.get("TimeToLiveStatus"), got.get("AttributeName")


def test_the_table_ensure_table_makes_has_terraforms_ttl(dynamodb: DynamoDBClient) -> None:
    status, attribute = described_ttl(dynamodb, config.TABLE)
    assert status == "ENABLED"
    attribute_tf, enabled_tf = terraform_ttl([body for name, body in split_block(core_table())[1] if name == "ttl"])
    assert (attribute, True) == (attribute_tf, enabled_tf) == (config.TABLE_TTL_ATTRIBUTE, True)


def test_making_the_table_again_leaves_its_ttl_as_it_was(dynamodb: DynamoDBClient) -> None:
    aws.ensure_table(dynamodb)  # a restart on a kept volume: DynamoDB refuses to turn on a TTL already on
    aws.ensure_table(dynamodb)
    assert described_ttl(dynamodb, config.TABLE) == ("ENABLED", config.TABLE_TTL_ATTRIBUTE)


def test_a_table_made_before_the_ttl_gets_it(dynamodb: DynamoDBClient) -> None:
    table = "mypaisa-test-before-ttl"
    dynamodb.create_table(
        TableName=table,
        BillingMode="PAY_PER_REQUEST",
        KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
        AttributeDefinitions=[
            {"AttributeName": "pk", "AttributeType": "S"},
            {"AttributeName": "sk", "AttributeType": "S"},
        ],
    )
    assert described_ttl(dynamodb, table)[0] == "DISABLED", "the table must start with no TTL, or this proves nothing"
    aws.ensure_table(dynamodb, table)
    assert described_ttl(dynamodb, table) == ("ENABLED", config.TABLE_TTL_ATTRIBUTE)


def test_a_ttl_on_another_attribute_is_refused_never_moved(dynamodb: DynamoDBClient) -> None:
    table = "mypaisa-test-other-ttl"
    dynamodb.create_table(
        TableName=table,
        BillingMode="PAY_PER_REQUEST",
        KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
        AttributeDefinitions=[
            {"AttributeName": "pk", "AttributeType": "S"},
            {"AttributeName": "sk", "AttributeType": "S"},
        ],
    )
    dynamodb.update_time_to_live(TableName=table, TimeToLiveSpecification={"Enabled": True, "AttributeName": "gone"})
    with pytest.raises(RuntimeError, match="time to live on gone, not expires_at"):
        aws.ensure_table(dynamodb, table)
    assert described_ttl(dynamodb, table) == ("ENABLED", "gone")


# ---------- a TTL another process turned on between the read and the write (Stubber, no network) ----------


def stubbed() -> tuple[DynamoDBClient, Stubber]:
    client: DynamoDBClient = boto3.client(  # pyright: ignore[reportUnknownMemberType]
        "dynamodb",
        endpoint_url=config.require_loopback(f"http://{config.HOST}:{free_port()}"),
        region_name=config.REGION,
        aws_access_key_id=aws.KEY,
        aws_secret_access_key=aws.KEY,
    )
    return client, Stubber(client)


def test_a_ttl_another_process_turned_on_first_is_accepted() -> None:
    client, stub = stubbed()
    table = {"TableName": config.TABLE}
    stub.add_response("describe_time_to_live", {"TimeToLiveDescription": {"TimeToLiveStatus": "DISABLED"}}, table)
    stub.add_client_error("update_time_to_live", "ValidationException", "TimeToLive is already enabled")
    stub.add_response(
        "describe_time_to_live",
        {"TimeToLiveDescription": {"TimeToLiveStatus": "ENABLED", "AttributeName": config.TABLE_TTL_ATTRIBUTE}},
        table,
    )
    with stub:
        aws.ensure_ttl(client)
    stub.assert_no_pending_responses()


def test_any_other_error_turning_the_ttl_on_is_raised() -> None:
    client, stub = stubbed()
    stub.add_response("describe_time_to_live", {"TimeToLiveDescription": {"TimeToLiveStatus": "DISABLED"}})
    stub.add_client_error("update_time_to_live", "ResourceNotFoundException", "no table")
    with stub, pytest.raises(ClientError, match="ResourceNotFoundException"):
        aws.ensure_ttl(client)

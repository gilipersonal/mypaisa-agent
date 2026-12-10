"""Against AWS's own DynamoDB Local (MA-387): the gate starts it (scripts/backend_gates.sh) and CI runs it as a service
container, so these fail, never skip, when it is not there. Each test makes a table of its own and drops it, so the
local stack's data is never read or touched."""

import os
import uuid
from collections.abc import Iterator
from typing import TYPE_CHECKING, Any

import boto3
import pytest
from botocore.exceptions import EndpointConnectionError

from local import aws, config

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

ENDPOINT = os.environ.get("MYPAISA_TEST_DYNAMODB_ENDPOINT", f"http://{config.HOST}:8000")


@pytest.fixture
def table() -> Iterator[tuple[Any, str]]:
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
    aws.ensure_table(client, name)
    yield client, name
    client.delete_table(TableName=name)


def test_dynamodb_local_makes_the_table_in_terraforms_shape(table: tuple[Any, str]) -> None:
    client, name = table
    described = client.describe_table(TableName=name)["Table"]
    assert tuple((k["AttributeName"], k["KeyType"]) for k in described["KeySchema"]) == config.TABLE_KEYS
    attributes = {(a["AttributeName"], a["AttributeType"]) for a in described["AttributeDefinitions"]}
    assert attributes == set(config.TABLE_ATTRIBUTES)
    assert described["BillingModeSummary"]["BillingMode"] == config.TABLE_BILLING


def test_making_the_table_again_keeps_what_it_holds_and_numbers_lose_their_trailing_zeros(
    table: tuple[Any, str],
) -> None:
    client, name = table
    key = {"pk": {"S": "HOUSEHOLD#h1"}, "sk": {"S": "RECORD#r1"}}
    client.put_item(TableName=name, Item={**key, "value": {"N": "2050.00"}})
    aws.ensure_table(client, name)  # a restart on a kept volume
    got = client.get_item(TableName=name, Key=key, ConsistentRead=True)["Item"]
    # DynamoDB keeps a number's value, not its digits: 2050.00 comes back as 2050. A figure that must show its pence
    # is formatted from the kind's currency, never from the stored string (MA-270's serde).
    assert got == {**key, "value": {"N": "2050"}}


def test_a_query_on_one_partition_returns_only_its_items_in_key_order(table: tuple[Any, str]) -> None:
    client, name = table
    for pk, sk in (("HOUSEHOLD#h1", "RECORD#b"), ("HOUSEHOLD#h1", "RECORD#a"), ("HOUSEHOLD#h2", "RECORD#a")):
        client.put_item(TableName=name, Item={"pk": {"S": pk}, "sk": {"S": sk}})
    got = client.query(
        TableName=name, KeyConditionExpression="pk = :p", ExpressionAttributeValues={":p": {"S": "HOUSEHOLD#h1"}}
    )["Items"]
    assert [i["sk"]["S"] for i in got] == ["RECORD#a", "RECORD#b"]

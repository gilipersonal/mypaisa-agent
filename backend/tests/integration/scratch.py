"""A scratch table for the integration tests that run on a fixed clock (MA-433).

These tests write items whose deadlines are worked out from a fixed instant (`NOW`, `T0`): a claim half an hour on, a
session or an idempotency key thirty days on. Once the real date passes a deadline, DynamoDB Local's time to live
deletes that item within about a second of its write, so a test that wrote it and reads it a moment later passes or
fails as a sweep happens to fall. The code checks every deadline itself and the TTL only tidies
(`scripts/local/config.py`), so these tables are made as `aws.ensure_table` makes the local table, then with the TTL
off: nothing the tests write is swept, whatever the date. `test_dynamodb_local.py` still proves the table's own TTL."""

from typing import TYPE_CHECKING

from local import aws, config

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient


def scratch_table(client: DynamoDBClient, name: str) -> None:
    """Make the table `name` as the local stack makes its own, then turn its time to live off."""
    aws.ensure_table(client, name)
    client.update_time_to_live(
        TableName=name, TimeToLiveSpecification={"Enabled": False, "AttributeName": config.TABLE_TTL_ATTRIBUTE}
    )
    if aws.ttl_attribute(client, name) is not None:
        msg = f"the scratch table {name} still has its time to live on"
        raise RuntimeError(msg)

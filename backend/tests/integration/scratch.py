"""A scratch table for the integration tests that run on a fixed clock (MA-433).

These tests write items whose deadlines are worked out from a fixed instant (`NOW`, `T0`): a claim half an hour on, a
session or an idempotency key thirty days on. Once the real date passes a deadline, DynamoDB Local's time to live
deletes that item within about a second of its write, so a test that wrote it and reads it a moment later passes or
fails as a sweep happens to fall. The code checks every deadline itself and the TTL only tidies
(`scripts/local/config.py`), so these tables are made as `aws.ensure_table` makes the local table, then with the TTL
off: nothing the tests write is swept, whatever the date. The table's own TTL is proved elsewhere:
`tests/local/test_table_definition.py` (the TTL `ensure_table` gives a table, as Terraform's), `ensure_ttl`'s refusal
inside every call here, and the control table `test_uow_identity.py` watches being swept."""

import re
from typing import TYPE_CHECKING

from local import aws, config

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

SCRATCH_NAME = re.compile(r"mypaisa-test-[0-9a-f]{12}")


def scratch_table(client: DynamoDBClient, name: str) -> None:
    """Make the table `name` as the local stack makes its own, then turn its time to live off. Only a scratch table's
    name on a DynamoDB Local on this machine, never the stack's own table; a table it made and could not finish is
    deleted again."""
    if not SCRATCH_NAME.fullmatch(name):
        msg = f"{name!r} is not a scratch table's name (mypaisa-test-<12 hex>)"
        raise ValueError(msg)
    config.require_loopback(client.meta.endpoint_url)
    aws.ensure_table(client, name)
    try:
        _ttl_off(client, name)
    except BaseException:
        client.delete_table(TableName=name)
        raise


def _ttl_off(client: DynamoDBClient, name: str) -> None:
    client.update_time_to_live(
        TableName=name, TimeToLiveSpecification={"Enabled": False, "AttributeName": config.TABLE_TTL_ATTRIBUTE}
    )
    if aws.ttl_attribute(client, name) is not None:
        msg = f"the scratch table {name} still has its time to live on"
        raise RuntimeError(msg)

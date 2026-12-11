"""The seed's composition root (MA-110): the one place the seed builds the registry's DynamoDB adapters and the write
service over them, as `api/container.py` will be the api's (MA-388).

A local client talks to DynamoDB Local on loopback with the dummy key pair `local`/`local` (MA-387), so a real
profile's keys never go anywhere; a dev client takes the default credential chain in us-east-1 and reads no secret.
Every record id the service registers is the file's (`PlannedIds`), and the clock is the system's: `recorded_at` and
the audit `ts` are when the seed ran, and the events' effective dates carry the history."""

from typing import TYPE_CHECKING

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from mypaisa_agent.registry.client import DynamoTable, error_code
from mypaisa_agent.registry.records import DynamoHousehold, DynamoKinds, DynamoMembers, DynamoRecords, DynamoUnitOfWork
from mypaisa_agent.repositories.records import Clock
from mypaisa_agent.repositories.system import SystemClock
from mypaisa_agent.seed.errors import NoTableError
from mypaisa_agent.seed.guards import SeedTarget
from mypaisa_agent.seed.run import PlannedIds, SeedPorts
from mypaisa_agent.services.records import RecordWriteService

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

LOCAL_KEY = "local"  # DynamoDB Local takes any pair; this one is never a credential (MA-387)
TIMEOUTS = Config(connect_timeout=5, read_timeout=30, retries={"max_attempts": 3, "mode": "standard"})


def client_for(target: SeedTarget) -> DynamoDBClient:
    """A DynamoDB client for the target: DynamoDB Local with the dummy pair, or AWS's own with the default chain."""
    # boto3-stubs types the services it installs; this call is dynamodb's, the rest of its overloads are unknown
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    if target.endpoint is None:
        return make("dynamodb", region_name=target.region, config=TIMEOUTS)
    return make(
        "dynamodb",
        region_name=target.region,
        endpoint_url=target.endpoint,
        aws_access_key_id=LOCAL_KEY,
        aws_secret_access_key=LOCAL_KEY,
        config=TIMEOUTS,
    )


def require_table(client: DynamoDBClient, target: SeedTarget) -> None:
    """The target's table is there, or a `NoTableError` saying what makes it."""
    try:
        client.describe_table(TableName=target.table)
    except ClientError as e:
        if error_code(e) != "ResourceNotFoundException":
            raise
        how = "run stack.sh up first" if target.target == "local" else "MA-26's Terraform makes it"
        msg = f"no table {target.table}: {how}"
        raise NoTableError(msg) from None


def connect(target: SeedTarget, *, client: DynamoDBClient | None = None, clock: Clock | None = None) -> SeedPorts:
    """The write service and the ports over the target's table."""
    dynamodb = client or client_for(target)
    require_table(dynamodb, target)
    table = DynamoTable(dynamodb, target.table)
    kinds, members, records = DynamoKinds(table), DynamoMembers(table), DynamoRecords(table)
    ids = PlannedIds()
    service = RecordWriteService(
        kinds=kinds,
        records=records,
        members=members,
        uow=DynamoUnitOfWork(table),
        clock=clock or SystemClock(),
        ids=ids,
    )
    return SeedPorts(
        service=service, kinds=kinds, members=members, records=records, household=DynamoHousehold(table), ids=ids
    )

"""The seed's composition root (MA-110): the one place the seed builds the registry's DynamoDB adapters and the write
service over them, as `api/container.py` will be the api's (MA-388).

A local client talks to DynamoDB Local on loopback with the dummy key pair `local`/`local` (MA-387), so a real
profile's keys never go anywhere; a dev client takes the default credential chain in us-east-1 and reads no secret.
Every record id the service registers is the file's (`PlannedIds`), and the clock is the system's: `recorded_at` and
the audit `ts` are when the seed ran, and the events' effective dates carry the history.

Before anything is read, `connect` checks that a dev client talks to AWS's own DynamoDB in us-east-1, whatever an AWS
config file or the environment set (R1-f7), and names an endpoint that does not answer, or a dev run with no
credentials, as an `UnreachableError` saying what to do, never a botocore traceback (R1-a5).

`empty` (MA-431) deletes every item in dev's table, for `seed.sh dev --replace`: the owner's alone, refused for any
other target or table, and only after the same checks as `connect`.

`connect_claim` (MA-416) builds the same write service over the same checks for a claim link (`claim.py`): the claim
and its audit row are written by the registry's unit of work, the system's alone.

`connect_keep` (MA-148) builds the documents service for the seed's keep (`keep.py`): the same table checks, and S3's
file store (`gateways/s3.py`) over the target's bucket, checked to be there before anything is written. A local
client talks to the S3 stand-in on loopback with the dummy pair `local`/`local`, path-style; a dev client takes the
default chain in us-east-1 and must talk to AWS's own S3, whatever an AWS config file says."""

import time
from collections.abc import Sequence
from typing import TYPE_CHECKING, Protocol

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError

from mypaisa_agent.gateways.s3 import S3FileStore
from mypaisa_agent.registry.client import DynamoTable, error_code
from mypaisa_agent.registry.documents import DynamoDocuments
from mypaisa_agent.registry.records import (
    DynamoHousehold,
    DynamoKinds,
    DynamoMembers,
    DynamoRates,
    DynamoRecords,
    DynamoUnitOfWork,
)
from mypaisa_agent.repositories.records import Clock
from mypaisa_agent.repositories.system import RandomIds, SystemClock
from mypaisa_agent.seed.claim import ClaimPorts
from mypaisa_agent.seed.errors import NoTableError, SeedRefusedError, UnreachableError
from mypaisa_agent.seed.guards import AWS_DYNAMODB, DEV_TABLE, REGION, KeepTarget, Target
from mypaisa_agent.seed.keep import KeepPorts
from mypaisa_agent.seed.run import PlannedIds, SeedPorts
from mypaisa_agent.services.documents import DocumentService
from mypaisa_agent.services.records import RecordWriteService

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient
    from mypy_boto3_dynamodb.type_defs import WriteRequestUnionTypeDef
    from mypy_boto3_s3 import S3Client

LOCAL_KEY = "local"  # DynamoDB Local takes any pair; this one is never a credential (MA-387)
LOCAL_DOWN = "DynamoDB Local is not answering at the endpoint: run stack.sh up first"
DEV_DOWN = "AWS's DynamoDB in us-east-1 is not answering: check the network, then run again"
DEV_NO_CREDENTIALS = "dev has no AWS credentials: sign in to the developer role first"
TIMEOUTS = Config(connect_timeout=5, read_timeout=30, retries={"max_attempts": 3, "mode": "standard"})
S3_TIMEOUTS = TIMEOUTS.merge(Config(signature_version="s3v4"))
S3_LOCAL = S3_TIMEOUTS.merge(Config(s3={"addressing_style": "path"}))
AWS_S3 = "https://s3.amazonaws.com"  # dev's one S3 endpoint: AWS's own, in us-east-1
S3_LOCAL_DOWN = "the S3 stand-in is not answering at MYPAISA_S3_ENDPOINT: run stack.sh up first"
S3_DEV_DOWN = "AWS's S3 is not answering, or refuses: check the network and the developer role, then run again"


class Where(Protocol):
    """Where a run writes: a seed's `SeedTarget`, a claim's `ClaimTarget` or an upgrade's `UpgradeTarget`, resolved by
    their guards."""

    @property
    def target(self) -> Target: ...
    @property
    def table(self) -> str: ...
    @property
    def endpoint(self) -> str | None: ...
    @property
    def region(self) -> str: ...


def client_for(target: Where) -> DynamoDBClient:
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


def require_aws(client: DynamoDBClient, target: Where) -> None:
    """A dev client talks to AWS's own DynamoDB in us-east-1, or a `SeedRefusedError`: an `endpoint_url` in an AWS
    config file's profile or services section, or another region, reaches the client past the guards (R1-f7)."""
    if target.target != "dev":
        return
    if (client.meta.endpoint_url, client.meta.region_name) != (AWS_DYNAMODB, REGION):
        msg = f"dev writes only to {AWS_DYNAMODB}: the AWS config sends this client elsewhere"
        raise SeedRefusedError(msg)


def require_table(client: DynamoDBClient, target: Where) -> None:
    """The target's table is there, or a `NoTableError` saying what makes it; an endpoint that does not answer, or a
    dev run with no credentials, is an `UnreachableError` saying what to do (R1-a5)."""
    try:
        client.describe_table(TableName=target.table)
    except ClientError as e:
        if error_code(e) != "ResourceNotFoundException":
            raise
        how = "run stack.sh up first" if target.target == "local" else "MA-26's Terraform makes it"
        msg = f"no table {target.table}: {how}"
        raise NoTableError(msg) from None
    except BotoCoreError as e:
        if target.target == "local":
            msg = LOCAL_DOWN
        else:
            msg = DEV_NO_CREDENTIALS if isinstance(e, NoCredentialsError) else DEV_DOWN
        raise UnreachableError(msg) from e


def _table(target: Where, client: DynamoDBClient | None) -> DynamoTable:
    """The target's table, once its client is checked and the table is there."""
    dynamodb = client or client_for(target)
    require_aws(dynamodb, target)
    require_table(dynamodb, target)
    return DynamoTable(dynamodb, target.table)


def _service(table: DynamoTable, members: DynamoMembers, clock: Clock, ids: PlannedIds) -> RecordWriteService:
    return RecordWriteService(
        kinds=DynamoKinds(table),
        records=DynamoRecords(table),
        members=members,
        uow=DynamoUnitOfWork(table),
        clock=clock,
        ids=ids,
    )


def connect(target: Where, *, client: DynamoDBClient | None = None, clock: Clock | None = None) -> SeedPorts:
    """The write service and the ports over the target's table."""
    table = _table(target, client)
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
        service=service,
        kinds=kinds,
        members=members,
        records=records,
        household=DynamoHousehold(table),
        rates=DynamoRates(table),
        ids=ids,
    )


BATCH = 25  # BatchWriteItem's most requests in one call
TRIES = 8  # sends of one batch's unprocessed deletes before the run stops, waiting longer each time


def empty(target: Where, *, replace: bool, client: DynamoDBClient | None = None) -> int:
    """Delete every item in dev's table (MA-431, `seed.sh dev --replace`), and return how many: the table's own key
    attributes, read from its key schema, are all a delete needs. Refused unless the run asked to replace and the target
    is dev's one table, before any client is made; unprocessed deletes are sent again, a few times, waiting longer each
    time, and the run stops with an `UnreachableError` if some are still left."""
    if not replace or target.target != "dev" or target.table != DEV_TABLE:
        msg = f"only {DEV_TABLE} is emptied, and only by seed.sh dev --replace"
        raise SeedRefusedError(msg)
    dynamodb = client or client_for(target)
    require_aws(dynamodb, target)
    require_table(dynamodb, target)
    schema = dynamodb.describe_table(TableName=target.table).get("Table", {}).get("KeySchema", [])
    if not schema:
        msg = f"{target.table} names no key schema: nothing deleted"
        raise UnreachableError(msg)
    names = {f"#k{i}": key["AttributeName"] for i, key in enumerate(schema)}
    pages = dynamodb.get_paginator("scan").paginate(
        TableName=target.table,
        ProjectionExpression=", ".join(names),
        ExpressionAttributeNames=names,
        ConsistentRead=True,
    )
    keys = [item for page in pages for item in page.get("Items", [])]
    for start in range(0, len(keys), BATCH):
        batch = keys[start : start + BATCH]
        requests: Sequence[WriteRequestUnionTypeDef] = [{"DeleteRequest": {"Key": key}} for key in batch]
        for attempt in range(TRIES):
            done = dynamodb.batch_write_item(RequestItems={target.table: requests})
            requests = list(done.get("UnprocessedItems", {}).get(target.table, []))
            if not requests:
                break
            time.sleep(0.1 * 2**attempt)
        if requests:
            msg = f"{target.table} is only partly emptied: DynamoDB kept refusing deletes; run again"
            raise UnreachableError(msg)
    return len(keys)


def connect_claim(target: Where, *, client: DynamoDBClient | None = None, clock: Clock | None = None) -> ClaimPorts:
    """The write service, the members and the clock a claim link is made with (MA-416), over the target's table."""
    table = _table(target, client)
    members, now = DynamoMembers(table), clock or SystemClock()
    return ClaimPorts(service=_service(table, members, now, PlannedIds()), members=members, clock=now)


def s3_client_for(target: KeepTarget) -> S3Client:
    """An S3 client for the keep's target: the stand-in on loopback with the dummy pair, or AWS's own with the default
    chain."""
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    if target.s3_endpoint is None:
        return make("s3", region_name=target.region, config=S3_TIMEOUTS)
    return make(
        "s3",
        region_name=target.region,
        endpoint_url=target.s3_endpoint,
        aws_access_key_id=LOCAL_KEY,
        aws_secret_access_key=LOCAL_KEY,
        config=S3_LOCAL,
    )


def require_bucket(client: S3Client, target: KeepTarget) -> None:
    """A dev client talks to AWS's own S3 in us-east-1 (else a `SeedRefusedError`), and the target's bucket is there
    and answers (else an `UnreachableError` saying what to do), before anything is written."""
    if target.target == "dev" and (client.meta.endpoint_url, client.meta.region_name) != (AWS_S3, REGION):
        msg = f"dev keeps files only in {AWS_S3}: the AWS config sends this client elsewhere"
        raise SeedRefusedError(msg)
    down = S3_LOCAL_DOWN if target.target == "local" else S3_DEV_DOWN
    try:
        client.head_bucket(Bucket=target.bucket)
    except ClientError as e:
        if error_code(e) in {"404", "NoSuchBucket"}:
            how = "stack.sh up makes it" if target.target == "local" else "MA-26's Terraform makes it"
            msg = f"no bucket {target.bucket}: {how}"
            raise UnreachableError(msg) from None
        raise UnreachableError(down) from e
    except BotoCoreError as e:
        raise UnreachableError(down) from e


def connect_keep(
    target: KeepTarget,
    *,
    client: DynamoDBClient | None = None,
    s3: S3Client | None = None,
    clock: Clock | None = None,
) -> KeepPorts:
    """The documents service over the target's table and bucket (MA-148), each checked first."""
    table = _table(target, client)
    files = s3 or s3_client_for(target)
    require_bucket(files, target)
    members, records, now = DynamoMembers(table), DynamoRecords(table), clock or SystemClock()
    writes = RecordWriteService(
        kinds=DynamoKinds(table),
        records=records,
        members=members,
        uow=DynamoUnitOfWork(table),
        clock=now,
        ids=RandomIds(),
    )
    documents = DynamoDocuments(table)
    service = DocumentService(
        documents=documents,
        files=S3FileStore(files, target.bucket),
        members=members,
        records=records,
        writes=writes,
        clock=now,
    )
    return KeepPorts(
        service=service, household=DynamoHousehold(table), members=members, records=records, documents=documents
    )

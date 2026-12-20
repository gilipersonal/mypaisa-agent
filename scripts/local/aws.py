# pyright: basic, reportTypedDictNotRequiredAccess=false
"""The stand-ins for DynamoDB, S3 and SQS. No credentials exist here: the clients carry a dummy pair and a loopback
endpoint (or, inside `compose.yaml`, a stand-in's service name).

Two ways to run (MA-387): moto in this process, one endpoint for all three (`start_moto`, then `connect`); or the
containers of `compose.yaml`, one endpoint each (`connect_services`): DynamoDB Local, ElasticMQ and, for S3, versitygw
on a volume since MA-148 (a moto server before it, which lost every file on a restart).
Either way the table, bucket and queues are made only if missing, so a database kept in a Docker volume survives a
restart with its data."""

import os
from collections.abc import Mapping
from dataclasses import dataclass
from typing import TYPE_CHECKING

import boto3
from botocore.exceptions import ClientError

from local import config
from mypaisa_agent.core.config import origin_host

if TYPE_CHECKING:
    from moto.server import ThreadedMotoServer
    from mypy_boto3_dynamodb import DynamoDBClient
    from mypy_boto3_s3 import S3Client
    from mypy_boto3_s3.type_defs import CORSConfigurationTypeDef
    from mypy_boto3_sqs import SQSClient


KEY = "local"  # the stand-ins take any pair; this is never a credential


@dataclass(frozen=True)
class Endpoints:
    """Where each stand-in answers."""

    dynamodb: str
    sqs: str
    s3: str


@dataclass(frozen=True)
class Stack:
    """What the local app and its workers talk to."""

    endpoint: str
    dynamodb: DynamoDBClient
    sqs: SQSClient
    s3: S3Client
    updates_url: str
    outbox_url: str
    work_url: str


def start_moto(port: int = config.MOTO_PORT) -> ThreadedMotoServer:
    from moto.server import ThreadedMotoServer  # noqa: PLC0415 - only the in-process mode needs moto

    server = ThreadedMotoServer(ip_address=config.HOST, port=port, verbose=False)
    server.start()
    return server


def connect(endpoint: str) -> Stack:
    """Clients for moto in this process, which answers for all three services at one endpoint."""
    return connect_services(Endpoints(dynamodb=endpoint, sqs=endpoint, s3=endpoint))


def client(service: str, endpoint: str):  # noqa: ANN201 - boto3's client type depends on the service name
    """A client for one stand-in, at a loopback endpoint (or a stand-in's name inside compose.yaml) alone."""
    return boto3.client(
        service,  # pyright: ignore[reportArgumentType, reportCallIssue]
        endpoint_url=config.require_loopback(endpoint),
        region_name=config.REGION,
        aws_access_key_id=KEY,
        aws_secret_access_key=KEY,
    )


def ensure_table(dynamodb: DynamoDBClient, table: str = config.TABLE) -> None:
    """The single table, in the shape Terraform makes it, unless it is already there; and its time to live, on a table
    made before MA-393 too."""
    try:
        dynamodb.create_table(
            TableName=table,
            BillingMode=config.TABLE_BILLING,
            KeySchema=[{"AttributeName": n, "KeyType": t} for n, t in config.TABLE_KEYS],  # type: ignore[misc]
            AttributeDefinitions=[{"AttributeName": n, "AttributeType": t} for n, t in config.TABLE_ATTRIBUTES],  # type: ignore[misc]
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ResourceInUseException":
            raise
    ensure_ttl(dynamodb, table)


def ttl_attribute(dynamodb: DynamoDBClient, table: str) -> str | None:
    """The attribute the table's time to live is on, or None while it is off (or being turned off)."""
    described = dynamodb.describe_time_to_live(TableName=table)["TimeToLiveDescription"]
    if described.get("TimeToLiveStatus") in {"ENABLED", "ENABLING"}:
        return described.get("AttributeName")
    return None


def ensure_ttl(dynamodb: DynamoDBClient, table: str = config.TABLE) -> None:
    """The table's time to live on config.TABLE_TTL_ATTRIBUTE, as Terraform sets it (MA-393). Turned on only when it is
    off, since DynamoDB refuses to turn on a TTL that is already on; a TTL on another attribute is refused, never moved,
    as DynamoDB moves one only after it has been off for an hour."""
    want = config.TABLE_TTL_ATTRIBUTE
    have = ttl_attribute(dynamodb, table)
    if have is None:
        try:
            dynamodb.update_time_to_live(
                TableName=table, TimeToLiveSpecification={"Enabled": True, "AttributeName": want}
            )
        except ClientError as e:
            # Another process (the api and the seed start together) turned it on between the read and the write.
            if e.response["Error"]["Code"] != "ValidationException":
                raise
        have = ttl_attribute(dynamodb, table)
    if have != want:
        message = f"the table {table} has its time to live on {have}, not {want}: scripts/local/stack.sh reset"
        raise RuntimeError(message)


def ensure_bucket(s3: S3Client, bucket: str = config.BUCKET) -> None:
    try:
        s3.create_bucket(Bucket=bucket)
    except ClientError as e:
        if e.response["Error"]["Code"] not in {"BucketAlreadyOwnedByYou", "BucketAlreadyExists"}:
            raise


def documents_cors_origins(environ: Mapping[str, str]) -> tuple[str, ...]:
    """The pages the documents bucket's CORS rule admits: those of the mode the api runs in, `MYPAISA_LOCAL_AUTH` in
    `environ` (stub when unset or empty, as `local_settings` reads it), and no other (F7). Cognito mode, the owner's and
    household-v5's for people: `config.LAPTOP_ORIGIN` alone. Stub mode: `config.STUB_ORIGIN`, the e2e preview's
    `config.E2E_ORIGIN`, and `MYPAISA_WEB_ORIGIN` when it names another page, which must be exactly an origin a browser
    sends (`origin_host`), as the api's own settings require. Any other mode, or a malformed origin, is a `ValueError`:
    the rule is never widened by a value it cannot read."""
    mode = environ.get(config.LOCAL_AUTH) or config.STUB
    if mode == config.COGNITO:
        return (config.LAPTOP_ORIGIN,)
    if mode != config.STUB:
        message = f"{config.LOCAL_AUTH} is {config.STUB} or {config.COGNITO}, not {mode!r}"
        raise ValueError(message)
    origins = [config.STUB_ORIGIN, config.E2E_ORIGIN]
    named = environ.get(config.WEB_ORIGIN)
    if named:
        origin_host(named, plain_http=True)  # a ValueError for anything a browser would not send as Origin
        if named not in origins:
            origins.append(named)
    return tuple(origins)


def documents_cors(origins: tuple[str, ...] | None = None) -> CORSConfigurationTypeDef:
    """The documents bucket's one CORS rule (config.DOCUMENTS_CORS_*, MA-148): the web app's viewer reads a kept file
    through its presigned link, GET and HEAD, asking for a Range, from `origins`, else the pages of the mode this
    process runs in (`documents_cors_origins` of its environment)."""
    allowed = origins if origins is not None else documents_cors_origins(os.environ)
    return {
        "CORSRules": [
            {
                "AllowedOrigins": list(allowed),
                "AllowedMethods": list(config.DOCUMENTS_CORS_METHODS),
                "AllowedHeaders": list(config.DOCUMENTS_CORS_ALLOWED_HEADERS),
                "ExposeHeaders": list(config.DOCUMENTS_CORS_EXPOSE_HEADERS),
                "MaxAgeSeconds": config.DOCUMENTS_CORS_MAX_AGE_S,
            }
        ]
    }


def ensure_cors(s3: S3Client, bucket: str = config.BUCKET) -> None:
    """Puts the documents bucket's CORS rule on every start, for the mode this process runs in. S3 (versitygw, moto)
    replaces a bucket's whole CORS configuration on each put, so a rule changed here, or a start in the other mode,
    reaches a bucket kept in a volume, and a second start leaves one rule. A refusal is raised: the viewer cannot open
    a file without it."""
    s3.put_bucket_cors(Bucket=bucket, CORSConfiguration=documents_cors())


def ensure_queue(sqs: SQSClient, name: str, attributes: dict[str, str]) -> str:
    """A queue's url, made only if missing: ElasticMQ's own config already declares the queues and their dead-letter
    queues (compose.yaml), so in Docker this only looks them up."""
    try:
        return sqs.get_queue_url(QueueName=name)["QueueUrl"]
    except ClientError as e:
        if e.response["Error"]["Code"] not in {"AWS.SimpleQueueService.NonExistentQueue", "QueueDoesNotExist"}:
            raise
    return sqs.create_queue(QueueName=name, Attributes=attributes)["QueueUrl"]  # type: ignore[arg-type]


def connect_services(endpoints: Endpoints) -> Stack:
    """Clients for each stand-in, and the table, buckets and queues the real stack has, under `mypaisa-local-` names:
    all four of Terraform's buckets (config.BUCKETS), the documents one being config.BUCKET, which alone gets the
    viewer's CORS rule, for the mode this process runs in (ensure_cors)."""
    dynamodb = client("dynamodb", endpoints.dynamodb)
    sqs = client("sqs", endpoints.sqs)
    s3 = client("s3", endpoints.s3)
    ensure_table(dynamodb)
    for bucket in config.BUCKETS:
        ensure_bucket(s3, bucket)
    ensure_cors(s3, config.BUCKET)
    return Stack(
        endpoint=endpoints.dynamodb,
        dynamodb=dynamodb,
        sqs=sqs,
        s3=s3,
        updates_url=ensure_queue(sqs, config.UPDATES_QUEUE, {"FifoQueue": "true"}),
        outbox_url=ensure_queue(sqs, config.OUTBOX_QUEUE, {"FifoQueue": "true"}),
        work_url=ensure_queue(sqs, config.WORK_QUEUE, {}),
    )

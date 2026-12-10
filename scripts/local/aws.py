# pyright: basic, reportTypedDictNotRequiredAccess=false
"""The stand-ins for DynamoDB, S3 and SQS. No credentials exist here: the clients carry a dummy pair and a loopback
endpoint (or, inside `compose.yaml`, a stand-in's service name).

Two ways to run (MA-387): moto in this process, one endpoint for all three (`start_moto`, then `connect`); or the
containers of `compose.yaml`, one endpoint each (`connect_services`): DynamoDB Local, ElasticMQ and a moto server.
Either way the table, bucket and queues are made only if missing, so a database kept in a Docker volume survives a
restart with its data."""

from dataclasses import dataclass
from typing import TYPE_CHECKING

import boto3
from botocore.exceptions import ClientError

from local import config

if TYPE_CHECKING:
    from moto.server import ThreadedMotoServer
    from mypy_boto3_dynamodb import DynamoDBClient
    from mypy_boto3_s3 import S3Client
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
    """The single table, in the shape Terraform makes it, unless it is already there."""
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


def ensure_bucket(s3: S3Client, bucket: str = config.BUCKET) -> None:
    try:
        s3.create_bucket(Bucket=bucket)
    except ClientError as e:
        if e.response["Error"]["Code"] not in {"BucketAlreadyOwnedByYou", "BucketAlreadyExists"}:
            raise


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
    all four of Terraform's buckets (config.BUCKETS), the documents one being config.BUCKET."""
    dynamodb = client("dynamodb", endpoints.dynamodb)
    sqs = client("sqs", endpoints.sqs)
    s3 = client("s3", endpoints.s3)
    ensure_table(dynamodb)
    for bucket in config.BUCKETS:
        ensure_bucket(s3, bucket)
    return Stack(
        endpoint=endpoints.dynamodb,
        dynamodb=dynamodb,
        sqs=sqs,
        s3=s3,
        updates_url=ensure_queue(sqs, config.UPDATES_QUEUE, {"FifoQueue": "true"}),
        outbox_url=ensure_queue(sqs, config.OUTBOX_QUEUE, {"FifoQueue": "true"}),
        work_url=ensure_queue(sqs, config.WORK_QUEUE, {}),
    )

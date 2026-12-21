"""The api's composition root (MA-388): the one module of the api that imports the registry, the gateways and AWS's
SDK, as `seed/wiring.py` is the seed's (MA-110). `lint-imports` holds that no other module of the api or core does.

`build_container` builds the registry's DynamoDB adapters over one client and the clock; it makes the client and calls
nothing, so building an app reads no table and needs no network. With `Settings.dynamodb_endpoint` set (DynamoDB Local
on the laptop) the client sends the dummy pair `local`/`local`, so a real profile's keys never go anywhere (MA-387);
without one it takes the default credential chain and reads no secret. A test, the local app and the parity gate pass
a `Container` of their own (fakes, or a client of theirs) instead.

Sign-in's ports (MA-75, MA-185, MA-416; docs/backend/auth-design.md §5.6): the unit of work and the table's sign-in
items (the registry's), and Google's signing keys over HTTPS (`gateways/google_keys.py`), always. Cognito's broker, its
key in SSM and its admin calls only where the settings name a pool, its web client and the key's parameter, all three
or none (stub mode and the tests that need no Cognito have none, and their sign-in routes answer 503). The admin calls
run on the laptop only as the local api's role, checked (§6.2); on dev and prod as the api Lambda's own role, which IAM
holds to its own pool, with no caller to check (MA-266, §7 step 4). Nothing is called here: the key is read from SSM,
and on the laptop the admin calls' caller checked, by the app at start (`on_start`, `api/app.py`'s lifespan); either
failing stops the app from starting.

The kept files (MA-148, docs/backend/files-design.md §3): `documents`, the table's `DOC#` and `DOCOF#` items, always;
`files`, S3's, only where the settings name `documents_bucket_name`, else `None` and opening a file answers 503. On
the laptop its client talks to the S3 stand-in at `s3_endpoint` with the dummy pair `local`/`local`, path-style, and
its links are signed for `s3_link_endpoint`, the loopback address the browser opens (the signature covers the host);
`core/config.py` refuses a bucket there without both, so the laptop never builds a client for AWS's own S3. Deployed,
one client with the default chain both writes and signs. Nothing is called here.

The writes go through `services/records.py`'s write service over `uow`: sign-in's items, a kept file's opening and,
since MA-459, a correction in place to a record."""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING

import boto3
from botocore.config import Config

from mypaisa_agent.core.config import Settings
from mypaisa_agent.gateways.cognito import CognitoAdmin, CognitoGateway
from mypaisa_agent.gateways.google_keys import GoogleKeys
from mypaisa_agent.gateways.s3 import S3FileStore
from mypaisa_agent.gateways.ssm import SsmBrokerKey
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.documents import DynamoDocuments
from mypaisa_agent.registry.identity import (
    DynamoClaimStore,
    DynamoIdentityIndex,
    DynamoPasskeyStore,
    DynamoPreAuthStore,
    DynamoSessionStore,
)
from mypaisa_agent.registry.records import (
    DynamoHousehold,
    DynamoKinds,
    DynamoMembers,
    DynamoRates,
    DynamoRecords,
    DynamoUnitOfWork,
)
from mypaisa_agent.repositories.documents import DocumentStore, FileStore
from mypaisa_agent.repositories.identity import (
    BrokerKey,
    ClaimStore,
    CognitoBroker,
    IdentityAdmin,
    IdentityIndex,
    IdentityUnitOfWork,
    PasskeyStore,
    PreAuthStore,
    ProviderKeys,
    SessionStore,
)
from mypaisa_agent.repositories.probes import ReadinessProbe
from mypaisa_agent.repositories.records import (
    Clock,
    HouseholdRepository,
    KindRepository,
    MemberRepository,
    RatesRepository,
    RecordRepository,
)
from mypaisa_agent.repositories.system import SystemClock

if TYPE_CHECKING:
    from mypy_boto3_cognito_idp import CognitoIdentityProviderClient
    from mypy_boto3_dynamodb import DynamoDBClient
    from mypy_boto3_s3 import S3Client
    from mypy_boto3_ssm import SSMClient
    from mypy_boto3_sts import STSClient

LOCAL_KEY = "local"  # DynamoDB Local takes any pair; this one is never a credential (MA-387)
TIMEOUTS = Config(connect_timeout=2, read_timeout=5, retries={"max_attempts": 3, "mode": "standard"})
# S3's: a 20 MB put needs longer than a read; SigV4 for every link; path-style for the laptop's stand-in.
S3_DEPLOYED = Config(
    connect_timeout=2, read_timeout=30, retries={"max_attempts": 3, "mode": "standard"}, signature_version="s3v4"
)
S3_LOCAL = S3_DEPLOYED.merge(Config(s3={"addressing_style": "path"}))
COGNITO_TOGETHER = "cognito_pool_id, cognito_web_client_id and broker_key_param are set together, or none of them"

type StartStep = Callable[[], Awaitable[None]]


@dataclass(frozen=True, slots=True)
class Container:
    """Every port the api's services read and write through, and the readiness probes `/v1/health/ready` asks.

    `broker`, `broker_key` and `identity_admin` are `None` where sign-in has no Cognito (stub mode, a test that needs
    none); the sign-in routes then answer 503 `sign_in_unavailable`. `files` is `None` where no documents bucket is
    named, and `documents` in a test's container that reads no kept file: opening one then answers 503
    `files_unavailable`, and a sheet lists no file (MA-148). `on_start` is what the app runs once as it starts
    (reading the broker key, checking the admin calls' caller), in order; a step that fails stops the start."""

    records: RecordRepository
    kinds: KindRepository
    members: MemberRepository
    household: HouseholdRepository
    rates: RatesRepository
    clock: Clock
    uow: IdentityUnitOfWork
    identities: IdentityIndex
    preauth: PreAuthStore
    sessions: SessionStore
    passkeys: PasskeyStore
    claims: ClaimStore
    google_keys: ProviderKeys
    broker: CognitoBroker | None = None
    broker_key: BrokerKey | None = None
    identity_admin: IdentityAdmin | None = None
    documents: DocumentStore | None = None
    files: FileStore | None = None
    probes: tuple[ReadinessProbe, ...] = ()
    on_start: tuple[StartStep, ...] = ()


def dynamodb_client(settings: Settings) -> DynamoDBClient:
    """A DynamoDB client for the settings: DynamoDB Local with the dummy pair at an endpoint, else AWS's own with the
    default chain, in `settings.aws_region`. Made, never called."""
    # boto3-stubs types the services it installs; this call is dynamodb's, the rest of its overloads are unknown
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    if settings.dynamodb_endpoint is None:
        return make("dynamodb", region_name=settings.aws_region, config=TIMEOUTS)
    return make(
        "dynamodb",
        region_name=settings.aws_region,
        endpoint_url=settings.dynamodb_endpoint,
        aws_access_key_id=LOCAL_KEY,
        aws_secret_access_key=LOCAL_KEY,
        config=TIMEOUTS,
    )


def file_store(settings: Settings) -> S3FileStore | None:
    """S3's file store over the documents bucket, or `None` where none is named (MA-148). On the laptop, a client for
    the stand-in at `s3_endpoint` and a signer for `s3_link_endpoint`, both with the dummy pair; deployed, one client
    with the default chain in `settings.aws_region`. Made, never called."""
    bucket = settings.documents_bucket_name
    if bucket is None:
        return None
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    if settings.s3_endpoint is None:
        deployed: S3Client = make("s3", region_name=settings.aws_region, config=S3_DEPLOYED)
        return S3FileStore(deployed, bucket)
    if settings.s3_link_endpoint is None:  # core/config.py refuses this at start; never reached
        msg = "the laptop's S3 stand-in needs s3_link_endpoint, the address the browser opens"
        raise ValueError(msg)

    def local(endpoint: str) -> S3Client:
        return make(
            "s3",
            region_name=settings.aws_region,
            endpoint_url=endpoint,
            aws_access_key_id=LOCAL_KEY,
            aws_secret_access_key=LOCAL_KEY,
            config=S3_LOCAL,
        )

    return S3FileStore(local(settings.s3_endpoint), bucket, signer=local(settings.s3_link_endpoint))


@dataclass(frozen=True, slots=True)
class CognitoPorts:
    """Cognito's three ports, as `cognito_ports` makes them, and what the app runs at start for them."""

    broker: CognitoBroker
    broker_key: BrokerKey
    identity_admin: IdentityAdmin
    on_start: tuple[StartStep, ...]


def cognito_ports(settings: Settings) -> CognitoPorts | None:
    """The broker over the pool's web client, the broker key from SSM and the admin calls: on the laptop as the local
    api's role, its caller checked at start (§6.2); on dev and prod as the process's own role, the api Lambda's
    (MA-266). Each is over a client made with the default chain in `settings.aws_region` and never called here; `None`
    where the settings name no pool. A pool, client or key named without the other two is a `ValueError`: the app does
    not start half set up."""
    named = (settings.cognito_pool_id, settings.cognito_web_client_id, settings.broker_key_param)
    if all(v is None for v in named):
        return None
    pool_id, client_id, key_param = named
    if pool_id is None or client_id is None or key_param is None:
        raise ValueError(COGNITO_TOGETHER)
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    cognito: CognitoIdentityProviderClient = make("cognito-idp", region_name=settings.aws_region, config=TIMEOUTS)
    ssm: SSMClient = make("ssm", region_name=settings.aws_region, config=TIMEOUTS)
    key = SsmBrokerKey(ssm, key_param)
    start: tuple[StartStep, ...] = (key.load,)
    if settings.environment == "local":
        sts: STSClient = make("sts", region_name=settings.aws_region, config=TIMEOUTS)
        admin = CognitoAdmin(cognito, sts, pool_id=pool_id)
        start = (*start, admin.check_caller)
    else:
        admin = CognitoAdmin(cognito, None, pool_id=pool_id)
    broker = CognitoGateway(cognito, pool_id=pool_id, client_id=client_id)
    return CognitoPorts(broker=broker, broker_key=key, identity_admin=admin, on_start=start)


def build_container(
    settings: Settings, *, dynamodb: DynamoDBClient | None = None, clock: Clock | None = None
) -> Container:
    """The registry's adapters over `dynamodb` (or a client made from the settings) on `settings.table`, Google's keys,
    Cognito's ports where the settings name a pool, S3's file store where they name a documents bucket, and `clock`
    (or the system's)."""
    table = DynamoTable(dynamodb or dynamodb_client(settings), settings.table)
    cognito = cognito_ports(settings)
    return Container(
        records=DynamoRecords(table),
        kinds=DynamoKinds(table),
        members=DynamoMembers(table),
        household=DynamoHousehold(table),
        rates=DynamoRates(table),
        clock=clock or SystemClock(),
        uow=DynamoUnitOfWork(table),
        identities=DynamoIdentityIndex(table),
        preauth=DynamoPreAuthStore(table),
        sessions=DynamoSessionStore(table),
        passkeys=DynamoPasskeyStore(table),
        claims=DynamoClaimStore(table),
        google_keys=GoogleKeys(),
        broker=None if cognito is None else cognito.broker,
        broker_key=None if cognito is None else cognito.broker_key,
        identity_admin=None if cognito is None else cognito.identity_admin,
        documents=DynamoDocuments(table),
        files=file_store(settings),
        on_start=() if cognito is None else cognito.on_start,
    )

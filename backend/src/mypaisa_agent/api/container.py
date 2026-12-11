"""The api's composition root (MA-388): the one module of the api that imports the registry and AWS's SDK, as
`seed/wiring.py` is the seed's (MA-110). `lint-imports` holds that no other module of the api or core does.

`build_container` builds the registry's DynamoDB adapters over one client and the clock; it makes the client and calls
nothing, so building an app reads no table and needs no network. With `Settings.dynamodb_endpoint` set (DynamoDB Local
on the laptop) the client sends the dummy pair `local`/`local`, so a real profile's keys never go anywhere (MA-387);
without one it takes the default credential chain and reads no secret. A test, the local app and the parity gate pass
a `Container` of their own (fakes, or a client of theirs) instead.

No unit of work here until H2 (MA-28): the api writes nothing yet."""

from dataclasses import dataclass
from typing import TYPE_CHECKING

import boto3
from botocore.config import Config

from mypaisa_agent.core.config import Settings
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.records import DynamoHousehold, DynamoKinds, DynamoMembers, DynamoRates, DynamoRecords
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
    from mypy_boto3_dynamodb import DynamoDBClient

LOCAL_KEY = "local"  # DynamoDB Local takes any pair; this one is never a credential (MA-387)
TIMEOUTS = Config(connect_timeout=2, read_timeout=5, retries={"max_attempts": 3, "mode": "standard"})


@dataclass(frozen=True, slots=True)
class Container:
    """Every port the api's services read through, and the readiness probes `/v1/health/ready` asks."""

    records: RecordRepository
    kinds: KindRepository
    members: MemberRepository
    household: HouseholdRepository
    rates: RatesRepository
    clock: Clock
    probes: tuple[ReadinessProbe, ...] = ()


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


def build_container(
    settings: Settings, *, dynamodb: DynamoDBClient | None = None, clock: Clock | None = None
) -> Container:
    """The registry's adapters over `dynamodb` (or a client made from the settings) on `settings.table`, and `clock`
    (or the system's)."""
    table = DynamoTable(dynamodb or dynamodb_client(settings), settings.table)
    return Container(
        records=DynamoRecords(table),
        kinds=DynamoKinds(table),
        members=DynamoMembers(table),
        household=DynamoHousehold(table),
        rates=DynamoRates(table),
        clock=clock or SystemClock(),
    )

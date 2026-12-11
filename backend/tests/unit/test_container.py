"""The api's composition root (MA-388, `api/container.py`): it builds the registry's adapters over one client on the
settings' table and calls nothing; at an endpoint it sends the dummy pair, so a profile's keys never go anywhere."""

import boto3
import pytest

from mypaisa_agent.api.container import LOCAL_KEY, build_container, dynamodb_client
from mypaisa_agent.core.config import Settings
from mypaisa_agent.registry.records import DynamoHousehold, DynamoKinds, DynamoMembers, DynamoRates, DynamoRecords
from mypaisa_agent.repositories.system import SystemClock
from tests.conftest import TEST_NOW
from tests.fakes import FakeDynamoClient, FixedClock


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    """No credential file or profile of the laptop's is read: the chain finds this dummy pair first."""
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_DYNAMODB", "AWS_SESSION_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    # boto3 caches its default session with the config file it read then; without this a session made here, over
    # /dev/null, outlives the test and a later boto3 client in the run cannot find the shell's own profile.
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


def test_the_table_is_the_environments_unless_named() -> None:
    assert Settings(environment="local").table == "mypaisa-local-core"
    assert Settings(environment="prod").table == "mypaisa-prod-core"
    assert Settings(environment="dev", table_name="mypaisa-test-home").table == "mypaisa-test-home"


def test_the_settings_are_read_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MYPAISA_DYNAMODB_ENDPOINT", "http://127.0.0.1:8000")
    monkeypatch.setenv("MYPAISA_TABLE_NAME", "mypaisa-local-home")
    monkeypatch.setenv("MYPAISA_AWS_REGION", "eu-west-2")
    settings = Settings()
    assert (settings.dynamodb_endpoint, settings.table, settings.aws_region) == (
        "http://127.0.0.1:8000",
        "mypaisa-local-home",
        "eu-west-2",
    )


def test_every_port_is_the_registrys_over_one_client_and_nothing_is_called() -> None:
    client = FakeDynamoClient()
    container = build_container(Settings(environment="local"), dynamodb=client, clock=FixedClock(TEST_NOW))  # pyright: ignore[reportArgumentType]
    assert isinstance(container.records, DynamoRecords)
    assert isinstance(container.kinds, DynamoKinds)
    assert isinstance(container.members, DynamoMembers)
    assert isinstance(container.household, DynamoHousehold)
    assert isinstance(container.rates, DynamoRates)
    assert container.clock.now() == TEST_NOW
    assert container.probes == ()
    assert client.calls == []


def test_with_no_clock_it_is_the_systems() -> None:
    container = build_container(Settings(environment="local"), dynamodb=FakeDynamoClient())  # pyright: ignore[reportArgumentType]
    assert isinstance(container.clock, SystemClock)


def test_at_an_endpoint_the_client_sends_the_dummy_pair() -> None:
    client = dynamodb_client(Settings(environment="local", dynamodb_endpoint="http://127.0.0.1:8000"))
    assert client.meta.endpoint_url == "http://127.0.0.1:8000"
    assert client.meta.region_name == "us-east-1"
    credentials = client._request_signer._credentials  # noqa: SLF001  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
    assert credentials.access_key == LOCAL_KEY  # pyright: ignore[reportUnknownMemberType]
    assert credentials.secret_key == LOCAL_KEY  # pyright: ignore[reportUnknownMemberType]


def test_with_no_endpoint_the_client_is_aws_own_in_the_settings_region() -> None:
    client = dynamodb_client(Settings(environment="dev", aws_region="us-east-1"))
    assert client.meta.endpoint_url == "https://dynamodb.us-east-1.amazonaws.com"
    credentials = client._request_signer._credentials  # noqa: SLF001  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType, reportUnknownVariableType]
    assert credentials.access_key == "testing"  # pyright: ignore[reportUnknownMemberType]

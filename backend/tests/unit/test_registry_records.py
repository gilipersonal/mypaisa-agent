"""MA-27: the record adapters read every page of a listing, and refuse an item at another schema version. MA-110: the
household's settings are read from their one item, consistently."""

from dataclasses import dataclass, field
from decimal import Decimal
from typing import TYPE_CHECKING, Any, cast

import pytest

from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.errors import SchemaVersionError
from mypaisa_agent.registry.keys import household_sk, key, member_sk
from mypaisa_agent.registry.records import DynamoHousehold, DynamoMembers, load
from mypaisa_agent.registry.serde import to_item
from tests.fakes import FakeDynamoClient

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

pytestmark = pytest.mark.anyio


def member_item(member_id: str) -> dict[str, Any]:
    item = to_item(Member(member_id=member_id, role=Role.MEMBER), key("PORTFOLIO#p1", member_sk(member_id)))
    return {**item, "schema_version": {"N": "1"}}


@dataclass
class PagedClient:
    """Answers each Query with the next of `pages`, as DynamoDB does past 1 MB, and records where each started."""

    pages: list[dict[str, Any]]
    starts: list[object] = field(default_factory=list[object])

    def query(self, **kwargs: Any) -> dict[str, Any]:
        self.starts.append(kwargs.get("ExclusiveStartKey"))
        return self.pages[len(self.starts) - 1]


async def test_a_listing_follows_every_page_to_the_last() -> None:
    last = {"pk": {"S": "PORTFOLIO#p1"}, "sk": {"S": "MEMBER#a"}}
    client = PagedClient(
        [
            {"Items": [member_item("a")], "Count": 1, "LastEvaluatedKey": last},
            {"Items": [member_item("b")], "Count": 1},
        ]
    )
    members = DynamoMembers(DynamoTable(cast("DynamoDBClient", client), "t"))
    assert [m.member_id for m in await members.all("p1")] == ["a", "b"]
    assert client.starts == [None, last]


def test_an_item_with_no_schema_version_or_another_is_refused() -> None:
    item = member_item("a")
    assert load(item, Member).member_id == "a"
    with pytest.raises(SchemaVersionError):
        load({**item, "schema_version": {"N": "2"}}, Member)
    with pytest.raises(SchemaVersionError):
        load({k: v for k, v in item.items() if k != "schema_version"}, Member)


SETTINGS = HouseholdSettings(default_growth_pct=Decimal(6), property_cagr_pct=Decimal("7.05"))


async def test_the_households_settings_are_read_from_their_one_item_consistently() -> None:
    item = {**to_item(SETTINGS, key("PORTFOLIO#p1", household_sk())), "schema_version": {"N": "1"}}
    client = FakeDynamoClient(answers={"get_item": {"Item": item}})
    household = DynamoHousehold(DynamoTable(cast("DynamoDBClient", client), "t"))
    assert await household.get("p1") == SETTINGS
    ((operation, asked),) = client.calls
    assert operation == "get_item"
    assert asked["Key"] == {"pk": {"S": "PORTFOLIO#p1"}, "sk": {"S": "HOUSEHOLD"}}
    assert asked["ConsistentRead"] is True


async def test_a_household_with_no_settings_reads_none_and_another_schema_is_refused() -> None:
    assert await DynamoHousehold(DynamoTable(cast("DynamoDBClient", FakeDynamoClient()), "t")).get("p1") is None
    item = {**to_item(SETTINGS, key("PORTFOLIO#p1", household_sk())), "schema_version": {"N": "2"}}
    client = FakeDynamoClient(answers={"get_item": {"Item": item}})
    with pytest.raises(SchemaVersionError):
        await DynamoHousehold(DynamoTable(cast("DynamoDBClient", client), "t")).get("p1")

"""MA-27: the record adapters read every page of a listing, and refuse an item at another schema version. MA-110: the
household's settings are read from their one item, consistently. MA-217: every event of the household is one paged
Query."""

from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Any, cast

import pytest

from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import Event, EventSource
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.errors import SchemaVersionError
from mypaisa_agent.registry.keys import event_sk, household_sk, key, member_sk
from mypaisa_agent.registry.records import DynamoHousehold, DynamoMembers, DynamoRecords, load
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
    asked: list[dict[str, Any]] = field(default_factory=list[dict[str, Any]])

    def query(self, **kwargs: Any) -> dict[str, Any]:
        self.asked.append(kwargs)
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


def event_item(record_id: str, seq: int) -> dict[str, Any]:
    event = Event(
        record_id=record_id,
        seq=seq,
        type=EventType.CONTRIBUTION if seq > 1 else EventType.OPENING,
        effective_date=date(2026, 1, seq),
        source=EventSource.CHAT,
        actor="arun",
        recorded_at=datetime(2026, 1, seq, tzinfo=UTC),
    )
    return {**to_item(event, key("PORTFOLIO#p1", event_sk(record_id, seq))), "schema_version": {"N": "1"}}


async def test_ma217_every_event_of_the_household_is_one_query_on_event_followed_to_its_last_page() -> None:
    """MA-217 (§5): `all_events` is one Query, begins_with EVENT#, read strongly and paged to the last page, in the
    order the table gives (record id, then seq)."""
    last = {"pk": {"S": "PORTFOLIO#p1"}, "sk": {"S": event_sk("a", 2)}}
    client = PagedClient(
        [
            {"Items": [event_item("a", 1), event_item("a", 2)], "Count": 2, "LastEvaluatedKey": last},
            {"Items": [event_item("b", 1)], "Count": 1},
        ]
    )
    records = DynamoRecords(DynamoTable(cast("DynamoDBClient", client), "t"))
    assert [(e.record_id, e.seq) for e in await records.all_events("p1")] == [("a", 1), ("a", 2), ("b", 1)]
    assert client.starts == [None, last]
    assert all(asked["ExpressionAttributeValues"][":prefix"] == {"S": "EVENT#"} for asked in client.asked)
    assert all(asked["ConsistentRead"] is True for asked in client.asked)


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

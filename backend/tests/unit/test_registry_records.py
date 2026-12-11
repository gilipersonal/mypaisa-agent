"""MA-27: the record adapters read every page of a listing, and refuse an item at another schema version."""

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, cast

import pytest

from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.errors import SchemaVersionError
from mypaisa_agent.registry.keys import key, member_sk
from mypaisa_agent.registry.records import DynamoMembers, load
from mypaisa_agent.registry.serde import to_item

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

"""Who is signed in, and the household's members (MA-412): Home's order and Home's refusal, a name the household knows
or the id, and a viewer answered with themselves alone. Every person here is made up."""

from datetime import UTC, datetime, timedelta

import pytest

from mypaisa_agent.api.schemas.members import members_out
from mypaisa_agent.core.errors import NotAMemberError
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.services.members import MembersService
from tests.fakes import FakeMembers, FakeStore

pytestmark = pytest.mark.anyio

PID = "household"
T0 = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)
AKASH = Member(member_id="akash", role=Role.OWNER, display_name="Akash", joined_at=T0)
MASHU = Member(member_id="mashu", role=Role.MEMBER, display_name="Mashu", joined_at=T0 + timedelta(seconds=1))
MANI = Member(member_id="mani", role=Role.MEMBER, joined_at=T0 + timedelta(seconds=2))
GUEST = Member(member_id="guest", role=Role.VIEWER, display_name="Guest", joined_at=T0 + timedelta(seconds=3))


def service_over(*members: Member) -> MembersService:
    store = FakeStore()
    for m in members:
        store.add_member(PID, m)
    return MembersService(members=FakeMembers(store))


def asking(member_id: str) -> Principal:
    return Principal(portfolio_id=PID, member_id=member_id)


async def test_ma412_a_member_gets_themselves_and_the_household_in_the_order_they_joined() -> None:
    answer = members_out(await service_over(GUEST, MANI, MASHU, AKASH).household(asking("mashu")))
    assert answer.me == "mashu"
    assert [(m.id, m.name, m.role) for m in answer.members] == [
        ("akash", "Akash", "owner"),
        ("mashu", "Mashu", "member"),
        ("mani", "mani", "member"),
        ("guest", "Guest", "viewer"),
    ]


async def test_ma412_a_member_with_no_name_is_named_by_their_id() -> None:
    answer = members_out(await service_over(AKASH, MANI).household(asking("mani")))
    assert answer.members[1].name == "mani"


async def test_ma412_a_viewer_gets_themselves_alone() -> None:
    answer = members_out(await service_over(AKASH, MASHU, GUEST).household(asking("guest")))
    assert answer.me == "guest"
    assert [(m.id, m.name, m.role) for m in answer.members] == [("guest", "Guest", "viewer")]


async def test_ma412_someone_the_household_does_not_hold_is_refused_403() -> None:
    with pytest.raises(NotAMemberError) as refused:
        await service_over(AKASH, MASHU).household(asking("stranger"))
    assert refused.value.code == "not_a_member"


async def test_ma412_another_households_member_is_a_stranger_here() -> None:
    store = FakeStore()
    store.add_member(PID, AKASH)
    store.add_member("elsewhere", Member(member_id="other", role=Role.OWNER))
    with pytest.raises(NotAMemberError):
        await MembersService(members=FakeMembers(store)).household(asking("other"))

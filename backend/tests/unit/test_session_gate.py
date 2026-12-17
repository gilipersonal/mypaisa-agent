"""`SessionGate` (MA-75; docs/backend/auth-design.md §3.5): a live session answers its member, and each refusal §3.5
names is held at its edge: the absolute and the idle limits to the microsecond, the member's epoch to the second, the
touch once an hour, a paused, left, missing or unlinked member, and a stub session anywhere but the laptop. Every person
here is made up."""

from datetime import UTC, datetime, timedelta

import pytest

from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import PausedError, SessionEndedError
from mypaisa_agent.domain.identity import Session, SessionWay
from mypaisa_agent.domain.members import Member, MemberStatus, Principal, Role
from mypaisa_agent.identity.secrets import new_token, token_hash
from mypaisa_agent.services.sessions import ENDED, SessionGate
from tests.fakes import FakeMembers, FakeSessionStore, FakeStore, FixedClock

pytestmark = pytest.mark.anyio

PID = "household"
NOW = datetime(2026, 12, 14, 9, 30, 15, 250_000, tzinfo=UTC)
MICRO = timedelta(microseconds=1)
HOUR = timedelta(hours=1)
LINK = {"google_sub": "1098765432", "cognito_username": "g_" + "a" * 32, "linked_at": NOW - timedelta(days=60)}
AKASH = Member.model_validate({"member_id": "akash", "role": Role.OWNER, "display_name": "Akash", **LINK})
LOCAL = Settings(environment="local", version="0")
DEV = Settings(environment="dev", version="0", web_origin="https://dashboard-dev.mypaisapp.com")


def session(  # noqa: PLR0913 - one session's fields, each defaulted to a live one
    token: str,
    *,
    member_id: str = "akash",
    way: SessionWay = SessionWay.GOOGLE,
    created: datetime = NOW - timedelta(days=5),
    seen: datetime = NOW - timedelta(minutes=5),
    idle_until: datetime | None = None,
    expires: datetime | None = None,
) -> Session:
    return Session(
        session_hash=token_hash(token),
        portfolio_id=PID,
        member_id=member_id,
        way=way,
        created_at=created,
        last_seen_at=seen,
        idle_until=idle_until or seen + timedelta(days=7),
        expires_at=expires or created + timedelta(days=30),
        label="Safari on a Mac",
    )


class World:
    """One household's members and sessions behind the gate, on a fixed clock."""

    def __init__(self, *members: Member, settings: Settings = DEV, now: datetime = NOW) -> None:
        self.store = FakeStore()
        for m in members:
            self.store.add_member(PID, m)
        self.sessions = FakeSessionStore(self.store)
        self.clock = FixedClock(now)
        self.gate = SessionGate(
            sessions=self.sessions, members=FakeMembers(self.store), clock=self.clock, settings=settings
        )

    def holds(self, s: Session) -> None:
        self.store.sessions[s.session_hash] = s


def akash(**changes: object) -> Member:
    return Member.model_validate({**AKASH.model_dump(), **changes})


async def test_ma75_a_live_session_answers_its_member_in_its_household() -> None:
    world, token = World(AKASH), new_token()
    world.holds(session(token))
    assert await world.gate.principal(token) == Principal(portfolio_id=PID, member_id="akash")


async def test_ma75_the_session_is_found_by_the_hash_of_the_cookie_never_by_the_cookie_itself() -> None:
    world, token = World(AKASH), new_token()
    world.store.sessions[token] = session(token)  # a store keyed by the raw value answers nothing
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)


async def test_ma75_a_value_no_session_has_is_session_ended() -> None:
    world = World(AKASH)
    world.holds(session(new_token()))
    with pytest.raises(SessionEndedError) as ended:
        await world.gate.principal(new_token())
    assert ended.value.code == "session_ended"


async def test_ma75_absolute_expiry_holds_at_its_instant_and_ends_a_microsecond_after() -> None:
    token = new_token()
    expires = NOW - timedelta(minutes=10)
    world = World(AKASH, now=expires)
    world.holds(
        session(token, created=expires - timedelta(days=30), seen=expires - timedelta(minutes=5), expires=expires)
    )
    assert (await world.gate.principal(token)).member_id == "akash"
    world.clock.tick(MICRO)
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)


async def test_ma75_idle_expiry_holds_at_its_instant_and_ends_a_microsecond_after() -> None:
    token = new_token()
    world = World(AKASH)
    made, seen = NOW - timedelta(days=8), NOW - timedelta(days=7)
    world.holds(session(token, created=made, seen=seen, idle_until=NOW))
    # Exactly at idle_until the session is still live (and, last seen 7 days ago, is touched on).
    assert (await world.gate.principal(token)).member_id == "akash"
    world.holds(session(token, created=made, seen=seen, idle_until=NOW - MICRO))
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)


async def test_ma75_a_session_made_before_the_epoch_has_ended_to_the_second() -> None:
    epoch = datetime(2026, 12, 14, 9, 0, 1, tzinfo=UTC)  # sign out everywhere: the next whole second after 09:00:00.4
    world = World(akash(session_epoch=epoch))
    cases = {
        epoch - timedelta(seconds=1): False,  # the second before the epoch
        epoch - MICRO: False,  # the sign-out's own browser, a moment before
        epoch: True,  # made on the epoch's second: after the sign-out, so live
        epoch + timedelta(seconds=1): True,
    }
    for created, live in cases.items():
        token = new_token()
        world.holds(session(token, created=created, seen=created))
        if live:
            assert (await world.gate.principal(token)).member_id == "akash", created
        else:
            with pytest.raises(SessionEndedError):
                await world.gate.principal(token)


async def test_ma75_a_member_with_no_epoch_keeps_every_live_session() -> None:
    world, token = World(akash(session_epoch=None)), new_token()
    world.holds(session(token, created=NOW - timedelta(days=29)))
    assert (await world.gate.principal(token)).member_id == "akash"


@pytest.mark.parametrize(
    "member",
    [
        pytest.param(None, id="missing"),
        pytest.param(akash(status=MemberStatus.LEFT), id="left"),
        pytest.param(Member(member_id="akash", role=Role.OWNER), id="unlinked"),
    ],
)
@pytest.mark.parametrize("way", [SessionWay.GOOGLE, SessionWay.PASSKEY])
async def test_ma75_a_missing_left_or_unlinked_member_ends_the_session(member: Member | None, way: SessionWay) -> None:
    world = World(*(m for m in (member,) if m is not None))
    token = new_token()
    world.holds(session(token, way=way))
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)
    assert world.sessions.touched == []


async def test_ma75_a_paused_member_is_refused_403_paused_and_their_session_is_not_touched() -> None:
    world, token = World(akash(status=MemberStatus.PAUSED)), new_token()
    world.holds(session(token, seen=NOW - timedelta(hours=3)))
    with pytest.raises(PausedError) as paused:
        await world.gate.principal(token)
    assert paused.value.code == "paused"
    assert world.sessions.touched == []


async def test_ma75_a_paused_member_whose_session_predates_the_epoch_is_ended_not_paused() -> None:
    world, token = World(akash(status=MemberStatus.PAUSED, session_epoch=NOW - HOUR)), new_token()
    world.holds(session(token, created=NOW - timedelta(days=1)))
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)


async def test_ma75_every_ended_session_is_told_in_the_same_words() -> None:
    world = World(AKASH, akash(member_id="gone", status=MemberStatus.LEFT))
    expired, gone = new_token(), new_token()
    world.holds(session(expired, created=NOW - timedelta(days=31), seen=NOW - timedelta(days=1)))
    world.holds(session(gone, member_id="gone"))
    details: set[str] = set()
    for token in (expired, gone, new_token()):
        with pytest.raises(SessionEndedError) as ended:
            await world.gate.principal(token)
        details.add(ended.value.detail)
    assert details == {ENDED}


@pytest.mark.parametrize(
    ("since_seen", "touched"),
    [
        pytest.param(timedelta(minutes=59, seconds=59), False, id="59m59s"),
        pytest.param(HOUR, False, id="exactly-an-hour"),
        pytest.param(HOUR + MICRO, True, id="an-hour-and-a-microsecond"),
        pytest.param(timedelta(days=3), True, id="three-days"),
    ],
)
async def test_ma75_a_session_last_seen_over_an_hour_ago_is_touched_on_seven_days(
    since_seen: timedelta, *, touched: bool
) -> None:
    world, token = World(AKASH), new_token()
    world.holds(session(token, seen=NOW - since_seen))
    await world.gate.principal(token)
    held = world.store.sessions[token_hash(token)]
    if touched:
        assert world.sessions.touched == [token_hash(token)]
        assert (held.last_seen_at, held.idle_until) == (NOW, NOW + timedelta(days=7))
    else:
        assert world.sessions.touched == []
        assert held.last_seen_at == NOW - since_seen


async def test_ma75_the_touch_moves_idle_on_by_the_settings_idle_days() -> None:
    settings = Settings(environment="dev", version="0", session_idle_days=3)
    world, token = World(AKASH, settings=settings), new_token()
    world.holds(session(token, seen=NOW - timedelta(hours=2)))
    await world.gate.principal(token)
    assert world.store.sessions[token_hash(token)].idle_until == NOW + timedelta(days=3)


async def test_ma75_an_ended_session_is_never_touched() -> None:
    world, token = World(AKASH), new_token()
    world.holds(session(token, created=NOW - timedelta(days=31), seen=NOW - timedelta(days=2)))
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)
    assert world.sessions.touched == []


@pytest.mark.parametrize("environment", ["dev", "prod"])
async def test_ma75_a_stub_session_is_refused_everywhere_but_the_laptop(environment: str) -> None:
    settings = Settings.model_validate({"environment": environment, "version": "0"})
    world, token = World(AKASH, settings=settings), new_token()
    world.holds(session(token, way=SessionWay.STUB))
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)


async def test_ma75_on_the_laptop_a_stub_session_answers_an_unlinked_household_v5_member() -> None:
    world, token = World(Member(member_id="mashu", role=Role.MEMBER), settings=LOCAL), new_token()
    world.holds(session(token, member_id="mashu", way=SessionWay.STUB))
    assert await world.gate.principal(token) == Principal(portfolio_id=PID, member_id="mashu")


async def test_ma75_on_the_laptop_a_stub_session_still_keeps_status_and_epoch() -> None:
    world = World(
        Member(member_id="gone", role=Role.MEMBER, status=MemberStatus.LEFT),
        Member(member_id="held", role=Role.MEMBER, status=MemberStatus.PAUSED),
        Member(member_id="ended", role=Role.MEMBER, session_epoch=NOW - HOUR),
        settings=LOCAL,
    )
    gone, held, ended = new_token(), new_token(), new_token()
    world.holds(session(gone, member_id="gone", way=SessionWay.STUB))
    world.holds(session(held, member_id="held", way=SessionWay.STUB))
    world.holds(session(ended, member_id="ended", way=SessionWay.STUB, created=NOW - timedelta(days=1)))
    with pytest.raises(SessionEndedError):
        await world.gate.principal(gone)
    with pytest.raises(PausedError):
        await world.gate.principal(held)
    with pytest.raises(SessionEndedError):
        await world.gate.principal(ended)


async def test_ma75_a_google_session_on_the_laptop_still_needs_a_linked_member() -> None:
    world, token = World(Member(member_id="mashu", role=Role.MEMBER), settings=LOCAL), new_token()
    world.holds(session(token, member_id="mashu", way=SessionWay.GOOGLE))
    with pytest.raises(SessionEndedError):
        await world.gate.principal(token)

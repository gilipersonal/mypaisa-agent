"""Who is asking, answered by the api's own session on every call (MA-75; docs/backend/auth-design.md §3.5).

`SessionGate` takes the value of the browser's session cookie and runs §3.5 exactly, in its order:

1. The `SESSION#` item under the value's hash (`identity/secrets.py`'s `token_hash`), read consistently by the store.
   None, `now` past its `expires_at` (absolute, `session_days`) or past its `idle_until` (`session_idle_days` since it
   was last seen): `SessionEndedError`. A stub session (`SessionWay.STUB`, made only by the laptop's stub mode, §6.4)
   is refused the same way unless `environment` is `local`.
2. The member, read consistently by the store. Missing, `left`, or with no Google or Apple link: `SessionEndedError`.
   A session made before the member's `session_epoch` (signing out everywhere, §3.7): `SessionEndedError`. A `paused`
   member: `PausedError`.
3. Once a live session was last seen more than an hour ago (`TOUCH_AFTER`), the store moves its `last_seen_at` to now
   and its `idle_until` to now plus `session_idle_days`.

It answers `Principal(portfolio_id, member_id)`. Every ended session gets the same words, so no answer tells one
reason from another. The link check is waived for a stub session alone: stub mode signs in household-v5's members, who
are never linked (§6.4 runs "its status and epoch checks"), and a stub session is refused everywhere but the laptop.
It writes nothing but the touch, which leaves no audit row (`repositories/identity.py`)."""

from datetime import datetime, timedelta

from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import PausedError, SessionEndedError
from mypaisa_agent.domain.identity import TOUCH_AFTER, Session, SessionWay
from mypaisa_agent.domain.members import Member, MemberStatus, Principal
from mypaisa_agent.identity.secrets import token_hash
from mypaisa_agent.repositories.identity import SessionStore
from mypaisa_agent.repositories.records import Clock, MemberRepository

ENDED = "Your session has ended. Sign in again."
PAUSED = "The household's owner has paused your access to MyPaisa."


class SessionGate:
    def __init__(self, *, sessions: SessionStore, members: MemberRepository, clock: Clock, settings: Settings) -> None:
        self._sessions = sessions
        self._members = members
        self._clock = clock
        self._idle_for = timedelta(days=settings.session_idle_days)
        self._stub_here = settings.environment == "local"

    async def principal(self, session_token: str) -> Principal:
        """The member `session_token` (the session cookie's value, as it travelled) is a live session of, or the
        refusal §3.5 names: `SessionEndedError` (401, the cookie cleared) or `PausedError` (403)."""
        session_hash = token_hash(session_token)
        now = self._clock.now()
        session = await self._sessions.get(session_hash)
        if session is None or not self._live(session, now):
            raise SessionEndedError(ENDED)
        member = await self._members.get(session.portfolio_id, session.member_id)
        if member is None or not self._holds(member, session):
            raise SessionEndedError(ENDED)
        if member.status is MemberStatus.PAUSED:
            raise PausedError(PAUSED)
        if now - session.last_seen_at > TOUCH_AFTER:
            await self._sessions.touch(session_hash, now, now + self._idle_for)
        return Principal(portfolio_id=session.portfolio_id, member_id=session.member_id)

    def _live(self, session: Session, now: datetime) -> bool:
        """Within its absolute and idle limits, and, for a stub session, on the laptop."""
        if now > session.expires_at or now > session.idle_until:
            return False
        return session.way is not SessionWay.STUB or self._stub_here

    @staticmethod
    def _holds(member: Member, session: Session) -> bool:
        """The member may still use this session: not left, linked (a stub session aside), and the session made no
        earlier than their session epoch."""
        if member.status is MemberStatus.LEFT:
            return False
        if not member.linked and session.way is not SessionWay.STUB:
            return False
        return member.session_epoch is None or session.created_at >= member.session_epoch

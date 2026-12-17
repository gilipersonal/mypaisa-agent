"""MA-185, MA-172, MA-416: sign-in's writes through the one write service (`services/records.py`; auth-design §3.2
step 8, §3.1 step 10, §3.3 step 5, §3.6, §3.7 and §5.7), on the fakes.

A claim is the system's alone; a link, a sign-in, a sign-out, the end of every session and a passkey are each written
for the member they are about, with that member's audit row in the same unit of work: `entity: member`, `via` how they
came, and only the provider and the first 8 hex of a claim, session or credential hash. A stub session writes no row,
so none of these takes one. Every person here is made up."""

from datetime import UTC, datetime, timedelta

import pytest

from mypaisa_agent.core.errors import (
    ClaimUsedError,
    InvalidInputError,
    MemberAlreadyLinkedError,
    NotAMemberError,
    NotFoundError,
    SystemOnlyError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuthVia
from mypaisa_agent.domain.identity import CLAIM_FOR, Claim, IdentityLink, Issuer, Passkey, Provider, Session, SessionWay
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.services.records import RecordWriteService, shown
from tests.fakes import CountingIds, FakeKinds, FakeMembers, FakeRecords, FakeStore, FakeUnitOfWork, FixedClock

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
PID = "demo"
SUB = "104857600123456789012"
USERNAME = "g_" + "0123456789abcdef" * 2
H1, H2, H3 = "1" * 64, "2" * 64, "3" * 64
MANI = Principal(portfolio_id=PID, member_id="mani")
SYSTEM = SystemActor(portfolio_id=PID)


def world() -> tuple[FakeStore, RecordWriteService]:
    store = FakeStore()
    store.add_member(PID, Member(member_id="akash", role=Role.OWNER))
    store.add_member(PID, Member(member_id="mani", role=Role.MEMBER, display_name="Mani"))
    service = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=FakeMembers(store),
        uow=FakeUnitOfWork(store),
        clock=FixedClock(NOW),
        ids=CountingIds(),
    )
    return store, service


def claim(
    member: str = "mani", *, portfolio: str = PID, lasts: timedelta = CLAIM_FOR, by: str = "system:migration"
) -> Claim:
    return Claim(
        token_hash=H1,
        portfolio_id=portfolio,
        member_id=member,
        email="mani@example.com",
        created_by=by,
        created_at=NOW,
        expires_at=NOW + lasts,
    )


def used(made: Claim, username: str = USERNAME) -> Claim:
    return Claim.model_validate({**made.model_dump(), "email": None, "used_by": username, "used_at": NOW})


def link(member: str = "mani", *, issuer: Issuer = Issuer.GOOGLE) -> IdentityLink:
    made = IdentityLink(
        issuer=Issuer.GOOGLE,
        subject=SUB,
        portfolio_id=PID,
        member_id=member,
        cognito_username=USERNAME,
        provider=Provider.GOOGLE,
        linked_at=NOW,
    )
    return made.twin if issuer is Issuer.COGNITO else made


def session(way: SessionWay = SessionWay.GOOGLE, *, member: str = "mani", session_hash: str = H2) -> Session:
    return Session(
        session_hash=session_hash,
        portfolio_id=PID,
        member_id=member,
        way=way,
        created_at=NOW,
        last_seen_at=NOW,
        idle_until=NOW + timedelta(days=7),
        expires_at=NOW + timedelta(days=30),
    )


def passkey(*, member: str = "mani", count: int = 0) -> Passkey:
    return Passkey(
        credential_hash=H3,
        portfolio_id=PID,
        member_id=member,
        credential_id="AAECAwQFBgcICQoLDA0ODw",
        public_key="pQECAyYgASFYIA",
        sign_count=count,
        rp_id="local.dashboard-dev.mypaisapp.com",
        aaguid="01234567-89ab-cdef-0123-456789abcdef",
        created_at=NOW,
    )


# ---------- the claim: the system's alone (§3.2 step 2) ----------


async def test_ma416_the_system_makes_a_claim_with_a_row_holding_no_address() -> None:
    store, service = world()
    made = await service.make_claim(SYSTEM, claim(), "claim-1")
    assert store.claims[H1] == made
    row = store.of(PID).audit[-1]
    assert (row.actor, row.via, row.action, row.entity, row.entity_id) == (
        "system:migration",
        EventSource.MIGRATION,
        AuditAction.CREATE,
        AuditEntity.MEMBER,
        "mani",
    )
    assert row.after == {"claim": H1[:8], "expires_at": (NOW + CLAIM_FOR).isoformat()}
    assert "example.com" not in row.model_dump_json()
    assert "example.com" not in store.of(PID).requests["claim-1"].request_hash


async def test_ma416_a_member_cannot_make_a_claim() -> None:
    _, service = world()
    with pytest.raises(SystemOnlyError):
        await service.make_claim(MANI, claim(), "claim-1")  # pyright: ignore[reportArgumentType]


@pytest.mark.parametrize(
    "made",
    [
        claim(portfolio="elsewhere"),
        claim(by="system:other"),
        used(claim()),
        claim(lasts=CLAIM_FOR + timedelta(seconds=1)),
    ],
    ids=["another household", "not made by the system", "already used", "longer than 30 minutes"],
)
async def test_ma416_a_claim_is_made_unused_by_the_system_in_its_household_for_30_minutes_at_most(made: Claim) -> None:
    store, service = world()
    with pytest.raises(InvalidInputError):
        await service.make_claim(SYSTEM, made, "claim-1")
    assert store.claims == {}
    assert store.of(PID).audit == []


async def test_ma416_a_claim_is_for_a_member_the_household_holds() -> None:
    _, service = world()
    with pytest.raises(NotFoundError):
        await service.make_claim(SYSTEM, claim("nobody"), "claim-1")


async def test_ma416_a_claim_is_never_made_for_a_member_already_linked() -> None:
    store, service = world()
    member = store.of(PID).members["mani"]
    update = {"google_sub": SUB, "cognito_username": USERNAME, "linked_at": NOW}
    store.add_member(PID, Member.model_validate({**member.model_dump(), **update}))
    with pytest.raises(MemberAlreadyLinkedError):
        await service.make_claim(SYSTEM, claim(), "claim-1")


# ---------- the link (§3.2 step 8) ----------


async def test_ma416_a_link_redeems_the_claim_links_both_keys_and_the_member_with_one_row() -> None:
    store, service = world()
    await service.make_claim(SYSTEM, claim(), "claim-1")
    await service.link_identity(MANI, used(claim()), link())
    assert store.claims[H1].used_by == USERNAME
    assert store.claims[H1].email is None
    assert store.links[Issuer.GOOGLE, SUB].member_id == "mani"
    assert store.links[Issuer.COGNITO, USERNAME].member_id == "mani"
    member = store.of(PID).members["mani"]
    assert (member.google_sub, member.cognito_username, member.linked_at) == (SUB, USERNAME, NOW)
    row = store.of(PID).audit[-1]
    assert (row.actor, row.via, row.action, row.entity_id) == ("mani", AuthVia.CLAIM, AuditAction.LINK, "mani")
    assert row.after == {"provider": "google", "claim": H1[:8]}
    assert SUB not in row.model_dump_json()


async def test_ma416_a_claim_used_meanwhile_is_refused_by_the_unit_of_work() -> None:
    store, service = world()
    await service.make_claim(SYSTEM, claim(), "claim-1")
    store.claims[H1] = used(claim(), "g_" + "f" * 32)
    with pytest.raises(ClaimUsedError):
        await service.link_identity(MANI, used(claim()), link())
    assert (Issuer.GOOGLE, SUB) not in store.links


@pytest.mark.parametrize(
    ("made", "linked"),
    [
        (used(claim("akash")), link()),
        (used(claim()), link("akash")),
        (claim(), link()),
        (used(claim(), "g_" + "e" * 32), link()),
        (used(claim()), link(issuer=Issuer.COGNITO)),
    ],
    ids=["another member's claim", "another member's link", "claim not used", "used by another user", "cognito link"],
)
async def test_ma416_a_link_is_the_members_own_with_its_provider_and_the_claim_it_used(
    made: Claim, linked: IdentityLink
) -> None:
    store, service = world()
    with pytest.raises(InvalidInputError):
        await service.link_identity(MANI, made, linked)
    assert store.of(PID).audit == []


async def test_ma185_a_sign_in_write_for_someone_the_household_does_not_hold_is_refused() -> None:
    _, service = world()
    with pytest.raises(NotAMemberError):
        await service.record_sign_in(Principal(portfolio_id=PID, member_id="stranger"), session(member="stranger"))


async def test_ma185_the_system_never_signs_in() -> None:
    _, service = world()
    with pytest.raises(TypeError):
        await service.record_sign_in(SYSTEM, session())  # pyright: ignore[reportArgumentType]


# ---------- the session (§3.1 step 10, §3.4 step 5) ----------


async def test_ma185_a_google_sign_in_writes_the_session_and_a_row_with_its_first_8_hex() -> None:
    store, service = world()
    await service.record_sign_in(MANI, session())
    assert store.sessions[H2] == session()
    row = store.of(PID).audit[-1]
    assert (row.actor, row.via, row.action, row.entity, row.entity_id) == (
        "mani",
        AuthVia.GOOGLE,
        AuditAction.SIGN_IN,
        AuditEntity.MEMBER,
        "mani",
    )
    assert row.after == {"provider": "google", "session": H2[:8]}
    assert H2 not in row.model_dump_json()


async def test_ma185_a_passkey_sign_in_stores_the_passkeys_count_and_names_its_first_8_hex() -> None:
    store, service = world()
    store.passkeys[H3] = passkey()
    await service.record_sign_in(MANI, session(SessionWay.PASSKEY), passkey(count=7))
    assert store.passkeys[H3].sign_count == 7
    row = store.of(PID).audit[-1]
    assert row.via is AuthVia.PASSKEY
    assert row.after == {"provider": "passkey", "session": H2[:8], "credential": H3[:8]}


@pytest.mark.parametrize(
    ("made", "key"),
    [
        (session(SessionWay.PASSKEY), None),
        (session(), passkey()),
        (session(SessionWay.STUB), None),
        (session(member="akash"), None),
        (session(SessionWay.PASSKEY), passkey(member="akash")),
    ],
    ids=["passkey with none", "google with one", "stub", "another member's session", "another member's passkey"],
)
async def test_ma185_a_sign_in_names_its_passkey_only_for_a_passkey_and_never_a_stub(
    made: Session, key: Passkey | None
) -> None:
    store, service = world()
    with pytest.raises(InvalidInputError):
        await service.record_sign_in(MANI, made, key)
    assert store.sessions == {}
    assert store.of(PID).audit == []


# ---------- signing out (§3.6, §3.7) ----------


async def test_ma172_signing_out_deletes_the_session_with_a_sign_out_row() -> None:
    store, service = world()
    await service.record_sign_in(MANI, session())
    await service.record_sign_out(MANI, session())
    assert store.sessions == {}
    row = store.of(PID).audit[-1]
    assert (row.via, row.action) == (AuthVia.GOOGLE, AuditAction.SIGN_OUT)
    assert row.before == {"provider": "google", "session": H2[:8]}


async def test_ma172_a_stub_session_is_never_signed_out_with_a_row() -> None:
    store, service = world()
    store.sessions[H2] = session(SessionWay.STUB)
    with pytest.raises(InvalidInputError):
        await service.record_sign_out(MANI, session(SessionWay.STUB))
    assert H2 in store.sessions


async def test_ma172_signing_out_everywhere_moves_the_epoch_and_ends_this_session() -> None:
    store, service = world()
    await service.record_sign_in(MANI, session())
    epoch = NOW + timedelta(seconds=1)
    await service.end_sessions(MANI, epoch, session())
    assert store.of(PID).members["mani"].session_epoch == epoch
    assert store.sessions == {}
    row = store.of(PID).audit[-1]
    assert (row.via, row.action) == (AuthVia.GOOGLE, AuditAction.END_SESSIONS)
    assert row.after == {"session_epoch": epoch.isoformat(), "provider": "google", "session": H2[:8]}


@pytest.mark.parametrize(
    "epoch",
    [NOW + timedelta(milliseconds=1500), datetime(2026, 12, 14, 9, 0, 1)],  # noqa: DTZ001 - the naive time is the case
    ids=["part of a second", "no time zone"],
)
async def test_ma172_the_epoch_is_a_whole_second_with_its_time_zone(epoch: datetime) -> None:
    store, service = world()
    with pytest.raises(InvalidInputError):
        await service.end_sessions(MANI, epoch, session())
    assert store.of(PID).members["mani"].session_epoch is None


# ---------- a passkey (§3.3 step 5) ----------

HANDLE = "A" * 43


async def test_ma185_a_first_passkey_sets_the_members_handle_with_a_passkey_add_row() -> None:
    store, service = world()
    await service.add_passkey(MANI, passkey(), session(), HANDLE)
    assert store.passkeys[H3] == passkey()
    assert store.of(PID).members["mani"].webauthn_handle == HANDLE
    row = store.of(PID).audit[-1]
    assert (row.via, row.action) == (AuthVia.GOOGLE, AuditAction.PASSKEY_ADD)
    assert row.after == {"provider": "passkey", "credential": H3[:8]}
    assert "pQECAyYgASFYIA" not in row.model_dump_json()
    assert HANDLE not in row.model_dump_json()


async def test_ma185_a_member_with_a_handle_is_never_given_another() -> None:
    store, service = world()
    await service.add_passkey(MANI, passkey(), session(), HANDLE)
    del store.passkeys[H3]
    with pytest.raises(InvalidInputError):
        await service.add_passkey(MANI, passkey(), session(), "B" * 43)
    assert store.of(PID).members["mani"].webauthn_handle == HANDLE


@pytest.mark.parametrize(
    ("key", "made"),
    [(passkey(member="akash"), session()), (passkey(), session(member="akash")), (passkey(), session(SessionWay.STUB))],
    ids=["another member's passkey", "another member's session", "a stub session"],
)
async def test_ma185_a_passkey_is_added_only_to_the_members_own_from_their_real_session(
    key: Passkey, made: Session
) -> None:
    store, service = world()
    with pytest.raises(InvalidInputError):
        await service.add_passkey(MANI, key, made, HANDLE)
    assert store.passkeys == {}


def test_ma185_an_audit_row_shows_the_first_8_hex_of_a_hash() -> None:
    assert shown("0123456789abcdef" * 4) == "01234567"

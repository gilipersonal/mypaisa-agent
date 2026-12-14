"""The sign-in ports' fakes keep the ports' contract (MA-185; auth-design §5.6, `repositories/identity.py`).

Each fake is typed as its port, so pyright holds that it has every method, and each case does what the port's own
words promise: a pre-auth value is consumed once, only with its value, only before its time; a touch never brings a
signed-out session back; a claim is redeemed once, its account never holds two members, and its member never two
accounts; a passkey is registered once; signing out everywhere moves the epoch and ends this session; Cognito's broker
issues tokens only for the right MAC, over the right C, for the user's own anchor, once; and its admin never moves an
anchor. The DynamoDB adapters (`registry/identity.py`) and the gateways are held to the same words by their own
tests."""

from datetime import UTC, datetime, timedelta

import pytest
from pydantic import SecretStr

from mypaisa_agent.core.errors import (
    AlreadyLinkedError,
    ClaimUsedError,
    ConflictError,
    DuplicateIdempotencyKeyError,
    MemberAlreadyLinkedError,
    OptimisticLockError,
    PasskeyKnownError,
    ProofRefusedError,
    SignInUnavailableError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent, AuthVia
from mypaisa_agent.domain.identity import (
    CLAIM_FOR,
    Anchor,
    BrokerAnswer,
    Claim,
    IdentityLink,
    Issuer,
    Passkey,
    Provider,
    Purpose,
    Session,
)
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.identity import broker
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
from mypaisa_agent.repositories.records import Change
from tests.fakes import (
    FAKE_BROKER_KEY,
    FakeBrokerKey,
    FakeClaimStore,
    FakeCognitoBroker,
    FakeIdentityAdmin,
    FakeIdentityIndex,
    FakePasskeyStore,
    FakePool,
    FakePreAuthStore,
    FakeProviderKeys,
    FakeSessionStore,
    FakeStore,
    FakeUnitOfWork,
)

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
PID = "demo"
SUB = "104857600123456789012"
OTHER_SUB = "204857600123456789012"
USERNAME = "g_" + "0123456789abcdef" * 2
OTHER_USERNAME = "g_" + "fedcba9876543210" * 2
H = "a" * 64
H2 = "b" * 64


def change(key: str, at: datetime = NOW) -> Change:
    return Change(idempotency_key=key, request_hash="h", at=at)


def row(action: AuditAction, via: AuthVia = AuthVia.GOOGLE, member: str = "mani") -> AuditEvent:
    return AuditEvent(actor=member, via=via, action=action, entity=AuditEntity.MEMBER, entity_id=member)


def household() -> FakeStore:
    store = FakeStore()
    store.add_member(PID, Member(member_id="akash", role=Role.OWNER))
    store.add_member(PID, Member(member_id="mani", role=Role.MEMBER))
    return store


def claim(token_hash: str = H, member: str = "mani") -> Claim:
    return Claim(
        token_hash=token_hash,
        portfolio_id=PID,
        member_id=member,
        email="mani@example.com",
        created_by="system:migration",
        created_at=NOW,
        expires_at=NOW + CLAIM_FOR,
    )


def used(made: Claim, by: str = USERNAME) -> Claim:
    return Claim.model_validate({**made.model_dump(), "email": None, "used_by": by, "used_at": NOW})


def link(subject: str = SUB, member: str = "mani", username: str = USERNAME) -> IdentityLink:
    return IdentityLink(
        issuer=Issuer.GOOGLE,
        subject=subject,
        portfolio_id=PID,
        member_id=member,
        cognito_username=username,
        provider=Provider.GOOGLE,
        linked_at=NOW,
    )


def session(session_hash: str = H, member: str = "mani") -> Session:
    return Session.model_validate(
        {
            "session_hash": session_hash,
            "portfolio_id": PID,
            "member_id": member,
            "way": "google",
            "created_at": NOW,
            "last_seen_at": NOW,
            "idle_until": NOW + timedelta(days=7),
            "expires_at": NOW + timedelta(days=30),
        }
    )


def passkey(credential_hash: str = H, count: int = 0) -> Passkey:
    return Passkey(
        credential_hash=credential_hash,
        portfolio_id=PID,
        member_id="mani",
        credential_id="AbC-_123",
        public_key="pQECAyYgASFYIA",
        sign_count=count,
        rp_id="local.dashboard-dev.mypaisapp.com",
        aaguid="00000000-0000-0000-0000-000000000000",
        created_at=NOW,
    )


# ---------- the table's items ----------


async def test_a_pre_auth_value_is_consumed_once_only_with_its_value_and_only_before_its_time() -> None:
    preauth: PreAuthStore = FakePreAuthStore(FakeStore())
    until = NOW + timedelta(minutes=10)
    await preauth.issue(H, Purpose.GOOGLE_SIGN_IN, H2, until)
    with pytest.raises(ConflictError):
        await preauth.issue(H, Purpose.GOOGLE_SIGN_IN, H2, until)
    assert not await preauth.consume(H, Purpose.CLAIM, H2, NOW)  # another purpose
    assert not await preauth.consume(H, Purpose.GOOGLE_SIGN_IN, "c" * 64, NOW)  # another value
    assert not await preauth.consume(H, Purpose.GOOGLE_SIGN_IN, H2, until)  # its time has come
    assert await preauth.consume(H, Purpose.GOOGLE_SIGN_IN, H2, until - timedelta(seconds=1))
    assert not await preauth.consume(H, Purpose.GOOGLE_SIGN_IN, H2, NOW)  # a second time


async def test_a_touch_moves_a_live_session_on_and_never_brings_a_signed_out_one_back() -> None:
    store = household()
    sessions: SessionStore = FakeSessionStore(store)
    store.sessions[H] = session()
    later = NOW + timedelta(hours=2)
    await sessions.touch(H, later, later + timedelta(days=7))
    touched = await sessions.get(H)
    assert touched is not None
    assert (touched.last_seen_at, touched.idle_until) == (later, later + timedelta(days=7))
    await sessions.touch(H2, later, later + timedelta(days=7))
    assert await sessions.get(H2) is None


async def test_the_index_finds_a_link_by_its_sub_and_its_twin_by_its_username() -> None:
    store = household()
    index: IdentityIndex = FakeIdentityIndex(store)
    claims: ClaimStore = FakeClaimStore(store)
    uow: IdentityUnitOfWork = FakeUnitOfWork(store)
    await uow.make_claim(PID, claim=claim(), audit=row(AuditAction.CREATE, AuthVia.CLAIM, "akash"), change=change("c1"))
    assert await claims.get(H) == claim()
    await uow.link_identity(
        PID, claim=used(claim()), link=link(), audit=row(AuditAction.LINK, AuthVia.CLAIM), change=change("l1")
    )
    assert await index.by_subject(Issuer.GOOGLE, SUB) == link()
    assert await index.by_cognito(USERNAME) == link().twin
    assert await index.by_subject(Issuer.GOOGLE, OTHER_SUB) is None
    member = store.of(PID).members["mani"]
    assert (member.google_sub, member.cognito_username, member.linked_at) == (SUB, USERNAME, NOW)
    assert [a.action for a in store.of(PID).audit] == [AuditAction.CREATE, AuditAction.LINK]


# ---------- the unit of work's refusals (§3.2 step 8, §3.3 step 5) ----------


async def test_a_claim_is_redeemed_once_and_not_after_its_time() -> None:
    store = household()
    uow: IdentityUnitOfWork = FakeUnitOfWork(store)
    await uow.make_claim(PID, claim=claim(), audit=row(AuditAction.CREATE, AuthVia.CLAIM), change=change("c1"))
    late = change("l0", at=NOW + CLAIM_FOR)
    with pytest.raises(ClaimUsedError):
        await uow.link_identity(PID, claim=used(claim()), link=link(), audit=row(AuditAction.LINK), change=late)
    await uow.link_identity(PID, claim=used(claim()), link=link(), audit=row(AuditAction.LINK), change=change("l1"))
    with pytest.raises(ClaimUsedError):
        await uow.link_identity(PID, claim=used(claim()), link=link(), audit=row(AuditAction.LINK), change=change("l2"))


async def test_one_account_never_holds_two_members_and_one_member_never_two_accounts() -> None:
    store = household()
    uow: IdentityUnitOfWork = FakeUnitOfWork(store)
    for token, member in ((H, "mani"), (H2, "akash"), ("c" * 64, "mani")):
        await uow.make_claim(PID, claim=claim(token, member), audit=row(AuditAction.CREATE), change=change(token))
    await uow.link_identity(PID, claim=used(claim(H)), link=link(), audit=row(AuditAction.LINK), change=change("l1"))
    with pytest.raises(AlreadyLinkedError):  # the same Google account, for the owner
        await uow.link_identity(
            PID,
            claim=used(claim(H2, "akash")),
            link=link(member="akash"),
            audit=row(AuditAction.LINK),
            change=change("l2"),
        )
    with pytest.raises(MemberAlreadyLinkedError):  # another Google account, for the member already linked
        await uow.link_identity(
            PID,
            claim=used(claim("c" * 64), OTHER_USERNAME),
            link=link(OTHER_SUB, username=OTHER_USERNAME),
            audit=row(AuditAction.LINK),
            change=change("l3"),
        )
    assert store.of(PID).members["akash"].google_sub is None
    assert len(store.of(PID).audit) == 4  # three claims and one link: a refused write leaves no row


async def test_a_passkey_is_registered_once_and_a_members_handle_is_set_once() -> None:
    store = household()
    uow: IdentityUnitOfWork = FakeUnitOfWork(store)
    passkeys: PasskeyStore = FakePasskeyStore(store)
    handle = "A" * 43
    await uow.add_passkey(
        PID, passkey=passkey(), webauthn_handle=handle, audit=row(AuditAction.PASSKEY_ADD), change=change("p1")
    )
    assert store.of(PID).members["mani"].webauthn_handle == handle
    with pytest.raises(PasskeyKnownError):
        await uow.add_passkey(
            PID, passkey=passkey(), webauthn_handle=None, audit=row(AuditAction.PASSKEY_ADD), change=change("p2")
        )
    with pytest.raises(OptimisticLockError):  # a second "first" passkey: the handle is set already
        await uow.add_passkey(
            PID, passkey=passkey(H2), webauthn_handle="B" * 43, audit=row(AuditAction.PASSKEY_ADD), change=change("p3")
        )
    await uow.add_passkey(
        PID, passkey=passkey(H2), webauthn_handle=None, audit=row(AuditAction.PASSKEY_ADD), change=change("p4")
    )
    assert [p.credential_hash for p in await passkeys.of_member(PID, "mani")] == [H, H2]
    assert await passkeys.of_member(PID, "akash") == ()


async def test_a_sign_in_writes_its_session_and_its_passkeys_new_count() -> None:
    store = household()
    uow: IdentityUnitOfWork = FakeUnitOfWork(store)
    store.passkeys[H] = passkey()
    await uow.record_sign_in(
        PID,
        session=session(),
        passkey=passkey(count=3),
        audit=row(AuditAction.SIGN_IN, AuthVia.PASSKEY),
        change=change("s1"),
    )
    assert store.sessions[H] == session()
    assert store.passkeys[H].sign_count == 3
    with pytest.raises(OptimisticLockError):  # a passkey removed meanwhile
        await uow.record_sign_in(
            PID, session=session(H2), passkey=passkey(H2), audit=row(AuditAction.SIGN_IN), change=change("s2")
        )
    assert H2 not in store.sessions
    with pytest.raises(DuplicateIdempotencyKeyError):
        await uow.record_sign_in(
            PID, session=session(H2), passkey=None, audit=row(AuditAction.SIGN_IN), change=change("s1")
        )


async def test_signing_out_ends_this_session_and_everywhere_moves_the_epoch() -> None:
    store = household()
    uow: IdentityUnitOfWork = FakeUnitOfWork(store)
    store.sessions[H] = session()
    store.sessions[H2] = session(H2)
    await uow.record_sign_out(PID, session_hash=H, audit=row(AuditAction.SIGN_OUT), change=change("o1"))
    assert H not in store.sessions
    epoch = NOW + timedelta(seconds=1)
    await uow.end_sessions(
        PID, member_id="mani", epoch=epoch, session_hash=H2, audit=row(AuditAction.END_SESSIONS), change=change("e1")
    )
    assert store.of(PID).members["mani"].session_epoch == epoch
    assert H2 not in store.sessions
    with pytest.raises(OptimisticLockError):
        await uow.end_sessions(
            PID,
            member_id="nobody",
            epoch=epoch,
            session_hash=None,
            audit=row(AuditAction.END_SESSIONS),
            change=change("e2"),
        )


# ---------- the gateways' ports ----------


def mac_for(key: bytes, pool: FakeCognitoBroker, username: str, challenge: str, subject: str) -> bytes:
    text = broker.message(
        pool_id=pool.pool_id,
        client_id=pool.client_id,
        username=username,
        challenge=challenge,
        provider="google",
        subject=subject,
    )
    return broker.digest(key, text)


async def test_the_broker_issues_tokens_once_for_the_right_mac_over_its_c_for_the_users_own_anchor() -> None:
    pool = FakePool()
    admin: IdentityAdmin = FakeIdentityAdmin(pool)
    fake = FakeCognitoBroker(pool)
    cognito: CognitoBroker = fake
    key: BrokerKey = FakeBrokerKey()
    await admin.ensure_user(USERNAME, Anchor(provider=Provider.GOOGLE, subject=SUB))
    challenge = await cognito.start(USERNAME)
    text = broker.message(
        pool_id=challenge.pool_id,
        client_id=challenge.client_id,
        username=challenge.username,
        challenge=challenge.challenge,
        provider="google",
        subject=SUB,
    )
    right = BrokerAnswer(provider=Provider.GOOGLE, subject=SUB, mac=key.mac(text))
    tokens = await cognito.answer(challenge, right)
    await cognito.revoke(tokens.refresh_token)
    assert fake.revoked == [tokens.refresh_token.get_secret_value()]
    with pytest.raises(ProofRefusedError):  # a second answer in the same session
        await cognito.answer(challenge, right)


@pytest.mark.parametrize("wrong", ["key", "subject", "challenge", "user"])
async def test_the_broker_refuses_a_wrong_key_subject_challenge_or_user(wrong: str) -> None:
    pool = FakePool({USERNAME: Anchor(provider=Provider.GOOGLE, subject=SUB)})
    cognito = FakeCognitoBroker(pool)
    challenge = await cognito.start(USERNAME)
    key = b"w" * 32 if wrong == "key" else FAKE_BROKER_KEY
    subject = OTHER_SUB if wrong == "subject" else SUB
    c = broker.new_challenge() if wrong == "challenge" else challenge.challenge
    if wrong == "user":
        pool.users.clear()
    answer = BrokerAnswer(provider=Provider.GOOGLE, subject=subject, mac=mac_for(key, cognito, USERNAME, c, subject))
    with pytest.raises(ProofRefusedError):
        await cognito.answer(challenge, answer)


async def test_cognito_out_of_reach_is_unavailable_for_every_call() -> None:
    down = SignInUnavailableError("Cognito cannot be reached.")
    pool = FakePool()
    cognito = FakeCognitoBroker(pool, fails=down)
    admin = FakeIdentityAdmin(pool, fails=down)
    anchor = Anchor(provider=Provider.GOOGLE, subject=SUB)
    with pytest.raises(SignInUnavailableError):
        await cognito.start(USERNAME)
    with pytest.raises(SignInUnavailableError):
        await cognito.revoke(SecretStr("r"))
    with pytest.raises(SignInUnavailableError):
        await admin.ensure_user(USERNAME, anchor)


async def test_the_admin_makes_a_user_once_and_never_moves_its_anchor() -> None:
    pool = FakePool()
    admin: IdentityAdmin = FakeIdentityAdmin(pool)
    anchor = Anchor(provider=Provider.GOOGLE, subject=SUB)
    await admin.ensure_user(USERNAME, anchor)
    await admin.ensure_user(USERNAME, anchor)  # linked before: the same anchor is read back
    with pytest.raises(ProofRefusedError):
        await admin.ensure_user(USERNAME, Anchor(provider=Provider.GOOGLE, subject=OTHER_SUB))
    assert pool.users == {USERNAME: anchor}


async def test_a_providers_unknown_kid_is_refused_and_its_keys_out_of_reach_unavailable() -> None:
    keys: ProviderKeys = FakeProviderKeys({(Issuer.GOOGLE, "k1"): b"-----BEGIN PUBLIC KEY-----"})
    assert await keys.signing_key(Issuer.GOOGLE, "k1") == b"-----BEGIN PUBLIC KEY-----"
    with pytest.raises(ProofRefusedError):
        await keys.signing_key(Issuer.GOOGLE, "k2")
    down: ProviderKeys = FakeProviderKeys(fails=SignInUnavailableError("Google's keys cannot be reached."))
    with pytest.raises(SignInUnavailableError):
        await down.signing_key(Issuer.GOOGLE, "k1")

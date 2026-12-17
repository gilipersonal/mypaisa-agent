"""MA-185, MA-172, MA-416: `SignInService` runs every sign-in flow on fakes (docs/backend/auth-design.md §3.1 to §3.4,
§3.6, §3.7 and the refusals of §3.8).

Google's tokens are signed by an RSA key made here and published to the fake key port; passkeys are made and used by a
software authenticator driven by the service's own options; one fake Cognito pool sits behind the broker and the admin
calls, and its broker refuses any answer but the right MAC over its own C for the user's own anchor. Each claim
condition is proved alone: unused, unexpired, its member active and unlinked, the email guard (a wrong account leaves
the claim unused), and one account never two members. No audit row any flow writes holds a token, nonce, challenge,
email, sub, public key or a whole hash. Every person here is made up."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import (
    AlreadyLinkedError,
    ClaimExpiredError,
    ClaimUnknownError,
    ClaimUsedError,
    ClaimWrongAccountError,
    InvalidInputError,
    MemberAlreadyLinkedError,
    NotLinkedError,
    PasskeyKnownError,
    PausedError,
    ProofRefusedError,
    RegistrationRefusedError,
    SessionEndedError,
    SignInAgainError,
    SignInUnavailableError,
)
from mypaisa_agent.domain.audit import AuditAction, AuthVia
from mypaisa_agent.domain.identity import (
    CLAIM_FOR,
    FRESH_SIGN_IN_FOR,
    PREAUTH_FOR,
    Anchor,
    Claim,
    Issuer,
    Provider,
    Purpose,
    SessionWay,
)
from mypaisa_agent.domain.members import Member, MemberStatus, Principal, Role
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.identity.secrets import cognito_username, new_token, token_hash
from mypaisa_agent.services.auth import SignedIn, SignInService, browser_label, next_whole_second
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.services.sessions import SessionGate
from tests.fakes import (
    FAKE_GOOGLE_CLIENT_ID,
    FAKE_ORIGIN,
    FAKE_RP_ID,
    CountingIds,
    FakeClaimStore,
    FakeGoogle,
    FakeIdentityIndex,
    FakeKinds,
    FakeMembers,
    FakePasskeyStore,
    FakePreAuthStore,
    FakeRecords,
    FakeSessionStore,
    FakeStore,
    FakeUnitOfWork,
    FixedClock,
    SignInWorld,
    SoftAuthenticator,
)

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 12, 14, 9, 0, 0, 250_000, tzinfo=UTC)
PID = "demo"
AKASH_SUB = "104857600123456789012"
MANI_SUB = "204857600123456789012"
MANI_EMAIL = "mani@example.com"
SAFARI_ON_A_MAC = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15"
)
SETTINGS = Settings(
    environment="local",
    version="0.0.0-test",
    web_origin=FAKE_ORIGIN,
    passkey_rp_id=FAKE_RP_ID,
    google_web_client_id=FAKE_GOOGLE_CLIENT_ID,
)
OTHER_RSA_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@dataclass
class Rig:
    world: SignInWorld
    writes: RecordWriteService
    service: SignInService

    @property
    def store(self) -> FakeStore:
        return self.world.store

    @property
    def clock(self) -> FixedClock:
        return self.world.clock


def service_over(
    world: SignInWorld, settings: Settings = SETTINGS, *, broker: bool = True, admin: bool = True
) -> tuple[RecordWriteService, SignInService]:
    store = world.store
    writes = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=FakeMembers(store),
        uow=FakeUnitOfWork(store),
        clock=world.clock,
        ids=CountingIds(),
    )
    service = SignInService(
        settings=settings,
        identities=FakeIdentityIndex(store),
        preauth=FakePreAuthStore(store),
        sessions=FakeSessionStore(store),
        passkeys=FakePasskeyStore(store),
        claims=FakeClaimStore(store),
        members=FakeMembers(store),
        writes=writes,
        google_keys=world.keys,
        broker=world.broker if broker else None,
        broker_key=world.broker_key if broker else None,
        identity_admin=world.admin if admin else None,
        clock=world.clock,
    )
    return writes, service


def rig(settings: Settings = SETTINGS, *, broker: bool = True, admin: bool = True) -> Rig:
    """Akash, the owner, already linked to his Google account; Mani, a member, not linked yet."""
    world = SignInWorld(FakeStore(), FixedClock(NOW))
    world.linked(PID, Member(member_id="akash", role=Role.OWNER, display_name="Akash"), AKASH_SUB)
    world.store.add_member(PID, Member(member_id="mani", role=Role.MEMBER, display_name="Mani"))
    writes, service = service_over(world, settings, broker=broker, admin=admin)
    return Rig(world, writes, service)


def member(r: Rig, member_id: str) -> Member:
    return r.store.of(PID).members[member_id]


def set_member(r: Rig, member_id: str, **update: object) -> None:
    r.store.add_member(PID, Member.model_validate({**member(r, member_id).model_dump(), **update}))


async def google_in(  # noqa: PLR0913 - each part a case may change
    r: Rig,
    sub: str = AKASH_SUB,
    *,
    purpose: str = "google_sign_in",
    claim: str | None = None,
    email: str | None = None,
    email_verified: bool = True,
) -> SignedIn:
    issued = await r.service.nonce(purpose)
    token = r.world.google.token(
        sub=sub, nonce=issued.nonce, now=r.clock.at, email=email, email_verified=email_verified
    )
    return await r.service.google(token, pre_id=issued.pre_id, claim_token=claim, user_agent=SAFARI_ON_A_MAC)


async def make_claim(r: Rig, member_id: str = "mani", email: str = MANI_EMAIL) -> str:
    token = new_token()
    claim = Claim(
        token_hash=token_hash(token),
        portfolio_id=PID,
        member_id=member_id,
        email=email,
        created_by="system:migration",
        created_at=r.clock.at,
        expires_at=r.clock.at + CLAIM_FOR,
    )
    await r.writes.make_claim(SystemActor(portfolio_id=PID), claim, f"claim-{token_hash(token)[:16]}")
    return token


def who(member_id: str) -> Principal:
    return Principal(portfolio_id=PID, member_id=member_id)


async def add_passkey(r: Rig, signed: SignedIn, device: SoftAuthenticator, member_id: str = "akash") -> int:
    issued = await r.service.register_options(who(member_id), signed.session_token)
    credential = device.register(issued.options)
    return await r.service.register(who(member_id), signed.session_token, credential, pre_id=issued.pre_id)


async def passkey_in(r: Rig, device: SoftAuthenticator) -> SignedIn:
    issued = await r.service.passkey_options()
    return await r.service.passkey(device.assertion(issued.options), pre_id=issued.pre_id, user_agent=SAFARI_ON_A_MAC)


# ---------- what is set up here (§3.1 step 1, §5.6) ----------


def test_ma185_the_page_is_offered_google_and_a_passkey_with_the_web_client_id() -> None:
    setup = rig().service.setup()
    assert setup.providers == (Provider.GOOGLE, Provider.PASSKEY)
    assert setup.google_client_id == FAKE_GOOGLE_CLIENT_ID


def test_ma185_with_no_relying_party_only_google_is_offered() -> None:
    settings = Settings(environment="local", web_origin=FAKE_ORIGIN, google_web_client_id=FAKE_GOOGLE_CLIENT_ID)
    assert rig(settings).service.setup().providers == (Provider.GOOGLE,)


async def test_ma185_with_no_broker_every_sign_in_answers_unavailable() -> None:
    r = rig(broker=False)
    with pytest.raises(SignInUnavailableError):
        r.service.setup()
    with pytest.raises(SignInUnavailableError):
        await r.service.nonce("google_sign_in")
    with pytest.raises(SignInUnavailableError):
        await r.service.google("x.y.z", pre_id=None)
    with pytest.raises(SignInUnavailableError):
        await r.service.peek(new_token())
    with pytest.raises(SignInUnavailableError):
        await r.service.passkey_options()
    with pytest.raises(SignInUnavailableError):
        await r.service.passkey({}, pre_id=None)
    assert r.store.preauth == {}


def test_ma185_with_no_google_client_id_sign_in_is_unavailable() -> None:
    settings = Settings(environment="local", web_origin=FAKE_ORIGIN)
    with pytest.raises(SignInUnavailableError):
        rig(settings).service.setup()


# ---------- the nonce (§3.1 step 2) ----------


async def test_ma185_a_nonce_is_kept_only_as_hashes_against_a_fresh_pre_auth_id() -> None:
    r = rig()
    issued = await r.service.nonce("google_sign_in")
    held = r.store.preauth[token_hash(issued.pre_id), Purpose.GOOGLE_SIGN_IN]
    assert held.value_hash == token_hash(issued.nonce)
    assert held.until == NOW + PREAUTH_FOR
    assert issued.pre_id != issued.nonce


@pytest.mark.parametrize("purpose", ["passkey_sign_in", "passkey_register", "anything", ""])
async def test_ma185_a_nonce_is_only_for_google_or_a_claim(purpose: str) -> None:
    r = rig()
    with pytest.raises(InvalidInputError) as refused:
        await r.service.nonce(purpose)
    assert refused.value.code == "invalid"
    assert r.store.preauth == {}


# ---------- Google, for a member already linked (§3.1) ----------


async def test_ma185_a_linked_member_signs_in_with_google_through_the_broker() -> None:
    r = rig()
    signed = await google_in(r)
    assert signed.member.member_id == "akash"
    session = r.store.sessions[token_hash(signed.session_token)]
    assert (session.portfolio_id, session.member_id, session.way) == (PID, "akash", SessionWay.GOOGLE)
    assert session.created_at == session.last_seen_at == NOW
    assert session.idle_until == NOW + timedelta(days=7)
    assert session.expires_at == NOW + timedelta(days=30)
    assert session.label == "Safari on a Mac"
    broker = r.world.broker
    assert broker.started == [cognito_username(AKASH_SUB)]
    assert [(a.provider, a.subject) for a in broker.answered] == [(Provider.GOOGLE, AKASH_SUB)]
    assert broker.revoked == ["refresh-1"]
    assert r.store.preauth == {}  # the nonce is used up
    row = r.store.of(PID).audit[-1]
    assert (row.actor, row.via, row.action) == ("akash", AuthVia.GOOGLE, AuditAction.SIGN_IN)


async def test_ma185_a_nonce_is_used_once() -> None:
    r = rig()
    issued = await r.service.nonce("google_sign_in")
    token = r.world.google.token(sub=AKASH_SUB, nonce=issued.nonce, now=NOW)
    await r.service.google(token, pre_id=issued.pre_id)
    with pytest.raises(ProofRefusedError):
        await r.service.google(token, pre_id=issued.pre_id)
    assert len(r.store.sessions) == 1


async def nonce_case(r: Rig, case: str) -> tuple[str, str | None]:
    """A token and the pre-auth id a case posts it with."""
    google = r.world.google
    if case == "an expired nonce":
        issued = await r.service.nonce("google_sign_in")
        r.clock.tick(PREAUTH_FOR)
        return google.token(sub=AKASH_SUB, nonce=issued.nonce, now=r.clock.at), issued.pre_id
    purpose = "claim" if case == "a claim's nonce" else "google_sign_in"
    issued = await r.service.nonce(purpose)
    nonce = None if case == "no nonce" else new_token() if case == "a nonce never issued" else issued.nonce
    pre_id = {"no pre-auth cookie": None, "another browser's pre-auth id": new_token()}.get(case, issued.pre_id)
    return google.token(sub=AKASH_SUB, nonce=nonce, now=r.clock.at), pre_id


@pytest.mark.parametrize(
    "case",
    [
        "a nonce never issued",
        "no nonce",
        "no pre-auth cookie",
        "another browser's pre-auth id",
        "a claim's nonce",
        "an expired nonce",
    ],
)
async def test_ma185_a_nonce_holds_only_once_for_the_browser_and_purpose_it_was_issued_for(case: str) -> None:
    r = rig()
    token, pre_id = await nonce_case(r, case)
    with pytest.raises(ProofRefusedError) as refused:
        await r.service.google(token, pre_id=pre_id)
    assert refused.value.code == "proof_refused"
    assert r.store.sessions == {}
    assert r.world.broker.started == []


@pytest.mark.parametrize(
    "case", ["forged", "another audience", "expired", "an unknown key", "no signature", "not a token"]
)
async def test_ma185_a_token_that_does_not_hold_is_refused_before_anything_is_read(case: str) -> None:
    r = rig()
    issued = await r.service.nonce("google_sign_in")
    google = r.world.google
    tokens = {
        "forged": lambda: FakeGoogle(key=OTHER_RSA_KEY).token(sub=AKASH_SUB, nonce=issued.nonce, now=NOW),
        "another audience": lambda: google.token(
            sub=AKASH_SUB, nonce=issued.nonce, now=NOW, audience="999-ios.apps.googleusercontent.com"
        ),
        "expired": lambda: google.token(sub=AKASH_SUB, nonce=issued.nonce, now=NOW - timedelta(hours=2)),
        "an unknown key": lambda: google.token(sub=AKASH_SUB, nonce=issued.nonce, now=NOW, kid="another-kid"),
        "no signature": lambda: "eyJhbGciOiJub25lIiwia2lkIjoiZmFrZS1raWQtMSJ9.eyJzdWIiOiIxIn0.",
        "not a token": lambda: "not a token",
    }
    with pytest.raises(ProofRefusedError):
        await r.service.google(tokens[case](), pre_id=issued.pre_id)
    assert r.store.sessions == {}
    assert (token_hash(issued.pre_id), Purpose.GOOGLE_SIGN_IN) in r.store.preauth  # the nonce is still unused


async def test_ma185_an_account_linked_to_no_one_is_not_linked() -> None:
    r = rig()
    with pytest.raises(NotLinkedError) as refused:
        await google_in(r, MANI_SUB)
    assert refused.value.code == "not_linked"
    assert r.store.sessions == {}


@pytest.mark.parametrize("case", ["left", "gone", "relinked"])
async def test_ma185_a_member_who_left_or_lost_their_link_meets_the_same_refusal(case: str) -> None:
    r = rig()
    if case == "left":
        set_member(r, "akash", status=MemberStatus.LEFT)
    elif case == "gone":
        del r.store.of(PID).members["akash"]
    else:
        set_member(r, "akash", google_sub="999999")
    with pytest.raises(NotLinkedError):
        await google_in(r)
    assert r.world.broker.started == []


async def test_ma185_a_paused_member_is_refused_as_paused() -> None:
    r = rig()
    set_member(r, "akash", status=MemberStatus.PAUSED)
    with pytest.raises(PausedError) as refused:
        await google_in(r)
    assert refused.value.code == "paused"
    assert r.store.sessions == {}


@pytest.mark.parametrize("part", ["broker", "keys"])
async def test_ma185_cognito_or_googles_keys_out_of_reach_is_unavailable(part: str) -> None:
    r = rig()
    out = SignInUnavailableError("out of reach")
    if part == "broker":
        r.world.broker.fails = out
    else:
        r.world.keys.fails = out
    with pytest.raises(SignInUnavailableError):
        await google_in(r)
    assert r.store.sessions == {}


async def test_ma185_cognito_refusing_the_brokers_answer_makes_no_session() -> None:
    r = rig()
    r.world.broker.key = b"x" * 32  # the pool's key is not the api's
    with pytest.raises(ProofRefusedError):
        await google_in(r)
    assert r.store.sessions == {}
    assert r.world.broker.revoked == []


# ---------- the claim (§3.2) ----------


async def test_ma416_a_claim_is_peeked_with_whose_it_is_and_the_address_to_hint() -> None:
    r = rig()
    token = await make_claim(r)
    peek = await r.service.peek(token)
    assert (peek.member_name, peek.login_hint, peek.expires_at) == ("Mani", MANI_EMAIL, NOW + CLAIM_FOR)
    # MA-185 round 2 c1 names who made the link: the household's owner, by the name the household knows them by.
    assert peek.owner_name == "Akash"


async def test_ma416_a_member_claims_their_link_and_is_signed_in() -> None:
    r = rig()
    token = await make_claim(r)
    signed = await google_in(r, MANI_SUB, purpose="claim", claim=token, email="Mani@Example.com")
    username = cognito_username(MANI_SUB)
    assert signed.member.member_id == "mani"
    mani = member(r, "mani")
    assert (mani.google_sub, mani.cognito_username, mani.linked_at) == (MANI_SUB, username, NOW)
    claim = r.store.claims[token_hash(token)]
    assert (claim.used_by, claim.used_at, claim.email) == (username, NOW, None)
    assert r.store.links[Issuer.GOOGLE, MANI_SUB].member_id == "mani"
    assert r.store.links[Issuer.COGNITO, username].member_id == "mani"
    assert r.world.pool.users[username] == Anchor(provider=Provider.GOOGLE, subject=MANI_SUB)
    assert r.world.admin.ensured == [username]
    actions = [(row.action, row.via) for row in r.store.of(PID).audit[-2:]]
    assert actions == [(AuditAction.LINK, AuthVia.CLAIM), (AuditAction.SIGN_IN, AuthVia.GOOGLE)]
    assert r.store.sessions[token_hash(signed.session_token)].member_id == "mani"
    again = await google_in(r, MANI_SUB)  # and from now on signs in with Google alone
    assert again.member.member_id == "mani"


async def test_ma416_a_cognito_user_left_from_an_earlier_attempt_is_used_again() -> None:
    r = rig()
    username = cognito_username(MANI_SUB)
    r.world.pool.users[username] = Anchor(provider=Provider.GOOGLE, subject=MANI_SUB)
    token = await make_claim(r)
    signed = await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    assert signed.member.member_id == "mani"


async def test_ma416_an_unknown_claim_is_404_on_peek_and_redemption() -> None:
    r = rig()
    with pytest.raises(ClaimUnknownError) as refused:
        await r.service.peek(new_token())
    assert refused.value.code == "claim_unknown"
    with pytest.raises(ClaimUnknownError):
        await google_in(r, MANI_SUB, purpose="claim", claim=new_token(), email=MANI_EMAIL)


async def test_ma416_a_claim_is_used_once() -> None:
    r = rig()
    token = await make_claim(r)
    await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    with pytest.raises(ClaimUsedError) as refused:
        await r.service.peek(token)
    assert refused.value.code == "claim_used"
    with pytest.raises(ClaimUsedError):
        await google_in(r, "404857600123456789012", purpose="claim", claim=token, email=MANI_EMAIL)


async def test_ma416_a_claim_expires_after_30_minutes() -> None:
    r = rig()
    token = await make_claim(r)
    r.clock.tick(CLAIM_FOR)
    with pytest.raises(ClaimExpiredError) as refused:
        await r.service.peek(token)
    assert refused.value.code == "claim_expired"
    with pytest.raises(ClaimExpiredError):
        await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    assert member(r, "mani").google_sub is None


async def test_ma416_a_claim_needs_a_claim_nonce() -> None:
    r = rig()
    token = await make_claim(r)
    with pytest.raises(ProofRefusedError):
        await google_in(r, MANI_SUB, purpose="google_sign_in", claim=token, email=MANI_EMAIL)
    assert not r.store.claims[token_hash(token)].used


@pytest.mark.parametrize(
    ("email", "verified"),
    [("someone@example.com", True), (MANI_EMAIL, False), (None, True), ("not an address", True)],
    ids=["another address", "not verified", "no address", "not an address"],
)
async def test_ma416_a_google_account_the_claim_was_not_made_for_is_refused_and_leaves_it_unused(
    email: str | None, *, verified: bool
) -> None:
    r = rig()
    token = await make_claim(r)
    rows = len(r.store.of(PID).audit)
    with pytest.raises(ClaimWrongAccountError) as refused:
        await google_in(r, MANI_SUB, purpose="claim", claim=token, email=email, email_verified=verified)
    assert refused.value.code == "claim_wrong_account"
    claim = r.store.claims[token_hash(token)]
    assert not claim.used
    assert claim.email == MANI_EMAIL
    assert (Issuer.GOOGLE, MANI_SUB) not in r.store.links
    assert r.world.admin.ensured == []
    assert len(r.store.of(PID).audit) == rows
    signed = await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)  # the right one still can
    assert signed.member.member_id == "mani"


@pytest.mark.parametrize(
    ("status", "error"),
    [(MemberStatus.PAUSED, PausedError), (MemberStatus.LEFT, NotLinkedError), (None, NotLinkedError)],
    ids=["paused", "left", "gone"],
)
async def test_ma416_a_claims_member_must_be_active(status: MemberStatus | None, error: type[Exception]) -> None:
    r = rig()
    token = await make_claim(r)
    if status is None:
        del r.store.of(PID).members["mani"]
    else:
        set_member(r, "mani", status=status)
    with pytest.raises(error):
        await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    assert not r.store.claims[token_hash(token)].used


async def test_ma416_a_claims_member_already_linked_is_refused() -> None:
    r = rig()
    token = await make_claim(r)
    set_member(r, "mani", google_sub="304857600123456789012", cognito_username="g_" + "c" * 32, linked_at=NOW)
    with pytest.raises(MemberAlreadyLinkedError) as refused:
        await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    assert refused.value.code == "member_already_linked"
    assert not r.store.claims[token_hash(token)].used


async def test_ma416_one_google_account_never_holds_two_members() -> None:
    r = rig()
    token = await make_claim(r)
    with pytest.raises(AlreadyLinkedError) as refused:
        await google_in(r, AKASH_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    assert refused.value.code == "already_linked"
    assert not r.store.claims[token_hash(token)].used
    assert member(r, "mani").google_sub is None
    assert r.store.links[Issuer.GOOGLE, AKASH_SUB].member_id == "akash"


async def test_ma416_a_cognito_user_holding_another_anchor_is_refused() -> None:
    r = rig()
    r.world.pool.users[cognito_username(MANI_SUB)] = Anchor(provider=Provider.GOOGLE, subject="999")
    token = await make_claim(r)
    with pytest.raises(ProofRefusedError):
        await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    assert not r.store.claims[token_hash(token)].used


async def test_ma416_with_no_admin_calls_a_claim_is_unavailable() -> None:
    r = rig(admin=False)
    token = await make_claim(r)
    with pytest.raises(SignInUnavailableError):
        await google_in(r, MANI_SUB, purpose="claim", claim=token, email=MANI_EMAIL)
    assert not r.store.claims[token_hash(token)].used


# ---------- adding a passkey (§3.3) ----------


async def test_ma185_a_fresh_session_adds_a_passkey_and_its_challenge_becomes_the_handle() -> None:
    r = rig()
    signed = await google_in(r)
    issued = await r.service.register_options(who("akash"), signed.session_token)
    options = dict(issued.options)
    assert options["rp"] == {"name": "MyPaisa", "id": FAKE_RP_ID}
    assert options["user"] == {"id": options["challenge"], "name": "Akash", "displayName": "Akash"}
    assert options["excludeCredentials"] == []
    assert (token_hash(issued.pre_id), Purpose.PASSKEY_REGISTER) in r.store.preauth
    device = SoftAuthenticator(FAKE_ORIGIN)
    count = await r.service.register(who("akash"), signed.session_token, device.register(options), pre_id=issued.pre_id)
    assert count == 1
    assert member(r, "akash").webauthn_handle == options["challenge"]
    (stored,) = r.store.passkeys.values()
    assert (stored.member_id, stored.credential_id, stored.rp_id, stored.transports) == (
        "akash",
        device.raw_id,
        FAKE_RP_ID,
        ("internal",),
    )
    row = r.store.of(PID).audit[-1]
    assert (row.via, row.action, row.after) == (
        AuthVia.GOOGLE,
        AuditAction.PASSKEY_ADD,
        {"provider": "passkey", "credential": stored.credential_hash[:8]},
    )


async def test_ma185_a_second_passkey_keeps_the_handle_and_excludes_the_first() -> None:
    r = rig()
    signed = await google_in(r)
    first = SoftAuthenticator(FAKE_ORIGIN)
    await add_passkey(r, signed, first)
    handle = member(r, "akash").webauthn_handle
    issued = await r.service.register_options(who("akash"), signed.session_token)
    assert issued.options["user"] == {"id": handle, "name": "Akash", "displayName": "Akash"}
    assert issued.options["excludeCredentials"] == [{"id": first.raw_id, "type": "public-key"}]
    second = SoftAuthenticator(FAKE_ORIGIN, credential_id=bytes(range(16, 32)))
    count = await r.service.register(
        who("akash"), signed.session_token, second.register(issued.options), pre_id=issued.pre_id
    )
    assert count == 2
    assert member(r, "akash").webauthn_handle == handle


async def test_ma185_a_passkey_is_added_only_within_10_minutes_of_signing_in() -> None:
    r = rig()
    signed = await google_in(r)
    issued = await r.service.register_options(who("akash"), signed.session_token)
    r.clock.tick(FRESH_SIGN_IN_FOR + timedelta(seconds=1))
    with pytest.raises(SignInAgainError) as refused:
        await r.service.register_options(who("akash"), signed.session_token)
    assert refused.value.code == "sign_in_again"
    credential = SoftAuthenticator(FAKE_ORIGIN).register(issued.options)
    with pytest.raises(SignInAgainError):
        await r.service.register(who("akash"), signed.session_token, credential, pre_id=issued.pre_id)
    assert r.store.passkeys == {}


@pytest.mark.parametrize("token", ["none", "unknown", "another member's"])
async def test_ma185_a_passkey_is_added_only_from_the_askers_own_session(token: str) -> None:
    r = rig()
    signed = await google_in(r)
    given = {"none": None, "unknown": new_token(), "another member's": signed.session_token}[token]
    with pytest.raises(SessionEndedError):
        await r.service.register_options(who("mani"), given)


@pytest.mark.parametrize("case", ["another origin", "no pre-auth cookie", "used twice", "not a credential"])
async def test_ma185_a_registration_that_does_not_hold_is_refused_with_400(case: str) -> None:
    r = rig()
    signed = await google_in(r)
    issued = await r.service.register_options(who("akash"), signed.session_token)
    device = SoftAuthenticator(FAKE_ORIGIN)
    credential = device.register(
        issued.options, origin="https://dashboard-dev.mypaisapp.com" if case == "another origin" else None
    )
    pre_id: str | None = None if case == "no pre-auth cookie" else issued.pre_id
    if case == "used twice":
        await r.service.register(who("akash"), signed.session_token, credential, pre_id=pre_id)
    if case == "not a credential":
        credential = {"id": "x"}
    with pytest.raises(RegistrationRefusedError) as refused:
        await r.service.register(who("akash"), signed.session_token, credential, pre_id=pre_id)
    assert refused.value.code == "proof_refused"
    assert len(r.store.passkeys) == (1 if case == "used twice" else 0)


async def test_ma185_a_passkey_registered_twice_is_known() -> None:
    r = rig()
    signed = await google_in(r)
    device = SoftAuthenticator(FAKE_ORIGIN)
    await add_passkey(r, signed, device)
    with pytest.raises(PasskeyKnownError) as refused:
        await add_passkey(r, signed, device)
    assert refused.value.code == "passkey_known"


async def test_ma185_with_no_relying_party_passkeys_are_unavailable() -> None:
    settings = Settings(environment="local", web_origin=FAKE_ORIGIN, google_web_client_id=FAKE_GOOGLE_CLIENT_ID)
    r = rig(settings)
    signed = await google_in(r)
    with pytest.raises(SignInUnavailableError):
        await r.service.register_options(who("akash"), signed.session_token)
    with pytest.raises(SignInUnavailableError):
        await r.service.passkey_options()


# ---------- passkey sign-in (§3.4) ----------


async def passkey_rig() -> tuple[Rig, SoftAuthenticator]:
    r = rig()
    device = SoftAuthenticator(FAKE_ORIGIN)
    await add_passkey(r, await google_in(r), device)
    return r, device


async def test_ma185_a_passkey_signs_in_through_the_broker_and_stores_its_count() -> None:
    r, device = await passkey_rig()
    r.clock.tick(timedelta(hours=1))
    device.count = 5
    issued = await r.service.passkey_options()
    assert issued.options["allowCredentials"] == []
    assert issued.options["userVerification"] == "required"
    signed = await r.service.passkey(device.assertion(issued.options), pre_id=issued.pre_id)
    assert signed.member.member_id == "akash"
    session = r.store.sessions[token_hash(signed.session_token)]
    assert session.way is SessionWay.PASSKEY
    assert (r.world.broker.answered[-1].provider, r.world.broker.answered[-1].subject) == (Provider.PASSKEY, AKASH_SUB)
    (stored,) = r.store.passkeys.values()
    assert (stored.sign_count, stored.last_used_at) == (5, r.clock.at)
    row = r.store.of(PID).audit[-1]
    assert (row.via, row.action) == (AuthVia.PASSKEY, AuditAction.SIGN_IN)
    assert row.after == {
        "provider": "passkey",
        "session": session.session_hash[:8],
        "credential": stored.credential_hash[:8],
    }


async def test_ma185_a_passkey_this_database_does_not_know_is_not_linked() -> None:
    r, device = await passkey_rig()
    stranger = SoftAuthenticator(FAKE_ORIGIN, credential_id=b"\xff" * 16, user_handle=device.user_handle)
    with pytest.raises(NotLinkedError):
        await passkey_in(r, stranger)


@pytest.mark.parametrize("case", ["another handle", "another origin", "a falling count", "used twice", "unreadable"])
async def test_ma185_an_assertion_that_does_not_hold_is_refused(case: str) -> None:
    r, device = await passkey_rig()
    if case == "a falling count":
        device.count = 5
        await passkey_in(r, device)
        device.count = 3
    if case == "another handle":
        device.user_handle = "B" * 43
    issued = await r.service.passkey_options()
    origin = "https://dashboard-dev.mypaisapp.com" if case == "another origin" else None
    credential = device.assertion(issued.options, origin=origin)
    if case == "used twice":
        await r.service.passkey(credential, pre_id=issued.pre_id)
    if case == "unreadable":
        credential = {"rawId": 1}
    sessions = len(r.store.sessions)
    with pytest.raises(ProofRefusedError):
        await r.service.passkey(credential, pre_id=issued.pre_id)
    assert len(r.store.sessions) == sessions


@pytest.mark.parametrize(("status", "error"), [(MemberStatus.PAUSED, PausedError), (MemberStatus.LEFT, NotLinkedError)])
async def test_ma185_a_passkey_of_a_paused_or_departed_member_is_refused(
    status: MemberStatus, error: type[Exception]
) -> None:
    r, device = await passkey_rig()
    set_member(r, "akash", status=status)
    with pytest.raises(error):
        await passkey_in(r, device)


async def test_ma185_a_passkey_whose_member_is_gone_is_not_linked() -> None:
    r, device = await passkey_rig()
    del r.store.of(PID).members["akash"]
    with pytest.raises(NotLinkedError):
        await passkey_in(r, device)


# ---------- signing out (§3.6, §3.7) ----------


async def test_ma172_signing_out_deletes_this_browsers_session_alone() -> None:
    r = rig()
    here, there = await google_in(r), await google_in(r)
    await r.service.sign_out(here.session_token, everywhere=False)
    assert token_hash(here.session_token) not in r.store.sessions
    assert token_hash(there.session_token) in r.store.sessions
    row = r.store.of(PID).audit[-1]
    assert (row.via, row.action) == (AuthVia.GOOGLE, AuditAction.SIGN_OUT)


async def test_ma172_signing_out_everywhere_ends_every_session_from_the_next_whole_second() -> None:
    r = rig()
    here, there = await google_in(r), await google_in(r)
    await r.service.sign_out(here.session_token, everywhere=True)
    epoch = datetime(2026, 12, 14, 9, 0, 1, tzinfo=UTC)
    assert member(r, "akash").session_epoch == epoch
    assert token_hash(here.session_token) not in r.store.sessions
    gate = SessionGate(
        sessions=FakeSessionStore(r.store), members=FakeMembers(r.store), clock=r.clock, settings=SETTINGS
    )
    with pytest.raises(SessionEndedError):
        await gate.principal(there.session_token)
    row = r.store.of(PID).audit[-1]
    assert (row.action, row.after) == (
        AuditAction.END_SESSIONS,
        {"session_epoch": epoch.isoformat(), "provider": "google", "session": token_hash(here.session_token)[:8]},
    )
    rows = len(r.store.of(PID).audit)
    await r.service.sign_out(there.session_token, everywhere=False)  # an ended session writes nothing
    assert len(r.store.of(PID).audit) == rows


@pytest.mark.parametrize("case", ["no session", "unknown", "expired", "idle", "stub", "left", "gone"])
async def test_ma172_signing_out_with_no_live_session_writes_nothing(case: str) -> None:
    r = rig()
    signed = await google_in(r)
    rows = len(r.store.of(PID).audit)
    session_hash = token_hash(signed.session_token)
    token: str | None = signed.session_token
    match case:
        case "no session":
            token = None
        case "unknown":
            token = new_token()
        case "expired":
            r.clock.tick(timedelta(days=30, seconds=1))
        case "idle":
            r.clock.tick(timedelta(days=7, seconds=1))
        case "stub":
            r.store.sessions[session_hash] = r.store.sessions[session_hash].model_copy(update={"way": SessionWay.STUB})
        case "left":
            set_member(r, "akash", status=MemberStatus.LEFT)
        case _:
            del r.store.of(PID).members["akash"]
    await r.service.sign_out(token, everywhere=True)
    await r.service.sign_out(token, everywhere=False)
    assert len(r.store.of(PID).audit) == rows


def test_ma172_the_epoch_is_the_next_whole_second() -> None:
    assert next_whole_second(datetime(2026, 12, 14, 9, 0, 0, 300_000, tzinfo=UTC)) == datetime(
        2026, 12, 14, 9, 0, 1, tzinfo=UTC
    )
    assert next_whole_second(datetime(2026, 12, 14, 9, 0, 0, tzinfo=UTC)) == datetime(2026, 12, 14, 9, 0, 1, tzinfo=UTC)


# ---------- no audit row holds a secret (§5.7) ----------


async def test_ma185_no_audit_row_holds_a_token_nonce_challenge_email_sub_key_or_whole_hash() -> None:
    r = rig()
    secrets: list[str] = [AKASH_SUB, MANI_SUB, MANI_EMAIL, "Mani@Example.com"]
    issued = await r.service.nonce("google_sign_in")
    id_token = r.world.google.token(sub=AKASH_SUB, nonce=issued.nonce, now=NOW, email="akash@example.com")
    akash = await r.service.google(id_token, pre_id=issued.pre_id)
    secrets += [issued.nonce, issued.pre_id, id_token, akash.session_token, "akash@example.com"]
    claim = await make_claim(r)
    issued = await r.service.nonce("claim")
    id_token = r.world.google.token(sub=MANI_SUB, nonce=issued.nonce, now=NOW, email=MANI_EMAIL)
    mani = await r.service.google(id_token, pre_id=issued.pre_id, claim_token=claim)
    secrets += [claim, issued.nonce, issued.pre_id, id_token, mani.session_token]
    device = SoftAuthenticator(FAKE_ORIGIN)
    options = await r.service.register_options(who("akash"), akash.session_token)
    credential = device.register(options.options)
    await r.service.register(who("akash"), akash.session_token, credential, pre_id=options.pre_id)
    secrets += [str(options.options["challenge"]), options.pre_id, device.raw_id]
    request = await r.service.passkey_options()
    by_passkey = await r.service.passkey(device.assertion(request.options), pre_id=request.pre_id)
    secrets += [str(request.options["challenge"]), request.pre_id, by_passkey.session_token]
    await r.service.sign_out(mani.session_token, everywhere=False)
    await r.service.sign_out(by_passkey.session_token, everywhere=True)
    (stored,) = r.store.passkeys.values()
    secrets += [stored.public_key, stored.credential_hash, token_hash(claim)]
    secrets += [token_hash(s.session_token) for s in (akash, mani, by_passkey)]
    rows = [row.model_dump_json() for row in r.store.of(PID).audit]
    assert {row.action for row in r.store.of(PID).audit} >= {
        AuditAction.LINK,
        AuditAction.SIGN_IN,
        AuditAction.PASSKEY_ADD,
        AuditAction.SIGN_OUT,
        AuditAction.END_SESSIONS,
    }
    found = [(secret, row) for secret in secrets for row in rows if secret in row]
    assert found == []


# ---------- the session's browser label (§5.2) ----------


@pytest.mark.parametrize(
    ("agent", "label"),
    [
        (SAFARI_ON_A_MAC, "Safari on a Mac"),
        (
            "Mozilla/5.0 (Windows NT 10.0; Win64) Chrome/131.0 Safari/537.36",
            "Chrome on Windows",
        ),
        ("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0", "Edge on Windows"),
        (
            "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Mobile Safari/604.1",
            "Safari on an iPhone",
        ),
        ("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", "Firefox on Linux"),
        ("curl/8.7.1", None),
        (None, None),
        ("Chrome/1é", None),
    ],
)
def test_ma185_a_session_carries_a_coarse_browser_label(agent: str | None, label: str | None) -> None:
    assert browser_label(agent) == label


# ---------- a member gone between two steps ----------


async def test_ma416_a_claim_whose_member_is_gone_is_unknown() -> None:
    r = rig()
    token = await make_claim(r)
    del r.store.of(PID).members["mani"]
    with pytest.raises(ClaimUnknownError):
        await r.service.peek(token)


async def test_ma185_a_member_gone_after_signing_in_adds_no_passkey() -> None:
    r = rig()
    signed = await google_in(r)
    issued = await r.service.register_options(who("akash"), signed.session_token)
    credential = SoftAuthenticator(FAKE_ORIGIN).register(issued.options)
    del r.store.of(PID).members["akash"]
    with pytest.raises(SessionEndedError):
        await r.service.register_options(who("akash"), signed.session_token)
    with pytest.raises(SessionEndedError):
        await r.service.register(who("akash"), signed.session_token, credential, pre_id=issued.pre_id)
    assert r.store.passkeys == {}


async def test_ma185_a_passkey_of_a_member_with_no_handle_is_refused() -> None:
    r, device = await passkey_rig()
    set_member(r, "akash", webauthn_handle=None)
    with pytest.raises(ProofRefusedError):
        await passkey_in(r, device)

"""Sign-in (MA-185, MA-172's web part, MA-416; docs/backend/auth-design.md §3.1 to §3.4, §3.6, §3.7, §3.8 and §5.1).

`SignInService` runs every flow but the per-call check, which is `services/sessions.py`'s `SessionGate` (§3.5):

- **Google** (§3.1): a nonce is issued against a pre-auth id P (the pre-auth cookie) and its hash kept; Google's ID
  token is checked by the api itself (`identity/google.py`, against the key `ProviderKeys` gives for its `kid`); the
  nonce is consumed once, only by the browser holding P; the account's link names the member, who must be active and
  still linked to that account.
- **A claim** (§3.2, MA-416): the same token, with the claim link's token T. The claim must exist, be unused and
  unexpired; the account's verified email must be the one the owner named (a guard only: the sub stays the key, and a
  wrong account leaves the claim unused, `ClaimWrongAccountError`); its member must be active and unlinked; and the
  account must hold no member here yet. Then Cognito's user is made or checked (`IdentityAdmin`), and the claim, the
  two links and the member are written in one transaction with the `link` row.
- **A passkey** (§3.3, §3.4): options carry a challenge kept like a nonce; a registration needs a session made in the
  last 10 minutes (OQ-7); an assertion is checked against the stored key, the member's handle, the exact origin and
  relying party, with the user verified (`identity/webauthn.py`).
- **The broker** (§3.1 steps 8 and 9): for every sign-in, Cognito's custom challenge is answered with the broker key's
  MAC over `identity/broker.py`'s message, and the refresh token Cognito returns is revoked at once; the three tokens
  are dropped. Then the session is written with the `sign_in` row, and its value S goes to the cookie alone.
- **Signing out** (§3.6, §3.7): this browser's session is deleted with a `sign_out` row; everywhere, the member's
  session epoch moves to the next whole second, with an `end_sessions` row. With no session, or one that has ended,
  nothing is written, and the answer is the same.

Every refusal is a `core.errors` class with the code §3.8 names; the checks in `identity/` raise their own, which are
answered here as `ProofRefusedError` (401) or, for a registration, `RegistrationRefusedError` (400). Sign-in that is
not set up here (no broker, no broker key, no Google client id, or no relying party for a passkey) is a
`SignInUnavailableError` (503), never a fallback. Every write goes through `services/records.py`'s write service.

Nothing here keeps a secret in clear: P, N, a challenge, S and T are stored only as their SHA-256
(`identity/secrets.py`'s `token_hash`), and no audit row holds a token, nonce, challenge, email, sub or public key."""

import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Final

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
    PausedError,
    ProofRefusedError,
    RegistrationRefusedError,
    SessionEndedError,
    SignInAgainError,
    SignInUnavailableError,
)
from mypaisa_agent.domain.identity import (
    FRESH_SIGN_IN_FOR,
    PREAUTH_FOR,
    Anchor,
    BrokerAnswer,
    Claim,
    IdentityLink,
    Issuer,
    Passkey,
    Provider,
    Purpose,
    Session,
    SessionWay,
    normal_email,
)
from mypaisa_agent.domain.members import Member, MemberStatus, Principal, Role
from mypaisa_agent.identity import broker as broker_mac
from mypaisa_agent.identity import google, webauthn
from mypaisa_agent.identity.secrets import cognito_username, new_token, token_hash
from mypaisa_agent.repositories.identity import (
    BrokerKey,
    ClaimStore,
    CognitoBroker,
    IdentityAdmin,
    IdentityIndex,
    PasskeyStore,
    PreAuthStore,
    ProviderKeys,
    SessionStore,
)
from mypaisa_agent.repositories.records import Clock, MemberRepository
from mypaisa_agent.services.records import RecordWriteService

NOT_SET_UP: Final = "Sign-in is not set up here."
NO_PASSKEYS: Final = "Passkeys are not set up here."
REFUSED: Final = "We couldn't sign you in. Try again."
NOT_LINKED: Final = "That account is not linked to anyone in this household."
PAUSED: Final = "The household's owner has paused your access to MyPaisa."
ENDED: Final = "Your session has ended. Sign in again."
NONCE_PURPOSES: Final = frozenset({Purpose.GOOGLE_SIGN_IN, Purpose.CLAIM})  # what POST /v1/auth/nonce issues (§5.1)


@dataclass(frozen=True, slots=True)
class SignInSetup:
    """What the sign-in page is told (§3.1 step 1): the ways offered here, and Google's web client id (public)."""

    providers: tuple[Provider, ...]
    google_client_id: str


@dataclass(frozen=True, slots=True)
class NonceIssued:
    """A nonce issued (§3.1 step 2): P, for the pre-auth cookie, and N, for Google's button. Only their hashes are
    kept."""

    pre_id: str
    nonce: str


@dataclass(frozen=True, slots=True)
class OptionsIssued:
    """A WebAuthn challenge issued (§3.3 step 2, §3.4 step 1): P, for the pre-auth cookie, and the options holding the
    challenge, for the browser. Only their hashes are kept."""

    pre_id: str
    options: Mapping[str, object]


@dataclass(frozen=True, slots=True)
class SignedIn:
    """A sign-in made (§3.1 step 10): the member, and S, the session's value, for the session cookie alone."""

    member: Member
    session_token: str


@dataclass(frozen=True, slots=True)
class ClaimPeek:
    """What a claim link's page shows before the member signs in (§3.2 step 4): whose it is, the address Google is
    hinted with (the one the owner named), when it stops working, and who made it: the household's owner, by the name
    the household knows them by (MA-185 round 2 c1 names him; None when the owner has no name stored)."""

    member_name: str
    login_hint: str
    expires_at: datetime
    owner_name: str | None = None


@dataclass(frozen=True, slots=True)
class _Found:
    """A member found for a sign-in, with the household they are in (a `Member` does not carry it)."""

    portfolio_id: str
    member: Member

    @property
    def principal(self) -> Principal:
        return Principal(portfolio_id=self.portfolio_id, member_id=self.member.member_id)


# ---------- a coarse browser label, for the session (§5.2; MA-76's notice reads it later) ----------

_BROWSERS: Final = (("Edg/", "Edge"), ("Firefox/", "Firefox"), ("Chrome/", "Chrome"), ("Safari/", "Safari"))
_SYSTEMS: Final = (
    ("iPhone", "an iPhone"),
    ("iPad", "an iPad"),
    ("Android", "Android"),
    ("Macintosh", "a Mac"),
    ("Windows", "Windows"),
    ("Linux", "Linux"),
)
_PRINTABLE: Final = re.compile(r"[\x20-\x7e]{1,1024}")


def browser_label(user_agent: str | None) -> str | None:
    """A coarse label for the browser a session was made in, from its User-Agent ("Safari on a Mac"): a browser and a
    system from short fixed lists, so it names no version and no device. `None` when neither is recognised."""
    if user_agent is None or not _PRINTABLE.fullmatch(user_agent):
        return None
    browser = next((name for mark, name in _BROWSERS if mark in user_agent), None)
    system = next((name for mark, name in _SYSTEMS if mark in user_agent), None)
    if browser is None and system is None:
        return None
    return f"{browser or 'A browser'} on {system or 'another system'}"


def next_whole_second(now: datetime) -> datetime:
    """The next whole second after `now` (§3.7's session epoch): 12:00:00.3 and 12:00:00.0 both give 12:00:01."""
    return now.replace(microsecond=0) + timedelta(seconds=1)


class SignInService:
    def __init__(  # noqa: PLR0913 - its ports, by constructor
        self,
        *,
        settings: Settings,
        identities: IdentityIndex,
        preauth: PreAuthStore,
        sessions: SessionStore,
        passkeys: PasskeyStore,
        claims: ClaimStore,
        members: MemberRepository,
        writes: RecordWriteService,
        google_keys: ProviderKeys,
        broker: CognitoBroker | None,
        broker_key: BrokerKey | None,
        identity_admin: IdentityAdmin | None,
        clock: Clock,
    ) -> None:
        self._settings = settings
        self._identities = identities
        self._preauth = preauth
        self._sessions = sessions
        self._passkeys = passkeys
        self._claims = claims
        self._members = members
        self._writes = writes
        self._google_keys = google_keys
        self._broker = broker
        self._broker_key = broker_key
        self._identity_admin = identity_admin
        self._clock = clock

    # ---------- what is set up here ----------

    def _ready(self) -> tuple[CognitoBroker, BrokerKey, str]:
        """The broker, its key and Google's web client id, or `SignInUnavailableError`: no sign-in starts without all
        three (§5.6: stub mode and the tests that need no Cognito have no broker)."""
        client_id = self._settings.google_web_client_id
        if self._broker is None or self._broker_key is None or client_id is None:
            raise SignInUnavailableError(NOT_SET_UP)
        return self._broker, self._broker_key, client_id

    def _relying_party(self) -> tuple[str, str]:
        """The passkeys' relying party and the exact origin they are made on, or `SignInUnavailableError`."""
        rp_id, origin = self._settings.passkey_rp_id, self._settings.web_origin
        if rp_id is None or origin is None:
            raise SignInUnavailableError(NO_PASSKEYS)
        return rp_id, origin

    def setup(self) -> SignInSetup:
        """GET /v1/auth/config (§3.1 step 1): Google, and a passkey where a relying party is set. Apple is not offered
        until MA-162 brings its membership (OQ-4)."""
        _, _, client_id = self._ready()
        passkeys = self._settings.passkey_rp_id is not None and self._settings.web_origin is not None
        providers = (Provider.GOOGLE, Provider.PASSKEY) if passkeys else (Provider.GOOGLE,)
        return SignInSetup(providers=providers, google_client_id=client_id)

    # ---------- pre-auth values (§3.1 steps 2 and 6) ----------

    async def _issue(self, purpose: Purpose, value: str) -> str:
        pre_id = new_token()
        until = self._clock.now() + PREAUTH_FOR
        await self._preauth.issue(token_hash(pre_id), purpose, token_hash(value), until)
        return pre_id

    async def _consume(self, pre_id: str | None, purpose: Purpose, value: str) -> bool:
        """Whether `value` was issued for `purpose` to the browser holding `pre_id`, and is now used up."""
        if pre_id is None:
            return False
        return await self._preauth.consume(token_hash(pre_id), purpose, token_hash(value), self._clock.now())

    async def nonce(self, purpose: str) -> NonceIssued:
        """POST /v1/auth/nonce (§3.1 step 2): a nonce N for Google's button, for `google_sign_in` or `claim`, kept
        against a fresh pre-auth id P for 10 minutes. Any other purpose is an `InvalidInputError` (400 `invalid`)."""
        self._ready()
        if purpose not in NONCE_PURPOSES:
            msg = "A nonce is for google_sign_in or claim."
            raise InvalidInputError(msg)
        nonce = new_token()
        return NonceIssued(pre_id=await self._issue(Purpose(purpose), nonce), nonce=nonce)

    # ---------- Google (§3.1) and the claim (§3.2) ----------

    async def _google_claims(self, id_token: str, client_id: str) -> google.GoogleClaims:
        """Google's ID token, checked by the api itself (§3.1 step 5) against the key its `kid` names."""
        try:
            kid = google.unverified_kid(id_token)
        except google.TokenRefusedError as error:
            raise ProofRefusedError(REFUSED) from error
        key = await self._google_keys.signing_key(Issuer.GOOGLE, kid)
        try:
            return google.verify_id_token(id_token, signing_key=key, audience=client_id, now=self._clock.now())
        except google.TokenRefusedError as error:
            raise ProofRefusedError(REFUSED) from error

    async def google(
        self, id_token: str, *, pre_id: str | None, claim_token: str | None = None, user_agent: str | None = None
    ) -> SignedIn:
        """POST /v1/auth/google (§3.1 steps 5 to 10; with `claim_token`, §3.2 steps 6 to 9). Refusals, in the order they
        are checked: `ProofRefusedError` (the token, or its nonce not issued to this browser for this purpose, or used,
        or expired); then for a claim `ClaimUnknownError`, `ClaimUsedError`, `ClaimExpiredError`,
        `ClaimWrongAccountError`, `NotLinkedError` or `PausedError` (its member), `MemberAlreadyLinkedError`,
        `AlreadyLinkedError`; else `NotLinkedError` or `PausedError`; and `SignInUnavailableError` whenever Cognito or
        Google's keys cannot be reached."""
        _, _, client_id = self._ready()
        claims = await self._google_claims(id_token, client_id)
        purpose = Purpose.GOOGLE_SIGN_IN if claim_token is None else Purpose.CLAIM
        if not await self._consume(pre_id, purpose, claims.nonce):
            raise ProofRefusedError(REFUSED)
        found = await self._linked(claims.sub) if claim_token is None else await self._redeem(claim_token, claims)
        return await self._sign_in(found, SessionWay.GOOGLE, label=browser_label(user_agent))

    async def _linked(self, sub: str) -> _Found:
        """The member a Google account is linked to here (§3.1 step 7)."""
        link = await self._identities.by_subject(Issuer.GOOGLE, sub)
        if link is None:
            raise NotLinkedError(NOT_LINKED)
        member = await self._members.get(link.portfolio_id, link.member_id)
        if member is None or member.google_sub != sub or member.cognito_username != link.cognito_username:
            raise NotLinkedError(NOT_LINKED)  # the link outlived the member's: the same refusal as no link (§4.5)
        return _Found(link.portfolio_id, _may_sign_in(member))

    async def _claim(self, token: str) -> Claim:
        """The claim `token` names, unused and unexpired (§3.2 steps 4 and 6)."""
        claim = await self._claims.get(token_hash(token))
        if claim is None:
            msg = "That claim link is not one we made."
            raise ClaimUnknownError(msg)
        if claim.used:
            msg = "That claim link was used already."
            raise ClaimUsedError(msg)
        if self._clock.now() >= claim.expires_at:
            msg = "That claim link has expired."
            raise ClaimExpiredError(msg)
        return claim

    async def peek(self, token: str) -> ClaimPeek:
        """POST /v1/auth/claims/peek (§3.2 step 4): whose the claim link is, the address to hint Google with, and when
        it stops working; or `ClaimUnknownError` (404), `ClaimUsedError` or `ClaimExpiredError` (410). A claim whose
        member is gone is unknown."""
        self._ready()
        claim = await self._claim(token)
        member = await self._members.get(claim.portfolio_id, claim.member_id)
        if member is None or claim.email is None:
            msg = "That claim link is not one we made."
            raise ClaimUnknownError(msg)
        owner = next((m for m in await self._members.all(claim.portfolio_id) if m.role is Role.OWNER), None)
        return ClaimPeek(
            member_name=member.display_name or member.member_id,
            login_hint=claim.email,
            expires_at=claim.expires_at,
            owner_name=owner.display_name if owner else None,
        )

    async def _redeem(self, token: str, claims: google.GoogleClaims) -> _Found:
        """Link the claim's member to this Google account (§3.2 steps 6 to 8), and answer them, linked."""
        claim = await self._claim(token)
        if not claims.email_verified or not _same_address(claims.email, claim.email):
            msg = "That Google account is not the one this link was made for. Sign in with the one it names."
            raise ClaimWrongAccountError(msg)
        member = await self._members.get(claim.portfolio_id, claim.member_id)
        if member is None:
            raise NotLinkedError(NOT_LINKED)
        _may_sign_in(member, linked=False)
        if member.linked:
            msg = "That member is already linked to an account."
            raise MemberAlreadyLinkedError(msg)
        if await self._identities.by_subject(Issuer.GOOGLE, claims.sub) is not None:
            msg = "That Google account already holds another member here."
            raise AlreadyLinkedError(msg)
        admin = self._identity_admin
        if admin is None:
            raise SignInUnavailableError(NOT_SET_UP)
        username = cognito_username(claims.sub)
        await admin.ensure_user(username, Anchor(provider=Provider.GOOGLE, subject=claims.sub))
        now = self._clock.now()
        used = Claim.model_validate({**claim.model_dump(), "email": None, "used_by": username, "used_at": now})
        link = IdentityLink(
            issuer=Issuer.GOOGLE,
            subject=claims.sub,
            portfolio_id=claim.portfolio_id,
            member_id=claim.member_id,
            cognito_username=username,
            provider=Provider.GOOGLE,
            linked_at=now,
        )
        found = _Found(claim.portfolio_id, member)
        await self._writes.link_identity(found.principal, used, link)
        linked = member.model_copy(update={"google_sub": claims.sub, "cognito_username": username, "linked_at": now})
        return _Found(claim.portfolio_id, linked)

    # ---------- the broker and the session (§3.1 steps 8 to 10) ----------

    async def _vouch(self, member: Member, provider: Provider) -> None:
        """Have Cognito vouch for `member` through the broker (§3.1 step 8), then revoke the refresh token at once and
        drop all three tokens (step 9)."""
        broker, key, _ = self._ready()
        subject = member.google_sub or member.apple_sub
        if subject is None or member.cognito_username is None:
            raise NotLinkedError(NOT_LINKED)
        challenge = await broker.start(member.cognito_username)
        message = broker_mac.message(
            pool_id=challenge.pool_id,
            client_id=challenge.client_id,
            username=challenge.username,
            challenge=challenge.challenge,
            provider=provider.value,
            subject=subject,
        )
        answer = BrokerAnswer(provider=provider, subject=subject, mac=key.mac(message))
        tokens = await broker.answer(challenge, answer)
        await broker.revoke(tokens.refresh_token)

    async def _sign_in(
        self, found: _Found, way: SessionWay, *, passkey: Passkey | None = None, label: str | None = None
    ) -> SignedIn:
        await self._vouch(found.member, Provider.PASSKEY if way is SessionWay.PASSKEY else Provider.GOOGLE)
        token = new_token()
        now = self._clock.now()
        session = Session(
            session_hash=token_hash(token),
            portfolio_id=found.portfolio_id,
            member_id=found.member.member_id,
            way=way,
            created_at=now,
            last_seen_at=now,
            idle_until=now + timedelta(days=self._settings.session_idle_days),
            expires_at=now + timedelta(days=self._settings.session_days),
            label=label,
        )
        await self._writes.record_sign_in(found.principal, session, passkey)
        return SignedIn(member=found.member, session_token=token)

    # ---------- passkeys (§3.3, §3.4) ----------

    async def passkey_options(self) -> OptionsIssued:
        """POST /v1/auth/passkey/options (§3.4 step 1): a challenge kept against a fresh P, and the request options
        asking for a discoverable credential."""
        self._ready()
        rp_id, _ = self._relying_party()
        challenge = new_token()
        pre_id = await self._issue(Purpose.PASSKEY_SIGN_IN, challenge)
        return OptionsIssued(pre_id=pre_id, options=webauthn.authentication_options(rp_id=rp_id, challenge=challenge))

    async def passkey(
        self, credential: Mapping[str, object], *, pre_id: str | None, user_agent: str | None = None
    ) -> SignedIn:
        """POST /v1/auth/passkey (§3.4 steps 2 to 5). `ProofRefusedError` for a credential that cannot be read, a
        challenge not issued to this browser (or used, or expired), another member's handle or a failed assertion;
        `NotLinkedError` for a passkey this database does not know, or whose member left or lost their link;
        `PausedError` for a paused member."""
        self._ready()
        rp_id, origin = self._relying_party()
        try:
            offered = webauthn.read_credential(credential)
        except webauthn.PasskeyRefusedError as error:
            raise ProofRefusedError(REFUSED) from error
        if not await self._consume(pre_id, Purpose.PASSKEY_SIGN_IN, offered.challenge):
            raise ProofRefusedError(REFUSED)
        stored = await self._passkeys.get(offered.credential_hash)
        if stored is None:
            msg = "This device holds no passkey for anyone in this household."
            raise NotLinkedError(msg)
        member = await self._members.get(stored.portfolio_id, stored.member_id)
        if member is None:
            raise NotLinkedError(NOT_LINKED)
        _may_sign_in(member)
        if member.webauthn_handle is None:
            raise ProofRefusedError(REFUSED)
        try:
            count = webauthn.verify_authentication(
                credential,
                passkey=stored,
                user_handle=member.webauthn_handle,
                challenge=offered.challenge,
                rp_id=rp_id,
                origin=origin,
            )
        except webauthn.PasskeyRefusedError as error:
            raise ProofRefusedError(REFUSED) from error
        used = stored.model_copy(update={"sign_count": count, "last_used_at": self._clock.now()})
        found = _Found(stored.portfolio_id, member)
        return await self._sign_in(found, SessionWay.PASSKEY, passkey=used, label=browser_label(user_agent))

    async def _fresh_session(self, who: Principal, session_token: str | None) -> Session:
        """The asker's own session, made in the last 10 minutes (§3.3 step 1, OQ-7), else `SignInAgainError`. The
        caller has already checked it is live (`CurrentMember`); none, or one that is not the asker's, has ended."""
        if session_token is None:
            raise SessionEndedError(ENDED)
        session = await self._sessions.get(token_hash(session_token))
        if session is None or (session.portfolio_id, session.member_id) != (who.portfolio_id, who.member_id):
            raise SessionEndedError(ENDED)
        if self._clock.now() - session.created_at > FRESH_SIGN_IN_FOR:
            msg = "Sign in again to add a passkey."
            raise SignInAgainError(msg)
        return session

    async def register_options(self, who: Principal, session_token: str | None) -> OptionsIssued:
        """POST /v1/auth/passkey/register/options (§3.3 steps 1 and 2): creation options for the signed-in member,
        their own passkeys excluded. A member with no handle yet is given one now: the registration's own challenge,
        32 random bytes, which `register` keeps as their handle (§3.3 step 5); so the handle needs no store of its
        own between the two calls, and no challenge is ever used twice."""
        await self._fresh_session(who, session_token)
        rp_id, _ = self._relying_party()
        member = await self._members.get(who.portfolio_id, who.member_id)
        if member is None:
            raise SessionEndedError(ENDED)
        challenge = new_token()
        known = await self._passkeys.of_member(who.portfolio_id, who.member_id)
        name = member.display_name or member.member_id
        options = webauthn.registration_options(
            rp_id=rp_id,
            user_handle=member.webauthn_handle or challenge,
            user_name=name,
            display_name=name,
            challenge=challenge,
            exclude=[p.credential_id for p in known],
        )
        return OptionsIssued(pre_id=await self._issue(Purpose.PASSKEY_REGISTER, challenge), options=options)

    async def register(
        self, who: Principal, session_token: str | None, credential: Mapping[str, object], *, pre_id: str | None
    ) -> int:
        """POST /v1/auth/passkey/register (§3.3 steps 3 to 5): verify the new passkey and store it, with the member's
        handle if it is their first. Answers how many passkeys the member has now. `SignInAgainError` for a session
        older than 10 minutes; `RegistrationRefusedError` (400) for a credential that cannot be read, a challenge not
        issued to this browser, or a registration that does not hold; `PasskeyKnownError` from the store."""
        session = await self._fresh_session(who, session_token)
        rp_id, origin = self._relying_party()
        try:
            offered = webauthn.read_credential(credential)
        except webauthn.PasskeyRefusedError as error:
            raise RegistrationRefusedError(REFUSED) from error
        if not await self._consume(pre_id, Purpose.PASSKEY_REGISTER, offered.challenge):
            raise RegistrationRefusedError(REFUSED)
        try:
            made = webauthn.verify_registration(credential, challenge=offered.challenge, rp_id=rp_id, origin=origin)
        except webauthn.PasskeyRefusedError as error:
            raise RegistrationRefusedError(REFUSED) from error
        member = await self._members.get(who.portfolio_id, who.member_id)
        if member is None:
            raise SessionEndedError(ENDED)
        known = await self._passkeys.of_member(who.portfolio_id, who.member_id)
        passkey = Passkey(
            credential_hash=made.credential_hash,
            portfolio_id=who.portfolio_id,
            member_id=who.member_id,
            credential_id=made.credential_id,
            public_key=made.public_key,
            sign_count=made.sign_count,
            rp_id=rp_id,
            aaguid=made.aaguid,
            transports=made.transports,
            created_at=self._clock.now(),
        )
        handle = None if member.webauthn_handle is not None else offered.challenge
        await self._writes.add_passkey(who, passkey, session, handle)
        return len(known) + 1

    # ---------- signing out (§3.6, §3.7) ----------

    async def sign_out(self, session_token: str | None, *, everywhere: bool) -> None:
        """POST /v1/auth/sign-out (§3.6, §3.7). With a live session: this browser's is deleted with a `sign_out` row,
        or, `everywhere`, the member's session epoch moves to the next whole second, ending every session they have,
        with an `end_sessions` row. With no session, one that is gone or has ended, or a stub session (which writes no
        audit row, §6.4, and so is left to its own expiry), nothing is written. It never refuses: the route answers 204
        and clears the cookie whatever happened here."""
        if session_token is None:
            return
        session = await self._sessions.get(token_hash(session_token))
        now = self._clock.now()
        if session is None or now > session.expires_at or now > session.idle_until:
            return
        if session.way is SessionWay.STUB:
            return
        member = await self._members.get(session.portfolio_id, session.member_id)
        if member is None or member.status is MemberStatus.LEFT:
            return
        if member.session_epoch is not None and session.created_at < member.session_epoch:
            return
        who = Principal(portfolio_id=session.portfolio_id, member_id=session.member_id)
        if everywhere:
            await self._writes.end_sessions(who, next_whole_second(now), session)
        else:
            await self._writes.record_sign_out(who, session)


def _may_sign_in(member: Member, *, linked: bool = True) -> Member:
    """`member`, if they may sign in (§3.1 step 7, §3.4 step 5): `left` (or, with `linked`, no longer linked) is a
    `NotLinkedError`, the same refusal as an unknown account; `paused` is a `PausedError`."""
    if member.status is MemberStatus.LEFT or (linked and not member.linked):
        raise NotLinkedError(NOT_LINKED)
    if member.status is MemberStatus.PAUSED:
        raise PausedError(PAUSED)
    return member


def _same_address(given: str | None, kept: str | None) -> bool:
    """Whether the token's email is the claim's, both normalised (§3.2 step 6). An address that cannot be one is not."""
    if given is None or kept is None:
        return False
    try:
        return normal_email(given) == kept
    except ValueError:
        return False

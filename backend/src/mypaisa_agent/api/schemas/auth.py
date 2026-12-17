"""Sign-in on the wire (MA-185, MA-172's web part, MA-416; docs/backend/auth-design.md §5.1, the contract the web
builds to). A request body names exactly the fields §5.1 gives it, and one it does not know is refused (422); sign-out
alone takes any body, as it never refuses. `MemberOut` is the existing `{id, name, role}` (MA-412).

The WebAuthn options are py_webauthn's JSON (`identity/webauthn.py`), carried field for field in WebAuthn's own
camelCase names and checked against these models: a field py_webauthn adds that is not modelled here fails loudly
rather than being dropped. A credential the browser posts is a JSON object, read by `identity/webauthn.py`."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from mypaisa_agent.api.schemas.members import MemberOut, member_out
from mypaisa_agent.domain.members import Member
from mypaisa_agent.services.auth import ClaimPeek, SignInSetup

MAX_ID_TOKEN = 8192  # identity/google.py refuses a longer token unread; this keeps one from reaching it at all
MAX_CLAIM_TOKEN = 256  # a claim token is 43 characters; anything far longer is not one


class _Body(BaseModel):
    """A request body: frozen, and a field it does not know is refused."""

    model_config = ConfigDict(frozen=True, extra="forbid")


class _Wire(BaseModel):
    """A response body in WebAuthn's camelCase: read from py_webauthn's JSON by alias, written by alias."""

    model_config = ConfigDict(frozen=True, extra="forbid", populate_by_name=True)


# ---------- GET /v1/auth/config ----------


class AuthConfig(BaseModel):
    """The ways to sign in offered here, and Google's web client id (public, OQ-5). Apple is hidden until MA-162."""

    model_config = ConfigDict(frozen=True)

    providers: list[Literal["google", "passkey", "apple"]]
    google_client_id: str


def auth_config(setup: SignInSetup) -> AuthConfig:
    return AuthConfig(providers=[p.value for p in setup.providers], google_client_id=setup.google_client_id)


# ---------- POST /v1/auth/nonce ----------


class NonceIn(_Body):
    # Read as text, so another purpose is the service's 400 `invalid` (§5.1) rather than a 422; the schema still lists
    # the two the web may send.
    purpose: Annotated[str, Field(max_length=32, json_schema_extra={"enum": ["google_sign_in", "claim"]})]


class NonceOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    nonce: str


# ---------- POST /v1/auth/google and POST /v1/auth/passkey ----------


class GoogleIn(_Body):
    id_token: str = Field(min_length=1, max_length=MAX_ID_TOKEN)
    claim: str | None = Field(default=None, min_length=1, max_length=MAX_CLAIM_TOKEN)


class CredentialIn(_Body):
    """A passkey's `AuthenticationResponseJSON` or `RegistrationResponseJSON`, as `@simplewebauthn/browser` makes it."""

    credential: dict[str, object]


class SignedInOut(BaseModel):
    """Who is now signed in (§3.1 step 10)."""

    model_config = ConfigDict(frozen=True)

    me: MemberOut


def signed_in_out(member: Member) -> SignedInOut:
    return SignedInOut(me=member_out(member))


# ---------- POST /v1/auth/claims/peek ----------


class ClaimPeekIn(_Body):
    token: str = Field(min_length=1, max_length=MAX_CLAIM_TOKEN)


class ClaimPeekOut(BaseModel):
    """Whose a claim link is, the address Google's button is hinted with, and when the link stops working."""

    model_config = ConfigDict(frozen=True)

    member_name: str
    login_hint: str
    expires_at: datetime
    owner_name: str | None = None


def claim_peek_out(peek: ClaimPeek) -> ClaimPeekOut:
    return ClaimPeekOut(
        member_name=peek.member_name,
        login_hint=peek.login_hint,
        expires_at=peek.expires_at,
        owner_name=peek.owner_name,
    )


# ---------- POST /v1/auth/passkey/options and POST /v1/auth/passkey/register/options ----------


class EmptyIn(_Body):
    """`{}`: the options routes take no fields."""


class CredentialDescriptor(_Wire):
    id: str
    type: Literal["public-key"]


class RequestOptions(_Wire):
    """`PublicKeyCredentialRequestOptionsJSON` (§3.4 step 1): an empty `allowCredentials` asks for a discoverable
    credential."""

    challenge: str
    timeout: int
    rp_id: str = Field(alias="rpId")
    allow_credentials: list[CredentialDescriptor] = Field(alias="allowCredentials")
    user_verification: Literal["required"] = Field(alias="userVerification")


class RelyingParty(_Wire):
    name: str
    id: str


class UserEntity(_Wire):
    id: str
    name: str
    display_name: str = Field(alias="displayName")


class CredentialParameter(_Wire):
    type: Literal["public-key"]
    alg: int


class AuthenticatorSelection(_Wire):
    resident_key: Literal["required"] = Field(alias="residentKey")
    require_resident_key: bool = Field(alias="requireResidentKey")
    user_verification: Literal["required"] = Field(alias="userVerification")


class CreationOptions(_Wire):
    """`PublicKeyCredentialCreationOptionsJSON` (§3.3 step 2)."""

    rp: RelyingParty
    user: UserEntity
    challenge: str
    pub_key_cred_params: list[CredentialParameter] = Field(alias="pubKeyCredParams")
    timeout: int
    exclude_credentials: list[CredentialDescriptor] = Field(alias="excludeCredentials")
    authenticator_selection: AuthenticatorSelection = Field(alias="authenticatorSelection")
    attestation: Literal["none"]


# ---------- POST /v1/auth/passkey/register ----------


class PasskeysOut(BaseModel):
    """How many passkeys the member has, the new one included."""

    model_config = ConfigDict(frozen=True)

    passkeys: int


# ---------- POST /v1/auth/sign-out ----------


class SignOutIn(BaseModel):
    """`{everywhere: boolean}`: this browser alone, or every session of the member (§3.6, §3.7)."""

    model_config = ConfigDict(frozen=True)

    everywhere: bool = False

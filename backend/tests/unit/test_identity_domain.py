"""Sign-in's domain (MA-75, MA-185, MA-172, MA-416, MA-417; docs/backend/auth-design.md §3, §5.2 and §5.7).

A member written before reads back active with no epoch and no links, through the registry's own reading of an item,
and a member's link is whole or absent. The household's seed marker is absent on an old item. Sign-in's audit rows
name their own `via` beside a record's sources, which stay as they were. Each value object refuses what its item could
never hold: a time with no zone, a session out of order, a claim half used, a link whose issuer and provider disagree,
a passkey as an anchor, and a MAC of the wrong length; and none shows a token, a Cognito session or a MAC in its
repr."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from pydantic import SecretStr, ValidationError

from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent, AuthVia
from mypaisa_agent.domain.household import HouseholdSettings, SeededFrom
from mypaisa_agent.domain.identity import (
    CLAIM_FOR,
    FRESH_SIGN_IN_FOR,
    GOOGLE_TOKEN_ISSUERS,
    PREAUTH_FOR,
    TOUCH_AFTER,
    Anchor,
    BrokerAnswer,
    BrokerChallenge,
    Claim,
    CognitoTokens,
    IdentityLink,
    Issuer,
    Passkey,
    Provider,
    Purpose,
    Session,
    SessionWay,
    normal_email,
)
from mypaisa_agent.domain.members import Member, MemberStatus, Role
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.identity import broker
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.serde import from_item, to_item

NOW = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
NAIVE = datetime(2026, 12, 14, 9, 0)  # noqa: DTZ001 - a time with no zone, to be refused
H = "a" * 64
H2 = "b" * 64
SUB = "104857600123456789012"
USERNAME = "g_" + "0123456789abcdef" * 2
HANDLE = "A" * 43
C = "c" * 43


# ---------- the member (§5.2) ----------


def test_a_member_written_before_reads_back_active_with_no_epoch_and_no_links() -> None:
    """An item as MA-27 and MA-388 wrote it, read through the registry's own serde: no status, no sign-in field."""
    item: dict[str, Any] = {
        "pk": {"S": keys.portfolio_pk("demo")},
        "sk": {"S": keys.member_sk("mani")},
        "member_id": {"S": "mani"},
        "role": {"S": "member"},
        "share_detail": {"BOOL": True},
        "display_name": {"S": "Mani"},
        "joined_at": {"S": "2026-11-01T09:00:00+00:00"},
    }
    member = from_item(item, Member)
    assert member.status is MemberStatus.ACTIVE
    assert member.session_epoch is None
    assert (member.google_sub, member.apple_sub, member.cognito_username, member.linked_at) == (None, None, None, None)
    assert member.webauthn_handle is None
    assert not member.linked


def test_a_new_member_stores_its_status_and_leaves_its_empty_links_out() -> None:
    item = to_item(Member(member_id="mani", role=Role.MEMBER), keys.key("P", "M"))
    assert item["status"] == {"S": "active"}
    assert not {"session_epoch", "google_sub", "apple_sub", "cognito_username", "webauthn_handle", "linked_at"} & set(
        item
    )


def test_a_linked_member_round_trips_through_the_registrys_serde() -> None:
    member = Member(
        member_id="mani",
        role=Role.MEMBER,
        status=MemberStatus.PAUSED,
        session_epoch=NOW,
        google_sub=SUB,
        cognito_username=USERNAME,
        linked_at=NOW,
        webauthn_handle=HANDLE,
    )
    assert from_item(to_item(member, keys.key("P", "M")), Member) == member
    assert member.linked


@pytest.mark.parametrize(
    "partial",
    [
        {"google_sub": SUB},
        {"google_sub": SUB, "cognito_username": USERNAME},
        {"apple_sub": SUB, "linked_at": NOW},
        {"cognito_username": USERNAME, "linked_at": NOW},
        {"linked_at": NOW},
    ],
)
def test_a_members_link_is_whole_or_absent(partial: dict[str, object]) -> None:
    with pytest.raises(ValidationError, match="link is whole"):
        Member.model_validate({"member_id": "mani", "role": "member", **partial})


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("status", "suspended"),
        ("google_sub", "has space"),
        ("google_sub", "has#hash"),
        ("google_sub", "has|bar"),
        ("google_sub", "x" * 256),
        ("cognito_username", "g_ABCDEF0123456789abcdef0123456789"),
        ("cognito_username", "x_" + "0" * 32),
        ("webauthn_handle", "A" * 42),
        ("webauthn_handle", "A" * 42 + "="),
        ("session_epoch", NAIVE),
    ],
)
def test_a_member_refuses_what_its_item_never_holds(field: str, value: object) -> None:
    linked = {"google_sub": SUB, "cognito_username": USERNAME, "linked_at": NOW}
    with pytest.raises(ValidationError):
        Member.model_validate({"member_id": "mani", "role": "member", **linked, field: value})


def test_member_statuses_are_the_designs() -> None:
    assert [s.value for s in MemberStatus] == ["active", "paused", "left"]


# ---------- the household's seed marker (§5.2, §6.4) ----------


def test_an_old_household_item_reads_back_with_no_seed_marker() -> None:
    item: dict[str, Any] = {
        "pk": {"S": "P"},
        "sk": {"S": "HOUSEHOLD"},
        "default_growth_pct": {"N": "6"},
        "property_cagr_pct": {"N": "4.5"},
    }
    assert from_item(item, HouseholdSettings).seeded_from is None


@pytest.mark.parametrize("marker", ["household-v5", "owner"])
def test_the_seed_marker_round_trips(marker: str) -> None:
    settings = HouseholdSettings.model_validate(
        {"default_growth_pct": "6", "property_cagr_pct": "4.5", "seeded_from": marker}
    )
    assert from_item(to_item(settings, keys.key("P", "HOUSEHOLD")), HouseholdSettings).seeded_from == marker


def test_an_unknown_seed_marker_is_refused() -> None:
    with pytest.raises(ValidationError):
        HouseholdSettings.model_validate({"default_growth_pct": "6", "property_cagr_pct": "4", "seeded_from": "v4"})
    assert [s.value for s in SeededFrom] == ["household-v5", "owner"]


# ---------- the audit's sign-in rows (§5.7) ----------


@pytest.mark.parametrize("via", list(AuthVia))
@pytest.mark.parametrize(
    "action",
    [AuditAction.LINK, AuditAction.SIGN_IN, AuditAction.SIGN_OUT, AuditAction.END_SESSIONS, AuditAction.PASSKEY_ADD],
)
def test_a_sign_in_row_names_its_action_and_how_the_member_came(via: AuthVia, action: AuditAction) -> None:
    row = AuditEvent(actor="mani", via=via, action=action, entity=AuditEntity.MEMBER, entity_id="mani")
    assert row.via is via
    assert AuditEvent.model_validate(row.model_dump(mode="json")) == row  # as stored, as text


def test_a_records_source_keeps_its_own_enum_in_an_audit_row() -> None:
    row = AuditEvent.model_validate(
        {"actor": "system:migration", "via": "migration", "action": "create", "entity": "member", "entity_id": "mani"}
    )
    assert row.via is EventSource.MIGRATION


def test_sign_ins_via_values_are_never_a_records_source() -> None:
    """A member's record write can never claim to come from Google: the two enums share no value."""
    assert [v.value for v in AuthVia] == ["claim", "google", "passkey"]
    assert not {v.value for v in AuthVia} & {s.value for s in EventSource}
    with pytest.raises(ValueError, match="not a valid EventSource"):
        EventSource("google")


def test_an_unknown_via_is_refused() -> None:
    with pytest.raises(ValidationError):
        AuditEvent.model_validate(
            {"actor": "a", "via": "apple", "action": "link", "entity": "member", "entity_id": "a"}
        )


# ---------- the values the ports carry ----------


def test_the_designs_purposes_and_times() -> None:
    assert [p.value for p in Purpose] == ["google_sign_in", "claim", "passkey_sign_in", "passkey_register"]
    assert [w.value for w in SessionWay] == ["google", "passkey", "stub"]
    assert (
        timedelta(minutes=10),
        timedelta(minutes=30),
        timedelta(minutes=10),
        timedelta(hours=1),
    ) == (PREAUTH_FOR, CLAIM_FOR, FRESH_SIGN_IN_FOR, TOUCH_AFTER)
    assert {"https://accounts.google.com", "accounts.google.com"} == GOOGLE_TOKEN_ISSUERS


def session(**changes: object) -> Session:
    base: dict[str, object] = {
        "session_hash": H,
        "portfolio_id": "demo",
        "member_id": "mani",
        "way": "google",
        "created_at": NOW,
        "last_seen_at": NOW,
        "idle_until": NOW + timedelta(days=7),
        "expires_at": NOW + timedelta(days=30),
        "label": "Safari on a Mac",
    }
    return Session.model_validate({**base, **changes})


def test_a_session_round_trips_through_the_registrys_serde() -> None:
    made = session()
    assert from_item(to_item(made, keys.key("SESSION#" + H, "SESSION")), Session) == made


@pytest.mark.parametrize(
    "changes",
    [
        {"last_seen_at": NOW - timedelta(seconds=1)},
        {"idle_until": NOW},
        {"expires_at": NOW},
        {"created_at": NAIVE, "last_seen_at": NAIVE},
        {"session_hash": "A" * 64},
        {"session_hash": "a" * 63},
        {"member_id": "system:migration"},
        {"way": "apple"},
        {"label": "a" * 65},
        {"label": "tab\there"},
    ],
)
def test_a_session_refuses_what_its_item_never_holds(changes: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        session(**changes)


def passkey(**changes: object) -> Passkey:
    base: dict[str, object] = {
        "credential_hash": H,
        "portfolio_id": "demo",
        "member_id": "mani",
        "credential_id": "AbC-_123",
        "public_key": "pQECAyYgASFYIA",
        "sign_count": 0,
        "rp_id": "local.dashboard-dev.mypaisapp.com",
        "aaguid": "00000000-0000-0000-0000-000000000000",
        "transports": ("internal", "hybrid"),
        "created_at": NOW,
    }
    return Passkey.model_validate({**base, **changes})


def test_a_passkey_round_trips_through_the_registrys_serde() -> None:
    made = passkey(sign_count=2**32 - 1, last_used_at=NOW)
    assert from_item(to_item(made, keys.key("PASSKEY#" + H, "PASSKEY")), Passkey) == made


@pytest.mark.parametrize(
    "changes",
    [
        {"sign_count": -1},
        {"sign_count": 2**32},
        {"credential_id": "padded=="},
        {"credential_id": "a" * 1367},
        {"public_key": "has space"},
        {"aaguid": "not-a-uuid"},
        {"transports": ("USB",)},
        {"transports": ("usb", "usb")},
        {"last_used_at": NAIVE},
    ],
)
def test_a_passkey_refuses_what_its_item_never_holds(changes: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        passkey(**changes)


def claim(**changes: object) -> Claim:
    base: dict[str, object] = {
        "token_hash": H,
        "portfolio_id": "demo",
        "member_id": "mani",
        "email": "mani@example.com",
        "created_by": "system:migration",
        "created_at": NOW,
        "expires_at": NOW + CLAIM_FOR,
    }
    return Claim.model_validate({**base, **changes})


def test_a_claim_keeps_its_email_until_used_and_not_after() -> None:
    made = claim()
    used = claim(email=None, used_by=USERNAME, used_at=NOW + timedelta(minutes=1))
    assert (made.used, used.used) == (False, True)
    assert from_item(to_item(used, keys.key("CLAIM#" + H, "CLAIM")), Claim) == used


@pytest.mark.parametrize(
    ("changes", "says"),
    [
        ({"email": None}, "keeps its email"),
        ({"used_by": USERNAME, "used_at": NOW}, "keeps its email"),
        ({"email": None, "used_by": USERNAME}, "who used it and when"),
        ({"email": None, "used_at": NOW}, "who used it and when"),
        ({"expires_at": NOW}, "expires after"),
        ({"email": "Mani@Example.com"}, "normalised"),
        ({"email": " mani@example.com"}, "normalised"),
        ({"email": "not an address"}, "one local part"),
        ({"email": None, "used_by": SUB, "used_at": NOW}, "String should match pattern"),
    ],
)
def test_a_claim_refuses_what_its_item_never_holds(changes: dict[str, object], says: str) -> None:
    with pytest.raises(ValidationError, match=says):
        claim(**changes)


@pytest.mark.parametrize(
    ("given", "kept"),
    [("Mani@Example.COM", "mani@example.com"), ("  akash@gmail.com\n", "akash@gmail.com")],
)
def test_an_email_is_kept_trimmed_and_in_lower_case(given: str, kept: str) -> None:
    assert normal_email(given) == kept


@pytest.mark.parametrize("given", ["", "no-at-sign", "two@@signs", "a b@example.com", "a@b c", "x" * 250 + "@a.co"])
def test_text_that_is_not_one_address_is_refused(given: str) -> None:
    with pytest.raises(ValueError, match="one local part"):
        normal_email(given)


def link(**changes: object) -> IdentityLink:
    base: dict[str, object] = {
        "issuer": Issuer.GOOGLE,
        "subject": SUB,
        "portfolio_id": "demo",
        "member_id": "mani",
        "cognito_username": USERNAME,
        "provider": Provider.GOOGLE,
        "linked_at": NOW,
    }
    return IdentityLink.model_validate({**base, **changes})


def test_a_links_twin_is_keyed_by_its_cognito_username_and_says_the_same_member() -> None:
    made = link()
    twin = made.twin
    assert (twin.issuer, twin.subject) == (Issuer.COGNITO, USERNAME)
    assert (twin.portfolio_id, twin.member_id, twin.provider, twin.linked_at) == ("demo", "mani", Provider.GOOGLE, NOW)
    assert made.anchor == Anchor(provider=Provider.GOOGLE, subject=SUB)
    with pytest.raises(ValueError, match="no provider's sub"):
        _ = twin.anchor


@pytest.mark.parametrize(
    "changes",
    [
        {"issuer": Issuer.APPLE},  # Google's sub under Apple's issuer
        {"provider": Provider.APPLE},
        {"provider": Provider.PASSKEY},
        {"issuer": Issuer.COGNITO},  # a Cognito link's subject is its username
        {"issuer": "accounts.google.com"},  # keyed in its https:// form only
        {"linked_at": NAIVE},
    ],
)
def test_a_link_whose_parts_disagree_is_refused(changes: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        link(**changes)


def test_an_anchor_names_its_attribute_and_is_never_a_passkey() -> None:
    assert Anchor(provider=Provider.GOOGLE, subject=SUB).attribute == "custom:google_sub"
    assert Anchor(provider=Provider.APPLE, subject=SUB).attribute == "custom:apple_sub"
    with pytest.raises(ValidationError, match="Google or Apple"):
        Anchor(provider=Provider.PASSKEY, subject=SUB)


def test_the_broker_answer_is_32_bytes_and_never_shown() -> None:
    answer = BrokerAnswer(provider=Provider.GOOGLE, subject=SUB, mac=b"\x07" * 32)
    assert "mac" not in repr(answer)
    for wrong in (b"\x07" * 31, b"\x07" * 33):
        with pytest.raises(ValidationError):
            BrokerAnswer(provider=Provider.GOOGLE, subject=SUB, mac=wrong)


def test_neither_cognitos_session_nor_its_tokens_are_shown() -> None:
    challenge = BrokerChallenge(
        pool_id="us-east-1_AbC", client_id="client1", username=USERNAME, session=SecretStr("SEKRIT-S"), challenge=C
    )
    tokens = CognitoTokens(
        id_token=SecretStr("SEKRIT-ID"), access_token=SecretStr("SEKRIT-A"), refresh_token=SecretStr("SEKRIT-R")
    )
    shown = repr(challenge) + str(challenge) + repr(tokens) + str(tokens) + tokens.model_dump_json()
    assert "SEKRIT" not in shown


@pytest.mark.parametrize(
    "changes",
    [{"challenge": "c" * 42}, {"pool_id": "pool|id"}, {"client_id": "has space"}, {"username": "mani"}],
)
def test_a_challenge_refuses_what_cognito_never_issues(changes: dict[str, object]) -> None:
    base: dict[str, object] = {
        "pool_id": "us-east-1_AbC",
        "client_id": "client1",
        "username": USERNAME,
        "session": "s",
        "challenge": C,
    }
    with pytest.raises(ValidationError):
        BrokerChallenge.model_validate({**base, **changes})


def test_the_providers_match_the_brokers() -> None:
    """The broker's trigger takes exactly these providers (identity/broker.py)."""
    assert {p.value for p in Provider} == broker.PROVIDERS

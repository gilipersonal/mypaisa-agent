"""MA-110: what the seed adds to the domain. No member or principal passes for the system; the system writes as
`system:migration`, `via: migration`; a month field takes "YYYY-MM" alone; a kind names its growth method; the
household's settings are rates from 0 to 100; and an audit row can say `member` and `household`."""

from decimal import Decimal

import pytest
from pydantic import ValidationError

from mypaisa_agent.domain.audit import AuditEntity
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import FieldSpec, FieldType, GrowthMethod, KindSpec, KindViolation
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.system import SystemActor
from tests.household import SAVINGS


@pytest.mark.parametrize("member_id", ["system:migration", "System:x", "SYSTEM:migration", "sYsTeM:"])
def test_a_member_or_principal_named_as_the_system_is_refused(member_id: str) -> None:
    """MA-110 AC5: a member cannot act as the system. The prefix is refused in any case, on the member and on what an
    authorizer vouches for."""
    with pytest.raises(ValidationError, match="system:"):
        Member(member_id=member_id, role=Role.OWNER)
    with pytest.raises(ValidationError, match="system:"):
        Principal(portfolio_id="p1", member_id=member_id)


@pytest.mark.parametrize("member_id", ["systems", "my-system:x", "system", "sys:tem"])
def test_an_id_that_only_resembles_the_system_is_a_member(member_id: str) -> None:
    assert Member(member_id=member_id, role=Role.MEMBER).member_id == member_id
    assert Principal(portfolio_id="p1", member_id=member_id).member_id == member_id


def test_the_system_actor_writes_as_system_migration_via_migration() -> None:
    actor = SystemActor(portfolio_id="household")
    assert actor.actor_id == "system:migration"
    assert actor.via is EventSource.MIGRATION
    assert actor.job == "migration"
    with pytest.raises(ValidationError):
        SystemActor.model_validate({"portfolio_id": "household", "job": "chat"})
    with pytest.raises(ValidationError):
        SystemActor(portfolio_id="has space")


def test_a_member_keeps_a_display_name_and_one_with_none_still_reads() -> None:
    assert Member(member_id="m", role=Role.MEMBER).display_name is None
    assert Member(member_id="m", role=Role.MEMBER, display_name="Asha").display_name == "Asha"
    for bad in ("", "x" * 101):
        with pytest.raises(ValidationError):
            Member(member_id="m", role=Role.MEMBER, display_name=bad)
    assert Member(member_id="m", role=Role.MEMBER, display_name="x" * 100).display_name == "x" * 100


MONTH = FieldSpec(name="ends", type=FieldType.MONTH)


@pytest.mark.parametrize("good", ["2027-05", "1999-12", "2026-01", "0001-10"])
def test_a_month_field_takes_yyyy_mm(good: str) -> None:
    assert MONTH.coerce(good, "GBP") == good


@pytest.mark.parametrize(
    "bad",
    [
        "2027-5",
        "2027-13",
        "2027-00",
        "2027-05-01",
        "27-05",
        "2027/05",
        " 2027-05",
        "2027-05\n",
        "\uff12\uff10\uff12\uff17-05",
        202705,
    ],
)
def test_a_month_field_takes_yyyy_mm_and_nothing_else(bad: object) -> None:
    with pytest.raises(KindViolation, match="ends is a month, YYYY-MM"):
        MONTH.coerce(bad, "GBP")


def test_a_kind_names_its_growth_method() -> None:
    assert SAVINGS.growth is GrowthMethod.NONE, "MA-27's specs, written before growth, still read"
    grown = KindSpec.model_validate({**SAVINGS.model_dump(), "growth": "xirr_or_default"})
    assert grown.growth is GrowthMethod.XIRR_OR_DEFAULT
    assert {m.value for m in GrowthMethod} == {
        "xirr_or_default",
        "fixed_maturity",
        "valuation_xirr",
        "valuation_cagr",
        "none",
    }
    with pytest.raises(ValidationError):
        KindSpec.model_validate({**SAVINGS.model_dump(), "growth": "compound"})


@pytest.mark.parametrize("rate", ["0", "6", "7.05", "100", "0.000001"])
def test_household_settings_take_rates_from_0_to_100(rate: str) -> None:
    settings = HouseholdSettings(default_growth_pct=Decimal(rate), property_cagr_pct=Decimal(rate))
    assert settings.default_growth_pct == Decimal(rate)


@pytest.mark.parametrize(
    "rate", ["-0.000001", "100.000001", "1E+200", "NaN", "1.000000000000000000000000000000000000001"]
)
def test_household_settings_are_rates_from_0_to_100(rate: str) -> None:
    with pytest.raises(ValidationError):
        HouseholdSettings(default_growth_pct=Decimal(6), property_cagr_pct=Decimal(rate))
    with pytest.raises(ValidationError):
        HouseholdSettings(default_growth_pct=Decimal(rate), property_cagr_pct=Decimal(6))


def test_audit_entities_include_member_and_household() -> None:
    assert AuditEntity("member") is AuditEntity.MEMBER
    assert AuditEntity("household") is AuditEntity.HOUSEHOLD
    assert {e.value for e in AuditEntity} >= {"record", "kind", "member", "household"}

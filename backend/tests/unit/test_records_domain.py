"""MA-27, MA-33: kinds are data, records are documents with owners and exact shares, and who sees what is one rule."""

from collections.abc import Mapping
from datetime import UTC, date, datetime
from decimal import Decimal, DecimalException

import pytest
from boto3.dynamodb.types import TypeSerializer
from pydantic import ValidationError

from mypaisa_agent.domain.access import can_see, reads_asset, sharers
from mypaisa_agent.domain.kinds import (
    EventType,
    FieldSpec,
    FieldType,
    Grouping,
    KindSpec,
    KindViolation,
    Liquidity,
    Side,
    ValuationMethod,
    storable,
)
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.records import Event, EventSource, Owner, Record, RecordDraft, RecordStatus
from tests.household import (
    ARUN,
    GUEST,
    HOUSEHOLD,
    KABIR,
    MEERA,
    PRIYA,
    SAVINGS,
    T0,
    gbp,
    joint,
    money,
    savings_draft,
)

# ---------- owners and shares (MA-33) ----------


def a_record(owners: tuple[Owner, ...]) -> Record:
    return Record(
        record_id="r1",
        kind="savings",
        kind_version=1,
        owners=owners,
        country="GB",
        ccy="GBP",
        liquidity=Liquidity.LIQUID,
        version=1,
        created_at=T0,
        created_by="arun",
    )


def test_a_record_added_for_a_member_is_theirs_alone_at_100_percent() -> None:
    (owner,) = savings_draft(MEERA).resolved_owners()
    assert owner == Owner(member="meera", share_pct=Decimal(100))


def test_a_joint_record_has_two_owners_whose_exact_shares_sum_to_100() -> None:
    owners = savings_draft(ARUN, owners=joint(ARUN, "33.33", PRIYA, "66.67")).resolved_owners()
    assert [o.member for o in owners] == ["arun", "priya"]
    assert sum(o.share_pct for o in owners) == Decimal(100)
    assert a_record(owners).owned_by("priya")


@pytest.mark.parametrize(
    ("a", "b"),
    [("50", "49.99"), ("50", "50.01"), ("33.333", "66.666")],
)
def test_shares_that_do_not_sum_to_exactly_100_are_refused(a: str, b: str) -> None:
    with pytest.raises(ValidationError, match="add up to 100"):
        a_record(joint(ARUN, a, PRIYA, b))
    with pytest.raises(ValidationError, match="add up to 100"):
        savings_draft(ARUN, owners=joint(ARUN, a, PRIYA, b))


def test_a_share_is_never_a_float() -> None:
    with pytest.raises(ValidationError, match="float"):
        Owner.model_validate({"member": "arun", "share_pct": 50.0})


@pytest.mark.parametrize("share", ["0", "-10", "100.01"])
def test_a_share_is_more_than_0_and_at_most_100(share: str) -> None:
    with pytest.raises(ValidationError):
        Owner(member="arun", share_pct=Decimal(share))


def test_an_owner_is_named_once_and_a_record_has_one_at_least() -> None:
    with pytest.raises(ValidationError, match="named once"):
        a_record(joint(ARUN, "50", ARUN, "50"))
    with pytest.raises(ValidationError, match="at least one owner"):
        a_record(())


def test_the_member_a_record_is_registered_for_is_one_of_its_joint_owners() -> None:
    with pytest.raises(ValidationError, match="registered for"):
        savings_draft(MEERA, owners=joint(ARUN, "50", PRIYA, "50"))


def test_a_draft_refuses_a_field_it_does_not_know() -> None:
    with pytest.raises(ValidationError, match="extra"):
        RecordDraft.model_validate({**savings_draft().model_dump(), "colour": "blue"})


def test_a_float_is_refused_at_any_depth_of_a_draft() -> None:
    data = savings_draft().model_dump()
    data["attrs"] = {"rate": 4.1}
    with pytest.raises(ValidationError, match=r"\$\.attrs\.rate"):
        RecordDraft.model_validate(data)


def test_a_country_is_two_capital_letters() -> None:
    with pytest.raises(ValidationError):
        Record.model_validate({**a_record(joint(ARUN, "50", PRIYA, "50")).model_dump(), "country": "gb"})


# ---------- kinds are data ----------


def test_a_kind_opens_names_each_field_and_event_once_and_reserves_the_events_words() -> None:
    base = SAVINGS.model_dump()
    with pytest.raises(ValidationError, match="opening"):
        KindSpec.model_validate({**base, "events": [EventType.VALUATION]})
    with pytest.raises(ValidationError, match="each field once"):
        KindSpec.model_validate({**base, "fields": [base["fields"][0], base["fields"][0]]})
    with pytest.raises(ValidationError, match="each event once"):
        KindSpec.model_validate({**base, "events": [EventType.OPENING, EventType.OPENING]})
    with pytest.raises(ValidationError, match="may not be named"):
        FieldSpec(name="value", type=FieldType.MONEY)
    with pytest.raises(ValidationError):
        KindSpec.model_validate({**base, "version": 0})


def test_a_kind_reads_back_its_fields_and_events() -> None:
    assert SAVINGS.field("rate") == FieldSpec(name="rate", type=FieldType.RATE, editable=True)
    assert SAVINGS.field("nothing") is None
    assert SAVINGS.accepts(EventType.FEE)
    assert not SAVINGS.accepts(EventType.MATURITY)


@pytest.mark.parametrize(
    ("kind", "given", "stored"),
    [
        (FieldType.MONEY, gbp("10.5"), gbp("10.50")),
        (FieldType.DECIMAL, Decimal("1.25"), Decimal("1.25")),
        (FieldType.DECIMAL, 3, Decimal(3)),
        (FieldType.RATE, Decimal("7.25"), Decimal("7.25")),
        (FieldType.INT, 36, Decimal(36)),
        (FieldType.INT, Decimal("36.0"), Decimal(36)),
        (FieldType.DATE, date(2028, 3, 31), "2028-03-31"),
        (FieldType.DATE, "2028-03-31", "2028-03-31"),
        (FieldType.TEXT, "SBI", "SBI"),
        (FieldType.BOOL, True, True),
    ],
)
def test_each_field_type_is_stored_in_its_one_shape(kind: FieldType, given: object, stored: object) -> None:
    assert FieldSpec(name="f", type=kind).coerce(given, "GBP") == stored


@pytest.mark.parametrize(
    ("kind", "given", "says"),
    [
        (FieldType.MONEY, Decimal(10), "money in GBP"),
        (FieldType.MONEY, money("10", "INR"), "held in GBP"),
        (FieldType.DECIMAL, "1.25", "a number"),
        (FieldType.DECIMAL, True, "a number"),
        (FieldType.DECIMAL, Decimal("NaN"), "finite"),
        (FieldType.RATE, Decimal("100.5"), "0 to 100"),
        (FieldType.RATE, Decimal(-1), "0 to 100"),
        (FieldType.INT, Decimal("1.5"), "whole"),
        (FieldType.DATE, datetime(2028, 3, 31, tzinfo=UTC), "a date"),
        (FieldType.DATE, "31/03/2028", "a date"),
        (FieldType.DATE, 20280331, "a date"),
        (FieldType.TEXT, "  ", "text"),
        (FieldType.TEXT, "x" * 501, "text"),
        (FieldType.TEXT, 5, "text"),
        (FieldType.BOOL, "yes", "true or false"),
        (FieldType.BOOL, None, "no value"),
    ],
)
def test_a_value_of_the_wrong_type_is_refused_naming_the_field(kind: FieldType, given: object, says: str) -> None:
    with pytest.raises(KindViolation, match=says):
        FieldSpec(name="f", type=kind).coerce(given, "GBP")


def test_a_records_attributes_are_typed_by_its_kind_with_nothing_missing_or_unknown() -> None:
    assert SAVINGS.coerce_attrs({"institution": "Monzo", "rate": None}, "GBP") == {"institution": "Monzo"}
    with pytest.raises(KindViolation, match="needs institution"):
        SAVINGS.coerce_attrs({"rate": Decimal(4)}, "GBP")
    with pytest.raises(KindViolation, match="no field colour"):
        SAVINGS.coerce_attrs({"institution": "Monzo", "colour": "blue"}, "GBP")


def test_a_kind_grouping_names_its_class_liquidity_and_maybe_country() -> None:
    assert Grouping(class_name="deposit", liquidity=Liquidity.FIXED_TERM, country="IN").country == "IN"
    with pytest.raises(ValidationError):
        Grouping(class_name="Deposit", liquidity=Liquidity.LIQUID)
    with pytest.raises(ValidationError):
        KindSpec(
            kind="x",
            version=1,
            side=Side.DEBT,
            valuation=ValuationMethod.LAST_FIGURE,
            events=(EventType.OPENING,),
            grouping=Grouping(class_name="x", liquidity=Liquidity.LIQUID, country="India"),
        )


# ---------- events ----------


def an_event(event_type: EventType, payload: Mapping[str, object]) -> Event:
    return Event.model_validate(
        {
            "record_id": "r1",
            "seq": 2,
            "type": event_type,
            "effective_date": date(2026, 12, 2),
            "payload": payload,
            "source": EventSource.CHAT,
            "actor": "arun",
            "recorded_at": T0,
        }
    )


def test_an_events_figure_is_its_value_and_a_corrections_only_when_it_corrects_the_figure() -> None:
    assert an_event(EventType.VALUATION, {"value": gbp("1")}).figure == gbp("1")
    assert an_event(EventType.CORRECTION, {"field": "value", "value": gbp("2")}).figure == gbp("2")
    assert an_event(EventType.CORRECTION, {"field": "rate", "value": Decimal(2)}).figure is None
    assert an_event(EventType.FEE, {"amount": gbp("3")}).figure is None


def test_an_events_payload_reads_back_in_its_stored_shapes() -> None:
    raw = {"amount": {"amount": Decimal(5), "currency": "GBP"}, "units": Decimal(2), "note": "x", "isa": True}
    assert an_event(EventType.BUY, raw).payload == {"amount": gbp("5"), "units": Decimal(2), "note": "x", "isa": True}


# ---------- who sees what (§4.5, MA-33) ----------


def test_ma505_qa_d7_assets_opens_any_record_for_a_member_and_a_viewer_only_what_is_shared() -> None:
    """MA-217 Q2 and MA-396, one rule for whatever leads to a record's sheet: a member's Assets has an unshared one
    too, which `can_see` alone would refuse them."""
    shared = sharers(HOUSEHOLD)
    meeras = a_record((Owner(member="meera", share_pct=Decimal(100)),))
    kabirs = a_record((Owner(member="kabir", share_pct=Decimal(100)),))
    assert [reads_asset(m, meeras, shared) for m in (ARUN, PRIYA, MEERA, KABIR, GUEST)] == [True] * 4 + [False]
    assert [reads_asset(m, kabirs, shared) for m in (ARUN, PRIYA, MEERA, KABIR, GUEST)] == [True] * 5


def test_an_owner_and_an_admin_see_every_record() -> None:
    record = a_record((Owner(member="meera", share_pct=Decimal(100)),))
    shared = sharers(HOUSEHOLD)
    assert can_see(ARUN, record, shared)
    assert can_see(PRIYA, record, shared)


def test_a_member_sees_their_own_and_a_sharers_never_an_unshared_members() -> None:
    shared = sharers(HOUSEHOLD)
    assert shared == {"kabir"}
    meeras = a_record((Owner(member="meera", share_pct=Decimal(100)),))
    kabirs = a_record((Owner(member="kabir", share_pct=Decimal(100)),))
    arun_and_meera = a_record(joint(ARUN, "50", MEERA, "50"))
    assert can_see(MEERA, meeras, shared)
    assert can_see(MEERA, kabirs, shared)
    assert can_see(MEERA, arun_and_meera, shared)
    assert not can_see(KABIR, meeras, shared)
    assert can_see(KABIR, arun_and_meera, shared) is False


def test_a_viewer_sees_what_a_sharer_shares_and_nothing_else() -> None:
    """§4.5: a viewer reads "whatever members share; nothing else"."""
    shared = sharers(HOUSEHOLD)
    kabirs = a_record((Owner(member="kabir", share_pct=Decimal(100)),))
    kabir_and_meera = a_record(joint(KABIR, "50", MEERA, "50"))
    meeras = a_record((Owner(member="meera", share_pct=Decimal(100)),))
    guests = a_record((Owner(member="guest", share_pct=Decimal(100)),))
    assert can_see(GUEST, kabirs, shared)
    assert can_see(GUEST, kabir_and_meera, shared)
    assert not can_see(GUEST, meeras, shared)
    assert not can_see(GUEST, guests, shared)  # the viewer's own, while the viewer does not share
    assert can_see(GUEST, guests, shared | {"guest"})


def test_a_records_status_values_are_section_4_1s() -> None:
    assert [s.value for s in RecordStatus] == ["open", "closed", "matured", "sold", "deleted"]
    assert a_record((Owner(member="meera", share_pct=Decimal(100)),)).status is RecordStatus.OPEN


# ---------- numbers the table can store ----------

TOO_MANY_DIGITS = Decimal("1." + "1" * 38)  # 39 significant digits
AT_THE_LIMIT = Decimal("1." + "1" * 37)  # 38


@pytest.mark.parametrize("number", [TOO_MANY_DIGITS, Decimal("1E+200"), Decimal("1E-200"), Decimal("4." + "0" * 40)])
def test_a_number_the_table_cannot_store_is_refused_as_the_serializer_would_fail_on_it(number: Decimal) -> None:
    assert not storable(number)
    with pytest.raises(DecimalException):
        TypeSerializer().serialize(number)
    for kind in (FieldType.DECIMAL, FieldType.RATE, FieldType.INT):
        with pytest.raises(KindViolation, match="38 significant digits"):
            FieldSpec(name="f", type=kind).coerce(number, "GBP")


def test_a_number_at_the_tables_limit_is_kept() -> None:
    assert storable(AT_THE_LIMIT)
    assert TypeSerializer().serialize(AT_THE_LIMIT) == {"N": str(AT_THE_LIMIT)}
    assert FieldSpec(name="f", type=FieldType.DECIMAL).coerce(AT_THE_LIMIT, "GBP") == AT_THE_LIMIT
    assert not storable(Decimal("Infinity"))


def test_a_share_the_table_cannot_store_is_refused() -> None:
    with pytest.raises(ValidationError, match="38 significant digits"):
        Owner(member="arun", share_pct=Decimal("33." + "3" * 40))
    with pytest.raises(ValidationError, match="38 significant digits"):
        Owner(member="arun", share_pct=Decimal("1E-200"))


def test_only_an_owner_or_an_admin_writes() -> None:
    assert [m.writes for m in HOUSEHOLD] == [True, True, False, False, False]
    assert Member(member_id="x", role=Role.ADMIN).sees_everything


def test_a_principal_carries_ids_that_can_be_keys() -> None:
    with pytest.raises(ValidationError):
        Principal(portfolio_id="p#1", member_id="arun")
    with pytest.raises(ValidationError):
        Principal(portfolio_id="p1", member_id="")


# ---------- the table's own range, and shares added exactly (MA-27 review, R2-f2 and R2-f5) ----------

LARGEST = Decimal("9." + "9" * 37 + "E+125")  # the largest magnitude the table stores, 38 nines
SMALLEST = Decimal("1E-130")  # the smallest
TOO_LARGE = Decimal("1E+126")
TOO_SMALL = Decimal("1E-131")


@pytest.mark.parametrize("number", [LARGEST, SMALLEST, LARGEST.copy_negate(), -SMALLEST, Decimal(0), Decimal("0.00")])
def test_a_number_at_the_edges_of_the_tables_range_is_kept(number: Decimal) -> None:
    assert storable(number)
    assert FieldSpec(name="f", type=FieldType.DECIMAL).coerce(number, "GBP") == number


@pytest.mark.parametrize(
    "number", [TOO_LARGE, TOO_SMALL, -TOO_LARGE, -TOO_SMALL, Decimal("9.9E+126"), Decimal("1E-160")]
)
def test_a_number_past_the_tables_range_is_refused_though_the_serializer_takes_it(number: Decimal) -> None:
    assert TypeSerializer().serialize(number) == {"N": str(number)}  # boto3 would send it, and the table refuse it
    assert not storable(number)
    for kind in (FieldType.DECIMAL, FieldType.RATE, FieldType.INT):
        with pytest.raises(KindViolation, match="in the range the table stores"):
            FieldSpec(name="f", type=kind).coerce(number, "GBP")


def test_a_share_at_the_tables_smallest_is_kept_and_one_below_it_refused() -> None:
    assert Owner(member="arun", share_pct=SMALLEST).share_pct == SMALLEST
    with pytest.raises(ValidationError, match="in the range the table stores"):
        Owner(member="arun", share_pct=TOO_SMALL)
    for share in (LARGEST, TOO_LARGE):  # the high edges are past 100 as well
        with pytest.raises(ValidationError, match="less than or equal to 100"):
            Owner(member="arun", share_pct=share)


def test_shares_are_added_exactly_not_to_28_digits() -> None:
    owners = (Owner(member="arun", share_pct=Decimal(100)), Owner(member="priya", share_pct=Decimal("1E-30")))
    with pytest.raises(ValidationError, match="add up to 100"):
        a_record(owners)
    with pytest.raises(ValidationError, match="add up to 100"):
        savings_draft(ARUN, owners=owners)


def test_an_exact_38_digit_split_is_accepted() -> None:
    a, b = Decimal("50." + "0" * 35 + "1"), Decimal("49." + "9" * 36)
    assert len(a.as_tuple().digits) == len(b.as_tuple().digits) == 38
    owners = savings_draft(ARUN, owners=joint(ARUN, str(a), PRIYA, str(b))).resolved_owners()
    assert [o.share_pct for o in owners] == [a, b]
    assert a_record(owners).owned_by("priya")

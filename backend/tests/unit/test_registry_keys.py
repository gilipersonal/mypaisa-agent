"""MA-270: the single table's keys are built from checked ids, sort in number and time order, and read back."""

from datetime import UTC, date, datetime, timedelta, timezone

import pytest

from mypaisa_agent.core.errors import InvalidInputError
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.errors import InvalidKeyError

TS = datetime(2026, 12, 2, 9, 30, 15, 123456, tzinfo=UTC)


def test_each_builder_makes_its_documented_key() -> None:
    assert keys.portfolio_pk("p1") == "PORTFOLIO#p1"
    assert keys.record_sk("r1") == "RECORD#r1"
    assert keys.event_sk("r1", 7) == "EVENT#r1#0000000007"
    assert keys.event_prefix("r1") == "EVENT#r1#"
    assert keys.kind_sk("savings", 3) == "KIND#savings#000003"
    assert keys.kind_prefix("savings") == "KIND#savings#"
    assert keys.member_sk("m1") == "MEMBER#m1"
    assert keys.audit_sk(TS, 12) == "AUDIT#2026-12-02T09:30:15.123456Z#0000000012"
    assert keys.audit_head_sk() == "AUDITHEAD"
    assert keys.idempotency_sk("req-1") == "IDEMPOTENCY#req-1"
    assert keys.key("PORTFOLIO#p1", "RECORD#r1") == {"pk": "PORTFOLIO#p1", "sk": "RECORD#r1"}


def test_padded_seqs_sort_as_numbers() -> None:
    seqs = [1, 2, 9, 10, 11, 100, 9_999_999_999]
    built = [keys.event_sk("r1", s) for s in seqs]
    assert sorted(built) == built
    versions = [keys.kind_sk("cash", v) for v in (1, 2, 10, 999_999)]
    assert sorted(versions) == versions


def test_audit_keys_sort_in_time_order_whatever_the_zone_they_came_in() -> None:
    india = timezone(timedelta(hours=5, minutes=30))
    earlier = datetime(2026, 12, 2, 14, 0, tzinfo=india)  # 08:30 UTC
    later = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)
    whole_second = datetime(2026, 12, 2, 9, 0, 0, 1, tzinfo=UTC)
    built = [keys.audit_sk(t, 1) for t in (earlier, later, whole_second)]
    assert sorted(built) == built
    assert built[0] == "AUDIT#2026-12-02T08:30:00.000000Z#0000000001"


def test_the_audit_head_is_not_among_the_audit_rows() -> None:
    assert not keys.audit_head_sk().startswith(keys.AUDIT)


@pytest.mark.parametrize(
    "bad",
    ["", "a" * 129, "has#hash", "tab\there", "new\nline", "pound£", "é", "\x00"],
)
def test_a_bad_id_is_refused_by_every_builder(bad: str) -> None:
    for build in (keys.portfolio_pk, keys.record_sk, keys.member_sk, keys.idempotency_sk, keys.event_prefix):
        with pytest.raises(InvalidKeyError):
            build(bad)
    with pytest.raises(InvalidKeyError):
        keys.event_sk(bad, 1)
    with pytest.raises(InvalidKeyError):
        keys.kind_sk(bad, 1)


def test_a_bad_id_is_the_callers_fault_an_invalid_input_with_its_own_code() -> None:
    """MA-270 R1-f4: a malformed id is what the caller sent, so the api answers it with a 400, not a 500."""
    with pytest.raises(InvalidInputError) as raised:
        keys.portfolio_pk("has#hash")
    assert isinstance(raised.value, InvalidKeyError)
    assert raised.value.code == "invalid_id"
    assert raised.value.detail == "a portfolio id never holds '#'"


def test_an_id_of_128_printable_characters_is_taken() -> None:
    longest = "a" * 128
    assert keys.record_sk(longest) == "RECORD#" + longest
    assert keys.record_sk("a b-c_d.e:f") == "RECORD#a b-c_d.e:f"


def test_a_non_string_id_is_refused() -> None:
    with pytest.raises(InvalidKeyError, match="string"):
        keys.record_sk(7)  # pyright: ignore[reportArgumentType]


@pytest.mark.parametrize("bad", [-1, 10**10, True, "1"])
def test_a_seq_out_of_range_or_not_an_int_is_refused(bad: object) -> None:
    with pytest.raises(InvalidKeyError):
        keys.event_sk("r1", bad)  # pyright: ignore[reportArgumentType]


def test_a_kind_version_past_six_digits_is_refused() -> None:
    with pytest.raises(InvalidKeyError):
        keys.kind_sk("cash", 1_000_000)


def test_an_audit_time_with_no_zone_is_refused() -> None:
    with pytest.raises(InvalidKeyError, match="time zone"):
        keys.audit_sk(datetime(2026, 12, 2, 9, 0), 1)  # noqa: DTZ001 - the naive time is the point


def test_every_key_reads_back_to_what_built_it() -> None:
    assert keys.parse_portfolio_pk(keys.portfolio_pk("p1")) == "p1"
    assert keys.parse_record_sk(keys.record_sk("r1")) == "r1"
    assert keys.parse_event_sk(keys.event_sk("r1", 42)) == keys.EventRef("r1", 42)
    assert keys.parse_kind_sk(keys.kind_sk("fixed_deposit", 2)) == keys.KindRef("fixed_deposit", 2)
    assert keys.parse_member_sk(keys.member_sk("m1")) == "m1"
    assert keys.parse_audit_sk(keys.audit_sk(TS, 3)) == keys.AuditRef(TS, 3)
    assert keys.parse_idempotency_sk(keys.idempotency_sk("req-1")) == "req-1"


@pytest.mark.parametrize(
    ("parse", "sk"),
    [
        (keys.parse_record_sk, "EVENT#r1#0000000001"),
        (keys.parse_record_sk, "RECORD#"),
        (keys.parse_event_sk, "EVENT#r1"),
        (keys.parse_event_sk, "EVENT#r1#7"),
        (keys.parse_event_sk, "EVENT#r1#00000000x1"),
        (keys.parse_event_sk, "EVENT##0000000001"),
        (keys.parse_kind_sk, "KIND#cash#1"),
        (keys.parse_audit_sk, "AUDIT#yesterday#0000000001"),
        (keys.parse_audit_sk, "AUDITHEAD"),
        (keys.parse_member_sk, "MEMBER#a#b"),
        (keys.parse_portfolio_pk, "HOUSEHOLD#h1"),
        (keys.parse_idempotency_sk, "IDEMPOTENCY#"),
    ],
)
def test_a_key_of_another_shape_is_refused(parse: object, sk: str) -> None:
    assert callable(parse)
    with pytest.raises(InvalidKeyError):
        parse(sk)


# ---------- the index items each question reads (MA-27) ----------

DAY = date(2026, 11, 3)


def test_each_index_key_is_built_as_the_key_table_says() -> None:
    assert keys.view_sk("r1") == "VIEW#RECORD#r1"
    assert keys.txn_sk(DAY, "r1", 2) == "TXN#2026-11-03#r1#0000000002"
    assert keys.owner_txn_sk("m1", DAY, "r1", 2) == "OWNTXN#m1#2026-11-03#r1#0000000002"
    assert keys.record_txn_sk("r1", DAY, 2) == "RECTXN#r1#2026-11-03#0000000002"
    assert keys.type_txn_sk("fee", DAY, "r1", 2) == "TYPETXN#fee#2026-11-03#r1#0000000002"
    assert keys.record_value_sk("r1", DAY, 2) == "RECVAL#r1#2026-11-03#0000000002"
    assert keys.actor_sk("m1", TS, "r1", 2) == "BYACTOR#m1#2026-12-02T09:30:15.123456Z#r1#0000000002"


def test_a_day_range_takes_in_both_ends_and_nothing_past_them() -> None:
    lo, hi = keys.day_range(keys.TXN, date(2026, 11, 1), date(2026, 11, 30))
    inside = [keys.txn_sk(date(2026, 11, 1), "a", 1), keys.txn_sk(date(2026, 11, 30), "~~~", 9_999_999_999)]
    outside = [keys.txn_sk(date(2026, 10, 31), "~", 1), keys.txn_sk(date(2026, 12, 1), "!", 1)]
    assert all(lo <= k <= hi for k in inside)
    assert not any(lo <= k <= hi for k in outside)


def test_a_members_range_never_takes_in_a_member_whose_id_starts_the_same() -> None:
    lo, hi = keys.day_range(keys.owner_txn_prefix("m1"), date(2026, 1, 1), date(2026, 12, 31))
    assert not lo <= keys.owner_txn_sk("m10", DAY, "r1", 1) <= hi
    lo, hi = keys.time_range(keys.actor_prefix("m1"), None, None)
    assert lo <= keys.actor_sk("m1", TS, "r1", 1) <= hi
    assert not lo <= keys.actor_sk("m10", TS, "r1", 1) <= hi
    assert not lo <= keys.actor_sk("m", TS, "r1", 1) <= hi


def test_a_time_range_takes_in_both_ends() -> None:
    lo, hi = keys.time_range(keys.actor_prefix("m1"), TS, TS + timedelta(hours=1))
    assert lo <= keys.actor_sk("m1", TS, "r1", 1) <= hi
    assert lo <= keys.actor_sk("m1", TS + timedelta(hours=1), "r1", 1) <= hi
    assert not lo <= keys.actor_sk("m1", TS - timedelta(microseconds=1), "r1", 1) <= hi
    assert not lo <= keys.actor_sk("m1", TS + timedelta(hours=1, microseconds=1), "r1", 1) <= hi


@pytest.mark.parametrize("bad", [datetime(2026, 11, 3, tzinfo=UTC), "2026-11-03"])
def test_a_keys_day_is_a_date(bad: object) -> None:
    with pytest.raises(InvalidKeyError, match="day"):
        keys.txn_sk(bad, "r1", 1)  # pyright: ignore[reportArgumentType]


def test_an_early_year_still_sorts_by_date() -> None:
    assert keys.txn_sk(date(999, 1, 1), "r1", 1) < keys.txn_sk(date(1000, 1, 1), "r1", 1)


def test_an_index_key_checks_its_ids() -> None:
    with pytest.raises(InvalidKeyError):
        keys.owner_txn_sk("m#1", DAY, "r1", 1)
    with pytest.raises(InvalidKeyError):
        keys.type_txn_prefix("")


def test_the_households_settings_are_one_item_no_prefix_read_takes_in() -> None:
    """MA-110: `HOUSEHOLD` is the household's settings, and no `begins_with` read of another prefix takes it in."""
    assert keys.household_sk() == "HOUSEHOLD"
    prefixes = [
        value for name, value in vars(keys).items() if name.isupper() and isinstance(value, str) and value.endswith("#")
    ]
    assert len(prefixes) >= 13, prefixes
    assert not [p for p in prefixes if keys.household_sk().startswith(p) or p.startswith(keys.household_sk())]
    assert not keys.household_sk().startswith(keys.audit_head_sk())

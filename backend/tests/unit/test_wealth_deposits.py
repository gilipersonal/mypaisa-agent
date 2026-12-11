"""MA-217: a deposit compounded each quarter (`wealth/deposits.py`), a port of `web/src/lib/stub/loans.ts` `addMonths`,
`monthsFrom`, `quarters` and `depositValue`, in exact Decimal. The SBI deposit's quarters are held to the stub's own:
each value and each quarter's interest below is what the stub's `quarters(500000, 0.071, '2026-03-10', '2029-03-10')`
gives under Node (JavaScript's shortest round-trip text of each float), equal here within 1E-9."""

from decimal import Decimal

from mypaisa_agent.wealth.deposits import add_months, day_in, deposit_value, months_from, quarters
from mypaisa_agent.wealth.rounding import js_round, sum_of

PRINCIPAL = Decimal(500_000)
RATE = Decimal("0.071")
OPENED, MATURES = "2026-03-10", "2029-03-10"
WITHIN = Decimal("1E-9")
# The stub's quarters for sbi_fd: (day, value, added), as Node prints them.
STUB_QUARTERS = (
    ("2026-06-10", "508875", "8875"),
    ("2026-09-10", "517907.53125", "9032.53125"),
    ("2026-12-10", "527100.3899296875", "9192.858679687499"),
    ("2027-03-10", "536456.4218509394", "9356.031921251952"),
    ("2027-06-10", "545978.5233387935", "9522.101487854174"),
    ("2027-09-10", "555669.6421280571", "9691.118789263584"),
    ("2027-12-10", "565532.7782758301", "9863.136147773012"),
    ("2028-03-10", "575570.985090226", "10038.206814395982"),
    ("2028-06-10", "585787.3700755775", "10216.384985351511"),
    ("2028-09-10", "596185.095894419", "10397.7258188415"),
    ("2028-12-10", "606767.381346545", "10582.285452125936"),
    ("2029-03-10", "617537.5023654461", "10770.121018901173"),
)


def test_ma217_ac5_sbi_fds_quarters_equal_the_stubs() -> None:
    qs = quarters(PRINCIPAL, RATE, OPENED, MATURES)
    assert [q.day for q in qs] == [day for day, _, _ in STUB_QUARTERS]
    for q, (_, value, added) in zip(qs, STUB_QUARTERS, strict=True):
        assert abs(q.value - Decimal(value)) < WITHIN
        assert abs(q.added - Decimal(added)) < WITHIN


def test_ma217_ac5_the_deposit_pays_the_boards_figure_at_maturity_and_is_exact() -> None:
    qs = quarters(PRINCIPAL, RATE, OPENED, MATURES)
    assert js_round(qs[-1].value) == 617_538  # the board's ₹6,17,538
    assert qs[1].value == Decimal("517907.53125")  # exact: no float error in what the stub writes as ₹5,17,908
    assert sum_of([PRINCIPAL, *(q.added for q in qs)]) == qs[-1].value  # every quarter's interest, and no more


def test_ma217_ac5_a_deposits_value_on_a_day_has_every_quarter_added_by_then() -> None:
    assert deposit_value(PRINCIPAL, RATE, OPENED, MATURES, "2026-06-09") == PRINCIPAL
    assert deposit_value(PRINCIPAL, RATE, OPENED, MATURES, "2026-06-10") == Decimal(508_875)
    assert deposit_value(PRINCIPAL, RATE, OPENED, MATURES, "2026-12-02") == Decimal("517907.53125")
    assert (
        deposit_value(PRINCIPAL, RATE, OPENED, MATURES, "2030-01-01")
        == quarters(PRINCIPAL, RATE, OPENED, MATURES)[-1].value
    )


def test_ma217_ac5_a_term_of_months_rounds_to_quarters_a_half_up() -> None:
    assert len(quarters(PRINCIPAL, RATE, "2026-01-15", "2026-05-15")) == 1  # 4 months: 1.33 quarters
    assert len(quarters(PRINCIPAL, RATE, "2026-01-15", "2026-06-15")) == 2  # 5 months: 1.67
    assert quarters(PRINCIPAL, RATE, OPENED, OPENED) == ()


def test_ma217_ac5_a_quarter_from_the_31st_falls_on_the_months_last_day() -> None:
    # The stub writes "2026-04-31"; here the day is held to the month (a fix, never mimicked).
    assert [q.day for q in quarters(Decimal(100), Decimal("0.04"), "2026-01-31", "2026-08-15")] == [
        "2026-04-30",
        "2026-07-31",
    ]
    assert day_in("2028-02", 31) == "2028-02-29"
    assert day_in("2027-02-10", 30) == "2027-02-28"
    assert day_in("2026-12", 10) == "2026-12-10"


def test_ma217_ac5_months_are_added_and_counted_across_years() -> None:
    assert add_months("2026-11", 3) == "2027-02"
    assert add_months("2026-03-10", -3) == "2025-12"
    assert add_months("2026-01", -13) == "2024-12"
    assert add_months("2026-12", 0) == "2026-12"
    assert months_from("2026-03-10", "2029-03") == 36
    assert months_from("2026-12-31", "2027-01-01") == 1
    assert months_from("2027-01", "2026-12") == -1

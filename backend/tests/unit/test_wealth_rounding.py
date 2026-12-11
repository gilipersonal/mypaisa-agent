"""MA-388: the stub's arithmetic in Decimal (home-slice-design §6.1). `js_round` is JavaScript's `Math.round`, the
largest-remainder split is `sums.ts`'s, and every quotient is taken to 60 digits, never the default 28 (lesson 68)."""

from decimal import Decimal

import pytest

from mypaisa_agent.wealth.rounding import WIDE, clamp_share, floor, js_round, largest_remainder, ratio, sum_of


def d(text: str | int) -> Decimal:
    return Decimal(text)


@pytest.mark.parametrize(
    ("x", "rounded"),
    [
        ("2.5", "3"),
        ("-2.5", "-2"),  # Math.round rounds a half up, towards +infinity
        ("-2.6", "-3"),
        ("1.4999999999999999999999999999999", "1"),  # more digits than the default context holds
        ("0.5", "1"),
        ("-0.5", "0"),
        ("859224", "859224"),
        ("1E+3", "1000"),
    ],
)
def test_ma388_ac2_js_round_is_math_round(x: str, rounded: str) -> None:
    got = js_round(d(x))
    assert got == d(rounded)
    assert got.as_tuple().exponent == 0


def test_ma388_ac2_a_rounded_zero_has_no_sign() -> None:
    assert str(js_round(d("-0.4"))) == "0"
    assert str(floor(d("-0.0"))) == "0"


def test_ma388_ac2_a_figure_that_is_not_finite_is_refused() -> None:
    with pytest.raises(ValueError, match="finite"):
        js_round(Decimal("NaN"))


def test_ma388_ac2_floor_and_sum_work_to_sixty_digits() -> None:
    assert floor(d("-1.5")) == -2
    assert floor(d("2.9")) == 2
    tiny = d("1E-40")
    assert sum_of([d(1), tiny]) == d("1.0000000000000000000000000000000000000001")  # 28 digits would drop it
    assert sum_of([]) == 0
    assert WIDE.prec == 60


@pytest.mark.parametrize(
    ("parts", "total", "split"),
    [
        (["333467.71", "106482.72"], "439951", ["333468", "106483"]),  # the stub's own cases (sums.test.ts)
        (["245868.04", "194082.38"], "439951", ["245868", "194083"]),
        (["1.5", "2.5"], "4", ["2", "2"]),  # a tie goes to the part listed first
        ([], "0", []),
        (["-1.2", "3.7"], "3", ["-1", "4"]),
        (["1.9", "2.9", "0"], "6", ["2", "3", "1"]),  # more left than remainders: a zero part takes one
        (["5.5", "5.5"], "10", ["5", "5"]),  # floors already reach the total: nothing added, nothing taken
        (["5.5", "5.5"], "9", ["5", "5"]),
    ],
)
def test_ma388_ac2_largest_remainder_is_the_stubs(parts: list[str], total: str, split: list[str]) -> None:
    assert largest_remainder([d(p) for p in parts], d(total)) == tuple(d(s) for s in split)


def test_ma388_ac2_largest_remainder_breaks_a_tie_by_input_order_even_far_down_the_digits() -> None:
    a = d("1.000000000000000000000000000000000000000000000000001")
    b = d("1.000000000000000000000000000000000000000000000000002")
    assert largest_remainder([a, b], d(3)) == (d(1), d(2))  # b's remainder is larger, 51 places down
    assert largest_remainder([b, a], d(3)) == (d(2), d(1))


def test_ma388_ac2_ratio_of_nothing_is_nothing_and_a_share_is_held_to_one() -> None:
    assert ratio(d(1), d(0)) == 0
    assert ratio(d(1), d(3)) == WIDE.divide(d(1), d(3))
    assert len(ratio(d(1), d(3)).as_tuple().digits) == 60
    assert clamp_share(d(5), d(0)) == 0
    assert clamp_share(d(5), d(4)) == 1
    assert clamp_share(d(-1), d(4)) == 0
    assert clamp_share(d(1), d(4)) == d("0.25")

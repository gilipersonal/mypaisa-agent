"""A number's one written form (MA-27 review, R2-f1): the text an audit row, its owners and its hash are made of.

`decimal_text` writes a `Decimal` exactly, with no context: no rounding at any number of digits, so two numbers the
table stores apart are always written apart (50.000000000000000000000000000001 is not 50). Trailing zeros go, so a
number written and the same number read back from the table (2050.00 and 2050) are written alike. Every number of
28 significant digits or fewer is written as before, as `format(d.normalize(), "f")` under the default 28-digit
context wrote it, but a negative zero, once `-0`, now `0`."""

from decimal import Decimal


def decimal_text(number: Decimal) -> str:
    """`number` as plain decimal text, exactly: no exponent, no trailing zeros after the point, and "0" for any zero
    (0.00 and -0 alike). Refuses a number that is not finite, which no row holds."""
    if not number.is_finite():
        msg = "a number written to a row is finite"
        raise ValueError(msg)
    if number.is_zero():
        return "0"
    text = format(number, "f")
    return text.rstrip("0").rstrip(".") if "." in text else text

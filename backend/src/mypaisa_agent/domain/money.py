"""Money in any of the household's currencies (ARCHITECTURE §4.7): a `Decimal` and its currency, never a `float`.

An amount is held to its currency's minor units, rounded half to even. DynamoDB keeps a number's value, not its digits
(2050.00 comes back as 2050), so an amount read back is quantized here again, never formatted from a stored string."""

from collections.abc import Mapping
from decimal import ROUND_HALF_EVEN, Decimal, InvalidOperation
from types import MappingProxyType
from typing import Literal, cast

from pydantic import BaseModel, ConfigDict, ModelWrapValidatorHandler, model_validator

Currency = Literal["GBP", "INR", "USD", "EUR"]

MINOR_UNITS: Mapping[Currency, int] = MappingProxyType({"GBP": 2, "INR": 2, "USD": 2, "EUR": 2})


def quantize(amount: Decimal, currency: Currency) -> Decimal:
    """`amount` to `currency`'s minor units, rounded half to even. A float, NaN or infinity is refused."""
    if not isinstance(amount, Decimal):  # pyright: ignore[reportUnnecessaryIsInstance] - callers outside pyright
        msg = f"an amount is a Decimal, never a {type(amount).__name__}"
        raise TypeError(msg)
    if not amount.is_finite():
        msg = "an amount must be a finite number"
        raise ValueError(msg)
    exponent = Decimal(1).scaleb(-MINOR_UNITS[currency])
    try:
        held = amount.quantize(exponent, rounding=ROUND_HALF_EVEN)
    except InvalidOperation as e:
        msg = "the amount has more digits than a figure can hold"
        raise ValueError(msg) from e
    # -0.004 rounds to -0.00, which would show as "-£0.00": a zero has no sign (MA-270 R1-f12, fixed in MA-27).
    return held.copy_abs() if held.is_zero() else held


class Money(BaseModel):
    """An amount and its currency. A `float` anywhere in the input is refused, even 1.0: a float has already lost the
    figure's digits before it gets here."""

    model_config = ConfigDict(frozen=True)

    amount: Decimal
    currency: Currency

    @model_validator(mode="wrap")
    @classmethod
    def _no_float_and_minor_units(cls, data: object, handler: ModelWrapValidatorHandler[Money]) -> Money:
        if isinstance(data, Mapping) and isinstance(cast("Mapping[str, object]", data).get("amount"), float):
            msg = "an amount is never a float: pass a Decimal or a string"
            raise ValueError(msg)  # noqa: TRY004 - Pydantic reports only a ValueError as a ValidationError
        money = handler(data)
        held = quantize(money.amount, money.currency)
        if held.as_tuple() == money.amount.as_tuple():
            return money
        return handler({"amount": held, "currency": money.currency})

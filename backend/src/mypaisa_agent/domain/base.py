"""The base every domain model shares: frozen, and refusing a `float` at any depth of its input (ARCHITECTURE §4.8).

Pydantic would turn 0.1 into `Decimal('0.1000000000000000055511151231257827')` without a word; a float has lost the
figure's digits before it gets here, so it is refused, wherever it sits, naming where and never what."""

from collections.abc import Mapping
from typing import cast

from pydantic import BaseModel, ConfigDict, model_validator


def refuse_floats(value: object, where: str = "$") -> None:
    """Raise a `ValueError` naming the path of the first `float` in `value`."""
    match value:
        case float():
            msg = f"a float at {where}: numbers are Decimal, never float"
            raise ValueError(msg)
        case BaseModel():
            return  # already validated by its own model
        case Mapping():
            for k, v in cast("Mapping[object, object]", value).items():
                refuse_floats(v, f"{where}.{k}")
        case list() | tuple() | set() | frozenset():
            seq = cast("list[object] | tuple[object, ...] | set[object] | frozenset[object]", value)
            for i, v in enumerate(seq):
                refuse_floats(v, f"{where}[{i}]")
        case _:
            return


class DomainModel(BaseModel):
    """Frozen, and no float anywhere in what it is built from."""

    model_config = ConfigDict(frozen=True)

    @model_validator(mode="before")
    @classmethod
    def _no_floats(cls, data: object) -> object:
        refuse_floats(data)
        return data


class DraftModel(DomainModel):
    """What a caller sends: like a domain model, and a field it does not know is refused, never dropped."""

    model_config = ConfigDict(frozen=True, extra="forbid")

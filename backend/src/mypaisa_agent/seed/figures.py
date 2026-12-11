"""Reading a figure file (MA-110). JSON, read so that no float ever exists: a number with a fraction or an exponent
becomes a `Decimal` as written, a whole number an `int`, or a `Decimal` when it is longer than Python makes an `int` of
(4,300 digits), so the plan names it at its key as a number the table cannot store, never a crash (R1-f5). NaN and the
infinities are refused, and so is a key named twice in one object (JSON lets the second win without a word). The file
must say it is a household-v5 set."""

import json
from decimal import Decimal
from pathlib import Path
from typing import cast

from mypaisa_agent.seed.errors import SeedFileError

SCHEMA = "household-v5"


def _no_constant(name: str) -> object:
    msg = f"$: {name} is not a number the seed reads"
    raise SeedFileError([msg])


def _whole(text: str) -> int | Decimal:
    """A whole number as an `int`, or, past Python's limit on the digits it turns into one, as a `Decimal` exactly as
    written."""
    try:
        return int(text)
    except ValueError:
        return Decimal(text)


def _no_key_twice(pairs: list[tuple[str, object]]) -> dict[str, object]:
    out: dict[str, object] = {}
    for key, value in pairs:
        if key in out:
            msg = f"$: a key is named twice in one object: {key}"
            raise SeedFileError([msg])
        out[key] = value
    return out


def parse_figures(text: str) -> dict[str, object]:
    """The figure set in `text`, or a `SeedFileError`."""
    try:
        data: object = json.loads(
            text, parse_float=Decimal, parse_int=_whole, parse_constant=_no_constant, object_pairs_hook=_no_key_twice
        )
    except json.JSONDecodeError as e:
        msg = f"$: not JSON (line {e.lineno}, column {e.colno})"
        raise SeedFileError([msg]) from None
    if not isinstance(data, dict):
        msg = "$: not an object"
        raise SeedFileError([msg])
    figures = cast("dict[str, object]", data)
    if figures.get("schema") != SCHEMA:
        msg = f"$.schema: not {SCHEMA}"
        raise SeedFileError([msg])
    return figures


def read_figures(path: Path) -> dict[str, object]:
    """The figure set in the file at `path`, or a `SeedFileError`."""
    try:
        text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as e:
        msg = f"$: the file cannot be read ({type(e).__name__})"
        raise SeedFileError([msg]) from None
    return parse_figures(text)

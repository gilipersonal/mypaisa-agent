"""Two JSON documents compared as the parity gate compares them (MA-388 AC6): the same keys, the same list lengths,
strings and booleans exact, numbers within 1e-9. Each difference names its JSON path and both values."""

import math
from typing import TypeGuard, cast

type Json = object

TOLERANCE = 1e-9


def _number(value: Json) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def _object(value: Json) -> TypeGuard[dict[str, Json]]:
    return isinstance(value, dict)


def _array(value: Json) -> TypeGuard[list[Json]]:
    return isinstance(value, list)


def differences(api: Json, stub: Json, path: str = "$") -> list[str]:
    """Every place `api` differs from `stub`, as `<path>: api=<value> stub=<value>`; empty when they agree."""
    if _object(api) and _object(stub):
        out: list[str] = []
        a_keys, s_keys = api, stub
        for key in sorted(a_keys.keys() | s_keys.keys()):
            here = f"{path}.{key}"
            if key not in s_keys:
                out.append(f"{here}: api={a_keys[key]!r} stub=<missing>")
            elif key not in a_keys:
                out.append(f"{here}: api=<missing> stub={s_keys[key]!r}")
            else:
                out.extend(differences(a_keys[key], s_keys[key], here))
        return out
    if _array(api) and _array(stub):
        a_items, s_items = api, stub
        out = [] if len(a_items) == len(s_items) else [f"{path}: api has {len(a_items)} items, stub {len(s_items)}"]
        for i, (a, s) in enumerate(zip(a_items, s_items, strict=False)):
            out.extend(differences(a, s, f"{path}[{i}]"))
        return out
    if _number(api) and _number(stub):
        same = math.isclose(cast("float", api), cast("float", stub), rel_tol=0, abs_tol=TOLERANCE)
        return [] if same else [f"{path}: api={api!r} stub={stub!r}"]
    if type(api) is not type(stub) or api != stub:
        return [f"{path}: api={api!r} stub={stub!r}"]
    return []

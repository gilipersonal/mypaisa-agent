"""The local stack's table is the one Terraform makes (MA-387): same keys, same types, on demand. Read from the module's
own HCL, so a change to either side fails here until the other follows."""

import re
from pathlib import Path

from local import config

MODULE = Path(__file__).resolve().parents[3] / "infra/modules/mypaisa/main.tf"


def core_table() -> str:
    text = MODULE.read_text(encoding="utf-8")
    start = text.index('resource "aws_dynamodb_table" "core"')
    depth, i = 0, text.index("{", start)
    for j in range(i, len(text)):
        depth += {"{": 1, "}": -1}.get(text[j], 0)
        if depth == 0:
            return text[i : j + 1]
    message = "the core table's block never closes"
    raise AssertionError(message)


def test_the_local_table_has_terraforms_keys_types_and_billing() -> None:
    block = core_table()
    keys = (
        (re.search(r'hash_key\s*=\s*"([^"]+)"', block) or ["", ""])[1],
        (re.search(r'range_key\s*=\s*"([^"]+)"', block) or ["", ""])[1],
    )
    assert keys == tuple(name for name, _ in config.TABLE_KEYS)
    attributes = set(re.findall(r'attribute\s*\{\s*name\s*=\s*"([^"]+)"\s*type\s*=\s*"([^"]+)"', block))
    assert attributes == set(config.TABLE_ATTRIBUTES)
    assert re.search(r'billing_mode\s*=\s*"([^"]+)"', block)[1] == config.TABLE_BILLING  # type: ignore[index]


def test_a_changed_table_would_be_caught() -> None:
    block = core_table().replace('range_key    = "sk"', 'range_key    = "sort"')
    assert 'range_key    = "sort"' in block, "the mutation must land, or this test proves nothing"
    assert re.search(r'range_key\s*=\s*"([^"]+)"', block)[1] != config.TABLE_KEYS[1][0]  # type: ignore[index]

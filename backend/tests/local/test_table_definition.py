"""The local stack's table is the one Terraform makes (MA-387): same keys, same types, on demand, and nothing else. Read
from the module's own HCL, so a change to either side fails here until the other follows. Every argument and nested
block the core table may carry is named; one more (an index, a TTL, a stream) fails here until the local table has it
too."""

import re
from collections.abc import Callable
from pathlib import Path

import pytest

from local import config

MODULE = Path(__file__).resolve().parents[3] / "infra/modules/mypaisa/main.tf"
ALLOWED_ARGUMENTS = frozenset({"name", "billing_mode", "hash_key", "range_key", "deletion_protection_enabled"})
ALLOWED_BLOCKS = frozenset({"attribute", "point_in_time_recovery", "lifecycle"})


def core_table(text: str | None = None) -> str:
    """The core table's block, its outer braces included."""
    text = MODULE.read_text(encoding="utf-8") if text is None else text
    start = text.index('resource "aws_dynamodb_table" "core"')
    depth, i = 0, text.index("{", start)
    for j in range(i, len(text)):
        depth += {"{": 1, "}": -1}.get(text[j], 0)
        if depth == 0:
            return text[i : j + 1]
    message = "the core table's block never closes"
    raise AssertionError(message)


def nested_spans(inner: str) -> list[tuple[int, int]]:
    """Where each nested block's braces open and close. Strings are masked first: the braces in one
    ("${local.prefix}-core") are text, not blocks."""
    masked = re.sub(r'"(?:\\.|[^"\\])*"', lambda m: '"' + "_" * (len(m[0]) - 2) + '"', inner)
    spans: list[tuple[int, int]] = []
    depth, opened = 0, 0
    for j, ch in enumerate(masked):
        if ch == "{":
            opened = j if depth == 0 else opened
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0:
                message = "a nested block closes twice"
                raise AssertionError(message)
            if depth == 0:
                spans.append((opened, j))
    if depth != 0 or masked.count('"') % 2:
        message = "a nested block or a string never closes"
        raise AssertionError(message)
    return spans


def split_block(block: str) -> tuple[str, list[tuple[str, str]]]:
    """The block's own top-level text, with every nested block cut out, and the nested blocks as (name, body)."""
    inner = re.sub(r"(?m)^\s*(#|//).*$", "", block.strip())
    if not (inner.startswith("{") and inner.endswith("}")):
        message = "not a block in braces"
        raise AssertionError(message)
    inner = inner[1:-1]
    top: list[str] = []
    nested: list[tuple[str, str]] = []
    done = 0
    for opened, closed in nested_spans(inner):
        before = inner[done:opened]
        head = re.search(r"([A-Za-z_][\w-]*)\s*$", before)
        if head is None:
            message = "a nested block with no name"
            raise AssertionError(message)
        top.append(before[: head.start()])
        nested.append((head[1], inner[opened + 1 : closed]))
        done = closed + 1
    top.append(inner[done:])
    return "".join(top), nested


def top_value(top: str, argument: str) -> str:
    found = re.findall(rf'(?m)^\s*{argument}\s*=\s*"([^"]*)"', top)
    if len(found) != 1:
        message = f"{argument}: {len(found)} values at the top level, not one"
        raise AssertionError(message)
    return found[0]


def assert_matches(block: str) -> None:
    """Raises AssertionError, naming what differs, unless the block is the local table's shape and holds only what the
    allow-lists name."""
    top, nested = split_block(block)
    arguments = set(re.findall(r"(?m)^\s*([A-Za-z_][\w-]*)\s*=", top))
    if extra := arguments - ALLOWED_ARGUMENTS:
        message = f"arguments the local table does not have: {sorted(extra)}"
        raise AssertionError(message)
    if extra := {name for name, _ in nested} - ALLOWED_BLOCKS:
        message = f"blocks the local table does not have: {sorted(extra)}"
        raise AssertionError(message)
    keys = (top_value(top, "hash_key"), top_value(top, "range_key"))
    if keys != tuple(name for name, _ in config.TABLE_KEYS):
        message = f"keys {keys}, the local table's {config.TABLE_KEYS}"
        raise AssertionError(message)
    billing = top_value(top, "billing_mode")
    if billing != config.TABLE_BILLING:
        message = f"billing_mode {billing}, the local table's {config.TABLE_BILLING}"
        raise AssertionError(message)
    attributes: set[tuple[str, str]] = set()
    for name, body in nested:
        if name == "attribute":
            attributes.add((top_value(body, "name"), top_value(body, "type")))
    if attributes != set(config.TABLE_ATTRIBUTES):
        message = f"attributes {sorted(attributes)}, the local table's {sorted(config.TABLE_ATTRIBUTES)}"
        raise AssertionError(message)


def test_the_local_table_has_terraforms_keys_types_and_billing_and_nothing_more() -> None:
    assert_matches(core_table())


def insert_block(block: str, addition: str) -> str:
    """The block with `addition` put in just before its closing brace."""
    return re.sub(r"\}\s*$", addition + "\n}", block)


MUTATIONS: list[tuple[Callable[[str], str], str]] = [
    (lambda b: re.sub(r'(hash_key\s*=\s*)"pk"', r'\1"id"', b), r"keys \('id', 'sk'\)"),
    (lambda b: re.sub(r'(range_key\s*=\s*)"sk"', r'\1"sort"', b), r"keys \('pk', 'sort'\)"),
    (lambda b: re.sub(r'(name\s*=\s*"sk"\s*type\s*=\s*)"S"', r'\1"N"', b), r"attributes .*'sk', 'N'"),
    (
        lambda b: re.sub(r'(billing_mode\s*=\s*)"PAY_PER_REQUEST"', r'\1"PROVISIONED"', b),
        "billing_mode PROVISIONED",
    ),
    (
        lambda b: insert_block(
            b, 'global_secondary_index {\n  name = "by-sk"\n  hash_key = "sk"\n  projection_type = "ALL"\n}'
        ),
        r"blocks .*global_secondary_index",
    ),
    (lambda b: insert_block(b, 'ttl {\n  attribute_name = "expires"\n  enabled = true\n}'), r"blocks .*'ttl'"),
    (lambda b: insert_block(b, "stream_enabled = true"), r"arguments .*stream_enabled"),
    (lambda b: re.sub(r'(?m)^\s*range_key\s*=\s*"sk"\s*$', "", b), "range_key: 0 values"),
]


@pytest.mark.parametrize(
    ("mutation", "refusal"),
    MUTATIONS,
    ids=["hash-key", "range-key", "attribute-type", "billing", "gsi", "ttl", "stream", "no-range-key"],
)
def test_a_changed_table_is_refused(mutation: Callable[[str], str], refusal: str) -> None:
    block = core_table()
    changed = mutation(block)
    assert changed != block, "the mutation must land, or this test proves nothing"
    with pytest.raises(AssertionError, match=refusal):
        assert_matches(changed)


def test_a_key_inside_a_nested_block_is_not_read_as_the_tables() -> None:
    """With the top-level range key moved into an allowed nested block, it must not stand in for the table's own."""
    block = re.sub(r'(?m)^\s*range_key\s*=\s*"sk"\s*$', "", core_table())
    block = re.sub(r"(point_in_time_recovery\s*\{)", '\\1\n    range_key = "sk"', block)
    assert 'range_key = "sk"' in block, "the mutation must land, or this test proves nothing"
    with pytest.raises(AssertionError, match="range_key: 0 values"):
        assert_matches(block)

"""Every image the local stack and CI run is pinned by digest, and CI's DynamoDB Local is the one compose.yaml pins
(MA-387, review round 1, R1-c11): Dependabot moves compose.yaml's digest, and this test makes CI follow it, in every
job that runs it (the Backend job, and since MA-27 round 3 the ledger job)."""

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
COMPOSE = ROOT / "scripts/local/compose.yaml"
CI = ROOT / ".github/workflows/ci.yml"
IMAGE = re.compile(r"^\s*image:\s*(\S+)", re.MULTILINE)


def ddb_pins(text: str) -> list[str]:
    pins = [i for i in IMAGE.findall(text) if i.startswith("amazon/dynamodb-local")]
    assert pins, "no amazon/dynamodb-local image: the check read nothing"
    assert all("@sha256:" in p for p in pins), f"not pinned by digest: {pins}"
    return pins


def compose_pin() -> str:
    pins = ddb_pins(COMPOSE.read_text(encoding="utf-8"))
    assert len(pins) == 1, f"expected one amazon/dynamodb-local image in compose.yaml, found {pins}"
    return pins[0]


def test_ci_runs_the_dynamodb_local_compose_pins() -> None:
    assert set(ddb_pins(CI.read_text(encoding="utf-8"))) == {compose_pin()}


def test_every_pulled_image_in_compose_is_pinned_by_digest() -> None:
    pulled = [i for i in IMAGE.findall(COMPOSE.read_text(encoding="utf-8")) if "/" in i]
    assert pulled, "compose.yaml names no image: the check read nothing"
    assert all("@sha256:" in i for i in pulled), [i for i in pulled if "@sha256:" not in i]


@pytest.mark.parametrize("which", [0, -1])
def test_a_drifted_ci_pin_would_be_caught_in_any_job(which: int) -> None:
    ci = CI.read_text(encoding="utf-8")
    starts = [m.start() for m in re.finditer(r"amazon/dynamodb-local@sha256:", ci)]
    at = starts[which] + len("amazon/dynamodb-local@sha256:")
    drifted = ci[:at] + "0000" + ci[at + 4 :]
    assert set(ddb_pins(drifted)) != {compose_pin()}

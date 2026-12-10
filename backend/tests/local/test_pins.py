"""Every image the local stack and CI run is pinned by digest, and CI's DynamoDB Local is the one compose.yaml pins
(MA-387, review round 1, R1-c11): Dependabot moves compose.yaml's digest, and this test makes CI follow it."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
COMPOSE = ROOT / "scripts/local/compose.yaml"
CI = ROOT / ".github/workflows/ci.yml"
IMAGE = re.compile(r"^\s*image:\s*(\S+)", re.MULTILINE)


def ddb_digest(text: str) -> str:
    pins = [i for i in IMAGE.findall(text) if i.startswith("amazon/dynamodb-local")]
    assert len(pins) == 1, f"expected one amazon/dynamodb-local image, found {pins}"
    assert "@sha256:" in pins[0], f"not pinned by digest: {pins[0]}"
    return pins[0]


def test_ci_runs_the_dynamodb_local_compose_pins() -> None:
    assert ddb_digest(CI.read_text(encoding="utf-8")) == ddb_digest(COMPOSE.read_text(encoding="utf-8"))


def test_every_pulled_image_in_compose_is_pinned_by_digest() -> None:
    pulled = [i for i in IMAGE.findall(COMPOSE.read_text(encoding="utf-8")) if "/" in i]
    assert pulled, "compose.yaml names no image: the check read nothing"
    assert all("@sha256:" in i for i in pulled), [i for i in pulled if "@sha256:" not in i]


def test_a_drifted_ci_pin_would_be_caught() -> None:
    compose = COMPOSE.read_text(encoding="utf-8")
    drifted = re.sub(r"(amazon/dynamodb-local@sha256:)[0-9a-f]{4}", r"\g<1>0000", CI.read_text(encoding="utf-8"))
    assert ddb_digest(drifted) != ddb_digest(compose)

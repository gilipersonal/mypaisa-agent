"""Every image the local stack and CI run is pinned by digest, and CI's DynamoDB Local is the one compose.yaml pins
(MA-387, review round 1, R1-c11): Dependabot moves compose.yaml's digest, and this test makes CI follow it, in every
job that runs it (ci.yml's Backend job, and since MA-27 round 3 the ledger job, review-nightly.yml's since MA-472).
Every `dynamodb-local` reference in the two workflows is read, under any key, quoted or not, with a registry in front
or on a `docker run` line, and each must carry compose's digest (MA-27 R4-f5)."""

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
COMPOSE = ROOT / "scripts/local/compose.yaml"
WORKFLOWS = (ROOT / ".github/workflows/ci.yml", ROOT / ".github/workflows/review-nightly.yml")
IMAGE = re.compile(r"^\s*image:\s*(\S+)", re.MULTILINE)
# A reference to the image wherever it sits: one unbroken token holding `dynamodb-local`, cut at a quote, a space, a
# comma, a bracket or an `=`, so `image: "x"`, `docker run ... x`, `--image=x` and `[x]` all read as x.
DDB_REF = re.compile(r"""[^\s"'=,\[\]]*dynamodb-local[^\s"',\[\]]*""", re.IGNORECASE)
DIGEST = "@sha256:"


def ddb_refs(text: str) -> list[str]:
    refs = DDB_REF.findall(text)
    assert refs, "no dynamodb-local reference: the check read nothing"
    return refs


def compose_pin() -> str:
    pins = ddb_refs(COMPOSE.read_text(encoding="utf-8"))
    assert len(pins) == 1, f"expected one dynamodb-local image in compose.yaml, found {pins}"
    assert DIGEST in pins[0], f"compose.yaml's dynamodb-local is not pinned by digest: {pins[0]}"
    return pins[0]


def off_compose(ci: str) -> list[str]:
    """Each dynamodb-local reference in `ci` that does not carry compose.yaml's digest."""
    digest = compose_pin().split(DIGEST, 1)[1]
    return [r for r in ddb_refs(ci) if not r.endswith(DIGEST + digest)]


def workflows() -> str:
    """The workflows whose jobs run DynamoDB Local, as one text."""
    return "\n".join(w.read_text(encoding="utf-8") for w in WORKFLOWS)


@pytest.mark.parametrize("workflow", WORKFLOWS, ids=lambda w: w.name)
def test_ci_runs_the_dynamodb_local_compose_pins(workflow: Path) -> None:
    """The Backend job in ci.yml and the ledger job in review-nightly.yml each name it (`ddb_refs` refuses a file that
    does not)."""
    assert off_compose(workflow.read_text(encoding="utf-8")) == []


def test_every_pulled_image_in_compose_is_pinned_by_digest() -> None:
    pulled = [i for i in IMAGE.findall(COMPOSE.read_text(encoding="utf-8")) if "/" in i]
    assert pulled, "compose.yaml names no image: the check read nothing"
    assert all(DIGEST in i for i in pulled), [i for i in pulled if DIGEST not in i]


@pytest.mark.parametrize("which", [0, -1])
def test_a_drifted_ci_pin_would_be_caught_in_any_job(which: int) -> None:
    ci = workflows()
    starts = [m.start() for m in re.finditer(r"amazon/dynamodb-local@sha256:", ci)]
    at = starts[which] + len("amazon/dynamodb-local@sha256:")
    drifted = ci[:at] + "0000" + ci[at + 4 :]
    assert off_compose(drifted) != []


DRIFTS = {
    "quoted": '\n      ddb2:\n        image: "amazon/dynamodb-local:2.5.2"\n',
    "registry-prefixed": "\n      ddb2:\n        image: public.ecr.aws/aws-dynamodb-local/aws-dynamodb-local:latest\n",
    "docker run": "\n      - run: docker run -d -p 8000:8000 docker.io/amazon/dynamodb-local:latest\n",
    "another key": "\n    container: amazon/dynamodb-local:latest\n",
}


@pytest.mark.parametrize("drift", DRIFTS.values(), ids=DRIFTS.keys())
def test_an_unpinned_ci_reference_in_any_form_would_be_caught(drift: str) -> None:
    """A reference IMAGE's `image: amazon/...` reading would skip: quoted, behind a registry, on a `docker run` line
    or under another key (MA-27 R4-f5)."""
    ci = workflows() + drift
    assert len(off_compose(ci)) == 1

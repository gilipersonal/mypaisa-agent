"""The layer contracts bite (MA-270 round 1, R1-d1; lesson 65): a planted import of the registry into the api or core,
of boto3 into a service, and of anything but the domain into the wealth maths (MA-27) breaks its import-linter
contract, and so does an import of the wealth maths from beneath the services, while the tree as it is keeps every
contract. Run on a copy of the package, so the repo is never touched."""

import shutil
import subprocess
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[2]
LINT_IMPORTS = shutil.which("lint-imports") or str(BACKEND / ".venv" / "bin" / "lint-imports")

REGISTRY_RULE = "The api and core never import the registry"
BOTO3_RULE = "Services, repositories, domain and core never import boto3"
WEALTH_RULE = "Wealth imports only the domain"
WEALTH_CALLERS_RULE = "Only the services call the wealth maths"


def lint(tree: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(  # noqa: S603 - a fixed tool and our own copy, no shell
        [LINT_IMPORTS, str(tree / "pyproject.toml"), "--no-cache"],
        capture_output=True,
        text=True,
        check=False,
        cwd=tree,
        env={"PYTHONPATH": str(tree / "src"), "PATH": "/usr/bin:/bin"},
        timeout=120,
    )


@pytest.fixture
def tree(tmp_path: Path) -> Path:
    shutil.copytree(BACKEND / "src", tmp_path / "src")
    shutil.copy(BACKEND / "pyproject.toml", tmp_path / "pyproject.toml")
    return tmp_path


def broken(stdout: str, rule: str) -> bool:
    """Whether the contract named `rule` is reported BROKEN. A long name wraps onto the next line, so the summary is
    read as one line and the status taken as the first KEPT or BROKEN after the name."""
    summary = " ".join(stdout.split("Contracts:", 1)[0].split())
    after = summary.split(" ".join(rule.split()), 1)[1]
    kept, broke = after.find(" KEPT"), after.find(" BROKEN")
    return broke != -1 and (kept == -1 or broke < kept)


def plant(file: Path, line: str) -> None:
    file.write_text(file.read_text() + f"\n{line}  # planted\n")


def test_the_tree_as_it_is_keeps_every_contract(tree: Path) -> None:
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert "0 broken" in done.stdout


def test_a_router_importing_the_registry_breaks_the_composition_root_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/api/routers/health.py", "from mypaisa_agent.registry import client")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, REGISTRY_RULE)
    assert not broken(done.stdout, BOTO3_RULE)


def test_core_importing_the_registry_breaks_it_too(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/core/errors.py", "from mypaisa_agent.registry import keys")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, REGISTRY_RULE)


def test_a_service_importing_boto3_breaks_the_aws_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/services/health.py", "import boto3")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, BOTO3_RULE)
    assert not broken(done.stdout, REGISTRY_RULE)


@pytest.mark.parametrize(
    "line",
    [
        "from mypaisa_agent.core import errors",
        "from mypaisa_agent.repositories import records",
        "from mypaisa_agent.services import health",
        "import boto3",
        "import aws_lambda_powertools",
        "import httpx",
        "import socket",
        "import mangum",
        "import mypy_boto3_dynamodb",
    ],
)
def test_the_wealth_maths_importing_anything_but_the_domain_breaks_its_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/wealth/valuation.py", line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, WEALTH_RULE)


def test_the_wealth_maths_reading_the_domain_keeps_its_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/wealth/valuation.py", "from mypaisa_agent.domain import access")
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, WEALTH_RULE)


@pytest.mark.parametrize(
    "planted",
    [
        "src/mypaisa_agent/domain/access.py",
        "src/mypaisa_agent/repositories/records.py",
        "src/mypaisa_agent/registry/keys.py",
        "src/mypaisa_agent/core/errors.py",
    ],
)
def test_anything_beneath_the_services_importing_the_wealth_maths_breaks_its_rule(tree: Path, planted: str) -> None:
    plant(tree / planted, "from mypaisa_agent.wealth import valuation")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, WEALTH_CALLERS_RULE)
    assert not broken(done.stdout, WEALTH_RULE)

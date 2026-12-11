"""The layer contracts bite (MA-270 round 1, R1-d1; lesson 65): a planted import of the registry into the api or core,
of boto3 into a service, and of anything but the domain into the wealth maths (MA-27) breaks its import-linter
contract, and so does an import of the wealth maths from the domain, the ports, the registry or core, and of FastAPI or
Starlette into the registry (MA-27 review, R2-d6), while the tree as it is keeps every contract. Run on a copy of the
package, so the repo is never touched. The wealth maths' standard library is held by an ast walk (R2-f4): import-linter
names what is forbidden, so the walk names what is allowed."""

import ast
import shutil
import subprocess
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[2]
LINT_IMPORTS = shutil.which("lint-imports") or str(BACKEND / ".venv" / "bin" / "lint-imports")

REGISTRY_RULE = "The api and core never import the registry"
BOTO3_RULE = "Services, repositories, domain and core never import boto3"
WEALTH_RULE = "Wealth imports only the domain"
WEALTH_CALLERS_RULE = "Domain, repositories, registry and core never import the wealth maths"
HTTP_RULE = "Only the api layer knows HTTP"
SEED_RULE = "Nothing imports the seed (MA-110)"
SYSTEM_RULE = "The api never acts as the system (MA-110)"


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
def test_the_domain_ports_registry_or_core_importing_the_wealth_maths_breaks_its_rule(tree: Path, planted: str) -> None:
    plant(tree / planted, "from mypaisa_agent.wealth import valuation")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, WEALTH_CALLERS_RULE)
    assert not broken(done.stdout, WEALTH_RULE)


@pytest.mark.parametrize("line", ["import fastapi", "from starlette import status"])
def test_the_registry_importing_fastapi_or_starlette_breaks_the_http_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/registry/keys.py", line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, HTTP_RULE)


# ---------- the seed (MA-110): nothing imports it, it knows no HTTP, and the api never acts as the system ----------


@pytest.mark.parametrize(
    "planted",
    [
        "src/mypaisa_agent/services/records.py",
        "src/mypaisa_agent/api/app.py",
        "src/mypaisa_agent/registry/records.py",
        "src/mypaisa_agent/domain/members.py",
        "src/mypaisa_agent/core/errors.py",
    ],
)
def test_importing_the_seed_breaks_its_rule(tree: Path, planted: str) -> None:
    plant(tree / planted, "import mypaisa_agent.seed")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, SEED_RULE)
    assert not broken(done.stdout, SYSTEM_RULE)


def test_the_api_naming_the_system_actor_breaks_its_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/api/routers/health.py", "from mypaisa_agent.domain.system import SystemActor")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, SYSTEM_RULE)
    assert not broken(done.stdout, SEED_RULE)


def test_the_seed_importing_fastapi_breaks_the_http_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/seed/plan.py", "import fastapi")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, HTTP_RULE)


# ---------- the wealth maths imports only what it is allowed (R2-f4) ----------

WEALTH_ALLOWED = frozenset({"__future__", "collections.abc", "datetime", "decimal", "enum", "typing"})
OURS_ALLOWED = ("mypaisa_agent.domain", "mypaisa_agent.wealth")


def outside_imports(package: Path) -> list[str]:
    """Every import in the modules of `package` that is neither allowed nor ours to allow, as `file:line name`. A
    relative import is refused too: the rules ask for absolute imports, and one cannot be told apart by its name."""
    found: list[str] = []
    files = sorted(package.rglob("*.py"))
    assert files, f"no modules under {package}"  # a walk that read nothing proves nothing
    for file in files:
        for node in ast.walk(ast.parse(file.read_text(), filename=str(file))):
            if isinstance(node, ast.Import):
                names = [a.name for a in node.names]
            elif isinstance(node, ast.ImportFrom):
                names = [("." * node.level) + (node.module or "")]
            else:
                continue
            for name in names:
                ours = any(name == o or name.startswith(f"{o}.") for o in OURS_ALLOWED)
                if name not in WEALTH_ALLOWED and not ours:
                    found.append(f"{file.name}:{node.lineno} {name}")
    return found


def test_the_wealth_maths_imports_only_the_standard_library_it_is_allowed_and_the_domain() -> None:
    assert outside_imports(BACKEND / "src/mypaisa_agent/wealth") == []


@pytest.mark.parametrize(
    "line",
    [
        "import os",
        "from os import path",
        "import collections",
        "from pydantic import BaseModel",
        "from mypaisa_agent.core import errors",
        "from . import valuation",
        "import mypaisa_agent.domainx",
    ],
)
def test_the_wealth_walk_bites_on_a_planted_import(tree: Path, line: str) -> None:
    wealth = tree / "src/mypaisa_agent/wealth"
    assert outside_imports(wealth) == []
    plant(wealth / "valuation.py", line)
    assert len(outside_imports(wealth)) == 1

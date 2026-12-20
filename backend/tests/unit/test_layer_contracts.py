"""The layer contracts bite (MA-270 round 1, R1-d1; lesson 65): a planted import of the registry into the api or core,
of boto3 into a service, and of anything but the domain into the wealth maths (MA-27) breaks its import-linter contract,
and so does an import of the wealth maths from the domain, the ports, the registry or core, and of FastAPI or Starlette
into the registry (MA-27 review, R2-d6), while the tree as it is keeps every contract. MA-388's (AC8): in the api only
the composition root, api/container.py, imports the registry; a planted import in a router, the deps, the app or a
schema breaks the rule, the container's keeps it, and a service importing the registry breaks the adapter rule. MA-217's
(AC10): the same holds for Assets' router, schemas and service, each proved by a planted import. Run on a copy of the
package, so the repo is never touched. The wealth maths' standard library is held by an ast walk (R2-f4): import-linter
names what is forbidden, so the walk names what is allowed.

The seed's (MA-110 round 1): an import of the registry, boto3, botocore or a boto3 stub from any module of the seed but
`seed/wiring.py` breaks its contract (R1-d1); the api names neither `SystemActor` nor `Writer`, whatever module they
come through, which an ast walk holds, since the services the api imports re-export them past import-linter (R1-c3);
and "Nothing imports the seed" lists every other top-level package of mypaisa_agent, so a new one cannot escape it
(R1-d3).

The sign-in packages' (MA-109, auth-design §5.5): `identity` imports no layer above it, no AWS, no HTTP and no network,
but may read the domain; nothing imports `handlers`, and that rule too lists every other top-level package; and the
Cognito triggers, `handlers/cognito.py`, import only identity and AWS's SSM client, never FastAPI, Pydantic or another
layer, directly or through identity, while another handler (MA-266's `handlers/api.py`) may wrap the api. Neither
identity nor the triggers imports an HTTP client or a socket: httpx, requests, urllib3 (which botocore installs),
httpcore, h11, websockets, or the standard library's urllib, http, ssl or socket (MA-109 round 1, R1-f6; round 2,
R2-f2). Each is proved by a planted import.

The gateways' (MA-185, auth-design §5.5): `gateways` imports no api, service, registry, seed or handler, and knows no
HTTP framework; only the composition roots import it, `api/container.py` and the handlers, so a service, a port, the
domain, core, the registry, the wealth maths, identity, the seed, the Cognito triggers or any other module of the api
importing it breaks a rule, and that rule too lists every other top-level package. The container may build a gateway
that imports boto3 without breaking the api's AWS rule. The two boto3 stubs the gateways use, Cognito's and STS's, are
named by every rule that names each stub. Each is proved by a planted import.

The kept files' (MA-148, docs/backend/files-design.md §3): three contracts gain one allowed import each, the
container's S3 stub (`mypy_boto3_s3`), and in the seed its composition root, `seed/wiring.py`, building S3's file store
(a gateway, and its stub). Every other module of the seed importing a gateway still breaks the roots rule; the
documents router, schemas and deps importing the registry or boto3 break theirs; the documents service importing the
registry, boto3 or a gateway breaks its. Each is proved by a planted import."""

import ast
import re
import shutil
import subprocess
import tomllib
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[2]
LINT_IMPORTS = shutil.which("lint-imports") or str(BACKEND / ".venv" / "bin" / "lint-imports")

REGISTRY_RULE = "The api and core never import the registry"
ADAPTER_RULE = "The registry is an adapter: domain, services and repositories never import it"
BOTO3_RULE = "Services, repositories, domain and core never import boto3"
WEALTH_RULE = "Wealth imports only the domain"
WEALTH_CALLERS_RULE = "Domain, repositories, registry and core never import the wealth maths"
HTTP_RULE = "Only the api layer knows HTTP"
SEED_RULE = "Nothing imports the seed (MA-110)"
SYSTEM_RULE = "The api never acts as the system (MA-110)"
API_AWS_RULE = "In the api, only api/container.py imports boto3 (MA-388)"
WIRING_RULE = "In the seed, only seed/wiring.py imports the registry and boto3 (MA-110)"
IDENTITY_RULE = "Identity is pure: no layer above it, no AWS, no HTTP (MA-109)"
HANDLERS_RULE = "Nothing imports the handlers (MA-109)"
TRIGGERS_RULE = "The Cognito triggers import only identity and AWS's SSM client (MA-109)"
GATEWAYS_RULE = "Gateways never import the api, services, registry, seed or handlers (MA-185)"
ROOTS_RULE = "Only the composition roots import the gateways (MA-185)"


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


@pytest.mark.parametrize(
    ("planted", "line"),
    [
        ("api/routers/wealth.py", "from mypaisa_agent.registry import records"),
        ("api/deps.py", "from mypaisa_agent.registry.client import DynamoTable"),
        ("api/app.py", "import mypaisa_agent.registry.keys"),
        ("api/schemas/wealth.py", "from mypaisa_agent.registry import serde"),
        ("api/routers/assets.py", "from mypaisa_agent.registry import records"),
        ("api/schemas/assets.py", "from mypaisa_agent.registry.records import DynamoRecords"),
        ("api/routers/debts.py", "from mypaisa_agent.registry import records"),
        ("api/schemas/debts.py", "from mypaisa_agent.registry.records import DynamoRecords"),
    ],
)
def test_only_the_container_imports_the_registry_in_the_api(tree: Path, planted: str, line: str) -> None:
    """MA-388 AC8 (lesson 65): the composition root, api/container.py, is the api's one module that imports the
    registry; the routers, the deps and the app reach it only through the container's adapters."""
    plant(tree / "src/mypaisa_agent" / planted, line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, REGISTRY_RULE)


def test_the_container_importing_the_registry_keeps_the_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/api/container.py", "from mypaisa_agent.registry import keys, serde")
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, REGISTRY_RULE)


def test_the_container_is_the_rules_only_exception() -> None:
    """The exception names the container alone: widening it to the api, or to a glob over it, is caught here."""
    contracts = tomllib.loads((BACKEND / "pyproject.toml").read_text())["tool"]["importlinter"]["contracts"]
    (rule,) = [c for c in contracts if c["name"].startswith(REGISTRY_RULE)]
    assert rule["ignore_imports"] == ["mypaisa_agent.api.container -> mypaisa_agent.registry.**"]
    assert not rule.get("allow_indirect_imports", False)


@pytest.mark.parametrize("planted", ["services/home.py", "services/assets.py", "services/debts.py"])
def test_a_service_importing_the_registry_breaks_the_adapter_rule(tree: Path, planted: str) -> None:
    """MA-388 AC8, MA-217 AC10, MA-447: Home's, Assets' and Debts' services read through the ports, never the
    registry."""
    plant(tree / "src/mypaisa_agent" / planted, "from mypaisa_agent.registry import records")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, ADAPTER_RULE)


def test_core_importing_the_registry_breaks_it_too(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/core/errors.py", "from mypaisa_agent.registry import keys")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, REGISTRY_RULE)


@pytest.mark.parametrize(
    ("planted", "line"),
    [
        ("api/routers/wealth.py", "import boto3"),
        ("api/deps.py", "from botocore.config import Config"),
        ("api/app.py", "from mypy_boto3_dynamodb import DynamoDBClient"),
        ("api/routers/assets.py", "import boto3"),
        ("api/routers/debts.py", "import boto3"),
    ],
)
def test_only_the_container_imports_boto3_in_the_api(tree: Path, planted: str, line: str) -> None:
    """MA-388 (lesson 65): api/container.py makes the api's one AWS client; any other module of the api importing
    boto3, botocore or a boto3 stub breaks the rule."""
    plant(tree / "src/mypaisa_agent" / planted, line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, API_AWS_RULE)


def test_the_container_importing_boto3_keeps_the_api_aws_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/api/container.py", "import botocore.exceptions")
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, API_AWS_RULE)


@pytest.mark.parametrize("planted", ["services/health.py", "services/assets.py", "services/debts.py"])
def test_a_service_importing_boto3_breaks_the_aws_rule(tree: Path, planted: str) -> None:
    plant(tree / "src/mypaisa_agent" / planted, "import boto3")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, BOTO3_RULE)
    assert not broken(done.stdout, REGISTRY_RULE)


@pytest.mark.parametrize(
    ("planted", "line", "rule"),
    [
        ("services/records.py", "import mypy_boto3_cognito_idp", BOTO3_RULE),
        ("core/config.py", "from mypy_boto3_sts import STSClient", BOTO3_RULE),
        ("api/routers/health.py", "from mypy_boto3_cognito_idp import CognitoIdentityProviderClient", API_AWS_RULE),
        ("api/deps.py", "import mypy_boto3_sts", API_AWS_RULE),
        ("wealth/valuation.py", "import mypy_boto3_sts", WEALTH_RULE),
        ("seed/run.py", "import mypy_boto3_cognito_idp", WIRING_RULE),
    ],
)
def test_the_gateways_boto3_stubs_are_held_by_the_aws_rules(tree: Path, planted: str, line: str, rule: str) -> None:
    """MA-185: Cognito's and STS's stubs (boto3-stubs' cognito-idp and sts) are named wherever each stub is."""
    plant(tree / "src/mypaisa_agent" / planted, line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, rule)


@pytest.mark.parametrize("line", ["import mypy_boto3_cognito_idp", "from mypy_boto3_sts import STSClient"])
def test_the_container_importing_the_gateways_stubs_keeps_the_api_aws_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/api/container.py", line)
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, API_AWS_RULE)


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


@pytest.mark.parametrize("planted", ["wealth/loans.py", "wealth/debts.py", "wealth/debt_sheet.py"])
def test_the_debts_maths_importing_its_service_breaks_the_wealth_rule(tree: Path, planted: str) -> None:
    """MA-447: Debts' schedule and composers import only the domain (and the wealth maths), like Assets'."""
    plant(
        tree / "src/mypaisa_agent" / planted,
        "from mypaisa_agent.services import debts\nfrom mypaisa_agent.core import errors",
    )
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


@pytest.mark.parametrize(
    ("planted", "line"),
    [
        ("src/mypaisa_agent/seed/plan.py", "from mypaisa_agent.registry import keys"),
        ("src/mypaisa_agent/seed/run.py", "import mypaisa_agent.registry.records"),
        ("src/mypaisa_agent/seed/guards.py", "import boto3"),
        ("src/mypaisa_agent/seed/cli.py", "from botocore.exceptions import ClientError"),
        ("src/mypaisa_agent/seed/figures.py", "import mypy_boto3_dynamodb"),
        ("src/mypaisa_agent/seed/catalogue.py", "import mypy_boto3_s3"),
        ("src/mypaisa_agent/seed/__init__.py", "import boto3"),
    ],
)
def test_the_seed_importing_the_registry_or_aws_outside_its_wiring_breaks_its_rule(
    tree: Path, planted: str, line: str
) -> None:
    """MA-110 R1-d1: only seed/wiring.py, the seed's composition root, imports the registry and AWS's SDK."""
    plant(tree / planted, line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, WIRING_RULE)
    assert not broken(done.stdout, SEED_RULE)


@pytest.mark.parametrize(
    "line", ["from mypaisa_agent.registry import keys", "import botocore.session", "import mypy_boto3_dynamodb"]
)
def test_the_seeds_wiring_importing_the_registry_or_aws_keeps_the_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/seed/wiring.py", line)
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, WIRING_RULE)


# ---------- the api never names the system (R1-c3) ----------

SYSTEM_NAMES = frozenset({"SystemActor", "Writer"})


def _named(node: ast.AST) -> list[str]:
    """The system's names a node holds: a name, an attribute, an imported name (with or without `as`), or a string
    that reads as an expression naming one (an annotation in quotes, `getattr`'s second argument)."""
    match node:
        case ast.Name(id=name) | ast.Attribute(attr=name) if name in SYSTEM_NAMES:
            return [name]
        case ast.alias(name=name) if name.rsplit(".", 1)[-1] in SYSTEM_NAMES:
            return [name.rsplit(".", 1)[-1]]
        case ast.Constant(value=str(text)) if re.search(r"\b(SystemActor|Writer)\b", text):
            try:
                inner = ast.parse(text.strip(), mode="eval")
            except SyntaxError:
                return []
            return [name for sub in ast.walk(inner) for name in _named(sub)]
        case _:
            return []


def system_names(package: Path) -> list[str]:
    """Every place a module of `package` names `SystemActor` or `Writer`, as `file:line name`, whatever module the
    name comes through: `domain.system`, the services that re-export it, or any other."""
    found: list[str] = []
    files = sorted(package.rglob("*.py"))
    assert files, f"no modules under {package}"  # a walk that read nothing proves nothing
    for file in files:
        for node in ast.walk(ast.parse(file.read_text(), filename=str(file))):
            line = getattr(node, "lineno", 0)
            found += [f"{file.relative_to(package)}:{line} {name}" for name in _named(node)]
    return found


def test_the_api_names_neither_the_system_actor_nor_a_writer() -> None:
    assert system_names(BACKEND / "src/mypaisa_agent/api") == []


@pytest.mark.parametrize(
    "line",
    [
        "from mypaisa_agent.services.records import SystemActor",
        "from mypaisa_agent.services.records import Writer as Who",
        "from mypaisa_agent.domain.system import SystemActor",
        "import mypaisa_agent.services.records as r; r.SystemActor",
        "from mypaisa_agent.services import records; WHO = records.Writer",
        "who: 'SystemActor | None' = None",
        "getattr(object, 'SystemActor')",
    ],
)
def test_the_api_naming_the_system_through_any_module_is_caught(tree: Path, line: str) -> None:
    """R1-c3: the api imports the services, which import the actor, so import-linter cannot tell a direct use; the walk
    refuses the names themselves, whichever module they come through."""
    api = tree / "src/mypaisa_agent/api"
    assert system_names(api) == []
    plant(api / "routers/health.py", line)
    assert len(system_names(api)) == 1


@pytest.mark.parametrize(
    "line",
    [
        "class NotAWriterError(Exception): ...",
        "WRITERS = 'Writer of the week'",
        "from mypaisa_agent.services.records import RecordWriteService",
    ],
)
def test_the_walk_lets_other_names_by(tree: Path, line: str) -> None:
    api = tree / "src/mypaisa_agent/api"
    plant(api / "routers/health.py", line)
    assert system_names(api) == []


# ---------- "Nothing imports the seed" names every other top-level package (R1-d3) ----------


def top_level(package: Path) -> set[str]:
    """Every top-level package or module of `package`, as a dotted name: a folder holding Python, or a module."""
    found = {
        f"{package.name}.{p.name}"
        for p in package.iterdir()
        if p.is_dir() and p.name != "__pycache__" and any(p.rglob("*.py"))
    }
    found |= {f"{package.name}.{p.stem}" for p in package.glob("*.py") if p.name != "__init__.py"}
    assert found, f"nothing under {package}"  # a listing that read nothing proves nothing
    return found


def rule_gaps(tree: Path, name: str, held: frozenset[str]) -> set[str]:
    """What the sources of the rule `name` and the package's top level do not share: empty while every package but
    those `held` (the ones it lets import, the held package among them) is held to it, and nothing else is."""
    contracts = tomllib.loads((tree / "pyproject.toml").read_text())["tool"]["importlinter"]["contracts"]
    (rule,) = [c for c in contracts if c["name"] == name]
    sources = set(rule["source_modules"])
    return sources ^ (top_level(tree / "src/mypaisa_agent") - held)


# Each rule that says nothing imports a package: its name, and the packages it leaves out of its sources: the one it
# holds apart, and for the gateways the handlers too, a composition root (MA-110 R1-d3; MA-109; MA-185).
NOTHING_IMPORTS = [
    (SEED_RULE, frozenset({"mypaisa_agent.seed"})),
    (HANDLERS_RULE, frozenset({"mypaisa_agent.handlers"})),
    (ROOTS_RULE, frozenset({"mypaisa_agent.gateways", "mypaisa_agent.handlers"})),
]


@pytest.mark.parametrize(("rule", "held"), NOTHING_IMPORTS)
def test_nothing_imports_rules_name_every_other_top_level_package(tree: Path, rule: str, held: frozenset[str]) -> None:
    assert rule_gaps(tree, rule, held) == set()


@pytest.mark.parametrize(("rule", "held"), NOTHING_IMPORTS)
@pytest.mark.parametrize("new", ["workers/__init__.py", "workers/ingest/__init__.py", "jobs.py"])
def test_a_new_top_level_package_left_out_of_a_nothing_imports_rule_is_caught(
    tree: Path, rule: str, held: frozenset[str], new: str
) -> None:
    made = tree / "src/mypaisa_agent" / new
    assert not (tree / "src/mypaisa_agent" / new.split("/", maxsplit=1)[0]).exists()  # a package that is truly new
    made.parent.mkdir(parents=True, exist_ok=True)
    made.write_text('"""A new package."""\n')
    gap = next(iter(rule_gaps(tree, rule, held)))
    assert rule_gaps(tree, rule, held) == {gap}
    assert gap == f"mypaisa_agent.{new.split('/', maxsplit=1)[0].removesuffix('.py')}"


# ---------- the sign-in packages (MA-109): identity is pure, nothing imports the handlers, the triggers stay light ----


# One planted import per entry of the identity rule's forbidden list (R3-f3): a misspelled entry fails its case, and
# `test_every_forbidden_entry_has_a_planted_case` fails while an entry has none.
IDENTITY_PLANTED = [
    "from mypaisa_agent.api import app",
    "from mypaisa_agent.services import health",
    "from mypaisa_agent.repositories import records",
    "from mypaisa_agent.registry import keys",
    "from mypaisa_agent.core import errors",
    "import mypaisa_agent.seed",
    "import mypaisa_agent.handlers",
    "from mypaisa_agent.wealth import valuation",
    "import mypaisa_agent.gateways",
    "import boto3",
    "from botocore.config import Config",
    "import mypy_boto3_ssm",
    "import mypy_boto3_cognito_idp",
    "from mypy_boto3_sts import STSClient",
    "import mypy_boto3_dynamodb",
    "from mypy_boto3_events import EventBridgeClient",
    "import mypy_boto3_s3",
    "from mypy_boto3_sns import SNSClient",
    "import mypy_boto3_sqs",
    "from mypy_boto3_stepfunctions import SFNClient",
    "import fastapi",
    "from starlette import status",
    "import mangum",
    "import uvicorn",
    "import httpx",
    "import requests",
    "import urllib.request",
    "from urllib import parse",
    "import http.client",
    "from http import cookies",
    "import ssl",
    "import socket",
    "import urllib3",
    "from urllib3.poolmanager import PoolManager",
    "import httpcore",
    "import h11",
    "import websockets",
    "import anthropic",
]


@pytest.mark.parametrize("line", IDENTITY_PLANTED)
def test_identity_importing_a_layer_above_aws_http_or_the_network_breaks_its_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/identity/broker.py", line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, IDENTITY_RULE)


def test_identity_reading_the_domain_keeps_its_rule(tree: Path) -> None:
    """auth-design §5.5: identity may import the domain (Google's checks with MA-185 will), in a module the triggers
    do not import."""
    (tree / "src/mypaisa_agent/identity/checks.py").write_text(
        '"""A check."""\n\nfrom mypaisa_agent.domain import money\n'
    )
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, IDENTITY_RULE)


@pytest.mark.parametrize(
    "planted",
    [
        "api/app.py",
        "services/records.py",
        "repositories/records.py",
        "registry/records.py",
        "domain/members.py",
        "wealth/valuation.py",
        "core/errors.py",
        "identity/broker.py",
        "seed/plan.py",
    ],
)
def test_importing_the_handlers_breaks_their_rule(tree: Path, planted: str) -> None:
    plant(tree / "src/mypaisa_agent" / planted, "import mypaisa_agent.handlers.cognito")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, HANDLERS_RULE)


# One planted import per entry of the triggers' rule's forbidden list (R3-f3), as IDENTITY_PLANTED is for identity's.
TRIGGERS_PLANTED = [
    "import fastapi",
    "from starlette import status",
    "import mangum",
    "import uvicorn",
    "import pydantic",
    "import pydantic_settings",
    "import anthropic",
    "from mypaisa_agent.api import app",
    "from mypaisa_agent.services import health",
    "from mypaisa_agent.repositories import records",
    "from mypaisa_agent.registry import keys",
    "from mypaisa_agent.domain import members",
    "from mypaisa_agent.core.config import Settings",
    "from mypaisa_agent.wealth import valuation",
    "import mypaisa_agent.seed",
    "import mypaisa_agent.gateways",
    "import httpx",
    "import requests",
    "import urllib.request",
    "from urllib import parse",
    "import http.client",
    "from http import cookies",
    "import ssl",
    "import socket",
    "import urllib3",
    "from urllib3.poolmanager import PoolManager",
    "import httpcore",
    "import h11",
    "import websockets",
]


@pytest.mark.parametrize("line", TRIGGERS_PLANTED)
def test_the_cognito_triggers_importing_fastapi_pydantic_a_layer_or_http_breaks_their_rule(
    tree: Path, line: str
) -> None:
    plant(tree / "src/mypaisa_agent/handlers/cognito.py", line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, TRIGGERS_RULE)


def test_the_triggers_rule_follows_an_import_through_identity(tree: Path) -> None:
    """The domain is identity's to import, but not through the module the triggers load: Pydantic would come too."""
    plant(tree / "src/mypaisa_agent/identity/broker.py", "from mypaisa_agent.domain import money")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, TRIGGERS_RULE)
    assert not broken(done.stdout, IDENTITY_RULE)


@pytest.mark.parametrize(
    "line",
    ["from mypaisa_agent.identity import broker", "import botocore.exceptions", "from mypy_boto3_ssm import SSMClient"],
)
def test_the_cognito_triggers_reading_identity_and_ssm_keep_their_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/handlers/cognito.py", line)
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, TRIGGERS_RULE)


def test_another_handler_may_wrap_the_api(tree: Path) -> None:
    """MA-266's handlers/api.py puts Mangum over the app: the triggers' rule is the Cognito module's alone."""
    made = tree / "src/mypaisa_agent/handlers/api.py"
    made.write_text('"""The api on Lambda."""\n\nimport mangum\n\nfrom mypaisa_agent.api import app\n')
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, TRIGGERS_RULE)
    assert not broken(done.stdout, HANDLERS_RULE)


def test_the_triggers_rule_has_no_exception() -> None:
    """Its source is the Cognito module alone, no import ignored and no indirect one allowed: a widening is caught."""
    contracts = tomllib.loads((BACKEND / "pyproject.toml").read_text())["tool"]["importlinter"]["contracts"]
    (rule,) = [c for c in contracts if c["name"] == TRIGGERS_RULE]
    assert rule["source_modules"] == ["mypaisa_agent.handlers.cognito"]
    assert "ignore_imports" not in rule
    assert not rule.get("allow_indirect_imports", False)
    for name in (IDENTITY_RULE, HANDLERS_RULE):
        (other,) = [c for c in contracts if c["name"] == name]
        assert "ignore_imports" not in other
        assert not other.get("allow_indirect_imports", False)


def planted_modules(lines: list[str]) -> set[str]:
    """The modules the planted lines import, as import-linter records them: `import a.b` names `a.b`, and `from a.b
    import c` names `a.b`."""
    found: set[str] = set()
    for line in lines:
        for node in ast.walk(ast.parse(line)):
            if isinstance(node, ast.Import):
                found |= {a.name for a in node.names}
            elif isinstance(node, ast.ImportFrom) and node.module:
                found.add(node.module)
    assert found, "no imports in the planted lines"  # a walk that read nothing proves nothing
    return found


def unplanted(forbidden: list[str], lines: list[str]) -> list[str]:
    """Each forbidden module no planted line imports, itself or a submodule of it (`pydantic` does not cover
    `pydantic_settings`)."""
    planted = planted_modules(lines)
    return [f for f in forbidden if not any(m == f or m.startswith(f"{f}.") for m in planted)]


# Each rule whose forbidden list must have a planted import per entry (R3-f3): its name, and its planted lines.
PLANTED_PER_ENTRY = [(IDENTITY_RULE, IDENTITY_PLANTED), (TRIGGERS_RULE, TRIGGERS_PLANTED)]


@pytest.mark.parametrize(("rule", "lines"), PLANTED_PER_ENTRY)
def test_every_forbidden_entry_has_a_planted_case(rule: str, lines: list[str]) -> None:
    """R3-f3: a new entry in identity's or the triggers' forbidden list fails here until its planted import is added,
    so no entry, misspelled or not, goes unproved."""
    contracts = tomllib.loads((BACKEND / "pyproject.toml").read_text())["tool"]["importlinter"]["contracts"]
    (contract,) = [c for c in contracts if c["name"] == rule]
    assert contract["forbidden_modules"], f"{rule} forbids nothing"
    assert unplanted(contract["forbidden_modules"], lines) == []


@pytest.mark.parametrize(("rule", "lines"), PLANTED_PER_ENTRY)
@pytest.mark.parametrize("new", ["mypy_boto3_lambda", "mypaisa_agent.workers", "pydantic_core"])
def test_a_forbidden_entry_with_no_planted_case_is_caught(rule: str, lines: list[str], new: str) -> None:
    contracts = tomllib.loads((BACKEND / "pyproject.toml").read_text())["tool"]["importlinter"]["contracts"]
    (contract,) = [c for c in contracts if c["name"] == rule]
    assert unplanted([*contract["forbidden_modules"], new], lines) == [new]


def test_a_case_for_a_shorter_name_does_not_cover_a_longer_one() -> None:
    """`import pydantic` proves `pydantic`, never `pydantic_settings`: the triggers' cases without it are caught."""
    lines = [line for line in TRIGGERS_PLANTED if line != "import pydantic_settings"]
    assert unplanted(["pydantic", "pydantic_settings"], lines) == ["pydantic_settings"]


# ---------- the gateways (MA-185): adapters, imported only by the composition roots ----------

GATEWAY = '"""A gateway."""\n\nimport boto3\nfrom mypy_boto3_cognito_idp import CognitoIdentityProviderClient\n'


def make_gateway(tree: Path, body: str = GATEWAY) -> None:
    """A gateway module in the copy, as lane 8's `gateways/cognito.py` will be: it imports boto3 and Cognito's stub."""
    (tree / "src/mypaisa_agent/gateways/cognito.py").write_text(body)


@pytest.mark.parametrize(
    "line",
    [
        "from mypaisa_agent.api import app",
        "from mypaisa_agent.services import records",
        "from mypaisa_agent.registry import keys",
        "import mypaisa_agent.seed",
        "import mypaisa_agent.handlers",
    ],
)
def test_a_gateway_importing_the_api_services_registry_seed_or_handlers_breaks_its_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/gateways/__init__.py", line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, GATEWAYS_RULE)


@pytest.mark.parametrize("line", ["import fastapi", "from starlette import status"])
def test_a_gateway_importing_fastapi_or_starlette_breaks_the_http_rule(tree: Path, line: str) -> None:
    plant(tree / "src/mypaisa_agent/gateways/__init__.py", line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, HTTP_RULE)


def test_a_gateway_reading_the_domain_ports_core_and_boto3_keeps_every_rule(tree: Path) -> None:
    """auth-design §5.5: a gateway may import the domain, the ports, core, boto3, its stubs and identity's checks."""
    make_gateway(
        tree,
        GATEWAY
        + "import botocore.exceptions\nimport mypy_boto3_sts\nimport mypy_boto3_ssm\n"
        + "from mypaisa_agent.core import errors\nfrom mypaisa_agent.domain import identity\n"
        + "from mypaisa_agent.repositories import records\nfrom mypaisa_agent.identity import broker\n",
    )
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert "0 broken" in done.stdout


@pytest.mark.parametrize(
    "planted",
    [
        "services/records.py",
        "repositories/records.py",
        "registry/records.py",
        "domain/members.py",
        "wealth/valuation.py",
        "core/errors.py",
        "identity/__init__.py",
        "seed/keep.py",
        "seed/cli.py",
        "services/documents.py",
        "repositories/documents.py",
        "registry/documents.py",
        "domain/documents.py",
        "api/routers/documents.py",
        "api/schemas/documents.py",
        "api/routers/health.py",
        "api/deps.py",
        "api/app.py",
        "api/schemas/wealth.py",
    ],
)
def test_importing_a_gateway_outside_the_composition_roots_breaks_the_roots_rule(tree: Path, planted: str) -> None:
    """auth-design §5.5: the services call the ports in repositories/identity.py, never a gateway; in the api only the
    container builds one."""
    make_gateway(tree)
    plant(tree / "src/mypaisa_agent" / planted, "from mypaisa_agent.gateways import cognito")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, ROOTS_RULE)


def test_the_cognito_triggers_importing_a_gateway_breaks_their_rule(tree: Path) -> None:
    make_gateway(tree)
    plant(tree / "src/mypaisa_agent/handlers/cognito.py", "from mypaisa_agent.gateways import cognito")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, TRIGGERS_RULE)
    assert not broken(done.stdout, ROOTS_RULE)


def test_the_container_building_a_gateway_over_boto3_keeps_every_rule(tree: Path) -> None:
    """The container is the api's composition root: it may import a gateway that imports boto3, and neither the roots
    rule nor the api's AWS rule breaks."""
    make_gateway(tree)
    plant(tree / "src/mypaisa_agent/api/container.py", "from mypaisa_agent.gateways import cognito")
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, ROOTS_RULE)
    assert not broken(done.stdout, API_AWS_RULE)


def test_a_router_reaching_boto3_through_a_gateway_breaks_the_api_aws_rule_too(tree: Path) -> None:
    make_gateway(tree)
    plant(tree / "src/mypaisa_agent/api/routers/health.py", "from mypaisa_agent.gateways import cognito")
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, ROOTS_RULE)
    assert broken(done.stdout, API_AWS_RULE)


def test_a_handler_may_import_a_gateway(tree: Path) -> None:
    """auth-design §5.5: a handler that wraps the api (MA-266's handlers/api.py) is a composition root too."""
    make_gateway(tree)
    (tree / "src/mypaisa_agent/handlers/api.py").write_text(
        '"""The api on Lambda."""\n\nfrom mypaisa_agent.gateways import cognito\n'
    )
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, ROOTS_RULE)


def test_the_roots_rules_only_exception_is_the_container() -> None:
    """The exceptions name the container and, since MA-148, the seed's wiring alone; no indirect import is allowed,
    and the gateways' own rule has none: a widening is caught here."""
    contracts = tomllib.loads((BACKEND / "pyproject.toml").read_text())["tool"]["importlinter"]["contracts"]
    (roots,) = [c for c in contracts if c["name"] == ROOTS_RULE]
    assert roots["ignore_imports"] == [
        "mypaisa_agent.api.container -> mypaisa_agent.gateways.**",
        "mypaisa_agent.seed.wiring -> mypaisa_agent.gateways.**",
    ]
    assert not roots.get("allow_indirect_imports", False)
    (gateways,) = [c for c in contracts if c["name"] == GATEWAYS_RULE]
    assert "ignore_imports" not in gateways
    assert not gateways.get("allow_indirect_imports", False)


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


# ---------- the kept files (MA-148) ----------


def test_the_seeds_wiring_building_s3s_file_store_keeps_every_rule(tree: Path) -> None:
    """MA-148: the seed's composition root builds S3's file store for the seed's keep, with its stub."""
    plant(tree / "src/mypaisa_agent/seed/wiring.py", "from mypaisa_agent.gateways import s3, ssm\nimport mypy_boto3_s3")
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, ROOTS_RULE)
    assert not broken(done.stdout, WIRING_RULE)


def test_the_container_importing_s3s_stub_keeps_the_api_aws_rule(tree: Path) -> None:
    plant(tree / "src/mypaisa_agent/api/container.py", "from mypy_boto3_s3 import S3Client")
    done = lint(tree)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not broken(done.stdout, API_AWS_RULE)


@pytest.mark.parametrize(
    ("planted", "line", "rule"),
    [
        ("api/routers/documents.py", "from mypaisa_agent.registry import documents", REGISTRY_RULE),
        ("api/schemas/documents.py", "from mypaisa_agent.registry.documents import DynamoDocuments", REGISTRY_RULE),
        ("api/routers/documents.py", "import mypy_boto3_s3", API_AWS_RULE),
        ("api/deps.py", "from mypy_boto3_s3 import S3Client", API_AWS_RULE),
        ("api/routers/documents.py", "from mypaisa_agent.gateways import s3", ROOTS_RULE),
        ("services/documents.py", "from mypaisa_agent.registry import documents", ADAPTER_RULE),
        ("services/documents.py", "import mypy_boto3_s3", BOTO3_RULE),
        ("services/documents.py", "from mypaisa_agent.gateways import s3", ROOTS_RULE),
        ("repositories/documents.py", "import boto3", BOTO3_RULE),
        ("domain/documents.py", "import boto3", BOTO3_RULE),
        ("seed/keep.py", "import mypy_boto3_s3", WIRING_RULE),
        ("seed/keep.py", "from mypaisa_agent.gateways import s3", ROOTS_RULE),
        ("gateways/s3.py", "from mypaisa_agent.services import documents", GATEWAYS_RULE),
        ("gateways/s3.py", "from mypaisa_agent.registry import documents", GATEWAYS_RULE),
        ("wealth/asset_sheet.py", "from mypaisa_agent.repositories import documents", WEALTH_RULE),
        ("registry/documents.py", "from mypaisa_agent.api import deps", "The registry never imports the api or"),
    ],
)
def test_the_kept_files_modules_keep_their_layers(tree: Path, planted: str, line: str, rule: str) -> None:
    """MA-148: each new module is held by the rules its layer keeps, each proved by a planted import."""
    plant(tree / "src/mypaisa_agent" / planted, line)
    done = lint(tree)
    assert done.returncode == 1
    assert broken(done.stdout, rule)

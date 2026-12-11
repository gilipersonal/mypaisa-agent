"""MA-110: scripts/seed.sh's refusals bite (lessons 12 and 49 of the review checklist). Each run puts a fake `docker`,
`uv` and `git` first on a PATH: they log their arguments (uv its environment too), docker's `ps` lists the owner's
database as up, or not, or fails, and git's `diff --quiet` says the file is as committed, or not. Nothing reaches the
real Docker, uv, git or AWS: a `dev` run here ends at the fake uv. The owner's own load (MYPAISA_SEED_FILE from an
interactive terminal outside Claude Code) is his alone and is not run here; only its refusals are."""

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]
SEED = REPO / "scripts/seed.sh"
V5 = REPO / "docs/design/figures/household-v5.json"
BASH = shutil.which("bash") or "/bin/bash"
OWNER_VOLUME = "mypaisa-local-ddb-owner"
LOOPBACK = "http://127.0.0.1:8000"

FAKE_DOCKER = """#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  ps)
    [ "$FAKE_PS" = fail ] && { echo "Cannot connect to the Docker daemon" >&2; exit 1; }
    [ "$FAKE_PS" = owner ] && echo "container 0123456789ab"
    exit 0 ;;
esac
exit 0
"""
FAKE_UV = """#!/bin/sh
printf 'uv %s\\n' "$*" >> "$FAKE_LOG"
printf 'env environment=%s entry=%s endpoint=%s file=%s\\n' "${MYPAISA_ENVIRONMENT-unset}" \
  "${MYPAISA_SEED_ENTRY-unset}" "${MYPAISA_DYNAMODB_ENDPOINT-unset}" "${MYPAISA_SEED_FILE-unset}" >> "$FAKE_LOG"
exit 0
"""
FAKE_GIT = """#!/bin/sh
printf 'git %s\\n' "$*" >> "$FAKE_LOG"
exit "${FAKE_GIT_DIFF:-0}"
"""


@dataclass
class Fakes:
    bin: Path
    log: Path

    def run(self, *args: str, ps: str = "none", git_diff: str = "0", **env: str) -> subprocess.CompletedProcess[str]:
        self.log.write_text("", encoding="utf-8")
        environ = {
            "PATH": f"{self.bin}:/usr/bin:/bin",
            "HOME": str(self.bin.parent),
            "FAKE_LOG": str(self.log),
            "FAKE_PS": ps,
            "FAKE_GIT_DIFF": git_diff,
            **env,
        }
        return subprocess.run(  # noqa: S603 - the repo's own script, fixed arguments
            [BASH, str(SEED), *args],
            env=environ,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
            stdin=subprocess.DEVNULL,
        )

    def calls(self) -> list[str]:
        return self.log.read_text(encoding="utf-8").splitlines()

    def ran_the_seed(self) -> bool:
        return any(c.startswith("uv ") for c in self.calls())


@pytest.fixture
def fakes(tmp_path: Path) -> Fakes:
    fake_bin = tmp_path / "bin"
    fake_bin.mkdir()
    for name, body in (("docker", FAKE_DOCKER), ("uv", FAKE_UV), ("git", FAKE_GIT)):
        path = fake_bin / name
        path.write_text(body, encoding="utf-8")
        path.chmod(0o755)
    path = f"{fake_bin}:/usr/bin:/bin"
    for name in ("docker", "uv", "git"):
        assert shutil.which(name, path=path) == str(fake_bin / name), f"the real {name} must be out of reach"
    return Fakes(bin=fake_bin, log=tmp_path / "calls.log")


def asked_for_the_owners_volume(fakes: Fakes) -> bool:
    return f"docker ps --filter volume={OWNER_VOLUME} --format container {{{{.ID}}}}" in fakes.calls()


@pytest.mark.parametrize("args", [(), ("prod",), ("staging",), ("local", "extra"), ("--target", "local")])
def test_anything_but_local_or_dev_is_a_usage_error(fakes: Fakes, args: tuple[str, ...]) -> None:
    """MA-110 AC3: prod is no target of seed.sh; nor is anything else but local and dev."""
    done = fakes.run(*args, MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert done.returncode == 2
    assert "scripts/seed.sh local" in done.stderr
    assert fakes.calls() == []


def test_local_needs_dynamodb_locals_endpoint(fakes: Fakes) -> None:
    done = fakes.run("local")
    assert done.returncode == 2
    assert "local needs MYPAISA_DYNAMODB_ENDPOINT" in done.stderr
    assert fakes.calls() == []


def test_local_refuses_while_the_owners_database_is_up(fakes: Fakes) -> None:
    done = fakes.run("local", ps="owner", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert done.returncode == 2
    assert "the owner's own database is up" in done.stderr
    assert asked_for_the_owners_volume(fakes)
    assert not fakes.ran_the_seed()


def test_local_fails_closed_when_docker_ps_fails(fakes: Fakes) -> None:
    done = fakes.run("local", ps="fail", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert done.returncode == 2
    assert "docker ps failed" in done.stderr
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize("mark", ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"])
def test_the_owners_file_is_refused_under_claude_code(fakes: Fakes, tmp_path: Path, mark: str) -> None:
    """MA-110 AC3: the owner's figures are his alone: refused inside Claude Code and its agents, before anything."""
    owner = tmp_path / "made-up-owner.json"
    owner.write_text("{}", encoding="utf-8")
    env = {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK, "MYPAISA_SEED_FILE": str(owner), mark: "1"}
    done = fakes.run("local", ps="owner", **env)
    assert done.returncode == 2
    assert "refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


def test_the_owners_file_is_refused_with_no_terminal(fakes: Fakes, tmp_path: Path) -> None:
    owner = tmp_path / "made-up-owner.json"
    owner.write_text("{}", encoding="utf-8")
    done = fakes.run("local", ps="owner", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, MYPAISA_SEED_FILE=str(owner))
    assert done.returncode == 2
    assert "only from an interactive terminal" in done.stderr
    assert fakes.calls() == []


def test_local_hands_household_v5_to_the_seed_as_local_through_seed_sh(fakes: Fakes) -> None:
    done = fakes.run("local", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, CLAUDECODE="1")
    assert done.returncode == 0, done.stderr
    assert asked_for_the_owners_volume(fakes)
    seeded = [c for c in fakes.calls() if c.startswith(("uv ", "env "))]
    assert seeded == [
        f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target local --file {V5}",
        f"env environment=local entry=seed.sh endpoint={LOOPBACK} file=unset",
    ]


@pytest.mark.parametrize(
    ("env", "says"),
    [
        ({"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "unset MYPAISA_DYNAMODB_ENDPOINT"),
        ({"MYPAISA_SEED_FILE": "/made-up.json"}, "unset MYPAISA_SEED_FILE"),
        ({"MYPAISA_SEED_FILE": ""}, "unset MYPAISA_SEED_FILE"),
    ],
)
def test_dev_refuses_an_endpoint_or_any_other_file(fakes: Fakes, env: dict[str, str], says: str) -> None:
    """MA-110 AC3: dev is AWS's own DynamoDB and household-v5 alone; the owner's figures never reach it."""
    done = fakes.run("dev", **env)
    assert done.returncode == 2
    assert says in done.stderr
    assert not fakes.ran_the_seed()


def test_dev_refuses_a_household_v5_that_differs_from_head(fakes: Fakes) -> None:
    done = fakes.run("dev", git_diff="1")
    assert done.returncode == 2
    assert "not as committed" in done.stderr
    assert f"git -C {REPO} diff --quiet HEAD -- docs/design/figures/household-v5.json" in fakes.calls()
    assert not fakes.ran_the_seed()


def test_dev_hands_the_committed_household_v5_to_the_seed_as_dev(fakes: Fakes) -> None:
    """Arun's answer A3: dev is built and tested, and nothing runs against AWS: the uv here is a fake."""
    done = fakes.run("dev")
    assert done.returncode == 0, done.stderr
    assert [c for c in fakes.calls() if c.startswith(("uv ", "env "))] == [
        f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target dev --file {V5}",
        "env environment=dev entry=seed.sh endpoint=unset file=unset",
    ]
    assert not any(c.startswith("docker") for c in fakes.calls()), "dev never asks the laptop's Docker"

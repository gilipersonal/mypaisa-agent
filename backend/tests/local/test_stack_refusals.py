"""stack.sh's and the backend gate's refusals bite (MA-387; lessons 12 and 49 of the review checklist). Each run puts a
fake `docker` and a fake `uv` first on a PATH that holds no real ones: they log their arguments, and the fake docker's
`ps` lists the owner's database as up, or not, or fails, as the case asks. Every run keeps CLAUDECODE set, as an agent's
does: no case here works around the --owner refusal, and nothing reaches the real Docker."""

import os
import re
import shutil
import socket
import subprocess
from dataclasses import dataclass
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]
STACK = REPO / "scripts/local/stack.sh"
GATE = REPO / "scripts/backend_gates.sh"
BASH = shutil.which("bash") or "/bin/bash"
OWNER_VOLUME = "mypaisa-local-ddb-owner"

FAKE_DOCKER = """#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  ps)
    [ "$FAKE_PS" = fail ] && { echo "Cannot connect to the Docker daemon" >&2; exit 1; }
    [ "$FAKE_PS" = owner ] && echo "container 0123456789ab"
    exit 0 ;;
  volume)
    [ -n "$FAKE_VOLUME_RM" ] && { echo "Error response from daemon: $FAKE_VOLUME_RM" >&2; exit 1; }
    exit 0 ;;
esac
exit 0
"""
FAKE_UV = """#!/bin/sh
printf 'uv %s\\n' "$*" >> "$FAKE_LOG"
exit 0
"""


@dataclass
class Fakes:
    bin: Path
    log: Path

    def run(self, script: Path, *args: str, ps: str = "none", volume_rm: str = "") -> subprocess.CompletedProcess[str]:
        self.log.write_text("", encoding="utf-8")
        env = {
            "PATH": f"{self.bin}:/usr/bin:/bin",
            "HOME": str(self.bin.parent),
            "CLAUDECODE": "1",
            "FAKE_LOG": str(self.log),
            "FAKE_PS": ps,
            "FAKE_VOLUME_RM": volume_rm,
        }
        return subprocess.run(  # noqa: S603 - the repo's own scripts, fixed arguments
            [BASH, str(script), *args],
            env=env,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
            stdin=subprocess.DEVNULL,
        )

    def calls(self) -> list[str]:
        return self.log.read_text(encoding="utf-8").splitlines()

    def composed(self) -> list[str]:
        return [c for c in self.calls() if c.startswith("docker compose")]


@pytest.fixture
def fakes(tmp_path: Path) -> Fakes:
    fake_bin = tmp_path / "bin"
    fake_bin.mkdir()
    for name, body in (("docker", FAKE_DOCKER), ("uv", FAKE_UV)):
        path = fake_bin / name
        path.write_text(body, encoding="utf-8")
        path.chmod(0o755)
    path = f"{fake_bin}:/usr/bin:/bin"
    assert shutil.which("docker", path=path) == str(fake_bin / "docker"), "the real docker must be out of reach"
    assert shutil.which("uv", path=path) == str(fake_bin / "uv"), "the real uv must be out of reach"
    return Fakes(bin=fake_bin, log=tmp_path / "calls.log")


def asked_for_the_owners_volume(fakes: Fakes) -> bool:
    return f"docker ps --filter volume={OWNER_VOLUME} --format container {{{{.ID}}}}" in fakes.calls()


@pytest.mark.parametrize("action", ["up", "seed", "reset"])
def test_owner_actions_are_refused_under_claude_code_before_any_compose(fakes: Fakes, action: str) -> None:
    done = fakes.run(STACK, action, "--owner", ps="owner")
    assert done.returncode == 2, done.stderr
    assert "refused inside Claude Code" in done.stderr
    assert fakes.composed() == []


def test_check_refuses_while_the_owners_database_is_up(fakes: Fakes) -> None:
    done = fakes.run(STACK, "check", ps="owner")
    assert done.returncode != 0
    assert "the owner's own database is up" in done.stderr
    assert asked_for_the_owners_volume(fakes)
    assert not any(c.startswith("uv ") for c in fakes.calls())


def test_check_goes_on_when_the_owners_database_is_not_up(fakes: Fakes) -> None:
    done = fakes.run(STACK, "check", ps="none")
    assert done.returncode == 0, done.stderr
    assert asked_for_the_owners_volume(fakes)
    assert any(c.startswith("uv run") and c.endswith("stack_check.py") for c in fakes.calls())


def test_check_fails_closed_when_docker_ps_fails(fakes: Fakes) -> None:
    done = fakes.run(STACK, "check", ps="fail")
    assert done.returncode != 0
    assert "docker ps failed" in done.stderr
    assert not any(c.startswith("uv ") for c in fakes.calls())


def test_seeding_the_owners_figures_refuses_unless_his_database_is_up(fakes: Fakes) -> None:
    done = fakes.run(STACK, "seed", "--owner", ps="none")
    assert done.returncode != 0
    assert "the owner's database is not up" in done.stderr
    assert fakes.composed() == []


def test_seeding_household_v5_refuses_while_the_owners_database_is_up(fakes: Fakes) -> None:
    done = fakes.run(STACK, "seed", ps="owner")
    assert done.returncode != 0
    assert "the owner's own database is up" in done.stderr
    assert fakes.composed() == []


def test_seeding_household_v5_reaches_the_seed(fakes: Fakes) -> None:
    """MA-110: stack.sh seed hands household-v5 to scripts/seed.sh local, on DynamoDB Local's loopback address, which
    asks again that the owner's database is not up and runs the seed through uv (a fake here, which only logs)."""
    assert os.access(REPO / "scripts/seed.sh", os.X_OK)
    done = fakes.run(STACK, "seed", ps="none")
    assert done.returncode == 0, done.stderr
    assert "the seed arrives with MA-110" not in done.stderr
    v5 = REPO / "docs/design/figures/household-v5.json"
    seeded = [c for c in fakes.calls() if c.startswith("uv run")]
    assert seeded == [f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target local --file {v5}"], (
        fakes.calls()
    )
    assert fakes.calls().count(f"docker ps --filter volume={OWNER_VOLUME} --format container {{{{.ID}}}}") == 2
    assert fakes.composed() == []


@pytest.mark.parametrize("args", [("typo",), ("--owner", "extra"), ("--Owner",)])
def test_reset_refuses_anything_but_owner(fakes: Fakes, args: tuple[str, ...]) -> None:
    done = fakes.run(STACK, "reset", *args)
    assert done.returncode == 2
    assert "reset takes --owner or nothing" in done.stderr
    assert fakes.calls() == []


def test_reset_says_when_the_volume_could_not_be_removed(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset", volume_rm="remove mypaisa-local-ddb-v5: volume is in use")
    assert done.returncode != 0
    assert "could not empty mypaisa-local-ddb-v5" in done.stderr
    assert "volume is in use" in done.stderr


def test_reset_of_a_volume_never_made_is_no_fault(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset", volume_rm="get mypaisa-local-ddb-v5: no such volume")
    assert done.returncode == 0, done.stderr
    assert "docker volume rm mypaisa-local-ddb-v5" in fakes.calls()


# The backend gate's owner step and its DynamoDB Local step, run through the whole gate with fake tools.


def ddb_answering() -> bool:
    with socket.socket() as probe:
        probe.settimeout(1)
        return probe.connect_ex(("127.0.0.1", 8000)) == 0


def test_the_gate_refuses_while_the_owners_database_is_up(fakes: Fakes) -> None:
    done = fakes.run(GATE, "--offline", ps="owner")
    assert done.returncode != 0
    assert "the owner's own database is up" in done.stderr
    assert asked_for_the_owners_volume(fakes)
    assert fakes.composed() == []
    assert not any(c.startswith("uv run pytest") for c in fakes.calls())


def test_the_gate_fails_closed_when_docker_ps_fails(fakes: Fakes) -> None:
    done = fakes.run(GATE, "--offline", ps="fail")
    assert done.returncode != 0
    assert "docker ps failed" in done.stderr
    assert not any(c.startswith("uv run pytest") for c in fakes.calls())


def run_gate_expecting_its_ddb_step(fakes: Fakes, *, answering: bool) -> None:
    done = fakes.run(GATE, "--offline", ps="none")
    assert done.returncode == 0, done.stderr
    assert any(c.startswith("uv run pytest") for c in fakes.calls())
    composed = fakes.composed()
    if answering:
        assert composed == [], "DynamoDB Local was answering: the gate must neither start nor stop it"
    else:
        assert any(c.endswith("up -d --wait ddb") for c in composed), composed
        assert composed[-1].endswith("stop ddb"), "the gate started ddb, so it stops it on exit"


def test_the_gate_starts_and_stops_ddb_only_when_it_was_not_answering(fakes: Fakes) -> None:
    """Both sides where 127.0.0.1:8000 is free (a listener stands in for an answering ddb); where something already
    answers there, the answering side alone."""
    if ddb_answering():
        run_gate_expecting_its_ddb_step(fakes, answering=True)
        return
    run_gate_expecting_its_ddb_step(fakes, answering=False)
    with socket.socket() as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        listener.bind(("127.0.0.1", 8000))
        listener.listen()
        run_gate_expecting_its_ddb_step(fakes, answering=True)


def test_the_fake_docker_is_the_one_the_scripts_reach(fakes: Fakes) -> None:
    """The fakes come first on the PATH, so a real docker in /usr/bin (as on CI's runners) is never reached, and neither
    script names docker by an absolute path that would skip the PATH."""
    assert shutil.which("docker", path=f"{fakes.bin}:/usr/bin:/bin") == str(fakes.bin / "docker")
    for script in (STACK, GATE):
        text = script.read_text(encoding="utf-8")
        assert re.search(r"/[\w.-]+/docker\b", text) is None, f"{script.name} calls docker by an absolute path"
    fakes.run(STACK, "check", ps="owner")
    assert any(call.startswith("docker ps") for call in fakes.calls()), "the fake docker logged no call"
    assert os.access(STACK, os.X_OK)

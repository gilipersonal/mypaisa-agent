"""stack.sh's and the backend gate's refusals bite (MA-387; lessons 12 and 49 of the review checklist). Each run puts a
fake `docker`, `uv` and `aws` first on a PATH that holds no real ones: they log their arguments, the fake docker's `ps`
lists the owner's database or household-v5's as up, or not, or fails, its `inspect` says the api's sign-in mode, and
the fake aws hands out made-up credentials, as the case asks. Nothing reaches the real Docker, uv or AWS.

Every run keeps CLAUDECODE set, as an agent's does, and no case works around an owner-only refusal: the owner's own
paths of MA-416 and MA-417 (`up --cognito`, `auth`, `claim`) are run only without it on a pseudo-terminal, as
test_seed_sh.py runs the owner's file, against the fakes alone, to prove their own refusals bite. Since MA-417 plain
`up` is stub mode: it refuses beside any AWS credential (named, never shown) and while the owner's database is up, and
hands compose MYPAISA_LOCAL_AUTH=stub."""

import os
import re
import shutil
import socket
import subprocess
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]
STACK = REPO / "scripts/local/stack.sh"
SEED = REPO / "scripts/seed.sh"
GATE = REPO / "scripts/backend_gates.sh"
BASH = shutil.which("bash") or "/bin/bash"
OWNER_VOLUME = "mypaisa-local-ddb-owner"
V5_VOLUME = "mypaisa-local-ddb-v5"


@dataclass(frozen=True)
class Ran:
    returncode: int
    stderr: str


FAKE_DOCKER = """#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  ps)
    [ "$FAKE_PS" = fail ] && { echo "Cannot connect to the Docker daemon" >&2; exit 1; }
    case "$*" in
      *volume=mypaisa-local-ddb-owner*) [ "$FAKE_PS" = owner ] && echo "container 0123456789ab" ;;
      *volume=mypaisa-local-ddb-v5*) [ "$FAKE_V5" = up ] && echo "container 89abcdef0123" ;;
    esac
    exit 0 ;;
  volume)
    [ -n "$FAKE_VOLUME_RM" ] && { echo "Error response from daemon: $FAKE_VOLUME_RM" >&2; exit 1; }
    exit 0 ;;
  inspect)
    [ "$FAKE_API_MODE" = cognito ] && echo cognito
    exit 0 ;;
  compose)
    case "$*" in
      *" ps -q api"*) [ -n "$FAKE_API_ID" ] && echo "$FAKE_API_ID" ;;
      *" up "*)
        printf 'env auth=%s volume=%s key=%s secret=%s token=%s profile=%s\\n' "${MYPAISA_LOCAL_AUTH-unset}" \\
          "${MYPAISA_DB_VOLUME-unset}" "${AWS_ACCESS_KEY_ID:+set}" "${AWS_SECRET_ACCESS_KEY:+set}" \\
          "${AWS_SESSION_TOKEN:+set}" "${AWS_PROFILE:+set}" >> "$FAKE_LOG" ;;
    esac
    exit 0 ;;
esac
exit 0
"""
FAKE_UV = """#!/bin/sh
printf 'uv %s\\n' "$*" >> "$FAKE_LOG"
printf 'uvenv endpoint=%s environment=%s entry=%s\\n' "${MYPAISA_DYNAMODB_ENDPOINT-unset}" \\
  "${MYPAISA_ENVIRONMENT-unset}" "${MYPAISA_SEED_ENTRY-unset}" >> "$FAKE_LOG"
exit 0
"""
# The AWS CLI's `configure export-credentials`, made up: the local api role's three values, or a refusal.
FAKE_AWS = """#!/bin/sh
printf 'aws %s\\n' "$*" >> "$FAKE_LOG"
[ "$FAKE_AWS" = fail ] && { echo "Unable to locate credentials" >&2; exit 255; }
printf 'AWS_ACCESS_KEY_ID=ASIAFAKEFAKEFAKE\\nAWS_SECRET_ACCESS_KEY=madeup/secret+value=\\n'
printf 'AWS_SESSION_TOKEN=madeup-token==\\nAWS_CREDENTIAL_EXPIRATION=2026-12-14T12:00:00+00:00\\n'
"""
CLAIM_SEED = "python -m mypaisa_agent.seed claim"


@dataclass
class Fakes:
    bin: Path
    log: Path

    def environ(self, ps: str, volume_rm: str, extra: Mapping[str, str]) -> dict[str, str]:
        return {
            "PATH": f"{self.bin}:/usr/bin:/bin",
            "HOME": str(self.bin.parent),
            "CLAUDECODE": "1",
            "FAKE_LOG": str(self.log),
            "FAKE_PS": ps,
            "FAKE_VOLUME_RM": volume_rm,
            **extra,
        }

    def run(
        self, script: Path, *args: str, ps: str = "none", volume_rm: str = "", **extra: str
    ) -> subprocess.CompletedProcess[str]:
        self.log.write_text("", encoding="utf-8")
        return subprocess.run(  # noqa: S603 - the repo's own scripts, fixed arguments
            [BASH, str(script), *args],
            env=self.environ(ps, volume_rm, extra),
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
            stdin=subprocess.DEVNULL,
        )

    def run_on_a_terminal(self, script: Path, *args: str, ps: str = "none", typed: str = "", **extra: str) -> Ran:
        """`script` with stdin and stdout on a pseudo-terminal, as the owner's own shell has them, and CLAUDECODE
        unset, against the fakes alone; `typed` is what is typed at it. stderr is a pipe, read whole."""
        self.log.write_text("", encoding="utf-8")
        env = {k: v for k, v in self.environ(ps, "", extra).items() if k != "CLAUDECODE"}
        leader, follower = os.openpty()
        try:
            proc = subprocess.Popen(  # noqa: S603 - the repo's own scripts, fixed arguments
                [BASH, str(script), *args], env=env, stdin=follower, stdout=follower, stderr=subprocess.PIPE, text=True
            )
            os.close(follower)
            follower = -1
            if typed:
                os.write(leader, typed.encode())
            _, err = proc.communicate(timeout=60)
        finally:
            if follower != -1:
                os.close(follower)
            os.close(leader)
        return Ran(proc.returncode, err)

    def calls(self) -> list[str]:
        return self.log.read_text(encoding="utf-8").splitlines()

    def composed(self) -> list[str]:
        return [c for c in self.calls() if c.startswith("docker compose")]


@pytest.fixture
def fakes(tmp_path: Path) -> Fakes:
    fake_bin = tmp_path / "bin"
    fake_bin.mkdir()
    for name, body in (("docker", FAKE_DOCKER), ("uv", FAKE_UV), ("aws", FAKE_AWS)):
        path = fake_bin / name
        path.write_text(body, encoding="utf-8")
        path.chmod(0o755)
    path = f"{fake_bin}:/usr/bin:/bin"
    assert shutil.which("docker", path=path) == str(fake_bin / "docker"), "the real docker must be out of reach"
    assert shutil.which("uv", path=path) == str(fake_bin / "uv"), "the real uv must be out of reach"
    assert shutil.which("aws", path=path) == str(fake_bin / "aws"), "the real aws must be out of reach"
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
    assert "reset takes --owner, --owner --files or nothing" in done.stderr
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


# ---------- MA-417: stub mode, Cognito mode and the owner's hand ----------


def compose_env(fakes: Fakes) -> list[str]:
    return [c for c in fakes.calls() if c.startswith("env ")]


def test_ma417_plain_up_is_stub_mode_on_household_v5_with_no_aws_credential(fakes: Fakes) -> None:
    done = fakes.run(STACK, "up")
    assert done.returncode == 0, done.stderr
    assert compose_env(fakes) == [f"env auth=stub volume={V5_VOLUME} key= secret= token= profile="]
    assert any(c.endswith("up -d --build --wait --wait-timeout 180") for c in fakes.composed())
    assert not any(c.startswith("aws ") for c in fakes.calls())


@pytest.mark.parametrize("name", ["AWS_ACCESS_KEY_ID", "AWS_PROFILE", "AWS_SESSION_TOKEN", "AWS_DEFAULT_PROFILE"])
def test_ma417_stub_up_refuses_beside_an_aws_credential_and_never_shows_it(fakes: Fakes, name: str) -> None:
    done = fakes.run(STACK, "up", **{name: "planted-value-never-shown"})
    assert done.returncode == 2
    assert f"stub mode runs with no AWS credentials: unset {name}" in done.stderr
    assert "planted-value-never-shown" not in done.stdout + done.stderr
    assert fakes.calls() == []


def test_ma417_stub_up_refuses_while_the_owners_database_is_up(fakes: Fakes) -> None:
    done = fakes.run(STACK, "up", ps="owner")
    assert done.returncode != 0
    assert "the owner's own database is up" in done.stderr
    assert asked_for_the_owners_volume(fakes)
    assert fakes.composed() == []


@pytest.mark.parametrize(
    ("args", "says"),
    [
        (("up", "--cognito"), "--cognito is the owner's alone"),
        (("up", "--owner"), "--owner is the owner's alone"),
        (("auth",), "auth is the owner's alone"),
        (("claim", "akash", "--email", "akash@example.com"), "claim is the owner's alone"),
        (("claim", "--owner", "akash"), "claim is the owner's alone"),
    ],
)
def test_ma417_the_owners_modes_and_claims_are_refused_under_claude_code(
    fakes: Fakes, args: tuple[str, ...], says: str
) -> None:
    done = fakes.run(STACK, *args, ps="owner", FAKE_V5="up", FAKE_API_ID="api1", FAKE_API_MODE="cognito")
    assert done.returncode == 2
    assert says in done.stderr
    assert "refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


@pytest.mark.parametrize("args", [("claim", "akash"), ("auth",), ("up", "--cognito")])
def test_ma416_with_no_terminal_the_owners_commands_are_refused(fakes: Fakes, args: tuple[str, ...]) -> None:
    """Outside Claude Code too: a pipe or a job with no terminal is not the owner's hand [S9]."""
    done = fakes.run(STACK, *args, CLAUDECODE="", FAKE_V5="up", FAKE_API_ID="api1", FAKE_API_MODE="cognito")
    assert done.returncode == 2
    assert "interactive terminal" in done.stderr
    assert fakes.composed() == []
    assert not any(c.startswith(("uv ", "aws ")) for c in fakes.calls())


COGNITO_API = {"FAKE_V5": "up", "FAKE_API_ID": "api1", "FAKE_API_MODE": "cognito"}


def test_ma416_a_claim_on_household_v5_in_cognito_mode_reaches_the_seeds_claim(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "claim", "mashu", "--email", "mashu@example.com", **COGNITO_API)
    assert ran.returncode == 0, ran.stderr
    assert [c for c in fakes.calls() if c.startswith("uv")] == [
        f"uv run --directory {REPO}/backend {CLAIM_SEED} --target local --member mashu --email mashu@example.com",
        "uvenv endpoint=http://127.0.0.1:8000 environment=local entry=seed.sh",
    ]


def test_ma416_a_claim_asks_for_the_address_when_it_is_not_given(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "claim", "mashu", typed="mashu@example.com\n", **COGNITO_API)
    assert ran.returncode == 0, ran.stderr
    assert "Their Google address" in ran.stderr
    assert any(c.endswith("--member mashu --email mashu@example.com") for c in fakes.calls())


@pytest.mark.parametrize(
    ("args", "state", "says"),
    [
        (("claim", "mashu"), {**COGNITO_API, "FAKE_API_MODE": "stub"}, "the api is not in Cognito mode"),
        (("claim", "mashu"), {**COGNITO_API, "FAKE_API_ID": ""}, "the api is not in Cognito mode"),
        (("claim", "mashu"), {**COGNITO_API, "FAKE_V5": ""}, "household-v5's database is not up"),
        (("claim", "mashu"), {**COGNITO_API, "FAKE_PS": "owner"}, "the owner's own database is up"),
        (("claim", "--owner", "mashu"), COGNITO_API, "the owner's database is not up"),
        (("claim",), COGNITO_API, "claim takes [--owner] <member-id>"),
        (("claim", "mashu", "mani"), COGNITO_API, "claim takes one member id"),
        (("claim", "mashu", "--emial", "x"), COGNITO_API, "claim takes [--owner] <member-id>"),
    ],
)
def test_ma416_a_claim_is_refused_unless_its_database_is_up_in_cognito_mode(
    fakes: Fakes, args: tuple[str, ...], state: dict[str, str], says: str
) -> None:
    fakes_state = {k: v for k, v in state.items() if k != "FAKE_PS"}
    ps = state.get("FAKE_PS", "none")
    ran = fakes.run_on_a_terminal(STACK, *args, "--email", "x@example.com", ps=ps, **fakes_state)
    assert ran.returncode != 0
    assert says in ran.stderr, ran.stderr
    assert not any(c.startswith("uv") for c in fakes.calls())


def test_ma417_up_cognito_hands_the_api_the_local_roles_credentials_and_no_profile(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "up", "--cognito", AWS_PROFILE="mypaisa-dev")
    assert ran.returncode == 0, ran.stderr
    assert "aws configure export-credentials --profile mypaisa-local-api --format env-no-export" in fakes.calls()
    assert compose_env(fakes) == [f"env auth=cognito volume={V5_VOLUME} key=set secret=set token=set profile="]
    assert "madeup" not in ran.stderr
    assert "ASIAFAKE" not in ran.stderr


def test_ma417_up_cognito_refuses_when_the_role_gives_no_credentials(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "up", "--cognito", FAKE_AWS="fail")
    assert ran.returncode != 0
    assert "could not get the mypaisa-local-api role's credentials" in ran.stderr
    assert fakes.composed() == []


def test_ma417_up_cognito_refuses_while_the_owners_database_is_up(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "up", "--cognito", ps="owner")
    assert ran.returncode != 0
    assert "the owner's own database is up" in ran.stderr
    assert fakes.composed() == []
    assert not any(c.startswith("aws ") for c in fakes.calls())


def test_ma417_auth_restarts_the_api_in_cognito_mode_on_the_database_that_is_up(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "auth", ps="owner", FAKE_API_ID="api1", FAKE_API_MODE="cognito")
    assert ran.returncode == 0, ran.stderr
    assert compose_env(fakes) == [f"env auth=cognito volume={OWNER_VOLUME} key=set secret=set token=set profile="]


def test_ma417_auth_refuses_an_api_not_in_cognito_mode(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "auth", FAKE_API_ID="api1", FAKE_API_MODE="stub")
    assert ran.returncode != 0
    assert "the api is not up in Cognito mode" in ran.stderr
    assert not any(c.startswith("aws ") for c in fakes.calls())


# ---------- MA-416: scripts/seed.sh claim ----------


@pytest.mark.parametrize("mark", ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"])
def test_ma416_seed_sh_claim_is_refused_under_claude_code(fakes: Fakes, mark: str) -> None:
    done = fakes.run(SEED, "claim", "local", "akash", "--email", "a@example.com", **{mark: "1"})
    assert done.returncode == 2
    assert "refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


def test_ma416_seed_sh_claim_is_refused_with_no_terminal(fakes: Fakes) -> None:
    done = fakes.run(SEED, "claim", "dev", "akash", "--email", "a@example.com", CLAUDECODE="")
    assert done.returncode == 2
    assert "only from an interactive terminal" in done.stderr
    assert fakes.calls() == []


@pytest.mark.parametrize(
    ("args", "env", "says"),
    [
        (("claim", "prod", "akash"), {}, "claim takes local or dev"),
        (("claim", "local"), {}, "claim takes local or dev, then a member id"),
        (("claim", "local", "akash"), {}, "local needs MYPAISA_DYNAMODB_ENDPOINT"),
        (("claim", "dev", "akash"), {"MYPAISA_DYNAMODB_ENDPOINT": "http://127.0.0.1:8000"}, "unset MYPAISA_DYNAMODB"),
        (("claim", "dev", "akash"), {"MYPAISA_SEED_FILE": "owner.json"}, "unset MYPAISA_SEED_FILE"),
        (("claim", "dev", "akash"), {"MYPAISA_ENVIRONMENT": "prod"}, "MYPAISA_ENVIRONMENT is 'prod', not dev"),
        (("claim", "local", "akash", "--table", "x"), {}, "claim takes [--email <address>]"),
    ],
)
def test_ma416_seed_sh_claim_holds_the_seeds_own_refusals(
    fakes: Fakes, args: tuple[str, ...], env: dict[str, str], says: str
) -> None:
    ran = fakes.run_on_a_terminal(SEED, *args, "--email", "a@example.com", **env)
    assert ran.returncode == 2
    assert says in ran.stderr, ran.stderr
    assert not any(c.startswith("uv") for c in fakes.calls())


def test_ma416_seed_sh_claim_dev_reaches_the_seeds_claim_as_dev(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(SEED, "claim", "dev", "akash", "--email", "akash@example.com")
    assert ran.returncode == 0, ran.stderr
    assert [c for c in fakes.calls() if c.startswith("uv")] == [
        f"uv run --directory {REPO}/backend {CLAIM_SEED} --target dev --member akash --email akash@example.com",
        "uvenv endpoint=unset environment=dev entry=seed.sh",
    ]

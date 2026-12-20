"""Live mode for the local stack's api (MA-448): `stack.sh up --owner --live` and `up --cognito --live` mount the
checkout's backend/src and scripts/local read-only into the api, and run.py serves a factory with reload on, so a
saved change is served within seconds with no rebuild.

Nothing here starts a container or reaches 127.0.0.1:8000 or 8787. run.py's paths run in process with uvicorn,
the stand-ins' clients and `create_local_app` replaced by recorders; stack.sh runs against a fake `docker` and `aws`
first on a PATH that holds no real ones, as test_stack_refusals.py runs it. The owner's paths run only without
CLAUDECODE on a pseudo-terminal, against those fakes alone, and with CLAUDECODE set they are still refused."""

import importlib.metadata
import json
import os
import re
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, cast

import pytest
import yaml

from local import aws, config, run
from local.agents import ScriptedAgent
from mypaisa_agent.core.config import Settings

REPO = Path(__file__).resolve().parents[3]
LOCAL = REPO / "scripts/local"
STACK = LOCAL / "stack.sh"
LIVE_COMPOSE = LOCAL / "compose.live.yaml"
DOCKERFILE = LOCAL / "docker/api.Dockerfile"
BASH = shutil.which("bash") or "/bin/bash"
OWNER_VOLUME = "mypaisa-local-ddb-owner"
V5_VOLUME = "mypaisa-local-ddb-v5"
ENDPOINTS = {
    "MYPAISA_DYNAMODB_ENDPOINT": "http://ddb:8000",
    "MYPAISA_SQS_ENDPOINT": "http://sqs:9324",
    "MYPAISA_S3_ENDPOINT": "http://aws:5000",
}


# ---------- run.py: the factory and the reload switch ----------


@dataclass
class Built:
    """What `create_local_app` was handed, and what uvicorn was asked to serve."""

    apps: list[tuple[aws.Endpoints, type, Settings]] = field(default_factory=list[tuple[aws.Endpoints, type, Settings]])
    lives: list[bool] = field(default_factory=list[bool])
    served: list[tuple[object, dict[str, Any]]] = field(default_factory=list[tuple[object, dict[str, Any]]])


@pytest.fixture
def built(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Built:
    """Inside the container (the flag and Docker's marker), stub mode with no AWS credential and no mode from the
    shell, the stand-ins' endpoints set, and recorders in place of the clients, the app and uvicorn."""
    marker = tmp_path / ".dockerenv"
    marker.touch()
    monkeypatch.setattr(config, "DOCKERENV", marker)
    monkeypatch.setenv("MYPAISA_LOCAL_DOCKER", "1")
    for name in (*config.AWS_CREDENTIAL_VARIABLES, config.LOCAL_AUTH, "MYPAISA_WEB_ORIGIN", "MYPAISA_ENVIRONMENT"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.delenv(run.RELOAD, raising=False)
    monkeypatch.setenv(run.LIVE_AGENT, "left-by-the-test")  # set so the test's own value is put back after
    for name, value in ENDPOINTS.items():
        monkeypatch.setenv(name, value)
    record = Built()

    def connect(endpoints: aws.Endpoints) -> aws.Endpoints:
        return endpoints  # stands in for the Stack: what it was connected to

    def create(stack: aws.Endpoints, agent: object, *, settings: Settings, live: bool = False) -> object:
        record.apps.append((stack, type(agent), settings))
        record.lives.append(live)
        return object()

    def serve(app: object, **kwargs: Any) -> None:
        record.served.append((app, kwargs))

    monkeypatch.setattr(run.aws, "connect_services", connect)
    monkeypatch.setattr(run, "create_local_app", create)
    monkeypatch.setattr(run.uvicorn, "run", serve)
    return record


def test_the_live_factory_builds_the_same_app_as_the_built_image_path(
    built: Built, monkeypatch: pytest.MonkeyPatch
) -> None:
    run.run_in_docker("scripted", 8787)
    monkeypatch.setenv(run.RELOAD, "1")
    run.run_in_docker("scripted", 8787)
    run.live_app()  # what uvicorn calls in each fresh process
    assert len(built.apps) == 2, "the live parent builds no app itself; the factory builds one"
    image, live = built.apps
    assert image == live
    assert built.lives == [False, True], "only the factory builds the app live, where expired credentials wait"
    assert image == (
        aws.Endpoints(dynamodb="http://ddb:8000", sqs="http://sqs:9324", s3="http://aws:5000"),
        ScriptedAgent,
        run.start_settings(),
    )


def test_live_mode_serves_the_factory_with_reload_on_both_mounted_folders(
    built: Built, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(run.RELOAD, "1")
    run.run_in_docker("scripted", 8787)
    [(target, kwargs)] = built.served
    assert target == run.LIVE_FACTORY == "run:live_app"
    assert kwargs["factory"] is True
    assert kwargs["reload"] is True
    assert kwargs["reload_dirs"] == ["/app/backend/src", "/app/scripts/local"]
    assert kwargs["app_dir"] == "/app/scripts/local"
    assert (kwargs["host"], kwargs["port"], kwargs["log_level"]) == ("0.0.0.0", 8787, "warning")  # noqa: S104
    assert os.environ[run.LIVE_AGENT] == "scripted", "each fresh process gets the parent's agent"


def test_the_factory_string_names_this_file_in_the_folder_the_image_and_the_mount_put_it() -> None:
    module, name = run.LIVE_FACTORY.split(":")
    assert module == Path(run.__file__).stem
    assert getattr(run, name) is run.live_app
    assert "COPY scripts/local /app/scripts/local" in DOCKERFILE.read_text(encoding="utf-8")
    assert run.LIVE_APP_DIR == "/app/scripts/local"


def test_reload_is_off_without_the_variable(built: Built, monkeypatch: pytest.MonkeyPatch) -> None:
    for value in (None, "", "0"):
        if value is None:
            monkeypatch.delenv(run.RELOAD, raising=False)
        else:
            monkeypatch.setenv(run.RELOAD, value)
        assert not run.live_reload()
        built.served.clear()
        run.run_in_docker("scripted", 8787)
        [(app, kwargs)] = built.served
        assert not isinstance(app, str), "without live mode uvicorn gets the app built here, not a factory"
        assert kwargs == {"host": "0.0.0.0", "port": 8787, "log_level": "warning"}  # noqa: S104


@pytest.mark.parametrize("value", ["true", "yes", "2", " 1"])
def test_a_reload_value_other_than_1_or_0_is_refused(built: Built, monkeypatch: pytest.MonkeyPatch, value: str) -> None:
    monkeypatch.setenv(run.RELOAD, value)
    with pytest.raises(SystemExit, match="MYPAISA_LOCAL_RELOAD"):
        run.run_in_docker("scripted", 8787)
    assert built.served == []


def test_live_mode_still_refuses_stub_mode_beside_an_aws_credential(
    built: Built, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The refusal runs in the parent before uvicorn starts, and again in the factory on every reload."""
    monkeypatch.setenv(run.RELOAD, "1")
    monkeypatch.setenv("AWS_PROFILE", "planted-value-never-shown")
    with pytest.raises(SystemExit, match="stub mode runs with no AWS credentials: unset AWS_PROFILE") as parent:
        run.run_in_docker("scripted", 8787)
    monkeypatch.setenv(run.LIVE_AGENT, "scripted")
    with pytest.raises(SystemExit, match="stub mode runs with no AWS credentials: unset AWS_PROFILE") as child:
        run.live_app()
    assert "planted-value-never-shown" not in f"{parent.value}{child.value}"
    assert built.served == []
    assert built.apps == []


def test_the_factory_refuses_outside_the_container(
    built: Built, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(config, "DOCKERENV", tmp_path / "absent")
    monkeypatch.setenv(run.LIVE_AGENT, "scripted")
    with pytest.raises(SystemExit, match=r"only inside compose\.yaml"):
        run.live_app()
    assert built.apps == []


@pytest.mark.parametrize("agent", ["", "left-by-the-test", "Claude"])
def test_the_factory_refuses_an_agent_the_parent_did_not_hand_it(
    built: Built, monkeypatch: pytest.MonkeyPatch, agent: str
) -> None:
    monkeypatch.setenv(run.LIVE_AGENT, agent)
    with pytest.raises(SystemExit, match="MYPAISA_LOCAL_AGENT"):
        run.live_app()
    assert built.apps == []


# ---------- compose.live.yaml and the image ----------


def live_api() -> dict[str, Any]:
    loaded = cast("dict[str, Any]", yaml.safe_load(LIVE_COMPOSE.read_text(encoding="utf-8")))
    assert set(loaded) == {"services"}, "the override holds the api's service alone"
    services = cast("dict[str, Any]", loaded["services"])
    assert set(services) == {"api"}, "the override changes the api alone"
    return cast("dict[str, Any]", services["api"])


def test_the_compose_override_mounts_both_folders_read_only() -> None:
    api = live_api()
    assert set(api) == {"volumes", "environment"}, "the override adds mounts and variables, nothing else"
    mounts = cast("list[dict[str, Any]]", api["volumes"])
    root = "${MYPAISA_LIVE_ROOT:?stack.sh up --live sets MYPAISA_LIVE_ROOT}"
    assert [(m["type"], m["source"], m["target"], m["read_only"]) for m in mounts] == [
        ("bind", f"{root}/backend/src", "/app/backend/src", True),
        ("bind", f"{root}/scripts/local", "/app/scripts/local", True),
    ]
    assert tuple(m["target"] for m in mounts) == run.LIVE_DIRS


def test_the_compose_override_turns_reload_on() -> None:
    environment = cast("dict[str, str]", live_api()["environment"])
    assert environment[run.RELOAD] == "1"
    assert environment["WATCHFILES_FORCE_POLLING"] == "true", "a macOS bind mount does not always pass file events"


def test_the_backend_is_installed_editable_so_the_mounted_src_is_imported() -> None:
    """The image runs `uv sync --no-dev` with no --no-editable in WORKDIR /app/backend after copying the src to
    ./src; uv's default for this project is an editable install, as this checkout's own sync shows."""
    dockerfile = DOCKERFILE.read_text(encoding="utf-8")
    assert "WORKDIR /app/backend" in dockerfile
    assert "COPY backend/src ./src" in dockerfile
    syncs = re.findall(r"^RUN .*\buv sync\b.*$", dockerfile, flags=re.MULTILINE)
    assert syncs, "the Dockerfile runs no uv sync: the check read nothing"
    assert not any("--no-editable" in line for line in syncs)
    direct_url = importlib.metadata.distribution("mypaisa-agent").read_text("direct_url.json")
    assert direct_url is not None
    assert json.loads(direct_url)["dir_info"] == {"editable": True}


# ---------- stack.sh up --live ----------

FAKE_DOCKER = """#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  ps) exit 0 ;;
  compose)
    case "$*" in
      *" up "*)
        printf 'env auth=%s volume=%s live=%s\\n' "${MYPAISA_LOCAL_AUTH-unset}" "${MYPAISA_DB_VOLUME-unset}" \\
          "${MYPAISA_LIVE_ROOT-unset}" >> "$FAKE_LOG" ;;
    esac
    exit 0 ;;
esac
exit 0
"""
FAKE_AWS = """#!/bin/sh
printf 'aws %s\\n' "$*" >> "$FAKE_LOG"
printf 'AWS_ACCESS_KEY_ID=ASIAFAKEFAKEFAKE\\nAWS_SECRET_ACCESS_KEY=madeup/secret+value=\\n'
printf 'AWS_SESSION_TOKEN=madeup-token==\\n'
"""


@dataclass(frozen=True)
class Ran:
    returncode: int
    stderr: str


@dataclass
class Fakes:
    bin: Path
    log: Path

    def environ(self, extra: dict[str, str]) -> dict[str, str]:
        return {
            "PATH": f"{self.bin}:/usr/bin:/bin",
            "HOME": str(self.bin.parent),
            "CLAUDECODE": "1",
            "FAKE_LOG": str(self.log),
            **extra,
        }

    def run(self, *args: str, **extra: str) -> Ran:
        self.log.write_text("", encoding="utf-8")
        done = subprocess.run(  # noqa: S603 - the repo's own script, fixed arguments
            [BASH, str(STACK), *args],
            env=self.environ(extra),
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
            stdin=subprocess.DEVNULL,
        )
        return Ran(done.returncode, done.stderr)

    def run_on_a_terminal(self, *args: str, **extra: str) -> Ran:
        """stack.sh with stdin and stdout on a pseudo-terminal and CLAUDECODE unset, as the owner's own shell, against
        the fakes alone."""
        self.log.write_text("", encoding="utf-8")
        env = {k: v for k, v in self.environ(extra).items() if k != "CLAUDECODE"}
        leader, follower = os.openpty()
        try:
            proc = subprocess.Popen(  # noqa: S603 - the repo's own script, fixed arguments
                [BASH, str(STACK), *args], env=env, stdin=follower, stdout=follower, stderr=subprocess.PIPE, text=True
            )
            os.close(follower)
            follower = -1
            _, err = proc.communicate(timeout=60)
        finally:
            if follower != -1:
                os.close(follower)
            os.close(leader)
        return Ran(proc.returncode, err)

    def calls(self) -> list[str]:
        return self.log.read_text(encoding="utf-8").splitlines()

    def ups(self) -> list[str]:
        return [c for c in self.calls() if c.startswith("docker compose") and " up " in c]

    def envs(self) -> list[str]:
        return [c for c in self.calls() if c.startswith("env ")]


@pytest.fixture
def fakes(tmp_path: Path) -> Fakes:
    fake_bin = tmp_path / "bin"
    fake_bin.mkdir()
    for name, body in (("docker", FAKE_DOCKER), ("aws", FAKE_AWS)):
        path = fake_bin / name
        path.write_text(body, encoding="utf-8")
        path.chmod(0o755)
    path = f"{fake_bin}:/usr/bin:/bin"
    assert shutil.which("docker", path=path) == str(fake_bin / "docker"), "the real docker must be out of reach"
    assert shutil.which("aws", path=path) == str(fake_bin / "aws"), "the real aws must be out of reach"
    return Fakes(bin=fake_bin, log=tmp_path / "calls.log")


BASE = f"docker compose -f {LOCAL}/compose.yaml"
LIVE = f"-f {LOCAL}/compose.live.yaml"
UP = "up -d --build --wait --wait-timeout 180"


@pytest.mark.parametrize("args", [("--live",), ("--live", "--images"), ("--images", "--live")])
def test_stack_refuses_live_in_stub_mode(fakes: Fakes, args: tuple[str, ...]) -> None:
    done = fakes.run("up", *args, CLAUDECODE="")
    assert done.returncode == 2
    assert "--live goes with --owner or --cognito" in done.stderr
    assert fakes.calls() == [], "refused before docker is asked anything"


@pytest.mark.parametrize(
    ("args", "says"),
    [
        (("--owner", "--live"), "--owner is the owner's alone"),
        (("--live", "--owner"), "--owner is the owner's alone"),
        (("--cognito", "--live"), "--cognito is the owner's alone"),
    ],
)
def test_stack_live_owner_modes_are_still_refused_under_claude_code(
    fakes: Fakes, args: tuple[str, ...], says: str
) -> None:
    done = fakes.run("up", *args)
    assert done.returncode == 2
    assert says in done.stderr
    assert "refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


def test_stack_live_owner_mode_is_still_refused_with_no_terminal(fakes: Fakes) -> None:
    done = fakes.run("up", "--owner", "--live", CLAUDECODE="")
    assert done.returncode == 2
    assert "interactive terminal" in done.stderr
    assert fakes.ups() == []
    assert not any(c.startswith("aws ") for c in fakes.calls())


@pytest.mark.parametrize(
    ("args", "volume"), [(("--owner", "--live"), OWNER_VOLUME), (("--live", "--cognito"), V5_VOLUME)]
)
def test_stack_passes_the_override_file_in_owner_mode(fakes: Fakes, args: tuple[str, ...], volume: str) -> None:
    ran = fakes.run_on_a_terminal("up", *args)
    assert ran.returncode == 0, ran.stderr
    assert fakes.ups() == [f"{BASE} {LIVE} {UP}"]
    assert fakes.envs() == [f"env auth=cognito volume={volume} live={REPO}"]
    assert "aws configure export-credentials --profile mypaisa-local-api --format env-no-export" in fakes.calls()


def test_stack_keeps_the_images_profile_beside_the_override(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal("up", "--cognito", "--images", "--live")
    assert ran.returncode == 0, ran.stderr
    assert fakes.ups() == [f"{BASE} {LIVE} --profile images {UP}"]


@pytest.mark.parametrize("mode", ["--owner", "--cognito"])
def test_stack_without_live_passes_no_override_and_no_root(fakes: Fakes, mode: str) -> None:
    ran = fakes.run_on_a_terminal("up", mode, MYPAISA_LIVE_ROOT="/somewhere/else")
    assert ran.returncode == 0, ran.stderr
    assert fakes.ups() == [f"{BASE} {UP}"]
    assert all("compose.live.yaml" not in c for c in fakes.calls())


def test_stack_usage_names_live_on_the_owners_up_lines(fakes: Fakes) -> None:
    done = subprocess.run(  # noqa: S603 - the repo's own script, no arguments
        [BASH, str(STACK)],
        env=fakes.environ({}),
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
        stdin=subprocess.DEVNULL,
    )
    assert done.returncode == 2
    usage = done.stdout
    assert "stack.sh up --cognito [--live]" in usage
    assert "stack.sh up --owner [--live]" in usage
    assert "stack.sh ps | logs [service]" in usage, "the usage still ends on its last line"

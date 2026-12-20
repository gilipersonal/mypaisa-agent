"""Live mode outlasts its hour (MA-449; docs/backend/auth-design.md §6.2).

The local api role's credentials last an hour, and live mode (MA-448) builds the app again on every reload, so a reload
after the hour met expired credentials at start and stopped the api. In live mode and Cognito mode, a start whose one
fault is expired credentials now starts with sign-in waiting: a member already signed in keeps working, the broker key
stays unread (so a new sign-in answers unavailable), and the caller is still checked before any admin call. Any other
refusal still stops the start, and outside live mode expired credentials still do. `stack.sh auth` restarts a live api
live.

STS and SSM answer through botocore's Stubber with a made-up key pair, the stack's DynamoDB is moto in this process,
and stack.sh runs against a fake docker and aws: nothing reaches AWS or the real Docker."""

import asyncio
import os
import shutil
import subprocess
from collections.abc import Iterator
from dataclasses import dataclass, replace
from pathlib import Path
from typing import TYPE_CHECKING

import boto3
import httpx
import pytest
from botocore.stub import Stubber
from fastapi.testclient import TestClient

from local import aws, config
from local.agents import ScriptedAgent
from local.app import SIGN_IN_WAITS, LocalStartRefusedError, create_local_app, start_or_wait, stub_session
from mypaisa_agent.api.container import Container
from mypaisa_agent.api.cookies import session_name
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import SignInUnavailableError
from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.gateways.cognito import CREDENTIALS_EXPIRED, DEV_ACCOUNT_ID, LOCAL_API_ROLE, CognitoAdmin
from mypaisa_agent.gateways.ssm import SsmBrokerKey
from tests.conftest import fake_container
from tests.local.test_local_auth_modes import FAST, MODE_VARIABLES, POOL_ID, STUBBED, cognito_settings, free_port
from tests.local.test_local_auth_modes import household as v5_household

if TYPE_CHECKING:
    from mypy_boto3_cognito_idp import CognitoIdentityProviderClient
    from mypy_boto3_ssm import SSMClient
    from mypy_boto3_sts import STSClient

LOCAL = Path(__file__).resolve().parents[3] / "scripts" / "local"
STACK = LOCAL / "stack.sh"
REPO = LOCAL.parents[1]
BASH = shutil.which("bash") or "/bin/bash"
THE_ROLE = f"arn:aws:sts::{DEV_ACCOUNT_ID}:assumed-role/{LOCAL_API_ROLE}/laptop"
ANOTHER_ROLE = f"arn:aws:sts::{DEV_ACCOUNT_ID}:assumed-role/mypaisa-dev-developer/arun"
EXPIRED = "ExpiredToken"


@pytest.fixture(autouse=True)
def no_mode_from_the_shell(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in MODE_VARIABLES:
        monkeypatch.delenv(name, raising=False)


@dataclass
class Aws:
    """The local api's three AWS parts over stubbed clients: STS answers the caller check once (an ARN, or an error
    code), SSM answers the broker key's read only if a case adds a response."""

    admin: CognitoAdmin
    key: SsmBrokerKey
    sts: Stubber
    ssm: Stubber


def stubbed(caller: str) -> Aws:
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    sts: STSClient = make("sts", region_name="us-east-1", aws_access_key_id=STUBBED, aws_secret_access_key=STUBBED)
    ssm: SSMClient = make("ssm", region_name="us-east-1", aws_access_key_id=STUBBED, aws_secret_access_key=STUBBED)
    cognito: CognitoIdentityProviderClient = make(
        "cognito-idp", region_name="us-east-1", aws_access_key_id=STUBBED, aws_secret_access_key=STUBBED
    )
    sts_stub, ssm_stub = Stubber(sts), Stubber(ssm)
    if caller.startswith("arn:"):
        sts_stub.add_response(
            "get_caller_identity", {"UserId": "AROAEXAMPLE:laptop", "Account": DEV_ACCOUNT_ID, "Arn": caller}
        )
    else:
        sts_stub.add_client_error("get_caller_identity", service_error_code=caller, http_status_code=403)
    sts_stub.activate()
    ssm_stub.activate()
    admin = CognitoAdmin(cognito, sts, pool_id=POOL_ID)
    return Aws(admin=admin, key=SsmBrokerKey(ssm, config.LOCAL_BROKER_KEY_PARAM), sts=sts_stub, ssm=ssm_stub)


def container_over(parts: Aws, store: object | None = None) -> Container:
    """household-v5's fakes, with the real broker key and admin calls over `parts`, and the start steps the real
    container runs for them: the key, then the caller check."""
    base = fake_container(store or v5_household(SeededFrom.HOUSEHOLD_V5))  # pyright: ignore[reportArgumentType]
    return replace(
        base, broker_key=parts.key, identity_admin=parts.admin, on_start=(parts.key.load, parts.admin.check_caller)
    )


# ---------- start_or_wait: which starts wait, and which still stop ----------


def test_ma449_ac1_a_live_start_on_expired_credentials_waits_rather_than_stopping() -> None:
    parts = stubbed(EXPIRED)
    waiting = asyncio.run(start_or_wait(cognito_settings(), container_over(parts), live=True))
    assert waiting is True
    assert not parts.key.loaded, "the broker key is never read on expired credentials"


def test_ma449_ac2_a_new_sign_in_while_waiting_answers_unavailable() -> None:
    parts = stubbed(EXPIRED)
    assert asyncio.run(start_or_wait(cognito_settings(), container_over(parts), live=True))
    with pytest.raises(SignInUnavailableError):
        parts.key.mac(b"a new sign-in's message")


def test_ma449_ac2_the_caller_is_still_checked_before_any_admin_call_while_waiting() -> None:
    """The start skipped the check; the first admin call asks STS again, and expired credentials refuse it there."""
    parts = stubbed(EXPIRED)
    assert asyncio.run(start_or_wait(cognito_settings(), container_over(parts), live=True))
    parts.sts.add_client_error("get_caller_identity", service_error_code=EXPIRED, http_status_code=403)
    with pytest.raises(SignInUnavailableError, match="credentials have expired"):
        asyncio.run(parts.admin.check_caller())
    parts.sts.assert_no_pending_responses()


def test_ma449_ac3_outside_live_mode_expired_credentials_still_stop_the_start() -> None:
    with pytest.raises(LocalStartRefusedError, match="credentials have expired"):
        asyncio.run(start_or_wait(cognito_settings(), container_over(stubbed(EXPIRED)), live=False))


@pytest.mark.parametrize("live", [True, False])
def test_ma449_ac3_another_role_still_stops_the_start_live_or_not(*, live: bool) -> None:
    with pytest.raises(LocalStartRefusedError, match=LOCAL_API_ROLE):
        asyncio.run(start_or_wait(cognito_settings(), container_over(stubbed(ANOTHER_ROLE)), live=live))


@pytest.mark.parametrize("live", [True, False])
def test_ma449_ac3_no_admin_calls_still_stops_the_start_live_or_not(*, live: bool) -> None:
    held = replace(container_over(stubbed(EXPIRED)), identity_admin=None)
    with pytest.raises(LocalStartRefusedError, match="has none to make them with"):
        asyncio.run(start_or_wait(cognito_settings(), held, live=live))


def test_ma449_ac3_a_broker_key_that_cannot_be_read_still_stops_a_live_start() -> None:
    """Only expired credentials wait: the caller passes, then SSM refuses the key for another reason."""
    parts = stubbed(THE_ROLE)
    parts.ssm.add_client_error("get_parameter", service_error_code="ParameterNotFound", http_status_code=400)
    with pytest.raises((LocalStartRefusedError, SignInUnavailableError)) as raised:
        asyncio.run(start_or_wait(cognito_settings(), container_over(parts), live=True))
    assert str(raised.value) != CREDENTIALS_EXPIRED


def test_ma449_a_live_start_on_fresh_credentials_runs_every_start_step() -> None:
    parts = stubbed(THE_ROLE)
    parts.ssm.add_response("get_parameter", {"Parameter": {"Value": "a" * 64}})
    waiting = asyncio.run(start_or_wait(cognito_settings(), container_over(parts), live=True))
    assert waiting is False
    assert parts.key.loaded
    parts.sts.assert_no_pending_responses()
    parts.ssm.assert_no_pending_responses()


def test_ma449_stub_mode_never_waits() -> None:
    """Stub mode has no credentials to expire: its refusals stand, live flag or not."""
    stub = v5_household(SeededFrom.OWNER)
    with pytest.raises(LocalStartRefusedError, match="stub mode refuses to start"):
        asyncio.run(
            start_or_wait(Settings(environment="local", table_name=config.TABLE), fake_container(stub), live=True)
        )


# ---------- the whole app: a signed-in member keeps working on a waiting start ----------


@pytest.fixture
def stack() -> Iterator[aws.Stack]:
    port = free_port()
    server = aws.start_moto(port)
    endpoint = f"http://{config.HOST}:{port}"
    httpx.post(f"{endpoint}/moto-api/reset", timeout=5).raise_for_status()
    yield aws.connect(endpoint)
    server.stop()


def test_ma449_ac1_a_waiting_live_app_serves_a_signed_in_member(
    stack: aws.Stack, capsys: pytest.CaptureFixture[str]
) -> None:
    store = v5_household(SeededFrom.HOUSEHOLD_V5)
    container = container_over(stubbed(EXPIRED), store)
    settings = cognito_settings()
    token, session = stub_session(settings, container.clock, "akash")
    store.sessions[session.session_hash] = session
    app = create_local_app(stack, ScriptedAgent(), FAST, container=container, settings=settings, live=True)
    with TestClient(app, base_url=config.LAPTOP_ORIGIN, client=("127.0.0.1", 4000)) as laptop:
        laptop.cookies.set(session_name(settings), token)
        members = laptop.get("/v1/members")
        assert members.status_code == 200, members.text
        assert laptop.get("/v1/health").status_code == 200
    assert SIGN_IN_WAITS in capsys.readouterr().out


def test_ma449_ac3_a_built_app_on_expired_credentials_still_refuses_to_start(stack: aws.Stack) -> None:
    app = create_local_app(
        stack, ScriptedAgent(), FAST, container=container_over(stubbed(EXPIRED)), settings=cognito_settings()
    )
    with (
        pytest.raises(LocalStartRefusedError, match="credentials have expired"),
        TestClient(app, base_url=config.LAPTOP_ORIGIN, client=("127.0.0.1", 4000)),
    ):
        pass


# ---------- stack.sh auth keeps a live api live ----------

FAKE_DOCKER = """#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  info) exit 0 ;;
  ps)
    case "$*" in
      *volume=mypaisa-local-ddb-owner*) [ "$FAKE_OWNER" = up ] && echo "container 0123456789ab" ;;
    esac
    exit 0 ;;
  inspect)
    case "$*" in
      *MYPAISA_LOCAL_AUTH=cognito*) echo cognito ;;
      *MYPAISA_LOCAL_RELOAD=1*) [ "$FAKE_API_LIVE" = 1 ] && echo live ;;
    esac
    exit 0 ;;
  compose)
    case "$*" in
      *" ps -q api"*) echo api1 ;;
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
BASE = f"docker compose -f {LOCAL}/compose.yaml"
LIVE = f"-f {LOCAL}/compose.live.yaml"
UP = "up -d --build --wait --wait-timeout 180"


@dataclass
class Fakes:
    bin: Path
    log: Path

    def auth(self, **extra: str) -> tuple[int, str]:
        """stack.sh auth on a pseudo-terminal with CLAUDECODE unset, as the owner's own shell, against the fakes."""
        self.log.write_text("", encoding="utf-8")
        env = {"PATH": f"{self.bin}:/usr/bin:/bin", "HOME": str(self.bin.parent), "FAKE_LOG": str(self.log), **extra}
        leader, follower = os.openpty()
        try:
            proc = subprocess.Popen(  # noqa: S603 - the repo's own script, fixed arguments
                [BASH, str(STACK), "auth"], env=env, stdin=follower, stdout=follower, stderr=subprocess.PIPE, text=True
            )
            os.close(follower)
            follower = -1
            _, err = proc.communicate(timeout=60)
        finally:
            if follower != -1:
                os.close(follower)
            os.close(leader)
        return proc.returncode, err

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


@pytest.mark.parametrize(("owner", "volume"), [("up", "mypaisa-local-ddb-owner"), ("", "mypaisa-local-ddb-v5")])
def test_ma449_ac4_auth_restarts_a_live_api_live(fakes: Fakes, owner: str, volume: str) -> None:
    code, err = fakes.auth(FAKE_API_LIVE="1", FAKE_OWNER=owner)
    assert code == 0, err
    assert fakes.ups() == [f"{BASE} {LIVE} {UP}"]
    assert fakes.envs() == [f"env auth=cognito volume={volume} live={REPO}"]
    assert "aws configure export-credentials --profile mypaisa-local-api --format env-no-export" in fakes.calls()


def test_ma449_ac4_auth_restarts_a_built_api_built(fakes: Fakes) -> None:
    code, err = fakes.auth(FAKE_API_LIVE="", FAKE_OWNER="up", MYPAISA_LIVE_ROOT="/somewhere/else")
    assert code == 0, err
    assert fakes.ups() == [f"{BASE} {UP}"]
    assert all("compose.live.yaml" not in c for c in fakes.calls())


def test_ma449_auth_asks_docker_only_whether_the_api_is_live(fakes: Fakes) -> None:
    """The live question reads one exact entry of the api's environment, never the rest of it (its credentials)."""
    fakes.auth(FAKE_API_LIVE="1", FAKE_OWNER="up")
    inspects = [c for c in fakes.calls() if c.startswith("docker inspect")]
    assert any("MYPAISA_LOCAL_RELOAD=1" in c for c in inspects)
    assert all("{{if eq ." in c for c in inspects), "every inspect answers one exact entry, never the whole env"

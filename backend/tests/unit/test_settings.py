"""Sign-in's settings (MA-75, MA-185, MA-417; docs/backend/auth-design.md §5.3, §5.6, §6.1, §6.3 and §6.6).

Planted test 5's settings half (§6.6): a deployed environment refuses a cookie without `Secure`, and refuses the stub
sign-in mode; the laptop allows both. Each other sign-in setting is checked at start, so a mistake stops the process
rather than a sign-in later: the web origin is exactly a browser's `Origin`, the passkey relying party is its host or a
parent of it, the ids have their providers' forms, and the broker key is named under its environment, never given."""

import re

import pytest
from pydantic import ValidationError

from local.app import local_settings
from mypaisa_agent.core.config import Environment, Settings

DEV_ORIGIN = "https://dashboard-dev.mypaisapp.com"
LAPTOP_ORIGIN = "https://local.dashboard-dev.mypaisapp.com"
STUB_ORIGIN = "http://localhost:5173"
GOOGLE_ID = "123456789012-abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com"
POOL_ID = "us-east-1_AbCdEf123"
CLIENT_ID = "1example23456789abcdefghij"
DEPLOYED: list[Environment] = ["dev", "prod"]


@pytest.fixture(autouse=True)
def no_sign_in_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    """Each case reads only what it passes: no MYPAISA_ sign-in variable from the shell that runs the tests."""
    for name in (
        "ENVIRONMENT",
        "WEB_ORIGIN",
        "PASSKEY_RP_ID",
        "GOOGLE_WEB_CLIENT_ID",
        "COGNITO_POOL_ID",
        "COGNITO_WEB_CLIENT_ID",
        "BROKER_KEY_PARAM",
        "SESSION_COOKIE_SECURE",
        "SESSION_DAYS",
        "SESSION_IDLE_DAYS",
        "LOCAL_AUTH",
    ):
        monkeypatch.delenv(f"MYPAISA_{name}", raising=False)


def test_with_no_sign_in_settings_the_app_still_builds_with_secure_cookies_and_the_designs_lengths() -> None:
    settings = Settings()
    assert settings.web_origin is None
    assert settings.passkey_rp_id is None
    assert settings.google_web_client_id is None
    assert (settings.cognito_pool_id, settings.cognito_web_client_id, settings.broker_key_param) == (None, None, None)
    assert settings.session_cookie_secure is True
    assert (settings.session_days, settings.session_idle_days) == (30, 7)
    assert settings.local_auth is None


# ---------- planted test 5, the settings half (§6.6) ----------


@pytest.mark.parametrize("environment", DEPLOYED)
def test_planted_5_a_deployed_environment_refuses_a_cookie_without_secure(environment: Environment) -> None:
    with pytest.raises(ValidationError, match="for the laptop alone"):
        Settings(environment=environment, session_cookie_secure=False)


def test_planted_5_the_laptop_may_drop_secure_for_stub_mode_on_plain_http() -> None:
    settings = Settings(environment="local", session_cookie_secure=False, web_origin=STUB_ORIGIN, local_auth="stub")
    assert settings.session_cookie_secure is False


@pytest.mark.parametrize("environment", DEPLOYED)
@pytest.mark.parametrize("mode", ["stub", "cognito"])
def test_planted_5_a_deployed_environment_refuses_the_laptops_sign_in_modes(
    environment: Environment, mode: str
) -> None:
    with pytest.raises(ValidationError, match="only where environment is local"):
        Settings.model_validate({"environment": environment, "local_auth": mode})


@pytest.mark.parametrize("environment", DEPLOYED)
def test_planted_5_stub_mode_set_in_a_deployed_environment_refuses_to_start(
    monkeypatch: pytest.MonkeyPatch, environment: Environment
) -> None:
    """The same through the environment, as a container would be started."""
    monkeypatch.setenv("MYPAISA_ENVIRONMENT", environment)
    monkeypatch.setenv("MYPAISA_LOCAL_AUTH", "stub")
    with pytest.raises(ValidationError, match="only where environment is local"):
        Settings()


@pytest.mark.parametrize("environment", DEPLOYED)
@pytest.mark.parametrize("mode", [None, "stub"])
def test_planted_5_the_local_app_refuses_stub_mode_unless_environment_is_local(
    monkeypatch: pytest.MonkeyPatch, environment: Environment, mode: str | None
) -> None:
    """The local app's own settings (scripts/local/app.py, MA-417): stub mode, which it runs when the mode is unset,
    and its plain-HTTP cookie never start where `environment` is dev or prod."""
    monkeypatch.setenv("MYPAISA_ENVIRONMENT", environment)
    if mode is not None:
        monkeypatch.setenv("MYPAISA_LOCAL_AUTH", mode)
    with pytest.raises(ValidationError):
        local_settings()


def test_planted_5_the_local_app_runs_stub_mode_on_the_laptop_with_plain_http_cookies() -> None:
    settings = local_settings()
    assert (settings.environment, settings.local_auth, settings.session_cookie_secure) == ("local", "stub", False)


@pytest.mark.parametrize("mode", ["stub", "cognito"])
def test_the_laptop_reads_its_mode_from_the_environment(monkeypatch: pytest.MonkeyPatch, mode: str) -> None:
    monkeypatch.setenv("MYPAISA_LOCAL_AUTH", mode)
    assert Settings().local_auth == mode


def test_an_unknown_mode_is_refused() -> None:
    with pytest.raises(ValidationError):
        Settings.model_validate({"local_auth": "open"})


@pytest.mark.parametrize(
    "cognito",
    [
        {"cognito_pool_id": POOL_ID},
        {"cognito_web_client_id": CLIENT_ID},
        {"broker_key_param": "/mypaisa-agent/dev/auth/local_broker_key"},
    ],
)
def test_stub_mode_refuses_any_cognito_setting(cognito: dict[str, str]) -> None:
    """§6.4 item 4: a stub-mode container finding a Cognito setting refuses to start."""
    with pytest.raises(ValidationError, match="no Cognito setting"):
        Settings.model_validate({"environment": "local", "local_auth": "stub", **cognito})


def test_cognito_mode_on_the_laptop_takes_the_laptops_pool() -> None:
    settings = Settings(
        environment="local",
        local_auth="cognito",
        web_origin=LAPTOP_ORIGIN,
        passkey_rp_id="local.dashboard-dev.mypaisapp.com",
        google_web_client_id=GOOGLE_ID,
        cognito_pool_id=POOL_ID,
        cognito_web_client_id=CLIENT_ID,
        broker_key_param="/mypaisa-agent/dev/auth/local_broker_key",
    )
    assert settings.broker_key_param == "/mypaisa-agent/dev/auth/local_broker_key"


# ---------- the web origin is exactly what a browser sends ----------


@pytest.mark.parametrize(
    ("environment", "origin"),
    [
        ("dev", DEV_ORIGIN),
        ("prod", "https://dashboard.mypaisapp.com"),
        ("local", LAPTOP_ORIGIN),
        ("local", STUB_ORIGIN),
    ],
)
def test_an_exact_origin_is_taken(environment: Environment, origin: str) -> None:
    assert Settings(environment=environment, web_origin=origin).web_origin == origin


@pytest.mark.parametrize(
    "origin",
    [
        f"{DEV_ORIGIN}/",  # a path
        f"{DEV_ORIGIN}/sign-in",
        f"{DEV_ORIGIN}?a=1",
        f"{DEV_ORIGIN}#x",
        "https://Dashboard-Dev.mypaisapp.com",  # a browser sends the host in lower case
        f"{DEV_ORIGIN}:443",  # a browser leaves the scheme's own port out
        "https://user@dashboard-dev.mypaisapp.com",
        "https://dashboard-dev.mypaisapp.com.",
        "https://127.0.0.1",
        "https://[::1]",
        "https://dash board.mypaisapp.com",
        "https://dashboard-dev.mypaisapp.com:x",
        "ftp://dashboard-dev.mypaisapp.com",
        "dashboard-dev.mypaisapp.com",
        "null",
        "",
    ],
)
def test_an_origin_a_browser_would_not_send_is_refused(origin: str) -> None:
    with pytest.raises(ValidationError, match="exactly what a browser sends"):
        Settings(environment="dev", web_origin=origin)


@pytest.mark.parametrize("environment", DEPLOYED)
def test_a_plain_http_origin_is_for_the_laptop_alone(environment: Environment) -> None:
    with pytest.raises(ValidationError, match="https://, a lower-case host"):
        Settings(environment=environment, web_origin="http://dashboard-dev.mypaisapp.com")


def test_a_plain_http_origin_drops_its_default_port_too() -> None:
    with pytest.raises(ValidationError, match="exactly what a browser sends"):
        Settings(environment="local", web_origin="http://localhost:80")


# ---------- the passkey relying party is the origin's host or a parent of it ----------


@pytest.mark.parametrize(
    ("origin", "rp_id"),
    [
        (DEV_ORIGIN, "dashboard-dev.mypaisapp.com"),
        (LAPTOP_ORIGIN, "local.dashboard-dev.mypaisapp.com"),
        (LAPTOP_ORIGIN, "dashboard-dev.mypaisapp.com"),
        (DEV_ORIGIN, "mypaisapp.com"),
        (STUB_ORIGIN, "localhost"),
    ],
)
def test_a_relying_party_the_browser_allows_is_taken(origin: str, rp_id: str) -> None:
    assert Settings(environment="local", web_origin=origin, passkey_rp_id=rp_id).passkey_rp_id == rp_id


@pytest.mark.parametrize(
    "rp_id",
    [
        "ashboard-dev.mypaisapp.com",  # a suffix of the text, not of the domain
        "local.dashboard-dev.mypaisapp.com",  # a child of the host, not a parent
        "evil.example",
        "com",  # a top-level domain
        "Dashboard-Dev.mypaisapp.com",
        "dashboard-dev.mypaisapp.com.",
        "",
    ],
)
def test_a_relying_party_the_browser_would_refuse_is_refused(rp_id: str) -> None:
    with pytest.raises(ValidationError, match="relying party"):
        Settings(environment="dev", web_origin=DEV_ORIGIN, passkey_rp_id=rp_id)


def test_a_relying_party_needs_its_origin() -> None:
    with pytest.raises(ValidationError, match="needs the web origin"):
        Settings(environment="dev", passkey_rp_id="dashboard-dev.mypaisapp.com")


# ---------- the ids, the key's name and the lengths ----------


@pytest.mark.parametrize("client_id", ["web-client", "123.apps.googleusercontent.com.evil", f"{GOOGLE_ID} ", ""])
def test_a_google_client_id_not_of_googles_form_is_refused(client_id: str) -> None:
    with pytest.raises(ValidationError, match=re.escape(".apps.googleusercontent.com")):
        Settings(google_web_client_id=client_id)


def test_googles_client_id_is_taken() -> None:
    assert Settings(google_web_client_id=GOOGLE_ID).google_web_client_id == GOOGLE_ID


@pytest.mark.parametrize("pool_id", ["AbCdEf123", "us-east-1-AbCdEf123", "eu-west-2_AbCdEf123", "us-east-1_", ""])
def test_a_pool_id_not_in_the_settings_region_is_refused(pool_id: str) -> None:
    with pytest.raises(ValidationError, match="in us-east-1"):
        Settings(cognito_pool_id=pool_id)


def test_a_pool_in_another_region_is_taken_with_that_region() -> None:
    assert Settings(aws_region="eu-west-2", cognito_pool_id="eu-west-2_AbCdEf123").cognito_pool_id is not None


@pytest.mark.parametrize("client_id", ["web client", "web_client!", ""])
def test_a_cognito_client_id_not_of_cognitos_form_is_refused(client_id: str) -> None:
    with pytest.raises(ValidationError, match="letters and digits"):
        Settings(cognito_web_client_id=client_id)


@pytest.mark.parametrize(
    ("environment", "param"),
    [
        ("dev", "/mypaisa-agent/dev/auth/broker_key"),
        ("local", "/mypaisa-agent/dev/auth/local_broker_key"),
        ("prod", "/mypaisa-agent/prod/auth/broker_key"),
    ],
)
def test_the_broker_keys_name_under_its_environment_is_taken(environment: Environment, param: str) -> None:
    assert Settings(environment=environment, broker_key_param=param).broker_key_param == param


@pytest.mark.parametrize(
    ("environment", "param"),
    [
        ("dev", "/mypaisa-agent/prod/auth/broker_key"),  # dev never reads prod's key
        ("prod", "/mypaisa-agent/dev/auth/broker_key"),
        ("local", "/mypaisa-agent/prod/auth/broker_key"),
        ("dev", "/mypaisa-agent/dev/apple/siwa_key"),
        ("dev", "mypaisa-agent/dev/auth/broker_key"),
        ("dev", "dGhpcyBpcyBhIGtleSB2YWx1ZSwgbmV2ZXIgYSBuYW1lIGF0IGFsbA=="),  # a value, never its name
    ],
)
def test_a_broker_key_name_outside_its_environment_or_a_value_is_refused(environment: Environment, param: str) -> None:
    with pytest.raises(ValidationError, match="broker key's parameter"):
        Settings(environment=environment, broker_key_param=param)


def test_a_session_cannot_stay_idle_longer_than_it_lasts() -> None:
    with pytest.raises(ValidationError, match="idle longer than it lasts"):
        Settings(session_days=7, session_idle_days=8)


@pytest.mark.parametrize(("days", "idle"), [(0, 0), (30, 0), (401, 7)])
def test_session_lengths_out_of_range_are_refused(days: int, idle: int) -> None:
    with pytest.raises(ValidationError):
        Settings(session_days=days, session_idle_days=idle)


def test_no_sign_in_setting_is_named_as_a_secret() -> None:
    """Backend rule 2: no setting holds a secret. The broker key's is a parameter's name; nothing else names a key,
    a secret, a password or a token."""
    named = {n for n in Settings.model_fields if {"secret", "password", "token", "key"} & set(n.split("_"))}
    assert named == {"broker_key_param"}

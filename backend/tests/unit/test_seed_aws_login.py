"""MA-401: the seed reads credentials from an `aws login` sign-in. The owner's mypaisa-owner profile signs in with
`aws login`, and mypaisa-dev assumes the developer role from it; botocore reads such a profile only with its `crt`
extra, so `scripts/seed.sh dev` stopped with `MissingDependencyException` until the backend's dev group carried
`botocore[crt]` (the deployed image installs no dev group, so the api's Lambda never carries it).

Each test builds a made-up `aws login` session in its own folder, as the AWS CLI caches one (a token file named by
the sha256 of the session's name), and points botocore at it and at a config file of its own; nothing reads the
laptop's ~/.aws, and every key is a made-up one."""

import json
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import boto3
import pytest
from botocore.utils import generate_login_cache_key
from moto import mock_aws

from mypaisa_agent.seed import wiring
from mypaisa_agent.seed.guards import DEV_TABLE, SeedTarget

SESSION = "arn:aws:iam::123456789012:user/owner"
KEY_ID = "ASIAEXAMPLELOGINKEY1"
ROLE = "arn:aws:iam::123456789012:role/mypaisa-dev-developer"
V5 = Path(__file__).resolve().parents[3] / "docs" / "design" / "figures" / "household-v5.json"


@pytest.fixture
def login_profiles(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Iterator[None]:
    """An `aws login` profile, `owner`, with a cached session good for an hour, and `dev`, a role assumed from it
    (as mypaisa-dev is, less its MFA): the config, the credentials file and the login cache are this test's own."""
    cache = tmp_path / "login-cache"
    cache.mkdir()
    expires = (datetime.now(UTC) + timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    token = {
        "accessToken": {
            "accessKeyId": KEY_ID,
            "secretAccessKey": "made-up-secret",
            "sessionToken": "made-up-session",
            "expiresAt": expires,
            "accountId": "123456789012",
        },
        "refreshToken": "made-up-refresh",
        "dpopKey": "made-up-key",
        "clientId": "arn:aws:signin:::devtools/same-device",
    }
    (cache / f"{generate_login_cache_key(SESSION)}.json").write_text(json.dumps(token))
    config = tmp_path / "config"
    config.write_text(
        f"[profile owner]\nlogin_session = {SESSION}\nregion = us-east-1\n\n"
        f"[profile dev]\nrole_arn = {ROLE}\nsource_profile = owner\nregion = us-east-1\n"
    )
    for name in (
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
        "AWS_SESSION_TOKEN",
        "AWS_PROFILE",
        "AWS_DEFAULT_PROFILE",
        "AWS_ENDPOINT_URL",
        "AWS_ENDPOINT_URL_DYNAMODB",
    ):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("AWS_CONFIG_FILE", str(config))
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", str(tmp_path / "no-credentials"))
    monkeypatch.setenv("AWS_LOGIN_CACHE_DIRECTORY", str(cache))
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)  # the seed's client is built from boto3's default session
    yield
    boto3.DEFAULT_SESSION = None


@pytest.mark.usefixtures("login_profiles")
def test_an_aws_login_profile_gives_its_cached_session() -> None:
    """The fault itself: without botocore's crt extra this raised MissingDependencyException."""
    credentials = boto3.Session(profile_name="owner").get_credentials()
    assert credentials is not None
    assert credentials.method == "login"
    assert credentials.get_frozen_credentials().access_key == KEY_ID


@pytest.mark.usefixtures("login_profiles")
def test_the_seeds_dev_client_assumes_its_role_from_an_aws_login_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    """As `scripts/seed.sh dev` runs with AWS_PROFILE=mypaisa-dev: the seed's own client, built with the default
    chain, assumes the role from the `aws login` session and reaches dev's table (moto's, never AWS's)."""
    monkeypatch.setenv("AWS_PROFILE", "dev")
    with mock_aws(config={"core": {"mock_credentials": False}}):  # no keys of moto's own in the environment
        target = SeedTarget("dev", DEV_TABLE, None, "us-east-1", "household", V5)
        client = wiring.client_for(target)
        assert client.list_tables()["TableNames"] == []
        identity = boto3.client("sts").get_caller_identity()  # pyright: ignore[reportUnknownMemberType]
        assert ":assumed-role/mypaisa-dev-developer/" in identity["Arn"]

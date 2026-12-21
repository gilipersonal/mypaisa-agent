"""MA-148 (docs/backend/files-design.md §3): the kept files' settings and wiring. Every setting is optional, so an app
with none starts (the owner's running api has `MYPAISA_S3_ENDPOINT` and no bucket, and must still start); a bucket is
this environment's; the endpoints are the laptop's alone, the compose host allowed for the api's, loopback alone for
the link's; a bucket on the laptop needs both, so no client there reaches AWS's S3. The container builds S3's file
store only where a bucket is named: on the laptop over the stand-in with the dummy pair, its links signed for loopback;
deployed with the default chain. Nothing is called."""

from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest
from pydantic import ValidationError

from mypaisa_agent.api.container import build_container, file_store
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.documents import OPEN_FOR, Mime
from mypaisa_agent.gateways.s3 import S3FileStore

LOCAL: dict[str, Any] = {
    "environment": "local",
    "documents_bucket_name": "mypaisa-local-documents",
    "s3_endpoint": "http://s3:7070",
    "s3_link_endpoint": "http://127.0.0.1:7070",
}
NOWHERE = "http://127.0.0.1:8000"


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_DEFAULT_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_S3"):
        monkeypatch.delenv(name, raising=False)


def test_ma148_no_file_setting_at_all_still_starts() -> None:
    settings = Settings()
    assert (settings.documents_bucket_name, settings.s3_endpoint, settings.s3_link_endpoint) == (None, None, None)
    assert file_store(settings) is None


def test_ma148_the_owners_running_api_with_its_old_s3_endpoint_and_no_bucket_still_starts() -> None:
    settings = Settings(environment="local", s3_endpoint="http://aws:5000")
    assert file_store(settings) is None


def test_ma148_the_laptops_settings_read_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MYPAISA_DOCUMENTS_BUCKET_NAME", "mypaisa-local-documents")
    monkeypatch.setenv("MYPAISA_S3_ENDPOINT", "http://s3:7070")
    monkeypatch.setenv("MYPAISA_S3_LINK_ENDPOINT", "http://127.0.0.1:7070")
    settings = Settings()
    assert (settings.documents_bucket_name, settings.s3_endpoint, settings.s3_link_endpoint) == (
        "mypaisa-local-documents",
        "http://s3:7070",
        "http://127.0.0.1:7070",
    )


@pytest.mark.parametrize(
    ("changes", "words"),
    [
        ({"documents_bucket_name": "mypaisa-dev-documents"}, "mypaisa-local-"),
        ({"documents_bucket_name": "Not A Bucket"}, "mypaisa-local-"),
        ({"s3_link_endpoint": "http://s3:7070"}, "on this machine"),
        ({"s3_link_endpoint": "http://localhost.evil.example:7070"}, "on this machine"),
        ({"s3_link_endpoint": None}, "needs s3_endpoint and s3_link_endpoint"),
        ({"s3_endpoint": None, "s3_link_endpoint": None}, "needs s3_endpoint and s3_link_endpoint"),
        ({"s3_endpoint": None}, "set both"),
        ({"s3_endpoint": "ftp://s3:7070"}, "address with a host"),
        ({"s3_endpoint": "http://s3:7070/path"}, "no path"),
        ({"s3_link_endpoint": "http://127.0.0.1:99999"}, "address with a host"),
    ],
)
def test_ma148_the_laptops_file_settings_are_refused_at_start(changes: dict[str, Any], words: str) -> None:
    with pytest.raises(ValidationError, match=words):
        Settings.model_validate({**LOCAL, **changes})


@pytest.mark.parametrize("name", ["s3_endpoint", "s3_link_endpoint"])
def test_ma148_an_endpoint_anywhere_but_the_laptop_is_refused(name: str) -> None:
    with pytest.raises(ValidationError, match="only where environment is local"):
        Settings.model_validate(
            {"environment": "dev", "documents_bucket_name": "mypaisa-dev-documents", name: "http://127.0.0.1:7070"}
        )


def test_ma148_deployed_a_bucket_is_its_own_environments() -> None:
    assert Settings(environment="dev", documents_bucket_name="mypaisa-dev-documents").documents_bucket_name
    with pytest.raises(ValidationError, match="mypaisa-dev-"):
        Settings(environment="dev", documents_bucket_name="mypaisa-prod-documents")


@pytest.mark.anyio
async def test_ma148_on_the_laptop_the_store_writes_to_the_stand_in_and_signs_for_loopback() -> None:
    store = file_store(Settings.model_validate(LOCAL))
    assert isinstance(store, S3FileStore)
    link = await store.link("household/akash/2026/12/abc", name="slip.png", mime=Mime.PNG, expires_in=OPEN_FOR)
    parts = urlsplit(link)
    assert parts.netloc == "127.0.0.1:7070"
    assert parts.path == "/mypaisa-local-documents/household/akash/2026/12/abc"
    query = parse_qs(parts.query)
    assert query["X-Amz-Credential"][0].startswith("local/")  # the dummy pair: no real key id in a link
    assert query["X-Amz-Algorithm"] == ["AWS4-HMAC-SHA256"]
    client = store._client  # noqa: SLF001 - which host the store writes to  # pyright: ignore[reportPrivateUsage]
    assert client.meta.endpoint_url == "http://s3:7070"


@pytest.mark.anyio
async def test_ma148_deployed_one_client_with_the_default_chain_writes_and_signs() -> None:
    store = file_store(Settings(environment="dev", documents_bucket_name="mypaisa-dev-documents"))
    assert isinstance(store, S3FileStore)
    link = await store.link("household/akash/2026/12/abc", name="slip.png", mime=Mime.PNG, expires_in=OPEN_FOR)
    assert urlsplit(link).netloc == "mypaisa-dev-documents.s3.amazonaws.com"
    assert parse_qs(urlsplit(link).query)["X-Amz-Credential"][0].startswith("testing/")


def test_ma148_the_container_reads_the_kept_files_always_and_keeps_them_where_a_bucket_is_named() -> None:
    plain = build_container(Settings(environment="local", dynamodb_endpoint=NOWHERE))
    assert plain.documents is not None
    assert plain.files is None
    named = build_container(Settings.model_validate({**LOCAL, "dynamodb_endpoint": NOWHERE}))
    assert isinstance(named.files, S3FileStore)

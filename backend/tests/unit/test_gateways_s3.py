"""MA-148 (docs/backend/files-design.md §3): S3's file store, on moto in process (no test reaches AWS).

`put` writes once, with S3 checking the SHA-256: the same bytes again is no fault (a retry, and the owner's files after
`stack.sh reset --owner`), other bytes under the key a `ConflictError`, bytes that do not match their SHA-256 refused by
S3; a missing bucket or a store out of reach is a `FileStoreUnavailableError`. `link` signs a presigned GET with no call
to S3: five minutes, the type, `inline` with the name (`attachment` for a download, whatever the type), `no-store`,
signed for the signer's host (the laptop's loopback address). There is no delete. The files here are made up."""

import base64
import hashlib
from collections.abc import Iterator
from datetime import timedelta
from urllib.parse import parse_qs, urlsplit

import boto3
import pytest
from botocore.awsrequest import AWSPreparedRequest
from botocore.config import Config
from moto import mock_aws
from mypy_boto3_s3 import S3Client

from mypaisa_agent.core.errors import ConflictError, FileStoreUnavailableError
from mypaisa_agent.domain.documents import Mime
from mypaisa_agent.gateways.s3 import S3FileStore, checksum_of, disposition
from mypaisa_agent.repositories.documents import FileStore

pytestmark = pytest.mark.anyio

BUCKET = "mypaisa-test-documents"
KEY = "household/asha/2026/12/0123456789abcdef0123456789abcdef"
PNG = b"\x89PNG\r\n\x1a\n" + b"made-up pixels"


def s3_client(*, endpoint_url: str | None = None, key: str | None = None, config: Config | None = None) -> S3Client:
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    client: S3Client = make(
        "s3",
        region_name="us-east-1",
        endpoint_url=endpoint_url,
        aws_access_key_id=key,
        aws_secret_access_key=key,
        config=config,
    )
    return client


def sha(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_DEFAULT_REGION", "us-east-1")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_DEFAULT_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_S3", "AWS_SESSION_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


@pytest.fixture
def s3() -> Iterator[S3Client]:
    with mock_aws():
        client = s3_client(config=Config(signature_version="s3v4"))
        client.create_bucket(Bucket=BUCKET)
        yield client


async def test_ma148_put_keeps_the_bytes_with_their_checksum(s3: S3Client) -> None:
    store: FileStore = S3FileStore(s3, BUCKET)
    await store.put(KEY, PNG, sha256=sha(PNG), mime=Mime.PNG)
    got = s3.get_object(Bucket=BUCKET, Key=KEY, ChecksumMode="ENABLED")
    assert got["Body"].read() == PNG
    assert got["ContentType"] == "image/png"
    assert got.get("ChecksumSHA256") == base64.b64encode(hashlib.sha256(PNG).digest()).decode()


async def test_ma148_the_same_bytes_again_are_no_fault(s3: S3Client) -> None:
    """A retry, or the owner's file kept again after `stack.sh reset --owner`: S3 answers 412, the bytes match."""
    store = S3FileStore(s3, BUCKET)
    await store.put(KEY, PNG, sha256=sha(PNG), mime=Mime.PNG)
    await store.put(KEY, PNG, sha256=sha(PNG), mime=Mime.PNG)
    assert s3.get_object(Bucket=BUCKET, Key=KEY)["Body"].read() == PNG


async def test_ma148_other_bytes_under_a_kept_key_are_a_conflict_and_never_overwrite(s3: S3Client) -> None:
    store = S3FileStore(s3, BUCKET)
    await store.put(KEY, PNG, sha256=sha(PNG), mime=Mime.PNG)
    other = b"%PDF-1.7 made-up"
    with pytest.raises(ConflictError):
        await store.put(KEY, other, sha256=sha(other), mime=Mime.PDF)
    assert s3.get_object(Bucket=BUCKET, Key=KEY)["Body"].read() == PNG


async def test_ma148_s3_is_sent_the_sha256_to_check_the_bytes_against(s3: S3Client) -> None:
    """Real S3 refuses bytes that do not match the sum (BadDigest); moto does not check it, so the request is read."""
    sent: list[dict[str, str]] = []

    def capture(request: AWSPreparedRequest, **_: object) -> None:
        sent.append({k.lower(): v.decode() if isinstance(v, bytes) else v for k, v in request.headers.items()})

    s3.meta.events.register("before-send.s3.PutObject", capture)
    await S3FileStore(s3, BUCKET).put(KEY, PNG, sha256=sha(PNG), mime=Mime.PNG)
    (headers,) = sent
    assert headers["x-amz-checksum-sha256"] == checksum_of(sha(PNG))
    assert headers["if-none-match"] == "*"


async def test_ma148_a_missing_bucket_is_unavailable(s3: S3Client) -> None:
    store = S3FileStore(s3, "mypaisa-test-nowhere")
    with pytest.raises(FileStoreUnavailableError):
        await store.put(KEY, PNG, sha256=sha(PNG), mime=Mime.PNG)


async def test_ma148_a_store_out_of_reach_is_unavailable() -> None:
    quick = Config(connect_timeout=0.2, read_timeout=0.2, retries={"max_attempts": 1})
    client = s3_client(endpoint_url="http://127.0.0.1:9", config=quick)
    with pytest.raises(FileStoreUnavailableError):
        await S3FileStore(client, BUCKET).put(KEY, PNG, sha256=sha(PNG), mime=Mime.PNG)


async def test_ma148_the_link_opens_inline_for_five_minutes_never_cached(s3: S3Client) -> None:
    link = await S3FileStore(s3, BUCKET).link(KEY, name="slip.png", mime=Mime.PNG, expires_in=timedelta(minutes=5))
    query = parse_qs(urlsplit(link).query)
    assert query["X-Amz-Expires"] == ["300"]
    assert query["response-content-type"] == ["image/png"]
    assert query["response-cache-control"] == ["no-store"]
    assert query["response-content-disposition"] == ["inline; filename=\"slip.png\"; filename*=UTF-8''slip.png"]
    assert urlsplit(link).path.endswith(KEY)


@pytest.mark.parametrize(("name", "mime"), [("slip.png", Mime.PNG), ("slip.pdf", Mime.PDF)])
async def test_ma148_a_downloads_link_saves_the_file_under_its_name(s3: S3Client, name: str, mime: Mime) -> None:
    store = S3FileStore(s3, BUCKET)
    link = await store.link(KEY, name=name, mime=mime, expires_in=timedelta(minutes=5), attachment=True)
    query = parse_qs(urlsplit(link).query)
    assert query["response-content-disposition"] == [f"attachment; filename=\"{name}\"; filename*=UTF-8''{name}"]
    assert query["response-content-type"] == [mime.value]
    assert query["response-cache-control"] == ["no-store"]
    assert query["X-Amz-Expires"] == ["300"]


async def test_ma148_the_link_is_signed_for_the_browsers_host() -> None:
    """On the laptop the api writes to the compose host and signs for loopback: a signature covers its host."""
    local = Config(signature_version="s3v4", s3={"addressing_style": "path"})

    def client(endpoint: str) -> S3Client:
        return s3_client(endpoint_url=endpoint, key="local", config=local)

    store = S3FileStore(client("http://s3:7070"), BUCKET, signer=client("http://127.0.0.1:7070"))
    link = await store.link(KEY, name="slip.pdf", mime=Mime.PDF, expires_in=timedelta(minutes=5))
    parts = urlsplit(link)
    assert (parts.scheme, parts.netloc, parts.path) == ("http", "127.0.0.1:7070", f"/{BUCKET}/{KEY}")


async def test_ma148_a_link_is_for_a_while(s3: S3Client) -> None:
    with pytest.raises(ValueError, match="at least a second"):
        await S3FileStore(s3, BUCKET).link(KEY, name="a", mime=Mime.PNG, expires_in=timedelta(0))


def test_ma148_a_names_disposition_is_safe_and_keeps_the_name() -> None:
    shown = disposition('ra"vi\\s slip ₹.pdf', Mime.PDF)
    assert shown.startswith('inline; filename="ra_vi_s slip _.pdf"; ')
    assert shown.endswith("filename*=UTF-8''ra%22vi%5Cs%20slip%20%E2%82%B9.pdf")


def test_ma148_a_downloads_disposition_is_an_attachment_with_the_same_safe_name() -> None:
    shown = disposition('ra"vi\\s slip ₹.pdf', Mime.PDF, attachment=True)
    assert shown == "attachment; filename=\"ra_vi_s slip _.pdf\"; filename*=UTF-8''ra%22vi%5Cs%20slip%20%E2%82%B9.pdf"
    assert disposition("slip.png", Mime.PNG).startswith("inline; ")


def test_ma148_a_checksum_is_the_raw_digest_in_base64() -> None:
    assert checksum_of(sha(PNG)) == base64.b64encode(hashlib.sha256(PNG).digest()).decode()


def test_ma148_the_store_has_no_delete() -> None:
    """Nothing kept is ever removed (§4.6): the adapter offers no way to."""
    names = {n for n in dir(S3FileStore) if not n.startswith("_")}
    assert names == {"put", "link"}

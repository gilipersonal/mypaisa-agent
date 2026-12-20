"""The kept files' bytes, in S3 (MA-148, docs/backend/files-design.md §3): `repositories/documents.py`'s `FileStore`.

`put` writes once: `put_object` with `ChecksumSHA256` (and its algorithm named, so the checksum is kept with the
object and read back), so S3 checks the bytes against the SHA-256 worked out before it
takes them, and `IfNoneMatch="*"`, so nothing already under the key is overwritten. A key that is taken is read back
(`head_object` with its checksum): the same bytes there is a retry and no fault; other bytes, a `ConflictError`. S3
out of reach, a missing bucket, a refused call or throttling is a `FileStoreUnavailableError`, never a fallback.

`link` signs a presigned GET with no call to S3: five minutes, the file's type, `inline` for an image or a PDF (else
`attachment`) with its name, and `no-store`; a download's link (`attachment=True`) is always `attachment`, so the
browser saves the file under its name. It is signed by `signer`, a client for the host the browser reaches: on
the laptop the stand-in's loopback address (a signature covers its host), deployed the same client as `put`'s.

There is no delete, on purpose: nothing kept is ever removed (§4.6). botocore's loggers are held at WARNING
(`gateways/ssm.py`'s `quiet_aws_logs`), so no request or link reaches a log line."""

import asyncio
import base64
from datetime import timedelta
from typing import TYPE_CHECKING, Final
from urllib.parse import quote

from botocore.exceptions import (
    ClientError,
    CredentialRetrievalError,
    NoCredentialsError,
    PartialCredentialsError,
    ReadTimeoutError,
)
from botocore.exceptions import ConnectionError as BotoConnectionError

from mypaisa_agent.core.errors import ConflictError, FileStoreUnavailableError
from mypaisa_agent.domain.documents import Mime
from mypaisa_agent.gateways.ssm import quiet_aws_logs

if TYPE_CHECKING:
    from mypy_boto3_s3 import S3Client

INLINE: Final = frozenset({Mime.JPEG, Mime.PNG, Mime.WEBP, Mime.HEIC, Mime.PDF})  # opened in the browser, not saved
NO_STORE: Final = "no-store"
TAKEN: Final = frozenset({"PreconditionFailed"})  # IfNoneMatch="*" and the key is taken
UNAVAILABLE_CODES: Final = frozenset(
    {
        "NoSuchBucket",
        "AccessDenied",
        "AllAccessDisabled",
        "InvalidAccessKeyId",
        "SignatureDoesNotMatch",
        "ExpiredToken",
        "TokenRefreshRequired",
        "SlowDown",
        "ServiceUnavailable",
        "InternalError",
        "RequestTimeout",
        "ConditionalRequestConflict",  # another write to the same key is in flight: try again
    }
)
_UNREACHABLE: Final = (
    BotoConnectionError,
    ReadTimeoutError,
    NoCredentialsError,
    PartialCredentialsError,
    CredentialRetrievalError,
)
NOT_REACHED: Final = "The file store cannot be reached just now: nothing was kept."
NOT_OPENED: Final = "The file cannot be opened just now."
KEPT_OTHERWISE: Final = "Another file is already kept under that key."
_ASCII_SHOWN: Final = range(0x20, 0x7F)


def checksum_of(sha256_hex: str) -> str:
    """A SHA-256 as S3 takes it: the raw digest, base64."""
    return base64.b64encode(bytes.fromhex(sha256_hex)).decode()


def disposition(name: str, mime: Mime, *, attachment: bool = False) -> str:
    """`inline` for a type the browser shows, else `attachment`, and always `attachment` for a download, with the
    file's name: an ASCII stand-in in `filename` and the name itself, UTF-8 and percent-encoded, in `filename*`
    (RFC 6266)."""
    how = "inline" if mime in INLINE and not attachment else "attachment"
    plain = "".join(c if ord(c) in _ASCII_SHOWN and c not in '"\\' else "_" for c in name)
    return f"{how}; filename=\"{plain}\"; filename*=UTF-8''{quote(name, safe='')}"


def _code(error: ClientError) -> str:
    return str(error.response.get("Error", {}).get("Code", ""))


class S3FileStore:
    """The `FileStore` port over `bucket`: `client` writes and reads back; `signer` (else `client`) signs links."""

    __slots__ = ("_bucket", "_client", "_signer")

    def __init__(self, client: S3Client, bucket: str, *, signer: S3Client | None = None) -> None:
        quiet_aws_logs()
        self._client = client
        self._bucket = bucket
        self._signer = signer or client

    async def put(self, key: str, content: bytes, *, sha256: str, mime: Mime) -> None:
        checksum = checksum_of(sha256)
        try:
            await asyncio.to_thread(
                lambda: self._client.put_object(
                    Bucket=self._bucket,
                    Key=key,
                    Body=content,
                    ContentType=mime.value,
                    ChecksumAlgorithm="SHA256",
                    ChecksumSHA256=checksum,
                    IfNoneMatch="*",
                )
            )
        except ClientError as error:
            code = _code(error)
            if code in TAKEN:
                await self._same(key, checksum)
                return
            if code in UNAVAILABLE_CODES:
                raise FileStoreUnavailableError(NOT_REACHED) from error
            raise
        except _UNREACHABLE as error:
            raise FileStoreUnavailableError(NOT_REACHED) from error

    async def _same(self, key: str, checksum: str) -> None:
        """The key is taken: the bytes there are these (a retry), or a `ConflictError`."""
        try:
            head = await asyncio.to_thread(
                lambda: self._client.head_object(Bucket=self._bucket, Key=key, ChecksumMode="ENABLED")
            )
        except ClientError as error:
            if _code(error) in UNAVAILABLE_CODES:
                raise FileStoreUnavailableError(NOT_REACHED) from error
            raise
        except _UNREACHABLE as error:
            raise FileStoreUnavailableError(NOT_REACHED) from error
        if head.get("ChecksumSHA256") != checksum:
            raise ConflictError(KEPT_OTHERWISE)

    async def link(self, key: str, *, name: str, mime: Mime, expires_in: timedelta, attachment: bool = False) -> str:
        seconds = int(expires_in.total_seconds())
        if seconds <= 0:
            msg = "a link works for a while: expires_in is at least a second"
            raise ValueError(msg)
        params = {
            "Bucket": self._bucket,
            "Key": key,
            "ResponseContentType": mime.value,
            "ResponseContentDisposition": disposition(name, mime, attachment=attachment),
            "ResponseCacheControl": NO_STORE,
        }
        try:
            return await asyncio.to_thread(
                lambda: self._signer.generate_presigned_url("get_object", Params=params, ExpiresIn=seconds)
            )
        except _UNREACHABLE as error:  # no credentials to sign with
            raise FileStoreUnavailableError(NOT_OPENED) from error

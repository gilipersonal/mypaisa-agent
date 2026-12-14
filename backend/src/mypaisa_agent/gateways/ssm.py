"""The broker key, from SSM (MA-185; docs/backend/auth-design.md §2, §4.4 and §6.2).

`SsmBrokerKey` is the `BrokerKey` port. Its SecureString is read once, decrypted, at run time (`load`, which the app
runs at start-up, so the composition root calls nothing while it builds), decoded by `identity/broker.py`'s
`key_from_parameter` (the placeholder, anything not base64 and a key under 32 bytes are refused, as the trigger
refuses them), and kept in memory. It is used only through `mac`, which is `identity/broker.py`'s `digest`, the one MAC
builder; it is never returned, logged, shown by `repr` or `str`, or pickled.

Before `load`, `mac` raises: a sign-in never runs on a key that was not read. SSM out of reach, throttling, expired or
missing credentials, a parameter that does not exist and a key that cannot be used are each a
`SignInUnavailableError`; an error SSM has no reason to send is raised as boto3 raised it.

botocore logs every response body at DEBUG, GetParameter's decrypted value with it (MA-109 R1-f5): `quiet_aws_logs`
holds its loggers and urllib3's at WARNING, whatever the root logger is set to. Every gateway runs it when made."""

import asyncio
import logging
from typing import TYPE_CHECKING, Final, NoReturn, override

from botocore.exceptions import (
    ClientError,
    CredentialRetrievalError,
    NoCredentialsError,
    PartialCredentialsError,
    ReadTimeoutError,
)
from botocore.exceptions import ConnectionError as BotoConnectionError

from mypaisa_agent.core.errors import SignInUnavailableError
from mypaisa_agent.identity import broker

if TYPE_CHECKING:
    from mypy_boto3_ssm import SSMClient

QUIET_LOGGERS: Final = ("botocore", "urllib3")  # they log request and response bodies at DEBUG

# SSM's (and KMS's and IAM's) words for a key that cannot be read here: each a 503, never a fallback.
UNAVAILABLE_CODES: Final = frozenset(
    {
        "ParameterNotFound",
        "ParameterVersionNotFound",
        "InvalidKeyId",
        "AccessDeniedException",
        "ThrottlingException",
        "TooManyUpdates",
        "InternalServerError",
        "ServiceUnavailable",
        "ExpiredTokenException",
        "UnrecognizedClientException",
        "KMSAccessDeniedException",
        "KMSDisabledException",
        "KMSInvalidStateException",
        "KMSNotFoundException",
    }
)
_UNREACHABLE: Final = (
    BotoConnectionError,
    ReadTimeoutError,
    NoCredentialsError,
    PartialCredentialsError,
    CredentialRetrievalError,
)

NOT_READ: Final = "The broker key cannot be read just now: sign-in is not available."
NOT_LOADED: Final = "The broker key was not read at start: sign-in is not set up here."


def quiet_aws_logs() -> None:
    """Hold botocore's and urllib3's loggers at WARNING, so no response body (a key, a token) reaches a log line."""
    for name in QUIET_LOGGERS:
        logging.getLogger(name).setLevel(logging.WARNING)


def _unavailable(detail: str, error: Exception) -> NoReturn:
    raise SignInUnavailableError(detail) from error


class SsmBrokerKey:
    """The `BrokerKey` port over the SecureString `name` (`Settings.broker_key_param`). `client` reads it with
    decryption, once, at `load`."""

    __slots__ = ("_client", "_key", "_lock", "_name")

    def __init__(self, client: SSMClient, name: str) -> None:
        quiet_aws_logs()
        self._client = client
        self._name = name
        self._key: bytes | None = None
        self._lock = asyncio.Lock()

    @override
    def __repr__(self) -> str:
        return f"SsmBrokerKey(name={self._name!r}, loaded={self._key is not None})"

    __str__ = __repr__

    @override
    def __reduce__(self) -> NoReturn:
        msg = "the broker key is never pickled"
        raise TypeError(msg)

    @property
    def loaded(self) -> bool:
        return self._key is not None

    async def load(self) -> None:
        """Read the key from SSM, decrypted, and keep it: once; a second call reads nothing."""
        async with self._lock:
            if self._key is not None:
                return
            value = await self._read()
            try:
                self._key = broker.key_from_parameter(value)
            except broker.BrokerKeyError as error:  # its words name the fault, never the value
                raise SignInUnavailableError(str(error)) from error

    async def _read(self) -> str:
        try:
            out = await asyncio.to_thread(lambda: self._client.get_parameter(Name=self._name, WithDecryption=True))
        except ClientError as error:
            code = str(error.response.get("Error", {}).get("Code", ""))
            if code in UNAVAILABLE_CODES:
                _unavailable(NOT_READ, error)
            raise
        except _UNREACHABLE as error:
            _unavailable(NOT_READ, error)
        value = out.get("Parameter", {}).get("Value")
        if value is None:
            raise SignInUnavailableError(NOT_READ)
        return value

    def mac(self, message: bytes) -> bytes:
        """HMAC-SHA256 of `message` under the key, raw (32 bytes), by `identity/broker.py`'s `digest`."""
        if self._key is None:
            raise SignInUnavailableError(NOT_LOADED)
        return broker.digest(self._key, message)

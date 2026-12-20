"""Settings, read once from the environment.

Every value comes from a `MYPAISA_` environment variable or its default. A secret never lives here: code reads
it from SSM at run time (CLAUDE.md, ARCHITECTURE §13).

Sign-in's settings (MA-75, MA-185, MA-417; docs/backend/auth-design.md §5.3, §5.6, §6.1 and §6.6) hold no secret
either: Google's and Cognito's client ids are public (OQ-5), and the broker key is named by its SSM parameter, read at
run time. Each is optional, so an app with none of them still builds; with no broker its sign-in answers 503 (§5.6).
What they hold is checked here, so a mistake stops the process at start rather than a sign-in later:

- `web_origin` is exactly what a browser sends as `Origin`: a scheme, a lower-case host and a port only when it is not
  the scheme's own, with no path. It is HTTPS, but on the laptop, where stub mode serves `http://localhost:5173`.
- `passkey_rp_id` is the origin's host or a parent domain it ends in, as a browser allows (§6.3).
- `session_cookie_secure=False` (the plain-HTTP `mp_session` cookie, §5.3) is refused unless `environment` is local:
  planted test 5's settings half (§6.6).
- `local_auth` is the laptop's sign-in mode (§6.1): `stub` for tests and agents, `cognito` for people. It is refused
  unless `environment` is local, and `stub` is refused beside any Cognito setting (§6.4, item 4).

The kept files' store (MA-148, docs/backend/files-design.md §3) is named by `documents_bucket_name`, a
`mypaisa-<environment>-*` bucket; with none, nothing is kept or opened here (503 `files_unavailable`), whatever else
is set. On the laptop alone, `s3_endpoint` names the S3 stand-in the api writes to (the compose network's host, so not
loopback) and `s3_link_endpoint` the same store as the browser reaches it, on loopback, since a link's signature
covers its host. The laptop never builds a client for AWS's own S3: a bucket named there needs both endpoints; an
endpoint anywhere but the laptop is refused. Each is optional, so an app with none still starts.
"""

import ipaddress
import re
from functools import lru_cache
from typing import Final, Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from mypaisa_agent import __version__

type Environment = Literal["local", "dev", "prod"]
type LocalAuth = Literal["stub", "cognito"]

DEFAULT_PORTS: Final = {"https": 443, "http": 80}
_LABEL: Final = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
_TOP: Final = r"[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?"  # a top label starts with a letter, so no IP literal passes
_HOST: Final = re.compile(rf"(?:{_LABEL}\.)*{_TOP}")  # a DNS name in lower case, with no trailing dot
GOOGLE_CLIENT_SUFFIX: Final = ".apps.googleusercontent.com"
_GOOGLE_CLIENT: Final = re.compile(r"[0-9A-Za-z-]{1,128}" + re.escape(GOOGLE_CLIENT_SUFFIX))
_POOL_ID: Final = re.compile(r"([a-z]{2}(?:-[a-z]+)+-[0-9])_[0-9A-Za-z]{1,40}")  # AWS's form: <region>_<id>
_CLIENT_ID: Final = re.compile(r"[0-9A-Za-z]{1,128}")
# The broker key's SSM name (§2, §4.4): /mypaisa-agent/<env>/auth/<name>. The laptop's key is dev's `local_broker_key`.
_BROKER_PARAM: Final = re.compile(r"/mypaisa-agent/(dev|prod)/auth/[a-z_]{1,64}")
_KEYS_UNDER: Final = {"local": "dev", "dev": "dev", "prod": "prod"}
MAX_COOKIE_DAYS: Final = 400  # browsers cap a cookie's Max-Age at 400 days
_BUCKET: Final = re.compile(r"[a-z0-9][a-z0-9-]{1,61}[a-z0-9]")  # an S3 bucket's name, without dots


def is_loopback(endpoint: str) -> bool:
    """An http(s) endpoint on this machine: `localhost`, or an address that is loopback."""
    parts = urlsplit(endpoint)
    host = parts.hostname
    if parts.scheme not in {"http", "https"} or host is None:
        return False
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def is_endpoint(endpoint: str) -> bool:
    """An http(s) URL with a host and nothing after it but a port."""
    parts = urlsplit(endpoint)
    try:
        _ = parts.port
    except ValueError:
        return False
    return (
        parts.scheme in {"http", "https"}
        and bool(parts.hostname)
        and parts.path in {"", "/"}
        and not (parts.query or parts.fragment or parts.username or parts.password)
    )


def origin_host(origin: str, *, plain_http: bool) -> str:
    """The host of `origin`, if `origin` is exactly as a browser sends it; a `ValueError` otherwise. `plain_http`
    allows `http://` beside `https://`."""
    parts = urlsplit(origin)
    schemes = {"https", "http"} if plain_http else {"https"}
    msg = (
        "the web origin is exactly what a browser sends as Origin: "
        + " or ".join(f"{s}://" for s in sorted(schemes, reverse=True))
        + ", a lower-case host, a port only if not the scheme's own, and no path"
    )
    try:
        port = parts.port
    except ValueError as error:  # a port that is not a number, or out of range
        raise ValueError(msg) from error
    host = parts.hostname or ""
    canonical = f"{parts.scheme}://{host}" + ("" if port is None else f":{port}")
    named = _HOST.fullmatch(host) is not None
    if parts.scheme not in schemes or not named or origin != canonical or port == DEFAULT_PORTS[parts.scheme]:
        raise ValueError(msg)
    return host


class Settings(BaseSettings):
    """The process's settings. Frozen: nothing changes them after start."""

    model_config = SettingsConfigDict(env_prefix="MYPAISA_", frozen=True, extra="ignore")

    environment: Environment = "local"
    version: str = __version__
    readiness_timeout_s: float = Field(default=2.0, gt=0, le=30)
    # Where the api's DynamoDB is (MA-388): an endpoint only for DynamoDB Local on the laptop; deployed, AWS's own.
    dynamodb_endpoint: str | None = None
    table_name: str | None = None  # None: mypaisa-{environment}-core, the table Terraform makes
    aws_region: str = "us-east-1"

    # Sign-in (auth-design §5.6). Public ids and names only: no secret.
    web_origin: str | None = None
    passkey_rp_id: str | None = None
    google_web_client_id: str | None = None
    cognito_pool_id: str | None = None
    cognito_web_client_id: str | None = None
    broker_key_param: str | None = None  # the SSM parameter's name, never its value
    session_cookie_secure: bool = True
    session_days: int = Field(default=30, ge=1, le=MAX_COOKIE_DAYS)  # absolute (OQ-9)
    session_idle_days: int = Field(default=7, ge=1, le=MAX_COOKIE_DAYS)  # since last seen (OQ-9)
    local_auth: LocalAuth | None = None  # the laptop's mode (§6.1); None everywhere else

    # The kept files (MA-148). A bucket's name, and on the laptop alone the S3 stand-in's two addresses: no secret.
    documents_bucket_name: str | None = None
    s3_endpoint: str | None = None  # the laptop's S3 stand-in, as the api reaches it
    s3_link_endpoint: str | None = None  # the same, as the browser reaches it: loopback

    @field_validator("google_web_client_id")
    @classmethod
    def _google_client(cls, client_id: str | None) -> str | None:
        if client_id is not None and not _GOOGLE_CLIENT.fullmatch(client_id):
            msg = f"Google's web client id ends {GOOGLE_CLIENT_SUFFIX}"
            raise ValueError(msg)
        return client_id

    @field_validator("cognito_web_client_id")
    @classmethod
    def _cognito_client(cls, client_id: str | None) -> str | None:
        if client_id is not None and not _CLIENT_ID.fullmatch(client_id):
            msg = "a Cognito app client id is letters and digits"
            raise ValueError(msg)
        return client_id

    @model_validator(mode="after")
    def _sign_in(self) -> Self:
        local = self.environment == "local"
        self._check_origin(local=local)
        if not self.session_cookie_secure and not local:
            msg = "session_cookie_secure=False (a cookie without Secure) is for the laptop alone"
            raise ValueError(msg)
        if self.session_idle_days > self.session_days:
            msg = "a session cannot stay idle longer than it lasts"
            raise ValueError(msg)
        if self.cognito_pool_id is not None:
            found = _POOL_ID.fullmatch(self.cognito_pool_id)
            if found is None or found.group(1) != self.aws_region:
                msg = f"the Cognito pool id is <region>_<id>, in {self.aws_region}"
                raise ValueError(msg)
        if self.broker_key_param is not None:
            found = _BROKER_PARAM.fullmatch(self.broker_key_param)
            if found is None or found.group(1) != _KEYS_UNDER[self.environment]:
                msg = f"the broker key's parameter is /mypaisa-agent/{_KEYS_UNDER[self.environment]}/auth/<name>"
                raise ValueError(msg)
        self._check_local_auth(local=local)
        self._check_files(local=local)
        return self

    def _check_files(self, *, local: bool) -> None:
        """The kept files' settings (MA-148): a bucket of this environment's; endpoints on the laptop alone, the
        link's on loopback; and a bucket on the laptop only with both endpoints, so no client there reaches AWS's S3."""
        bucket = self.documents_bucket_name
        if bucket is not None and (
            not _BUCKET.fullmatch(bucket) or not bucket.startswith(f"mypaisa-{self.environment}-")
        ):
            msg = f"the documents bucket is a mypaisa-{self.environment}-* bucket"
            raise ValueError(msg)
        for name, endpoint in (("s3_endpoint", self.s3_endpoint), ("s3_link_endpoint", self.s3_link_endpoint)):
            if endpoint is None:
                continue
            if not local:
                msg = f"{name} is the laptop's S3 stand-in: only where environment is local"
                raise ValueError(msg)
            if not is_endpoint(endpoint):
                msg = f"{name} is an http(s) address with a host, and no path"
                raise ValueError(msg)
        if self.s3_link_endpoint is not None and not is_loopback(self.s3_link_endpoint):
            msg = "s3_link_endpoint is on this machine (localhost or a loopback address): the browser opens it"
            raise ValueError(msg)
        if self.s3_link_endpoint is not None and self.s3_endpoint is None:
            msg = "s3_link_endpoint names the S3 stand-in s3_endpoint names; set both"
            raise ValueError(msg)
        if local and bucket is not None and (self.s3_endpoint is None or self.s3_link_endpoint is None):
            msg = "on the laptop a documents bucket needs s3_endpoint and s3_link_endpoint: it never reaches AWS's S3"
            raise ValueError(msg)

    def _check_origin(self, *, local: bool) -> None:
        if self.web_origin is None:
            if self.passkey_rp_id is not None:
                msg = "a passkey relying party needs the web origin it belongs to"
                raise ValueError(msg)
            return
        host = origin_host(self.web_origin, plain_http=local)
        rp_id = self.passkey_rp_id
        if rp_id is None:
            return
        if rp_id != host and ("." not in rp_id or not host.endswith(f".{rp_id}")):
            msg = "the passkey relying party is the web origin's host or a parent domain it ends in"
            raise ValueError(msg)

    def _check_local_auth(self, *, local: bool) -> None:
        if self.local_auth is None:
            return
        if not local:
            msg = "local_auth (stub or cognito) is the laptop's sign-in mode: only where environment is local"
            raise ValueError(msg)
        cognito = (self.cognito_pool_id, self.cognito_web_client_id, self.broker_key_param)
        if self.local_auth == "stub" and any(v is not None for v in cognito):
            msg = "stub mode runs with no Cognito setting at all (auth-design §6.4)"
            raise ValueError(msg)

    @property
    def table(self) -> str:
        """The single table's name: `table_name` if set, else `mypaisa-{environment}-core`."""
        return self.table_name or f"mypaisa-{self.environment}-core"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

"""The fixed facts of the local stack. Everything binds to loopback, and every AWS call goes to a stand-in: moto in
this process, or since MA-387 the containers of `compose.yaml` (DynamoDB Local, ElasticMQ, a moto server, and since
MA-148 versitygw for S3)."""

import os
from dataclasses import dataclass
from datetime import date
from ipaddress import ip_address
from pathlib import Path
from urllib.parse import urlsplit

HOST = "127.0.0.1"
API_PORT = 8787  # the port `docs/RESEARCH.md` §8.4 gives the Maestro flows
MOTO_PORT = 8788
# Inside `compose.yaml` the app reaches its stand-ins by these service names, and nothing else (MA-387; `s3`, MA-148).
DOCKER_HOSTS = frozenset({"ddb", "sqs", "aws", "s3", "otel", "prices"})
# versitygw, compose.yaml's `s3` service, on its own port on 127.0.0.1 (MA-148): the laptop's view of the files.
S3_PORT = 7070
REGION = "us-east-1"
TABLE = "mypaisa-local-core"
# The four buckets Terraform makes (infra/modules/mypaisa/s3.tf), under local names; a test holds the two equal.
BUCKET_PARTS = ("documents", "exports", "imports", "site")
BUCKETS = tuple(f"mypaisa-local-{part}" for part in BUCKET_PARTS)
BUCKET = "mypaisa-local-documents"  # where a member's files go (ARCHITECTURE §4.6)
UPDATES_QUEUE = "mypaisa-local-updates.fifo"
OUTBOX_QUEUE = "mypaisa-local-outbox.fifo"
WORK_QUEUE = "mypaisa-local-work"
# Each queue's dead-letter queue, as docker/elasticmq.conf declares them; a test holds the two equal.
DEAD_LETTER_QUEUES = {
    UPDATES_QUEUE: "mypaisa-local-updates-dlq.fifo",
    OUTBOX_QUEUE: "mypaisa-local-outbox-dlq.fifo",
    WORK_QUEUE: "mypaisa-local-work-dlq",
}
QUEUES = (UPDATES_QUEUE, OUTBOX_QUEUE, WORK_QUEUE, *DEAD_LETTER_QUEUES.values())

# The stub's members, as `docs/RESEARCH.md` §8.4 names them for MYPAISA_AUTH_STUB. They stand in for the chat's journey;
# they are no member of the seeded household, so Home's reads answer them 403 (MA-388).
MEMBERS = {"owner_arun": "owner", "member_asha": "member", "viewer_guest": "viewer"}

# The household the seed writes by default (MA-110), whose members also sign in here and read Home (MA-388).
PORTFOLIO = "household"

# The laptop's two sign-in modes (MA-417, docs/backend/auth-design.md §6.1): MYPAISA_LOCAL_AUTH=stub, for tests and
# agents on household-v5 alone, or cognito, for people. Unset, the local app runs in stub mode; stack.sh always sets it.
LOCAL_AUTH = "MYPAISA_LOCAL_AUTH"
STUB = "stub"
COGNITO = "cognito"
# Stub mode's page (§6.3): the web app over plain HTTP. MYPAISA_WEB_ORIGIN names another, such as Playwright's preview.
STUB_ORIGIN = "http://localhost:5173"
# Cognito mode's page and passkey relying party (§6.3, OQ-3): the laptop's own HTTPS host, served on 443.
LAPTOP_HOST = "local.dashboard-dev.mypaisapp.com"
LAPTOP_ORIGIN = f"https://{LAPTOP_HOST}"
# Playwright's preview (`pnpm --dir web preview`), the page e2e and QA sign in from in stub mode, and the variable that
# names another stub-mode page (`local_settings` in app.py; compose.yaml passes it to the api).
E2E_ORIGIN = "http://localhost:4173"
WEB_ORIGIN = "MYPAISA_WEB_ORIGIN"
# The documents bucket's one CORS rule (MA-148, docs/design/reviews/MA-148/decision.md, option A): the web app's viewer
# reads a kept file with pdf.js from its page, through the presigned link, so GET and HEAD, with Range asked and the
# headers pdf.js reads exposed, from the pages of the mode the api runs in alone (aws.py's documents_cors_origins, F7):
# Cognito mode's LAPTOP_ORIGIN; stub mode's STUB_ORIGIN, E2E_ORIGIN and MYPAISA_WEB_ORIGIN when set. No other bucket has
# a rule.
DOCUMENTS_CORS_METHODS = ("GET", "HEAD")
DOCUMENTS_CORS_ALLOWED_HEADERS = ("Range",)
DOCUMENTS_CORS_EXPOSE_HEADERS = (
    "Content-Type",
    "Content-Length",
    "Content-Disposition",
    "Accept-Ranges",
    "Content-Range",
)
DOCUMENTS_CORS_MAX_AGE_S = 300
# The laptop's pool, mypaisa-local-users (infra/modules/mypaisa/cognito.tf, MA-109): its public ids, which dev's
# Terraform output `cognito_pools` gives once the release has applied it, and the dev Google web client's id (MA-143,
# the owner's to make). Public, so they live in reviewed code (OQ-5). Until each is set here, Cognito mode refuses to
# start, naming what is missing; stub mode needs none of them.
LOCAL_POOL_ID: str | None = "us-east-1_927dNRXcw"  # mypaisa-local-users, read 14 Dec 2026
LOCAL_WEB_CLIENT_ID: str | None = "2g8s2idnmajodl7ug1c8u273q3"  # mypaisa-local-web
# The dev Google web client "MyPaisa dev web" (MA-143, made 14 Dec 2026 in the Google Cloud project MyPaisa Dev,
# emergency-766), whose authorised origins are https://dashboard-dev.mypaisapp.com and LAPTOP_ORIGIN. MyPaisa uses no
# client secret.
GOOGLE_WEB_CLIENT_ID: str | None = "568205030327-6qcsauvfdarl0v2ia1a1n6169cv2ktql.apps.googleusercontent.com"
LOCAL_BROKER_KEY_PARAM = "/mypaisa-agent/dev/auth/local_broker_key"  # its name only; the api reads it from SSM
# What a stub-mode process must not find in its environment (§6.4 item 4): any AWS credential, profile or way to get
# one. stack.sh refuses `up` with any of them set, and the stub's process refuses to start beside one.
AWS_CREDENTIAL_VARIABLES = (
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_SESSION_TOKEN",
    "AWS_SECURITY_TOKEN",
    "AWS_PROFILE",
    "AWS_DEFAULT_PROFILE",
    "AWS_ROLE_ARN",
    "AWS_WEB_IDENTITY_TOKEN_FILE",
    "AWS_CONTAINER_CREDENTIALS_FULL_URI",
    "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI",
)

# The household's day on the laptop (MA-388, S6): MYPAISA_LOCAL_TODAY=YYYY-MM-DD pins it, so Home on the laptop can be
# set beside the stub's day (the lead sets 2026-12-02); unset, the system clock's.
LOCAL_TODAY = "MYPAISA_LOCAL_TODAY"


def local_today() -> date | None:
    """The day MYPAISA_LOCAL_TODAY pins, or None when it is unset or empty. Anything but an ISO day is refused."""
    text = os.environ.get(LOCAL_TODAY, "")
    if not text:
        return None
    try:
        day = date.fromisoformat(text)
    except ValueError:
        day = None
    if day is None or day.isoformat() != text:  # fromisoformat also reads 20261202 and 2026-W49-3
        message = f"{LOCAL_TODAY} is a day as YYYY-MM-DD, not {text!r}"
        raise ValueError(message)
    return day


# The single table's shape, the one Terraform makes (infra/modules/mypaisa/main.tf); a test holds the two equal.
TABLE_KEYS = (("pk", "HASH"), ("sk", "RANGE"))
TABLE_ATTRIBUTES = (("pk", "S"), ("sk", "S"))
TABLE_BILLING = "PAY_PER_REQUEST"
# The table's time to live, on, on this attribute (epoch seconds): the sign-in items' expiry (MA-393,
# docs/backend/auth-design.md §5.2). The code checks each deadline itself; the TTL only tidies.
TABLE_TTL_ATTRIBUTE = "expires_at"


# Docker writes this file into every container; an environment variable alone could be set on the laptop by mistake.
DOCKERENV = Path("/.dockerenv")


def in_docker() -> bool:
    """True inside `compose.yaml`'s `api` container: it sets MYPAISA_LOCAL_DOCKER=1, and Docker's own marker file is
    there (MA-387). Both, so the variable set on the laptop by hand never widens the bind or the allowed peers."""
    return os.environ.get("MYPAISA_LOCAL_DOCKER") == "1" and DOCKERENV.exists()


def is_loopback(host: str | None) -> bool:
    """A real loopback address, or the name for one. Anything unreadable is not loopback."""
    if host == "localhost":
        return True
    try:
        return ip_address(host or "").is_loopback
    except ValueError:
        return False


def is_private(host: str | None) -> bool:
    """A private address: in Docker, the host's requests reach the `api` container through the bridge's gateway."""
    try:
        return ip_address(host or "").is_private
    except ValueError:
        return False


def peer_allowed(peer: str | None) -> bool:
    """Who may call the local app: this machine; inside Docker also the bridge, as compose publishes the port on
    127.0.0.1 alone, so only this machine reaches it."""
    return is_loopback(peer) or (in_docker() and is_private(peer))


def require_loopback(endpoint: str) -> str:
    """Refuses an endpoint off this machine, so no fault here can ever reach real AWS. Inside Docker the stand-ins'
    own service names are allowed too, and nothing else."""
    host = urlsplit(endpoint).hostname
    if not is_loopback(host) and not (in_docker() and host in DOCKER_HOSTS):
        message = f"the local stack talks only to this machine, not {endpoint}"
        raise ValueError(message)
    return endpoint


@dataclass(frozen=True)
class Pacing:
    """How the stream behaves (ARCHITECTURE §19.5). Tests shorten the waits."""

    active_poll_s: float = 0.2
    idle_poll_s: float = 1.0
    heartbeat_s: float = 15.0
    max_stream_s: float = 14 * 60.0
    delta_flush_s: float = 0.2

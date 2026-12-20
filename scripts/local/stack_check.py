#!/usr/bin/env python3
# pyright: basic, reportTypedDictNotRequiredAccess=false
"""`stack.sh check` (MA-387): every service of compose.yaml answers on 127.0.0.1, and the api has made the table, the
queues and the buckets. It makes and changes nothing itself: the table, buckets and queues are looked up, never made,
and a missing one is a FAIL, as is a documents bucket without the viewer's CORS rule (MA-148). It touches household-v5's
database twice: one scratch key it writes, reads back and deletes, and one chat turn on viewer_guest's stream (the
scripted reply the journey reads back)."""

import json
import subprocess
import sys
import time
import uuid
from pathlib import Path
from typing import TYPE_CHECKING

import httpx
from botocore.exceptions import BotoCoreError, ClientError

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from local import aws, config

if TYPE_CHECKING:
    from mypy_boto3_s3 import S3Client

HOST = f"http://{config.HOST}"
COMPOSE = Path(__file__).resolve().parent / "compose.yaml"
JOURNEY_MEMBER = "viewer_guest"
JOURNEY_TIMEOUT_S = 20.0
HELLO = "Hello, I'm MyPaisa. This reply came from a recording."


class JourneyTimeoutError(Exception):
    """The reply to the journey's own message did not come back in time."""


def stream_head(dynamodb, member: str) -> int:  # noqa: ANN001 - boto3's client
    """The member's last stream event, read before sending, so the journey reads only what comes after it."""
    item = dynamodb.get_item(
        TableName=config.TABLE, Key={"pk": {"S": f"STREAM#{member}"}, "sk": {"S": "HEAD"}}, ConsistentRead=True
    ).get("Item")
    return int(item["seq"]["N"]) if item else 0


def journey(http: httpx.Client, dynamodb) -> str:  # noqa: ANN001 - boto3's client
    """MA-198's journey through the containers: the stub's sign-in, a message onto ElasticMQ's FIFO queue, the scripted
    reply through DynamoDB Local's stream log, read back over SSE. Reads only after the member's head taken before
    sending, and only the reply to its own client_id, so an earlier run's reply never passes. Returns the reply's
    words; raises JourneyTimeoutError when it does not come in JOURNEY_TIMEOUT_S."""
    api = f"{HOST}:8787"
    token = http.post(f"{api}/v1/auth/local", json={"member": JOURNEY_MEMBER}).raise_for_status().json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    head = stream_head(dynamodb, JOURNEY_MEMBER)
    client_id = f"check-{uuid.uuid4().hex}"
    http.post(
        f"{api}/v1/chat/messages", headers=headers, json={"client_id": client_id, "text": "Hello"}
    ).raise_for_status()
    deadline = time.monotonic() + JOURNEY_TIMEOUT_S
    event = ""
    with http.stream(
        "GET", f"{api}/v1/stream", headers=headers, params={"after": head}, timeout=JOURNEY_TIMEOUT_S
    ) as response:
        response.raise_for_status()
        for line in response.iter_lines():
            if time.monotonic() > deadline:
                break
            if line.startswith("event: "):
                event = line[7:]
            elif line.startswith("data: ") and event == "message":
                data = json.loads(line[6:])
                if data.get("id") == client_id:
                    return str(data["text"])
    message = f"no reply to {client_id} in {JOURNEY_TIMEOUT_S:.0f} s"
    raise JourneyTimeoutError(message)


def stream_running() -> bool:
    """Whether compose's `stream` service (the shipped image, `stack.sh up --images`) is running. Raises when
    `docker compose ps` itself fails, so the check never reads a failed command as "not running"."""
    listed = subprocess.run(  # noqa: S603 - fixed arguments, no shell
        ["docker", "compose", "-f", str(COMPOSE), "ps", "--status", "running", "--format", "running {{.Service}}"],  # noqa: S607
        capture_output=True,
        text=True,
        check=True,
        timeout=30,
    )
    return "running stream" in listed.stdout.splitlines()


class Report:
    """Each check's line, and the names of those that failed."""

    def __init__(self) -> None:
        self.failures: list[str] = []

    def ok(self, name: str, passed: bool, detail: str = "") -> None:  # noqa: FBT001
        print(f"{'ok  ' if passed else 'FAIL'} {name}{': ' + detail if detail and not passed else ''}")  # noqa: T201
        if not passed:
            self.failures.append(name)

    def read(self, name: str, call) -> object | None:  # noqa: ANN001 - a boto3 call
        """Runs a read; a missing resource, a refused call or a stand-in not answering is a FAIL, never raised."""
        try:
            return call()
        except ClientError as e:
            self.ok(name, passed=False, detail=e.response.get("Error", {}).get("Code", type(e).__name__))
        except BotoCoreError as e:
            self.ok(name, passed=False, detail=type(e).__name__)
        return None

    def get(self, http: httpx.Client, name: str, url: str) -> None:
        try:
            self.ok(name, http.get(url).status_code == 200)  # noqa: PLR2004
        except httpx.HTTPError as e:
            self.ok(name, passed=False, detail=type(e).__name__)


def check_aws(report: Report, dynamodb) -> None:  # noqa: ANN001 - boto3's client
    """The table, queues and buckets, looked up and never made; and the one scratch key."""
    sqs = aws.client("sqs", f"{HOST}:9324")
    s3 = aws.client("s3", f"{HOST}:{config.S3_PORT}")  # versitygw, the `s3` service (MA-148); moto keeps SNS and SSM
    name = "ddb: the table in Terraform's shape"
    table = report.read(name, lambda: dynamodb.describe_table(TableName=config.TABLE)["Table"])
    if table is not None:
        keys = tuple((k["AttributeName"], k["KeyType"]) for k in table["KeySchema"])  # type: ignore[index]
        report.ok(name, keys == config.TABLE_KEYS, str(keys))
        key = {"pk": {"S": f"CHECK#{uuid.uuid4()}"}, "sk": {"S": "CHECK"}}
        dynamodb.put_item(TableName=config.TABLE, Item=key)
        got = dynamodb.get_item(TableName=config.TABLE, Key=key, ConsistentRead=True).get("Item")
        dynamodb.delete_item(TableName=config.TABLE, Key=key)
        report.ok("ddb: a scratch key written, read back and deleted", got == key)
    for queue in config.QUEUES:
        name = f"sqs: {queue}"
        if report.read(name, lambda q=queue: sqs.get_queue_url(QueueName=q)) is not None:
            report.ok(name, passed=True)
    for bucket in config.BUCKETS:
        name = f"s3: the {bucket} bucket"
        if report.read(name, lambda b=bucket: s3.head_bucket(Bucket=b)) is not None:
            report.ok(name, passed=True)


def check_cors(report: Report, s3: S3Client) -> None:
    """The documents bucket carries exactly the viewer's CORS rule (MA-148, aws.py's ensure_cors), and no other
    bucket has one."""
    name = f"s3: {config.BUCKET} has the viewer's CORS rule"
    got = report.read(name, lambda: s3.get_bucket_cors(Bucket=config.BUCKET)["CORSRules"])
    if got is not None:
        want = aws.documents_cors()["CORSRules"]
        report.ok(name, got == want, f"{got} is not {want}")
    for bucket in config.BUCKETS:
        if bucket == config.BUCKET:
            continue
        name = f"s3: {bucket} has no CORS rule"
        try:
            s3.get_bucket_cors(Bucket=bucket)
            report.ok(name, passed=False, detail="it has one")
        except ClientError as e:
            code = e.response.get("Error", {}).get("Code", type(e).__name__)
            report.ok(name, code == "NoSuchCORSConfiguration", code)
        except BotoCoreError as e:
            report.ok(name, passed=False, detail=type(e).__name__)


CORS_REFUSED_ORIGIN = "https://not-mypaisa.example"


def preflight(http: httpx.Client, origin: str) -> httpx.Response:
    """A browser's preflight for the viewer's ranged GET of a file in the documents bucket. The object need not exist:
    S3 answers a preflight from the bucket's CORS rule alone."""
    return http.options(
        f"{HOST}:{config.S3_PORT}/{config.BUCKET}/stack-check.pdf",
        headers={"Origin": origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "range"},
    )


def check_preflight(report: Report, http: httpx.Client) -> None:
    """versitygw answers the viewer's preflight from each of the laptop's two pages, and no other page."""
    for origin in config.DOCUMENTS_CORS_ORIGINS:
        name = f"s3: a preflight from {origin} is allowed"
        try:
            got = preflight(http, origin)
            allowed = got.headers.get("access-control-allow-origin")
            report.ok(name, got.status_code == 200 and allowed == origin, f"{got.status_code}, allows {allowed}")  # noqa: PLR2004
        except httpx.HTTPError as e:
            report.ok(name, passed=False, detail=type(e).__name__)
    name = f"s3: a preflight from {CORS_REFUSED_ORIGIN} is refused"
    try:
        got = preflight(http, CORS_REFUSED_ORIGIN)
        allowed = got.headers.get("access-control-allow-origin")
        report.ok(name, got.status_code != 200 and allowed is None, f"{got.status_code}, allows {allowed}")  # noqa: PLR2004
    except httpx.HTTPError as e:
        report.ok(name, passed=False, detail=type(e).__name__)


def check_journey(report: Report, http: httpx.Client, dynamodb) -> None:  # noqa: ANN001 - boto3's client
    name = "api: the scripted journey (sign in, send, the reply streamed back)"
    try:
        reply = journey(http, dynamodb)
        report.ok(name, reply == HELLO, reply)
    except (httpx.HTTPError, KeyError, ValueError, ClientError, BotoCoreError, JourneyTimeoutError) as e:
        report.ok(name, passed=False, detail=f"{type(e).__name__}: {e}")


def check_otel(report: Report, http: httpx.Client) -> None:
    name = "otel: the collector takes OTLP over HTTP"
    try:
        report.ok(name, http.post(f"{HOST}:4318/v1/traces", json={"resourceSpans": []}).status_code == 200)  # noqa: PLR2004
    except httpx.HTTPError as e:
        report.ok(name, passed=False, detail=type(e).__name__)


def check_stream_image(report: Report, http: httpx.Client) -> None:
    """The shipped `stream` image answers, when `stack.sh up --images` started it; otherwise it is said skipped."""
    name = "stream: the shipped image's /v1/health"
    try:
        running = stream_running()
    except (OSError, subprocess.SubprocessError) as e:
        report.ok(name, passed=False, detail=f"docker compose ps failed: {type(e).__name__}")
        return
    if not running:
        print(f"skip {name}: skipped, the stream service is not running (stack.sh up --images)")  # noqa: T201
        return
    report.get(http, name, f"{HOST}:8790/v1/health")


def check() -> list[str]:
    report = Report()
    dynamodb = aws.client("dynamodb", f"{HOST}:8000")
    check_aws(report, dynamodb)
    # Every write sends the web app's Origin: the api refuses any other (MA-75, api/origin.py).
    with httpx.Client(timeout=5, headers={"Origin": config.STUB_ORIGIN}) as http:
        report.get(http, "api: /v1/health", f"{HOST}:8787/v1/health")
        report.get(http, "jaeger: its UI", f"{HOST}:16686/")
        report.get(http, "prices: WireMock answers", f"{HOST}:8089/ping")
        check_cors(report, aws.client("s3", f"{HOST}:{config.S3_PORT}"))
        check_preflight(report, http)
        check_journey(report, http, dynamodb)
        check_otel(report, http)
        check_stream_image(report, http)
    return report.failures


if __name__ == "__main__":
    failed = check()
    print(f"\nstack check: {'all passed' if not failed else str(len(failed)) + ' failed'}")  # noqa: T201
    sys.exit(1 if failed else 0)

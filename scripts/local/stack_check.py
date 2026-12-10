#!/usr/bin/env python3
# pyright: basic, reportTypedDictNotRequiredAccess=false
"""`stack.sh check` (MA-387): every service of compose.yaml answers on 127.0.0.1, and the api has made the table, the
queues and the bucket. It reads no record: it lists, and touches only one scratch key it deletes again."""

import json
import sys
import uuid
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from local import aws, config

HOST = f"http://{config.HOST}"
ENDPOINTS = aws.Endpoints(dynamodb=f"{HOST}:8000", sqs=f"{HOST}:9324", s3=f"{HOST}:5000")
QUEUES = {
    config.UPDATES_QUEUE,
    config.OUTBOX_QUEUE,
    config.WORK_QUEUE,
    "mypaisa-local-updates-dlq.fifo",
    "mypaisa-local-outbox-dlq.fifo",
    "mypaisa-local-work-dlq",
}


HELLO = "Hello, I'm MyPaisa. This reply came from a recording."


def journey(http: httpx.Client) -> str:
    """MA-198's journey through the containers: the stub's sign-in, a message onto ElasticMQ's FIFO queue, the scripted
    reply through DynamoDB Local's stream log, read back over SSE. Returns the reply's words."""
    api = f"{HOST}:8787"
    token = http.post(f"{api}/v1/auth/local", json={"member": "viewer_guest"}).raise_for_status().json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    sent = http.post(
        f"{api}/v1/chat/messages", headers=headers, json={"client_id": f"check-{uuid.uuid4().hex}", "text": "Hello"}
    )
    sent.raise_for_status()
    event = ""
    with http.stream("GET", f"{api}/v1/stream", headers=headers, timeout=15) as response:
        for line in response.iter_lines():
            if line.startswith("event: "):
                event = line[7:]
            elif line.startswith("data: ") and event == "message":
                return str(json.loads(line[6:])["text"])
    return ""


def check() -> list[str]:
    failures: list[str] = []

    def ok(name: str, passed: bool, detail: str = "") -> None:  # noqa: FBT001
        print(f"{'ok  ' if passed else 'FAIL'} {name}{': ' + detail if detail and not passed else ''}")  # noqa: T201
        if not passed:
            failures.append(name)

    stack = aws.connect_services(ENDPOINTS)
    table = stack.dynamodb.describe_table(TableName=config.TABLE)["Table"]
    keys = tuple((k["AttributeName"], k["KeyType"]) for k in table["KeySchema"])
    ok("ddb: the table in Terraform's shape", keys == config.TABLE_KEYS, str(keys))
    key = {"pk": {"S": f"CHECK#{uuid.uuid4()}"}, "sk": {"S": "CHECK"}}
    stack.dynamodb.put_item(TableName=config.TABLE, Item=key)
    got = stack.dynamodb.get_item(TableName=config.TABLE, Key=key, ConsistentRead=True).get("Item")
    stack.dynamodb.delete_item(TableName=config.TABLE, Key=key)
    ok("ddb: a scratch key written, read back and deleted", got == key)
    names = {u.rsplit("/", 1)[-1] for u in stack.sqs.list_queues().get("QueueUrls", [])}
    ok("sqs: the queues and their dead-letter queues", names >= QUEUES, str(sorted(QUEUES - names)))
    stack.s3.head_bucket(Bucket=config.BUCKET)
    ok("aws: the documents bucket", passed=True)
    with httpx.Client(timeout=5) as http:
        for name, url in (
            ("api: /v1/health", f"{HOST}:8787/v1/health"),
            ("jaeger: its UI", f"{HOST}:16686/"),
            ("prices: WireMock answers", f"{HOST}:8089/ping"),
        ):
            try:
                ok(name, http.get(url).status_code == 200)  # noqa: PLR2004
            except httpx.HTTPError as e:
                ok(name, passed=False, detail=type(e).__name__)
        try:
            ok("api: the scripted journey (sign in, send, the reply streamed back)", journey(http) == HELLO)
        except (httpx.HTTPError, KeyError, ValueError) as e:
            ok(
                "api: the scripted journey (sign in, send, the reply streamed back)",
                passed=False,
                detail=type(e).__name__,
            )
        try:
            sent = http.post(f"{HOST}:4318/v1/traces", json={"resourceSpans": []})
            ok("otel: the collector takes OTLP over HTTP", sent.status_code == 200)  # noqa: PLR2004
        except httpx.HTTPError as e:
            ok("otel: the collector takes OTLP over HTTP", passed=False, detail=type(e).__name__)
    return failures


if __name__ == "__main__":
    failed = check()
    print(f"\nstack check: {'all passed' if not failed else str(len(failed)) + ' failed'}")  # noqa: T201
    sys.exit(1 if failed else 0)

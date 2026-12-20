"""The documents bucket's CORS rule (MA-148, docs/design/reviews/MA-148/decision.md, option A): the web app's viewer
reads a kept file through its presigned link from the laptop's two pages, so the stack puts one rule on that bucket
alone, on every start, and `stack.sh check` refuses a bucket without it. Against moto in this process."""

import socket
from collections.abc import Iterator
from typing import TYPE_CHECKING, Any

import httpx
import pytest
from botocore.exceptions import ClientError

from local import aws, config, stack_check

if TYPE_CHECKING:
    from mypy_boto3_s3 import S3Client
    from mypy_boto3_s3.type_defs import CORSRuleOutputTypeDef


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind((config.HOST, 0))
        return int(probe.getsockname()[1])


@pytest.fixture(scope="module")
def moto_endpoint() -> Iterator[str]:
    port = free_port()
    server = aws.start_moto(port)
    yield f"http://{config.HOST}:{port}"
    server.stop()


@pytest.fixture
def stack(moto_endpoint: str) -> aws.Stack:
    httpx.post(f"{moto_endpoint}/moto-api/reset", timeout=5).raise_for_status()
    return aws.connect(moto_endpoint)


def rules(s3: S3Client, bucket: str = config.BUCKET) -> list[CORSRuleOutputTypeDef]:
    return s3.get_bucket_cors(Bucket=bucket)["CORSRules"]


def test_the_documents_bucket_has_one_rule_get_and_head_from_the_laptops_two_pages(stack: aws.Stack) -> None:
    (rule,) = rules(stack.s3)
    assert sorted(rule["AllowedOrigins"]) == sorted([config.LAPTOP_ORIGIN, config.STUB_ORIGIN])
    assert config.LAPTOP_ORIGIN == "https://local.dashboard-dev.mypaisapp.com"
    assert config.STUB_ORIGIN == "http://localhost:5173"
    assert sorted(rule["AllowedMethods"]) == ["GET", "HEAD"]
    assert rule.get("AllowedHeaders") == ["Range"]
    assert sorted(rule.get("ExposeHeaders", [])) == sorted(
        ["Content-Type", "Content-Length", "Content-Disposition", "Accept-Ranges", "Content-Range"]
    )
    assert rule.get("MaxAgeSeconds") == 300


@pytest.mark.parametrize("bucket", [b for b in config.BUCKETS if b != config.BUCKET])
def test_no_other_bucket_gets_a_rule(stack: aws.Stack, bucket: str) -> None:
    with pytest.raises(ClientError) as refused:
        stack.s3.get_bucket_cors(Bucket=bucket)
    assert refused.value.response.get("Error", {}).get("Code") == "NoSuchCORSConfiguration"


def test_a_second_start_leaves_one_rule(stack: aws.Stack, moto_endpoint: str) -> None:
    first = rules(stack.s3)
    again = aws.connect(moto_endpoint)  # a restart on a kept volume: the buckets are there, the rule is put again
    assert rules(again.s3) == first
    assert len(first) == 1


def test_a_start_replaces_a_rule_left_from_before(stack: aws.Stack, moto_endpoint: str) -> None:
    stale: Any = {"CORSRules": [{"AllowedOrigins": ["*"], "AllowedMethods": ["GET", "PUT"]}]}
    stack.s3.put_bucket_cors(Bucket=config.BUCKET, CORSConfiguration=stale)
    aws.connect(moto_endpoint)
    (rule,) = rules(stack.s3)
    assert "*" not in rule["AllowedOrigins"]
    assert "PUT" not in rule["AllowedMethods"]
    assert [rule] == aws.documents_cors()["CORSRules"]


def failures(run: Any) -> list[str]:
    report = stack_check.Report()
    run(report)
    return report.failures


def test_the_stack_check_passes_on_the_rule_the_start_puts(stack: aws.Stack) -> None:
    assert failures(lambda r: stack_check.check_cors(r, stack.s3)) == []  # pyright: ignore[reportUnknownLambdaType, reportUnknownArgumentType]


def test_the_stack_check_fails_a_documents_bucket_without_the_rule(stack: aws.Stack) -> None:
    stack.s3.delete_bucket_cors(Bucket=config.BUCKET)
    assert failures(lambda r: stack_check.check_cors(r, stack.s3)) == [  # pyright: ignore[reportUnknownLambdaType, reportUnknownArgumentType]
        f"s3: {config.BUCKET} has the viewer's CORS rule"
    ]


def test_the_stack_check_fails_a_widened_rule(stack: aws.Stack) -> None:
    wide: Any = {
        "CORSRules": [{**aws.documents_cors()["CORSRules"][0], "AllowedOrigins": [*config.DOCUMENTS_CORS_ORIGINS, "*"]}]
    }
    stack.s3.put_bucket_cors(Bucket=config.BUCKET, CORSConfiguration=wide)
    assert failures(lambda r: stack_check.check_cors(r, stack.s3)) == [  # pyright: ignore[reportUnknownLambdaType, reportUnknownArgumentType]
        f"s3: {config.BUCKET} has the viewer's CORS rule"
    ]


def test_the_stack_check_fails_a_rule_on_another_bucket(stack: aws.Stack) -> None:
    other = config.BUCKETS[1]
    stack.s3.put_bucket_cors(Bucket=other, CORSConfiguration=aws.documents_cors())
    assert failures(lambda r: stack_check.check_cors(r, stack.s3)) == [f"s3: {other} has no CORS rule"]  # pyright: ignore[reportUnknownLambdaType, reportUnknownArgumentType]


def answering(allowed: set[str]) -> httpx.MockTransport:
    """versitygw's preflight as its CORSOptions answers it: 200 with the origin echoed for an allowed page, else 403
    with no CORS header."""

    def handle(request: httpx.Request) -> httpx.Response:
        origin = request.headers["origin"]
        assert request.method == "OPTIONS"
        assert request.url.path == f"/{config.BUCKET}/stack-check.pdf"
        assert request.headers["access-control-request-method"] == "GET"
        if origin in allowed:
            return httpx.Response(200, headers={"Access-Control-Allow-Origin": origin})
        return httpx.Response(403)

    return httpx.MockTransport(handle)


def preflight_failures(allowed: set[str]) -> list[str]:
    with httpx.Client(transport=answering(allowed)) as http:
        return failures(lambda r: stack_check.check_preflight(r, http))  # pyright: ignore[reportUnknownLambdaType, reportUnknownArgumentType]


def test_the_preflight_check_passes_when_only_the_two_pages_are_allowed() -> None:
    assert preflight_failures(set(config.DOCUMENTS_CORS_ORIGINS)) == []


def test_the_preflight_check_fails_a_page_left_out() -> None:
    assert preflight_failures({config.LAPTOP_ORIGIN}) == [f"s3: a preflight from {config.STUB_ORIGIN} is allowed"]


def test_the_preflight_check_fails_any_other_page_allowed() -> None:
    allowed = {*config.DOCUMENTS_CORS_ORIGINS, stack_check.CORS_REFUSED_ORIGIN}
    assert preflight_failures(allowed) == [f"s3: a preflight from {stack_check.CORS_REFUSED_ORIGIN} is refused"]

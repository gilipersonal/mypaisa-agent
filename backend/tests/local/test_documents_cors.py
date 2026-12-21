"""The documents bucket's CORS rule (MA-148, docs/design/reviews/MA-148/decision.md, option A; F7): the web app's
viewer reads a kept file through its presigned link from its page, so the stack puts one rule on that bucket alone, on
every start, admitting only the pages of the mode the api runs in (`MYPAISA_LOCAL_AUTH`): Cognito mode the laptop's
HTTPS page, stub mode the stub page, the e2e preview and `MYPAISA_WEB_ORIGIN` when set. `stack.sh check` reads the
api's mode from its container, refuses a bucket without that rule, and proves it the way pdf.js meets it: a plain GET
with an Origin as well as a Range preflight. Against moto in this process; versitygw's answers as mock transports."""

import socket
from collections.abc import Callable, Iterator
from typing import TYPE_CHECKING, Any

import httpx
import pytest
from botocore.exceptions import ClientError

from local import aws, config, stack_check

if TYPE_CHECKING:
    from mypy_boto3_s3 import S3Client
    from mypy_boto3_s3.type_defs import CORSRuleOutputTypeDef

STUB_PAGES = (config.STUB_ORIGIN, config.E2E_ORIGIN)
COGNITO_PAGES = (config.LAPTOP_ORIGIN,)
COGNITO = {config.LOCAL_AUTH: config.COGNITO}


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind((config.HOST, 0))
        return int(probe.getsockname()[1])


@pytest.fixture(autouse=True)
def no_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    """Each test starts with no sign-in mode and no stub page named, so the start reads stub mode's defaults."""
    monkeypatch.delenv(config.LOCAL_AUTH, raising=False)
    monkeypatch.delenv(config.WEB_ORIGIN, raising=False)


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


# ---------- the rule follows the mode ----------


def test_the_documents_bucket_has_one_rule_get_and_head_from_stub_modes_pages(stack: aws.Stack) -> None:
    (rule,) = rules(stack.s3)
    assert rule["AllowedOrigins"] == ["http://localhost:5173", "http://localhost:4173"]
    assert config.LAPTOP_ORIGIN not in rule["AllowedOrigins"]
    assert sorted(rule["AllowedMethods"]) == ["GET", "HEAD"]
    assert rule.get("AllowedHeaders") == ["Range"]
    assert sorted(rule.get("ExposeHeaders", [])) == sorted(
        ["Content-Type", "Content-Length", "Content-Disposition", "Accept-Ranges", "Content-Range"]
    )
    assert rule.get("MaxAgeSeconds") == 300


def test_cognito_mode_admits_the_laptops_https_page_alone(monkeypatch: pytest.MonkeyPatch, moto_endpoint: str) -> None:
    httpx.post(f"{moto_endpoint}/moto-api/reset", timeout=5).raise_for_status()
    monkeypatch.setenv(config.LOCAL_AUTH, config.COGNITO)
    monkeypatch.setenv(config.WEB_ORIGIN, "http://localhost:4400")  # a stub page named: Cognito mode reads none
    cognito = aws.connect(moto_endpoint)
    (rule,) = rules(cognito.s3)
    assert rule["AllowedOrigins"] == ["https://local.dashboard-dev.mypaisapp.com"]
    assert config.LAPTOP_ORIGIN == "https://local.dashboard-dev.mypaisapp.com"


def test_a_start_in_the_other_mode_replaces_the_rule(
    stack: aws.Stack, monkeypatch: pytest.MonkeyPatch, moto_endpoint: str
) -> None:
    assert rules(stack.s3)[0]["AllowedOrigins"] == list(STUB_PAGES)
    monkeypatch.setenv(config.LOCAL_AUTH, config.COGNITO)
    aws.connect(moto_endpoint)  # the owner's stack started on the same volume: stub's pages leave the rule
    (rule,) = rules(stack.s3)
    assert rule["AllowedOrigins"] == list(COGNITO_PAGES)


@pytest.mark.parametrize(
    ("environment", "origins"),
    [
        ({}, STUB_PAGES),
        ({config.LOCAL_AUTH: ""}, STUB_PAGES),
        ({config.LOCAL_AUTH: config.STUB}, STUB_PAGES),
        ({config.WEB_ORIGIN: ""}, STUB_PAGES),
        ({config.WEB_ORIGIN: "http://localhost:4400"}, (*STUB_PAGES, "http://localhost:4400")),
        ({config.WEB_ORIGIN: config.E2E_ORIGIN}, STUB_PAGES),  # named once
        ({config.WEB_ORIGIN: config.STUB_ORIGIN}, STUB_PAGES),
        (COGNITO, COGNITO_PAGES),
        ({**COGNITO, config.WEB_ORIGIN: "http://localhost:4400"}, COGNITO_PAGES),
    ],
)
def test_the_pages_admitted_are_the_modes(environment: dict[str, str], origins: tuple[str, ...]) -> None:
    assert aws.documents_cors_origins(environment) == origins


@pytest.mark.parametrize(
    "environment",
    [
        {config.LOCAL_AUTH: "open"},
        {config.LOCAL_AUTH: "COGNITO"},
        {config.WEB_ORIGIN: "*"},
        {config.WEB_ORIGIN: "http://localhost:4173/"},
        {config.WEB_ORIGIN: "http://localhost:4173 http://evil.example"},
        {config.WEB_ORIGIN: "null"},
        {config.WEB_ORIGIN: "ftp://localhost:4173"},
    ],
)
def test_a_mode_or_page_it_cannot_read_is_refused_never_widened(environment: dict[str, str]) -> None:
    with pytest.raises(ValueError, match=r"stub or cognito|exactly what a browser sends"):
        aws.documents_cors_origins(environment)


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
    assert [rule] == aws.documents_cors(STUB_PAGES)["CORSRules"]


# ---------- stack.sh check: the api's mode ----------


def failures(run: Callable[[stack_check.Report], object]) -> list[str]:
    report = stack_check.Report()
    run(report)
    return report.failures


def test_the_docker_template_asks_for_the_two_variables_alone() -> None:
    template = stack_check.API_ENVIRONMENT_FORMAT
    assert template == (
        '{{range .Config.Env}}{{$kv := split . "="}}{{if eq (index $kv 0) "MYPAISA_LOCAL_AUTH" "MYPAISA_WEB_ORIGIN"}}'
        "{{println .}}{{end}}{{end}}"
    )
    assert "AWS" not in template


def answers(outputs: dict[str, str], calls: list[tuple[str, ...]]) -> Any:
    """docker's stand-in: `compose ... ps -q api` and `inspect` answer from `outputs`, each call recorded."""

    def run(*args: str) -> str:
        calls.append(args)
        return outputs["ps" if "ps" in args else "inspect"]

    return run


def test_the_check_reads_the_api_containers_mode_and_page(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[tuple[str, ...]] = []
    said = "MYPAISA_LOCAL_AUTH=stub\nMYPAISA_WEB_ORIGIN=http://localhost:4400\n"
    monkeypatch.setattr(stack_check, "docker", answers({"ps": "abc123\n", "inspect": said}, calls))
    assert stack_check.api_environment() == {config.LOCAL_AUTH: "stub", config.WEB_ORIGIN: "http://localhost:4400"}
    assert calls[1] == ("inspect", "--format", stack_check.API_ENVIRONMENT_FORMAT, "abc123")


@pytest.mark.parametrize(
    ("ps", "inspect"),
    [
        ("", "MYPAISA_LOCAL_AUTH=stub\n"),  # no api running
        ("abc\ndef\n", "MYPAISA_LOCAL_AUTH=stub\n"),  # two
        ("abc\n", "AWS_SESSION_TOKEN=x\n"),  # a line it did not ask for
    ],
)
def test_the_check_fails_when_docker_cannot_say_the_mode(
    monkeypatch: pytest.MonkeyPatch, ps: str, inspect: str
) -> None:
    monkeypatch.setattr(stack_check, "docker", answers({"ps": ps, "inspect": inspect}, []))
    report = stack_check.Report()
    assert stack_check.cors_origins(report) is None
    assert report.failures == ["s3: the api's sign-in mode, which the viewer's CORS rule follows"]


def test_the_check_fails_when_docker_itself_fails() -> None:
    def broken() -> dict[str, str]:
        raise OSError

    report = stack_check.Report()
    assert stack_check.cors_origins(report, broken) is None
    assert len(report.failures) == 1


def test_the_check_follows_each_mode() -> None:
    report = stack_check.Report()
    assert stack_check.cors_origins(report, lambda: dict(COGNITO)) == COGNITO_PAGES
    assert stack_check.cors_origins(report, dict) == STUB_PAGES
    assert report.failures == []


# ---------- stack.sh check: the bucket's rule ----------


def test_the_stack_check_passes_on_the_rule_the_start_puts(stack: aws.Stack) -> None:
    assert failures(lambda r: stack_check.check_cors(r, stack.s3, STUB_PAGES)) == []


RULE_FAILS = f"s3: {config.BUCKET} has the viewer's CORS rule for the api's mode"


def test_the_stack_check_fails_a_documents_bucket_without_the_rule(stack: aws.Stack) -> None:
    stack.s3.delete_bucket_cors(Bucket=config.BUCKET)
    assert failures(lambda r: stack_check.check_cors(r, stack.s3, STUB_PAGES)) == [RULE_FAILS]


def test_the_stack_check_fails_a_widened_rule(stack: aws.Stack) -> None:
    wide: Any = {
        "CORSRules": [{**aws.documents_cors(STUB_PAGES)["CORSRules"][0], "AllowedOrigins": [*STUB_PAGES, "*"]}]
    }
    stack.s3.put_bucket_cors(Bucket=config.BUCKET, CORSConfiguration=wide)
    assert failures(lambda r: stack_check.check_cors(r, stack.s3, STUB_PAGES)) == [RULE_FAILS]


def test_the_stack_check_fails_the_other_modes_rule(stack: aws.Stack) -> None:
    """The F7 fault: a Cognito-mode api whose bucket still admits the stub's pages."""
    both: Any = aws.documents_cors((*COGNITO_PAGES, *STUB_PAGES))
    stack.s3.put_bucket_cors(Bucket=config.BUCKET, CORSConfiguration=both)
    assert failures(lambda r: stack_check.check_cors(r, stack.s3, COGNITO_PAGES)) == [RULE_FAILS]


def test_the_stack_check_fails_a_rule_on_another_bucket(stack: aws.Stack) -> None:
    other = config.BUCKETS[1]
    stack.s3.put_bucket_cors(Bucket=other, CORSConfiguration=aws.documents_cors(STUB_PAGES))
    assert failures(lambda r: stack_check.check_cors(r, stack.s3, STUB_PAGES)) == [f"s3: {other} has no CORS rule"]


# ---------- stack.sh check: what the browser is answered ----------


def answering(preflight: set[str], plain: set[str]) -> httpx.MockTransport:
    """versitygw as its CORS middleware answers: a preflight is 200 with the origin echoed for an allowed page, else
    403 with no CORS header; a plain GET (unsigned, of no object) is a 403 refusal that still carries
    Access-Control-Allow-Origin for an allowed page, as versitygw v1.12.0 answers it."""

    def handle(request: httpx.Request) -> httpx.Response:
        origin = request.headers["origin"]
        assert request.url.path == f"/{config.BUCKET}/stack-check.pdf"
        if request.method == "OPTIONS":
            assert request.headers["access-control-request-method"] == "GET"
            if origin in preflight:
                return httpx.Response(200, headers={"Access-Control-Allow-Origin": origin})
            return httpx.Response(403)
        assert request.method == "GET"
        assert "access-control-request-method" not in request.headers
        assert "range" not in request.headers
        headers = {"Access-Control-Allow-Origin": origin} if origin in plain else {}
        return httpx.Response(403, headers=headers)

    return httpx.MockTransport(handle)


def browser_failures(origins: tuple[str, ...], preflight: set[str], plain: set[str]) -> list[str]:
    with httpx.Client(transport=answering(preflight, plain)) as http:
        return failures(
            lambda r: (stack_check.check_preflight(r, http, origins), stack_check.check_plain_get(r, http, origins))
        )


@pytest.mark.parametrize("origins", [STUB_PAGES, COGNITO_PAGES])
def test_the_browser_checks_pass_when_only_the_modes_pages_are_allowed(origins: tuple[str, ...]) -> None:
    assert browser_failures(origins, set(origins), set(origins)) == []


def test_the_browser_checks_fail_a_page_left_out() -> None:
    assert browser_failures(STUB_PAGES, {config.STUB_ORIGIN}, {config.STUB_ORIGIN}) == [
        f"s3: a preflight from {config.E2E_ORIGIN} is allowed",
        f"s3: a plain GET from {config.E2E_ORIGIN} may be read",
    ]


def test_the_browser_checks_fail_any_other_page_allowed() -> None:
    allowed = {*STUB_PAGES, stack_check.CORS_REFUSED_ORIGIN}
    assert browser_failures(STUB_PAGES, allowed, allowed) == [
        f"s3: a preflight from {stack_check.CORS_REFUSED_ORIGIN} is refused",
        f"s3: a plain GET from {stack_check.CORS_REFUSED_ORIGIN} may not be read",
    ]


def test_the_browser_checks_fail_the_stub_pages_allowed_in_cognito_mode() -> None:
    """The F7 fault, as the browser meets it: in Cognito mode the stub's pages must be refused."""
    allowed = {*COGNITO_PAGES, *STUB_PAGES}
    assert browser_failures(COGNITO_PAGES, allowed, allowed) == [
        f"s3: a preflight from {config.STUB_ORIGIN} is refused",
        f"s3: a preflight from {config.E2E_ORIGIN} is refused",
        f"s3: a plain GET from {config.STUB_ORIGIN} may not be read",
        f"s3: a plain GET from {config.E2E_ORIGIN} may not be read",
    ]


def test_the_plain_get_check_fails_where_the_preflight_alone_would_pass() -> None:
    """What pdf.js really sends: a store that answers the Range preflight but not the plain GET fails the check."""
    assert browser_failures(STUB_PAGES, set(STUB_PAGES), set()) == [
        f"s3: a plain GET from {config.STUB_ORIGIN} may be read",
        f"s3: a plain GET from {config.E2E_ORIGIN} may be read",
    ]


def test_a_store_that_cannot_be_reached_fails_each_browser_check() -> None:
    def down(request: httpx.Request) -> httpx.Response:
        message = "refused"
        raise httpx.ConnectError(message, request=request)

    with httpx.Client(transport=httpx.MockTransport(down)) as http:
        got = failures(
            lambda r: (
                stack_check.check_preflight(r, http, COGNITO_PAGES),
                stack_check.check_plain_get(r, http, COGNITO_PAGES),
            )
        )
    assert len(got) == 2 * (len(COGNITO_PAGES) + len(stack_check.refused_origins(COGNITO_PAGES)))

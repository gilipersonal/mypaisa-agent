#!/usr/bin/env python3
"""The release's smoke test: what an environment's stack holds, and what it serves (MA-107, MA-268).

  smoke.py --env dev|prod --up-to-phase N --stack-outputs STACK.json --secrets-outputs SECRETS.json [--force-fail]
  smoke.py selftest

STACK.json and SECRETS.json are `terraform output -json` of infra/<env> and infra/<env>-secrets. The checks come phase
by phase, as their stories bring them, and `--up-to-phase N` runs every phase up to N: the release names the phase each
environment has reached. A phase the smoke has no checks for is a usage error, never a pass.

Phase 0 (MA-107): the stack the first release applied, read through AWS describe, get and list calls only: the table,
the buckets and the parameters. It never reads a parameter's value: DescribeParameters returns names and versions.

Phase 1 (MA-73, MA-144, MA-266; docs/backend/auth-design.md §7 step 4): what the environment serves, read with GETs
alone, with no cookie, no proxy and no redirect followed, from the stack's `dashboard_url` (through CloudFront) and
`api_url`: `/v1/health` answers 200 for this environment; a `/v1` route with no session answers 401, and every `/v1`
answer read carries `Cache-Control: no-store`; `/v1/auth/local` and `/docs` answer 404; the dashboard's page is HTML,
served no-cache, with its security headers; the association file answers 200 with no redirect, as `application/json`,
and is a JSON object. In dev alone, Cognito's custom auth through the dev pool's public web client: an unknown user gets
the fake challenge (Define and Create ran), and a wrong answer is refused with NotAuthorizedException (Verify ran).
Those two calls are the only AWS calls the smoke makes that are not describe, get or list: each is unsigned
(--no-sign-request), so it can do nothing an anonymous caller cannot, and the triggers write nothing (auth-design
§4.3). Prod has no pool yet (MA-418), and its smoke never makes them.

Later phases join with their stories: `/v1/health/ready`, the stream, a chat turn, the RunRecord and the X-Ray trace
(MA-268, MA-232, MA-30). `--force-fail` adds a check that fails, for the test runs that prove a failed smoke stops the
release (in dev) or rolls the aliases back (in prod).

Exit 0 when every check passes, 1 when any fails or cannot run (fail closed), 2 on a usage error.
"""

from __future__ import annotations

import argparse
import http.client
import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

REGION = "us-east-1"
READ_VERBS = ("describe-", "get-", "list-")
Runner = Callable[[list[str]], Any]

# The phases the smoke has checks for; the release passes the one each environment has reached.
PHASES = {0: "the stack (MA-107)", 1: "the web app and the api (MA-73, MA-144, MA-266)"}

# Cognito's public sign-in calls, the only ones that are not reads: dev's smoke makes them unsigned, and prod's never.
PUBLIC_AUTH = {("cognito-idp", "initiate-auth"), ("cognito-idp", "respond-to-auth-challenge")}
UNSIGNED = "--no-sign-request"

# Phase 1's hosts, by environment: an outputs file that names another host is refused before any request.
HOSTS = {"dev": ("dashboard-dev.mypaisapp.com", "api-dev.mypaisapp.com"), "prod": ("dashboard.mypaisapp.com", "api.mypaisapp.com")}
SESSION_ROUTE = "/v1/overview"  # a /v1 route behind the session gate (api/deps.py's SessionGate)
ASSOCIATION = "/.well-known/apple-app-site-association"
HSTS_MIN = 63072000  # two years (auth-design §7 step 4)
TIMEOUT = 15.0
TRIES = 3  # a fresh deploy may refuse a connection, or answer 502, 503 or 504, for a moment
PAUSE = 5.0
RETRY_STATUSES = (502, 503, 504)
MAX_BODY = 2 * 1024 * 1024
USER_AGENT = "mypaisa-smoke/1"

# Create's challenge: 32 random bytes, base64url, unpadded (auth-design §4.3). A wrong answer is well formed, so only
# Verify's MAC check can refuse it.
CHALLENGE = re.compile(r"[A-Za-z0-9_-]{43}")
WRONG_ANSWER = json.dumps({"v": 1, "provider": "google", "subject": "mypaisa-smoke", "mac": "A" * 43}, separators=(",", ":"))
FAKE_CHECK = "Cognito: an unknown user gets the fake challenge (Define and Create ran)"
WRONG_CHECK = "Cognito: a wrong answer is refused (Verify ran)"


class SmokeError(Exception):
    """A check could not run: a failure, never a skip."""


def allowed(args: list[str], public_auth: bool) -> bool:
    """A describe, get or list call; or, where public_auth holds, one of Cognito's two public sign-in calls, unsigned."""
    if len(args) >= 2 and args[1].startswith(READ_VERBS):  # noqa: PLR2004
        return True
    return public_auth and len(args) >= 3 and (args[0], args[1]) in PUBLIC_AUTH and args[2] == UNSIGNED  # noqa: PLR2004


def aws_cli(args: list[str]) -> Any:
    """The AWS CLI, read-only: a call that is not describe, get or list, or one of Cognito's public sign-in calls
    made unsigned, is refused before it runs."""
    if not allowed(args, public_auth=True):
        raise SmokeError(f"the smoke is read-only and will not run 'aws {' '.join(args[:2])}'")
    proc = subprocess.run(
        ["aws", *args, "--region", REGION, "--output", "json"],
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    if proc.returncode != 0:
        raise SmokeError(f"aws {' '.join(args[:2])}: {proc.stderr.strip()[:300]}")
    return json.loads(proc.stdout) if proc.stdout.strip() else {}


def read_only(runner: Runner, public_auth: bool = False) -> Runner:
    """Wrap any runner in the same rule, so the selftest proves the rule and not only the CLI wrapper. Cognito's public
    calls pass only where public_auth holds: dev's smoke, never prod's."""

    def guarded(args: list[str]) -> Any:
        if not allowed(args, public_auth):
            raise SmokeError(f"the smoke is read-only and will not run 'aws {' '.join(args[:2])}'")
        return runner(args)

    return guarded


def env_guard(env: str, runner: Runner) -> Runner:
    """The rule each environment's smoke runs under: dev's may make Cognito's two public calls, unsigned; prod's
    makes describe, get and list calls alone."""
    return read_only(runner, public_auth=env == "dev")


@dataclass
class Check:
    name: str
    ok: bool
    detail: str


def outputs(path: str) -> dict[str, Any]:
    try:
        raw = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        raise SmokeError(f"cannot read the outputs {path}: {exc}") from exc
    if not isinstance(raw, dict):
        raise SmokeError(f"{path} is not 'terraform output -json'")
    return {k: v.get("value") if isinstance(v, dict) else v for k, v in raw.items()}


# --- Phase 0: the stack -----------------------------------------------------------------------------------------------


def check_table(name: str, protected: bool, aws: Runner) -> list[Check]:
    table = aws(["dynamodb", "describe-table", "--table-name", name]).get("Table", {})
    status = table.get("TableStatus")
    found = [Check(f"table {name}", status == "ACTIVE", f"status {status}")]
    guard = bool(table.get("DeletionProtectionEnabled"))
    found.append(Check(f"table {name} deletion protection", guard == protected, f"{'on' if guard else 'off'}, {'on' if protected else 'off'} expected"))
    backups = aws(["dynamodb", "describe-continuous-backups", "--table-name", name])
    pitr = backups.get("ContinuousBackupsDescription", {}).get("PointInTimeRecoveryDescription", {}).get("PointInTimeRecoveryStatus")
    want = "ENABLED" if protected else "DISABLED"
    found.append(Check(f"table {name} point-in-time recovery", pitr == want, f"{pitr}, {want} expected"))
    return found


def check_bucket(name: str, protected: bool, aws: Runner) -> list[Check]:
    found = []
    block = aws(["s3api", "get-public-access-block", "--bucket", name]).get("PublicAccessBlockConfiguration", {})
    flags = ("BlockPublicAcls", "IgnorePublicAcls", "BlockPublicPolicy", "RestrictPublicBuckets")
    open_flags = [f for f in flags if block.get(f) is not True]
    found.append(Check(f"bucket {name} public access blocked", not open_flags, "all four on" if not open_flags else "off: " + ", ".join(open_flags)))

    owner = aws(["s3api", "get-bucket-ownership-controls", "--bucket", name])
    rules = owner.get("OwnershipControls", {}).get("Rules", [])
    enforced = any(r.get("ObjectOwnership") == "BucketOwnerEnforced" for r in rules)
    found.append(Check(f"bucket {name} owner enforced", enforced, "BucketOwnerEnforced" if enforced else f"rules {rules}"))

    enc = aws(["s3api", "get-bucket-encryption", "--bucket", name])
    algos = [
        r.get("ApplyServerSideEncryptionByDefault", {}).get("SSEAlgorithm")
        for r in enc.get("ServerSideEncryptionConfiguration", {}).get("Rules", [])
    ]
    found.append(Check(f"bucket {name} encrypted", "AES256" in algos or "aws:kms" in algos, ", ".join(map(str, algos)) or "no rule"))

    versioning = aws(["s3api", "get-bucket-versioning", "--bucket", name]).get("Status")
    if protected:
        found.append(Check(f"bucket {name} versioned", versioning == "Enabled", f"{versioning}, Enabled expected"))

    policy_text = aws(["s3api", "get-bucket-policy", "--bucket", name]).get("Policy", "")
    try:
        statements = json.loads(policy_text).get("Statement", []) if policy_text else []
    except ValueError:
        statements = []
    tls = any(
        s.get("Effect") == "Deny" and "aws:SecureTransport" in json.dumps(s.get("Condition", {})) for s in statements
    )
    found.append(Check(f"bucket {name} TLS only", tls, "denies plain HTTP" if tls else "no TLS-only deny"))
    return found


def check_parameters(names: list[str], aws: Runner) -> list[Check]:
    """Each parameter the secrets root made exists. Names and versions only; a value is never asked for."""
    found = {}
    for i in range(0, len(names), 10):
        chunk = names[i : i + 10]
        answer = aws(["ssm", "describe-parameters", "--parameter-filters", "Key=Name,Option=Equals,Values=" + ",".join(chunk)])
        for p in answer.get("Parameters", []):
            found[p["Name"]] = int(p.get("Version", 0))
    missing = [n for n in names if n not in found]
    placeholders = sorted(n for n, v in found.items() if v <= 1)
    checks = [Check("parameters exist", not missing, f"{len(found)} of {len(names)}" + (": missing " + ", ".join(missing) if missing else ""))]
    checks.append(
        Check(
            "parameters holding a value",
            True,
            f"{len(found) - len(placeholders)} put by hand, {len(placeholders)} still Terraform's placeholder (version 1)",
        )
    )
    return checks


# --- Phase 1: what the environment serves, over HTTPS -----------------------------------------------------------------


@dataclass
class Answer:
    status: int
    headers: dict[str, str]  # each name lower-cased; a repeated header's values joined by ", "
    body: bytes

    def header(self, name: str) -> str:
        return self.headers.get(name.lower(), "")


Fetch = Callable[[str], Answer]


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """A redirect is an answer of its own, never followed: Apple reads the association file with no redirect, and the
    401 and 404 the smoke expects must be the api's own."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[no-untyped-def]  # noqa: PLR0913, ANN001, ANN201
        return None


def _headers(message: Any) -> dict[str, str]:
    found: dict[str, list[str]] = {}
    for name, value in message.items() if message is not None else []:
        found.setdefault(name.lower(), []).append(str(value).strip())
    return {name: ", ".join(values) for name, values in found.items()}


def http_get(url: str, timeout: float = TIMEOUT) -> Answer:
    """One GET, with no cookie, no proxy and no redirect followed: the answer, whatever its status. A connection that
    fails or times out, or a URL that is not http or https, is a SmokeError."""
    if not url.startswith(("https://", "http://")):
        raise SmokeError(f"not an http or https URL: {url[:80]!r}")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect())
    request = urllib.request.Request(url, method="GET", headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    try:
        with opener.open(request, timeout=timeout) as resp:
            return Answer(resp.status, _headers(resp.headers), resp.read(MAX_BODY))
    except urllib.error.HTTPError as exc:
        try:
            body = exc.read(MAX_BODY)
        except (OSError, http.client.HTTPException):
            body = b""
        return Answer(exc.code, _headers(exc.headers), body)
    except (urllib.error.URLError, OSError, http.client.HTTPException, ValueError) as exc:
        raise SmokeError(f"GET {url}: {getattr(exc, 'reason', exc)}") from exc


def get(fetch: Fetch, url: str) -> Answer:
    """A GET, tried again (TRIES in all) on what a fresh deploy can answer for a moment: a failed connection, or a 502,
    503 or 504. After the last try its answer stands, or its failure is the check's."""
    answer: Answer | None = None
    failure: SmokeError | None = None
    for attempt in range(TRIES):
        if attempt:
            time.sleep(PAUSE * attempt)
        try:
            answer, failure = fetch(url), None
        except SmokeError as exc:
            answer, failure = None, exc
            continue
        if answer.status not in RETRY_STATUSES:
            return answer
    if failure is not None or answer is None:
        raise failure or SmokeError(f"GET {url}: no answer")
    return answer


def _tokens(value: str) -> set[str]:
    return {t.strip().lower() for t in value.split(",") if t.strip()}


Test = Callable[[Answer], tuple[bool, str]]


def health(env: str) -> Test:
    def test(a: Answer) -> tuple[bool, str]:
        if a.status != 200:  # noqa: PLR2004
            return False, f"{a.status}, 200 expected"
        try:
            body = json.loads(a.body)
        except ValueError:
            return False, "200, but the body is not JSON"
        if not isinstance(body, dict) or body.get("status") != "ok":
            return False, f"200, but its status is {body.get('status') if isinstance(body, dict) else body!r}, not ok"
        if body.get("environment") != env:
            return False, f"200 from environment {body.get('environment')!r}, not {env}"
        return True, f"200, ok, {env}"

    return test


def no_store(a: Answer) -> tuple[bool, str]:
    value = a.header("cache-control")
    return "no-store" in _tokens(value), f"Cache-Control: {value or 'none'}, no-store expected"


def status(want: int) -> Test:
    return lambda a: (a.status == want, f"{a.status}, {want} expected")


def page(a: Answer) -> tuple[bool, str]:
    ctype = a.header("content-type").split(";")[0].strip().lower()
    return a.status == 200 and ctype == "text/html", f"{a.status} {ctype or 'no Content-Type'}, 200 text/html expected"  # noqa: PLR2004


def page_no_cache(a: Answer) -> tuple[bool, str]:
    value = a.header("cache-control")
    tokens = _tokens(value)
    return "no-cache" in tokens and "immutable" not in tokens, f"Cache-Control: {value or 'none'}, no-cache expected"


def hsts(a: Answer) -> tuple[bool, str]:
    value = a.header("strict-transport-security")
    found = re.search(r"max-age\s*=\s*\"?(\d+)", value, re.IGNORECASE)
    ok = bool(found) and int(found.group(1)) >= HSTS_MIN  # type: ignore[union-attr]
    return ok, f"{value or 'none'}; max-age of at least {HSTS_MIN} (two years) expected"


def frame_ancestors(a: Answer) -> tuple[bool, str]:
    value = a.header("content-security-policy")
    ok = re.search(r"(^|;)\s*frame-ancestors\s+'none'\s*(;|$)", value.lower()) is not None
    return ok, f"{value or 'none'}; frame-ancestors 'none' expected"


def exactly(name: str, want: str, last: bool = False) -> Test:
    """The header's value is want; with last, the last of a comma list (Referrer-Policy's fallbacks)."""

    def test(a: Answer) -> tuple[bool, str]:
        value = a.header(name)
        got = (value.split(",")[-1] if last else value.split(";")[0]).strip().lower()
        return got == want, f"{value or 'none'}; {want} expected"

    return test


def permissions(a: Answer) -> tuple[bool, str]:
    value = a.header("permissions-policy")
    flat = re.sub(r"\s+", "", value.lower())
    need = ("publickey-credentials-get=(self)", "publickey-credentials-create=(self)")
    missing = [n for n in need if n not in flat]
    return not missing, f"{value or 'none'}" + (f"; missing {', '.join(missing)}" if missing else "")


def association_status(a: Answer) -> tuple[bool, str]:
    where = f" to {a.header('location')}" if a.header("location") else ""
    return a.status == 200, f"{a.status}{where}, 200 with no redirect expected"  # noqa: PLR2004


def association_type(a: Answer) -> tuple[bool, str]:
    ctype = a.header("content-type").split(";")[0].strip().lower()
    return ctype == "application/json", f"Content-Type {ctype or 'none'}, application/json expected"


def association_json(a: Answer) -> tuple[bool, str]:
    try:
        body = json.loads(a.body)
    except ValueError:
        return False, "not JSON (the page itself, served in its place?)"
    return isinstance(body, dict), "a JSON object" if isinstance(body, dict) else "JSON, but not an object"


def http_checks(env: str, dashboard: str, api: str, fetch: Fetch) -> list[Check]:
    """Phase 1's HTTP checks against the two doors' bases, each URL read once with GET; a URL that cannot be read
    fails every check that reads it."""
    plan: list[tuple[str, str, list[Test]]] = [
        ("api health, through the dashboard", f"{dashboard}/v1/health", [health(env), no_store]),
        ("api health, at the api's host", f"{api}/v1/health", [health(env), no_store]),
        ("no session: 401, no-store, through the dashboard", f"{dashboard}{SESSION_ROUTE}", [status(401), no_store]),
        ("no session: 401, no-store, at the api's host", f"{api}{SESSION_ROUTE}", [status(401), no_store]),
        ("no stub sign-in (/v1/auth/local 404), through the dashboard", f"{dashboard}/v1/auth/local", [status(404), no_store]),
        ("no stub sign-in (/v1/auth/local 404), at the api's host", f"{api}/v1/auth/local", [status(404), no_store]),
        ("no docs (/docs 404), at the api's host", f"{api}/docs", [status(404)]),
        ("dashboard page: 200, HTML", f"{dashboard}/", [page]),
        ("dashboard page: no-cache", f"{dashboard}/", [page_no_cache]),
        ("dashboard header: Strict-Transport-Security", f"{dashboard}/", [hsts]),
        ("dashboard header: Content-Security-Policy frame-ancestors", f"{dashboard}/", [frame_ancestors]),
        ("dashboard header: X-Content-Type-Options", f"{dashboard}/", [exactly("x-content-type-options", "nosniff")]),
        ("dashboard header: Referrer-Policy", f"{dashboard}/", [exactly("referrer-policy", "strict-origin-when-cross-origin", last=True)]),
        ("dashboard header: Cross-Origin-Opener-Policy", f"{dashboard}/", [exactly("cross-origin-opener-policy", "same-origin")]),
        ("dashboard header: Permissions-Policy", f"{dashboard}/", [permissions]),
        ("association file: 200, no redirect", f"{dashboard}{ASSOCIATION}", [association_status]),
        ("association file: application/json", f"{dashboard}{ASSOCIATION}", [association_type]),
        ("association file: a JSON object", f"{dashboard}{ASSOCIATION}", [association_json]),
    ]
    read: dict[str, Answer | SmokeError] = {}
    checks = []
    for name, url, tests in plan:
        if url not in read:
            try:
                read[url] = get(fetch, url)
            except SmokeError as exc:
                read[url] = exc
        answer = read[url]
        if isinstance(answer, SmokeError):
            checks.append(Check(name, False, f"could not run: {answer}"))
            continue
        results = [t(answer) for t in tests]
        checks.append(Check(name, all(ok for ok, _ in results), f"{url}: " + "; ".join(d for _, d in results)))
    return checks


def web_urls(env: str, stack: dict[str, Any]) -> tuple[str, str]:
    """The dashboard's and the api's bases from the stack's outputs: https and exactly this environment's hosts, so a
    smoke never reads another environment's site or plain HTTP."""
    found = []
    for key, host in zip(("dashboard_url", "api_url"), HOSTS[env], strict=True):
        value = stack.get(key)
        if not value:
            raise SmokeError(f"the stack's outputs name no {key}: is web hosting on in infra/{env}?")
        if str(value).rstrip("/") != f"https://{host}":
            raise SmokeError(f"{key} is {str(value)[:80]!r}, not https://{host}")
        found.append(f"https://{host}")
    return found[0], found[1]


def cognito_checks(env: str, stack: dict[str, Any], aws: Runner, username: str | None = None) -> list[Check]:
    """Cognito's custom auth on the environment's pool, through its public web client and unsigned: an unknown user
    gets a CUSTOM_CHALLENGE with a session and Create's 32-byte challenge, and a well-formed wrong answer is refused
    with NotAuthorizedException, which only Verify's refusal gives (a trigger that fails is another error). The session
    and the challenge are never reported."""
    pool = (stack.get("cognito_pools") or {}).get(env)
    if not isinstance(pool, dict):
        raise SmokeError(f"the stack's outputs name no {env} pool (cognito_pools.{env})")
    if pool.get("name") != f"mypaisa-{env}-users":
        raise SmokeError(f"cognito_pools.{env} is {str(pool.get('name'))[:60]!r}, not mypaisa-{env}-users")
    client = str(pool.get("web_client_id") or "")
    if not re.fullmatch(r"[0-9a-z]{20,128}", client):
        raise SmokeError(f"cognito_pools.{env} has no web client id")
    user = username or f"mypaisa-smoke-{uuid.uuid4().hex}"
    try:
        start = aws(["cognito-idp", "initiate-auth", UNSIGNED, "--auth-flow", "CUSTOM_AUTH", "--client-id", client,
                     "--auth-parameters", json.dumps({"USERNAME": user})])
    except SmokeError as exc:
        return [Check(FAKE_CHECK, False, f"could not run: {exc}"), Check(WRONG_CHECK, False, "not tried: no challenge to answer")]
    params = start.get("ChallengeParameters") or {}
    session = start.get("Session")
    problems = []
    if "AuthenticationResult" in start:
        problems.append("tokens issued to an unknown user")
    if start.get("ChallengeName") != "CUSTOM_CHALLENGE":
        problems.append(f"challenge {start.get('ChallengeName')!r}, CUSTOM_CHALLENGE expected")
    if not isinstance(session, str) or not session:
        problems.append("no session")
    if not CHALLENGE.fullmatch(str(params.get("c", ""))):
        problems.append("no 32-byte challenge c: Create did not run")
    checks = [Check(FAKE_CHECK, not problems, "; ".join(problems) or "CUSTOM_CHALLENGE, a session and a 32-byte challenge")]
    if problems:
        return [*checks, Check(WRONG_CHECK, False, "not tried: no fake challenge to answer")]
    try:
        answer = aws(["cognito-idp", "respond-to-auth-challenge", UNSIGNED, "--client-id", client,
                      "--challenge-name", "CUSTOM_CHALLENGE", "--session", str(session),
                      "--challenge-responses", json.dumps({"USERNAME": str(params.get("USERNAME") or user), "ANSWER": WRONG_ANSWER})])
    except SmokeError as exc:
        code = re.search(r"An error occurred \((\w+)\)", str(exc))
        ok = code is not None and code.group(1) == "NotAuthorizedException"
        return [*checks, Check(WRONG_CHECK, ok, "refused: NotAuthorizedException" if ok else f"refused, but not as a wrong answer: {exc}")]
    got = "tokens" if "AuthenticationResult" in answer else f"challenge {answer.get('ChallengeName')!r}"
    return [*checks, Check(WRONG_CHECK, False, f"a wrong answer was not refused: Cognito answered with {got}")]


# --- The smoke --------------------------------------------------------------------------------------------------------


def smoke(env: str, stack: dict[str, Any], secrets: dict[str, Any], aws: Runner, force_fail: bool = False, *,
          phase: int, fetch: Fetch = http_get) -> list[Check]:
    aws = env_guard(env, aws)
    protected = env == "prod"
    checks: list[Check] = []

    def run(name: str, fn: Callable[[], list[Check]]) -> None:
        try:
            checks.extend(fn())
        except SmokeError as exc:
            checks.append(Check(name, False, f"could not run: {exc}"))

    if phase not in PHASES:
        return [Check(f"phase {phase}", False, f"the smoke has checks for phases {min(PHASES)} to {max(PHASES)} only")]

    table = stack.get("table_name")
    buckets = stack.get("bucket_names") or {}
    params = secrets.get("parameter_names") or []
    if not table:
        checks.append(Check("table", False, "the stack's outputs name no table"))
    else:
        run(f"table {table}", lambda: check_table(table, protected, aws))
    if not buckets:
        checks.append(Check("buckets", False, "the stack's outputs name no bucket"))
    for part, name in sorted(buckets.items()):
        run(f"bucket {name}", lambda name=name: check_bucket(name, protected, aws))
    if not params:
        checks.append(Check("parameters", False, "the secrets root's outputs name no parameter"))
    else:
        run("parameters", lambda: check_parameters(list(params), aws))

    if phase >= 1:
        run("the web app and the api", lambda: http_checks(env, *web_urls(env, stack), fetch))
        if env == "dev":
            run("Cognito's custom auth", lambda: cognito_checks(env, stack, aws))

    names = [table, *buckets.values()] + ([stack.get("site_bucket"), stack.get("api_function_name")] if phase >= 1 else [])
    wrong_env = [n for n in names if n and not str(n).startswith(f"mypaisa-{env}-")]
    wrong_env += [n for n in params if not str(n).startswith(f"/mypaisa-agent/{env}/")]
    if wrong_env:
        checks.append(Check("every name is this environment's", False, ", ".join(map(str, wrong_env))))

    if force_fail:
        checks.append(Check("forced failure (a test run)", False, "--force-fail was given"))
    return checks


def report(env: str, checks: list[Check], phase: int | None = None) -> str:
    failed = [c for c in checks if not c.ok]
    where = f"{env}, up to phase {phase}" if phase is not None else env
    head = f"### Smoke, {where}: " + (f"{len(failed)} of {len(checks)} failed" if failed else f"all {len(checks)} passed")
    rows = "\n".join(f"| {'✅' if c.ok else '❌'} | {c.name} | {c.detail} |" for c in checks)
    return f"{head}\n\n| | Check | Result |\n| --- | --- | --- |\n{rows}\n"


def main(argv: list[str] | None = None) -> int:
    if argv is None:
        argv = sys.argv[1:]
    if argv[:1] == ["selftest"]:
        return selftest()
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--env", required=True, choices=["dev", "prod"])
    parser.add_argument("--up-to-phase", required=True, type=int, choices=sorted(PHASES),
                        help="the phase this environment has reached: every check of that phase and those before it runs")
    parser.add_argument("--stack-outputs", required=True)
    parser.add_argument("--secrets-outputs", required=True)
    parser.add_argument("--force-fail", action="store_true")
    args = parser.parse_args(argv)

    try:
        stack, secrets = outputs(args.stack_outputs), outputs(args.secrets_outputs)
    except SmokeError as exc:
        print(f"smoke: {exc}", file=sys.stderr)
        return 1
    checks = smoke(args.env, stack, secrets, aws_cli, args.force_fail, phase=args.up_to_phase)
    text = report(args.env, checks, args.up_to_phase)
    print(text)
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(text + "\n")
    return 0 if checks and all(c.ok for c in checks) else 1


# --- The selftest -----------------------------------------------------------------------------------------------------


NOT_AUTHORIZED = SmokeError(
    "aws cognito-idp respond-to-auth-challenge: An error occurred (NotAuthorizedException) when calling the "
    "RespondToAuthChallenge operation: Incorrect username or password."
)
CHALLENGE_C = "b" * 43
SESSION = "the-selftest-canned-session"


def _good(env: str) -> dict[str, Any]:
    protected = env == "prod"
    policy = json.dumps({"Statement": [{"Effect": "Deny", "Condition": {"Bool": {"aws:SecureTransport": "false"}}}]})
    return {
        "dynamodb describe-table": {"Table": {"TableStatus": "ACTIVE", "DeletionProtectionEnabled": protected}},
        "dynamodb describe-continuous-backups": {
            "ContinuousBackupsDescription": {
                "PointInTimeRecoveryDescription": {"PointInTimeRecoveryStatus": "ENABLED" if protected else "DISABLED"}
            }
        },
        "s3api get-public-access-block": {
            "PublicAccessBlockConfiguration": {
                "BlockPublicAcls": True,
                "IgnorePublicAcls": True,
                "BlockPublicPolicy": True,
                "RestrictPublicBuckets": True,
            }
        },
        "s3api get-bucket-ownership-controls": {"OwnershipControls": {"Rules": [{"ObjectOwnership": "BucketOwnerEnforced"}]}},
        "s3api get-bucket-encryption": {
            "ServerSideEncryptionConfiguration": {"Rules": [{"ApplyServerSideEncryptionByDefault": {"SSEAlgorithm": "AES256"}}]}
        },
        "s3api get-bucket-versioning": {"Status": "Enabled"} if protected else {},
        "s3api get-bucket-policy": {"Policy": policy},
        "ssm describe-parameters": {
            "Parameters": [
                {"Name": f"/mypaisa-agent/{env}/anthropic/api_key", "Version": 1},
                {"Name": f"/mypaisa-agent/{env}/apple/team_id", "Version": 2},
            ]
        },
        "cognito-idp initiate-auth": {
            "ChallengeName": "CUSTOM_CHALLENGE",
            "Session": SESSION,
            "ChallengeParameters": {"c": CHALLENGE_C, "USERNAME": "mypaisa-smoke-x"},
        },
        "cognito-idp respond-to-auth-challenge": NOT_AUTHORIZED,
    }


def _fake(answers: dict[str, Any], calls: list[list[str]] | None = None) -> Runner:
    def run(args: list[str]) -> Any:
        if calls is not None:
            calls.append(args)
        answer = answers.get(" ".join(args[:2]))
        if isinstance(answer, Exception):
            raise answer
        if answer is None:
            raise SmokeError(f"no answer for {' '.join(args[:2])}")
        return answer

    return run


def _outs(env: str) -> tuple[dict[str, Any], dict[str, Any]]:
    dashboard, api = HOSTS[env]
    stack = {
        "table_name": f"mypaisa-{env}-core",
        "bucket_names": {"site": f"mypaisa-{env}-site", "documents": f"mypaisa-{env}-documents"},
        "site_bucket": f"mypaisa-{env}-site",
        "site_distribution_id": "E2ABCDEFGHIJKL",
        "dashboard_url": f"https://{dashboard}",
        "api_url": f"https://{api}",
        "api_function_name": f"mypaisa-{env}-api",
        "cognito_pools": {env: {"name": f"mypaisa-{env}-users", "id": f"{REGION}_AbCdEf123", "web_client_id": "a" * 26}},
    }
    secrets = {"parameter_names": [f"/mypaisa-agent/{env}/anthropic/api_key", f"/mypaisa-agent/{env}/apple/team_id"]}
    return stack, secrets


Route = tuple[int, dict[str, str], bytes]

SECURITY_HEADERS = {
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
    "Content-Security-Policy": "frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Permissions-Policy": "publickey-credentials-get=(self), publickey-credentials-create=(self), camera=()",
}


def _routes(env: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """The two doors as a healthy environment answers: the dashboard (CloudFront) and the api's own host."""
    v1 = {"Content-Type": "application/json", "Cache-Control": "no-store"}
    api = {
        "/v1/health": (200, dict(v1), json.dumps({"status": "ok", "version": "0", "environment": env}).encode()),
        SESSION_ROUTE: (401, {**v1, "Content-Type": "application/problem+json"}, b'{"code":"unauthenticated"}'),
        "/v1/auth/local": (404, dict(v1), b'{"detail":"Not Found"}'),
        "/docs": (404, {"Content-Type": "application/json"}, b'{"detail":"Not Found"}'),
    }
    dashboard = {
        **{k: v for k, v in api.items() if k.startswith("/v1/")},
        "/": (200, {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", **SECURITY_HEADERS},
              b"<!doctype html><title>MyPaisa</title>"),
        ASSOCIATION: (200, {"Content-Type": "application/json", "Cache-Control": "no-cache", **SECURITY_HEADERS},
                      b'{"applinks":{"details":[]},"webcredentials":{"apps":[]}}'),
        # Served to a client that follows redirects, so a smoke that followed one would pass on it (it must not).
        "/moved-association": (200, {"Content-Type": "application/json"}, b'{"applinks":{"details":[]}}'),
    }
    return dashboard, api


class _Site:
    """A local HTTP server on 127.0.0.1, for the selftest: each path answers as its route says. A route is
    (status, headers, body), a list of them answered in turn (the last repeating), or "hang", which answers nothing
    until the site closes. It records each request's method and headers."""

    def __init__(self) -> None:
        self.routes: dict[str, Any] = {}
        self.seen: list[tuple[str, str, dict[str, str]]] = []
        self.stop = threading.Event()
        site = self

        class Handler(BaseHTTPRequestHandler):
            def _answer(self) -> None:
                path = self.path.split("?", 1)[0]
                site.seen.append((self.command, path, {k.lower(): v for k, v in self.headers.items()}))
                route = site.routes.get(path, (404, {"Content-Type": "text/plain"}, b"no route"))
                if route == "hang":
                    site.stop.wait(10)
                    return
                if isinstance(route, list):
                    route = route.pop(0) if len(route) > 1 else route[0]
                code, headers, body = route
                self.send_response(code)
                for name, value in headers.items():
                    self.send_header(name, value)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            do_GET = _answer  # noqa: N815
            do_POST = _answer  # noqa: N815
            do_HEAD = _answer  # noqa: N815

            def log_message(self, *_args: Any) -> None:
                return

        class Server(ThreadingHTTPServer):
            daemon_threads = True

            def handle_error(self, request: Any, client_address: Any) -> None:  # a hung route's late write
                return

        self.server = Server(("127.0.0.1", 0), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server.server_address[1]}"

    def close(self) -> None:
        self.stop.set()
        self.server.shutdown()
        self.server.server_close()


def _closed_port() -> str:
    """A loopback URL with nothing listening behind it."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    return f"http://127.0.0.1:{port}"


def _canned_fetch(env: str, routes: tuple[dict[str, Any], dict[str, Any]], seen: list[str] | None = None) -> Fetch:
    """The two doors' routes at the environment's real hosts, with no network: for the smoke's own plumbing."""
    bases = dict(zip((f"https://{h}" for h in HOSTS[env]), routes, strict=True))

    def fetch(url: str) -> Answer:
        if seen is not None:
            seen.append(url)
        for base, table in bases.items():
            if url.startswith(base + "/"):
                code, headers, body = table.get(url[len(base):], (404, {}, b""))
                return Answer(code, {k.lower(): v for k, v in headers.items()}, body)
        raise SmokeError(f"GET {url}: no such host here")

    return fetch


def selftest() -> int:  # noqa: PLR0915
    results: list[tuple[str, bool]] = []

    def passes(name: str, env: str, answers: dict[str, Any], stack=None, secrets=None, force=False, phase=0, fetch=None) -> None:  # noqa: ANN001, PLR0913
        s, p = _outs(env)
        checks = smoke(env, s if stack is None else stack, p if secrets is None else secrets, _fake(answers), force,
                       phase=phase, fetch=fetch or _canned_fetch(env, _routes(env)))
        bad = [f"{c.name}: {c.detail}" for c in checks if not c.ok]
        results.append((name + (f" [failed: {bad}]" if bad else ""), bool(checks) and not bad))

    def fails(name: str, env: str, answers: dict[str, Any], needle: str, stack=None, secrets=None, force=False, phase=0, fetch=None) -> None:  # noqa: ANN001, PLR0913
        s, p = _outs(env)
        checks = smoke(env, s if stack is None else stack, p if secrets is None else secrets, _fake(answers), force,
                       phase=phase, fetch=fetch or _canned_fetch(env, _routes(env)))
        bad = [c for c in checks if not c.ok]
        results.append((name, any(needle in f"{c.name} {c.detail}" for c in bad)))

    def mutate(env: str, key: str, value: Any) -> dict[str, Any]:
        answers = _good(env)
        answers[key] = value
        return answers

    # Phase 0: the stack (MA-107).
    passes("prod: a healthy empty stack", "prod", _good("prod"))
    passes("dev: a healthy empty stack", "dev", _good("dev"))
    fails("prod: the table still creating", "prod", mutate("prod", "dynamodb describe-table", {"Table": {"TableStatus": "CREATING", "DeletionProtectionEnabled": True}}), "status CREATING")
    fails("prod: no deletion protection", "prod", mutate("prod", "dynamodb describe-table", {"Table": {"TableStatus": "ACTIVE", "DeletionProtectionEnabled": False}}), "deletion protection")
    fails("prod: no point-in-time recovery", "prod", mutate("prod", "dynamodb describe-continuous-backups", {"ContinuousBackupsDescription": {"PointInTimeRecoveryDescription": {"PointInTimeRecoveryStatus": "DISABLED"}}}), "point-in-time")
    fails("prod: one public-access flag off", "prod", mutate("prod", "s3api get-public-access-block", {"PublicAccessBlockConfiguration": {"BlockPublicAcls": True, "IgnorePublicAcls": True, "BlockPublicPolicy": False, "RestrictPublicBuckets": True}}), "BlockPublicPolicy")
    fails("prod: objects owned by writers", "prod", mutate("prod", "s3api get-bucket-ownership-controls", {"OwnershipControls": {"Rules": [{"ObjectOwnership": "ObjectWriter"}]}}), "owner enforced")
    fails("prod: no encryption rule", "prod", mutate("prod", "s3api get-bucket-encryption", {}), "encrypted")
    fails("prod: versioning suspended", "prod", mutate("prod", "s3api get-bucket-versioning", {"Status": "Suspended"}), "versioned")
    fails("prod: no TLS-only deny", "prod", mutate("prod", "s3api get-bucket-policy", {"Policy": json.dumps({"Statement": [{"Effect": "Allow"}]})}), "TLS only")
    fails("prod: a parameter missing", "prod", mutate("prod", "ssm describe-parameters", {"Parameters": [{"Name": "/mypaisa-agent/prod/anthropic/api_key", "Version": 1}]}), "apple/team_id")
    fails("prod: a call that errors fails, never skips", "prod", mutate("prod", "s3api get-bucket-encryption", SmokeError("AccessDenied")), "could not run")
    fails("prod: no table in the outputs", "prod", _good("prod"), "name no table", stack={"bucket_names": {"site": "mypaisa-prod-site"}})
    fails("prod: no bucket in the outputs", "prod", _good("prod"), "name no bucket", stack={"table_name": "mypaisa-prod-core"})
    fails("prod: no parameter in the outputs", "prod", _good("prod"), "name no parameter", secrets={})
    fails("prod: dev's outputs given to prod", "prod", _good("prod"), "this environment's", stack=_outs("dev")[0])
    fails("dev: the forced failure", "dev", _good("dev"), "forced failure", force=True)
    fails("prod: the forced failure", "prod", _good("prod"), "forced failure", force=True)

    # The placeholders are reported, never a failure, in phase 0 (a Lambda's release refuses them before this runs).
    s, p = _outs("prod")
    held = [c for c in smoke("prod", s, p, _fake(_good("prod")), phase=0) if c.name == "parameters holding a value"]
    results.append(("prod: placeholders reported, not failed", bool(held) and held[0].ok and "1 still" in held[0].detail))

    # Read-only: every call the smoke made is a describe, get or list, and no call asks for a value.
    calls: list[list[str]] = []
    smoke("prod", s, p, _fake(_good("prod"), calls), phase=0)
    results.append(("every call reads", bool(calls) and all(c[1].startswith(READ_VERBS) for c in calls)))
    results.append(("no call asks for a value", all("get-parameter" not in c[1] and "--with-decryption" not in c for c in calls)))

    # The rule refuses a write before it reaches the CLI, through the wrapper and through the CLI's own guard.
    def wrote() -> Any:
        raise AssertionError("the write reached the runner")

    def refuses(name: str, guard: Runner, args: list[str]) -> None:
        try:
            guard(args)
            results.append((name, False))
        except SmokeError as exc:
            results.append((name, "read-only" in str(exc)))
        except AssertionError:
            results.append((name, False))

    for name, guard in (("the wrapper", read_only(lambda _a: wrote())), ("the CLI", aws_cli)):
        refuses(f"{name} refuses a write", guard, ["s3api", "put-bucket-policy", "--bucket", "mypaisa-prod-site"])
    # Cognito's two public calls pass only unsigned, and only in dev; nothing else of Cognito's passes anywhere.
    start = ["cognito-idp", "initiate-auth", UNSIGNED, "--auth-flow", "CUSTOM_AUTH", "--client-id", "x"]
    for name, guard, args in (
        ("prod's wrapper refuses Cognito's initiate-auth, even unsigned", read_only(lambda _a: wrote()), start),
        ("prod's smoke runs under a guard that refuses initiate-auth, even unsigned", env_guard("prod", lambda _a: wrote()), start),
        ("prod's smoke runs under a guard that refuses respond-to-auth-challenge, even unsigned", env_guard("prod", lambda _a: wrote()),
         ["cognito-idp", "respond-to-auth-challenge", UNSIGNED, "--client-id", "x"]),
        ("dev's wrapper refuses a signed initiate-auth", read_only(lambda _a: wrote(), public_auth=True),
         [a for a in start if a != UNSIGNED]),
        ("dev's wrapper refuses an unsigned sign-up", read_only(lambda _a: wrote(), public_auth=True),
         ["cognito-idp", "sign-up", UNSIGNED, "--client-id", "x"]),
        ("dev's wrapper refuses admin-initiate-auth", read_only(lambda _a: wrote(), public_auth=True),
         ["cognito-idp", "admin-initiate-auth", UNSIGNED, "--user-pool-id", "x"]),
        ("the CLI refuses a signed initiate-auth", aws_cli, [a for a in start if a != UNSIGNED]),
        ("the CLI refuses --no-sign-request anywhere but straight after the operation", aws_cli,
         ["cognito-idp", "initiate-auth", "--client-id", UNSIGNED]),
        ("the CLI refuses an unsigned sign-up", aws_cli, ["cognito-idp", "sign-up", UNSIGNED]),
    ):
        refuses(name, guard, args)
    # The smoke itself runs every check under its environment's guard: a check planted to write is refused there,
    # and the write never reaches the runner.
    for env, target, write in (
        ("prod", "check_table", ["dynamodb", "delete-table", "--table-name", "mypaisa-prod-core"]),
        ("dev", "check_table", ["cognito-idp", "sign-up", UNSIGNED, "--client-id", "x"]),
    ):
        planted_calls: list[list[str]] = []
        real = globals()[target]
        globals()[target] = lambda _name, _protected, aws, write=write: aws(write)
        try:
            planted = smoke(env, *_outs(env), _fake(_good(env), planted_calls), phase=0)
        finally:
            globals()[target] = real
        results.append((f"{env}: a check planted to write ({write[0]} {write[1]}) is refused inside the smoke", any(
            not c.ok and "read-only" in c.detail for c in planted) and all(c[:2] != write[:2] for c in planted_calls)))
    passed: list[list[str]] = []
    read_only(lambda a: passed.append(a), public_auth=True)(start)
    env_guard("dev", lambda a: passed.append(a))(start)
    results.append(("dev's wrapper and dev's smoke let an unsigned initiate-auth through", passed == [start, start]))

    # Phase 1 through the smoke itself, on canned answers at the real hosts: the plumbing, the pins and Cognito.
    passes("dev phase 1: a healthy environment", "dev", _good("dev"), phase=1)
    passes("prod phase 1: a healthy environment (HTTP only)", "prod", _good("prod"), phase=1)
    dev_calls: list[list[str]] = []
    seen: list[str] = []
    dev_s, dev_p = _outs("dev")
    dev_checks = smoke("dev", dev_s, dev_p, _fake(_good("dev"), dev_calls), phase=1, fetch=_canned_fetch("dev", _routes("dev"), seen))
    names = {c.name for c in dev_checks}
    results.append(("dev phase 1 runs every HTTP check and both Cognito checks", {
        FAKE_CHECK, WRONG_CHECK, "api health, through the dashboard", "association file: a JSON object",
        "dashboard header: Cross-Origin-Opener-Policy", "no docs (/docs 404), at the api's host"} <= names))
    results.append(("dev phase 1: every AWS call reads, or is one of Cognito's two public calls, unsigned", bool(dev_calls) and all(
        c[1].startswith(READ_VERBS) or ((c[0], c[1]) in PUBLIC_AUTH and c[2] == UNSIGNED) for c in dev_calls)))
    results.append(("dev phase 1: Cognito is asked once each, in order", [c[1] for c in dev_calls if c[0] == "cognito-idp"]
                    == ["initiate-auth", "respond-to-auth-challenge"]))
    respond = next((c for c in dev_calls if c[1:2] == ["respond-to-auth-challenge"]), [])
    results.append(("dev phase 1: the wrong answer answers the fake challenge's session, as its user", SESSION in respond
                    and json.loads(respond[respond.index("--challenge-responses") + 1])["USERNAME"] == "mypaisa-smoke-x"))
    shown = report("dev", dev_checks, 1)
    results.append(("dev phase 1: the report shows neither the session nor the challenge", SESSION not in shown and CHALLENGE_C not in shown))
    results.append(("dev phase 1: every URL read is https, at dev's two hosts", bool(seen) and all(
        u.startswith(("https://dashboard-dev.mypaisapp.com/", "https://api-dev.mypaisapp.com/")) for u in seen)))
    prod_calls: list[list[str]] = []
    smoke("prod", *_outs("prod"), _fake(_good("prod"), prod_calls), phase=1, fetch=_canned_fetch("prod", _routes("prod")))
    results.append(("prod phase 1: no Cognito call, every call reads", bool(prod_calls) and all(c[1].startswith(READ_VERBS) for c in prod_calls)))
    zero_seen: list[str] = []
    zero_calls: list[list[str]] = []
    smoke("dev", dev_s, dev_p, _fake(_good("dev"), zero_calls), phase=0, fetch=_canned_fetch("dev", _routes("dev"), zero_seen))
    results.append(("dev phase 0: no HTTP and no Cognito", zero_seen == [] and all(c[0] != "cognito-idp" for c in zero_calls)))
    fails("a phase the smoke has no checks for", "dev", _good("dev"), "phases 0 to 1 only", phase=2)

    def stack_with(env: str, **changes: Any) -> dict[str, Any]:
        stack = _outs(env)[0]
        for key, value in changes.items():
            if value is None:
                stack.pop(key, None)
            else:
                stack[key] = value
        return stack

    fails("dev phase 1: no dashboard_url (web hosting off)", "dev", _good("dev"), "name no dashboard_url", phase=1, stack=stack_with("dev", dashboard_url=None))
    fails("dev phase 1: no api_url", "dev", _good("dev"), "name no api_url", phase=1, stack=stack_with("dev", api_url=None))
    fails("dev phase 1: prod's dashboard in dev's outputs", "dev", _good("dev"), "not https://dashboard-dev", phase=1, stack=stack_with("dev", dashboard_url="https://dashboard.mypaisapp.com"))
    fails("dev phase 1: the dashboard over plain HTTP", "dev", _good("dev"), "not https://dashboard-dev", phase=1, stack=stack_with("dev", dashboard_url="http://dashboard-dev.mypaisapp.com"))
    fails("dev phase 1: the api at another host", "dev", _good("dev"), "not https://api-dev", phase=1, stack=stack_with("dev", api_url="https://api-dev.example.com"))
    fails("dev phase 1: prod's site bucket in dev's outputs", "dev", _good("dev"), "this environment's", phase=1, stack=stack_with("dev", site_bucket="mypaisa-prod-site"))
    fails("dev phase 1: prod's api function in dev's outputs", "dev", _good("dev"), "this environment's", phase=1, stack=stack_with("dev", api_function_name="mypaisa-prod-api"))
    fails("dev phase 1: the api answers for prod", "dev", _good("dev"), "not dev", phase=1,
          fetch=_canned_fetch("dev", _routes("prod")))

    # Cognito (dev): each way the fake challenge or the wrong answer can go wrong fails, and none is a skip.
    def challenge(**changes: Any) -> dict[str, Any]:
        answer = dict(_good("dev")["cognito-idp initiate-auth"])
        for key, value in changes.items():
            if value is None:
                answer.pop(key, None)
            else:
                answer[key] = value
        return answer

    cog = "cognito-idp initiate-auth"
    reply = "cognito-idp respond-to-auth-challenge"
    lambda_error = SmokeError("aws cognito-idp x: An error occurred (UserLambdaValidationException) when calling the X operation: VerifyAuthChallengeResponse failed")
    for name, key, value, needle in (
        ("an unknown user refused outright (Define did not fake one)", cog,
         SmokeError("aws cognito-idp initiate-auth: An error occurred (UserNotFoundException) when calling the InitiateAuth operation: User does not exist."), "could not run"),
        ("Define's trigger failing", cog, lambda_error, "could not run"),
        ("another challenge than CUSTOM_CHALLENGE", cog, challenge(ChallengeName="PASSWORD_VERIFIER"), "CUSTOM_CHALLENGE expected"),
        ("no session", cog, challenge(Session=None), "no session"),
        ("no challenge c (Create did not run)", cog, challenge(ChallengeParameters={"USERNAME": "x"}), "Create did not run"),
        ("a short challenge c", cog, challenge(ChallengeParameters={"c": "b" * 42}), "Create did not run"),
        ("tokens for an unknown user", cog, challenge(AuthenticationResult={"IdToken": "x"}), "tokens issued"),
        ("the wrong answer accepted", reply, {"AuthenticationResult": {"IdToken": "x"}}, "was not refused"),
        ("the wrong answer given another challenge", reply, {"ChallengeName": "CUSTOM_CHALLENGE", "Session": "s"}, "was not refused"),
        ("Verify's trigger failing (not a refusal)", reply, lambda_error, "not as a wrong answer"),
        ("the respond call refused for another reason", reply, SmokeError("aws cognito-idp respond-to-auth-challenge: AccessDenied"), "not as a wrong answer"),
    ):
        fails(f"dev phase 1 Cognito: {name}", "dev", mutate("dev", key, value), needle, phase=1)
    fails("dev phase 1 Cognito: no dev pool in the outputs", "dev", _good("dev"), "name no dev pool", phase=1, stack=stack_with("dev", cognito_pools={"local": {}}))
    fails("dev phase 1 Cognito: the laptop's pool given as dev's", "dev", _good("dev"), "not mypaisa-dev-users", phase=1,
          stack=stack_with("dev", cognito_pools={"dev": {"name": "mypaisa-local-users", "web_client_id": "a" * 26}}))
    fails("dev phase 1 Cognito: no web client id", "dev", _good("dev"), "no web client id", phase=1,
          stack=stack_with("dev", cognito_pools={"dev": {"name": "mypaisa-dev-users", "web_client_id": ""}}))
    fails("dev phase 1 Cognito: no wrong answer tried without a challenge", "dev", mutate("dev", cog, challenge(Session=None)), "not tried", phase=1)

    # The usage: the phase is required, and a phase with no checks is refused before anything runs.
    for name, argv in (
        ("usage: no --up-to-phase", ["--env", "dev", "--stack-outputs", "x", "--secrets-outputs", "y"]),
        ("usage: --up-to-phase 2, which has no checks yet", ["--env", "dev", "--up-to-phase", "2", "--stack-outputs", "x", "--secrets-outputs", "y"]),
    ):
        try:
            with open(os.devnull, "w") as quiet:
                saved, sys.stderr = sys.stderr, quiet
                try:
                    code = main(argv)
                finally:
                    sys.stderr = saved
        except SystemExit as exc:
            code = exc.code
        results.append((name, code == 2))  # noqa: PLR2004

    # Phase 1's HTTP checks, each against a local server with one fault planted (lessons 12, 16 and 49).
    global PAUSE  # noqa: PLW0603
    saved_pause, PAUSE = PAUSE, 0.0
    dashboard_site, api_site = _Site(), _Site()
    try:
        results.extend(_http_cases(dashboard_site, api_site))
    finally:
        PAUSE = saved_pause
        dashboard_site.close()
        api_site.close()

    failed = [name for name, ok in results if not ok]
    for name in failed:
        print(f"FAIL {name}", file=sys.stderr)
    if failed:
        print(f"smoke selftest: {len(failed)} of {len(results)} cases failed", file=sys.stderr)
        return 1
    print(f"smoke selftest: {len(results)} cases, all as expected")
    return 0


def _http_cases(dashboard: _Site, api: _Site) -> list[tuple[str, bool]]:  # noqa: PLR0915
    """Each HTTP check bites: a healthy pair of sites passes, and each planted fault fails the check it names."""
    results: list[tuple[str, bool]] = []

    def fetch(url: str) -> Answer:
        return http_get(url, timeout=0.5)

    def serve(changes: dict[tuple[str, str], Any] | None = None, env: str = "dev") -> None:
        good = _routes(env)
        dashboard.routes, api.routes = dict(good[0]), dict(good[1])
        for (door, path), route in (changes or {}).items():
            table = dashboard.routes if door == "dashboard" else api.routes
            if route is None:
                table.pop(path, None)
            else:
                table[path] = route

    def run(api_base: str | None = None) -> list[Check]:
        return http_checks("dev", dashboard.url, api_base or api.url, fetch)

    def header(door: str, path: str, name: str, value: str | None) -> dict[tuple[str, str], Any]:
        table = _routes("dev")[0 if door == "dashboard" else 1]
        code, headers, body = table[path]
        headers = {k: v for k, v in headers.items() if k.lower() != name.lower()}
        if value is not None:
            headers[name] = value
        return {(door, path): (code, headers, body)}

    def answered(door: str, path: str, code: int, body: bytes | None = None) -> dict[tuple[str, str], Any]:
        table = _routes("dev")[0 if door == "dashboard" else 1]
        _, headers, old = table[path]
        return {(door, path): (code, headers, old if body is None else body)}

    def fails(name: str, changes: dict[tuple[str, str], Any], check: str, api_base: str | None = None) -> None:
        serve(changes)
        checks = run(api_base)
        bad = [c.name for c in checks if not c.ok]
        results.append((f"http: {name}" + ("" if check in bad else f" [failed instead: {bad}]"), check in bad))

    serve()
    dashboard.seen.clear()
    api.seen.clear()
    good = run()
    wrong = [f"{c.name}: {c.detail}" for c in good if not c.ok]
    results.append(("http: a healthy pair of sites passes" + (f" [failed: {wrong}]" if wrong else ""), bool(good) and not wrong))
    requests = dashboard.seen + api.seen
    results.append(("http: every request is a GET, with no cookie and no credentials", bool(requests) and all(
        method == "GET" and "cookie" not in headers and "authorization" not in headers for method, _, headers in requests)))
    results.append(("http: each URL is read once", len(requests) == len({(id(s), p) for s in (dashboard, api) for _, p, _ in s.seen})))

    health_dash = "api health, through the dashboard"
    health_api = "api health, at the api's host"
    fails("the dashboard's /v1/health answers 500", answered("dashboard", "/v1/health", 500), health_dash)
    fails("the api's /v1/health is not JSON", answered("api", "/v1/health", 200, b"<html>"), health_api)
    fails("the api's /v1/health says another status", answered("api", "/v1/health", 200, b'{"status":"down","environment":"dev"}'), health_api)
    fails("the api answers for prod", answered("api", "/v1/health", 200, b'{"status":"ok","environment":"prod"}'), health_api)
    fails("the health answer without no-store", header("dashboard", "/v1/health", "Cache-Control", "max-age=60"), health_dash)
    fails("the dashboard's /v1 falls through to the page (no /v1/* behaviour)", {("dashboard", "/v1/health"): _routes("dev")[0]["/"]}, health_dash)

    gate_dash = "no session: 401, no-store, through the dashboard"
    gate_api = "no session: 401, no-store, at the api's host"
    fails("a /v1 route open with no session", answered("dashboard", SESSION_ROUTE, 200, b"{}"), gate_dash)
    fails("a /v1 route forbidden, not unauthenticated", answered("api", SESSION_ROUTE, 403), gate_api)
    fails("the 401 without Cache-Control", header("api", SESSION_ROUTE, "Cache-Control", None), gate_api)
    fails("the 401 with no-cache, not no-store", header("dashboard", SESSION_ROUTE, "Cache-Control", "no-cache"), gate_dash)

    stub_dash = "no stub sign-in (/v1/auth/local 404), through the dashboard"
    stub_api = "no stub sign-in (/v1/auth/local 404), at the api's host"
    fails("/v1/auth/local exists (405 to a GET)", answered("dashboard", "/v1/auth/local", 405), stub_dash)
    fails("/v1/auth/local answers 200", answered("api", "/v1/auth/local", 200), stub_api)
    fails("/v1/auth/local's 404 without no-store", header("dashboard", "/v1/auth/local", "Cache-Control", None), stub_dash)
    fails("/docs served", answered("api", "/docs", 200, b"<html>swagger</html>"), "no docs (/docs 404), at the api's host")

    fails("the page answers 403 (no origin access)", answered("dashboard", "/", 403), "dashboard page: 200, HTML")
    fails("the page served as a download", header("dashboard", "/", "Content-Type", "binary/octet-stream"), "dashboard page: 200, HTML")
    fails("the page cached for a year", header("dashboard", "/", "Cache-Control", "public, max-age=31536000, immutable"), "dashboard page: no-cache")
    fails("the page with no Cache-Control", header("dashboard", "/", "Cache-Control", None), "dashboard page: no-cache")
    for name, value, check in (
        ("no HSTS", None, "Strict-Transport-Security"),
        ("HSTS for one year", "max-age=31536000; includeSubDomains", "Strict-Transport-Security"),
        ("no CSP header", None, "Content-Security-Policy frame-ancestors"),
        ("a CSP that lets the page be framed", "frame-ancestors 'self'", "Content-Security-Policy frame-ancestors"),
        ("no nosniff", None, "X-Content-Type-Options"),
        ("a looser Referrer-Policy", "unsafe-url", "Referrer-Policy"),
        ("no Referrer-Policy", None, "Referrer-Policy"),
        ("COOP same-origin-allow-popups (the popup went with MA-426)", "same-origin-allow-popups", "Cross-Origin-Opener-Policy"),
        ("no COOP", None, "Cross-Origin-Opener-Policy"),
        ("a Permissions-Policy without passkey creation", "publickey-credentials-get=(self)", "Permissions-Policy"),
        ("no Permissions-Policy", None, "Permissions-Policy"),
    ):
        header_name = check.split(" ")[0]
        fails(name, header("dashboard", "/", header_name, value), f"dashboard header: {check}")

    fails("the association file missing (CloudFront's 404)", {("dashboard", ASSOCIATION): None}, "association file: 200, no redirect")
    fails("the association file behind a redirect (not followed)",
          {("dashboard", ASSOCIATION): (301, {"Location": dashboard.url + "/moved-association"}, b"")}, "association file: 200, no redirect")
    fails("the association file as binary/octet-stream", header("dashboard", ASSOCIATION, "Content-Type", "binary/octet-stream"), "association file: application/json")
    fails("the page served in the association file's place", {("dashboard", ASSOCIATION): _routes("dev")[0]["/"]}, "association file: a JSON object")
    fails("the association file a JSON list", answered("dashboard", ASSOCIATION, 200, b"[]"), "association file: a JSON object")

    # Fail closed: a host that hangs, one that refuses, and a 503 that never ends fail; a 503 that ends passes.
    fails("the api hangs past the timeout", {("api", "/v1/health"): "hang"}, health_api)
    fails("nothing listens at the api's host", {}, health_api, api_base=_closed_port())
    fails("the api answers 503 every time", answered("api", "/v1/health", 503), health_api)
    serve({("api", "/v1/health"): [(503, {}, b""), (502, {}, b""), _routes("dev")[1]["/v1/health"]]})
    healed = run()
    results.append(("http: a 503 and a 502 that end on the third try pass", all(c.ok for c in healed)))
    serve({("api", "/v1/health"): [(503, {}, b""), (503, {}, b""), (503, {}, b""), _routes("dev")[1]["/v1/health"]]})
    results.append(("http: a 503 three times fails (three tries, no more)", any(
        c.name == health_api and not c.ok for c in run())))
    results.append(("http: a file:// URL is refused before any read", _raises(lambda: http_get("file:///etc/hosts"))))
    return results


def _raises(fn: Callable[[], Any]) -> bool:
    try:
        fn()
    except SmokeError:
        return True
    return False


if __name__ == "__main__":
    sys.exit(main())

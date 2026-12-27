"""The api's Lambda entry point (MA-266; docs/backend/auth-design.md §7 step 4): `mypaisa-dev-api`, whose
`image_config.command` names `handler` below, behind the REST API's Lambda proxy on `api-dev.mypaisapp.com`.

`handler` is Mangum over `create_app()`, built once per container from the environment's settings (`MYPAISA_*`, which
Terraform sets), on the first invocation, and kept. Building it reads nothing: the container's clients are made, never
called. It is built on the first call rather than at import, so the image's build check imports this module with no
environment set, and a build that fails is not kept: the next invocation tries again.

- **The start steps run on a cold start, and nothing is served without them.** Mangum runs the app's own lifespan,
  the one uvicorn runs on the laptop, around every invocation (`lifespan="on"`), so the container's start steps (the
  broker key read from SSM) run before the first request reaches a route. A step that fails fails the invocation:
  Mangum raises `LifespanFailure` out of `handler`, Lambda counts the error and API Gateway answers 502; no route
  answers without the key, and the next invocation reads it again, so a key put after the failure is taken with no
  redeploy. On a warm container the steps are asked again and answer at once, since the key is read once and kept
  (`gateways/ssm.py`). "on", not "auto": with "auto" an app that answered no lifespan would be served without its
  start steps. Shutdown work would run after every invocation, so the lifespan keeps none.
- **Never as the laptop.** `environment` defaults to local, which serves `/docs` and takes a plain-HTTP origin; here
  an environment left unset or local is an `ApiConfigError` on every invocation, and nothing is served.
- **Problems go as text.** Mangum base64-encodes a body whose content type holds none of its text types, and
  `application/problem+json` holds none of its defaults; API Gateway would hand such a body on as base64. So the
  problem type is named beside them.
- **A gzipped answer goes as base64** (MA-478, `api/middleware.py`): its type is JSON but its bytes are never UTF-8
  (gzip's second byte cannot start a character), so Mangum base64-encodes it and says so in `isBase64Encoded`. API
  Gateway hands the browser the bytes because the REST API's binary media types are `*/*`; with them it may also send
  a request's body as base64, which Mangum reads (`infra/modules/mypaisa/api.tf`).
- **API Gateway's request id** reaches `api/middleware.py` in Mangum's scope (`aws.event`) and goes back as
  `x-request-id`.

RunRecord: Planned, MA-29. This module is a composition root: nothing imports it (a lint-imports contract)."""

import functools
from typing import Any, Final

from mangum import Mangum
from mangum.adapter import DEFAULT_TEXT_MIME_TYPES
from mangum.types import LambdaContext, LambdaEvent

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings, get_settings

PROBLEM_JSON: Final = "application/problem+json"  # api/problems.py's, sent as text like JSON
TEXT_TYPES: Final = (*DEFAULT_TEXT_MIME_TYPES, PROBLEM_JSON)
NOT_LOCAL: Final = "the api Lambda runs as dev or prod: MYPAISA_ENVIRONMENT is unset or local"


class ApiConfigError(RuntimeError):
    """The function's environment is the laptop's: it fails loudly on every invocation until it is set."""


def adapter(settings: Settings, container: Container | None = None) -> Mangum:
    """Mangum over the app `settings` and `container` (else the one the settings build) make, running the app's
    lifespan around each invocation. An environment of local is an `ApiConfigError`."""
    if settings.environment == "local":
        raise ApiConfigError(NOT_LOCAL)
    return Mangum(create_app(settings, container), lifespan="on", text_mime_types=list(TEXT_TYPES))


@functools.cache
def container_adapter() -> Mangum:
    """This container's adapter, from the environment's settings: built at the first invocation, then kept."""
    return adapter(get_settings())


def handler(event: LambdaEvent, context: LambdaContext) -> dict[str, Any]:
    """The Lambda handler: API Gateway's proxy event in, its proxy answer out."""
    return container_adapter()(event, context)

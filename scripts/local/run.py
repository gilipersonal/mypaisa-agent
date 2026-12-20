#!/usr/bin/env python3
# pyright: basic, reportTypedDictNotRequiredAccess=false
"""Starts the local stack (MA-198): moto, then the app on loopback.

uv run --directory backend python ../scripts/local/run.py                 # the scripted agent: no key, no spend
uv run --directory backend python ../scripts/local/run.py --agent claude  # Claude on dev's key, which costs money

Inside `compose.yaml`'s `api` container (MA-387) it runs with `--docker`: no moto in this process, the stand-ins at
the endpoints the container is given (MYPAISA_DYNAMODB_ENDPOINT, MYPAISA_SQS_ENDPOINT, MYPAISA_S3_ENDPOINT), and the
app bound to the container's own interface, which compose publishes on 127.0.0.1 alone (`scripts/local/stack.sh`).

The sign-in mode is MYPAISA_LOCAL_AUTH (MA-417, docs/backend/auth-design.md §6.1): stub when unset, for tests and
agents; cognito for people, which `stack.sh up --cognito` and `up --owner` set. Stub mode refuses to start beside any
AWS credential in the environment (§6.4 item 4), named and never shown; the app itself refuses the rest at start
(`app.py`'s `refuse_to_start`), and uvicorn then exits.

Live mode (MA-448): with MYPAISA_LOCAL_RELOAD=1 inside the container (`stack.sh up --owner --live` or
`up --cognito --live`, which mount backend/src and scripts/local read-only over the image's copies through
`compose.live.yaml`), uvicorn runs `live_app` as a factory with reload on, watching both mounted folders, and builds
the app again in a fresh process after each saved change. The factory builds what `run_in_docker` builds without it:
the same settings from `start_settings`, the same endpoints, the same `create_local_app`, so every refusal runs again
on each reload, but one: a reload after the local api role's hour starts with sign-in waiting rather than stopping
(`app.py`'s `start_or_wait`, MA-449). Without the variable nothing changes.
"""

import argparse
import os
import sys
from pathlib import Path

import boto3
import uvicorn
from fastapi import FastAPI

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from local import aws, config
from local.agents import Agent, ClaudeAgent, ScriptedAgent
from local.app import LocalStartRefusedError, create_local_app, credential_variables, local_settings
from mypaisa_agent.core.config import Settings

DEV_KEY_PARAMETER = (
    "/mypaisa-agent/dev/anthropic/api_key"  # read at run time, never printed or stored (ARCHITECTURE §13)
)
AGENTS = ("scripted", "claude")

# Live mode (MA-448): compose.live.yaml mounts these over the image's copies. The backend is installed editable by the
# image's `uv sync` (its .pth names /app/backend/src), so the mounted src is the code imported.
RELOAD = "MYPAISA_LOCAL_RELOAD"
LIVE_AGENT = "MYPAISA_LOCAL_AGENT"  # the agent the reloading parent hands each fresh process; set by run_in_docker
LIVE_APP_DIR = "/app/scripts/local"
LIVE_DIRS = ("/app/backend/src", LIVE_APP_DIR)
LIVE_FACTORY = "run:live_app"  # this file, imported from LIVE_APP_DIR in each fresh process


def build_agent(name: str) -> Agent:
    if name == "scripted":
        return ScriptedAgent()
    from anthropic import AsyncAnthropic  # noqa: PLC0415 - only this mode needs the SDK at run time

    ssm = boto3.client("ssm", region_name=config.REGION)
    key = ssm.get_parameter(Name=DEV_KEY_PARAMETER, WithDecryption=True)["Parameter"]["Value"]
    return ClaudeAgent(AsyncAnthropic(api_key=key))


def start_settings() -> Settings:
    """The mode's settings, or a `SystemExit` saying why this process may not start in it: stub mode with an AWS
    credential set (§6.4 item 4), Cognito mode without the laptop pool's ids (`app.py`'s `local_settings`)."""
    try:
        settings = local_settings()
    except LocalStartRefusedError as e:
        raise SystemExit(str(e)) from None
    if settings.local_auth != config.COGNITO:
        found = credential_variables(os.environ)
        if found:
            message = f"stub mode runs with no AWS credentials: unset {', '.join(found)} (auth-design §6.4)"
            raise SystemExit(message)
    return settings


def main() -> None:
    parser = argparse.ArgumentParser(description="The whole app on the laptop.")
    parser.add_argument("--agent", choices=AGENTS, default="scripted")
    parser.add_argument("--port", type=int, default=config.API_PORT)
    parser.add_argument("--moto-port", type=int, default=config.MOTO_PORT)
    parser.add_argument("--docker", action="store_true", help="inside compose.yaml's api container (MA-387)")
    args = parser.parse_args()
    settings = start_settings()
    if args.docker:
        run_in_docker(args.agent, args.port, settings)
        return
    moto = aws.start_moto(args.moto_port)
    try:
        stack = aws.connect(f"http://{config.HOST}:{args.moto_port}")
        app = create_local_app(stack, build_agent(args.agent), settings=settings)
        where = f"http://{config.HOST}:{args.port}"
        print(f"local stack: {where} (agent: {args.agent}, sign-in: {settings.local_auth}, moto on {args.moto_port})")  # noqa: T201
        uvicorn.run(app, host=config.HOST, port=args.port, log_level="warning")
    finally:
        moto.stop()


def live_reload() -> bool:
    """Whether MYPAISA_LOCAL_RELOAD asks for live mode: "1" is on, unset, empty or "0" off, and anything else a
    `SystemExit`, so a typo never leaves the stack quietly in the other mode."""
    value = os.environ.get(RELOAD, "")
    if value not in {"", "0", "1"}:
        message = f'{RELOAD} is "1" (live mode) or "0" or unset, not {value!r}'
        raise SystemExit(message)
    return value == "1"


def docker_app(agent: str, settings: Settings, *, live: bool = False) -> FastAPI:
    """The app against compose.yaml's stand-ins, at the endpoints the container is given, in the mode `settings`
    names: what the api container serves, live (`live`, from `live_app`) or not."""
    endpoints = aws.Endpoints(
        dynamodb=os.environ["MYPAISA_DYNAMODB_ENDPOINT"],
        sqs=os.environ["MYPAISA_SQS_ENDPOINT"],
        s3=os.environ["MYPAISA_S3_ENDPOINT"],
    )
    return create_local_app(aws.connect_services(endpoints), build_agent(agent), settings=settings, live=live)


def refuse_outside_docker() -> None:
    if not config.in_docker():
        message = "--docker runs only inside compose.yaml's api container (MYPAISA_LOCAL_DOCKER=1)"
        raise SystemExit(message)


def live_app() -> FastAPI:
    """Live mode's factory, which uvicorn calls in each fresh process: refused outside the container, then exactly
    what `run_in_docker` builds, with the settings worked out again by `start_settings`, so its refusals run on every
    reload. The agent is the one the reloading parent was started with (MYPAISA_LOCAL_AGENT)."""
    refuse_outside_docker()
    agent = os.environ.get(LIVE_AGENT, "")
    if agent not in AGENTS:
        message = f"live mode's factory needs {LIVE_AGENT} set to one of {', '.join(AGENTS)} by run_in_docker"
        raise SystemExit(message)
    return docker_app(agent, start_settings(), live=True)


def run_in_docker(agent: str, port: int, settings: Settings | None = None) -> None:
    """The app against compose.yaml's stand-ins, in the mode `settings` (else `start_settings()`) names. Refused
    outside the container, before anything else, so it never binds wider than loopback on the laptop itself. Under
    MYPAISA_LOCAL_RELOAD=1, uvicorn serves `live_app` with reload on (live mode, MA-448); otherwise the app is built
    here, once."""
    refuse_outside_docker()
    settings = settings or start_settings()
    where = f"http://{config.HOST}:{port} (agent: {agent}, sign-in: {settings.local_auth}"
    if live_reload():
        os.environ[LIVE_AGENT] = agent  # each fresh process is spawned with this environment
        print(f"local stack in Docker, live: {where}, reloading on changes in {', '.join(LIVE_DIRS)})")  # noqa: T201
        uvicorn.run(
            LIVE_FACTORY,
            factory=True,
            reload=True,
            reload_dirs=list(LIVE_DIRS),
            app_dir=LIVE_APP_DIR,
            host="0.0.0.0",  # noqa: S104 - published on 127.0.0.1 only
            port=port,
            log_level="warning",
        )
        return
    app = docker_app(agent, settings)
    print(f"local stack in Docker: {where})")  # noqa: T201
    uvicorn.run(app, host="0.0.0.0", port=port, log_level="warning")  # noqa: S104 - published on 127.0.0.1 only


if __name__ == "__main__":
    main()

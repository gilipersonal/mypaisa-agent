# Working rules for the MyPaisa code (MA-24)

The plan, the designs, Jira and Confluence have their own rules in `.claude/rules/` (plan-sync, jira-flow,
ship-autopilot, independent-review, aws-changes). This file is how the code under `backend/src/` and
`backend/tests/` is written; the repo's layout is in the root `CLAUDE.md`.

## The three rules every line keeps

1. **Numbers come from code, never from a model.** Every figure a member sees is computed by the wealth maths
   (`wealth/`) or read from a record. Claude words and routes; it never does a sum, and every figure a reply
   states is checked against the tool results (ARCHITECTURE §1, §21, MA-248).
2. **Secrets live in SSM only.** Code reads them at run time through the SSM client; nothing prints, logs,
   returns or commits one, and no setting in `core/config.py` holds one (`.claude/rules/aws-changes.md`).
3. **Every write leaves an audit row, and every handler a RunRecord.** A write goes through the one write
   service with its `AuditEvent` in the same transaction (§4.10, MA-27, MA-28); every Lambda run records a
   RunRecord with its trace id (§9, MA-29).

## How the code is laid out

```
backend/src/mypaisa_agent/
  api/            controllers: FastAPI routers (routers/), request and response bodies (schemas/),
                  dependency wiring (deps.py), service errors as RFC 9457 problems (problems.py), the app factory,
                  and the composition root (container.py, MA-388)
  services/       use cases: take repositories by constructor, return domain objects, raise core.errors; Home's reads
                  (home.py, MA-388) and Assets' (assets.py, MA-217)
  repositories/   ports: Protocols the services read and write through; adapters implement them
                  (the DynamoDB single-table registry, MA-270; S3; SSM)
  registry/       the DynamoDB single-table adapters (MA-270): keys, serde (Decimal kept as a number, no float;
                  Money quantizes itself), a table that refuses a Scan, the unit of work (versioned writes,
                  idempotency, the hash-chained audit row, never committed without it) and signed cursors; who may
                  import it is under "Imports point one way" below
  wealth/         the wealth maths (MA-27): the valuation methods and the fold of a record's events; since MA-388
                  FX, owners' shares, the totals and the composers of Home's documents (home.py, own_owe.py);
                  since MA-217 a record's XIRR or its default (returns.py), its words (xirr_words.py,
                  money_text.py) and the composers of Assets and one asset's sheet (assets.py, asset_sheet.py,
                  charts.py, deposits.py); pure, and imports only domain
  domain/         entities and value objects as frozen Pydantic models; pure, no I/O
  core/           settings (pydantic-settings, MYPAISA_*) and the error classes every layer raises
  seed/           the seed (MA-110): household-v5, or the owner's own figures on his laptop, written through the write
                  service as the system; the kinds as data (kinds.json), a pure plan, the guards, its own wiring.
                  Run through scripts/seed.sh local|dev (its --dry-run aside, which connects to nothing); nothing
                  imports it
```

- **Imports point one way:** `api -> services -> repositories -> domain`. Only `api` imports FastAPI or Starlette;
  `domain` imports no settings, no boto3 and no anthropic. The registry is an adapter, and the services call the wealth
  maths: `lint-imports` holds that domain, services and repositories never import the registry; the registry never
  imports api or services; api and core never import the registry; services, repositories, domain and core never import
  boto3 or botocore; `wealth` imports only `domain` (MA-27); `domain`, `repositories`, `registry` and `core`
  never import `wealth` (MA-27); nothing imports the seed, `mypaisa_agent.seed` (MA-110); the api never imports
  `domain/system.py` directly (MA-110). The composition root `api/container.py` is the api's one module that imports the registry and boto3 (MA-388); the seed's wiring, `seed/wiring.py`, is the other composition root and imports it since
  MA-110.
- **The seed stands apart** (MA-110), and every line of this is enforced: `lint-imports` holds that nothing imports
  `seed` (its contract names every other top-level package of `mypaisa_agent`, and `tests/unit/test_layer_contracts.py`
  fails when one is missing), that `seed` knows no HTTP, that in `seed` only `seed/wiring.py` imports the registry,
  boto3, botocore or a boto3 stub, and that the api never imports `domain/system.py` directly. The api imports the
  services, which import `SystemActor` and `Writer`, so `lint-imports` cannot stop the api naming them through a
  service; an ast walk in `tests/unit/test_layer_contracts.py` refuses either name anywhere under `api/`, whatever
  module it comes through, so no request can act as the system. Each is proved by a planted import or name in that file.
- **Controllers stay thin:** parse, call one service, shape the response. No business rule in a router.
- **The system writes as itself, and only the seed does** (MA-110): a write is made by a member (a `Principal`) or by
  the system (`domain/system.py`'s `SystemActor`, recorded as `system:migration`). The write service keeps the two
  apart: no member id starts with `system:`, the system's drafts say `migration` and nothing else, and a member's
  never say `migration` or `system` (`SystemOnlyError`). Adding a member directly and setting the household's
  settings are the system's alone until the stories that change members bring their own writes (MA-32); so is
  setting the day's rates (`set_rates`, MA-388) until ECB's daily rates bring theirs (MA-22).
- **Services know nothing of HTTP:** they raise `NotFoundError`, `ConflictError`, `ForbiddenError`,
  `UnavailableError` or `InvalidInputError` (400: what the caller sent cannot be read, such as a tampered cursor or a
  malformed id), subclassing them for a sharper `code`; `api/problems.py` maps each to its status.
- **The wire is not the domain:** a response body is an `api/schemas` model built from domain objects, so the API
  can change without the domain.
- **Dependencies come from the app:** `create_app(settings, container)` builds a fresh app (MA-388). Its `Container`
  (`api/container.py`) holds one adapter per port and the readiness probes; with none given, `build_container` makes
  it from the settings, building a DynamoDB client and calling nothing. `api/deps.py` reads everything from the app. A
  test builds its own app with a `Container` of fakes, or uses `app.dependency_overrides`; nothing is a module global.
- **Who is asking is one dependency,** `CurrentMember` (`api/deps.py`, MA-388). Until MA-75's authorizer answers it
  (H4), it refuses every request with a 401 (`unauthenticated`); it reads no header, cookie or query, so there is no
  other way in. On the laptop `scripts/local/app.py` overrides it; that shortcut never enters `backend/src`
  (lesson 62).
- **Every route is versioned** under `/v1/`. Prod serves no `/docs` and no `/openapi.json`.
- **Money is `Decimal`,** never `float`, from the record to the reply (§4.8). Every number in an audit row, its
  owners text or the audit chain's hash goes through `domain/numbers.decimal_text`; every number a caller gives (a
  field, a share, units, a rate) is bounded by `domain/kinds.storable`, and money by its currency's `quantize`.
- **Async all the way:** handlers and services are `async`; boto3 calls run off the event loop.

## The gates

Run them all with `scripts/backend_gates.sh` from the repo root (`--offline` skips the dependency audit). The same script is the
jira-flow `backend` gate and CI's Backend job:

| Gate | Command |
| --- | --- |
| Lock | `uv lock --check` |
| Lint | `uv run ruff check . ../scripts/local` (every ruff rule, a few named exceptions in `pyproject.toml`) |
| Format | `uv run ruff format --check . ../scripts/local` (Black-compatible, so Black itself is not run) |
| Types | `uv run pyright` (strict, `backend/src/` and `backend/tests/`; `scripts/local/` too, its boto3 files on basic) |
| Layers | `uv run lint-imports` |
| DynamoDB Local | answering on 127.0.0.1:8000: the gate starts ddb from `scripts/local/compose.yaml` only when it is not answering, and stops it if it started it; refused while the owner's database is up (MA-387) |
| Tests | `uv run pytest --cov --cov-fail-under=90` (branch coverage) |
| Audit | `uv export --frozen --no-emit-project --format requirements-txt --output-file <file> --quiet`, then `uv run pip-audit --strict --disable-pip --require-hashes --progress-spinner off -r <file>` (every pinned package in `uv.lock`, by hash) |

The gate needs Docker running; the stack is `scripts/local/README.md`. A lane that needs DynamoDB Local alone starts and
stops ddb itself, only if it was not answering before: `docker compose -f scripts/local/compose.yaml up -d --wait ddb`,
then `docker compose -f scripts/local/compose.yaml stop ddb`.

No agent runs `stack.sh up|seed|reset --owner`, sets `MYPAISA_DB_VOLUME`, reads `.local/`, or works against the local stack while the owner's database is up; agents use household-v5 (`stack.sh up`) alone, and a `--owner` refusal is never worked around.

`uv run --directory backend pre-commit install` once per clone runs ruff, pyright, the layers and the lock check on every commit.

## Writing code here

- Python 3.14, `uv` only (`uv add`, `uv run`); no `pip install` into the project.
- Types on everything; `X | None`, never `Optional`. Absolute imports only.
- A test for every behaviour, named for what it proves (`test_not_ready_is_a_503_naming_the_failed_check`).
  Fakes for the ports live in `tests/fakes.py`; no test reaches AWS. The DynamoDB adapters' integration tests (MA-270
  on) run against AWS's own DynamoDB Local in `tests/integration/` (MA-387): the gate starts ddb only when it is not
  answering and stops it if it started it, CI's Backend job runs it as a service container, and `tests/integration/`
  and its conftest refuse while the owner's database is up. The S3 and SSM adapters' tests will use moto. The local
  stack's own tests (`tests/local/`) run moto in process for all three, besides the Docker-mode tests.
- No TODO without its story: write `MA-<n>` and file the story if there is none (`.claude/rules/jira-flow.md`).
- Run locally, from `backend/`: `uv run uvicorn mypaisa_agent.api.app:create_app --factory --reload`.

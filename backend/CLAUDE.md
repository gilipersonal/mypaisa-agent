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
   Sign-in's settings hold none either (MA-185, `docs/backend/auth-design.md` §5.3, §6.1): Google's and Cognito's
   client ids are public, the broker key is named by its SSM parameter (`broker_key_param`), never its value, and
   `core/config.py` refuses at start a plain-HTTP session cookie (`session_cookie_secure=False`) or a `local_auth`
   mode anywhere but `environment == "local"`, and stub mode beside any Cognito setting.
3. **Every write leaves an audit row, and every handler a RunRecord.** A write goes through the one write
   service with its `AuditEvent` in the same transaction (§4.10, MA-27, MA-28); every Lambda run records a
   RunRecord with its trace id (§9, MA-29).

## How the code is laid out

```
backend/src/mypaisa_agent/
  api/            controllers: FastAPI routers (routers/), request and response bodies (schemas/),
                  dependency wiring (deps.py), service errors as RFC 9457 problems (problems.py), the app factory,
                  the composition root (container.py, MA-388), every cookie's name (cookies.py), the Origin and
                  JSON check on every write (origin.py, MA-75); since MA-459 the first write over the records, one figure
                  corrected in place (routers/records.py, schemas/records.py); and the correlation middleware that puts
                  x-request-id and x-mypaisa-trace-id on every response, 2xx to 5xx (middleware.py, MA-266)
  services/       use cases: take repositories by constructor, return domain objects, raise core.errors; Home's reads
                  (home.py, MA-388; its page in one document, home_page.py, MA-477) and Assets'
                  (assets.py, MA-217); the session check (sessions.py, MA-75) and sign-in (auth.py, MA-185);
                  keeping and opening a file (documents.py, MA-148); and correcting one figure in place (corrections.py,
                  MA-459), which writes through the one write service (records.py)
  repositories/   ports: Protocols the services read and write through; adapters implement them
                  (the DynamoDB single-table registry, MA-270; S3; SSM); sign-in's ports (identity.py, MA-185), which
                  the gateways and the registry implement; the kept files' (documents.py, MA-148: the table's
                  DocumentStore and S3's FileStore)
  identity/       pure checks of who is signing in (MA-109, MA-185): the broker's MAC (broker.py), Google's token
                  (google.py), the passkey's assertion (webauthn.py), random values and their hashes (secrets.py)
  gateways/       adapters to services outside the table (MA-185): Cognito's calls and the caller check (cognito.py),
                  the broker key from SSM (ssm.py), Google's signing keys over HTTPS, cached (google_keys.py), and
                  the kept files' bytes in S3, written once with their SHA-256, opened by a presigned link and never
                  deleted (s3.py, MA-148)
  handlers/       the Lambda entry points, each a composition root: the broker's Cognito triggers (cognito.py, MA-109);
                  the api's (api.py, MA-266): Mangum over create_app() with lifespan "on", built once per container,
                  so the broker key load runs on a cold start and a failed load fails the invocation; the Lambda
                  `mypaisa-dev-api` on dev; the stream's comes with MA-30
  registry/       the DynamoDB single-table adapters (MA-270): keys, serde (Decimal kept as a number, no float;
                  Money quantizes itself), a table that refuses a Scan, the unit of work (versioned writes,
                  idempotency, the hash-chained audit row, never committed without it) and signed cursors; the kept
                  files' DOC# and DOCOF# items (documents.py, MA-148) and what each gave, GAVE# (MA-463); who may import it
                  is under "Imports point one way" below
  wealth/         the wealth maths (MA-27): the valuation methods and the fold of a record's events; since MA-388
                  FX, owners' shares, the totals and the composers of Home's documents (home.py, own_owe.py);
                  since MA-217 a record's XIRR or its default (returns.py), its words (xirr_words.py,
                  money_text.py) and the composers of Assets and one asset's sheet (assets.py, asset_sheet.py,
                  charts.py, deposits.py); since MA-459 a record's payments and balances as they stand, amended ones as
                  corrected (ledger.py, which the fold and the returns read), an investment account's figures and its
                  sheet (accounts.py), its curve (curve.py), and what a
                  correction in place may name, how it stands and what it may become (corrections.py); since MA-463
                  the file each figure came from (sources.py) and a record's whole history as one list (history.py);
                  since MA-465 how a long list is shortened (folds.py: five rows whole, else three and the rest);
                  since MA-471 a record's dated values (valuations.py), what of a pension was paid in and what it grew
                  (pension.py) and a pension's own page (pension_sheet.py); since MA-477 Home's page, month by month
                  (home_page.py; no stub twin, so the backend writes tests/golden/home-page/ and the web's
                  components/home/month/home-golden.test.ts draws them); since MA-489 an asset's page: its sheet with
                  its picture and tags (asset_page.py), the drawings, a module a family, each with the words and
                  figures round it (pictures/); its two tags and which of the cards' three totals it counts in
                  (tags.py, MA-491); what rose or fell, the one maker of a `Change` (changes.py, MA-492);
                  since MA-497 Home and Assets as islands, every length on one scale (isles.py,
                  docs/backend/isles-design.md); since MA-496 Debts and one debt as a range: today's composers called
                  unchanged and `drawn` beside them (debts_page.py, debt_drawn.py, debt_sheet_drawn.py,
                  docs/backend/debts-page-design.md; no stub twin, so the backend writes tests/golden/debt-drawn/);
                  since MA-503 what a record is, for its picture (what.py: the kind says it, a property's `form`, else
                  its name, else its country); since MA-501 an asset through its days, `Picture.time`
                  (pictures/timeline.py and timeline_terms.py say which days, ruler.py places them;
                  docs/backend/asset-page-design.md §9); pure, and imports only domain
  domain/         entities and value objects as frozen Pydantic models; pure, no I/O; what an investment account holds
                  inside it, as one field (inside.py), is MA-459's; which
                  figures a kept file gave (sources.py) is MA-463's; the shapes of an asset's picture (pictures.py)
                  are MA-489's; the islands' (isles.py) and the sentences made of bits (bits.py) are MA-497's; the
                  range's (debt_drawn.py) are MA-496's
  core/           settings (pydantic-settings, MYPAISA_*) and the error classes every layer raises
  seed/           the seed (MA-110): household-v5, or the owner's own figures on his laptop and, since MA-431, on
                  dev, written through the write service as the system; the kinds as data (kinds.json), a pure
                  plan, the guards, its own wiring; a file kept with a record before the chat takes files (keep.py,
                  MA-148), and which figures it gave (link.py, MA-463). Run through
                  scripts/seed.sh local|dev|claim|keep|link|upgrade (its --dry-run aside, which connects to
                  nothing); nothing imports it. `scripts/seed.sh upgrade local|dev [--write]` (upgrade.py, MA-503)
                  adds the kind versions a household lacks and moves its properties to the newest, kinds v5; a dry run
                  unless --write. The owner's own tables are his to run it on, never an agent's
```

- **Imports point one way:** `api -> services -> repositories -> domain`. Only `api` imports FastAPI or Starlette;
  `domain` imports no settings, no boto3 and no anthropic. The registry is an adapter, and the services call the wealth
  maths: `lint-imports` holds that domain, services and repositories never import the registry; the registry never
  imports api or services; api and core never import the registry; services, repositories, domain and core never import
  boto3 or botocore; `wealth` imports only `domain` (MA-27); `domain`, `repositories`, `registry` and `core`
  never import `wealth` (MA-27); nothing imports the seed, `mypaisa_agent.seed` (MA-110); the api never imports
  `domain/system.py` directly (MA-110). The composition root `api/container.py` is the api's one module that imports the registry and boto3 (MA-388); the seed's wiring, `seed/wiring.py`, is the other composition root and imports it since
  MA-110.
- **The sign-in packages keep their own rules** (MA-109, MA-185; auth-design §5.5), each a `lint-imports` contract
  proved by planted imports in `tests/unit/test_layer_contracts.py`:
  - `identity` is pure: it imports no `api`, `services`, `repositories`, `registry`, `core`, `seed`, `handlers`,
    `wealth` or `gateways`, no boto3, botocore or boto3 stub, no FastAPI, Starlette, Mangum, uvicorn or anthropic, and
    no HTTP client or socket (httpx, requests, urllib, urllib3, httpcore, h11, websockets, http, ssl, socket). It may
    import the domain, PyJWT, py_webauthn, cryptography and the rest of the standard library.
  - `gateways` never imports `api`, `services`, `registry`, `seed` or `handlers`, nor FastAPI, Starlette, Mangum or
    uvicorn; it may import the domain, the ports, core and boto3. Only the composition roots import it:
    `api/container.py`, the handlers and, for S3's file store, the seed's wiring `seed/wiring.py` (MA-148). The
    services, the ports, the domain, core, the registry, the wealth maths, identity, every other module of the seed
    and every other module of the api never do; the services reach a gateway through its port in
    `repositories/identity.py` or `repositories/documents.py`. In the api, `api/container.py` may also import
    Cognito's, SSM's, STS's and S3's boto3 stubs; in the seed, `seed/wiring.py` S3's.
  - Nothing imports `handlers` (its contract names every other top-level package, as the seed's does). The Cognito
    triggers, `handlers/cognito.py`, import no other layer of ours but `identity`, and no FastAPI, Starlette, Mangum,
    uvicorn, Pydantic, pydantic-settings, anthropic, HTTP client or socket, directly or through what they import.
  - `test_layer_contracts.py` names every top-level package and fails when one is missing from the rule that nothing
    imports the seed, that nothing imports the handlers, or that only the composition roots import the gateways.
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
- **Who is asking is one dependency,** `CurrentMember` (`api/deps.py`, MA-388), and the api's own session answers it
  (MA-75; auth-design §3.5). It reads the session cookie and nothing else: no header, no query, no token. No cookie is
  401 `unauthenticated`. `services/sessions.py` reads the `SESSION#` item and the member with consistent reads; a
  session that is missing, past its `session_days` or idle past its `session_idle_days`, a member who has left or is
  unlinked, or a session made before the member's `session_epoch` is 401 `session_ended`, and the cookie is cleared; a
  paused member is 403 `paused`. Once an hour of use it moves the session's idle limit on. There is no API Gateway
  authorizer: this is the check on every call. Cookie names live only in `api/cookies.py` (`__Host-mp_session`, and
  `mp_session` without `Secure` for stub mode over plain HTTP on the laptop).
- **Every write checks its Origin and its body** (`api/origin.py`, MA-75; auth-design §5.4): a `POST`, `PUT`, `PATCH`
  or `DELETE` whose `Origin` is not exactly `web_origin` is 403 `origin_refused`, and one whose content type is not
  `application/json` is 415 `unsupported_media`. A route walker test holds every write route `create_app()` builds to
  both. The cookie is `SameSite=Strict`, so there is no CSRF token and no CORS.
- **No stub path in `backend/src`** (lesson 62): no stub route, header, token or cookie. The laptop's stub sign-in,
  `POST /v1/auth/local`, lives only in `scripts/local/app.py`, only in stub mode on household-v5, and writes a real
  session, after which the real `CurrentMember` runs. `tests/api/test_no_stub_route.py` holds that `create_app()`
  builds no `/v1/auth/local` in any environment.
- **Every route is versioned** under `/v1/`. Only the laptop (`environment == "local"`) serves `/docs` and
  `/openapi.json` (MA-185).
- **One figure corrected in place** (MA-459, `docs/backend/investments-design.md` §9): `PATCH /v1/records/{record_id}`
  takes a field its record's kind marks `editable`, the figure, or one payment or balance of a backdated kind
  (`event.<seq>.amount` and `.day`), and appends a `correction` or an `amendment` through the write service. `seen` must
  be the figure as it stands, so a pencil's `current` is what the record holds ("" when it holds nothing, "0" for a
  rate), never what a sheet draws in its place (`tests/unit/test_wealth_pencils.py`).
- **A kind may be backdated** (`KindSpec.backdated`, MA-459): only then may its payments, its balances and their
  amendments be dated before the record's opening (`wealth/valuation.py`, `floor_of`). A payment never moves a recorded
  balance, and an amendment is folded only with every event before it.
- **Money paid into a pension is never growth** (MA-471, `docs/backend/pension-design.md`): growth and a yearly rate are
  worked out only over a stretch whose payments are on record (`wealth/pension.py`), and anything else says it is not. A
  payment known only as a total between two days carries `since`, the first of them; only a backdated pension's
  contribution or withdrawal takes one, and one over 762 days is never spread. A value read off a graph has a note that
  opens "Read off". What its provider forecasts, and a last pay-in with no day (MA-474), are read by the pension's
  details alone, and the write service refuses a forecast with no age (`wealth/valuation.py`, `check_facts`).
- **No amount in a string of a new document** (MA-459): a sentence that needs one is made of `Bit`s, and units are a
  `Secret`, or in a picture `HoldingDraw.held` or a `PicFact` that `counts`, so `services/masking.py` masks both with the
  figures (`_hidden_text`; a new field that holds a number of units needs its case there).
- **A length gives an amount away** (MA-489): a new length, share or height in `domain/pictures.py` or `domain/isles.py` is named in
  `UNDRAWN` in `services/masking.py`, and a sentence or a figure that sets what is owned against what is owed, or a
  record against a whole, is marked `apart`, with `quiet` what may be said in its place.
  `tests/unit/test_masking_pictures.py` triples what is hidden and fails when anything a viewer is sent moves, or when a
  length of a drawing is not decided on.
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

The laptop has two sign-in modes (auth-design §6.1): stub mode (`scripts/local/stack.sh up`, household-v5 only), the one way in for agents, tests and QA, where `POST /v1/auth/local` in `scripts/local/app.py` makes a real session for a household-v5 member; and Cognito mode (`stack.sh up --cognito`, or `--owner` on the owner's database), the owner's alone, with no stub route. QA and e2e sign in through stub mode on household-v5 only, never on the owner's database.

`uv run --directory backend pre-commit install` once per clone runs ruff, pyright, the layers and the lock check on every commit.

## Writing code here

- Python 3.14, `uv` only (`uv add`, `uv run`); no `pip install` into the project.
- Types on everything; `X | None`, never `Optional`. Absolute imports only.
- A test for every behaviour, named for what it proves (`test_not_ready_is_a_503_naming_the_failed_check`).
  Fakes for the ports live in `tests/fakes.py`; no test reaches AWS. The DynamoDB adapters' integration tests (MA-270
  on) run against AWS's own DynamoDB Local in `tests/integration/` (MA-387): the gate starts ddb only when it is not
  answering and stops it if it started it, CI's Backend job runs it as a service container, and `tests/integration/`
  and its conftest refuse while the owner's database is up. A test on a fixed clock makes its table with
  `tests/integration/scratch.py`, the TTL off: once the real date passes a deadline the clock wrote, DynamoDB Local
  sweeps that item within about a second, and the test passes or fails as the sweep falls (MA-433). The S3 adapter's
  tests run moto in process (`tests/unit/test_gateways_s3.py`, MA-148); the SSM adapter's use botocore's Stubber. The local
  stack's own tests (`tests/local/`) run moto in process for all three, besides the Docker-mode tests.
- No TODO without its story: write `MA-<n>` and file the story if there is none (`.claude/rules/jira-flow.md`).
- Run locally, from `backend/`: `uv run uvicorn mypaisa_agent.api.app:create_app --factory --reload`.

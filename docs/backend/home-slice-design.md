# Home, end to end: the backend design

Since MA-477 the browser's Home reads `GET /v1/home` (`home-month-design.md`); the documents here serve the other pages, the
chat and a household with no records.

10 Dec 2026 (MA-387, MA-388). Section 5a, the local stack in Docker, is built (MA-387), and so is the registry's core in section 3, with `Money` (MA-270, 10 Dec 2026). MA-27 and MA-33 (PR #206) built the household's records: the models in `domain/` (`KindSpec`, `Record` with its `owners`, `Event`, `RecordState`, `AuditEvent`, `Member`, and the read rule in `access.py`), the fold in `wealth/valuation.py` (`last_figure` and `fixed_maturity`), the ports in `repositories/records.py`, their adapters in `registry/records.py`, the one write service `services/records.py` and the reads in `services/record_queries.py`. MA-110 built the seed (section 5). MA-388 built the rest of H1 (section 2), on the laptop: the composition root `api/container.py`, `CurrentMember` refusing every request until MA-75 with the local app's override beside it (since MA-75 and MA-417, answered by the api's own session, with no override; section 4), the three routes in `api/routers/wealth.py`, the services in `services/home.py` and the viewer's mask in `services/masking.py`, the wealth maths and composers in `wealth/`, the rates item and the seed writing it, the parity gate (section 6) and the web app's switch (section 7; MA-185 retired the switch, and Home reads only the api). MA-217 built Assets on the same layers, on the laptop (section 12, 11 Dec 2026). The rest (H2 to H4) is not built yet. ARCHITECTURE.md §12.1 and §17.1 carry its decisions. You asked to see the design before any backend code (10 Dec 2026):
dependency injection, a repository layer and a service layer, and the best known techniques for agents.

## 1. What Home asks for

The web app reads every figure through one interface, `WealthSource` (`web/src/lib/api/wealth.ts`). A stub stands
behind it today. Home calls five of its methods:

| Method | What it draws | Its maths lives in |
| --- | --- | --- |
| `overview(view, currency)` | the hero (net worth) and Home's cards | records, owners, FX, valuation |
| `ownOwe(view, currency)` | the What we own and owe ring | the same |
| `rates()` | the day's rates the figures are at: in H1 the figure set's, stored by the seed (section 5); ECB's from H3 | FX |
| `investedOwed(view, currency)` | Invested against owed | the Projection (phase 7) |
| `correctRecord(correction)` | an admin's correction in place | the write path, with its audit row |

`overview` returns a composed document: the hero, plus cards built from a fixed grammar of parts (meters, rows,
run-off bars and the rest), each amount a decimal string with its currency. ARCHITECTURE §8.3 and §8.4 have the
door work out no figure, so composing this document is the backend's job. Both doors (web now, iOS later) render
the same document.

Home's cards and where each one's maths comes from:

| Card | Needs | In this slice? |
| --- | --- | --- |
| Hero: net worth, with the view and currency chosen in the header | records, owners, FX, valuation | **H1** |
| What we own and owe (the ring) | the same | **H1** |
| By country, by member, how liquid, largest assets | the same | **H1** |
| Maturing next | deposits' maturity days | **H1** |
| What's owed and when it ends (run-off) | debts' balances and end dates, as recorded | **H1** |
| Due (check-ins) | commitments and check-ins (phase 4) | stays on the stub |
| Cash flow this month | the Budget (phase 6) | stays on the stub |
| What moved and saving split | the attribution engine (phase 5 and 9) | stays on the stub |
| Invested against owed | the Projection (phase 7) | stays on the stub |

So H1 serves the hero and seven cards from the backend, What we own and owe among them. The other five cards stay on
the stub until their screen's turn, by the same screen-by-screen rule; by card id they are `due`, `cash-flow`,
`moved`, `saving` and `invested-owed`.

## 2. The slices

| Slice | What lands | Stories |
| --- | --- | --- |
| **H1** | The local stack in Docker (MA-387); records in DynamoDB, seeded with household-v5; the Overview's hero and seven cards, What we own and owe among them, computed in Python; `GET /v1/overview`, `/v1/own-owe` and `/v1/rates`; a viewer gets the household's overview with its figures masked, as privacy mode masks them, applied by the api from the asker's role (ARCHITECTURE §4.5, §11; masking every other read is MA-396's); the web app reads those three from the api | MA-387, MA-270, MA-27, MA-33, MA-110, MA-388 |
| **H2** | A correction in place, for real: `PATCH /v1/records/{id}` through the one write service, the event and its hash-chained audit row in one transaction. Built (MA-459, `docs/backend/investments-design.md` §9; `backend/tests/api/test_records_route.py`): the general route, for every record | MA-459 (MA-28 keeps the full audit model, MA-74 who sees what) |
| **H3** | Live prices and rates: ECB's daily rates and Twelve Data's prices, fetched on a schedule and stored as `Valuation` rows | MA-22 (your free key into SSM), and the price story |
| **H4** | Home on dev in AWS: the FastAPI Lambda, Cognito sign-in and the api domain | MA-266, MA-347, MA-109, MA-75, MA-144 |

H1 runs entirely on the laptop, on a local stack that runs all in Docker, with AWS's own DynamoDB Local as its database (your choices, 10 Dec 2026). It needs no keys and costs nothing. See section 5a.

## 3. The layers

`backend/CLAUDE.md` sets the four layers, `registry/` (MA-270) and `wealth/` (MA-27) today, and
`lint-imports` enforces them. The arrows point one way only:

```
api  ──►  services  ──►  repositories (ports: Protocols)  ──►  domain
                │                                               ▲
                └──────────►  wealth (pure maths, no I/O)  ─────┘

registry (boto3: DynamoDB, later S3, SSM)  implements the ports; only the composition roots import it:
         api/container.py (MA-388) and seed/wiring.py (MA-110)
```

| Layer | Package | Holds | May import |
| --- | --- | --- | --- |
| Domain | `domain/` | Frozen Pydantic v2 models. Built (MA-270, MA-27, MA-33): `Money` (a `Decimal` and a `Currency`), `Member`, `Role`, `KindSpec`, `Record`, `Owner`, `Event`, `RecordState`, `AuditEvent`. Built (MA-388): `DayRates` (`rates.py`), what Home is composed from (`home.py`: `Holding`, `HouseholdFigures`, `Reader`), the Overview and What we own and owe documents (`overview.py`, mirrored from `web/src/lib/wealth/overview.ts`), `Member.joined_at` and the reader's tabs (`access.py`, `tabs`). Built (MA-217): the Assets page and one asset's sheet (`assets.py`, `asset_sheet.py`, mirrored from `web/src/lib/wealth/records.ts`) | nothing of ours |
| Wealth maths | `wealth/` (MA-27) | Pure functions. Built (MA-27): the valuation method library's `last_figure` and `fixed_maturity`, with the fold of a record's events (`accrual`, `amortising` and `market_priced` in their phases). Built (MA-388): FX conversion (`fx.py`), the stub's rounding in Decimal (`rounding.py`), owners' shares (`shares.py`), totals by member, kind, country and liquidity (`totals.py`), the words (`words.py`, and `record_words.py`: household-v5's board words keyed to its record ids, ported as they are until they become record data), the rows (`rows.py`), and the composers that turn totals into the Overview document and the ring (`home.py`, `own_owe.py`). Built (MA-217): a record's growth (`returns.py`, section 12), the method chip, its working and the methods card (`xirr_words.py`), money as words (`money_text.py`), and the composers of the Assets page and one asset's sheet (`assets.py`, `asset_sheet.py`), with their charts (`charts.py`) and a deposit's quarters (`deposits.py`) | `domain` |
| Ports | `repositories/` | `Protocol`s. Built (MA-27): `RecordRepository`, `KindRepository`, `MemberRepository`, `EventQueries`, `UnitOfWork`, `Clock`, `IdSource`. Built (MA-110): `HouseholdRepository`. Built (MA-388): `RatesRepository`, `KindRepository.all`, `RecordRepository.states` and `UnitOfWork.put_rates`. Built (MA-217): `RecordRepository.all_events`. Planned: `AuditLog`, reading the audit rows back (MA-28) | `domain` |
| Adapters | `registry/` (MA-270, MA-27) | Built (MA-270): `keys.py`, `serde.py` (each field read from the model, so a `Decimal` stays a number, no float at the wire), `client.py` (refuses a `Scan`), `uow.py` (`TransactWriteUnit`, which refuses to commit a change without its hash-chained audit row), `pagination.py` (HMAC-signed cursors; the key's SSM parameter is MA-392). Built (MA-27): `records.py`, one class per records port (kinds, members, records, the history's questions, the unit of work), storing the records, kinds, events and views modelled in `domain/`; the one write service is `services/records.py`, with a minimal `AuditEvent` (`domain/audit.py`) that MA-28 completes. Built (MA-388): the rates port (`DynamoRates`, the `FX#<day>` item) and `put_rates`. Built (MA-217): every event of the household in one paged Query (`DynamoRecords.all_events`) | `repositories`, `domain`, `core`, boto3, OpenTelemetry |
| Services | `services/` | The use cases. Built (MA-27): `RecordWriteService` (`services/records.py`), `RecordQueryService` (`services/record_queries.py`). Built (MA-388): `HomeReader`, `OverviewService`, `OwnOweService` and `RatesService` (`services/home.py`), the viewer's mask (`services/masking.py`), and `set_rates` in the write service. Built (MA-217): `AssetsReader` and `AssetsService` (`services/assets.py`), with `holdings_of` in `services/home.py` taking which statuses it keeps. Built (MA-459): `CorrectionService` (`services/corrections.py`), H2's correction route, which calls the one write service. Each takes its ports by constructor and returns domain objects. They know nothing of HTTP | `repositories`, `wealth`, `domain`, `core` |
| Api | `api/` | Routers under `/v1/`, request and response schemas apart from the domain, dependency providers, RFC 9457 problems | everything above |
| Composition root | `api/container.py` (built, MA-388) | Builds the one `Container` for the environment, holding every port's adapter, the clock and the readiness probes | `registry` (the api's only module that does; the seed's `seed/wiring.py` is the other root, MA-110) |

`lint-imports` contracts since MA-270, and the wealth contracts since MA-27: domain, services and repositories never
import the registry; the registry never imports api or services; api and core never import the registry; services,
repositories, domain and core never import boto3 or botocore; `wealth` imports only `domain` (MA-27); `domain`,
`repositories`, `registry` and `core` never import `wealth` (MA-27); nothing imports the seed, `mypaisa_agent.seed`
(MA-110); the api never imports `domain/system.py` directly (MA-110). The composition root `api/container.py` is the api's one module that imports the registry and boto3 (MA-388); the seed's wiring, `seed/wiring.py`, is the other composition root
and imports it since MA-110. A breach fails the backend gate; `backend/tests/unit/test_layer_contracts.py` proves each
contract with a planted import.

## 4. Dependency injection

Constructor injection, with FastAPI's `Depends` as the only wiring. There is no service locator, no module global
and no DI framework: the app factory and typed providers are enough at this size, and they keep pyright strict
able to see every dependency.

```python
# api/container.py: the composition root, one per environment
@dataclass(frozen=True, slots=True)
class Container:
    records: RecordRepository
    kinds: KindRepository
    members: MemberRepository
    rates: RatesRepository
    uow: UnitOfWork          # H2
    clock: Clock
    probes: tuple[ReadinessProbe, ...]   # /v1/health/ready asks each

def build_container(settings: Settings) -> Container:
    table = DynamoTable(boto3_client("dynamodb", endpoint=settings.dynamodb_endpoint), settings.table_name)
    return Container(records=DynamoRecords(table), kinds=DynamoKinds(table), ...)

# api/app.py
def create_app(settings: Settings | None = None, container: Container | None = None) -> FastAPI:
    settings = settings or get_settings()
    app.state.container = container or build_container(settings)

# api/deps.py
def get_container(request: Request) -> Container: return request.app.state.container
def get_overview_service(c: Annotated[Container, Depends(get_container)]) -> OverviewService:
    return OverviewService(c.records, c.members, c.rates, c.clock)
OverviewServiceDep = Annotated[OverviewService, Depends(get_overview_service)]

# api/routers/wealth.py: a thin controller
@router.get("/v1/overview", response_model=OverviewOut)
async def overview(service: OverviewServiceDep, me: CurrentMember, view: str, currency: DisplayCurrency):
    return OverviewOut.from_domain(await service.overview(me, view, currency))
```

Built (MA-388): `create_app(settings, container)` replaced `create_app(settings, probes)`, and the readiness probes
moved inside the container. As built, the `Container` also holds the household's settings port (`household`) and has
no `uow` until H2, since the api wrote nothing then (since MA-185 it holds the unit of work, for sign-in's items, and since MA-459 for a record's corrections); `build_container(settings, *, dynamodb=None, clock=None)`
takes a client and a clock of the caller's, or makes a client (the dummy pair `local`/`local` at an endpoint, the
default credential chain without one) and calls nothing (`backend/tests/unit/test_container.py`); and one
`HomeReader` reads the household once for the Overview and What we own and owe (`services/home.py`). A test builds
`create_app(settings, Container(...))` from the fakes in `tests/fakes.py`. No test reaches AWS: the adapters' own
tests run against DynamoDB Local (section 5a).

**Who is asking (`CurrentMember`).** One dependency answers it everywhere, and no header path enters `backend/src`.
Built (MA-388, `api/deps.py`), and answered since MA-75 by the api's own session (`docs/backend/auth-design.md`
§3.5): `CurrentMember` reads the session cookie alone and `SessionGate` checks the session, the member's status and their session epoch on every call (built, MA-75: `api/deps.py`, `services/sessions.py`; `backend/tests/unit/test_session_gate.py`, `backend/tests/api/test_current_member.py`). The cookie is `__Host-mp_session`, or `mp_session` over plain HTTP in stub mode on the laptop; no
header and no query is read, and there is no API Gateway authorizer. On the laptop nothing overrides it
(`backend/tests/local/test_local_home.py`, `test_ma417_the_local_app_overrides_nothing`): stub mode's
`POST /v1/auth/local` (`scripts/local/app.py`) makes a real session for a household-v5 member, and the same check
runs (MA-417). No router changed. The service applies the view rule
(§4.5): the owner or an admin has a tab for every member who is not a viewer, a member their own and one for each
member who shares detail, a viewer one for each member who shares detail (`domain/access.py`, `tabs`), and a view the
reader has no tab for is answered for the household.

## 5. The data

- **Kinds are data (§4.8).** H1 seeds the kind specs household-v5 uses: savings, cash, a fixed deposit, a tenancy
  deposit, property, a pension, a share, a fund, an ETF, and the rest of v5's 20 asset kinds, plus its six debt kinds (mortgage, home loan, car loan, personal loan, credit card, buy now pay later). Each spec
  names its valuation method, its grouping (class, liquidity, country) and which fields are editable.
  `kindOf`'s rule (MA-383) becomes each kind's `grouping.class`, so the maths keeps no list of kinds in code.
- **Records are documents and history is events.** Each v5 asset and debt becomes a `Record` with its owners and
  shares. It opens on the earliest of its dated figures and flows (a property's purchase, a deposit's or policy's
  principal on its opening day, a loan's principal on its first payment, as its draw date is not on record), with an
  empty opening when a flow comes first. The rest follow by date, a dated figure before a flow on the same day: its
  dated valuations, flows and overpayments (as prepayments), as section 12 says. Then comes its figure, on the day the
  file says it is for (else v5's clock, 2 Dec 2026); and last, for a deposit or policy past its maturity, a
  `maturity` event, so it is `matured` (Arun, 11 Dec 2026: "Status matured"). A record's state is the fold of its events through its
  kind's handler.
- **Figures are views.** H1 computes them on read: 103 records (93 assets, 10 debts) take well under a millisecond. The materialised
  `NetWorth` view arrives with MA-94's daily series (phase 3), once prices and the nightly job do (H3).
- **The seed (MA-110)** is `python -m mypaisa_agent.seed --target local|dev`, run only by `scripts/seed.sh local|dev`.
  It reads `docs/design/figures/household-v5.json`, the web app's default figure set since MA-380, made-up figures in
  the real household's shape, and writes through MA-27's write service as the system actor, so it comes after MA-27
  in phase 2 (Arun, 10 Dec 2026), and every seeded row has its audit row (`actor: system:migration`, `via:
  migration`): the 27 kinds, each with every version it has had (an optional `valued` day since MA-388, a
  property's `form` since MA-503), the
  members (each stamped with `joined_at`, MA-388), the household's settings (its `HOUSEHOLD` item: the default growth
  rate and the property CAGR), the day's rates (below) and the 103 records with their history. Assets and debts only (Arun, 11 Dec 2026): salary
  history comes with MA-96, EMIs paid with MA-209 and MA-204, statements with MA-210. A second run writes nothing,
  and nothing is wiped: a reseed on the laptop is `stack.sh reset`, `up`, then `seed`.
  A table seeded before its kinds had a new version (MA-503) is the exception: a seed over it is refused at its
  first property, before an upgrade and after one. `scripts/seed.sh upgrade local|dev` adds the missing versions and
  moves its properties to the newest, changing no figure; it is a dry run unless `--write`, and dev's records and
  the owner's are his alone to move. `--dry-run` plans
  household-v5 and prints its counts, connecting to nothing; `seed.sh` never passes it. Data is written into dev only
  through the seed (`scripts/seed.sh dev`, first run on 16 Dec 2026, MA-401) or the app
  (`.claude/rules/aws-changes.md`). Dev has held the owner's own household since MA-431, loaded by his own hand, so
  `seed.sh dev` asks him first. The deployed images carry no seed once MA-402 lands. Your real figures never go to
  the repo: they reach dev only by your own hand (MA-431), and prod only through the app's Excel importer (MA-111).
- **Keys (single table).** As built by MA-270, MA-27 and MA-110, the key table in `ARCHITECTURE.md` §4.1: `pk =
  PORTFOLIO#<id>`, with `sk = RECORD#<id>`, `VIEW#RECORD#<id>`, `EVENT#<record>#<seq>`, `KIND#<kind>#<version>`,
  `MEMBER#<id>`, `HOUSEHOLD` (MA-110), `FX#<day>` (MA-388), the event's index items (`TXN#`, `OWNTXN#`, `RECTXN#`, `TYPETXN#`, `RECVAL#`, `BYACTOR#`),
  `AUDIT#<ts>#<seq>`, `AUDITHEAD` and `IDEMPOTENCY#<key>`. Every read stays in the household's partition, by key or by Query, and
  a `Scan` is refused in code.
- **Rates (MA-388, built).** One item a day in the household's own partition, `sk = FX#<day>` (`registry/keys.py`; no
  other `sk` begins with `F`), holding `DayRates` (`domain/rates.py`): the units of INR, USD and EUR to £1 as exact
  decimals, the source, and the close the figures are at. Only the system writes it (`set_rates` in
  `services/records.py`, with its audit row, `entity: rates`); the seed writes household-v5's from its `fx` (GBPINR
  110.18, GBPUSD 1.2485, GBPEUR 1.17; Arun, 11 Dec 2026: "Add it to the figure set") and refuses a file without all
  three, naming the key. Home's services read the newest day (`DynamoRates.latest`); none stored is a 503
  (`no_rates`). Where ECB's shared daily series lives is H3's (MA-22).

## 5a. The local stack, all in Docker

Arun, 10 Dec 2026: H1 uses AWS's own DynamoDB Local rather than moto ("lets do this"), and then the local stack goes
all in Docker ("lets do all docker approach"). One `docker compose` file, `scripts/local/compose.yaml`, runs every
stand-in on the laptop. Every image is pinned by digest, Dependabot moves them, and every port binds to `127.0.0.1`
only.

| Service | Stands in for | Image (arm64, compressed) | Port | Used from |
| --- | --- | --- | --- | --- |
| `ddb` | DynamoDB | `amazon/dynamodb-local`, AWS's own (239 MB) | 8000 | H1 |
| `sqs` | SQS, FIFO and dead letters | `softwaremill/elasticmq-native` (33 MB) | 9324 | H1 (the local stack's queues); the chat's turn |
| `aws` | S3, SNS, SSM | `motoserver/moto` (107 MB); its data is lost on `down` | 5000 | H1 (the local stack's buckets) |
| `otel` | The OpenTelemetry pipeline to X-Ray | `otel/opentelemetry-collector-contrib` (105 MB) | 4317, 4318 | H1: up and accepting OTLP; nothing sends spans until MA-266 wires OpenTelemetry into the app |
| `jaeger` | X-Ray's trace view | `jaegertracing/jaeger` (53 MB) | 16686 (UI) | H1 |
| `prices` | Twelve Data and ECB, to be replayed from recorded answers | `wiremock/wiremock` (126 MB); only a `/ping` mapping today, the recordings come with H3's price story | 8089 | H3 |
| `api` | The api and stream Lambdas behind API Gateway | the local app (MA-198's stand-ins and the scripted agent) on the backend's locked dependencies, from `scripts/local/docker/api.Dockerfile`; the shipped image never holds the stand-ins | 8787 | H1: the web app's Vite proxy already sends `/v1` there |
| `stream` (profile `images`) | The shipped `stream` image itself | built from the repo's `Dockerfile` (on AWS's Lambda Python base) | 8790 | proof the shipped image runs |
| `fn-*` (with the first handler, MA-266, MA-347) | Each Lambda handler | our own `lambda` image, run by the Lambda Runtime Interface Emulator its AWS base carries | 9000 and up | H4, MA-347 |

About 0.9 GB to download the first time, all of it from Docker Hub, Amazon's public ECR and GitHub's registry.

- **`scripts/local/stack.sh up | down | reset | seed | check | ps | logs`** starts and stops the stack, empties a
  database, seeds it (through MA-110's seed, `scripts/seed.sh local`), checks it, shows its containers and follows the logs. `check` reads only: it proves each service answers
  and runs the chat journey, matched to its own message, through them. Only `ddb` and `api` have health checks, so
  `up` waits for those two to be healthy and for the others to have started. DynamoDB Local's data lives in a named
  volume, so `down` and `up` keep it; S3's and the queues' data last until `down`.
- **No credentials:** every client sends a dummy key pair to a loopback endpoint, or inside the network a stand-in's
  service name (`MYPAISA_*_ENDPOINT`), so no AWS role or token is ever used on the laptop.
- **The same shapes as AWS, where Terraform has them:** the table is made in Terraform's shape, held equal by
  `backend/tests/local/test_table_definition.py`, which refuses any block it does not know, and the four buckets
  (documents, exports, imports and site) are the parts Terraform makes, held equal by a test. Terraform makes no queue
  yet: the queues and their dead-letter queues are written by hand in `scripts/local/docker/elasticmq.conf` after
  ARCHITECTURE §19.3, held equal to `scripts/local/config.py` by a test.
- **The web app stays on the host:** `pnpm dev` keeps its instant reload, with Vite proxying `/v1` to the `api`
  container.
- **Tests:** the adapters' integration tests run against `ddb`, on the laptop and in CI, where the Backend job runs
  the same image as a service container. The gate starts `ddb` only when it is not answering, and stops it if it
  started it; it fails, rather than skips, when Docker is not running, and refuses while the owner's database is up.
  Unit and service tests stay on the in-memory fakes.
- **Not simulated:**
  - **Sign-in** (Cognito with Apple, Google and passkeys): the laptop keeps the dev sign-in stub. Real sign-in is
    tested on dev in H4.
  - **Claude:** the scripted agent replays recorded conversations. Live calls need MA-21's key, and I'll ask you
    first.
  - **Apple push and Web Push.**
  - **Left out for now:** Step Functions (a 764 MB image, for the daily run in phase 13), LocalStack (it overlaps
    the above, and I'm not sure of its current licence terms) and MinIO (its image could not be read from Docker
    Hub; moto covers S3).
- **IAM and throughput limits** are not simulated either. H4 runs the integration tests once against dev's real
  resources.
- **Two databases, kept apart** (Arun, 10 Dec 2026: "My real file, laptop only"). The default volume holds
  household-v5; agents, tests and CI use only it. The owner's volume, `mypaisa-local-ddb-owner`, holds his own
  figures and names, seeded by `stack.sh seed --owner` from his git-ignored `.local/household-local.json` at run
  time, through MA-110's seed; while it is up, DynamoDB Local serves it on 127.0.0.1:8000 with no sign-in.
  Only he runs it: `--owner` needs an interactive terminal and is refused inside Claude Code and its agents;
  `seed --owner` refuses unless the owner's volume is up, and plain `seed` refuses while it is. The seed refuses
  an endpoint that is not loopback and any environment but `local` (MA-110, `seed/guards.py`). The owner's database
  is found by its volume, whatever the compose project's name; `stack.sh check`, the backend gate and the
  integration tests' conftest refuse while it is up, and shell tests with a fake `docker` prove each refusal. No
  agent reads the file or runs that seed, and nothing from it reaches the repo or AWS. `stack.sh up --owner` serves
  his volume; plain `up` serves household-v5's. Home shows his figures under `pnpm dev`, which reads Home only from the
  api since MA-185 (MA-388 had `pnpm dev:api` for it), once he seeds
  his volume again from a file whose `fx` gives `as_of`, `source`, GBPINR, GBPUSD and GBPEUR. The
  threat model carries it as part of asset A12.
- **MA-387** carries this (Phase 0, MA-9, beside MA-198). It is built first, before MA-270, because MA-270's tests
  need `ddb`.

## 6. One figure, two engines: the parity gate

The TypeScript stub already computes Home's document, and its tests pin it. To switch to the api without the
screen changing, a vitest script writes the stub's `overview` and `ownOwe` for every view (household, each
member) and currency (GBP, INR, USD, EUR) on household-v5 to `backend/tests/golden/home/*.json`. A pytest then
asserts that the Python services return the same documents, figure for figure and word for word. Built (MA-388): the
writer is `web/src/lib/stub/golden-home.test.ts` (`MP_WRITE_GOLDEN=1` writes the files; without it, run by the web
gate, a stale file fails), asked as the household's admin (Akash, who has every tab), plus the empty household and the
day's rates; the stub's overview is written with its five still-stubbed cards held in place by id; and
`backend/tests/golden/test_home_parity.py` reads household-v5 as the seed writes it and names each JSON path where the
api and the file differ, with both values. Any difference
is a bug in one engine, found before a member sees it. When the stub retires, the golden files stay as the
backend's own regression set.

## 7. The web app's side

- `ApiWealthSource` (`web/src/lib/api/wealth-api.ts`) implements `overview`, `ownOwe` and `rates` through the typed
  client (`openapi-fetch`, types generated from `backend/openapi.json`).
- `CompositeWealthSource` (`web/src/lib/api/wealth-composite.ts`) routes each method to the api or to the stub. The api
  answers `overview`, `ownOwe` and `rates`; every other method is the stub's. For `overview`, the api's document keeps
  an empty held card (its `id` only) in the place of each card it does not compose, and the stub's card goes there:
  the five still-stubbed cards (`due`, `cash-flow`, `moved`, `saving`, `invested-owed`) stay in their places by card
  id, and every field beside the rows (the hero, the views, the head, the foot, `masked`) is the api's (Arun, 11 Dec
  2026). The list of stubbed cards is one constant, `STUBBED_CARDS`, and it shrinks screen by screen. A correction in
  place was refused with a line (Arun, 11 Dec 2026: "Refuse with a line") until MA-459 built its route: Save on Assets
  and Debts (and on Home until MA-477) now goes to `PATCH /v1/records/{id}`. The pencils that cannot save yet (a
  holding's units, MA-460; an MIS's principal and a compounding deposit's terms, MA-94) stay and say why.
- Retired by MA-185 (14 Dec 2026): MA-388 chose the source with a setting, `VITE_WEALTH_SOURCE=api|stub`, set by
  `pnpm dev:api`, which signed in through MA-414's `web/src/lib/local/session.ts`, and refused a build with `api`
  (`wealthSourceGuard` in `web/vite.config.ts`). All of it is gone: Home and Assets read only the api, in `pnpm dev`, a
  preview and a build alike, over the member's real session, and Home's five cards the api does not compose yet are
  hidden (`hideWaiting` in `web/src/lib/api/wealth-composite.ts`; `wealth-composite.test.ts`), never the stub's beside
  the api's. The web gate's no-stub check replaces the guard (auth-design §6.6, planted test 4).
- Home never says its figures are illustrative, at either door: neither the api's document nor the stub's has that
  line (Arun, 11 Dec 2026: "Never show the words").
- A viewer's copy sets nothing owned against anything owed, and sends every share that stays to four places (MA-479):
  By country and By member say their records with no share of net worth, and the ring's two halves are each a whole of
  its own ("Outer ring: what is owned, by kind. Inner ring: what is owed, by loan."), with no "36% of what we own".
- A document the api masked for a viewer is drawn in privacy mode whatever the switch says
  (`web/src/lib/components/shell/privacy.svelte.ts`).
- The stub gives every member every tab; in api mode the api's views win. Aligning the stub's tabs for a member who
  is not an admin is a follow-up story.
- No page reads differently: the seam was built for exactly this (MA-208). The shell chooses the source
  (`AppShell.svelte`), and Home's page and the own-owe card hold privacy mode on for a masked document (MA-388).

## 8. Testing and gates

- **Unit:** the wealth maths, by itself (valuation, FX, shares, totals, largest remainder), plus a few property
  tests: shares add to 100%, totals add up across views, and converting a figure there and back stays within a
  penny.
- **Services:** against the in-memory fakes.
- **Adapters:** against DynamoDB Local: round-trips, the `Scan` refusal, cursor tampering refused, and a change
  without its audit row refused (built in MA-270).
- **Api:** httpx against `create_app` with fakes, `CurrentMember` overridden as the local app does: each route, each
  problem (a view you have no tab for is answered for the household), and `openapi.json` not stale.
- **Golden parity:** section 6.
- **Gates:** `scripts/backend_gates.sh` (lock, ruff, format, pyright strict, import layers, pytest with 90% branch
  coverage, audit), and the web gate for the web side.

## 9. Who builds it (the crew), once you approve

One branch and one PR per story, in order: MA-270 → MA-27 with MA-33 → MA-110 → "Home reads the api". Inside each,
lanes run in parallel, with one owner per file:

| Lane | Agent | Files |
| --- | --- | --- |
| The registry and adapters | `crew:data` | `registry/`, `repositories/` |
| The domain and wealth maths, the services | `crew:backend` | `domain/`, `wealth/`, `services/`, `api/` |
| The golden fixtures and parity tests | `crew:tester` | `web/src/lib/stub/golden-home.test.ts` (built in MA-388 there, not as `web/scripts/golden-home.ts`), `backend/tests/golden/` |
| The web app's source switch | `crew:frontend` | `web/src/lib/api/wealth-api.ts`, the composite |

The ports and the domain models (sections 3 and 5) are the contract. They are written first, by me, so no lane
waits on another.

## 10. Agents: not in Home, but the design they will follow

Home has no agent, so nothing here is built now. The chat's turn will bring it, and a full design comes to you
then. The outline:

- **Tools call services, never repositories.** An agent's tool is a thin, typed function over the same services
  Home uses, through the same container. One figure, one code path, whether the screen or the chat states it.
- **The loop (MA-271):** Anthropic's tool-use loop on `AsyncAnthropic`, tools declared as Pydantic v2 strict JSON
  schemas, structured outputs where a reply has a shape, and model routing by task (a small model to route and
  check, a larger one to reason).
- **Prompt caching (MA-286):** a frozen prefix (system, tools, kind specs) with at most three explicit
  breakpoints, and automatic caching for the tail.
- **Guardrails in code:** a policy gate on every tool call (MA-247: this agent, this member, this household,
  arguments in range); a figure check before any reply is sent (MA-248: every number must trace to a tool result);
  refusals for trades, tax advice and other households (MA-249); files read by a quarantined extractor with no
  tools (MA-253).
- **Writes go through Confirm:** the agent drafts, code computes, the member confirms, and the write service
  commits that exact draft with its audit row (§4.8). The model never writes directly.
- **Evals (MA-246, MA-250):** a golden set of about 40 tasks on household-v5, graded by code first, run on every
  change; plus overnight judges on a sample of live runs.
- **Cost (MA-113):** every call metered against the monthly ceiling before it runs. Live calls need MA-21's key,
  and I'll ask you before the first one.

## 11. Decisions (10 Dec 2026)

1. **The layers and DI** of sections 3 and 4: recorded in ARCHITECTURE.md §12.1.
2. **Server-composed screens, words included:** the backend composes each screen's document, its words with its
   figures (§8.3, §12.1); Arun, 10 Dec 2026, on MA-388.
3. **The stories:** MA-387 (the local stack in Docker, Phase 0) and MA-388 (Home reads the api, Phase 2), with
   their plan bullets, trace rows and estimates.
4. **DynamoDB Local** over moto, and **the whole local stack in Docker** (section 5a, ARCHITECTURE.md §17.1).
5. **The owner's own figures** in the Docker stack, on his laptop only, in their own volume (section 5a).
6. **The seed in phase 2:** MA-110 moves from phase 0 to phase 2, after MA-27's write service (Arun, 10 Dec 2026).
7. **Home and Assets with real figures, on the laptop (Arun, 11 Dec 2026):** section 12. MA-217 moves to phase 2; XIRR
   is the backend's, from dated flows, or the household's default 6% a year with the working saying so, and the
   agent still offers to replace it ("6% shown, agent offers"); a pension's over its dated valuations ("XIRR from its
   valuations").

## 12. Assets with XIRR, and the seed that feeds it (11 Dec 2026)

Arun, 11 Dec 2026: "focus on completing the Home and Assets with actual names and data". His answers: his own figures
load only on his laptop, from his own file, which he loads himself (`stack.sh seed --owner`); Assets shows XIRR but no
live market prices; Home's five later-phase cards stay on the stub; everything runs on the laptop first. On XIRR: "I need
the UI to calculate 6% default XIRR if no pay-in/pay-outs are defined. On UI show a provision somehow to show an info how
XIRR is calculated and defaulted to 6% if nothing is present." The order: MA-110 (the seed), MA-388 (Home on the api),
MA-217 (Assets on the api), which moves from phase 5 to phase 2 for this. Daily market prices (MA-42) and registering a
holding in the chat (MA-206) stay in phase 5.

**What the file already holds.** household-v5, and the owner's file in the same shape, gives each asset a `growth`:
its `method`, its `flows` (dated pay-ins and pay-outs), and for a fixed-maturity record its maturity figures. Its
`growth_policy` names the household's rules, each class a list of kinds: `xirr_or_default` (XIRR where flows are
dated, or else the default 6% a year) for shares, mutual funds, OEICs, ETFs, commodity ETCs, the SIPP and the PPF;
`fixed_maturity` for the fixed deposits, fixed savers, KVP, MIS, endowment policies and ULIPs; `valuation_xirr` (XIRR
over dated valuations) for the workplace pension and the NPS; `valuation_cagr` (a 6% CAGR) for property and property
under construction; `none` for cash, savings accounts and rent deposits. Its `pot_simple_rate` (3%) is the Projection's
(phase 7), and the seed leaves it out, saying so.

**The seed writes it as history (MA-110).** Each asset's flows become dated `contribution` and `withdrawal` events (a
buy or a sell where units are given), after its opening event, through the write service with their audit rows; a
pension's dated valuations become `valuation` events. The growth policy becomes data: each kind spec names its growth
method, and the default rate (6%) and the property CAGR (6%) are the household's settings in its `HOUSEHOLD` item, so
no rate is written in code. The seed writes that item, and Assets is its first reader (Built, MA-217): every Assets read
takes it (`services/assets.py`), and a household without it is answered 503 `no_settings`.

**XIRR is the backend's (MA-217).** The web app shows the figure; it works out none (§8.3, §8.4). A pure function in
`wealth/returns.py` takes a record's dated flows, from its events, and its value today, from its view, and solves XIRR
the way the stub does today (years of 365.25 days; Newton's method, with bisection if it strays), so the parity gate
holds. Built (MA-217, 11 Dec 2026): `growth_of` and `xirr` in exact Decimal to 60 digits, Newton from 8% for at most 50
steps, stopping when a step moves less than 1E-9, and 200 halvings of −99% to 1,000% when a step is not a number or falls
to −99% or below; `backend/tests/unit/test_wealth_returns.py` holds the board's two solves (Parag Parikh 10.7% over 47
flows, the workplace pension 18.8% over two valuations) and every way to no rate. What it returns says how the figure
came:

| `method` | When | What the sheet says under "show the working" |
| --- | --- | --- |
| `xirr` | the record has dated flows | since MA-462, three steps and then every payment with how long it was in and what it comes to at the rate, down to the balance (`wealth/xirr_steps.py`) |
| `default` | a kind that takes XIRR, with no dated flow on record | since MA-462, "XIRR: 6% is assumed, not worked out", and which part of the sum is not on record: when the money went in |
| `fixed_maturity` | a deposit or policy | the maturity value and date, and the rate they imply (information only). Planned (MA-410): built today it carries only its method, with no chip and no working, and is counted among the records that take no XIRR (Arun, 11 Dec 2026, Q4 a) |
| `valuation_xirr` | a pension (the workplace pension, the NPS) | its dated valuations, each with its date and figure, and the rate that makes them meet: the XIRR over its first and newest (Arun, 11 Dec 2026: "XIRR from its valuations"), with the footnote "Whatever was paid in between the two valuations counts as growth here, so this is the pension's growth with its contributions in it. Years count 365.25 days; Claude only puts it into words." (Arun: "Show it, with a footnote"); the ones between the first and the newest show in its events only, and "Last valued" says "the newest of N dated valuations" (Q4 b); one earlier value with no date is listed as "No date", left out; with fewer than two, the default 6% a year, in the pension's own words: "No second dated valuation is on record, so this uses the household's default growth of 6% a year. Send an earlier statement with its date and the real XIRR replaces it." (`docs/design/reviews/MA-217/round-2/decision.md`) |
| `valuation_cagr` | property | the dated valuations and the yearly growth between them, or the household's property CAGR (6%). Planned (MA-410): built today it carries only its method, as `fixed_maturity` does |
| `none` | cash and savings | nothing to show |

Built (MA-217) for `xirr`, `default` and `valuation_xirr`: `wealth/returns.py` works the figure out and `wealth/xirr_words.py`
words it. Each wears its method chip wherever it shows, Arun's pick 2c (11 Dec 2026): "XIRR 10.7% · From pay-ins", "XIRR
18.8% · From valuations", or "XIRR 6% · Default" in amber. In the list the chip is a mark; on the record it is a button
that opens the working, a popover from 600 px and a sheet from the bottom below, shut by Escape or its close button,
with focus back on the chip (`web/src/lib/components/records/XirrChip.svelte`, `XirrWorking.svelte`; Escape and the
focus return are bits-ui's, and no test of ours proves them yet). The summary has a
card, "How each XIRR is worked out", that counts the methods (`MethodsCard.svelte`). Hide amounts masks every amount in
the working; the rates stay. The PPF keeps the default, as the rules say: "6% · Default" beside its credited 7.1%.

**In steps (MA-462, Arun's pick 1a, 22 Dec 2026).** A return from payments says what the rate means in one sentence, then
what went in and came out, how long the average pound was in (and so why the yearly rate is not the plain gain), and the
one rate that fits beside one too low and one too high; then every payment, none folded away, adding up to the balance.
The document carries it as `lead`, `steps` and `payments`, every amount a figure, so Hide amounts hides them. A payment
whose note opens with "Estimate", not corrected since, is marked as one. A pension keeps its table and its solve.

**No rate.** Flows that all go one way, or that meet at no rate from −99% to 1,000%, give no XIRR. The chip then reads
"XIRR · Not worked out" in amber, and the working, titled "XIRR not worked out", says why: "The dated flows on record do
not meet at one yearly rate between −99% and 1,000%, so no XIRR is shown.", or "The flows on record all go one way, so no
XIRR can be worked out." (Arun, 11 Dec 2026, Q4 c).

**The routes.** Built (MA-217): `GET /v1/assets?view&currency&kind&country&matures` serves the Assets page's document, and
`GET /v1/assets/{record_id}?currency` one asset's sheet (`api/routers/assets.py`, `api/schemas/assets.py`, through
`services/assets.py`): what it is and whose, its value, its growth with its working, its
events. Files stay empty until phase 8 (MA-80). Both are composed in Python from the records, in the shape the web
app's `WealthSource.assets` and `asset` read today, and the parity gate (section 6) covers them as it covers Home:
golden files written by the stub on household-v5, every view and currency, figure for figure (`backend/tests/golden/assets/`,
written by `web/src/lib/stub/golden-assets.test.ts` and compared by `backend/tests/golden/test_assets_parity.py`). Any
member opens any open record's sheet, as on Home (Arun, 11 Dec 2026: "Yes, as on Home"; ARCHITECTURE.md §4.5). A viewer
reads both masked, over what is shared with them (MA-396, `backend/tests/api/test_viewer_assets.py`). The web app reads both
from the api alone since MA-185 (`web/src/lib/api/wealth-api.ts`, `wealth-composite.ts`); Debts and every
other read stay on the stub. Neither Assets nor Debts says "Illustrative figures", at either door (Arun, 11 Dec 2026).

**No history** (Arun, 11 Dec 2026: "6% shown, agent offers"): the `default` figure is shown, labelled as the default
with its working, and the agent still offers to take past transactions or an estimate to replace it (MA-215 keeps the
asking). Built (MA-217): an admin's working offers "Give MyPaisa the past pay-ins" (a pension's, "Send MyPaisa an earlier
statement"), which opens the chat with its ask, never a form; a member who is not an admin reads "Only an admin adds
pay-ins or valuations; ask one in the chat." MA-212 keeps XIRR at account, member and household scope, CAGR beside it,
and the spreadsheet fixtures.

**Investment accounts.** Built (MA-459, `docs/backend/investments-design.md`): an account known by its balance is a kind
of its own, `investment_account`, with its own sheet, read as any asset's is (`GET /v1/assets/{record_id}`). The page of all
investments, its route `GET /v1/investments` and their combined return went on 24 Dec 2026 (MA-476).
household-v5 is not changed, so this section's goldens stay as they are.

**The board.** MA-217's picked boards draw the working for an XIRR worked out from flows. The default case's
words, and a pension's working over its valuations, were new states of the same panel, so the board got them first
(rule 4), then the code: options round 2 drew them, and Arun picked 2c, a method chip on every XIRR (11 Dec 2026,
`docs/design/reviews/MA-217/round-2/decision.md`). The figure set's note that a workplace pension grows at the default, and
the stub's pension sheet with no return, are superseded by "XIRR from its valuations"; the stub follows it (MA-217).

**What the records could not carry, and what the seed stores since (Arun, 11 Dec 2026, Q1).** The four priced holdings
(`balanced`, `nasdaq`, `robotics`, `silver`) store their units and price (`units_held`, `price`). A valuation says what it
was in an optional `note` (text, at most 500 characters; `wealth/valuation.py`), and the seed writes a dated earlier
value's `what` there. Since version 3 of their kinds the workplace pension, the NPS, property and property under construction have
`undated_value` and `undated_note`, which keep one earlier value with no date; a second is refused. A flat being built
shows no payment stages until a story stores its schedule (MA-408); words that say who did something on records the
seed wrote are ported as they are (MA-407); the sheets' chart scales are household-v5's until MA-409.
Since MA-489 the browser draws an asset's own picture on its own scale; what is left is the old `chart` sections the api still sends.

**Your own figures.** Nothing in this changes where they live: the same seed reads your file only on your laptop, from
`stack.sh seed --owner`, which only you run, and refuses any endpoint that is not loopback and any environment but
`local`. No agent reads your file.

## 13. Who is signed in, and the household's names, from the database (MA-412, 11 Dec 2026)

Arun, 11 Dec 2026: the household's real names live only in his own figures file, loaded by `stack.sh seed --owner`;
the repo keeps its stand-ins, Akash, Mashu and Mani (MA-378; his answer the same day: "Only my own file"). His file
uses the stand-ins' member ids, so the local sign-in and the views already find his members. Home and Assets take every
name from the database (the view tabs, "Akash 50% · Mashu 50%" on a joint record). What does not: the sidebar's name
and the sign-out sheet, which read the stub household, so with his file loaded they would still say a stand-in's name.

**The route.** `GET /v1/members`, behind `CurrentMember` like every read: the signed-in member's id and the household's
members, each with their id, their name (`display_name`, or the id where a member has none) and their role, ordered as
Home orders them (by `joined_at`, then id). A viewer is answered with themselves alone, as a viewer's Home has no member
tabs. 401 with no sign-in, 403 `not_a_member` for someone the household does not hold. It is a real route, not a local
one: deployed, the api's own session feeds `CurrentMember` (MA-75), and the same route answers.

```json
{ "me": "akash",
  "members": [ { "id": "akash", "name": "Akash", "role": "owner" },
               { "id": "mashu", "name": "Mashu", "role": "member" },
               { "id": "mani", "name": "Mani", "role": "member" } ] }
```

**The layers** (as sections 3 and 4). `services/members.py`, `MembersService`, reads `MemberRepository.all` (the port
exists) and uses Home's `ordered_members` and `asker_of`, so the order and the refusal are Home's own.
`api/schemas/members.py` holds the response; `api/routers/members.py` is a thin controller; `api/deps.py` gives the
service. No new port, no new adapter, nothing new in the container, no write. `backend/openapi.json` and the web's
`api-types.d.ts` are regenerated.

**The web app.** A `membersQuery` in `#lib/api/queries.ts`, read through the api source. In api mode the shell's `who`
(the sidebar's name and role, and the sign-out sheet) is the signed-in member from that answer, and "Signed in" while it
loads; stub mode is unchanged. Nothing else moves: the shell's other stub reads (the You page, Admin) are their own
stories' (MA-80, MA-76).

**Tests.** The service: the order, the name falling back to the id, a viewer seeing themselves alone, a stranger
refused. The route: 401 and 403 through the app. The local stack: signed in as `akash`, the seeded names come back. The
web: the shell shows the api's name in api mode and the stub's in stub mode. Gates: backend and web.

**Not in it.** Signing in as whoever the household's owner is when a file's ids differ from the stub's (Arun's do not);
the You page's full name and household line; any change to a name (MA-459's route corrects records, not members).

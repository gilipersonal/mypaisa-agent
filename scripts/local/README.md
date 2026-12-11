# The local stack (MA-198, in Docker since MA-387)

The whole app on the laptop, with no AWS and no Claude spend (ARCHITECTURE §17.1). Nothing here ships: it sits outside
`backend/src`, so no deployed image can hold the sign-in stub or the stand-ins for the chat api and the stream.

## In Docker (the default, MA-387)

```bash
scripts/local/stack.sh up
```

```bash
scripts/local/stack.sh check
```

```bash
corepack pnpm@12.16.1 --dir web dev
```

`up` builds and starts every service of `compose.yaml`, and waits for `ddb` and `api` to be healthy (the only two with
health checks) and for the others to have started. `check` reads only: it proves each service answers and runs the
chat journey, matched to its own message, through them, and it refuses while the owner's database is up. The web app
proxies `/v1` to the `api` container. Every port binds to 127.0.0.1 alone, every image is pinned by digest, and no
service holds a credential: every client sends a dummy key pair to a loopback endpoint, or inside the network a
stand-in's service name.

| Service | Port | Is |
| --- | --- | --- |
| `ddb` | 8000 | AWS's own DynamoDB Local, its data in a named volume; the table `mypaisa-local-core`, in Terraform's shape (held equal by `backend/tests/local/test_table_definition.py`) |
| `sqs` | 9324 | ElasticMQ: the FIFO queues and their dead-letter queues, written by hand in `docker/elasticmq.conf` after ARCHITECTURE §19.3 and held equal to `config.py` by a test (Terraform makes no queue yet); lost on `down` |
| `aws` | 5000 | a moto server for S3, SNS and SSM, with the four buckets Terraform makes (documents, exports, imports, site); lost on `down` |
| `otel` | 4317, 4318 | the OpenTelemetry Collector, up and accepting OTLP, passing traces to Jaeger (`docker/otel-collector.yaml`); nothing sends it spans until MA-266 wires OpenTelemetry into the app |
| `jaeger` | 16686 | the traces: http://127.0.0.1:16686 |
| `prices` | 8089 | WireMock (`docker/prices/mappings`): only a `/ping` mapping today; Twelve Data's and the ECB's recordings come with H3's price story |
| `api` | 8787 | this folder's local app on the backend's locked dependencies (`docker/api.Dockerfile`) |
| `stream` | 8790 | the shipped `stream` image itself, under `stack.sh up --images` |

The commands are `stack.sh up | down | reset | seed | check | ps | logs`. `down` stops it and keeps DynamoDB Local's
data; S3's and the queues' data last until `down`. `reset` empties a database; `ps` and `logs [service]` show it.

**Two databases.** `up` serves household-v5's database (the volume `mypaisa-local-ddb-v5`), which agents, tests and CI
use. `up --owner` serves the owner's own (`mypaisa-local-ddb-owner`); while it is up, DynamoDB Local serves it on
127.0.0.1:8000 with no sign-in. `seed --owner` fills it from his git-ignored `.local/household-local.json`: his
alone, never in the repo or AWS. `--owner` needs an interactive terminal and is refused inside Claude Code and its
agents; `seed --owner` refuses unless the owner's volume is up, and plain `seed` refuses while it is.

## Seeding (MA-110)

```bash
scripts/local/stack.sh seed
```

`seed` runs `scripts/seed.sh local`, which writes household-v5 into the household `household` through the write service
(MA-27's), as the system: every write says `system:migration` and `via: migration` and leaves its audit row. It writes
the household's growth settings, the day's rates (one `FX#<day>` item: the pound's rate to the rupee, the dollar and
the euro, from the file's `fx`; MA-388), the 26 kinds (`backend/src/mypaisa_agent/seed/kinds.json`; each asset kind
also at version 2, which adds an optional `valued` day, MA-388; the workplace pension, the NPS, property and property
under construction also at version 3, which adds `undated_value` and `undated_note`, MA-217), the members (each stamped with when it joined,
`joined_at`), and each asset and debt as a record with its dated events, then checks that every record holds the file's figure on the file's
date. It writes only what is missing and never rewrites: a second run writes nothing, a run stopped part way finishes on
the next, and a record that differs from the file is refused. A reseed is `stack.sh reset`, `stack.sh up`, then
`stack.sh seed`; nothing is wiped any other way. It prints counts and key paths only, never a figure or a name: what it
wrote and found, and what of the file it left out and why (worked out by code, or another story's, such as the budget's).

Its refusals are built: the seed's guards (`backend/src/mypaisa_agent/seed/guards.py`) refuse prod as a target, as
`MYPAISA_ENVIRONMENT` or in a table's name, an endpoint that is not on this machine, a table that is not
`mypaisa-local-*` or `mypaisa-test-*`, and any environment but the target's; `scripts/seed.sh` refuses the owner's file
inside Claude Code and its agents, from a terminal that is not interactive, or while his database is down, and
household-v5 while his database is up. `scripts/seed.sh dev` seeds AWS dev's table with household-v5 as committed, never
the owner's file; it is built, and runs only on Arun's word.

### The owner's file

`stack.sh seed --owner` reads `.local/household-local.json` (made by `python3 -I docs/design/figures/household_v5.py
overlay`) as it is written, and refuses the whole file, writing nothing, on any key the seed does not read, any key that
is not a field of its record's kind (a new version of the kind takes it), money with more than two decimal places, or a
date after the file's own `clock.today`. Each fault names the record's id and the key, never a value. `UK` is stored as
`GB`. A deposit or policy whose maturity date has passed is recorded as matured and leaves the totals; the file marks it
`"stale": true`, and the seed refuses a file where the two disagree.

A record's own dated money is its `growth.flows`, each in either form. The date is `YYYY-MM-DD`, on or before the day
the record's figure is for; the amount is in the record's currency, positive for money put in (a contribution, or a buy
when units are given) and negative for money taken out (a withdrawal, or a sell when units are given), never zero; units
are optional and more than zero:

```json
"flows": [["2024-04-10", 2500], ["2024-09-02", -800, 12.5]]
```

```json
"flows": [{"date": "2024-04-10", "amount": 2500}, {"date": "2024-09-02", "amount": -800, "units": 12.5}]
```

The record's kind must take what a flow makes: a property takes a contribution but no withdrawal, and a buy or a sell is
a fund's or a share's.

An earlier value (`earlier_values`, each `{value, as_of, what}`) of a pension or a property (a `valuation_xirr` or
`valuation_cagr` kind) is stored since MA-217: a dated one as a valuation whose `note` is its `what`, and the one with
no date (`"as_of": null`) as the record's `undated_value` and `undated_note`, which Assets lists and leaves out of the
XIRR. The seed refuses the whole file on a second undated value on such a record, and on a `what`, on any record, that
is not text of 1 to 500 characters (a blank one included).

The owner's database is found by its volume, whatever the compose project's name. The backend gate starts `ddb` only
when it is not answering and stops it if it started it; it, `check` and the integration tests' conftest refuse while
the owner's database is up. Shell tests with a fake `docker` prove each refusal.

## Home on the api (MA-388)

The local app serves Home's three reads, `GET /v1/overview`, `GET /v1/own-owe` (each with `view`, `household` or a
member's id, and `currency`, `GBP`, `INR`, `USD` or `EUR`) and `GET /v1/rates`, through the real routes and the
stack's DynamoDB. Sign in as a member of the seeded household:

```bash
curl -s -c /tmp/mp-cookie -X POST http://127.0.0.1:8787/v1/auth/local -H 'Content-Type: application/json' -d '{"member": "akash"}'
```

It answers that member's role and sets the `mp_local_session` cookie (HttpOnly); a later request carries the cookie,
or `Authorization: Bearer local.<id>`. household-v5's members are `akash` (the owner), `mashu` and `mani` (members who
share nothing, so each sees the household and their own tab); it has no viewer, so a viewer's masked Home is proved
by tests only. A view the member has no tab for is answered for the household. The chat's stand-ins (`owner_arun`,
`member_asha`, `viewer_guest`) still sign in for the chat journey, and get 403 (`not_a_member`) on Home's reads; with
no session the reads are 401. The override that reads the cookie lives in `app.py`, never in `backend/src`.

`MYPAISA_LOCAL_TODAY=YYYY-MM-DD` pins the household's day for the api (anything else is refused); `compose.yaml`
passes it to the `api` service, and unset it is the system clock's day in London. The web app reads Home from here
under `corepack pnpm@12.16.1 --dir web dev`, which reads the finished screens from the api by default since MA-411 (`web/CLAUDE.md`).

**A laptop seeded before MA-388 is seeded again:** `stack.sh reset`, `stack.sh up`, then `stack.sh seed`. Its database
has no rates, so Home's reads answer 503 (`no_rates`), and its members and records were written without the `joined_at`
and `valued` this story adds. The owner's own file
needs `fx.as_of`, `fx.source` and the pound's rates `GBPINR`, `GBPUSD` and `GBPEUR` in its `fx.rates` before he seeds it
again himself; the seed refuses it otherwise, naming each missing key.

## Assets on the api (MA-217)

The local app serves Assets' two reads through the same sign-in: `GET /v1/assets` (`view`, `currency`, and the filters
`kind` (`all`, `property`, `pensions`, `investments`, `deposits`, `cash`), `country` (`all`, `UK`, `IN`) and `matures`
(`any`, `year`, `five`, `later`, `none`)) and `GET /v1/assets/{record_id}` (`currency`), one asset's sheet, an unknown id
answered with the `missing` sheet. Any member of the household opens any open record's sheet; a viewer gets 403
(`not_for_viewers`) until MA-396, and a database with no household settings 503 (`no_settings`). The web app reads both
from here under `corepack pnpm@12.16.1 --dir web dev` (the default since MA-411).

**Every laptop is seeded again after MA-217:** `stack.sh reset`, `stack.sh up`, then `stack.sh seed`. A database seeded
before it has its kinds only to version 2, no `note` on its valuations, and no units or price on the four priced
holdings, and the seed never rewrites a stored record, so it is reset rather than seeded over. The owner's own database
is seeded again by him alone, the same way with `--owner`, once his file passes the refusals above.

## Without Docker (MA-198)

```bash
uv run --directory backend python ../scripts/local/run.py
```

starts moto in the same process on 8788 and the app on 8787, both on loopback only; the backend's tests of this folder
run this way. `http://localhost:5173/?local` runs the scripted journey in a card under Home that only development builds
have (MA-208: Home itself shows the stubbed dashboard).

For the iOS app, start Metro and build the MyPaisa Dev scheme's Debug configuration, then launch it with the local
address and a member to sign in as:

```bash
corepack pnpm@12.16.1 --dir web --filter @mypaisa/ios start
```

```bash
SIMCTL_CHILD_MYPAISA_API_URL=http://127.0.0.1:8787 SIMCTL_CHILD_MYPAISA_AUTH_STUB=owner_arun xcrun simctl launch booted com.mypaisapp.agent.dev
```

The hero shows the reply. Members are `owner_arun`, `member_asha` and `viewer_guest`.

## What runs

| Piece | Here | Real one |
| --- | --- | --- |
| DynamoDB, S3, SQS | DynamoDB Local, moto and ElasticMQ in Docker (or moto in process), `mypaisa-local-*` names | Terraform, MA-26 |
| Sign-in | `POST /v1/auth/local`, this machine only: the chat's stand-ins, and the seeded household's members for Home's reads (MA-388) | Cognito, MA-102; the api's `CurrentMember` from MA-75's authorizer |
| Chat api | `POST /v1/chat/messages`: `202`, then `updates.fifo` | MA-31 |
| The stream | `GET /v1/stream`, §19.5's wire | MA-30, after the spike MA-195 |
| The agent | `ScriptedAgent` replays `recordings/` | `AnthropicAgentRunner`, MA-271 |

The stand-ins speak the wire ARCHITECTURE fixes, so a door written against them meets the real handlers unchanged, and
those stories replace them. The recordings stay: they become the evals' T0 layer (MA-246).

## Modes

`--agent scripted` is the default and needs no key. `--agent claude` reads dev's key from SSM and calls Claude Opus 5.5,
which **costs money** and needs MA-21's key: it has run only against a fake client so far. It has no tools and
no access to records, so it cannot state a figure.

## A recording

`recordings/<name>.json`: an `id`, then `turns`, each the member's words (`user`) and the agent's reply (`agent.deltas`,
the text as it was written, and `agent.cards`). Matching ignores case and spacing. A message with no recording gets a line
saying so. Two recordings of one message, or an empty folder, stop the stack from starting.

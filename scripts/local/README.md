# The local stack (MA-198, in Docker since MA-387)

The whole app on the laptop, with no AWS and no Claude spend (ARCHITECTURE §17.1). Nothing here ships: it sits outside
`backend/src`, so no deployed image can hold the sign-in stub or the stand-ins for the chat api and the stream. Since
MA-417 the laptop signs in two ways, stub mode for tests and Cognito mode for people (below, "Signing in on the laptop").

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

`up` builds and starts every service of `compose.yaml` in stub mode, and waits for `ddb`, `s3` and `api` to be healthy
(the only three with health checks) and for the others to have started. `check` reads only: it proves each service answers and runs the
chat journey, matched to its own message, through them, and it refuses while the owner's database is up. The web app
proxies `/v1` to the `api` container. Every port binds to 127.0.0.1 alone, every image is pinned by digest, and no
service holds a credential: every client sends a dummy key pair to a loopback endpoint, or inside the network a
stand-in's service name. The one exception is the api in Cognito mode, which holds the local api role's credentials
for an hour (below).

| Service | Port | Is |
| --- | --- | --- |
| `ddb` | 8000 | AWS's own DynamoDB Local, its data in a named volume; the table `mypaisa-local-core`, in Terraform's shape (held equal by `backend/tests/local/test_table_definition.py`) |
| `sqs` | 9324 | ElasticMQ: the FIFO queues and their dead-letter queues, written by hand in `docker/elasticmq.conf` after ARCHITECTURE §19.3 and held equal to `config.py` by a test (Terraform makes no queue yet); lost on `down` |
| `aws` | 5000 | a moto server for SNS and SSM; lost on `down` |
| `s3` | 7070 | versitygw (MA-148) for S3, with the four buckets Terraform makes (documents, exports, imports, site), its files in a named volume beside the database's |
| `otel` | 4317, 4318 | the OpenTelemetry Collector, up and accepting OTLP, passing traces to Jaeger (`docker/otel-collector.yaml`); nothing sends it spans until MA-266 wires OpenTelemetry into the app |
| `jaeger` | 16686 | the traces: http://127.0.0.1:16686 |
| `prices` | 8089 | WireMock (`docker/prices/mappings`): only a `/ping` mapping today; Twelve Data's and the ECB's recordings come with H3's price story |
| `api` | 8787 | this folder's local app on the backend's locked dependencies (`docker/api.Dockerfile`) |
| `stream` | 8790 | the shipped `stream` image itself, under `stack.sh up --images` |

The commands are `stack.sh up | auth | claim | keep | down | reset | seed | check | ps | logs`. `down` stops it and keeps
DynamoDB Local's data and the files; the queues' data last until `down`. `reset` empties a database (and household-v5's
files with it; below, "Files on the laptop"); `ps` and `logs [service]` show it.

**Two databases.** `up` serves household-v5's database (the volume `mypaisa-local-ddb-v5`), which agents, tests and CI
use; it refuses while the owner's database is up, so it never takes his place. `up --owner` serves the owner's own
(`mypaisa-local-ddb-owner`), in Cognito mode; while it is up, DynamoDB Local serves it on 127.0.0.1:8000 with no
sign-in. `seed --owner` fills it from his git-ignored `.local/household-local.json`: his alone, never in the repo or
AWS. `--owner` needs an interactive terminal and is refused inside Claude Code and its agents; `seed --owner` refuses
unless the owner's volume is up, and plain `seed` refuses while it is.

## Files on the laptop (MA-148)

S3 on the laptop is versitygw (`compose.yaml`'s `s3`, Apache-2.0, the official image pinned by digest; MinIO has had no
official image since October 2025), on 127.0.0.1:7070 alone, with the dummy root pair every client sends. Its POSIX
backend keeps each bucket as a folder in a named volume beside the database's, chosen as the database's is:

| Database | Its volume | Its files' volume |
| --- | --- | --- |
| household-v5's | `mypaisa-local-ddb-v5` | `mypaisa-local-s3-v5` |
| the owner's | `mypaisa-local-ddb-owner` | `mypaisa-local-s3-owner` |

So **a file kept on the laptop survives `down` and `up`**, as the database does. The api makes the four buckets on
start (`aws.py`'s `connect_services`), reaches versitygw as `http://s3:7070` inside the network, and signs a file's
five-minute link for `http://127.0.0.1:7070`, the address the browser opens it at. moto stays, for SNS and SSM alone.
On every start it also puts one CORS rule on `mypaisa-local-documents` alone (`aws.py`'s `ensure_cors`, from
`config.py`'s `DOCUMENTS_CORS_*`), replacing any rule before it: GET and HEAD from the pages of the mode the api runs in
alone (`aws.py`'s `documents_cors_origins`): in Cognito mode `LAPTOP_ORIGIN`; in stub mode `STUB_ORIGIN`, the e2e
preview `E2E_ORIGIN` (`http://localhost:4173`) and `MYPAISA_WEB_ORIGIN` when set. The `Range` header is allowed, the
headers pdf.js reads exposed, max age 300 s, so the web app's viewer opens a kept PDF in the page (MA-148). `stack.sh
check` reads the api container's `MYPAISA_LOCAL_AUTH` and `MYPAISA_WEB_ORIGIN` (docker prints those two lines and no
other), reads the rule back, and from each of the mode's pages and from every page it must refuse sends a Range
preflight and a plain GET with an Origin, as pdf.js does, reading `Access-Control-Allow-Origin` on each answer.

```bash
scripts/local/stack.sh keep <record-id> <file> --caption "the deposit slip"
```

`keep` keeps one file on one record of household-v5's database: it runs `scripts/seed.sh keep local`, the same keep the
chat will use (the file checked and put in S3 first, then its Document, its link to the record and its audit row), with
DynamoDB Local and versitygw at their 127.0.0.1 addresses. `--member <id>` names who sent it. It needs household-v5's
database and its files up and the owner's database down; agents and tests use it with made-up images only. It never
prints the file's name or content, not even in a refusal.

`keep --owner` keeps a file on the owner's own database: his alone, from his own interactive terminal, refused inside
Claude Code and its agents, and only while his database is up.

```bash
scripts/local/stack.sh link <record-id> <sources.json>
```

`link` (MA-463) says which of the record's payments, balances and details its kept files gave, so each figure on the page
opens its file. The JSON is a list, one entry a figure (`docs/backend/files-design.md` §12). Every entry is matched to
the record before anything is written, a second run writes nothing, and it prints ids and counts alone. `link --owner` is
his alone, as `keep --owner` is.

**Emptying:** `reset` empties household-v5's database and its files together. `reset --owner` empties the owner's
database alone and keeps his files (his decision 5, 21 Dec 2026); only `reset --owner --files`, his alone from his own
interactive terminal, empties his files too. `--files` without `--owner` is refused: plain `reset` already empties
household-v5's files.

**A stack started before MA-148** has no `s3` service: `stack.sh up` again (or `up --owner`) starts it, and its api's
S3 moves from moto to versitygw. moto's buckets held nothing that lasted, so nothing is lost.

## Live mode (MA-448)

```bash
scripts/local/stack.sh up --owner --live
```

`--live` beside `--owner` or `--cognito` keeps the api running on this checkout's code: `compose.live.yaml` mounts
`backend/src` and `scripts/local` read-only over the image's copies, and the api runs uvicorn with reload on
(`MYPAISA_LOCAL_RELOAD=1`). A saved change to either folder is served within a few seconds, with no rebuild and no new MFA
code; the web dev server already reloads on its own. Only the first `up` builds the image; a change to `uv.lock` or
`pyproject.toml` still needs `up` again.

- The image installs the backend editable, so the mounted `src` is the code imported.
- Each reload builds the app again in a fresh process, through the same settings, endpoints and `create_local_app`, so
  every refusal runs again; a file saved half-written fails that reload, and the next save brings it back.
- uvicorn reloads through watchfiles (`uvicorn[standard]`), forced to poll every 500 ms, because file events from a
  macOS bind mount do not always reach Docker's Linux VM.
- Plain `up` refuses `--live`: stub mode, for tests and agents, always runs the built image. Every other refusal holds
  as before, in the same order.
- The local api role's credentials last an hour, and a reload re-runs the start-up checks. A reload after the hour
  no longer stops the api (MA-449): it starts with sign-in waiting, and the log says so ("dev's credentials have
  expired: members signed in keep working ..."). You stay signed in and every page keeps loading; only a new sign-in
  or a claim waits. Any other refusal (the api running as another role, say) still stops it.
- `stack.sh auth` gets fresh credentials (one MFA code) and restarts the api live if it was live, so it keeps
  reloading; a built api restarts built.

## Seeding (MA-110)

```bash
scripts/local/stack.sh seed
```

`seed` runs `scripts/seed.sh local`, which writes household-v5 into the household `household` through the write service
(MA-27's), as the system: every write says `system:migration` and `via: migration` and leaves its audit row. It writes
the household's growth settings, the day's rates (one `FX#<day>` item: the pound's rate to the rupee, the dollar and
the euro, from the file's `fx`; MA-388), the 27 kinds, each with every version it has had
(`backend/src/mypaisa_agent/seed/kinds.json`; the newest is property's version 5, which adds `form`, whether it is a
house, a flat, a villa or a plot, MA-503), the members (each stamped with when it joined,
`joined_at`), and each asset and debt as a record with its dated events, then checks that every record holds the file's figure on the file's
date. It writes only what is missing and never rewrites: a second run writes nothing, a run stopped part way finishes on
the next, and a record that differs from the file is refused. A table seeded before its kinds had a new version
(MA-503) is the exception: a seed over it is refused at its first property, before an upgrade and after one.
`scripts/seed.sh upgrade local|dev` adds the missing versions and moves its properties to the newest, changing no
figure; it is a dry run unless `--write`, and dev's records and the owner's are his alone to move. On the laptop it
needs `MYPAISA_DYNAMODB_ENDPOINT=http://127.0.0.1:8000`, the stack's own. A reseed is `stack.sh reset`, `stack.sh up`, then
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

## Signing in on the laptop (MA-417, MA-416)

Two modes, `MYPAISA_LOCAL_AUTH` (docs/backend/auth-design.md §6.1 to §6.6). Home, Assets and the members' reads answer
the real `CurrentMember` in both: the session cookie, checked by the api's own session gate. No header, token or
override signs anyone in; the shortcut that did (`Authorization: Bearer local.<id>` and the `mp_local_session` cookie)
is gone.

| Command | Database | Sign-in | AWS credentials in the api | Who |
| --- | --- | --- | --- | --- |
| `stack.sh up` | household-v5's | **stub mode**: `POST /v1/auth/local {member}`, no Cognito | none, ever | anyone: agents, tests, CI, QA |
| `stack.sh up --cognito` | household-v5's | **Cognito mode** against `mypaisa-local-users`; no stub route | the local api role's, for an hour | the owner alone |
| `stack.sh up --owner` | the owner's | Cognito mode, as above | as above | the owner alone |

**Stub mode** makes a real session (a `SESSION#` item, `way: stub`) for a member of household-v5 and sets the
plain-HTTP `mp_session` cookie; it writes no audit row. The web app's page is `http://localhost:5173`; set
`MYPAISA_WEB_ORIGIN` (Playwright's preview, `http://localhost:4173`) before `stack.sh up` for another. Every write is
sent from that page's `Origin` as JSON, or it is refused (MA-75):

```bash
curl -s -c /tmp/mp-cookie -X POST http://127.0.0.1:8787/v1/auth/local -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' -d '{"member": "akash"}'
```

It answers `{"member": "akash", "role": "owner"}`; a later request carries the cookie. household-v5's members are
`akash` (the owner), `mashu` and `mani` (members who share nothing, so each sees the household and their own tab); it
has no viewer, so a viewer's masked Home is proved by tests only. A view the member has no tab for is answered for the
household. With no session the reads are 401.

The stub can never reach the owner's database, a build or AWS:

- it answers only while the table's household says `seeded_from: household-v5`, read on every sign-in, so on the
  owner's table, or one seeded before MA-417, no stub sign-in answers 200;
- the api refuses to start in stub mode on a table whose household is marked `owner`, or not marked at all (a table
  with no household yet starts, so `up` then `seed` works on a fresh volume; its sign-in is a 401 until the seed runs);
- `stack.sh up` refuses while the environment holds any AWS credential (`AWS_ACCESS_KEY_ID`, `AWS_PROFILE` and the
  rest, named, never shown) and while the owner's database is up; the api refuses to start beside one too, and beside
  any Cognito setting, and anywhere but `MYPAISA_ENVIRONMENT=local`;
- the route lives in `app.py` alone, never in `backend/src` (lesson 62), and Cognito mode has no stub route at all
  (`/v1/auth/local` is a 404).

**A laptop seeded before MA-417 is seeded again:** `stack.sh reset`, `stack.sh up`, then `stack.sh seed`. Its household
carries no seed marker, so stub mode refuses to start on it, naming the reseed.

The chat's stand-ins (`owner_arun`, `member_asha`, `viewer_guest`, no member of any household) still sign in through
`/v1/auth/local` in stub mode, for the stand-in chat api and stream alone: the answer carries their `local.<id>` token,
sent back as `Authorization: Bearer` or the `mp_local_chat` cookie. No real route reads it, and in Cognito mode the
stand-in chat takes the member from the real session instead.

**Cognito mode** is the owner's alone, from his own terminal: refused inside Claude Code and its agents. `up --cognito`
and `up --owner` take the local api role's credentials (`aws configure export-credentials --profile mypaisa-local-api`,
which asks for his MFA code once) into the api container's environment only, never shown or written by the script;
they last an hour, and `stack.sh auth` restarts the api with fresh ones (live if it was live, MA-449). The api refuses to start unless its admin
calls run as `mypaisa-dev-local-api`, and until the laptop pool's public ids and the dev Google web client's id are in
`config.py` (`LOCAL_POOL_ID`, `LOCAL_WEB_CLIENT_ID`, `GOOGLE_WEB_CLIENT_ID`; dev's Terraform output `cognito_pools`,
and MA-143). Its page is `https://local.dashboard-dev.mypaisapp.com`: Vite listens on 8443 (`MYPAISA_DEV_PORT`), and a pf rule,
loaded with the owner's Mac password once and again after each restart, forwards 443 to it (MA-425, auth-design §10 E).
The page's Google button goes to Google's sign-in page and back to `/auth/google` (MA-426), so the dev Google web
client lists the authorised redirect URI `https://local.dashboard-dev.mypaisapp.com/auth/google`, exactly as written,
beside its JavaScript origin (auth-design §10 C). Without it Google refuses the sign-in with a redirect URI mismatch.

**Claim links** (MA-416). A member of a local database is linked to their own Google account once, by a single-use,
30-minute link the owner makes:

```bash
scripts/local/stack.sh claim <member-id> --email <their Google address>
```

for household-v5 (`--owner` for his own database; with no `--email` it asks). It needs the matching database up in
Cognito mode, an interactive terminal, and no Claude Code; the owner binds himself first, so any other member's link
is refused while the owner has no Google account linked. It runs `scripts/seed.sh claim local`, which writes the claim
as the system with its audit row (never the token or the address) and prints the link once:
`https://local.dashboard-dev.mypaisapp.com/claim#t=<T>`. Open it in that person's own browser profile; Continue with
Google goes to Google's sign-in page, with the address as its hint, and back through `/auth/google` to the claim page
(MA-426). For AWS dev the
same is `scripts/seed.sh claim dev <member-id> --email <address>`, with the owner's `mypaisa-dev` profile; its link
opens `https://dashboard-dev.mypaisapp.com`.

## Home on the api (MA-388)

The local app serves Home's reads, `GET /v1/home` (MA-477), `GET /v1/overview`, `GET /v1/own-owe` (each with `view`, `household` or a
member's id, and `currency`, `GBP`, `INR`, `USD` or `EUR`) and `GET /v1/rates`, through the real routes and the
stack's DynamoDB, to a member signed in as above.

`MYPAISA_LOCAL_TODAY=YYYY-MM-DD` pins the household's day for the api (anything else is refused); `compose.yaml`
passes it to the `api` service, and unset it is the system clock's day in London. The web app reads Home from here
under `corepack pnpm@12.16.1 --dir web dev`, which reads the finished screens from the api by default since MA-411 (`web/CLAUDE.md`).

**A laptop seeded before MA-388 is seeded again:** `stack.sh reset`, `stack.sh up`, then `stack.sh seed`. Its database
has no rates, so Home's reads answer 503 (`no_rates`), and its members and records were written without the `joined_at`
and `valued` this story adds. The owner's own file
needs `fx.as_of`, `fx.source` and the pound's rates `GBPINR`, `GBPUSD` and `GBPEUR` in its `fx.rates` before he seeds it
again himself; the seed refuses it otherwise, naming each missing key.

## Assets on the api (MA-217)

The local app serves Assets' two reads to the same session: `GET /v1/assets` (`view`, `currency`, and the filters
`kind` (`all`, `property`, `pensions`, `investments`, `deposits`, `cash`), `country` (`all`, `UK`, `IN`) and `matures`
(`any`, `year`, `five`, `later`, `none`)) and `GET /v1/assets/{record_id}` (`currency`), one asset's sheet, an unknown id
answered with the `missing` sheet. Any member of the household opens any open record's sheet; a viewer gets both masked
(MA-396), and a database with no household settings 503 (`no_settings`). The web app reads both
from here under `corepack pnpm@12.16.1 --dir web dev` (the default since MA-411).

**Every laptop is seeded again after MA-217:** `stack.sh reset`, `stack.sh up`, then `stack.sh seed`. A database seeded
before it has its kinds only to version 2, no `note` on its valuations, and no units or price on the four priced
holdings, and the seed never rewrites a stored record, so it is reset rather than seeded over. The owner's own database
is seeded again by him alone, the same way with `--owner`, once his file passes the refusals above.

## Without Docker (MA-198)

```bash
uv run --directory backend python ../scripts/local/run.py
```

starts moto in the same process on 8788 and the app on 8787, both on loopback only, in stub mode unless
`MYPAISA_LOCAL_AUTH` says otherwise; the backend's tests of this folder run this way. moto's table holds no household,
so no member signs in here; the chat's stand-ins do. `http://localhost:5173/?local` runs the scripted journey in a card under Home that only development builds
have (Home itself reads the api, MA-388 and MA-477).

For the iOS app, start Metro and build the MyPaisa Dev scheme's Debug configuration, then launch it with the local
address and a member to sign in as:

```bash
corepack pnpm@12.16.1 --dir web --filter @mypaisa/ios start
```

```bash
SIMCTL_CHILD_MYPAISA_API_URL=http://127.0.0.1:8787 SIMCTL_CHILD_MYPAISA_AUTH_STUB=owner_arun xcrun simctl launch booted com.mypaisapp.agent.dev
```

The hero shows the reply. Members are `owner_arun`, `member_asha` and `viewer_guest`. Since MA-75 every write is
refused unless it carries the web page's exact `Origin`, which a native app does not send, so this stand-in journey
waits for the iOS sign-in of MA-168.

## What runs

| Piece | Here | Real one |
| --- | --- | --- |
| DynamoDB, S3, SQS | DynamoDB Local, versitygw (MA-148) and ElasticMQ in Docker (or moto in process), `mypaisa-local-*` names | Terraform, MA-26 |
| Sign-in | Stub mode: `POST /v1/auth/local`, a real session (a `SESSION#` item, `way: stub`) for a member of household-v5, and the chat's stand-ins' token; Cognito mode: the real sign-in against `mypaisa-local-users` (MA-417) | Cognito and the api's own session (MA-75, MA-185) |
| Chat api | `POST /v1/chat/messages`: `202`, then `updates.fifo` | MA-31 |
| The stream | `GET /v1/stream`, §19.5's wire | MA-30, after the spike MA-195 |
| The agent | `ScriptedAgent` replays `recordings/` | `AnthropicAgentRunner`, MA-271 |

The stand-ins speak the wire ARCHITECTURE fixes, so a door written against them meets the real handlers unchanged, and
those stories replace them. The recordings stay: they become the evals' T0 layer (MA-246).

## Modes

`--agent scripted` is the default and needs no key. `--agent claude` reads dev's key from SSM and calls Claude Opus 5.5,
which **costs money** and needs MA-21's key: it has run only against a fake client so far. It has no tools and
no access to records, so it cannot state a figure. It needs AWS credentials that can read that key: since MA-417 stub
mode refuses to start beside any credential, and Cognito mode starts only as the local api role, which reads the
broker key alone, so this mode does not run on the laptop until a story gives it a way.

## A recording

`recordings/<name>.json`: an `id`, then `turns`, each the member's words (`user`) and the agent's reply (`agent.deltas`,
the text as it was written, and `agent.cards`). Matching ignores case and spacing. A message with no recording gets a line
saying so. Two recordings of one message, or an empty folder, stop the stack from starting.

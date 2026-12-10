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
127.0.0.1:8000 with no sign-in. `seed --owner` will fill it from his git-ignored `.local/household-local.json`: his
alone, never in the repo or AWS. `--owner` needs an interactive terminal and is refused inside Claude Code and its
agents; `seed --owner` refuses unless the owner's volume is up, and plain `seed` refuses while it is. The seeding
itself is MA-110's, as it writes through MA-27's write service: until then `seed` says so, exits 3 and loads nothing,
and the seed's refusals of an endpoint that is not loopback and of any environment but `local` are MA-110's to build.

The owner's database is found by its volume, whatever the compose project's name. The backend gate starts `ddb` only
when it is not answering and stops it if it started it; it, `check` and the integration tests' conftest refuse while
the owner's database is up. Shell tests with a fake `docker` prove each refusal.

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
| Sign-in | `POST /v1/auth/local`, this machine only | Cognito, MA-102 |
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

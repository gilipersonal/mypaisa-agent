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

`up` builds and starts every service of `compose.yaml` and waits until each is healthy; `check` proves each one answers
and runs the chat journey through them; the web app proxies `/v1` to the `api` container. Every port binds to
127.0.0.1 alone, every image is pinned by digest, and no service holds a credential.

| Service | Port | Is |
| --- | --- | --- |
| `ddb` | 8000 | AWS's own DynamoDB Local; the table `mypaisa-local-core`, in Terraform's shape |
| `sqs` | 9324 | ElasticMQ: the FIFO queues and their dead-letter queues (`docker/elasticmq.conf`) |
| `aws` | 5000 | a moto server for S3, SNS and SSM |
| `otel` | 4317, 4318 | the OpenTelemetry Collector, sending traces to Jaeger (`docker/otel-collector.yaml`) |
| `jaeger` | 16686 | the traces: http://127.0.0.1:16686 |
| `prices` | 8089 | WireMock, replaying Twelve Data and the ECB (`docker/prices/mappings`; the recordings come with H3) |
| `api` | 8787 | this folder's local app on the backend's locked dependencies (`docker/api.Dockerfile`) |
| `stream` | 8790 | the shipped `stream` image itself, under `stack.sh up --images` |

`stack.sh down` stops it and keeps the data; `reset` empties a database; `ps` and `logs [service]` show it.

**Two databases.** `up` serves household-v5's database (the volume `mypaisa-local-ddb-v5`), which agents, tests and CI
use. `up --owner` serves the owner's own (`mypaisa-local-ddb-owner`), and `seed --owner` fills it from his git-ignored
`.local/household-local.json`: his alone, refused inside Claude Code and its agents, never in the repo or AWS. The
seeding itself is MA-110's, as it writes through MA-27's write service: until then `seed` says so and loads nothing.

The backend gate starts `ddb` when it is not answering, and refuses to run while the owner's database is up.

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

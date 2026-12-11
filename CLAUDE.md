# MyPaisa: where the code lives

Arun, 3 Nov 2026 (MA-24): the code is structured in four top-level folders, one per part of the system.

| Folder | Holds | Its rules |
| --- | --- | --- |
| `backend/` | The Python package (FastAPI controllers, services, repositories, domain, and `registry/`, the DynamoDB adapters of MA-270), its tests, `pyproject.toml` and `uv.lock`. `lint-imports` holds that domain, services and repositories never import the registry; the registry never imports api or services; api and core never import the registry; services, repositories, domain and core never import boto3 or botocore; `wealth` imports only `domain` (MA-27); `domain`, `repositories`, `registry` and `core` never import `wealth` (MA-27); nothing imports the seed, `mypaisa_agent.seed` (MA-110); the api never imports `domain/system.py` directly (MA-110). Planned (MA-388): the composition root `api/container.py` will be the api's one module that imports the registry; the seed's wiring, `seed/wiring.py`, is the other composition root and imports it since MA-110. | [`backend/CLAUDE.md`](backend/CLAUDE.md) |
| `web/` | The web app: a SvelteKit 3 PWA with Tailwind, shadcn-svelte and TanStack Query, and the shared `#lib` (MA-194) | [`web/CLAUDE.md`](web/CLAUDE.md) |
| `ios/` | The iOS app: a React Native shell with a native SwiftUI core, in the pnpm workspace rooted in `web/` (MA-165) | [`ios/CLAUDE.md`](ios/CLAUDE.md) |
| `infra/` | Terraform for dev and prod (MA-26) | `.claude/rules/aws-changes.md` |

Everything else is the plan and its tooling: `docs/` (designs, Confluence, the trace), `scripts/` (plan-sync, the
gates), `review/` and `.claude/` (rules, skills, hooks). A file under the four code folders belongs to a story's
`code` paths in `docs/trace.json` (`python3 scripts/plan_sync.py pr-files`).

The plan, the designs, Jira and Confluence have their own rules in `.claude/rules/`.

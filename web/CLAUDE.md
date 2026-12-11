# Working rules for the web app (MA-194)

The plan and the backend have their own rules (the root `CLAUDE.md`, `backend/CLAUDE.md`, `.claude/rules/`). This file is
how the code under `web/` is written. The screens are built from their picked boards in `docs/design/app-v1/`
(`.claude/rules/plan-sync.md`, rule 4); the stack is ARCHITECTURE §8.4.

## How the project is laid out

```
web/
  vite.config.ts        SvelteKit 3's configuration (adapter-static, the service worker, the CSP), Tailwind, Vitest
  pnpm-workspace.yaml   one catalog of versions, the release-age guard, the security overrides
  src/
    app.css             Tailwind, the DS v1 tokens and motion, shadcn-svelte's names mapped onto the tokens
    app.html            the document: the fonts' preloads, the manifest, the icons
    service-worker.ts   caches the shell only; /v1 and /.well-known always go to the network
    routes/             pages: thin, each reads through a query and renders components
    lib/                imported as #lib/...; api/, query/, cards/, formatting/, privacy/ and test-ids.ts are what
                        the iOS shell shares by path, so they import no door's framework and run on Hermes too
                        (MA-165: no Intl in money.ts); the rest is the web app's own: Svelte components
      api/              the typed client (openapi-fetch) and the TanStack Query definitions
      api-types.d.ts    generated from backend/openapi.json by `pnpm api:types`; never edited by hand
      query/            the one QueryClient and its retry rules
      components/ui/    shadcn-svelte components as its registry writes them
      components/...    the app's own components, built on ui/
      formatting/       money in GBP, INR (lakh and crore), USD and EUR, from decimal strings
      privacy/          privacy mode's masking
      cards/            the chat cards' envelope (MA-174 owns the schema)
      styles/           DS v1's tokens.css and motion.css, held equal to docs/design/ds-v1/ by a test; fonts.css,
                        the @font-face rules for static/fonts/ (scripts/fonts.py, MA-340: nothing from Google)
```

## The rules

- **Imports:** use `#lib/...` (SvelteKit 3's subpath import; `$lib` is gone), and name every imported file with its
  extension (`#lib/formatting/money.ts`, `./client.ts`, `#lib/components/ui/button/index.ts`). eslint refuses either
  mistake.
- **The api is typed from the backend:** when a route changes, run
  `uv run --directory backend python -m mypaisa_agent.api.openapi > backend/openapi.json`, then
  `corepack pnpm@12.16.1 --dir web api:types`. The backend's test fails while `openapi.json` is stale, and the web gate
  while `api-types.d.ts` is.
- **Data goes through TanStack Query**, whose definitions live in `#lib/api/queries.ts`. A component never calls
  `fetch` itself. A 4xx the api meant is never retried.
- **Money is a decimal string** from the api to the screen. `formatMoney` formats it without turning it into a float,
  except the compact shortening (£1.3m), which is display-only.
  Privacy mode masks every amount through `maskedMoney`.
- **Colours come from the tokens.** Use Tailwind's theme (`bg-card`, `text-muted-foreground`, `text-up`) or shadcn's
  variables, never a hex value. Dark mode follows the system, and `.t-light` or `.t-dark` force a theme; the tokens and
  Tailwind's `dark:` variant follow the same rule.
- **shadcn-svelte components** are added from its registry into `src/lib/components/ui/` and kept as written, so an
  update replaces them cleanly; the app sets sizes at the call site (`class="min-h-11"`).
- **Accessibility:** one `main` landmark, a skip link, 44 px targets (`min-h-11`), visible focus, and `aria-live` where
  a value updates. A button is never disabled while it refetches, so focus stays put.
- **The page shell:** pages sit inside the shell in `components/shell/`; the design system's adaptive shell
  (`.mp-app`, `.mp-shell`, `.mp-cols`) arrives with the first real screens (MA-199, MA-183 to MA-185).

## The gates

`scripts/web_gates.sh` runs every gate (`--offline` skips the audit). It is also the jira-flow `web` gate and CI's Web
job. In order:

1. the frozen lockfile;
2. the api types against `backend/openapi.json`;
3. svelte-check, strict, with warnings as failures, and the service worker's own type check;
4. eslint (typescript-eslint strict and stylistic, svelte) with no warnings;
5. prettier;
6. vitest with 90% coverage of `src/lib`;
   then the suite again on two clocks away from London (`TZ=Asia/Kolkata`, `TZ=America/St_Johns`), each after a
   canary proves the clock reached the tests (MA-35): build times in tests with `Date.UTC` or the stub's household
   clock, never the machine's, and check a date-touching change with `TZ=Asia/Kolkata corepack pnpm@12.16.1 --dir web exec vitest run <files>`;
   the suite holds the stub's Home equal to the golden files in `backend/tests/golden/home/` (MA-388,
   `src/lib/stub/golden-home.test.ts`), which the backend's parity test holds the api to: a change to Home's stub that
   moves one fails until the files are written again with
   `MP_WRITE_GOLDEN=1 corepack pnpm@12.16.1 --dir web exec vitest run src/lib/stub/golden-home.test.ts`;
   it holds Assets and every asset's sheet the same way, against `backend/tests/golden/assets/` (MA-217,
   `src/lib/stub/golden-assets.test.ts`, written again with `MP_WRITE_GOLDEN=1` on that file);
7. the build, which must emit the CSP and the service worker;
8. `pnpm audit` at high.

Playwright runs on the laptop, by `crew:qa-web`, when Arun asks (MA-304). axe and Argos run only in `qa-web.yml` on GitHub, started by hand, never on the laptop (MA-362, `.claude/rules/testing.md`).

Needs Node 24 or later with corepack (on Node 25 and later, `brew install corepack` first). Run locally:
`corepack pnpm@12.16.1 --dir web dev`, with the local stack running (`scripts/local/README.md`): Vite proxies `/v1` to it on
port 8787, or to `MYPAISA_API_PROXY`.

**Where Home's and Assets' figures come from (MA-388, MA-217, MA-411).** Every finished screen loads from the database
on the laptop (Arun, 11 Dec 2026: "in future everything should load from DB for the screens completed"):
`corepack pnpm@12.16.1 --dir web dev` reads them from the api by default, with the local stack up and seeded, and the
stub only on request, `pnpm dev:stub` (or `VITE_WEALTH_SOURCE=stub`; `pnpm dev:local` is stub mode too), chosen in
`#lib/api/source-mode.ts`; a build reads the stub. A story that finishes a screen's backend moves that screen's reads to
the api in the same change. In api mode Home's overview (the
hero and its seven cards), What we own and owe and the day's rates come from the api (`#lib/api/wealth-api.ts`),
signed in as the stub's member through the local app's `POST /v1/auth/local` and its HttpOnly cookie
(`#lib/local/session.ts`), while the five cards the api does not compose yet (`due`, `cash-flow`, `moved`, `saving`,
`invested-owed`) stay on the stub in their places. Since MA-217 the Assets page and one asset's sheet come from the
api too (`GET /v1/assets`, `GET /v1/assets/{record_id}`), each XIRR with its method chip and working as the api composes
them; Debts, the Portfolio card and every other read are the stub's (`#lib/api/wealth-composite.ts`; Arun, 11 Dec
2026). A viewer is refused Assets by the api until MA-396 (403 `not_for_viewers`), and the page says so in its place
(`viewerRefusal` in `#lib/api/wealth-api.ts`). A correction's Save is refused in api mode with "Saving a correction here comes with MA-28.
Nothing has changed; your figure is still here." A document the api masked for a viewer holds privacy mode on while it
is drawn (`components/shell/privacy.svelte.ts`). A build with `VITE_WEALTH_SOURCE=api` is refused (`wealthSourceGuard`
in `vite.config.ts`) until MA-75 signs members in.

`pnpm dev:local` (MA-378) is the owner's alone: it lays his own figures from `../.local/household-local.json` (or
`MYPAISA_LOCAL_FIGURES`) over the stub through `local-figures.ts`, dev server only, and every page's title reads "Local
figures · …"; a build, a preview, vitest and CI always get null, and the web gate's canary proves no build carries it.
No agent runs `dev:local`, and no agent reads anything under `.local/`.
No agent runs `stack.sh up|seed|reset --owner`, sets `MYPAISA_DB_VOLUME`, reads `.local/`, or works against the local stack while the owner's database is up; agents use household-v5 (`stack.sh up`) alone, and a `--owner` refusal is never worked around.

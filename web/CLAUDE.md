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
  static/
    curtain.js          marks the first paint and flags /auth/google for the painted curtain (MA-435)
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
- **Long lists** (MA-465): a list that can grow never runs down the page. Five rows or fewer stay whole; past that the
  first three and `lists/ShowAll.svelte`, which opens them all over the page, a dozen more as the reader scrolls. No
  page numbers, and no scroll box in a card. A figure's pencil is in one place at a time: the page's rows have none
  while the list is open.
- **A detail page** (MA-473): an open record, run, change or file has the page to itself, never beside its list, which
  stays mounted and `hidden` so it comes back as it was left. From 900 px of page (`shell/page-width.svelte.ts`) a run,
  a change and a file have two sides (`shell/TwoSides.svelte`), as has a loan whose document has no `drawn`
  (`records/sides.ts`); an asset and a debt are an island (below). The page scrolls in `#main`, which the router never
  moves: `shell/places.ts` keeps each page's place, so nothing else sets its scroll.
- **An asset's page** (MA-501) is `components/records/through/`: `AssetPage.svelte` is the frame, `press.ts` and
  `room.ts` its words and its room, `standing.svelte.ts` where it stands (the date in front, the part it is near to, the
  figure tried) and `focus.ts` where the keyboard's place goes. `components/records/island/` (`islandOf`) is the island
  it turns. Its dates, sizes and sentences are the api's `Picture.time`. The island leads: for a pension and an
  investment account the graph stands under How it grew, below the island, with its ranges and its reading point; no
  other record's page has a graph. `records/picture/` keeps MA-489's sorting of the sheet (`page.ts`), the details, what
  opens over the page, and the graph of a pension and an investment account (`Graph.svelte`, `graph-*`, its rules in
  `styles/pic-graph.css`). `records/Sheet.svelte` keeps the one editor, the saving and the file viewer.
- **The engine** (`components/through/`, MA-501, MA-505) turns both detail pages: a dial, a camera, a finger, a ruler,
  drawn in 3D or flat from one dial. It knows places, stops and parts, never an amount or what a loan is. Its four users
  are `records/through/`, `records/island/`, `debts/loan/` and `debts/hold/`; `types.ts` is the contract, and a page
  never copies a part of it. A page laid out by its own size is measured with `sizes.ts`, in the frame after the
  change: a ResizeObserver's callback changes nothing that has a size, which Safari reports as an error.
- **The pictures** (`lib/pictures/`, MA-503): one for each type of record, in `solid/` and `flat/`, and `Pic.svelte` the
  small one. The api's `what`, `where` and `form` pick it (`#lib/wealth/what.ts`), and its colour is `toneFor`
  (`tone.ts`). Never draw a record another way, and never tell a picture an amount.
- **The two tags** (MA-491) are `components/records/tags/`: the words and their meanings are `#lib/wealth/tags.ts`, and
  every total is the api's own, never added up here; a count is of the records it sent.
- **A figure that rose or fell** (MA-492) is drawn by `components/records/change/Lit.svelte` from the api's `Change`,
  on Home and Assets and in their lists: the arrow is the direction, the colour what it means for the household, the size
  the api's. An asset's own page (MA-501) shows a plain arrow with its figure, never the badge.
- **Home** (MA-504): a Home whose document has `house` is the home being paid for. `lib/world/house/` is the picture,
  its contract in `types.ts` and three.js fetched by its `open.ts` alone; `components/home/house/` is the page, on
  `components/home/month/`'s `HomeChoice`, and its `place.ts` keeps the phone sheet's height and scroll for the way
  back. Without the picture's file, `month/`'s panel and cards are drawn.
- **The islands** (MA-497): an Assets whose document has `isles` is drawn as five islands on a ring; one without is
  drawn as before them. `lib/world/` is the picture: pure maths and the scene, tested in Node, with three.js fetched by
  `world/open.ts` alone, after the figures, and `world/flat/` in its place where there is no 3D: `world/able.ts` is the
  one answer, for every picture, to whether a device can have it. A picture is pressed on the click, never as the finger
  leaves it, or what opens would get that click. Its paint is read from the tokens (`stuff.ts`). `components/isles/` is
  what pages share, `components/records/isles/` the page, `components/home/isles/` what Home's house still uses,
  `components/sheets/` the sheet that stands at a phone's foot and the one over it, never a third. Every length is the
  api's (`#lib/wealth/isles.ts`); the picture is `aria-hidden`, and tabs, buttons and a slider say what it shows.
- **The range** (MA-496): Debts and a debt whose document has `drawn` are `components/debts/`: `ridge/` is the cut
  paper, `sky/` the islands and their chains over it, `isle/` one island in 3D or flat, `page/` Debts. One debt's own
  page leads with an island since MA-505, the range behind it (`loan/Range.svelte`): `loan/Debt.svelte` is its frame,
  `hold/` the island that is held (`holdOf`), and `loan/`, `level/` and `card/` tell its story, one for each way a debt
  is drawn. `known.ts` is the one place that says whether a debt is over, whether its bill is paid, and whether it has a
  rate or a payment on record. `world/debts.ts` puts the pictures on MA-497's islands. The shapes the api sends are
  `#lib/wealth/debt-drawn.ts`; a height is never worked out here, and amounts hidden draw every loan at one height
  (`hide.ts`).
- **Search** (MA-502) is `components/search/`, one for Assets and Debts: `assets.ts` and `debts.ts` say what a page has,
  `words.ts` what people call it, `match.ts` what answers. Choosing a record opens its own page, on both pages.
  Choosing a type brings its island to the front on Assets with its records, and on Debts that kind's loans together,
  listed. The panel fits the room over the tab bar and the keyboard (`room.ts`), and members' names come from
  `/v1/members` (`people.ts`), since one person's view names nobody. The field is there whenever there is a record. It
  shows only the api's figures and adds none up. "Looked at lately" is record ids on the device, dropped at sign-out and
  when someone signs in. ⌘K's palette is another thing.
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
   it holds Assets and every asset's sheet but a pension's the same way, against `backend/tests/golden/assets/` (MA-217,
   `src/lib/stub/golden-assets.test.ts`, written again with `MP_WRITE_GOLDEN=1` on that file; a pension's own page is the
   api's alone, so the backend writes `backend/tests/golden/pensions/` and `components/records/pension-golden.test.ts`
   draws those files, MA-471; Home's page is too, `backend/tests/golden/home-page/`, drawn by
   `components/home/month/home-golden.test.ts`, MA-477), and Debts and every
   debt's sheet against `backend/tests/golden/debts/` (MA-447, `src/lib/stub/golden-debts.test.ts`, the same way), but for
   `drawn`, which is the api's alone: the backend writes `backend/tests/golden/debt-drawn/`, hard cases included, and the
   tests beside `components/debts/` draw those files (MA-496);
7. the build, which must emit the CSP and the service worker, and carry no stub sign-in: the gate fails on
   `/v1/auth/local`, `auth/local`, `mp_local_session`, `StubSession` or `mp.session` in the build, counting with `grep -c` after it
   reads a known string, and `scripts/web_gates_selftest.sh` plants each to prove it bites (MA-185, lesson 49);
   and the release must take every file of it: the gate runs `scripts/release.py web-check` on the build, so a new kind of
   file gets its type in `CONTENT_TYPES` in the change that brings it (MA-461);
8. `pnpm audit` at high.

Playwright runs on the laptop, by `crew:qa-web`, when Arun asks (MA-304). axe and Argos run only in `qa-web.yml` on GitHub, started by hand, never on the laptop (MA-362, `.claude/rules/testing.md`).

Needs Node 24 or later with corepack (on Node 25 and later, `brew install corepack` first). Run locally:
`corepack pnpm@12.16.1 --dir web dev`, with the local stack running (`scripts/local/README.md`): Vite proxies `/v1` to it on
port 8787, or to `MYPAISA_API_PROXY`, so the api is same-origin and there is no CORS. Stub mode serves
`http://localhost:5173`; the owner's Cognito mode serves `https://local.dashboard-dev.mypaisapp.com` over HTTPS, which
`vite.config.ts` turns on only when `MYPAISA_DEV_HOST` and its certificate paths are set (auth-design §6.3). Vite listens
on `MYPAISA_DEV_PORT` (8443 by default), and a pf rule forwards 443 to it, since macOS gives no ordinary process port 443
on 127.0.0.1 (MA-425, auth-design §10 E).

The laptop has two sign-in modes (auth-design §6.1): stub mode (`scripts/local/stack.sh up`, household-v5 only), the one way in for agents, tests and QA, where `POST /v1/auth/local` in `scripts/local/app.py` makes a real session for a household-v5 member; and Cognito mode (`stack.sh up --cognito`, or `--owner` on the owner's database), the owner's alone, with no stub route. QA and e2e sign in through stub mode on household-v5 only, never on the owner's database.

**Who is signed in (MA-75, MA-185; auth-design §8.2).** The session is the api's: TanStack Query's `members` query
(`GET /v1/members`, MA-412), in `#lib/auth/session.ts`. Success means signed in; a 401 means signed out, and
`#lib/auth/guard.ts` sends it to `/sign-in`. The api sets the session cookie, HttpOnly, so the app never reads or holds a
token, and every fetch is `credentials: "same-origin"`. A 401 `session_ended` from any call clears the query cache, the
correction outbox, the chat outbox and what the search looked at lately (MA-502), and goes to `/sign-in` with the ended state; a 403 `paused` goes to the paused
page (`#lib/api/client.ts`). Sign out calls `POST /v1/auth/sign-out`, then clears the same four (`#lib/auth/signout.ts`).
There is no stub session, no `?as=` and no `?stub=` sign-in switch, and the sign-in page has no `?state=` review switch:
its states come from the api's codes and are proved in Vitest. The app has no button for stub mode; Playwright's
fixture (`web/e2e/fixtures`) signs in through `POST /v1/auth/local`.

**Google's button, the CSP and passkeys (MA-185, MA-426; auth-design §3.1, §8.4).** MyPaisa's own Google button sends
the browser to Google's sign-in page and back to `/auth/google`, which hands the ID token to the page in memory; no
Google script, frame or style is on the page, and the CSP names no Google host (Arun, 14 Dec 2026, MA-426: "Our button,
redirect"). The button is the passkey button's twin, a real `<button>` in `Ways.svelte` (`TestIDs.signInGoogle` stays on
it), `aria-busy` while busy and never `disabled`. A press fetches the api's nonce (`#lib/auth/client.ts`), writes one
`sessionStorage` entry, `mp.google-return` (`{v: 1, state, purpose, back, claim?, at}`; never a key or text the web
gate's stub canary refuses), and goes to `https://accounts.google.com/o/oauth2/v2/auth` with `response_type=id_token`,
the nonce, the `state` and, on a claim, `login_hint`; the claim token never goes into Google's address
(`#lib/auth/google.ts`). Since MA-435, `web/src/app.html` paints the hand-off's curtain and a first-party head script,
`web/static/curtain.js`, runs before the route's first act; curtain.js reads only `location.pathname` (held by the
`curtain.test.ts` cases that give it a `location` which throws on any other key); then the route clears the fragment
with `history.replaceState` before anything else of its own. The route then reads and deletes the entry, refuses a
missing, broken or 10-minute-old entry or a `state` that is not the entry's, takes `#error=` as a cancel, and hands the
token over in memory, taken once by `takeGoogleReturn()`; `back` is followed only when it is a path with exactly one
leading `/`. `vite.config.ts`'s CSP is held by `#lib/auth/csp.test.ts` and by the web gate's `style-src` check, which
allows no host; going to Google is a top-level navigation, which the CSP does not govern. Google Identity Services, its
script, frames and stylesheet, and its button with a "Sign in as" line naming the account went with MA-426. Fonts stay
self-hosted (MA-340). The Google client needs the authorised redirect URI `<origin>/auth/google` (auth-design §10 C).
Passkeys go through `@simplewebauthn/browser` (`#lib/auth/passkey.ts`); a browser without WebAuthn hides the passkey
button, with no error. The service worker never caches a cross-origin request.

**Where Home's, Assets' and Debts' figures come from (MA-388, MA-217, MA-411, MA-185, MA-447).** Every finished screen loads from the
database (Arun, 11 Dec 2026: "in future everything should load from DB for the screens completed"). Home and Assets
read only the api (`#lib/api/wealth-api.ts`), for the member signed in, in `pnpm dev`, a preview and a build alike: Home's
page in one document (`GET /v1/home`, MA-477; `components/home/house/`, MA-504, where `components/home/month/`'s one `HomeChoice` holds the picked month and
part for the picture and every card), the overview other pages and the chat read, the day's rates, the Assets page and one
asset's sheet (`GET /v1/assets`, `GET /v1/assets/{record_id}`), each XIRR with its method chip and working as the api composes them.
Home's five cards the api does not compose yet (`due`, MA-205; `cash-flow`, `moved` and `saving`, MA-95; `invested-owed`,
MA-359) are on no page now, never stub figures beside real ones: the page draws only `GET /v1/home`, the old cards are drawn
by `HomeEmpty.svelte` alone, for a household with no records, and the story that lands one adds it to
`components/home/house/` (and `month/`'s cards, which stand in for it when the picture cannot be fetched). Assets hides nothing, since it reads only the api and has no
Portfolio card (Arun, 14 Dec 2026, MA-185 round 2: "Nothing to hide"). Debts and one debt's sheet read the api too
since MA-447 (`GET /v1/debts`, `GET /v1/debts/{record_id}`), and are shown to everyone, viewers included (Arun, 20 Dec
2026). Every page with no backend yet reads the stub through `#lib/api/wealth-composite.ts` until its own backend story
moves it (Arun, 11 Dec 2026). A story that finishes a screen's backend moves that screen's reads to the api in the same change. A viewer's
Assets come masked (`masked: true`, MA-396), and the page and the open record hold amounts hidden before they are drawn
(`hideWhileMasked` in `components/records/masked.svelte.ts`), as Home does. A correction's Save on Assets
and Debts (Home corrects nothing since MA-477: a row opens its record) goes to the api since MA-459
(`PATCH /v1/records/{record_id}`, `docs/backend/investments-design.md` §9.2 and
§9.3): one id per Save, the same when that Save is sent again (`SaveId` in `components/correct/record-correcting.ts`);
one saved offline waits in the outbox and leaves it only on a 4xx other than 401 (`#lib/wealth/correct-outbox.ts`, whose
`refusalWords` says each refusal, never with an amount); a record's amounts take up to two places (the figure kind
`money`); and the saved line is written from the api's answer (`keptLine` in `#lib/wealth/edit.ts`), with no Open in
Audit while Audit reads the stub. A holding's units, an MIS's principal and a compounding deposit's terms keep their
pencil and say why they cannot save yet. The Projection's, Plans' and Budget's corrections still go to the stub. A
document the api masked for a viewer holds privacy
mode on while it is drawn (`components/shell/privacy.svelte.ts`). MA-185 retired the stub source for Home and Assets:
`pnpm dev:stub`, `pnpm dev:api`, `VITE_WEALTH_SOURCE`, `#lib/api/source-mode.ts`, `wealthSourceGuard` in
`vite.config.ts` and MA-414's `#lib/local/session.ts` are gone, and the web gate's no-stub check (step 7) replaces the
guard. The golden parity tests (step 6) stay until Arun retires them (lesson 41).

`pnpm dev:local` (MA-378) is the owner's alone: it lays his own figures from `../.local/household-local.json` (or
`MYPAISA_LOCAL_FIGURES`) over the pages still read from the stub, and those alone, through `local-figures.ts`, dev
server only, and every page's title reads "Local
figures · …"; a build, a preview, vitest and CI always get null, and the web gate's canary proves no build carries it.
No agent runs `dev:local`, and no agent reads anything under `.local/`.
No agent runs `stack.sh up|seed|reset --owner`, sets `MYPAISA_DB_VOLUME`, reads `.local/`, or works against the local stack while the owner's database is up; agents use household-v5 (`stack.sh up`) alone, and a `--owner` refusal is never worked around.

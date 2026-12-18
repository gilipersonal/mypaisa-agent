# MA-390: a splash, and never a blank page, an options round

Thu 10 Dec 2026.

## The request, in Arun's words

> "I need proper splash screens, 1. For login and logout (Logout should ask for a confirmation) 2. When loading, proper
> hydration effect loading animation should play 3. If I do hard refresh I need a proper splash (so that network loads
> are concealed)"

And, the same day:

> "I need proper loading effect across all screens, if network calls are made it should not show blank. Make it like
> modern applications are handled...."

## Today

A hard refresh shows a blank page, then the shell, then each card as its data arrives. Moving between pages can show an
empty card while its query runs. Sign out (the sidebar's foot from 1024 px, More below it) signs out at once with no
question (`web/src/lib/components/shell/AppShell.svelte`, `web/src/routes/more/+page.svelte`), and signing in cuts to
Home with a plain View Transition cross-fade (`web/src/routes/+layout.svelte`).

## Where it lives

- The round's page: `options.html` in this folder, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/9vzezyxcAPbEEKKZXrCTE4 (version 1796932270-8b08, 10 Dec 2026).
- The boards, each a new file; no existing board is changed:
  - `app-v1/Web v5 · Splash and loading 1a.dc.html`: option a, the mark opens the ledger (recommended).
  - `app-v1/Web v5 · Splash and loading 1b.dc.html`: option b, instant, from what we last saw.
  - `app-v1/Web v5 · Splash and loading 1c.dc.html`: option c, the curtain, then one reveal.
- `tokens.css`: the snapshot of `docs/design/ds-v1/tokens.css` on the day. The round changes no token; each option
  proposes a placeholder tint (below).
- Web app only: the iOS app waits for Arun's word (1 Dec 2026).

## The options

### a. The mark opens the ledger (recommended)

A splash drawn in `app.html` before any script: the mark draws in, "Getting your figures" after 1.5 s, and when the
shell and first data are ready the mark glides to the sidebar (a new slim brand row under 1024 px) while the cards rise
45 ms apart; at 6 s it gives way to the page with its placeholders. A first load shows each card in its own shape with
one slow warm sweep; a page seen before keeps its figures with a 3 px coral line (past 400 ms) and an Updating chip; a
failed refresh keeps the figures with their time and Try again. Sign out asks in a dialog (a sheet at 390, naming
unsent changes), then the mark returns with "Signed out".

- Best at: one idea everywhere; reuses the DS mark's own arrival; nothing kept in the browser.
- Gives up: a fast reload waits for the mark's landing (about 1.1 s, up to 0.7 s more than today).
- Proposes: `--mp-skel`, `--mp-skel-hero`, `--mp-skel-sheen`; keyframes `sk-sweep`, `pl-trickle`, `pl-end`, `fly-in`,
  `fly-out`, `fold-away`; the brand row under 1024 px.

### b. Instant, from what we last saw

After the first visit every page opens at once from figures kept on the device, dimmed with "As of 18:42", then updated
in place with only the changed digits rolling; the splash only when nothing is kept. One slim bar at the top for every
fetch. Sign out asks in a popover (a row opening in place at 390) and clears what was kept.

- Best at: the fastest reload; a slow or failed read still leaves a readable page with its time on it.
- Gives up: household figures and the chat kept in the browser, so encryption at rest (IndexedDB, a non-exportable
  AES-GCM key), wiping at sign-out and after 7 days, and MA-375 fixed and widened first.
- Proposes: `--mp-skel`, `--mp-skel-hero`; kept data expires after 7 days; the dim only past 5 minutes old.

### c. The curtain, then one reveal

A navy curtain with the mark and a coral ring that fills as the shell, the session and the first data arrive (at most
4 s), then lifts and the page reveals in one cascade. Moving between pages holds the old page for 300 ms behind a route
line, then breathing placeholders, then the reveal. A refetch rolls only the moved figures under a coral wash. Sign out
asks on a sheet ("Sign out, Akash?"), and the curtain falls with "Signed out safely".

- Best at: one clean moment per load; a half-filled page is never seen.
- Gives up: at least 700 ms on every launch and a bold navy screen on every hard refresh; the most motion of the three.
- Proposes: `--mp-skel-fill`.

## What the build would touch

`web/src/app.html` (the first-paint splash), `web/src/routes/+layout.svelte` (the hand-off and the sign-in and sign-out
moments), `web/src/lib/components/shell/AppShell.svelte` and `web/src/routes/more/+page.svelte` (the sign-out question),
a shared loading component and its card shapes under `web/src/lib/components/`, `web/src/lib/styles/motion.css` and
`tokens.css` (with `docs/design/ds-v1/` and its copies), and each page's loading state.

## The pick

Arun picked **c, the curtain, then one reveal**, on Thu 10 Dec 2026, from the round's Artifact. The build follows
`app-v1/Web v5 · Splash and loading 1c.dc.html`, with its proposed placeholder token `--mp-skel-fill` added to
`ds-v1/tokens.css` and its copies.

## Round 2: the change between light and dark

Arun, the same day: "Also I need a good looking animation/transition effect for light/dark mode". Published as round 2
of the same Artifact (version 1796934384-436a, `#theme`). The boards, each a new file:

- `app-v1/Web v5 · Theme change 2a.dc.html`: the light spreads from your tap (recommended). The new theme grows as a
  circle from the tapped point, 520 ms, one View Transition; a system change, a browser with no View Transitions, and
  Reduce Motion (150 ms) cross-fade, the text turning over in the middle fifth.
- `app-v1/Web v5 · Theme change 2b.dc.html`: the curtain passes. A band of the new theme falls down the window in
  600 ms, in 1c's vocabulary, whoever made the change.
- `app-v1/Web v5 · Theme change 2c.dc.html`: dusk and dawn. The colours themselves move over 400 ms, the sun sets and
  the moon rises in the control; the same in every browser.

Arun picked **2a, the light spreads from your tap**, on Thu 10 Dec 2026. Built in
`web/src/lib/components/shell/theme-change.ts`, with System resolved to an explicit `.t-light` or `.t-dark` in
`appearance.ts` so a system change is one class change too. One difference from the board's build note: the cross-fade
moves the elements' own colours with CSS transitions under `html.theme-fading` rather than registering every colour
token with `@property`; it looks the same and changes no token file.

## Superseded in part (MA-432, MA-435)

Arun picked MA-432's A on 17 Dec 2026, and it superseded 1c's sign-out and sign-in frames. Arun picked MA-435's 1c and
2a the same day (`docs/design/reviews/MA-435/decision.md`): `app-v1/Web v5 · Splash in motion 2a.dc.html` supersedes
1c's hard-refresh frames, `Browser · Hard refresh on Home, the whole launch, live · Light`,
`Browser · Hard refresh on Home, phone, live · Dark`, `Browser · Hard refresh, 0.3 s, the shell is in · Light`,
`Browser · Hard refresh, 1.3 s, reading Home · Light`, `Browser · Hard refresh, 1.3 s, at 320 · Light`,
`Browser · Hard refresh, 2.3 s, the curtain lifting · Light`, `Browser · Hard refresh, 2.8 s, one reveal · Light`,
`Browser · Hard refresh, 4 s and What we owe still reading · Light`, the four
`Browser · Hard refresh, phone, 0.3 s · Dark`, `Browser · Hard refresh, phone, 1.3 s · Dark`,
`Browser · Hard refresh, phone, 2.3 s · Dark` and `Browser · Hard refresh, phone, 2.8 s · Dark` and `Browser · Hard refresh under Reduce Motion, live · Light`.
`Browser · Hard refresh, offline, phone · Dark` stays, since 2a draws no offline frame, and so do the frames for moving
between pages, refetches, each page opening, the chat and the theme change (2a). A page with no navy hero still lifts
as this 1c does on a refresh (MA-435, settled 18 Dec 2026). The "Home to Assets, 1.6 s, the reveal" frames show What we own
part way through its count-up (£512,330), drawn so; the live frames show £691,694, the sum of its parts. MA-437,
filed on 18 Dec 2026 on a misreading, was retired by Arun on 18 Dec 2026 (MA-435 review round 2, R2-b1).

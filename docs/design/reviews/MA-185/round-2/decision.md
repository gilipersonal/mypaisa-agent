# MA-185 round 2: the real sign-in states, as an options round

An options round. Mon 14 Dec 2026. **Not picked yet.** Round 1 (`../decision.md`) picked the door, 1b The navy door
(25 Nov 2026). This round draws what real sign-in adds to it: the states in docs/backend/auth-design.md §3.8 and §8.3
and MA-185's `undrawn` list, the claim page of MA-416, Home's hidden cards for MA-417 (OQ-6), and Sign out everywhere
(MA-172, auth-design §8.4).

## Where it lives

- The round's page: `options.html`, to be published as a private Claude Artifact with root `docs/design`. Link: https://claude.ai/artifact/EkBfFQpBa2CFy2xyWVczzK
  (private, published 14 Dec 2026, version 1797268419-7d46). Its script holds every board path and picture path as a table, twice (at the
  root of `docs/design`, and in this folder on a static server); nothing is read back from the page.
- The boards, in `docs/design/app-v1/`:
  - `Web v4 · Real sign-in states.dc.html` (new): sections a to f, items 1 to 7. Drawn from round 1's board (its 1b and
    1c styles), on DS v1 tokens. `?embed=a` (to `f`) shows one section, `?theme=dark` draws the canvas in dark.
  - `Web v5 · Sign out everywhere.dc.html` (new): s1 and s2, on MA-390 1c's styles and its two sign-out frames.
  - `Web v4 · Home charts.dc.html`: a new block, 7 · Home while five cards wait for their backend (item 8).
  - `Web v4 · Login, invite and responsive.dc.html` and `Web v4 · Shell and chat.dc.html`: the settled items 6 and 7
    (notes; the join frames' address bars now read `/join`). No board renamed or removed.
- What the publish needs beside the page: the three app-v1 boards above, `app-v1/support.js`, `app-v1/tokens.css`,
  `app-v1/motion.css`, `app-v1/motion.js`, `ds-v1/lucide.js` (Home charts loads it), the fonts `ds-v1/fonts.css` and
  its woff2 files if the boards ask for them, and `reviews/MA-185/round-2/comps/*.jpg`.
- `current/`: the picked boards as they stood before this round (sign-in, isn't linked, the join page, the used link,
  the sign-out question at 1440 and 390, Home charts at rest) and the built Home on stub data at 1440.
- `comps/`: the built web app (stub data, household-v5) at 1440 and 390, light and dark, with Home's five cards taken
  out in the browser, as item 8 would show it.
- No token added or changed, so no `tokens.css` snapshot is needed beyond round 1's.

## The options, by item (recommended first)

| Item | Options | Recommended, and why |
| --- | --- | --- |
| 1 · A passkey this device does not hold (401 not_linked) | **a1** said in the heading; **a2** a line above the buttons | a1: one pattern for every way in MyPaisa does not know, as the picked isn't-linked page; heard first by a screen reader |
| 2 · Signed out while open (401 session_ended) | **b1** back to the door, "You've been signed out", then back to the page; **b2** a sheet over the page, its figures as bones | b1: nothing of the app draws without a session; b2 needs the signed-out shell Arun turned down in round 1 and changes auth-design §8.2 |
| 3 · The claim page (MA-416) | **c1** the invite's twin, "Sign in as Asha"; **c2** "Is this you?" with the name and the masked Google address | c1: claim and invite read as one family; c2 puts part of an email on the page |
| 4 · The claim refused (409 already_linked) | one drawing; plus the wrong Google account (the email guard), one drawing | only the owner can mend it (a new link), so no Google button; Sign in for someone already in |
| 5 · Expired links | one drawing each: the invite expired, a claim expired, used, or not known (404) | the used page's own shape, with the time it ended |
| 6 · Apple hidden until MA-162 (OQ-4) | settled; one drawing: Google and a passkey, the words that change | notes on the picked boards; their Apple frames stay for MA-419 |
| 7 · /join#t=<token> | settled; one drawing; the picked join frames now show `/join` in the bar | the page drops the fragment as it loads |
| 8 · Home's five cards hidden (OQ-6) | one drawing: hidden, the rest close up (composeOverview's rule) | Assets hides nothing (see below) |
| Sign out everywhere on the sheet | **s1** "Sign out everywhere instead" under the buttons; **s2** choose where in the sheet; a third, leave it on You only, described, not drawn | s1: this browser stays one tap; everywhere is found where people sign out |

The exact board names are in each file; every name is unique and under 100 characters, as plan-sync reads them.

## Owner's words that hold here

- MA-185 1b (25 Nov 2026): "For login, I want Navy door option." Round 1's four defaults stand ("Keep all four").
- OQ-4, OQ-6, OQ-16 and the rest of auth-design §14 (13 Dec 2026): "Accept all".
- MA-172 (14 Dec 2026): a member leaves the household from You behind the second check. Not on these sheets.

## For Arun to settle with the pick

1. The api's answer for the wrong Google account on a claim is not in auth-design §3.8 (a name such as 403
   claim_email is needed for the page to tell it from already_linked).
2. A member whose only way in is Apple cannot sign in on the web until MA-419. In talk-v5 both members have Google.
3. "Assets' Portfolio card" (OQ-6): the Assets page has no stubbed card (it reads only the api); the only Portfolio
   card is the chat's (MA-36), read from the stub. What the chat does when asked for the Portfolio while it is hidden is
   not drawn here.

## Not drawn, not checked

- Keyboard focus (the DS ring), 1920 wide, the installed app's own window; Reduce Motion beyond `?static=1`.
- Contrast and 25% brightness are QA on the built code (MA-304), not checked here.
- Assets 1a was not changed (nothing hides there); the Home comps use household-v5's figures, the door uses talk-v5's,
  and the sign-out sheet keeps MA-390's Akash.

## The pick

(To be recorded when Arun picks, with his words and the date, then carried: picked frames stay in the round's files as
the spec, the trace's MA-185 and MA-416 rows list them, and `undrawn` items are cleared with `Drawn:` notes.)

## Arun's pick (14 Dec 2026)

- "a1, b1, c1, s1 (Recommended)": a passkey not held is said in the heading (a1); signed out while open goes back to
  the door with "You've been signed out", then back to the page (b1); the claim page is the invite page's twin (c1);
  "Sign out everywhere instead" sits under the sign-out sheet's buttons (s1). The one-drawing items are taken as drawn.
- "Nothing to hide (Recommended)": Assets hides nothing; the chat's Portfolio card (MA-36) stays with the chat's own
  backend.
- "403 claim_wrong_account (Recommended)": a Google account whose verified email is not the claim's gets its own
  answer, and the claim stays unused.

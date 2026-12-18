# MA-432: the sign-out sheet in dark mode, and the curtain at sign-in and sign-out

## The request

Arun, 17 Dec 2026, from a screenshot of dashboard-dev in dark mode (`current/arun-dark-signout-dev.webp`):
"The visiility of this logout popup in dark mode does not look good...", and "Also when login and logout curtain is
shown, I need better animation effect on it". He started the round without plan-sync's start check ("Start, skip
plan-sync").

What is wrong today: the sheet's scrim (`.so-dim`, `web/src/lib/styles/loading.css`) is a 45% near-black wash that
barely dims a dark page, and the sheet uses `--mp-surface`, the cards' own colour, with no edge, so nothing lifts it;
its inner "This browser forgets" box and the "Sign out everywhere instead" section are low-contrast. The curtain is
MA-390's pick 1c (`web/src/lib/components/shell/curtain.ts`): a navy cover with the mark's ring, lifting in 560 ms and
falling in 440 ms. The picked boards it starts from: `app-v1/Web v5 · Splash and loading 1c.dc.html` and
`app-v1/Web v5 · Sign out everywhere.dc.html` (the five captures in `current/`).

## The round

Artifact: https://claude.ai/artifact/GQrVDQRZ7a1NbBcNk41kfk (private; the host page is `options.html`).

Each option is one board in `app-v1/`, with eight frames: the sheet at desktop and 390 in dark and light, the curtain
falling at sign-out and lifting at sign-in (live, replayable), and the curtain under Reduce Motion.

| Option | Board | The sheet | The curtain |
| --- | --- | --- | --- |
| **A, recommended** | `Web v5 · Sign out and the curtain A.dc.html` | The raised menu paper (`--mp-raised`, its line and shadow, from MA-413) over a 72% dim with a 6 px blur; the inner box recessed; Sign out everywhere a full row with a chevron | The mark leads: the curtain rises on a soft spring and the ring drains at sign-out; the mark travels into the ring, fills, bounces once and the curtain lifts as Home cascades at sign-in |
| B | `Web v5 · Sign out and the curtain B.dc.html` | A frosted scrim (16 px blur, 58% dim), the raised paper with an edge and a coral rule; the list as plain rows; Sign out everywhere an outline button | An iris: the navy closes onto the mark at sign-out and opens out from it at sign-in |
| C | `Web v5 · Sign out and the curtain C.dc.html` | Warm ledger paper, light in both themes, over a 66% dim; a tinted band for the list; Sign out everywhere a link | A sweep led by a coral line, down at sign-out and up at sign-in |

Why A is recommended: it fixes dark mode with a layer the design system already has, so any later sheet can reuse
it, and it tells one story with the mark at both ends. What it costs: about a second more motion on a fast sign-in
(about 3.6 s against 2.5 s), and the navy holds a beat longer at sign-out.

B gives up paint time on slow phones (the blur) and needs `@property` for the iris; its phone buttons sit side by side
where s1 stacks them. C puts a bright surface in a dark theme, the only one, so other confirming sheets would have to
follow it.

Proposed tokens, each only in its board's own style until the pick: A `--mp-scrim`, `--mp-scrim-blur`,
`--mp-sunk-line`, `--mo-spring-soft`; B `--mp-scrim-frost`, `--mp-scrim-blur`, `--mp-iris-rim`; C `--mp-paper`,
`--mp-paper-band`, `--mp-paper-line`, `--mp-scrim-sheet`, `--mo-sweep`. A colour token picked goes into
`ds-v1/tokens.css` and its copies, and through `scripts/ios_tokens.py` for the iOS assets.

## What the build would touch

`web/src/lib/components/shell/SignOutSheet.svelte`, `web/src/lib/styles/loading.css`,
`web/src/lib/components/shell/curtain.ts` and its tests, `web/src/app.html`, and the picked tokens in `ds-v1/` and
its copies. The picked board replaces the sign-out and sign-in frames of 1c and s1 as the spec (rule 4).

## Found while drawing

- In the picked s1 board the canvas's `.st` class collides with `.sobtns.st`, so the phone's stacked buttons draw
  inside a dark box (visible in `current/browser-sign-out-everywhere-the-question-s1-phone-dark.png`). The built app
  uses `.so-foot` and is not affected.
- Not drawn in any option: sign-out failing offline, a 320 px sheet with long content, and s1's second question on
  the new surface. The pick gets these before the build.

## The pick

**A**, picked by Arun on 17 Dec 2026: "A, as drawn". Its board, `app-v1/Web v5 · Sign out and the curtain A.dc.html`,
is the spec for the sheet and the curtain from now on; the sign-out and sign-in frames of 1c and s1 are superseded by
it, their other frames stay. Before the build the board gets its remaining states: s1's second question on the new
surface, the sheet at 320 px, and signing out when the api cannot be reached. A's proposed tokens move into
`ds-v1/tokens.css` and `motion.css` and their copies.

## Settled at the build

Two calls the build made in the owner's place, settled by Arun on 17 Dec 2026 ("Yes, merge after", to "Settle the two
calls as I recommend"):

- **No "Checking it's you" after a sign-in.** Google or the passkey has just checked, so the curtain says "Opening
  MyPaisa", then "Reading Home's figures", then the welcome. Board A's signing-in frames were changed to match.
- **The sign-out that never reached the api is said on the sign-in page,** as drawn: "Signing out didn't reach MyPaisa.
  This browser has cleared what it kept; sign out again once MyPaisa answers." under MyPaisa's no-answer notice (or the
  offline one), once. Built in `web/src/lib/auth/signout.ts` and `SignInPage.svelte`.

Still open, on MA-432: whether a failed sign-out should retry on its own.

## Superseded in part (MA-435)

Arun picked MA-435's 1c and 2a on 17 Dec 2026 (`docs/design/reviews/MA-435/decision.md`). In a3, signing in
(`Browser · Signing in, the curtain lifts, A, live · Dark` and `Browser · Signing in, the curtain lifts, A, phone, live · Light`),
the lift is superseded by 2a's, the navy gathering into Home's hero and the mark flying to the sidebar's mark (on a page
with no navy hero, as MA-390's 1c does), and, for a Google sign-in, a3's opening is superseded by 1c's hand-off; a3's
opening stays for a passkey, A's welcome stays, and every other frame of A (a1, a2, a4, a5, a6) stays.

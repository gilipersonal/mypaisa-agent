# MA-435: the wait while Google signs in, and the splash on a hard refresh, in motion

## The request

Arun, 17 Dec 2026: "During google sign in, it Singing in ... I need better animation for that....", and "Also for the
splash screen on force reload I need better motion graphics animation effect.. show me options". The story was not
checked against Jira and Confluence before it started (plan-sync's start check was not asked); plan-sync ran at the
end, on Arun's yes of 18 Dec 2026.

What is there today:

- While Google signs a member in, the pressed button only changes its words to "Signing in…"
  (`web/src/lib/components/auth/Ways.svelte`). Nothing moves through either wait: before Google's page (the api's
  nonce), and back from it while the api checks Google's token, until MA-432's curtain falls.
- A hard refresh shows MA-390's pick 1c: the navy curtain `web/src/app.html` paints before any script, the mark, and a
  coral ring that fills in three steps; `web/src/lib/components/shell/curtain.ts` lifts it once the first figures are
  in (at most 4 s). MA-432's option A, picked the same day, gave that curtain its sign-in and sign-out motion.

The captures in `current/`: the picked sign-in page (`Web v4 · Real sign-in states`), today's splash at 350 ms and
1.1 s (`Web v5 · Splash and loading 1c`), and A's curtain at sign-in.

## The round

Artifact: https://claude.ai/artifact/RUtsRw8uSxpbCarfujUC14 (private; the host page is `options.html`).

Two choices, made separately. Each option is one board in `app-v1/`, with live, replayable frames at desktop and 390 in
light and dark, and still frames under Reduce Motion.

### The wait while Google signs in

| Option | Board | The motion |
| --- | --- | --- |
| **1c, recommended** | `Web v5 · Signing in with Google 1c.dc.html` | The hand-off: A's curtain comes over at the press; the mark's coral dot runs along a dotted line to Google's G and, back from Google, home again while MyPaisa checks; then A's welcome and lift |
| 1b | `Web v5 · Signing in with Google 1b.dc.html` | The navy half of the sign-in page leads: its mark laps its ring with one status line per step, then the navy half spreads across the window and becomes the curtain |
| 1a | `Web v5 · Signing in with Google 1a.dc.html` | The pressed button's outline traces round it as the progress of the round trip; A's curtain unchanged |

Every option: past 4 s the wait settles into one slow breath every 2.4 s and says once "Taking longer than usual.
Google has said yes; MyPaisa carries on by itself."; a refusal stops the motion, then shows "That Google account isn't
linked to MyPaisa" with both ways live; Google's page is a plate, and the words say MyPaisa never sees the password.

Why 1c: the return from Google is the longest wait (0.5 to 2 s or more), and today it reads as navy, then the sign-in
page with "Signing in…", then navy again; 1c is the only option where the return lands on a curtain that stays down.
It costs the most to build (a third curtain mode, the hand-off painted on `/auth/google`), and the page goes navy
before Google's page arrives, so a cancel, a failed nonce or Back must lift it again.

### The splash on a hard refresh

| Option | Board | The motion |
| --- | --- | --- |
| **2c, recommended** | `Web v5 · Splash in motion 2c.dc.html` | One lap: the coral dot laps the coin once as the progress, comes home with one bounce, then the camera zooms through the coin onto the page (640 ms) |
| 2a | `Web v5 · Splash in motion 2a.dc.html` | The mark draws itself, then the navy shrinks into Home's hero card and the mark flies to the sidebar's mark |
| 2b | `Web v5 · Splash in motion 2b.dc.html` | The ledger: ruled lines, a coral margin and a total rule as progress; the curtain parts along the double rule |

Each splash board also draws a fast load, the 4 s cap with a card still reading, a reload on Assets, Reduce Motion, and
the PWA opened from the home screen.

Why 2c: the most motion-graphic moment while using only the mark; a lap has a natural end, so it cannot loop; it lands
on any page with nothing to measure; about 1.5 KB of CSS driven by the three steps `app.html` already has. It costs a
clip-path circle over the window for 640 ms, and the separate ring goes, so A's sign-in and sign-out frames are
redrawn with the lap (2b also removes the ring; 2a changes only A's sign-in lift).

Together, 1c and 2c make the dot the progress everywhere: it travels to Google and back at sign-in and laps the coin on
a reload, and both end in the same zoom.

Proposed tokens, each only in its board's own style until the pick: `--mo-breath` (2400 ms, every 1x option); 2b
`--mp-rule-hero` and `--mp-margin-hero`. 2a and 2c add none.

## What the build would touch

`web/src/lib/components/auth/Ways.svelte`, `SignInPage.svelte` and `Door.svelte` (1b), `web/src/app.html`,
`web/src/lib/components/shell/curtain.ts` and its tests, `web/src/routes/+layout.svelte`, `web/src/lib/styles/loading.css`,
`web/static/manifest.webmanifest` (a navy `background_color`, so the home-screen launch does not flash cream), and a
picked token in `ds-v1/motion.css` and its copies. The picked boards replace the frames of 1c (MA-390) and A (MA-432)
they redraw.

## Found while drawing

- `Web v5 · Splash and loading 1c.dc.html`: its "Home to Assets, 1.6 s, the reveal" frames show What we own as £512,330.
  **Not a fault:** the board's own caption says What we own counts up there; the live frames show £691,694, the sum of
  its parts. MA-437, filed on 18 Dec 2026 on this misreading, was retired by Arun on 18 Dec 2026 (review round 2, R2-b1).
- `Web v5 · Sign out and the curtain A.dc.html`: a3's caption says the navy spreads from the left half, but it animates a
  260 ms fade; its phone frame hardcodes the mark's travel scale (0.645, measured 0.774). **Filed** as MA-439
  (review round 2, R2-c2): for a Google sign-in a3's opening is superseded by 1c's hand-off, but it stays for a
  passkey, so the caption and the scale still stand on board A until MA-439.
- `web/src/routes/+layout.svelte` puts "Checking it's you" on the painted curtain for a door route, which covers the
  return from Google, against A's settled call of no "Checking it's you" after a sign-in. **Resolved** at the build:
  the curtain says "Opening MyPaisa", then "Reading Home's figures", with no "Checking it's you" (settled 18 Dec 2026,
  below).
- `curtain.ts` counts its 4 s cap from `afterNavigate`, not from the first paint, so a real cap can land near 4.5 s.
  **Resolved** at the build: the cap now counts from the first paint, which `web/static/curtain.js` marks.
- The splash curtain in `app.html` draws the compact coin with no orbit, where `docs/mark.svg` has one; every splash
  option adds the orbit. **Resolved** at the build: the orbit is added to `app.html`'s mark.

## The pick

**1c** for the Google wait and **2a** for the splash, picked by Arun on 17 Dec 2026 (one answer each, in the round's
question). Their boards, `app-v1/Web v5 · Signing in with Google 1c.dc.html` and
`app-v1/Web v5 · Splash in motion 2a.dc.html`, are the spec from now on. They supersede the hard-refresh frames of
`Web v5 · Splash and loading 1c` (MA-390), all but `Browser · Hard refresh, offline, phone · Dark`, and the sign-in
lift of `Web v5 · Sign out and the curtain A` (MA-432) with, for a Google sign-in, a3's opening, which 1c's hand-off
replaces; a3's opening stays for a passkey, A's welcome stays, and every other frame of both stays. MA-390's and
MA-432's decision records and trace rows name the frames.

How the two meet: 1c's return from Google ends in A's welcome, and the lift after it becomes 2a's, the navy shrinking
into Home's hero card and the mark flying to the sidebar's mark (or the curtain lifting as MA-390's 1c does on a page with
no navy hero). 2a adds no token; 1c adds `--mo-breath` (2400 ms), which goes into `ds-v1/motion.css` and its copies.

States the build carries that the boards name but do not draw frame by frame: a cancel at Google's page, a nonce that
fails, and the browser's Back button from Google's page each lift 1c's early curtain back onto the sign-in page as it
was.

## Settled at the build

The build differed from board 2a in three places. Arun settled all three as built on 18 Dec 2026 ("Yes", to "Settle
the build's calls as built, then sync, scan, raise the PR and merge?"), and board 2a was changed to match:

- **A page with no navy hero** (the chat, Audit, Activity) lifts as MA-390's 1c does on a refresh, the whole navy rising like a
  blind in 560 ms, at every width; the board had gathered it into the sidebar mark's coin.
- **The words on a refresh** are "Opening MyPaisa", then "Reading Home's figures", with no "Checking it's you" between
  them, as MA-432 already settled after a sign-in.
- **The hero's figure counts up from the lift**, not 560 ms after it.

Two smaller differences the build carries and the boards do not draw frame by frame: under Reduce Motion the return
from Google draws the dot half-way from the first paint, and the passkey offer after a first Google sign-in gets the
hand-off's fade.

## Calls made after the pick, settled as built (18 Dec 2026)

The security fixes and the build made these calls in the owner's place after the pick. They were put to Arun on
18 Dec 2026, and he settled every one as built ("Yes", to "Should I settle both calls as built, publish the 27 pages,
run round 2 on round 1's fixes and merge if it's clean, or merge now with no further review?"). The claim page's
hand-off is 1c's picture on the claim page: the same curtain, the dot to Google's G and back, then the claim's own
outcomes.

- **Board 1c's words.** "MyPaisa is checking Google's answer." for the first 0 to 0.7 s; "Google has said yes" only
  after a checked return; and, when no return was checked, the slow line "Taking longer than usual. MyPaisa carries on
  by itself." Board 1c was changed to match.
- **The press put back while the browser is still going:** after 15 s with no `pagehide`, on Stop or Esc, when the page
  is shown again, and at the 35 s cap.
- **Under Reduce Motion** the return's dot is drawn half-way from the first paint.
- **The passkey offer** after a first Google sign-in gets the hand-off's fade.
- **The claim page's hand-off.** The claim page's Continue with Google now hands off on 1c's curtain, and no board draws
  the claim page's hand-off. MA-416 owns the claim page.

Left to MA-436: focus after a put-back hand-off returns to the pressed button.

## Settled in round 2 (18 Dec 2026)

- **The slow press** (R2-f4): after the press the curtain rests from about 1.5 s, the dot at Google's G, and on a slow
  line stays still until Google's page arrives or the page is put back at 15 s. Arun kept it as built ("Yes" to
  "Shall I retire MA-437, keep the slow press still, ..."); no slow-press frame is drawn.
- **MA-437** was retired by Arun the same day: filed on a misreading of the 1.6 s count-up still.

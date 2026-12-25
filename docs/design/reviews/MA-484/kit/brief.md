# One design option, as a real moving page (MA-483, MA-484)

You draw ONE option. Six designers work at the same time, one option each; the owner, Arun, then picks. The option is yours: make it
the best version of its own idea, not a safe middle one. Your option's idea is in your prompt.

## What Arun asked (25 Dec 2026)

- "for home page, assets and debts page. I want some more motion graphics interactiveness on them using Claude's latest skills and
  techniques. At the same time, maintain the UI UX experience."
- About the Paying out next card on Home: "when I click on them, it shows all the payouts at once. Not that sensible and contextual.
  Better it and give me some designs."
- "keep in mind both iOS, mobile and desktop screens in mind and visibility on mobile apps in low screen brightness like we did before"
- What he liked before: "extremely illustrative and interactive"; "a pop-up like thing with proper scroll effects"; calendar leaves
  that tear off and money that flies into the total. What he disliked: circles standing for money, things that look like checkboxes.

## Where you work

Folder: docs/design/reviews/MA-484/ (work only in this folder of the checkout you are given).
You own exactly these files, and write nothing else in the repo: `<option>.css`, `<option>.js`, `<option>-steps.json`, and what
`kit/build.py <option>` writes (`views/<option>-*.html`, `shots/<option>/`). Never edit `kit/`: if it needs a fix, say so in your report
and work round it in your own files. Never commit, push, or run git writes.

- `kit/pages/*.html` are the REAL app's pages, lifted with made-up figures (home, assets, debts; `near-*` is Home with five payouts on
  three days of one month, which the 1x options use). `kit/build.py` puts your css and js over them, for `desk` (1440x1000), `phone`
  (390x844, the browser) and `iphone` (402x874, inside the iPhone's own bars; its content is in the light DOM, the frame in a shadow
  root). Extra captured states are `<template data-state="...">`, read with `K.state(name)` (a kind opened, Owner, Member, a month picked).
- `kit/kit.js` gives you `K`: `K.play(node, keyframes, ms, options)` (every animation goes through it), `K.flip(keyed, change, ms)`,
  `K.roll(node, from, to, K.pounds, ms, delay)`, `K.later`, `K.stop()`, `K.reduced()`, `K.seen`, `K.scroller`, `K.data` (the page's
  document), `K.payouts` (what each payout's record holds), `K.onPlay(fn)` (register one: it puts the view back to rest and plays its
  arrival; the round's page calls it), `K.page`, `K.device`. Read kit.js and kit.css first; they are short.
- `kit/check.cjs <option> <option>-steps.json` checks your views and takes pictures. Its header says how. Write steps that play your main
  interactions, with `shot` and `contrast` DURING the motion and after it.
- The app's own tokens are already on the page (`--mp-*` colours, `--mp-*` type classes such as `mp-hl`, `mp-foot`, `mp-num-hero`). Use
  tokens only, never a new hex. Read `../../ds-v1/tokens.css` and `../../ds-v1/motion.css` once.

## The rules every option keeps

1. **The page stays the page.** Same layout, words, order and figures at rest as the lifted page, except the part your idea changes. No new
   cards, no decoration, no gradients, glows, particles, confetti, 3D spectacle, emoji or parallax.
2. **Every movement answers a touch, or shows where money came from or went.** Nothing loops. Nothing makes the reader wait: a figure is
   readable and a control works from the first frame; a tap answers inside 100 ms; routine moves take 180 to 350 ms, one main moment may take
   up to 800 ms. Any new tap interrupts cleanly (`K.stop()` leaves the page true).
3. **Transform and opacity** (and clip-path on small regions). No animating width, height, top, box-shadow or blur. 60 frames a second.
4. **Honest figures.** Any figure you show is on the page, in `K.data`, in `K.payouts`, or a plain sum of those. Never invent a projection,
   a growth rate or a forecast. Pieces that add up on screen must add up.
5. **Low brightness.** Text is at least 4.5:1, and 3:1 with the screen at 25%; large figures 3:1 and 2.4:1; a bar, a chart line or a focus
   ring 3:1, and 1.8:1 at 25%. This holds DURING motion for anything a member must read: do not dim what stays on the page to make a point;
   mark the chosen thing up instead (size, a ring, an outline, a tick, position). If something must step back, keep it at or above the
   limits (`--mp-ink-2` holds them, `--mp-ink-3` does not). Colour is never the only sign: add a shape, a word or a place.
6. **Phone, iPhone and laptop are each designed,** not squeezed. Targets 44 px or more, thumb reach on a phone, hover only as an extra on a
   laptop, nothing under the iPhone's tab bar (it covers the last 110 px) or island. A sheet on a phone comes from the bottom and can be
   dragged down; on a laptop the same thing is a pop-up beside what was pressed or in the middle.
7. **Keyboard and screen reader:** real buttons, `aria-expanded`/`aria-pressed`/`role="dialog"` as fits, focus moved in and back, Esc closes,
   visible focus ring. A live region says what changed in one short sentence.
8. **Reduce Motion** (`#calm` or the system setting): everything lands at once, the same information.
9. **Hide amounts** (the eye button is on the page; you need not wire it): no share, bar length or count you add may give away an amount
   that the page would hide. Say in your report how your option behaves then.
10. Words: plain British English, short, no em dashes, no jargon, no "tap here" essays. Every name and figure stays made up.
11. In your js: no `innerHTML` from the page, an attribute or the hash (build nodes with `createElement` and `textContent`, or clone); never the
    text `</script`; no libraries, no network.

## How to work

Load the skill `impeccable:impeccable` once if you want its motion guidance (Operate mode), and `micro-interaction` or `60fps-animation` if useful;
these rules win over any skill. Build fully, look at your pictures (desk, phone and iPhone, light and dark, rest, mid-motion and settled), fix
everything in one batch, look once more, stop. Give every node capture command a hard time limit:
`perl -e 'alarm shift; exec @ARGV' 170 node kit/check.cjs ...`. Never open the owner's own app or anything outside this folder; start no server
that stays up; leave nothing running. Never read `.local/` anywhere.

## Done means

`python3 kit/build.py <option>` then the check says `clean` (small targets that the page already had, listed without a fault, are not yours), and you
have looked at the pictures yourself.

## Report back (under 350 words)

1. In two plain sentences a non-designer would understand, what happens when you touch it, on the laptop and on the phone.
2. Best at / gives up, one line each.
3. The presses to show it off on each page (what to press, in order), so the round's page can tell Arun what to try.
4. What the real build would need: which parts of the app change, and any figure the server does not send today.
5. Hide amounts, Reduce Motion, and what the iPhone does differently.
6. Anything not finished or not verified.

# The six ideas, one per designer

Each designer got the brief above and its own idea below. Work stopped on 25 Dec 2026 before any option was drawn.

## 1a to 1c: pressing one payout (MA-483, Home's "Paying out next" card; five payouts on 12, 18 and 19 March)

- **1a, Turn the leaf over (recommended so far).** The payout pressed opens where it stands, and only that one. Its leaf turns over to say how
  long is left ("84 days"); the row unfolds into its story: put in, today, what it pays and when, on one small line of time; put in plus earned
  adds up to what it pays (`K.payouts`); whose it is. The others slide apart and stay readable. One open at a time: pressing another closes the
  first as the second opens. Two quiet actions: open the deposit's record, and "See Home on that day" (the captured state `at-march`). A shared
  day has one leaf and two rows: decide what the leaf opens (for example the two together, with their sum). FLIP or a clip, never an animated
  height; the page must not jump on a phone.
- **1b, Step forward.** The pressed payout's own small leaf grows, from exactly where it is, into a large calendar page in a pop-up: a bottom
  sheet that can be dragged down on a phone and the iPhone, a pop-up on a laptop. Under it: whose, where, what it pays, how it is made up, how
  long is left. A flick, the arrow buttons or the arrow keys go to the next payout and the leaf flips over like a calendar pad (the same day
  keeps the leaf still), the figures roll, and words say "3 of 5". Closing sends the leaf back to its place. Focus trapped, Esc closes.
- **1c, Watch it land.** Pressing a payout carries only its money to "Ready to spend" on the navy card, which rolls to the sum, said in words:
  "£197,766 + £1,360 = £199,126, on 18 March". A second press adds the next; pressing again takes it back; the card says "£3,810 from 2
  picked"; Clear puts everything back. Total wealth does not move. The row's arrow still opens the record. Say how it sits with the month line.
  On a phone the navy card is off the screen, so a slim docked bar shows the same figure and folds back into it.

## 2a to 2c: how the pages move (MA-484, Home, Assets and Debts, one idea on all three)

- **2a, Follow the money (recommended so far).** Every coloured part is a real piece: press it and it travels to where it is explained; press
  again and it returns; nothing cross-fades. Assets: a kind's part lifts and splits into its own records (captured `open-*`); Kind to Owner
  physically regroups (`owner`); Liquid, Fixed term and Locked gather their parts, only if the figures allow it. Debts: a loan's part, its row and
  its line answer together; Loan to Member regroups (`member`). Home: ours and owed, the kinds and the loans the same way. One gesture: lift,
  travel, settle, return. The pieces assemble once on first sight, under 700 ms, figures readable from the start. On a phone, short and vertical.
- **2b, Slide through time.** One slider, the same on all three pages, moves them through dates already agreed. Debts: loans shrink, roll down and
  are marked Clear at their month. Assets: deposits reach their day and move from Fixed term to Liquid now; homes, pensions and investments stay
  "kept at today's value", never projected. Home: the line it has, with marks and names where something happens. Steps to the next event, Today to
  come back, arrow keys by month, Page Up and Page Down by event; docked above the tab bar on a phone while in use.
- **2c, It answers your finger.** Nothing moves by itself. A finger or the mouse along any bar or line swells the part under it and names it, with a
  readout that follows. Hold a row to peek at a preview made from what the page holds (Space, or resting the mouse, does the same); a short press
  does what it does today. The big total rolls into the next currency; only changed digits roll; the segmented thumb can be dragged. Holds must be
  discoverable without a lecture and must not fight scrolling, text selection or the system's own long press; on the iPhone, the context-menu preview.

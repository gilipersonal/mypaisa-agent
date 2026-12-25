# MA-483 and MA-484: a tapped payout, and how the pages move

## The request

Arun, 25 Dec 2026: "for home page, assets and debts page. I want some more motion graphics interactiveness on them using
Claude's latest skills and techniques. At the same time, maintain the UI UX experience. You have the best skills. Use them as the
payout on a home screen. It's okay, but when I click on them, it shows all the payouts at once. Not that sensible and
contextual. Better it and give me some designs." And, the same day: "keep in mind both iOS, mobile and desktop screens in mind
and visibility on mobile apps in low screen brightness like we did before".

## What was wrong

- **A tapped payout.** A calendar leaf takes Home to its month (MA-477, MA-481). When every payout listed falls in one month, one
  press tears every leaf, so the answer is about the month and never about the payout pressed.
- **The pages.** Home, Assets and Debts arrive and then mostly change colour or filter. Little shows where money sits, where it
  came from or where it goes.

## How the options are drawn

Each option is the real page, lifted from the running web app with made-up names and figures (`kit/capture.cjs`), with the
option's own css and js over it (`kit/build.py`): on a laptop (1440), in a phone's browser (390) and inside the iPhone (402), in light
and dark. `kit/check.cjs` plays each one and refuses text under the limits of MA-181, at full brightness and at 25%, at rest and
while it moves. No gate runs on boards (MA-303); this is the round's own check, because Arun asked for low brightness.

## The options

Shown to Arun on 25 Dec 2026 as a private Claude Artifact, https://claude.ai/artifact/AaAbp1MaxT6oKdN6VQDUum, made from
`options.html`. Two picks: what a pressed payout does (1a to 1c), and how the three pages move (2a to 2c).

| Option | What it does | Best at | Gives up |
| --- | --- | --- | --- |
| **1a Turn the leaf over** (recommended) | Press one payout and only that one opens, right where it stands. Its leaf turns to show 84 days, a line runs from the day it opened to the day it pays, and what you put in plus what it earned adds up to what lands. | Answering in place. You never lose the list or your spot on the page. | The card grows while one is open, and on a laptop the card beside it has empty space. |
| **1b Step forward** | Press one payout and its little leaf grows into a big calendar page that holds only that payout. On a phone it is a sheet from the bottom, on a laptop a pop-up. Flick or press the arrows and the page turns to the next one. | One payout, told in full, with the next one a flick away. | It covers part of the page, so you see one payout at a time. |
| **1c Watch it land** | Press one payout and its money, and only its money, travels to Ready to spend. The figure rolls up, and the sum is written out in words. Press another to add it, press again to take it back. | Answering “what will I have to spend if these come in?”. | It says what the money does, not how the deposit earned it. A press picks, so opening the deposit moves to the small arrow. |
| **2a Follow the money** (recommended) | Press a part of any bar and it lifts, travels to what explains it, and settles there. Property splits into your homes, a loan steps out of the debt it belongs to. Press again and the pieces gather back. The same gesture on all three pages. | Showing what every total is made of. | It says nothing about time, and Home gains one small bar for the loans. |
| **2b Slide through time** | One slider on all three pages. Slide it and the page follows month by month: loans empty and turn to Clear, payouts turn to Paid, deposits move into Liquid now. The arrows jump to the next thing that happens. | Showing what is coming, and when. It is the most to play with. | The slider takes room at the bottom of the screen. On a phone it rests as one button until you open it. |
| **2c It answers your finger** | Run a finger or the mouse along any bar and the part under it swells and names itself, while its row answers in step. Hold a row and it lifts to show a small preview; let go and it folds back. | Making every figure feel alive under your finger, with nothing new on the page. | Holding is a hidden gesture, so each page gains a short line that says so. |

## What the build would need

- **1a and 1b:** Home sends each payout's amount put in, what it earns, its rate and the day it opened, all masked by Hide amounts. The
  designs read them from `kit/payouts.json`, which is made up. 1c needs nothing new: it adds up what Home already sends.
- **2a:** Assets' Kind to Owner needs each kind's split by owner; while its pieces move they are approximate, at rest they are exact.
  Its new loans bar on Home and its record pieces go when amounts are hidden, because a length gives an amount away.
- **2c:** nothing new.
- **2b:** Home and Debts already hold their months. Assets already holds each deposit's day and its amount today.
- **All six:** Hide amounts is drawn on none of them yet; the picked ones get it, with the rest of their states, before the build.

## The picks

Arun, 25 Dec 2026, on the two questions asked with the page: **"1a: Turn the leaf over"** for a pressed payout (MA-483) and
**"2a: Follow the money"** for how Home, Assets and Debts move (MA-484).

## Where the round stands

Picked, drawn and built in the browser (25 Dec 2026). The boards, with every other state, are `A payout opened 1a` and `Follow the
money 2a` in `app-v1/` (Web v6) and `ios-v1/` (iPhone v6), made by `../MA-483/open_a.py` and `boards/build.cjs`. The iPhone app waits
for Arun's word.

Settled while building, and to be shown to Arun:

- a leaf shared by two payouts that are alike has one sum, added up by the api; two that are not alike get a line each;
- a policy, a deposit that pays its interest out as it goes, and one with no amount on record say so in words, with no sum;
- "See Home in" is left out when Home already shows that month;
- a part that is lifted opens on a second press when it has somewhere to go, as it did before (MA-446), and goes back when it has not;
- the parts not pressed keep their full colour: faded, they measured about 1.5 to 1 at 25% brightness, under the 1.8 limit.

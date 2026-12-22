# MA-462: how an XIRR is worked out, in a pop-up

## The request

Arun, 22 Dec 2026: "For investments, I need to see how XIR is being calculated. When I click on a pop-up or some info
icon, a pop-up should come up and it should show the calculations both for Android app or mobile app or for desktop app.
I need this design to be done."

## What is there today

The browser has a first version (MA-217, picked option 2c): the chip under the XIRR opens a popover, or a sheet under
600 px (`XirrChip.svelte`, `XirrWorking.svelte`, `wealth/xirr_words.py`). On an account with many payments:

- it lists the first two and the last two, and folds the rest into one line, so the sum cannot be checked;
- it rounds small payments to whole pounds;
- it writes the solve in the engine's own terms ("Σ flow ÷ (1 + r)^years = 0", Newton's steps);
- it never says why the yearly rate differs from the plain gain or loss beside it.

The app has no screens yet, so nothing is there on iPhone.

## The round

Artifact: https://claude.ai/artifact/2Bs7CGRWLYS5qosjK4uduv (private, created 22 Dec 2026, version 1797940279-cce9).
Host page: `options.html` in this folder. The boards are drawn by `build_boards.py` in this folder, from MA-459's.

| Option | Browser (`app-v1/Web v4 · XIRR working.dc.html`) | iPhone (`ios-v1/iPhone v4 · XIRR working.dc.html`) |
| --- | --- | --- |
| **1a, recommended: in steps, then every payment** | Desktop, 390 dark, 390 light with every payment, and the states | Light, and dark with every payment |
| 1b: payment by payment | Desktop, 390 dark | Light |
| 1c: slide the rate | Desktop, 390 dark | Light |

**1a** says what the rate means in one sentence, then three steps: what went in and came out, how long each pound was
in, and the one rate that fits, beside one too low and one too high. Every payment is one tap below. Best at: an answer
at a glance that can still be checked. Gives up: the list is not on show at first.

**1b** opens on the sum: each payment, its time in, how much it has grown by and its worth today, by year, down to a
total equal to the balance. Best at: checking line by line. Gives up: it covers most of the page.

**1c** is a chart with a slider: what the payments would come to at each rate, crossing the balance at the XIRR. Best
at: showing why it is this rate. Gives up: it takes playing with, and says little about one payment.

Why 1a: it answers "how was this calculated" in words first, and holds 1b's list one tap away.

1a's states, in the browser file: at a loss in under a year, with an estimated payment; Hide amounts; the 6% default;
the default as a member who is not an admin sees it.

**The same in all three:** an info icon with a 44 px target beside the XIRR opens it, a pop-up on desktop and a sheet
on a phone; every payment to the penny, adding up to the balance; every figure the engine's.

**Android** opens the web app, so it gets the phone sheet drawn at 390: the plan has no Android app.

**Drawn after the pick:** iPad (`ios-v1/iPad v4 · XIRR working.dc.html`), and the pop-up on All investments, whose return joins several accounts.

### The figures

All made up. The ISA is MA-459's: 42 payments in and one out, solved by `wealth/returns.py` at 9.360%, and its payments
grown at that rate come to its balance to the penny. The account at a loss is this round's: 11 payments, -4.982%.

## What the build would touch

- `wealth/xirr_words.py` and the working's document: every payment with its worth at the rate, the average time in, the
  rates tried, whether a payment is an estimate, amounts to the penny.
- `XirrChip.svelte` (the icon), `XirrWorking.svelte`, `Returns.svelte`, `records.css`, and the stub.
- A payment marked as an estimate has only its note today; how the record says so is settled in the build.
- `ios/` when the app's asset screens are built.

## The pick

**1a, in steps, then every payment.** Arun, 22 Dec 2026: "1a: In steps". 1b and 1c stay on the boards as the record.

### What the build settled, with the boards changed to match

- **It covers every return worked out from payments** (accounts and funds) and the 6% default. A pension's working, over
  its valuations, stays as MA-217 built it.
- **The rates tried are round ones on either side of the answer:** multiples of 5% near nothing, 25% past 25%, 100% past
  100%. They illustrate the solve; the engine takes its own steps.
- **An estimate** is a payment whose note opens with "Estimate" and that has not been corrected since. Correcting it on
  the page clears the mark.
- **A balance read before today** never says "today": "on Mon 30 Nov 2026", "Worth then".
- **One scroll.** The pop-up scrolls as one, and the list has no box of its own (MA-381); its headings and total stay in
  view on a desktop.
- **All investments.** Every account solved and read on one day: the same steps over all their payments, each saying whose
  account it is in. Read on different days there is no one total to check, so it says how they join and points to an
  account. Part of it assumed: MA-459's two parts and their sum, unchanged.
- **The icon stands beside the XIRR on an account and on All investments.** Other records keep MA-217's chip, which
  opens the same pop-up. An assumed rate keeps its amber "Default" under the figure.

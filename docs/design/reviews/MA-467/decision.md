# MA-467: the XIRR's formula with an example worked out, on a pop-up that stands clear

## The request

Arun, 22 Dec 2026: "This pop-up is kind of merging or blending with the back ... I need it to be how we have done the
drop downs. And secondly, for the XIR, I need the formula to be shown with an example worked out somehow so that the
users are aware what is happening."

## What needed no pick

The pop-up is raised as the drop-downs are: its own lighter surface, an edge and a shadow, with the boxes inside it
sunk so they still show. Built in the browser with MA-468's colours on 22 Dec 2026.

## The round

Artifact: https://claude.ai/artifact/X4Lacu66euVAeAtgotd6Gp (private, created 22 Dec 2026, version 1797958155-6ae0).
Host page: `options.html` in this folder. The boards are drawn by `build_boards.py` in this folder, from MA-462's.

| Option | Browser (`app-v1/Web v5 · XIRR formula.dc.html`) | iPhone (`ios-v1/iPhone v5 · XIRR formula.dc.html`) |
| --- | --- | --- |
| **1a, recommended: worked out on one of your own payments** | Desktop, 390 dark, at a loss, Hide amounts | Light |
| 1b: a small made-up example first | Desktop, 390 dark | Light |
| 1c: tap any payment to see its sum | Desktop, 390 dark | Light |

**1a** shows the formula, then puts the reader's own first, withdrawn or newest payment through it line by line, then
says the same is done for every payment until they come to the balance. Best at: it explains the figure and proves it.
Gives up: the numbers are not round.

**1b** works two round payments at 10% first. Best at: the easiest to follow the first time. Gives up: it is not the
reader's money, and it is in the way once known.

**1c** keeps the formula at the top and fills it in with the payment tapped. Best at: checking any payment. Gives up:
it says less about why the rate is what it is.

Why 1a: the example is the reader's own money, so one thing does both jobs.

**The same in all three:** worth today = payment × (1 + rate) to the power of the years it was in; added up, the
payments come to the balance, and the XIRR is the one rate at which they do. Each line of an example is written with
enough digits that the next follows from it on a calculator (`shown` in `build_boards.py`). The 6% default has no
formula: there is no rate to work out.

**Android** opens the web app, so it gets the phone sheet drawn at 390.

### The figures

All made up: MA-462's two accounts, solved by the app's own code at 9.360% and -4.982%.

## What the build would touch

`wealth/xirr_steps.py` and its schema (the example's lines are the engine's, not the page's), `XirrSteps.svelte`,
`records.css`, and their tests.

## The pick

**1a, worked out on one of your own payments** (Arun, 22 Dec 2026: "1a: My own payment"). Built in the browser the same
day; the app's when its asset screens are.

One wording changed from the round: step 2 reads "Worked out on one payment", not "on one of yours", because the
pop-up also opens on another member's account and on all accounts together. The boards say the same; the Artifact is the
round as Arun saw it.

# MA-496: Debts, redrawn

## The request

Arun, 28 Dec 2026: "I need you to think about a debt screen UI, the debt screen summary page and the details page. Both of them don't look
that great. Make it more colorful, detailed. The card should be more proper. Think about more beautiful designs which are eye-catching,
surreal, accessible. In parallel, think of this design in debt screen."

And the same evening, while the first pass was being drawn: "As with other screens, you have now the motion graphics and Claude motion skills, right?
Use them as needed in the debt screen also. Make it like real eye catching, like Monzo like a UI, colorful at the same time conforming to Apple's human
interface guidelines. Use the best of all worlds." What that asks of the drawings is in `kit/steer.md`.

## Where to look

The round is a private Claude Artifact, "Debts, three designs": https://claude.ai/artifact/W8kjEkGVGpQZcdvvNCWQTQ (created 28 Dec 2026, version
1798475213-a6cd). It is `options.html` with every view under `views/`; both are made here, by `python3 kit/build.py <option>` and `python3 kit/options.py`.

## What is wrong today

Measured on the running web app with the made-up household (`kit/capture.cjs`, pictures in `kit/today/`):

| Page | Laptop | Phone's browser | What is wrong |
| --- | --- | --- | --- |
| Debts | 2,146 px tall | 2,558 px | the nine loans are listed twice; a hole of about 770 px under Coming up; letters in grey squares; the graph's key is a paragraph |
| Mortgage | a card of 1,343 px | 2,191 px | a hole of about 400 px; "Not applicable" six times; the graph says little of what was paid |
| Home loan, one balance on record | 906 px | 1,588 px | a grey box says there is no chart; "Not applicable" seven times |
| Credit card, clear | 884 px | 1,451 px | the same three facts as text, tiles and events |

Most debts are thin: what is left and when it ends, and little else. So every option is drawn on a home loan with one balance on record as well as on
a mortgage.

## The three options

Each is four live pages (Debts, a mortgage, a home loan, a credit card) on a laptop at 1440, in a phone's browser at 390 and on an iPhone at 402, light and
dark. The page itself is the web app's own, lifted by the kit; every name and figure is made up (`kit/records.py`, `kit/records.json`).

- **1b, Floating islands (recommended).** Every debt is the thing it bought, on an island in the sky, chained to a stone the size of what is owed. The
  longer the chain, the longer it has to run. A debt that ends drops its chain and floats away; in October 2045 the ground is clear and the sun comes up.
- **1c, Tickets out.** Every debt is an engraved ticket to the month without it. One railway line runs to October 2045; drag the train and the one total
  falls, and a loan the train passes has its ticket stamped paid.
- **1a, Paper mountains.** What is owed is a range cut from paper that slopes down to the sea. Drag the walker along the top; a debt that ends folds flat.

| | 1b islands | 1c tickets | 1a mountains |
| --- | --- | --- | --- |
| Best at | which debts are big, which end soon, and how being free will feel; the most surreal | the most detail in the least space, and the best proper cards | the truest graph; colour cards the most like Monzo's |
| Gives up | the full lists sit below the picture | one ticket open at a time | small debts are thin strips, read on their cards |
| Debts, laptop / phone | 1,249 / 1,669 px | 1,246 / 1,702 px | 1,249 / 1,696 px |
| Mortgage | 699 / 1,360 px | 694 / 1,236 px | 722 / 1,423 px |
| Home loan | 680 / 1,060 px | 680 / 1,057 px | 700 / 1,088 px |
| Credit card | 691 / 999 px | 550 / 886 px | 649 / 965 px |

**Why 1b.** It is the only one where the size, the end and the kind of every debt are read at one look with no key, and where a debt ending is something a
member will want to see again. A mix is possible: 1c's engraved credit card stands well inside either of the others.

**How they were checked.** `kit/check.cjs` on every page, on a laptop, in a phone's browser and on an iPhone, light and dark, at rest and while moving:
text contrast at full and 25% brightness, nothing wider than the screen, no error. The made page was then opened at 1520 and 390 px and all twelve pages
pressed: no fault, each moves on Play again, and under Reduce Motion nothing travels. Not tried: a real phone, Safari, a screen reader. No independent
review was asked for.

## What the build would touch, whichever is picked

- **The server sends what the drawings worked out here:** the mortgage's split of each year into interest and what came off the loan, its totals so far, the
  count of payments, what is not drawn yet, and a home loan's payoff month as dates and numbers, not words. The debts' month-by-month schedule is sent
  already. Its design is shown to Arun before any code.
- **Hidden amounts:** every length is a figure. Stones, chains, heights and widths become one size for a reader who may not see the amounts, as the asset
  pictures do (MA-489).
- **The web's Debts page and a debt's page** (`web/`), then the same at the app's door when Arun says so.
- **Two small faults in the app's own frame:** the Ask button cuts a long loan name, and a line under a page's title can begin with a dot.

## Open, for the build

- The made-up phone plan's record says it ends in May 2027, while its own schedule makes the last payment in March 2027. The same two sources exist for a real
  record: one of them has to win.
- The made-up day is Wed 2 Dec, yet the card's Tue 1 Dec statement is "to come".

## The first pick (28 Dec 2026, replaced the next day)

**1b, Floating islands, with a switch to 1c, Tickets out** (Arun, 28 Dec 2026): "I'll go with 1B, but I also need to have. Can we also have a switch which will turn the UI into 1C
also? As and when needed, I will use that to switch the UI and see whatever view I like at that point. For all screens, UI, mobile, dashboard, laptops, everything."

What follows from it:

- Both designs are built, on the same document from the server: the Debts page and every debt's own page, on a laptop, a tablet and a phone.
- The look is one choice for the whole app, Islands or Tickets, kept in this browser as the currency is. Islands is what opens first. A page that has only one look yet does not show the switch.
- The same evening he asked for Home and Assets in the same world (MA-497). They are drawn in both looks, and the one switch turns them all.
- The iPhone app has no Debts screens yet: its boards are drawn now, and the app is built when he says. "Mobile" is until then MyPaisa in a phone's browser.
- 1a, Paper mountains, is not built.

## The pick now: a blend of 1a and 1b, and no Tickets

Arun, 29 Dec 2026, after trying the live designs: "Okay, for debts, I need **a blend between paper mountain and floating islands**, not the tickets. Tickets doesn't look good."

- **1d, The range and the islands** (`kit/blend.md`): 1a's paper range is the land, its height what is owed after each month; 1b's islands float over it in real 3D, each the thing a loan bought, chained to the month its loan ends. Walk past that month and the chain lets go.
- **1c, Tickets out, is dropped, and with it the switch between looks,** here and on Home and Assets (MA-497). What the first pick says about a switch no longer holds; the rest of it does.
- It feels as Home and Assets do (3a): the same sky and light, the same hand (swipe for the next, press to go nearer, back to go away), the same sheets from the bottom on a phone.
- It is drawn for his OK before any code. The v7 boards (`app-v1/Web v7 · Debts …`, `ios-v1/iPhone v7 · Debts …`) draw the first pick and are superseded; the blend gets its own.
- The server's part (`docs/backend/debts-page-design.md`, `contract.md`) serves the blend as it stands: it sends what is left of every loan month by month. `build-plan.md` took the place of the plan written for two looks.
- Shown live at https://claude.ai/artifact/W8kjEkGVGpQZcdvvNCWQTQ (private), version 1798523702-7bda, 29 Dec 2026: "Debts: the range and the islands", all four pages. It took the place of the two looks there; they stay in this folder and in the artifact's earlier versions.
- **Picked: 1d, 29 Dec 2026.** Arun, to "Shall I build Debts like this, including its server part and the account number fix?": "Build debts". The build is `build-plan.md`; the server's part is `docs/backend/debts-page-design.md`, whose three questions are answered yes with it. Its boards are drawn beside the code.

### What the build needs, found while drawing

- **Figures the page worked out that the server must send:** how much less than today at each month; what the loans not named come to; each owner's share of each debt (the drawing read it from the word "half"); month by month on a loan, what was paid, what came off it, the interest, and what is still to pay split in two; months, not only years, for a loan that stays level until its payoff; months to go for one with a planned payoff and no payment.
- **To settle first** (settled in the build: £101,126 and £59,206, the exact payments added up, then rounded): 66 mortgage payments come to £101,096 paid with £59,176 interest in the drawing's record, and £101,126 with £59,206 in `contract.md`; the card's "Paid in full, Fri 20 Nov" needs a paid day the server knows, or no date; the 1 Dec statement is not in yet on 2 Dec, so the page says so.
- The islands, the ground and the sheet are shared with Home and Assets (MA-497): the web app builds them once.
- Two proposals for the design system: a sky colour, `--air`, behind the phone's head, and a smaller record title on a phone.
- **Known:** the islands are all one size, so sizes are read from the figures and the cards; on a laptop the first few chains run long and low along the ridge, and the page is 1,406 px tall; the home loan's page is tight under 360 px wide. Not tried on a real phone, in Safari or with a screen reader.

### What the build changed after the boards (29 Dec 2026)

The boards are the live drawing's. Looking at every built page, with records of many shapes, changed these; the rest is as they draw it.

- **Every thick band is a land of its own,** not only the lowest: peaks, flat-topped rock, low hills or needles, so a household whose large loans stand level is
  still a range of mountains. A band with land has no stripes; a thin one keeps them. Loans that end in the same month come down as one torn edge.
- **The tiles show the whole range,** with their own loan lit in front, on the one scale the heading names.
- **Several cards** have a line each, with the holder, the next bill and the amount, a fanned stack on the raft and "Show all" over the page. One card is as drawn.
- **One loan** has no strip and no list of one.
- **A paid-off loan** says so, and nothing about payments to come. **A planned payoff that has passed** says it has, and that the end drawn is only taken as next
  month. **An end date alone** is said as the record's. **A statement already paid** is drawn as paid, with what has been spent since; **a card in credit** says so.
- **When the payments and the record disagree,** a loan's own page says both, as Debts does.

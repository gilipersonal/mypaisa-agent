# MA-477: a Home that leads with wealth and debt, and answers a touch

## The request

Arun, 24 Dec 2026, with a picture of his older app's headline card: "See how it shows the total wealth and then the debts in
the one of the cards on the dashboard homepage. Can we do something like that? Also, skim through that entire page. It's
open in a tab and see what else good things can we do in the homepage and make the homepage a bit more illustrative. Not
illustrative, I would say more interactive. Remember, it should be interactive both for mobile, iOS, and um, hybrid apps and
PWA hybrid apps."

## What the older page does, and what the new Home does

| On the older page | On the new Home today | In this round |
| --- | --- | --- |
| Total wealth, with other currencies, and three small figures | Net worth only | In all three options |
| Owed and Net worth on one card, with all borrowing falling to zero, read by pointer | A list of bars, four of nine made-up loans | In all three; loans with no end date are flat and named |
| Donuts whose slices and rows light each other | The double ring does it already | Kept, in each option's own way |
| By member, by geography | Bars that do not answer | They answer |
| Maturing next, Largest assets | Lists that open nothing | They answer |
| This month; Invested against owed; Where growth comes from | Hidden | Left out: no income, spending or growth rate is on record |

## The options

Host page: `options.html` in this folder.
Artifact: https://claude.ai/artifact/249iXBXsgZpPCtfUVXgW5q (private, 24 Dec 2026; updated 25 Dec 2026 with the pick, every state and the iPad, version 1798190020-a77a).

| Option | What is touched first | Best at | Gives up |
| --- | --- | --- | --- |
| **1a, recommended: Pick a month** | The falling line; the whole page goes to that month | When it is all paid off, and what we have then | Most of the page is a sum about later; total wealth is held at today's value |
| 1b: Touch any piece | Two bars, own and owe, on one scale; any piece, person or country | How things stand today, and whose they are | The years ahead come second |
| 1c: Three figures, one chart | Three tabs over one chart, swiped on a phone; tiles that grow in place | The shortest page, the most like an app | One picture at a time, more taps |

Why 1a: it is the card he pointed at, made into the page's one control, and it needs only a small addition to what Home
already reads (`GET /v1/debts` already works out what is left each month).

## What was looked at

- The older app's whole page, in the browser and in its code. None of its figures is on a board.
- What the new api can already feed Home, idea by idea: total, owed, net, rates, the monthly line, maturity values and the
  view of one member are there or a small addition; a filter by country or kind is a medium one; past net worth, income,
  spending and a household growth forecast are not on record.
- How the best finance apps let people touch a net worth page. Taken: a picked month that restates every figure
  (ProjectionLab), one chart for the picked figure, a piece switched off, a person's view, events on the time line. Left:
  day and week ranges, a treemap coloured by daily change, a page that rearranges itself, controls that only drag.

## The pick

**1a: Pick a month.** Arun, 24 Dec 2026: "1a: Pick a month". Only 1a is built, for the web app: laptop, phone and the
installed app. 1b and 1c stay on their boards as the record of the round. Home on the iPhone and iPad follows the same boards
when Arun says; the iOS app keeps the Home before this one as its plan, not built yet, until Arun says.

## What the build touches

The contract is `docs/backend/home-month-design.md`; where this page and it differ, it wins.

- **One new read,** `GET /v1/home`: the whole page in one document. The api works out every figure and share, and the
  sentences about the loans; the door words some card titles and the lines that follow the month (`wealth/home_page.py`,
  `services/home_page.py`). `GET /v1/overview` and `GET /v1/own-owe` stay as they are.
- **The page,** `web/src/lib/components/home/month/`: the panel (total wealth, owed, net worth and the line) and five cards:
  what is left on each loan, what pays out, what we own, whose it is and where, and the largest.
- **What leaves Home:** the double ring, By country, By member, Liquid and locked, the run-off, Maturing next and Largest
  assets, as cards of their own. The new page says what each said.
- **On no page now, until the story that lands one adds it to `components/home/month/`:** cash flow, what moved net worth
  and where the saving went (MA-95), invested against owed (MA-359), and what's due (MA-205's check-ins).
- **Where a figure is corrected now:** in place on any screen, but Home in the browser (MA-477), whose rows open the record:
  a loan's name opens the loan and a deposit's the deposit. Arun, 25 Dec 2026, asked whether Home should have its pencils back
  or rows that open the record: "No pencils on Home". The iOS app and every other web page keep the pencil. His pick f1 of
  1 Dec 2026 (MA-201, `docs/design/reviews/MA-371/decision.md`) had put pencils on Home's check-in figure and Largest assets.
- **What does not change:** any figure. Today's total, owed and net worth are the Overview's (What we own and owe, and Debts,
  round in the currency shown, so away from pounds they can stand up to a pound's worth apart, as before), but for a member
  who owes nothing, whose net worth is the total, up to a pound from the Overview's; and a month ahead agrees with Debts.

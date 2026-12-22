# MA-469: a visual, interactive Assets page

## The request

Arun, 22 Dec 2026: "The withdrawal and the investment and the fees should be shown in different color codes. The fall and
the rise should be shown in different color codes... if it's a loss... color coded in red. If there's an increase, then
show in green... Make this assets page, extremely illustrative and interactive for all different assets that I'm going to
add."

## What is there today

- A list of kinds beside one open record. A record shows its value, its facts and, for some kinds, one chart.
- An investment account has its curve (MA-459). A home, a deposit, a pension, a policy and cash are mostly words.
- Every kind looks alike in the list, and a record with one balance shows "One value on record".
- Rises and falls share one ink; a payment, a withdrawal and a fee are told apart by words. That part is built
  (MA-468), and these boards use its colours.

## The same in all three

| What the money did | Token | Mark |
| --- | --- | --- |
| Put in | `--mp-chart-2`, blue | arrow in |
| Withdrawn | `--mp-chart-4`, amber | arrow out |
| Fee (counted as withdrawn, and still shown) | `--mp-chart-5`, purple | percent |
| Rise or gain | `--mp-up`, green | up arrow, solid |
| Fall or loss | `--mp-down`, new: `#B5123F` light, `#FF9AAE` dark | down arrow, striped |

- **Colour says what money did; shape says what a thing is.** Kinds are told apart by picture, name and place, in the ink
  colour. The charts that give each kind its own colour today (amber, purple, green) would clash with the table above.
- **Falls are striped.** Measured, the red and the green are nearly the same to a reader with the common red-green colour
  blindness (a difference of 1.0 in light and 5.7 in dark, where 8 is the target), so stripes and arrows carry it too.
- Every picture is read by pointing, tapping, dragging or the arrow keys. Escape goes back.
- A What if redraws the picture, is labelled, has a way back and never saves.
- Nothing is added on the page: a gap opens the chat. A long list opens in the scrolling pop-up picked in MA-465.
- Only what the app records is drawn. It keeps no past prices for shares, funds and gold, no stages for a building, and no
  dates for payments into a pension with one total, so no picture claims them.

## The options

Artifact: https://claude.ai/artifact/DxZjTmFYmE2QxVdrB2YycT (private, created 22 Dec 2026, version 1797959081-86d2).
Host page: `options.html` in this folder.

| Option | The idea | Best at | Gives up |
| --- | --- | --- | --- |
| **1a, recommended: the map** | Everything owned is one map, sized by value, with a green band for what grew and a striped red one for what was lost. Tap a kind to go in, tap a record to open it as a picture of what it is | Seeing where the wealth sits and what each thing really is; the closest to "extremely illustrative" | Ten pictures to build; small records are thin on the map, so lists under it carry them |
| 1b: the timeline | One date at the top; drag it, step it or press Play and every figure follows | How it got here, and what is due next | Shares, funds and gold have no past prices, and one-balance records have almost nothing to show |
| 1c: the money trail | Today's list and sheet, with one picture for everything: put in, withdrawn, fees, rise, fall, now | Where the gain or loss came from; the smallest change; any new kind works at once | The least illustrative: a home and a fund look alike, and it does not say when |

Why 1a: it is the only one where a home, a deposit and a pension look like different things, and its last picture gives a
kind added later something honest from its first day. An investment account in 1a already holds 1b's day-by-day chart.

## Which picture a kind gets in 1a

| Picture | Kinds |
| --- | --- |
| A house for each valuation | Property |
| Ten floors for the loan, and the time to handover | Property under construction |
| Steps, one each time interest is added | Fixed deposit, KVP, fixed saver |
| A tile for each monthly payout | MIS |
| Two equal bars, then day by day | Investment account, PPF, NPS with its payments |
| What is held by its price | Share, mutual fund, OEIC, ETF, gold or silver |
| Dated valuations and the age it opens | Workplace pension, SIPP, NPS |
| Premiums under their cover, and the payout | Endowment, ULIP |
| A level for each balance | Cash, savings account, rent deposit |
| One solid figure and two gaps | Any kind with one balance, and any kind added later |

## Open, for the pick

- Hide amounts masks every amount but leaves percentages and the sizes of the pictures. Is that enough for a page drawn
  to scale?
- If 1a is picked, the charts that colour kinds today (Home and Assets) move to the ink colour, or keep theirs apart from
  this page.

## The boards

`docs/design/app-v1/Web v5 · Visual assets 1a.dc.html`, `1b` and `1c`, drawn by `build_boards.py` from `figures.py` (the
made-up household), `boards.js` (the pictures) and `boards.css`. Every name, account and figure is made up; the ISA's XIRR
is solved by the app's own code.

## The pick

**1c, the money trail.** Arun, 22 Dec 2026: "I'll go with 1C actually." 1a had been recommended; 1a and 1b stay in the
repo as drawn and are not built.

Then, on seeing it built, 22 Dec 2026: "Okay, the put in put out is only there for investments. and deposits property
won't have it. Cash also won't have it." So the money trail is for investments and deposits alone, the page's picture
counts those two, and the property and one-balance boards of 1c are not built as drawn: a home keeps its own chart of
what it was bought for and is worth, with what it rose by in its row, and a home, a pension and cash keep only a What if.
Pensions, which he did not name, are left out as neither an investment nor a deposit.

What the build does beyond the boards, or differently:

- "What it is made of" and "Whose and where" stay on the page, under the list on a wide screen and after the trail on a
  phone, so nothing the page said before is lost.
- The steps of a picture are tabs: one is read at a time, by pointing, tapping or the arrow keys, and what is behind it is
  listed under it.
- Money the records cannot explain is its own grey step, "Not known", never counted as a rise.
- A record with one figure and nothing behind it says what would fill it in; an admin's button opens the chat, and any
  other member reads who can.
- Hide amounts covers every amount, the What if's included, and leaves the shape and the percentages, as the boards drew.
- The kinds' own colours in "What it is made of" stay as they were (MA-217).

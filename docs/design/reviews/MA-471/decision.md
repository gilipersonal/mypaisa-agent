# MA-471: a pension's own page

## The request

Arun, 23 Dec 2026: "I needed to design the pension so that all this information, like the pension ID, name, and all these
things that you are reading, is captured. Most of the pensions will have a similar structure in UK. If something deviates,
then adjust accordingly."

And: "The UX needs to be really good. The graphs that you show for the pension increasing over the years and all, that
needs to be properly done."

And: "The pension will not have all those things like scheme, maturity, and all those things. Okay, so we cannot compare
pensions with deposits and investments."

## What is there today

- A pension borrows the deposits' key details (scheme, opening date, maturity), and most say Not applicable.
- With one value there is no graph. With two, a straight line joins them.
- Its yearly return counts the money paid in as growth.
- "Try another figure" shows the value in ten years at a rate the reader picks. It stays in every option.

## The same in all three

- **Its own details:** value and its day, pension number, provider, type, whose it is, the age it opens. A statement that
  names the employer, the funds, the charges or what it may pay later adds those lines. No line is ever empty.
- **Three parts, always adding up to the value:** there at the start (grey), paid in (blue), grown by investing (green).
  A loss is red and striped, as MA-469 set, so it does not depend on colour alone.
- **Paid in is never growth.** It is known only on the days a provider gives it, and drawn straight between them. The
  yearly rate is worked out from it and marked Estimate; with no paid-in figure the page gives no rate.
- **A point read off a picture says so,** and the value and the number open the picture they came from.
- **Other shapes** keep the same page and drop what they lack: only a value (no line yet, and how to get one), a pension
  that pays an income (what it will pay, no pot and no growth graph), an Indian NPS (rupees, its PRAN, its mix).

## The options

Artifact: https://claude.ai/artifact/KoYExNiEye71ArQE8Fu1jg (private, created 23 Dec 2026; updated with the pick, version 1798040710-b36d).
Host page: `options.html` in this folder.

| Option | The idea | Best at | Gives up |
| --- | --- | --- | --- |
| **1a, recommended: How it grew** | One graph of the value over the years, filled with the three parts. Drag to read any month; 3M, 1Y, 3Y and 5Y | How it grew, and how much of that was the member's own money. The ranges match a provider's app, so one checks the other | Nothing about the years ahead, beyond "Try another figure" |
| 1b: The road to 57 | The past, then a dotted line and a band on to the age it opens, with two sliders | What the pension is for, and what paying in more could do | The past gets a quarter of the graph; the rest is a sum, not a record. It needs a year of birth, which the app does not hold |
| 1c: Year by year | One block a year: where it started, paid in, grown or lost | Comparing years, and matching a paper statement | The ups and downs inside a year, and it needs what was paid in for every year, which an app may not give |

Why 1a: it answers the request, "the pension increasing over the years", straight from what a provider's app already
shows, and needs nothing the household does not have.

## What the build would touch

- `backend/src/mypaisa_agent/seed/kinds.json`: the pension kinds gain the type, the readings over time and what was paid
  in by a date, each with the file it came from.
- `wealth/asset_sheet.py`, `wealth/key_details.py`, `wealth/returns.py`, `domain/assets.py`, `api/schemas/assets.py`.
- `web/src/lib/components/records/` (the graph and the pension's sections), the golden files on both sides.

## Open question

A pension that pays an income has no pot. The boards list it with the pensions and do not add it to what we own. No such
pension is on record yet.

## The pick

**1a, How it grew.** Arun, 23 Dec 2026: "1a: How it grew". Only 1a is built.

**Added while building, 23 Dec 2026:** the board "Paid in known as a total". A provider may give what was paid in only as
one total over 5 years. Spreading that evenly along the graph would show early payments as growth, so the graph is a line
alone, the three sums stay under it, and the page gives no yearly rate and says why.

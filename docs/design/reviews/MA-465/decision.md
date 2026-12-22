# MA-465: a long list shows a few rows and opens the rest in a scrolling pop-up

## The request

Arun, 22 Dec 2026, on a record's files running down the page: "The seems to be overflowing. I need a proper pagination.
Maybe on a pop-up, you show if it is exceeding a certain length ... I think infinite scroll is a better option. But
showing it all on one screen like this doesn't make sense. On Apple, we can have like a sheet opening from bottom ... I
need better design for all these things where the scroll effect or the list is getting long. Even on a home screen, asset
screen, debt screen ... I need this type of UX design."

## What is there today

| List | Where | When it is long |
| --- | --- | --- |
| Files | a record's sheet | every row, no limit |
| What's coming up | Debts | every row, no limit |
| What moved's records | Home | opens out inside the card |
| Accounts, balances, what is inside | Investments and an account | "Show all" stretches the page |
| A kind's records | Assets | "Show all" leaves for a page of its own (MA-381) |

## The round

Artifact: https://claude.ai/artifact/5FMkkGN9mpv5m8mFeFbqya (private, created 22 Dec 2026, version 1797943752-7762).
Host page: `options.html`. Boards: `build_boards.py`, over MA-463's frames.

| Option | What stays on the page |
| --- | --- |
| **1a, recommended** | The first three rows, then "Show all 14 files" |
| 1b | One line: what it is, the one thing worth knowing, how many |
| 1c | Four rows in a window that scrolls in place, and a button that opens it full size |

The same in all three: the pop-up picked for MA-463 and MA-464 (1a: One list), a sheet from the bottom under 600 px; rows
arrive a dozen at a time as the reader scrolls, with no page numbers; the month or year holds at the top with a jump to
each; five rows or fewer stay whole, with no control.

A pick of 1a or 1b retires MA-381's page of one kind as where "Show all" goes from the Assets list.

## The pick

Arun, 22 Dec 2026: "1a: First three rows".

- Every list that can grow follows it: a kind's records on Assets and Debts, Maturing next, Needs a look, Coming up, a
  record's files, an account's balances and what is inside it, every investment, and Home's What moved and Maturing next.
- MA-381's page of one kind is retired as where "Show all" goes. Its address, `/assets/kind/<kind>`, opens the page with
  that kind's list over it, with the page's search, order and country inside; the kinds first, one opened in the page, and
  the periods, stay as MA-381 picked them.
- Left as they are: a chart's own legend (What we own and owe, What it is made of), and Budget, Activity and Audit, which
  keep MA-381's.
- Drawn after the pick: iPad (`ios-v1/iPad v4 · Long lists.dc.html`).

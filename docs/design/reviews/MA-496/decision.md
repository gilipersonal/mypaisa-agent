# MA-496: Debts, redrawn

## The request

Arun, 28 Dec 2026: "I need you to think about a debt screen UI, the debt screen summary page and the details page. Both of them don't look
that great. Make it more colorful, detailed. The card should be more proper. Think about more beautiful designs which are eye-catching,
surreal, accessible. In parallel, think of this design in debt screen."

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

- **1a, Paper mountains.** What is owed is a mountain range cut from paper, and you walk down it to the sea.
- **1b, Floating islands.** Every debt is the thing it bought, on an island in the sky, held down by a stone the size of what is owed.
- **1c, Tickets out.** Every debt is an engraved ticket to a day without it, and the page is the station.

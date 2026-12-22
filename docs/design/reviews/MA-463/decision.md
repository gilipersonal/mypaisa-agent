# MA-463 and MA-464: every payment in place, and the file behind each figure

## The request

Arun, 22 Dec 2026: "I want to track all the screenshots that I have shared as attachments ... The calculations that you
do, I need a way for you to tag that calculation or the amount with the screenshot that I have shared. So there is kind
of a lineage, data lineage. Deposits that we had done yesterday, that should also have the same logic, even for the
investments or for that matter anything that you are showing on the screen ... There should be a linkage that has to be
shown." (MA-463)

And the same day, on a deposit's "All N payouts in Activity": "Showing this in activities is not working good. I need
this to be shown inside the context of that particular area, like home or assets or debts, maybe on a pop-up like thing
with proper scroll effects and pagination. Not pagination, but scrolling effect. These are not activities per se, as in
login log or activities." (MA-464)

One round, because the list and the file it was read from share one pop-up.

## What is there today

- `wealth/asset_sheet.py` ends an MIS's events and a fund's with a link to Activity.
- An event can name one file when it is written (`document_id`), a file can be kept with a record (`DOCOF#`), and the
  sheet lists a record's files. Nothing links a file to entries already on record, and no screen shows it per figure.

## The round

Artifact: https://claude.ai/artifact/62JPKg87ntfDAx5ojyJ4tT (private, created 22 Dec 2026, version 1797942718-d0e6).
Host page: `options.html`. Boards: `build_boards.py`, from MA-462's and MA-450's made-up accounts.

| Option | Browser (`app-v1/Web v4 · History and files.dc.html`) | iPhone (`ios-v1/iPhone v4 · History and files.dc.html`) |
| --- | --- | --- |
| **1a, recommended: one list, the file beside it** | Desktop, a deposit's payouts, 390 dark and light, inside the XIRR pop-up, Hide amounts | Light, the file in dark, payouts |
| 1b: the file scrolls with you | Desktop, 390 dark | Light |
| 1c: the trail | Desktop, 390 dark | Light |

Drawn after the pick: iPad (`ios-v1/iPad v4 · History and files.dc.html`), a loan's instalments, and a file opened from
Files with what it gave (both among 1a's other states in the browser file).

## What the build would touch

- A link from a kept file to one or more entries or fields of a record, written once with its audit row. Entries stay as
  they were written; one figure may have several files.
- The documents Assets and Debts compose: each row's source (a file, typed in, an estimate, or worked out and from what).
- `scripts/local/stack.sh keep` would take which entries a file gave. The owner runs it.
- The pop-up in `web/src/lib/components/records/`, for Home, Assets and Debts.

## The pick

Arun, 22 Dec 2026: "1a: One list". What stays on the page around it, and every other long list, is MA-465.

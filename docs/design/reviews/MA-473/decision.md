# MA-473: a detail page fills the screen

## The request

Arun, 23 Dec 2026, marking the list at the left of Assets on a picture of the page: "when I click on an asset to see the
details, I don't see the left hand thing which I marked in the screenshot. I want to see all the details in the I mean
holding the entire tab with, if you know what I mean."

Then: "Not only assets, even for dates and all other screens. The detail screen needs to hold the full screen, and then I
can come back to home. I mean the asset screen or dead screen to make edits, to make further changes." ("dates" and "dead"
are read as Debts.)

## What is there today

From 700 px of page a chosen record opens beside its list (MA-217, "Web v4 · Assets and debts 1a"; MA-381). Every
investment together (MA-459) and a loan on Debts (MA-214) do the same. On Activity, Audit and Files the chosen run, change
or file sits beside the list from 900 px (MA-184, 1a), and is a page of its own under it.

## The same in both

- **No list beside a detail,** at any width: an asset, every investment together, a loan on Debts, a run on Activity, a
  change on Audit, a file on Files. The lists stay as they are on their own pages.
- **The way back** at the top, and the browser's Back, return to the list with the same part open and at the same place.
- **Nothing inside a page changes,** only where it sits. A phone does not change.

## The options

Artifact: https://claude.ai/artifact/VEPKBYypNf9BZG3jJiDvMr (private, created 23 Dec 2026, version 1798048292-14f0).
Host page: `options.html` in this folder. Boards: `build_boards.py` writes both from the picked MA-471 and MA-459 boards.

| Option | The idea | Best at | Gives up |
| --- | --- | --- | --- |
| **1a, recommended: Two sides** | The value across the top; the graph and the payments on the wide left side; the details, returns and files on the right | Seeing everything at once, with little scrolling | The graph gets about two thirds of the page. Under about 1,000 px of window the sides become one column |
| 1b: One column | Every part from edge to edge, one after another | The graph, which gets the whole width | More scrolling (an account about half as long again), and rows whose label and figure sit far apart |

## What the build would touch

- `web/src/lib/components/records/`: `AssetsScreen.svelte`, `DebtsScreen.svelte`, `Sheet.svelte`, `InvestmentsPane.svelte`,
  and the shapes shown while a page loads.
- `web/src/lib/components/audit/`: `ActivityPage.svelte`, `AuditPage.svelte`, which already draw a chosen row as its own page
  when narrow.
- No backend change.

## Still to draw after the pick

A loan, a deposit, every investment together, a run and a change in the picked arrangement, and a window about 1,024 px wide.

## The pick

Waiting for Arun.

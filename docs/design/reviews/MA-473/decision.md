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
| **1a, recommended: Two sides** | The value across the top; the graph and the payments on the wide left side; the details, returns and files on the right | Seeing everything at once, with little scrolling | The graph gets about two thirds of the page. Under 900 px of page (a window of 1,148 px beside the sidebar) the sides become one column |
| 1b: One column | Every part from edge to edge, one after another | The graph, which gets the whole width | More scrolling (an account about half as long again), and rows whose label and figure sit far apart |

## What the build would touch

- `web/src/lib/components/records/`: `AssetsScreen.svelte`, `DebtsScreen.svelte`, `Sheet.svelte`, `InvestmentsPane.svelte`,
  and the shapes shown while a page loads.
- `web/src/lib/components/audit/`: `ActivityPage.svelte`, `AuditPage.svelte`, which already draw a chosen row as its own page
  when narrow.
- No backend change.

## The pick

**1a, Two sides.** Arun, 23 Dec 2026: "1a: Two sides". Only 1a is built.

**Drawn after the pick, 23 Dec 2026** (`build_boards.py`, `build_rest.py`): every investment together and the 1,024 px
window in "Web v5 · An open asset 1a"; a loan and a deposit in "Web v5 · An open loan or deposit 1a"; a run, a change and a
file in "Web v5 · An open run, change or file 1a".

| Page | Wide left side | Right side |
| --- | --- | --- |
| An asset, a loan | its graph or money trail, its payments, payouts and events, what if | its figures, returns and what is inside it, at maturity, its details, its files |
| Every investment | the curve, the accounts | the returns |
| A run | its steps, what it proposed, the lines it read | its summary, the model calls, what it changed |
| A change | before and after, the file behind it | who, when and through what, the run |
| A file | its first page | who sent it, what it fed, its openings |

**Settled while building, 23 Dec 2026:**

- **A record with nothing to draw yet** (most cash, shares and short deposits: one value and no graph) has its own figures on
  the wide side too, with its details and files at the right. Without this the wide side held one or two lines beside a
  tall column.
- **Two sides from 900 px of page,** the width at which Activity already had two columns. Under that, and on every phone, the
  parts follow each other in the order they did before.
- **Coming back:** the list stays as it was left, out of sight, so the same kind, day or "Show all" step is there. The
  page's place is kept for the link at the top and for the browser's Back and Forward, and the focus returns to the row. A
  page opened new starts at its top.
- **Activity** keeps its runs beside the day's spend when no run is open. **Audit and Files** open on their list alone; before,
  the newest row was opened beside it unasked.
- **The payout strip's last year** has its label before its tick when it has only a few steps, so it does not run over the
  line between the sides.

It replaces only the part of these picks that put a chosen record beside its list: MA-217 and MA-214 (1a), MA-381, MA-459, and
MA-184 (1a, the split view). The lists, and what is inside each page, stay as picked.

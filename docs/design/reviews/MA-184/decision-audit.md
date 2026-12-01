# MA-184, part 1: Audit, Files and Activity on the web

An options round. Tue 1 Dec 2026. Part 1 of MA-184's round: Audit, Files and Activity. Part 2, the Admin center, is
`decision-admin.md`.

## The request, in Arun's words

1 Dec 2026: "complete the UI implementation end to end with stub data. Leave the iOS for now", and "Browser only".
His rule of 25 Nov 2026 applies: each planned area gets an options round and his pick before anything is built.

The story is MA-184, "The web app's Audit, Files and Admin center pages work in a browser, with the second check for
the owner's actions". This part covers:

- MA-79: Audit shows every change with who, when and the file behind it.
- MA-149: Audit opens the original file behind each change, through a short-lived link only the right member can use.
- MA-196: Activity shows each run of the agent: what it read, which tools it called, what it proposed and what it cost.
- MA-40: "What changed this week?" lists every change with who and when.

The acceptance drawn: Audit filtered by member, record and date; before and after; the run; a file opened through a
five-minute link; Files; Hide amounts hiding the money; the shared motion. Every member reads these pages. Nothing is
added, corrected or deleted on them (ARCHITECTURE 4.6, 4.10).

## Where it lives

- **The board:** `audit/a · Audit, activity and files.dc.html`, one file with the three options as sections `1a`, `1b`
  and `1c` (`?embed=<id>` shows one, as MA-355's boards do). It loads `support.js` from `ios-v1/` and `tokens.css`,
  `motion.css` and `motion.js` from `ds-v1/`.
- **The frames:** 47 in all, each a browser frame in the web shell as built (the sidebar from 1024 px, More under it,
  the four header pills): 16 for 1a, 16 for 1b, 15 for 1c. Every option draws, at 1440 and at 390, in light and dark:
  Audit with a row opened; the filters; Files and a file opened; Activity and a run opened; Hide amounts on.
- **The ledger:** `audit/ledger.json`, written once for the round (lesson 13): the nine audit rows of the last 7 days,
  the five files, the day's eleven runs, run r-1235 in full, and the sums the boards state. The household and every
  figure of money are `docs/design/figures/household-v4.json`'s; the clock is Mon 26 Oct 2026, 10:05.
- **The round's page:** `options-audit.html` is this part of the round's page, in MA-355's shape, with its root at
  `docs/design`. Its tabs read each board's path from a table in its script, never from the page. The lead merges it
  with `options-admin.html` into `options.html` and publishes the round as one private Artifact.
- **`current/audit-*`:** how these pages look now. The web app has no Audit or Activity page yet: both addresses open
  the shell's "not built yet" page (`audit-app-*`, at 1440 and 390, light and dark). The planned boards are the other
  seven captures (`audit-planned-*` from Web v4 · Audit, activity and files; `audit-activity-*` from Web v4 · Shell
  and chat).
- The boards were written by a generator kept outside the repo; they are flat files and are the record. The round
  changes no token.

## The options

Recommended first. All three draw the same rows, files and runs, the same filters and the same Changes and Files
switch. They differ in where a row's story goes, and in how a file opens.

| | What it is | Best at | Gives up |
| --- | --- | --- | --- |
| **1a · Split view: the list, and the chosen row beside it** | The shell's own two columns. The left one is the list, newest first, in days; the right one is whatever is chosen in it: a change with its before and after, who, when and through what, the run that made it and the file behind it. Files is the second view; Activity is the same split, with the Claude spend and the jobs when no run is chosen. Open shows the file in a viewer over the page: its pages on the left, what was read from it on the right. At 390 the list is the page and a tap pushes the row as its own page. | Going down a week row by row on a laptop; checking an import against its statement, side by side. | On a phone the detail is a second page. The list gets about six tenths of the width. The viewer must draw a PDF's pages inside the app. |
| 1b · A timeline that opens in place | One reading column of days. Each entry is a sentence with its before and after under it. A tap opens the entry where it stands: how it happened, as the run's own steps, and the file, which opens inside the entry. Beside it on a laptop, the range in counts, each line a filter. The same page at 1440 and at 390. | Reading a week as a story; a phone, where nothing is a page away. | No fixed place for the detail: an open entry pushes the rest down, an open run is about 900 px tall, and a file is read at the column's width with what was read from it under the page. It needs the PDF drawn inside the app too. |
| 1c · The ledger as a table | One row is one change, and its columns say it all without a click: when, who, the record, before and after, how, the run and the file. Files and Activity are tables of the same kind. A row opens a sheet over the page, the chat's own kind, for the steps. A file opens in a new tab, in the browser's own viewer. | Seeing a whole week at once and reading down a column. The smallest build: nothing is written to show a PDF. | A change of several fields is squeezed into one cell. At 390 there is no table: the columns fold into 1a's list. An open file leaves the app, with nothing of MyPaisa beside it. |

### Why 1a

- It is the only option where everything the acceptance names for one change is on screen at once: before and after,
  who, when, through what, the run, and the file with Open.
- It is the only one where an import can be checked against its statement side by side: 46 lines on the page, 46 lines
  read from it, ₹4,60,000 in both.
- Going down a week is one click or one arrow key a row, and the detail never moves. In 1b each look moves the page;
  in 1c the steps and the fields past the first are behind a sheet.
- It is the shell's own `.mp-cols` grid, so the page behaves at every width the way Home and the Projection do, and
  it is the shape an iPhone and an iPad already have for a list and its detail, so the app's boards can follow the
  pick without a new idea.
- It keeps the most of what was planned: the planned board's file viewer, and the Activity boards' list and run.

What it costs is real: the PDF renderer (below), and two screens for one look on a phone, where 1b needs one.

## What the build would touch

For any pick, in `web/` only and on stub data:

- Two pages, `/audit` and `/activity`. Both are in the sidebar and under More already (`shell/nav.ts`) and open the
  shell's "not built yet" page today.
- Stub data for the rows, files and runs, taken from `audit/ledger.json`, behind the same kind of source the wealth
  pages read, so the api can take its place later.
- Hide amounts through the shell's privacy switch, and the four header pills in each page's head.
- New ids in `web/src/lib/test-ids.ts`; a stylesheet beside `shell.css`.
- The boards: `app-v1/Web v4 · Audit, activity and files.dc.html` is replaced by the picked option with its remaining
  states; Browser · Activity and Browser · A run on `Web v4 · Shell and chat.dc.html` are redrawn to it; the trace
  rows of MA-184, MA-79, MA-149, MA-196 and MA-40 name the picked boards.

By option:

- **1a:** a list, a detail pane, a file viewer as a dialog with a focus trap. Showing a PDF's pages inside the app
  needs a PDF renderer: `web/package.json` has none today, so it is a new dependency. Once the api is real the app
  fetches the file through the five-minute link, so the documents host joins `connect-src` in the app's content
  security policy (`web/vite.config.ts`; `img-src` already allows `blob:`).
- **1b:** a timeline, the counts as filters, and the same renderer for the inline viewer.
- **1c:** a table and a sheet (the chat sheet's dialog, reused). No renderer and no change to the policy: Open is a
  link to a new tab.

## His to settle with the pick

1. Is the member filter who made the change (drawn, as "Made by"), with the header's Household pill deciding whose
   records are counted? Or should it be whose records the change touched? ARCHITECTURE says only "filters by member".
2. Is a file opened shown among the changes (drawn: a row in lighter type, because each opening is an audit row), or
   only behind a filter? Two of the nine rows drawn are openings.
3. A statement's import is one row for its Confirm (46 instalments, as the planned boards draw it), not 46 rows.
4. Audit's figures stay in the currency they were recorded in, whatever the currency pill says (drawn so: ₹4,60,000
   stays in rupees). A before and after is a recorded fact; converting it at today's rate would misstate it.
5. Asha is not an admin, so she has sent no file. May she open the statement behind a change to her own fund?
   ARCHITECTURE 4.6 says a member opens their own files, written before only admins could send one (MA-307, MA-308).
   Only Arun's view is drawn.
6. The range opens on the last 7 days (drawn). "This week" on a Monday would be one day.
7. For 1a or 1b, is one new dependency to draw a PDF's pages inside the app acceptable? 1c avoids it.

Carried as drawn, with no question put: Audit and Activity stay two pages, as the sidebar has them; the lists count
"rows", since a file opened is a row and changes nothing; a run's cost is masked under Hide amounts, as the iPhone
board masks it; an opened file is not masked, being the member's own document.

## Found along the way

- **The planned Audit boards disagree with the figure set.** `Web v4 · Audit, activity and files` and
  `iPhone v4 · Audit, activity and files` (MA-279) draw row #1844, the Monzo savings, at 09:12, where
  `household-v4.json`, Home, the chat and run r-1235 all have 09:41. They draw row #1843 as a Pune flat correction of
  ₹95,00,000 to ₹96,50,000, where the set holds the flat at ₹1,10,00,000 with its valuation overdue, and its one
  correction in place is Home, Reading, £415,000 to £428,000 at 09:52. The web board also calls the mortgage £246,743
  (that is every debt; the mortgage is £224,353) and gives the NASDAQ 100 ETF £18,420 (the set: £512). This round's
  boards follow the figure set and keep the two row numbers that agree with it (#1842, #1844); `ledger.json` lists
  each difference. The web board goes with the pick. The iPhone board keeps the errors until its own round.
- **The 09:00 check-ins run** sends two cards in the figure set (Home, Reading and Flat, Pune). Browser · Activity
  says one. Drawn as two.
- **`ds-v1/lucide.js` still joins an icon's shapes into one path** (MA-356), so a later shape that opens with a
  relative move starts from the wrong point. This board draws each icon from the web app's own Lucide package, one
  element a shape.
- **Search** is on the planned board as a row. It is not in this part: the shell's ⌘K palette is the web's search
  (MA-353), and MA-180 has its own story.

## To draw after the pick

For the picked option only, before the build starts:

- nothing in the range, and a household with no rows or files yet;
- loading, and a page that could not be read;
- a link that has expired, and Open again;
- a file that cannot be shown in the page (a spreadsheet), and one a member may not open;
- a long run (the statement import, r-1227, with its 46 lines), and a run that failed and was retried;
- a change of many fields, and a long record or file name;
- as Asha sees it: a member's rows, and no Admin center in the sidebar;
- the record, member and date menus the option does not draw open;
- keyboard focus on a row and inside the viewer or sheet;
- 1024 px (the narrowest with the sidebar), 600 px and 1920 px. For 1a the intent is that the detail leaves the page
  for its own page when the page is too narrow for both, as at 390; that width is not drawn or measured;
- a deleted record's rows and files, and the weekly check of the chain failing;
- Activity's price freshness holding by holding, and an alarm in the last 7 days (ARCHITECTURE 8.3 names both; the
  boards draw one line for each).

## The iPhone and iPad boards

Arun: "Browser only". Nothing in `docs/design/ios-v1/` changes in this round. The iPhone and iPad boards for Audit,
Files and Activity follow the pick in their own round, and Prototype v5 is not updated (MA-301).

## Not checked

Motion at full frame rate (the screenshots are stills; each frame has a replay on the board); contrast and 25%
brightness (QA on the built code, MA-304); WebKit; any width but 1440 and 390; the round's page as a published
Artifact (opened here from a local server, at 1440 and at 400).

## The pick

Pick: **1a, the split view**. Arun, Tue 1 Dec 2026, asked to take the recommended options, all recommended: "All recommended, ship". The questions this round left open keep the answers it drew, unless Arun says otherwise.

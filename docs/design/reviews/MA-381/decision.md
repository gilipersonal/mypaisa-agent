# MA-381: long lists read at a glance, an options round

Wed 2 Dec 2026.

## The request, in Arun's words

2 Dec 2026, looking at the Assets page's list pane (a card with its own scrollbar, the groups "Property · 4 £623,931"
and "Pensions · 5", each row a monogram, a name, an owner, a country and the figures, under the Kind, Country and Matures
filter pills):

> "This kind of scroll is not looking good, I need a different approach. Check all places where we have used this kind
> of concept and give a different approach, more human centric."

And looking at Budget's spending plan (Groceries £650, Transport £220, Insurance, Eating out, Shopping, Holidays, Health,
Subscriptions, Giving, Family support, India, each a row with "UK 2.5% a year", a figure, "plan" and a chevron, with the
EMIs line and "The months so far" under it):

> "All list views seem to go on forever, they should [use] some other concepts for this, more sophisticated and good on
> the eye."

## Where it lives

- The round's page: `options.html` in this folder. Published as a private Claude Artifact with root `docs/design` by the
  lead: https://claude.ai/artifact/12UEx8cmjVLCgzkbZRy4wK (version 1796243660-f9dd, 2 Dec 2026). Locally: `http://localhost:8811/reviews/MA-381/options.html` with `docs/design` served.
- The boards, each a new file; no existing board is changed:
  - `app-v1/Web v5 · Lists 1a.dc.html`: option a, overview first, open a group (recommended).
  - `app-v1/Web v5 · Lists 1b.dc.html`: option b, a ledger table that folds.
  - `app-v1/Web v5 · Lists 1c.dc.html`: option c, the picture is the navigator.
  - `ios-v1/iPhone v5 · Lists 1a.dc.html`, `1b`, `1c`: the same three on iPhone.
- `current/`: the look today, captured from the boards on Wed 2 Dec 2026: Assets and debts 1a boards g1 (the list
  beside the summary, light and dark), g11 (an asset with amounts hidden, a loan in dark, and the page scrolled with the
  list scrolling on its own) and g17 (a kind with more rows than fit); Budget 1a's spending list at desktop in light and
  dark, and its thirteen-categories board at desktop and phone.
- `tokens.css`: the snapshot of `docs/design/ds-v1/tokens.css` on the day. The round changes no token.

## The inventory: where a list scrolls in a box, or runs on

| Where | What it does today | Files |
| --- | --- | --- |
| Assets and Debts, the list pane | A card that keeps its place (sticky) and scrolls on its own from 700 px wide: `max-height: calc(100dvh - 2*var(--stuck))` on `.lcol`, `overflow: auto` on `.lp` | `web/src/lib/components/records/ListPane.svelte`, `web/src/lib/styles/records.css` (`.adp .lcol`, `.adp .lp`), `AssetsScreen.svelte`, `DebtsScreen.svelte`; drawn on purpose on `Web v4 · Assets and debts 1a` g11 (the fake thumb), with g1 and g7 |
| Audit, the detail column | Scrolls on its own beside the rows | `web/src/lib/styles/audit.css` (`overflow-y: auto` near line 1126), `AuditPage.svelte`, `RowDetail.svelte`; `Web v4 · Audit, activity and files 1a` |
| Audit, the Record filter's menu | A long menu that scrolls on its own | `audit.css` (near line 134), `RecordChoices.svelte` |
| Budget, the spending plan | Thirteen flat rows with no fold, on purpose (board 19), each repeating its inflation key | `web/src/lib/components/budget/` (`Ledger.svelte`, `CategoryRow.svelte`, `MonthsSoFar.svelte`); `Web v4 · Budget 1a`, `Web v4 · Budget` |
| Budget, the EMIs, the income groups and the months so far | Flat lists; the months grow by one a month for good | the same |
| Plans, the timeline lanes | About 30 items with the real household's counts | `web/src/lib/components/plans/PlansView.svelte` |
| Audit rows, Files and Activity runs | Grow without limit | `RowList.svelte`, `FileRows.svelte`, `RunRows.svelte` |
| The Admin center's security log, Alerts and Spend | Grow without limit | `web/src/lib/components/admin/` |

The real household's shape: 93 assets (Deposits 34, Investments 33, Cash 17, Pensions 5, Property 4), 10 debts, 30
plans, 13 budget lines a month, and Indian deposits that mature on many dates. The boards draw those counts with
made-up figures; the members are Akash (admin), Mashu and Mani.

## The options

Each option draws Assets at desktop and at 390, Budget's spending plan at desktop and at 390, Audit at desktop (a list in
time), Assets on iPhone, light and dark, a state with amounts hidden and the smallest household (five records).

### a. Overview first, open a group (recommended)

Each list page opens on its groups, never its rows. On Assets the five kinds are one line each: the count, the total,
the share as a bar and one plain sentence ("3 mature this month · 18 in 2027"). Opening a kind shows its eight largest
(five on a phone) in the page's own flow, then one line for the rest ("The other 26 deposits · £66,753") and "Show all
34 deposits", which opens a page of its own: search, an order, two filters, the rows grouped by the months they mature
in, and the next twenty added in the page. What needs a look and what matures next sit beside the kinds. Budget's
thirteen lines become eight tiles, the seven largest plans each with spent against plan, and "Other 6"; a tile opens its
detail in the page, where the inflation key now lives. Audit shows today open and every day before it as one line, a
statement's 19 rows as one run, and a row's detail opens in place.

- Best at: it answers Arun's two complaints directly. Nothing scrolls inside a card; no list is ever more than eight
  rows before the reader asks for more; the summary comes first, as rule "the summary first" asks. It reuses today's
  rows, chips, hero and pills, so the build is mostly layout. It carries to every list: Activity, Files, the security
  log (days and runs), Plans (years), Debts (kinds).
- Gives up: one more tap to reach a row than today; the side-by-side list and record of MA-217 1a gives way to a record
  that opens as its own page (or in place). "Show all" is a second page per kind to build.

### b. A ledger table that folds

Every asset in one well-set table (TanStack Table, as ARCHITECTURE §8.4 names) that scrolls with the page. Kinds are
folded to a total line each; an open kind shows twenty rows and "Show the next 14"; sort by a column, search across
every kind, column filters, and a kind's header stays under the window's top edge while its rows pass. Budget's thirteen
lines stay whole in a two-column table with spark bars, half as tall as today. Audit is the same table with its days as
headers.

- Best at: density and control. Every row is reachable by search or sort; it suits an admin who reconciles, and it is
  the most direct use of the stack the plan already names.
- Gives up: it is still a long list once a kind is open, so it answers "scroll in a box" better than "goes on forever";
  it is the least warm of the three, and on a phone the table folds to two-line rows that look like today's list.

### c. The picture is the navigator

A bar of what we own by kind sits at the top; picking a kind shows only that kind. For deposits a second picture, when
they mature, picks a period, and at most eight rows follow, then "See all 34". Budget becomes a ranked bar chart (plan as
the outline, spent as the fill), the five largest then "Other 8"; the months become a strip of columns and the EMIs one
stacked bar. Audit gets a strip of entries a day for five weeks; picking a day shows that day.

- Best at: the most "good on the eye"; the shape of the money is seen before any row, and two taps reach any of 34
  deposits.
- Gives up: the most to build (charts that are also controls, with their keyboard and screen-reader paths); a figure is
  read from a picture first, which is less exact; picking hides the other kinds, so a member who wants "everything" has
  one more step; with amounts hidden the picture still shows proportions.

## Recommended: a

It is the only option where both of Arun's complaints go away everywhere with one rule a member can learn: a page shows
its groups, a group shows its first eight, and "Show all" is a page, never a box. It keeps the house style of the boards
Arun has already picked (the hero, the rows, the chips, the pills), so the change reads as calmer rather than different,
and it carries unchanged to the iPhone (a List of DisclosureGroups). Option c's composition bar could later sit above
a's kinds as a summary without changing the pattern.

## What the build would touch (option a)

- `web/src/lib/styles/records.css`: drop the sticky, height-capped, scrolling `.lcol` and `.lp`; add the kinds list, the
  "Show all" footer and the per-kind page.
- `web/src/lib/components/records/`: `ListPane.svelte` becomes the kinds list (one open at a time); a new per-kind page
  and route (`/assets/<kind>`, `/debts/<kind>`); `AssetsScreen.svelte`, `DebtsScreen.svelte`, `SummaryHero.svelte`.
- `web/src/lib/components/budget/`: `Ledger.svelte` and `CategoryRow.svelte` become the tiles and the opened tile's
  detail (the in-place correction moves there); `MonthsSoFar.svelte` shows the last three and "All months".
- `web/src/lib/components/audit/` and `web/src/lib/styles/audit.css`: days as cards, runs folded, `RowDetail.svelte`
  opening in place instead of the scrolling column; `RecordChoices.svelte` becomes a search in a sheet.
- `PlansView.svelte`, Files, Activity and the Admin center's security log, Alerts and Spend: the same shape.
- The boards before the code (rule 4): `Web v4 · Assets and debts 1a` g1, g7, g11, g17, `Web v4 · Budget 1a` board 19 and
  the `Web v4 · Budget` boards, `Web v4 · Audit, activity and files 1a`, `Web v4 · Plans tab 3a states`, and
  `iPhone v4 · Assets and debts`, `iPhone v4 · Budget`, `iPhone v4 · Audit, activity and files` redrawn to the pick;
  `ARCHITECTURE.md` §8.4's list paragraph (TanStack Virtual for long lists is no longer needed on these pages).
- Design system: the kinds row, the category tile and the day card would become shared classes in `ds-v1` (a proposal;
  no token is added or changed).

## Pick

Pick: **a, overview first, open a group**, by Arun on 2 Dec 2026 (in this session, from the published round).

Settled with the pick (Arun, 2 Dec 2026):
- A record keeps the side-by-side split on wide screens (MA-217 1a): the record opens beside the groups; only the
  list's own scroll box goes.
- With amounts hidden, the group tiles keep their shares and bars, as today's Assets board does.

# MA-446: interactive charts at the top of Assets and Debts

## The request

Arun, 20 Dec 2026: "for both assets and debts, at a top level, I need some graphs and charts or charts, whatever is
the best, which will be interactive so that I can tap on it or do something and see the valuation. Think of something
better and give me some options. Both assets and debts. Debts I see and graph and chart already present in the debts
screen, but it needs to be interactive."

What is there today. On the picked boards (`app-v1/Web v4 · Assets and debts 1a.dc.html`, Browser · Assets and
Browser · Debts, and `ios-v1/iPhone v4 · Assets and debts.dc.html`) and in the code (`AssetsScreen.svelte`,
`DebtsScreen.svelte`, `SummaryHero.svelte`, `LineChart.svelte`), Assets has no chart: the navy total with Liquid now,
Fixed term and Locked, and Whose and where as two lists. Debts has the run-off line on its navy hero (`RunoffChart`,
drawn by `LineChart.svelte`), which does not respond to a tap, a pointer or a key. The local stack was not started for
this round (no `node_modules` in the worktree), so there is no capture. The host page's "Today, as picked" tab opens
the picked board, which is drawn on the earlier figure set.

## The round

Artifact: https://claude.ai/artifact/APf8ttiYnoF5ohLPKPJZmw (private, created 20 Dec 2026, version 1797759053-dbcf).
`root: docs/design`) and writes its link here.

Host page: `options.html` in this folder. Boards:

- `docs/design/app-v1/Web v4 · Assets and debts charts.dc.html`: options A (`#A`), B (`#B`), C (`#C`) and each
  option's states (`#states`).
- `docs/design/ios-v1/iPhone v4 · Assets and debts charts.dc.html`: options A, B and C.

| Option | Web | iPhone |
| --- | --- | --- |
| **A, recommended** | `Browser · Assets charts · Option A · Light`, `Browser · Debts charts · Option A · Light`, `Browser · Assets charts, phone · Option A · Dark`, `Browser · Debts charts, phone, the line read · Option A · Dark`, `Browser · Assets charts, amounts hidden · Option A · Light`, `Browser · Debts charts, phone, amounts hidden · Option A · Light`, four states | `iPhone · Assets charts · Option A · Light`, `iPhone · Debts charts · Option A · Light`, `iPhone · Assets charts · Option A · Dark`, `iPhone · Debts charts, the line read · Option A · Dark`, `iPhone · Debts charts, amounts hidden · Option A · Dark`, `iPhone · Assets charts, amounts hidden · Option A · Light` |
| B | `Browser · Assets charts · Option B · Light`, `Browser · Debts charts · Option B · Light`, `… phone · Option B · Dark` (both pages), four states | `iPhone · Assets charts · Option B · Light` and `· Dark`, `iPhone · Debts charts · Option B · Light` and `· Dark` |
| C | `Browser · Assets charts · Option C · Light`, `Browser · Debts charts · Option C · Light`, `… phone · Option C · Dark` (both pages), four states | `iPhone · Assets charts · Option C · Light` and `· Dark`, `iPhone · Debts charts · Option C · Light` and `· Dark` |

Figures are illustrative, from household-v5 as the engine composes it (`backend/tests/golden/assets/` and
`backend/tests/golden/home/`, Wed 2 Dec, £1 = ₹110.18): we own £1,178,527 (₹12,98,50,155), we owe £319,303
(₹3,51,80,790), net worth £859,224. By kind: Property £654,913, Pensions £202,962, Investments £176,058, Deposits
£122,886, Cash £21,708. By owner: Akash £692,887, Mashu £379,326, Mani £106,314. By country: UK £699,306, India
£479,221. Nine loans, the mortgage £223,080 (69.9%); owed by Akash £200,007 and Mashu £119,296. The run-off month by
month and the records' path ahead come from the figure set's own ledger (`figures/make_future_plans_v5.py`), run with
no plans. Kind by owner and kind by country are summed from household-v5's records and rounded to the engine's totals.
Members are the test names Akash (admin, signed in), Mashu and Mani. The household's real figures appear nowhere.

### What every option keeps

- The chart sits at the top of the page, above the list and the navy total, which keep their places.
- Every figure is the engine's. A tap only reads and opens: nothing is created, corrected or deleted from a chart
  (rule 4).
- Amounts hidden masks every amount, axis label and reading; shares, shapes and months stay.
- Under Reduce Motion nothing slides: the lift, the dimming and the cursor land at once.
- The list beside or under each chart is its legend, its table and the keyboard's path. Colour is never the only
  signal: each part is named in the list.
- The colours are the house chart tokens in their fixed order; no new token. The light set passes the dataviz
  validator on the surface. The dark set fails only its lightness band (all five are lighter than the band), on
  purpose: they are tuned for 25% brightness (MA-181). Separation and contrast pass.

### Option A, recommended: what it is made of, a bar you tap

A card at the top of each page holds one bar of the whole, split by a switch: Kind, Owner or Country on Assets; Loan,
Member or Country on Debts. A tap on a part, or on its row in the list, chooses it. The rest steps back and the part's
panel opens with its figure in pounds and rupees, its share, what it holds (Whose and Where for a kind, its kinds for an
owner or a country, each loan for a member) and one button to where it lives: Open Property, See Akash's view, Show
only India, Open the loan. A second tap opens it, Esc or × clears it. Whose and where folds into the switch. On Debts,
the loans are coloured by kind of loan, and each loan is its own part. Debts' run-off on the hero stays where it is and
now reads any month under a finger, the pointer or ← →: what is left, which loans still run, and the rupees at today's
rate.

- **Best at:** it answers "tap it and see the valuation" most directly, for every kind, owner, country and loan.
  Lengths read exactly, even Cash at 1.8%. It is the same chart at 320 and at 1920, and most of its figures are
  composed today.
- **Gives up:** it shows today only, so how the total moved is not on it (that is B).

### Option B: month by month, a line you scrub

Time leads. Assets opens on what we own, owe and are worth, month by month, over 5, 10, 20 or 30 years. Debts opens
on what is owed as each loan is paid, stacked by kind of loan to debt-free in Oct 2045. A finger, the pointer or the
arrow keys move a cursor and the reading follows it. On Debts a band chooses its kind of loan and lists each loan that
month, and a dot under the axis is a loan's last payment.

- **Best at:** it shows direction: how fast the debts fall, when each loan ends, what the records become. Debts' chart
  is the one Arun already has, made fully interactive.
- **Gives up:** nothing behind today is on record, so the past starts empty and grows a month at a time. Ahead is the
  records alone: close to the Projection, but not it, and the board says so. Small parts (a cash account, Monzo Flex)
  are hard to tap.

### Option C: round the ring, Home's ring one level deeper

Home's double ring (MA-359) on both pages. On Assets the inner ring is each kind and the outer ring is whose it is; a
tap fills the centre with the kind and opens its owners in the list, and a tap on an owner's arc reads their share. On
Debts the inner ring is each loan, coloured by its kind, and the outer ring is whose it is. Debts' run-off on the hero
reads any month, as in A.

- **Best at:** it reuses the ring Home already has (`home/charts/ring.ts`, its keyboard path, its masks), so the build
  is the smallest and the three pages look alike.
- **Gives up:** angles read worse than lengths. Cash at 1.8% and Monzo Flex at 0.1% are slivers you can only choose
  from the list. It repeats what Home's ring already shows, and it has no country split.

### Why A

Arun asked to tap a part and see its valuation, on both pages, and to make Debts' chart interactive. A does both:
every part he can name has its panel in pounds and rupees with one tap, and the run-off he already has reads any
month. B is the better answer to "how is it moving", but its past needs a new stored record, so on day one it would
draw only the future. C is cheapest, but it repeats Home and loses the small parts. B's Debts chart can join A later
as the run-off's own card without changing anything else.

## Figures: what the engine composes, and what a backend change must add

| Figure | A | B | C | Today |
| --- | --- | --- | --- | --- |
| What we own by kind, by owner, by country | yes | | kinds | engine: `byKind`, `whose` in GET /v1/assets |
| Each loan's balance and share | yes | | yes | engine: own-owe on Home; the Debts stub's rows |
| The rupee figure beside each part (a kind, an owner, a country, a member's debts) | yes | | yes | backend: the page carries one currency; add an `alt` to each part |
| Kind by owner, kind by country | yes (the panel) | | yes (outer ring) | backend: a cross-tab in the assets summary |
| Debts by country | yes | | | backend: a sum by the loan's country |
| The run-off's shape | yes | yes | yes | engine: `RunoffChart` (points from 0 to 1) |
| The run-off's amount for each month, by loan | yes (the reading) | yes (bands, reading, dots) | yes (the reading) | backend: amounts by month and loan beside the points |
| What we own, owe and are worth, month by month ahead | | yes | | backend: the ledger Home's Invested against owed reads, with amounts by month |
| What we own and owe at each past month end | | yes | | backend: a month-end snapshot record and a scheduled job (new) |

## What the build touches (for the option picked)

- Web: a new chart card at the top of `AssetsScreen.svelte` and `DebtsScreen.svelte` (A: a composition bar and its
  panel; B: two LineChart variants with a scrub; C: the ring from `home/charts/` made generic). `SummaryHero.svelte`
  and `LineChart.svelte` gain a scrub for the run-off (A, C). The view models in `#lib/wealth/records.ts` gain the
  fields above, and their stubs and tests change with them. Selectors go in `web/src/lib/test-ids.ts`.
- iOS: Swift Charts (A: a stacked `BarMark` with `chartXSelection`; B: `LineMark` and `AreaMark` with
  `chartXSelection`, a `RuleMark` and a selection haptic; C: `SectorMark` with `chartAngleSelection`), with matching
  ids in `TestIDs.swift`.
- Backend: the composer fields in the table, for the option picked (`wealth/assets.py`, the Debts composer when it
  lands, `wealth/charts.py`), with goldens for both doors.
- Records: the trace row, ARCHITECTURE §8.3 and §8.4, and the Jira story, after the pick (plan-sync rule 5).

## Pick

Option A, Arun, 20 Dec 2026: "Option A". A bar you tap on Assets (Kind, Owner, Country) and on Debts (Loan, Member, Country), each part's panel with £ and ₹, its share and one button to where it lives, and the Debts run-off read at any month. Built on the web and the backend; iOS when Arun says.

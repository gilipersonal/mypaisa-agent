# MA-217: Assets and debts on the web

An options round. Tue 1 Dec 2026. It covers MA-217 (Assets, one asset, a deposit, correcting a value) and, because
both live on one planned board file, MA-214 (Debts and one loan).

## The request, in Arun's words

1 Dec 2026:

> complete the UI implementation end to end with stub data. Leave the iOS for now

His rule of 25 Nov 2026 holds: each planned area gets an options round and his pick before it is built. For this round
he chose "Browser only": the options are drawn on browser boards at desktop (1440) and at phone width (390). The
iPhone and iPad boards in `docs/design/ios-v1/` are not touched here; they follow the pick and are redrawn when iOS
starts.

The stories: MA-217, "The Assets and one-asset screens show value, XIRR with its working, the event timeline and
files, at every door", and MA-214, "The Debts and one-loan screens show what is owed, how it runs off and when each
loan ends, at every door". The acceptance: Assets filters by kind, member, country and maturity window; one asset shows
its value series, XIRR with its working, its events and files, and in-place correction of editable figures; debts show
what is owed, how it runs off and when each loan ends.

## Where it lives

- The boards, one per item, each with options `1a`, `1b`, `1c` (`?embed=<id>` shows one), in this folder:
  `a · Assets and one asset.dc.html` and `b · Debts and one loan.dc.html`.
- The round's page: `options.html`, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/EWUcMrVk2Ze22TC8QTh5xv (published Tue 1 Dec 2026).
- `current/`: the planned boards as they stand (`docs/design/app-v1/Web v4 · Assets and debts.dc.html`, drawn on
  MA-193 before the shell changed): Assets at 1440 and 390 in light and dark, and An asset, A deposit, Correct a
  value, Debts and A loan at 1440. The web app has no Assets or Debts page yet: both addresses show the shell's "is
  not built yet" page.
- `tokens.css` here is the snapshot of `docs/design/ds-v1/tokens.css` on the day; the round changes no token.
- The boards were drawn from a generator kept outside the repo; the boards are flat files and are the record. Every
  figure comes from `docs/design/figures/household-v4.json` (Mon 26 Oct 2026, £1 = ₹112.50, after the 09:41 Monzo
  record), worked out with the planned board's own rules, and matches it: £691,694 owned, £246,743 owed, XIRR 10.7%.

## What every option keeps

- The web app as built: the sidebar from 1024 px; under it the tabs Chat, Home, Assets, Projection, More, with Debts
  under More; the head's four pills (whose view, the currency, the appearance, Hide amounts); the chat as a sheet.
- Create in the chat, correct in place: no Add button, form or empty row and no delete on any screen. An admin
  corrects an editable figure in place (the tap, a before → after line with Save, the saved figure with its audit
  line). Update and Ask open the chat sheet on the record.
- Only admins write: a member who is not an admin sees no pencil, no Save and no Update.
- The summary first, detail one tap away. Every figure is the engine's or the registry's.
- Amounts hidden: every amount is a block at its own width, on a chart's axis and labels and inside a sentence too.
- Nothing a member must read is in `--mp-ink-3`; targets are 44 px; the boards load the shared motion.

## The options

Recommended first in each item. The same three ways are drawn for both items, so one pick can serve both.

### a · Assets, one asset, a deposit and correcting a value (MA-217)

| | What it is | Trade-off |
| --- | --- | --- |
| **1a · The list, and the record beside it** | One screen, two panes. The list of all 17 records stays at the left, grouped by kind with its totals and three filter pills. The pane beside it is the summary (what we own, by kind, what matures next, whose and where) until a record is chosen, then that record on one sheet: value and chart, figures, XIRR with the working one tap away, events, files. On a phone the list is a page and a record is the next page. | A new layout for the web app, the first page that is not cards in two columns, with the list scrolling on its own beside the record. The working and the long lists start folded. The record has about 690 px at 1440. |
| 1b · Summary first, a page for each record | The planned boards in the built shell: the navy total, every record in cards by kind in two columns, what matures next. A row opens the record's own page, with XIRR's working open in its card. | Every look at a record is a page away and back. Assets is about one and a half screens tall at 1440. A filter empties whole cards, so the columns reflow. |
| 1c · By date, a ledger for each record | Assets answers when each thing can be used: now, on a maturity date, at 57, or on no date; the bar across the top is the maturity window and filters the list. A record's page is its ledger: every dated flow, XIRR as the ledger's own result, a line for today, then what the terms say comes next. A correction is its newest row. | Three quarters of what is owned has no date, so the bar is lopsided. Kind becomes a filter, not the page's shape. The bar and the ledger are both new to build, and a ledger is long on a phone. |

Why 1a: the household has 17 records, few enough to keep in view. What people come here to do is look a record up,
check it and sometimes correct it, and 1a makes each of those one click with the list still beside them. A correction
moves the list row, its kind's total and the summary where it can be seen. It is still summary first, because the pane
is the summary until a record is chosen, and on a phone it is the list and page people already know.

His to settle with the pick:

- **The member filter.** The acceptance lists one. Every option leaves it to the head's whose-view pill, so Assets has
  no second member control. Whose view shows a member's records and their share of the joint ones; it is not "every
  record this member has a hand in, at full value". If he wants that as well, it is a fourth filter pill.
- **The kinds.** Home's five (Property, Pensions, Investments, Deposits, Cash), so the LIC policy sits under Deposits.
  The planned board had Deposits and PPF, and Policies, apart.
- **Matures** counts the age a pension unlocks (After 5 years) as well as a deposit's end.
- **In 1a** no record is chosen on arrival, so the summary shows first.

### b · Debts and one loan (MA-214)

| | What it is | Trade-off |
| --- | --- | --- |
| **1a · The list, and the record beside it** | The same two panes. The four debts stay at the left, each with how much of it is repaid, with what is coming up under them. The pane beside them is what we owe and how it runs off until a loan is chosen, then that loan on one sheet: its balance against its plan, its terms, interest against principal by year, the prepayment what-ifs, its events and files. | With four debts the list is short, so the left column carries Coming up. The split by year and the what-ifs make a long sheet. |
| 1b · Summary first, a page for each record | The planned boards in the built shell: the navy total with its run-off line, then the loans, the card and what is coming up in cards. A row opens the loan's own page. | A page away and back for each loan. Each loan's end date is a small chip on its row. |
| 1c · By date, a ledger for each record | A bar for each loan from today to the day it ends, soonest first, with what its end frees each month, over what we owe on the same years; then every date ahead in order. A loan's page is its ledger: each year's EMIs split into interest and principal, a line for today, then the schedule to the last EMI. | The total and its three figures are a quiet strip, not the navy card. The payoff bars and the ledger are new to build, and a 16-row ledger is long on a phone. |

Why 1a: one pattern for Assets and Debts, to learn and to build. 1c's payoff bars are the clearest single answer to
"when each loan ends" and could be added to 1a's summary pane later without changing the pick.

His to settle with the pick:

- Whether Debts takes the same pick as Assets. They are drawn so they can differ; the recommendation is the same.
- **The rate typed in the correction frame, 8.25%, is for the drawing only.** It is not in the figure set, and no frame
  shows what follows from it. If the saved state is wanted on a board, `make_household.py` gains a debt correction
  first and the board cites the set.
- What Update says first in the chat. Drawn: the open check-in when the record has one (Home, Reading's valuation),
  otherwise a "What changed?" question with three answers (HDFC). The flows themselves are MA-201's and MA-209's.

## What the build would touch

In `web/`, on stub data, with no backend change:

- **Pages:** `web/src/routes/assets/+page.svelte` and `web/src/routes/assets/[id]/+page.svelte`;
  `web/src/routes/debts/+page.svelte` and `web/src/routes/debts/[id]/+page.svelte`. The sidebar and the tabs already
  name both (`web/src/lib/components/shell/nav.ts`).
- **Components:** `web/src/lib/components/assets/` and `web/src/lib/components/debts/` (the list, the record, the
  filter pills on the head pills' own menu and sheet, the charts in the house style).
- **The stub:** `web/src/lib/stub/` gains each record's detail from the figure set: value series, dated flows and the
  XIRR's steps, events, files, loan schedules. The seam is the wealth source the Home page already reads through
  (`web/src/lib/wealth/`), so the api replaces the stub later and the pages do not change.
- **Correction:** the field, its checks and its before → after line exist (`web/src/lib/components/projection/EditRow.svelte`,
  `web/src/lib/wealth/correct.ts`); the write service is MA-201's.
- **Shared:** `web/src/lib/test-ids.ts` with `ios/MyPaisaCore/Testing/TestIDs.swift`, and a stylesheet under
  `web/src/lib/styles/`.
- **By option:** 1a adds a list-and-record layout (two panes from about 700 px of page, the list keeping its place,
  an address for each record). 1b adds nothing new: cards on `.mp-cols`. 1c adds the availability bar, the payoff
  bars and the ledger table.
- **Boards first:** the picked option is carried into `docs/design/app-v1/Web v4 · Assets and debts.dc.html` with its
  remaining states before any code, and the trace rows of MA-217 and MA-214 are set to picked.

## To draw after the pick

For the picked option only, before the build starts:

- **Empty:** no assets yet; no debts (nothing owed).
- **Loading:** the list, the summary and a record, as skeletons.
- **Stale prices:** investments valued at a close older than the last one.
- **Error:** the records could not be read; one record could not be read; a correction refused, with its reason.
- **A long holding name**, and a long account name, in the list and as a record's title.
- **Many holdings, with More:** a kind with more rows than fit.
- The Kind and Country menus open; a list row with keyboard focus; a record's address that is not found.
- Each kind of editable figure in its three states: a rate, a date, a number of shares, a principal.
- Whose view set to Me and to Asha; rupees chosen in the head.
- The other records: a pension, a cash account, the mortgage, the car loan, the Barclaycard. The Infosys record with
  no history is MA-215's own round.
- The widths between: 1024 with the sidebar, and 600 to 1023 with the tab bar.
- The saved state of a loan's rate, once the figure set holds that correction.
- The iPhone and iPad boards, when iOS starts.

## Found along the way

- **Units give the value away.** The planned board draws no asset page with amounts hidden. As its figures are
  written, the line "6,437.512 units × ₹87.30" and the chip "SIP ₹10,000" would stay in view, and the value can be
  worked out from them. The options hide the units and the SIP amount; the build must mask them too.
- **Liquid, fixed term, locked.** The planned Assets board splits what is owned into Liquid, Notice and Locked, with
  the four fixed terms inside Locked (£654,098). Home, as built, says Liquid now, Fixed term and Locked (£630,428).
  The options follow Home.
- **A masked amount.** The built app draws the currency and four dots; the boards draw a block at the figure's width.
  The options follow the boards.
- **Icons.** `docs/design/ds-v1/lucide.js` joins an icon's sub-paths into one path, so a relative move starts from the
  wrong point (MA-356). These boards draw each sub-path as its own path.
- **The planned boards' shell is the old one:** the chat as a column, a lone eye button in the head, four tabs on a
  phone. Whichever option is picked, the board is redrawn in the shell as built.

## Not checked

Motion at full frame rate (the screenshots are taken with motion off); contrast and 25% brightness (QA on the built
code, MA-304); WebKit; the widths between 390 and 1440, where the two panes of 1a are described and not drawn; the
keyboard order; the published Artifact, which the lead publishes.

## The pick

Pick: **1a, the list, and the record beside it, for Assets and for Debts alike**. Arun, Tue 1 Dec 2026, asked to take the recommended options, all recommended: "All recommended, ship". The questions this round left open keep the answers it drew, unless Arun says otherwise.

**Replaced in part on 23 Dec 2026 (MA-473, 1a):** an open record or loan has the whole page, with no list beside it. The rest of this pick stands (`docs/design/reviews/MA-473/decision.md`).

## Carried into app-v1

Tue 1 Dec 2026. The pick is carried into the web app's board set as a new file, `docs/design/app-v1/Web v4 · Assets
and debts 1a.dc.html`, the way MA-359 carried MA-355's pick c 1a into `Web v4 · Home charts.dc.html`: it loads
`./support.js`, `tokens.css`, `motion.css` and `motion.js` from its own folder, its frames are titled `Browser · …`,
and each group of frames names its Jira keys. The planned board, `Web v4 · Assets and debts.dc.html`, is left as it
was; the new file's intro says which of its boards it supersedes. It holds 102 frames in 22 groups: option 1a's 34
frames from both items, and 68 frames of the states listed above under "To draw after the pick".

### The picked frames, under their app-v1 titles

Each is the round's `1a · Browser · …` frame without the option's number, drawn by the round's own generator. Item b's
"Update opens the chat" is `A loan, Update opens the chat`, since a title is used once in a file.

- `Browser · Assets · Light`
- `Browser · Assets · Dark`
- `Browser · Assets, filtered, the Matures menu open · Light`
- `Browser · Assets, amounts hidden · Dark`
- `Browser · An asset · Light`
- `Browser · An asset, the working shown · Dark`
- `Browser · A deposit · Light`
- `Browser · A deposit · Dark`
- `Browser · Correct a value · Light`
- `Browser · Correct a value, saved · Dark`
- `Browser · A deposit, as a member who is not an admin · Light`
- `Browser · Update opens the chat · Light`
- `Browser · Assets, phone · Light`
- `Browser · Assets, phone · Dark`
- `Browser · Assets, the Matures sheet, phone · Light`
- `Browser · An asset, phone · Light`
- `Browser · An asset, scrolled to the working, phone · Dark`
- `Browser · A deposit, phone · Light`
- `Browser · Correct a value, phone · Light`
- `Browser · Correct a value, saved, phone · Dark`
- `Browser · An asset, amounts hidden, phone · Dark`
- `Browser · Debts · Light`
- `Browser · Debts · Dark`
- `Browser · Debts, amounts hidden · Dark`
- `Browser · A loan · Light`
- `Browser · A loan · Dark`
- `Browser · A loan, correcting the rate · Light`
- `Browser · A loan, as a member who is not an admin · Light`
- `Browser · A loan, Update opens the chat · Dark`
- `Browser · Debts, phone · Light`
- `Browser · Debts, phone · Dark`
- `Browser · A loan, phone · Light`
- `Browser · A loan, scrolled to the split and the what-ifs, phone · Dark`
- `Browser · Debts, amounts hidden, phone · Light`

### The states, by the item of the list they draw

**Empty: no assets yet; no debts (nothing owed)**

- `Browser · Assets, no assets yet · Light`
- `Browser · Assets, no assets yet, phone · Dark`
- `Browser · Assets, no assets yet, as a member who is not an admin · Light`
- `Browser · Debts, nothing owed · Dark`
- `Browser · Debts, nothing owed, phone · Light`

**Loading: the list, the summary and a record, as skeletons**

- `Browser · Assets, loading · Light`
- `Browser · An asset, loading · Dark`
- `Browser · Assets, loading, phone · Dark`
- `Browser · An asset, loading, phone · Light`

**Stale prices**

- `Browser · Assets, three prices a close behind · Light`
- `Browser · An asset, its price a close behind · Dark`
- `Browser · Assets, three prices a close behind, phone · Light`

**Error: the records could not be read; one record could not be read; a correction refused, with its reason**

- `Browser · Assets, could not be read · Light`
- `Browser · Assets, could not be read, phone · Dark`
- `Browser · An asset, could not be read · Dark`
- `Browser · Correct a value, typed what cannot be saved · Light`
- `Browser · Correct a value, not saved: the record moved · Dark`

**A long holding name, and a long account name, in the list and as a record's title**

- `Browser · An asset, long names · Light`
- `Browser · A cash account, a long name at 1024 · Dark`
- `Browser · Assets, long names, phone · Light`
- `Browser · An asset, long names, phone · Dark`

**Many holdings, with More**

- `Browser · Assets, a kind folded under More · Light`
- `Browser · The list, More opened · Dark`
- `Browser · Assets, a kind folded under More, phone · Light`

**The Kind and Country menus open; a list row with keyboard focus; a record's address that is not found**

- `Browser · An asset, no record at this address · Light`
- `Browser · An asset, no record at this address, phone · Light`
- `Browser · Assets, the Kind menu open · Light`
- `Browser · Assets, the Country menu open · Dark`
- `Browser · Assets, the Kind sheet, phone · Dark`
- `Browser · Assets, a row focused with the keyboard · Light`
- `Browser · Assets, no record matches the filters · Light`

**Each kind of editable figure in its three states: a rate, a date, a number of shares, a principal**

- `Browser · Correct a rate, the tap · Light`
- `Browser · Correct a rate, typed · Light`
- `Browser · Correct a rate, saved · Light`
- `Browser · Correct a date, the tap · Dark`
- `Browser · Correct a date, typed · Dark`
- `Browser · Correct a date, saved · Dark`
- `Browser · Correct a number of shares, the tap · Light`
- `Browser · Correct a number of shares, typed · Light`
- `Browser · Correct a number of shares, saved · Light`
- `Browser · Correct a principal, the tap · Dark`
- `Browser · Correct a principal, typed · Dark`
- `Browser · Correct a principal, saved · Dark`

**Whose view set to Me and to Asha; rupees chosen in the head**

- `Browser · Assets, Me · Light`
- `Browser · Assets, Asha · Dark`
- `Browser · Assets, in rupees · Light`
- `Browser · Debts, Me · Dark`
- `Browser · Debts, Asha · Light`
- `Browser · Debts, in rupees · Dark`
- `Browser · Assets, in rupees, phone · Light`

**The other records: a pension, a cash account, the mortgage, the car loan, the Barclaycard**

- `Browser · A pension · Light`
- `Browser · A cash account · Dark`
- `Browser · The mortgage · Light`
- `Browser · The car loan · Dark`
- `Browser · The Barclaycard · Light`
- `Browser · A pension, phone · Dark`
- `Browser · The mortgage, phone · Light`
- `Browser · The Barclaycard, phone · Dark`

**The widths between: 1024 with the sidebar, and 600 to 1023 with the tab bar**

- `Browser · Assets at 1024 · Light`
- `Browser · An asset at 1024 · Dark`
- `Browser · Assets at 768 · Light`
- `Browser · An asset at 768 · Dark`
- `Browser · Assets at 640 · Light`
- `Browser · Debts at 1024 · Light`
- `Browser · A loan at 768 · Dark`

**Beside the picked frames, not on the list: a record with amounts hidden at 1440, and the page scrolled**

- `Browser · An asset, the page scrolled and the list in its place · Light`
- `Browser · An asset, amounts hidden · Light`
- `Browser · A loan, amounts hidden · Dark`

### Not drawn, and why

- **The saved state of a loan's rate.** The figure set holds one correction, Home, Reading's value
  (`correction_in_prototype`). The list above makes this frame wait for `make_household.py` to hold a debt correction,
  and that file is not this round's to change.
- **The iPhone and iPad boards.** Browser only (Arun, 1 Dec 2026); they follow when iOS starts.
- **Infosys, a holding with no buy history.** MA-215's own round. Of a holding with no buys on record only the top of
  its sheet is drawn here, for the stale label, and the part its shares sit in, for the correction.

### Settled while drawing, for Arun to change if he wishes

- **The widths.** The list is 36% of the page, never under 300 px or over 400 px, which is the picked 400 px at 1440.
  Two panes hold from 700 px of page, as the round said: at 1024 with the sidebar the record has about 390 px and lays
  itself out as it does on a phone, and at 768 with the tab bar the same. Under 700 px of page they are two pages.
- **More.** A kind shows its eight largest records and folds the rest under one row; the household's largest kind has
  six, so the fold is drawn after four rows to show it with the household's own figures (Robotics ETF £304 and Silver
  ETC £188 are the £492). The eight is this drawing's choice.
- **Stale prices.** The three London-listed holdings at the Thu 22 Oct close, worked out from Friday's moves in
  `prices-v5.json` (£507, £311 and £191), so what we own reads £691,699 in those frames. Amber with a clock, never
  red.
- **Editable figures.** What is typed in the three-state frames (7.25%, 12 Mar 2026, 25.0506 shares, ₹5,50,000, and
  £430,000 in the refusal) is for the drawing only, as the round's 8.25% is; no frame shows a figure that would
  follow. A full date is a new kind for the built field, which reads a rate, an amount and a month today.
- **A correction not saved.** Two cases: the field's own check, in the built field's words, and the write service's
  refusal when the record has moved since the screen showed it (ARCHITECTURE §4.10).
- **Whose view.** A member's records and their half of each joint one, the same totals as Home's ring (£385,435 and
  £306,259; £134,567 and £112,177 owed). In a member's view "Whose and where" is only "Where", and Debts' By member
  gives way to a line about the joint mortgage.
- **Rupees.** Each record in its own currency first with the head's currency beside it, as Home's Largest assets does;
  every total at £1 = ₹112.50 (₹7,78,15,563 owned, ₹2,77,58,640 owed, Home's figures).
- **The other records.** The mortgage and the car loan carry the planned boards' figures. A pension valued once and an
  account added today say "One value on record" where the chart will be; a record with no files says so in a line.
- **Two fixes to the picked layout.** In a list under 340 px a row's figure sits at its top right and its chip takes
  the row's width, so "Valuation overdue since 15 Jul" no longer runs under the figure; the picked frames at 1440 and
  390 are unchanged by it. And a third figure at the end of a two-across grid takes its row, where the round left an
  empty cell: on the picked frames that shows only on `Browser · A deposit, phone · Light`, under the tab bar.

### Not checked

Contrast and 25% brightness, WebKit, the keyboard order and motion at full frame rate are QA on the built code
(MA-304). The frames were opened in Chromium with the device in light and in dark, with no console error. The 34
picked frames were compared with the round's own, pixel for pixel: the same sizes, and under 0.03% of a frame's pixels
differ, at the curved edges of icons and corners, apart from the grid fix above.

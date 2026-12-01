# MA-96: the Budget page on the web

An options round. Tue 1 Dec 2026.

## The request, in Arun's words

1 Dec 2026:

> complete the UI implementation end to end with stub data. Leave the iOS for now

And his rule of 25 Nov 2026 for the stubbed UX program: each planned area gets an options round and his pick before it is
built. Budget (MA-96) is planned: its boards were drawn ahead of the story on MA-193 (`app-v1/Web v4 · Budget.dc.html`).
Asked on 1 Dec which doors this round draws, he chose "Browser only".

The story's acceptance (Jira MA-96): flows in the chat such as "my salary is now ..." and "plan £400 a month for
groceries"; each member's income kept with its history; a monthly plan per category and plan against actual each month;
income commitments accept dated future changes and each category carries its inflation key (MA-261); amounts are
take-home; anything new is created in the chat and an existing figure can be corrected in place.

## Where it lives

- The boards, in this folder:
  - `a · Budget page.dc.html`: the page, options `1a`, `1b` and `1c` (`?embed=<id>` shows one).
  - `b · Budget in the chat.dc.html`: the chat flows and the inflation key corrected in place, the same under every
    option (`?embed=flows` hides its introduction).
- The round's page: `options.html`, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/PeXaVSAy4HzyUmpxxFQWGK (published Tue 1 Dec 2026).
- `current/`: the planned board as it stands, `Browser · Budget` at 1440 and `Browser · Budget, phone` at 390, light
  and dark. The web app has no Budget page yet (the route shows the shell's "not here yet" page), so the planned board
  is the current look.
- `tokens.css` here is the snapshot of `docs/design/ds-v1/tokens.css` on the day; the round changes no token.
- The boards were drawn from a generator kept outside the repo; they are flat files and are the record.

## What the planned board no longer matches

The planned board was drawn on 26 Oct. Since then: the desktop chat became a sheet over the page (MA-355 a 1a), so the
page has the window; whose view, the currency, light or dark and Hide amounts became the head's four pills (MA-355 b
1a), so the page's own three switches and its eye go; the phone's tabs became Chat, Home, Assets, Projection and More
(MA-334), with Budget under More; an editable figure became the Projection's pill with its correction row (MA-224);
and November gained the School fees pot (MA-263) and the salary step (MA-222). Every option is drawn in that shell.

## The clock and the figures

- **October 2026**, closed Sun 1 Nov 09:02: `household-v4.json`, `budget_oct` and `statements_oct`. Income £7,560,
  spending £2,246 of £2,682 planned, EMIs £2,153, SIP £89, surplus £3,072 against a plan of £2,636, savings rate 40.6%
  (plan 34.9%). Each category's statement lines add up to its actual.
- **November 2026**, open, as Arun opens the page on Fri 6 Nov at 08:10: `future-plans-v4.json`,
  `forecast.R2.months_2026[0]`. Income £7,560, spending plan £2,682, EMIs and SIP £2,242, the School fees pot £690,
  planned surplus £1,946 (£2,636 before the pot), 25.7% of take-home. This is the picked frame's month
  (`Browser · Plans in the chat 2a, the pot in the November budget`), figure for figure.
- **Arun's salary step** to £5,500 from Sep 2028 (it would be £4,778 by then), saved in the chat on Thu 5 Nov at 20:53,
  shows wherever income shows. Asha's bonus, £3,000 each March from 2027, shows beside it. Both are plan items.
- **Inflation keys**: `settings.inflation_keys` and `settings.categories` (UK 2.5%, UK health 4%, India 5%, UK school
  fees 4.5% a year). "By Jan 2029" beside a key is `forecast.R2.months_2029[0]`: Groceries £650 becomes £700.

## The options

Recommended first.

| | What it is | Trade-off |
| --- | --- | --- |
| **1a · One ledger that adds up** | The month drawn as the Budget forecast draws a year: a short ledger whose lines (income, spending, the EMIs, the SIP, a pot) add up to the surplus, each line opening what makes it beside it. Income opens each member's pay with its history and what is planned ahead; Spending opens the categories; a category opens its plan, its inflation key and the statement lines behind its figure. The months so far sit under the ledger. | One line's detail is open at a time, so income history and the categories are never on screen together. A plan is two taps from its correction, not one. No navy card, so the page looks less like Home. |
| 1b · The month's verdict first | The planned board, carried to today's shell: the navy card with the month's surplus against its plan, then every category, the income, the EMIs and the SIP, and each member's pay by year, all on the page at once, each figure one tap from its correction. | About 3,300 px on a phone, the salary history five cards down. The surplus's arithmetic is in four tiles, not a sum. Twelve pills and twelve inflation keys sit on a list that is about this month. |
| 1c · Month by month, and The plan | Two views under the title, as the Projection has three. Month by month is what happened: the surplus, and where the month went, every category on one scale with its plan as a tick. The plan is what stands until it is changed: income as pay over time, and each category's plan with its inflation key. | A second view to learn and a menu to reach it. The month's verdict and the income behind it are a view apart. A change made in the chat can land on the view that is not in front. A plan is not corrected where its overspend is seen. |

**Why 1a.** The Budget forecast Arun picked (MA-264, 1a) already draws a year as lines that add up to its surplus,
each opening its flows; 1a draws a month the same way, in the same words and order, so the month reads as the first
row of the forecast and a member learns one ledger. The sums are on the page. A phone shows the whole month in one
screen where 1b needs about 3,300 px. A change made in the chat lands on exactly one line. The build reuses the
forecast's lines and trace rows and the Projection's correction row.

## What each option draws of the story's undrawn list

| Still to draw on MA-96 | 1a | 1b | 1c |
| --- | --- | --- | --- |
| Privacy on for Budget | Desktop light, phone dark | Desktop light, phone dark | Desktop light, phone dark (Month by month) |
| Privacy on for Forecast | Already drawn and picked, not redrawn: `Browser · Budget forecast 1a, privacy on` (MA-262) and `Browser · Projection, privacy on` (MA-224). Budget carries nothing of the forecast but a link. | the same | the same |
| "plan £... a month for groceries" | Board b, F1, and the detail "saved, and what the chat changed" | the same, in its own layout | the same, on The plan |
| "my salary is now ..." | Board b, F3, and the detail "income after the chat": a dated row | a row and a bar | a step on the pay chart, and its row |
| Dated future income changes | The "From Sep 2028" row under Income; the flow itself is MA-222's picked cards, shown in the sheet on board b, F4 | The outlined bar in Salary history | The dashed step on the pay chart, and its row |
| A category's inflation key | In the opened category, with what the plan becomes by Jan 2029 | The line under each category's name | The line under each category's name, on The plan |
| The key asked and corrected | Asked when a category is made (board b, F2); its menu in each option; before → after and saved on board b, F4 | the same | the same |
| Its iOS screens | Not drawn (Browser only): the iPhone and iPad boards follow the pick and are redrawn when iOS starts | the same | the same |

Board b draws each card at the desktop (the picked sheet over Budget) and at 390 (the Chat tab), in light and dark,
with Technical opened on two saved cards and Hide amounts on once. Its notes give each card's plain line, as VoiceOver
reads it.

## What the build would touch

- A new Budget route and its components in `web/`, reading the stubbed figure set through the seam in
  `web/src/lib/api/wealth.ts`; the stub chat's script for the three flows.
- `app-v1/Web v4 · Budget.dc.html`: its `Browser · Budget` boards replaced by the picked option, with its remaining
  states; MA-96's row in `docs/trace.json`.
- 1a reuses the Budget forecast's lines and trace rows (`forecast.css`) and the Projection's correction row
  (`EditRow.svelte`, `SavedLine.svelte`). 1b needs a hero, a table and bars. 1c needs a title menu (the Projection's),
  a ranked-bar list and a pay chart, and two views on one route.
- In every option: a month stepper and a menu for the inflation key, both made of parts the design system has (the
  round button, the pill, the header's popover); the plan tick on a meter, which `tokens.css` already allows for
  (`.mp-track.has-tick`). The chat's cards use the plan card's own blocks. No token changes, and nothing in `ds-v1/`.
- The iPhone and iPad boards (`ios-v1/iPhone v4 · Budget`, `iPad v4 · Budget, assets and debts`) are not touched in
  this round. They follow the pick and are redrawn when iOS starts.

## His to settle with the pick

Each is drawn one way in all three options.

1. **The month control** is a stepper with the month's name as a menu. It replaces the Sep, Oct, Nov switch of the
   planned board and the two-month switch on the picked November frame, which cannot grow past a few months.
2. **A category's inflation key is corrected in place,** from a menu of the household's keys, with the before → after
   line and Save. A key that does not exist yet is made in the chat. The other way would be the chat only.
3. **A plan corrected while a closed month is on screen** changes the open month onward; the closed month keeps its
   figure. The planned board had it so.
4. **The examples are this household's** (as MA-264 did with the salary step): Groceries is £650 a month, so "plan £400
   a month for groceries" is drawn as £700.
5. **The cards show the month's sums only.** The Budget forecast and the Projection run again on Confirm, but their new
   long-range figures are not in the figure set, so no card draws one (see below).
6. **EMIs and the SIP are read-only on Budget:** each is corrected on its own record.
7. **Measured growth after a mid-year pay change** is drawn as 6.3% a year (see below).

## Figures not in the figure set

The morning of Fri 6 Nov is this round's own, as the planned board's £700 was "what Arun types". Its inputs: Eating out
£180 → £220 (in place, 08:12); Groceries £650 → £700 (the chat, 08:14); a new category, Kids' activities, £60 a month
on the UK key (the chat, 08:17); Arun's salary £4,350 → £4,600 from November's pay (the chat, 08:21).

Every figure shown for them is a sum of the figure set's own November, checked by the generator: spending plan £2,682
→ £2,722 → £2,772 → £2,832; planned surplus £1,946 → £1,906 → £1,856 → £1,796 → £2,046; income £7,560 → £7,810; 26.2%
of take-home at the end. Two figures are derived by a rule of the set, not read from it:

- **6.3% a year**, Arun's measured growth after the change: the set's rule (first year to the latest figure,
  compounded; it gives the set's own 4.8% before), on £3,600 in 2022 and £4,600 now. The engine's rule for a mid-year
  change is MA-219's to set.
- **The dashed steps on 1c's pay chart**: each April at the member's own growth (4.8% and 3.5%), which gives the set's
  own £4,778 for Arun by Aug 2028 and £3,267 for Asha by Jan 2029. Only the set's figures are labelled.

No long-range figure (a middle path, a forecast year) is drawn for the Friday changes: the set holds no run after
them. If Arun wants the impact on these cards as the plan cards have it, `make_future_plans.py` gains those runs first
and the picked board cites the set.

## To draw after the pick

For the picked option only, before the build starts: no budget yet (empty); loading; an error; a month with its
statements waiting for Confirm, and partly in (November is drawn here only as the plan, with one line saying actuals
arrive with the statements); Me and Asha in whose view; the page as Asha sees it, a member who is not an admin (no
pills, no Undo, and her "my salary is now ..." refused in the chat); rupees chosen (each line keeps its own currency);
1024 px, 600 to 1023 px and 320 px; a long category name and more than twelve categories; a Save that is refused; Undo
of a change made in the chat; the month's menu open; keyboard focus; for 1a, the pot's line and the EMIs' line opened.

## Found along the way

- The planned board saves Groceries at £700 on Sun 1 Nov 09:06, but the picked November frame of Thu 5 Nov still shows
  £650. This round keeps the picked figure: it corrects Eating out in place and changes Groceries in the chat, both on
  Fri 6 Nov.
- The picked November frame (`Web v4 · Plans in the chat 2a states`) still draws the chat as a column, a £ and ₹
  switch and an eye. Its figures are the spec; its head is superseded by MA-355 and is redrawn when Budget's pick is
  carried into `app-v1/`.
- `ds-v1/lucide.js` still draws some icons wrongly (MA-356). The round's boards draw their icons from the web app's
  own Lucide package, each sub-path started at its own point.
- 1c's pay chart uses the design system's two line colours. The dataviz validator passes the pair in light. In dark it
  passes separation and contrast and flags only the lightness band, because DS v1 lifts its dark chart colours for 25%
  brightness (MA-181). Each line is also named at its end, so identity is not colour alone.
- A static privacy mask is written with a word joiner inside it, as MA-355 found the canvas needs.

## Not checked

Motion at full frame rate (the screenshots are taken with motion off); contrast and 25% brightness (QA on the built
code, MA-304); WebKit; widths other than 1440 and 390.

## The pick

Pick: **1a, one ledger that adds up**. Arun, Tue 1 Dec 2026, asked to take the recommended options, all recommended: "All recommended, ship". The questions this round left open keep the answers it drew, unless Arun says otherwise.

## Carried into app-v1

Tue 1 Dec 2026, after the pick. The picked option is now the web spec, as one new file:
`docs/design/app-v1/Web v4 · Budget 1a.dc.html`. It loads `./support.js`, `tokens.css`, `motion.css` and `motion.js`
from its own folder, as `Web v4 · Home charts.dc.html` does. The planned `Web v4 · Budget.dc.html` is untouched and
stays as the planned record. No iOS board is drawn (Browser only), no token is added, and nothing in `ds-v1/` changes.

Each board is a numbered section of the file; its frames are captioned with the board's name, then what they show, the
door and the theme (`Browser · Budget, phone · October closed · phone, 390 · Light`). 25 boards, 76 frames.

**The page and its chat flows, as picked** (1a's frames from board a and the flows from board b, retitled):

1. `Browser · Budget`
2. `Browser · Budget, phone`
3. `Browser · Budget, privacy on`
4. `Browser · Budget, correct a plan amount`
5. `Browser · Budget, a category’s inflation key`
6. `Browser · Budget, income with its history and a dated change`
7. `Browser · Budget in the chat, plan £700 a month for groceries`
8. `Browser · Budget in the chat, a new category and its inflation key`
9. `Browser · Budget in the chat, my salary is now`
10. `Browser · Budget in the chat, a dated future change`

**The states, drawn after the pick:**

11. `Browser · Budget, the pot’s line opened`
12. `Browser · Budget, the EMIs’ line and the SIP’s line opened`
13. `Browser · Budget, the month’s menu open`
14. `Browser · Budget, statements waiting and partly in`
15. `Browser · Budget, Me and Asha`
16. `Browser · Budget, as Asha sees it`
17. `Browser · Budget, in rupees`
18. `Browser · Budget, at 1024, 768, 600 and 320`
19. `Browser · Budget, a long category name and thirteen categories`
20. `Browser · Budget, a Save that is refused`
21. `Browser · Budget, Undo of a change made in the chat`
22. `Browser · Budget, keyboard focus`
23. `Browser · Budget, loading`
24. `Browser · Budget, could not load`
25. `Browser · Budget, no budget yet`

### What each item of "To draw after the pick" became

| Item | Board |
| --- | --- |
| No budget yet (empty) | 25, at the desktop, at 390 and as a member who is not an admin sees it |
| Loading | 23: the first read, and a read again over the last figures |
| An error | 24: the first read failed, and a read again failed with the last figures kept |
| A month with its statements waiting for Confirm, and partly in | 14: October on Sun 1 Nov, from the figure set's own statements (see below) |
| Me and Asha in whose view | 15 |
| The page as Asha sees it, and her "my salary is now ..." refused | 16 |
| Rupees chosen | 17 |
| 1024 px, 600 to 1023 px and 320 px | 18: 1024, 768, 600 and 320 |
| A long category name and more than twelve categories | 19: thirteen, the household's own |
| A Save that is refused | 20 |
| Undo of a change made in the chat | 21: on the page and in the chat |
| The month's menu open | 13: a popover at the desktop, a sheet from the bottom under 600 px |
| Keyboard focus | 22 |
| For 1a, the pot's line and the EMIs' line opened | 11 and 12; the SIP's line opens the same way and is on 12 |

### What differs from the round's frames

- **The frames of 1a and of board b are the round's own markup,** checked by the generator (38 cases compared) and
  against the round's screenshots. Two things differ, both on purpose.
- **The page behind each chat sheet is as it stood at that minute.** The round drew the 08:10 page behind every sheet;
  here it shows £2,722 behind the 08:14 card, then £2,772, £2,832 with 13 categories, and income £7,810 with a planned
  surplus of £2,046 behind the saved salary card. Behind Thursday's dated change the page says Thu 5 Nov.
- **`Browser · Budget` gains a third frame,** November as the page opens (Spending plan open), which is the picked
  November of MA-263 in today's shell.
- **Under 600 px a menu is a sheet from the bottom,** as the head's menus are (MA-358). The round drew the inflation
  key's menu only as a popover; board 5 adds its sheet at 390, and the month's menu follows the same rule.

### Drawn one way, for Arun to settle

1. **A member's view of spending** (board 15). ARCHITECTURE §11 keeps a Budget per member and makes the household
   their sum. The figure set has one spending plan, set by Arun, and both of October's statements are of his accounts.
   So the plan, the statement lines and the pot are drawn under Arun: October's surplus is £759 for Arun and £2,313
   for Asha, £3,072 together. It leaves Arun's own November at −£367 planned beside Asha's £2,313 (the household's
   £1,946). If spending should be shared between members instead, the two frames of board 15 change and nothing else.
2. **Partly in** (board 14). In the figure set both statements were confirmed by one Confirm at 08:44, so the frame
   with only Monzo's lines in is what the page would show, not a moment the set holds. Its sums are the set's:
   £788 of spending so far, and £7,560 − £788 − £2,153 − £89 = £4,530.
3. **The EMIs, the SIP and the pot are read-only on Budget** (boards 11 and 12), as the round's item 6 has it; each
   row opens its loan, its holding or Plans.
4. **Under 360 px the month's pill gives up its Open or Closed chip** (board 18); the ledger's heading still shows it.
5. **A refused Save keeps what was typed** and says why in one red line that starts "Not saved:" (board 20), in the
   built correction row's own words.

### Seen along the way

- **Rupees and the SIP** (board 17). Each rupee line is its pounds at £1 = ₹112.50, rounded, and the surplus is the
  lines shown, added, as the picked Budget forecast in rupees does. So the SIP's line reads ₹10,013 beside its own
  ₹10,000, because the figure set holds the month's SIP as £89. The engine's rupee lines should come from the
  records' own rupees (MA-191).
- **The head at 320 px** (board 18) follows the picked header's rule (MA-358): the name gives way first, which leaves
  "H…" of Household. It is the header's to settle, not this page's.

### Not drawn, and why

- **The iPhone and iPad boards:** Browser only (Arun, 1 Dec 2026). They follow when iOS starts.
- **Privacy on for the Forecast:** already drawn and picked on MA-262 and MA-224.
- **November with statement lines in:** the figure set holds no November statement, so board 14 is October.
- **More than thirteen categories:** the set has twelve and the morning adds one; board 19's note gives the rule (every
  category listed, no fold).
- **Dollars and euros:** the figure set holds no rate for them.
- **Asha's own Me view, and every state in both themes at both widths:** each state is drawn in light and in dark at
  least once, and at the desktop and the phone where the layout differs.

### Not checked

Motion at full frame rate (the screenshots are taken with motion off); contrast and 25% brightness (QA on the built
code, MA-304); WebKit. The file loads with no console error or warning under a light and a dark system theme, with
motion on and off.

# MA-95: the Overview's last two cards, and Hide amounts on every page

An options round. Tue 1 Dec 2026.

## The request, in Arun's words

1 Dec 2026, asked what is next: "Yes, start MA-95". Asked how to handle the two Overview cards no board draws (This
month's cash flow; Where growth comes from): "Options round for both". His rule of 1 Dec 2026 holds: browser only,
iPhone and iPad follow the pick and are redrawn when iOS starts.

The story's acceptance (Jira MA-95): the Overview shows liquid and locked, what is owed, this month's cash flow, by
member and by country, maturing next and the largest assets; privacy mode hides money on every screen. PLAN.md (phase 9)
and ARCHITECTURE.md §8.3 also list where growth comes from, read from the attribution engine (§6.2, MA-315).

## What was already built

Home (MA-208, MA-359) is the Overview and already draws: the hero, own and owe (the double ring), invested against owed,
by country, by member, liquid and locked, what's due, the run-off, maturing next and the largest assets. The two cards
the spec lists that no board drew are this month's cash flow and where growth comes from. `current/` holds Home as built
on Tue 1 Dec at 1440 and 390, light and dark (the first screen; the page scrolls inside the shell).

## Where it lives

- The round's page: `options.html`, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/LrgNAfFUcwCnw7n182C41p (published Tue 1 Dec 2026).
- `a · Cash flow card.dc.html`: options `1a`, `1b`, `1c` (`?embed=<id>`), each on Home at 1440 and 390, light and
  dark, with Hide amounts on, Me, Asha, the 1st of a month, rupees at 320, loading, an error and no budget yet.
- `b · Growth card.dc.html`: options `2b`, `2a`, `2c` and the states they share (`?embed=states`): in rupees, markets
  fell, net worth fell, no prices yet, Technical open, Asha's view, loading, an error and the first day of a month.
- `../../app-v1/Web v4 · Privacy on.dc.html`: the states MA-95 listed as undrawn, in the picked style, not a pick:
  Assets, An asset, Debts and A loan with Hide amounts on at 1440 and 390, and Home with Hide amounts on in dark.
- `tokens.css`: the snapshot of `docs/design/ds-v1/tokens.css` on the day; the round changes no token.
- The boards were drawn from generators kept outside the repo; they are flat files and are the record.

## The options

### a · This month's cash flow

October so far on Mon 26 Oct: take-home £7,560 − spending £2,246 − EMIs £2,153 − SIP £89 = £3,072 left over, £436
ahead of the £2,636 planned (planned spending £2,682).

- **1a · The month in one bar (recommended).** A card in the left column under the two chart cards; one stacked bar
  splits the take-home into spending, EMIs, the SIP and what is left, with a row for each. The only option whose figures
  visibly add up, in the order of the picked Budget ledger (MA-96 1a), and it leaves the hero and charts alone.
  Trade-off: low on the page; plan against actual is one line; moves "What we owe, and how it runs off" to the right.
- **1b · What is left over, first.** A band under the hero with £3,072 large, "▲ £436 more than planned", and a spending
  meter. Trade-off: pushes the picked charts down (about 280 px laptop, 580 px phone); no picture of where money went.
- **1c · A strip in the hero.** Four figures inside the navy hero; no new card. Trade-off: no breakdown; a month's flow
  inside a card about a moment.

### b · What moved net worth

October: £5,304 = Saved £4,294 + Markets £1,180 − Currency £460 + Accrual £290. The saving went to cash £3,072,
investments £89 and debt principal £1,133 (= £4,294). Named "What moved net worth" so it never reads as the "Where the
growth comes from" panel inside Invested against owed, which looks ahead on the plan path.

- **2b · The parts ranked, the saving beside them (recommended).** Two cards: the parts largest first with bars from
  no change, each row opening its records; then where the saving went. Each part opens what makes it, the two splits
  sit apart, and it reads the same at both widths. Trade-off: two cards' height, no single picture.
- **2a · A bridge from September to today.** A waterfall from £434,647 to £439,951. Trade-off: the tallest; with no
  prices it falls back to rows.
- **2c · One sentence and one bar.** A templated sentence, a bar of gains with falls under its end, chips. Trade-off:
  hardest to compare parts; close shades in dark.

## Yours to settle

1. How a hidden amount looks: the picked boards and Assets and Debts use a width-keeping block (MA-300); Home is built
   with a fixed "£••••" (`web/src/lib/privacy/mask.ts`), which hides the figure's length.
2. Which October the cash flow card shows: drawn on Mon 26 Oct as "so far, 5 days to go", though £2,246 is the figure
   once the Barclaycard statement lands on Sun 1 Nov.
3. 1a moves "What we owe, and how it runs off" to the right column.
4. In rupees, the currency part is the pound's rise on the UK records.
5. The picked Assets board's "An asset, amounts hidden" frames still show "Paid in, ₹10,000 a month"; fixed in this
   change.

## The pick

Tue 1 Dec 2026, Arun, in answer to the round's questions:

- This month's cash flow: **1a · The month in one bar**, with "What we owe, and how it runs off" moved to the right
  column.
- What moved net worth: **2b · The parts ranked, the saving beside them**.
- How a hidden amount looks: **a fixed mask everywhere**, then, asked which look: **the text `£••••`** (`₹••••` for
  rupees), at every door and on every board; it replaces the width-keeping block (MA-300) and the fixed grey block of
  Audit and the Admin center. ARCHITECTURE §13 says so; the design system's `.mp-mask` draws it on every board.
- October on the cash flow card: **Mon 26 Oct, so far**, as drawn.

The picked frames are carried into `app-v1/Web v4 · Overview cards.dc.html`; the Hide amounts states are
`app-v1/Web v4 · Privacy on.dc.html`. iPhone and iPad follow the picks when iOS starts.

# MA-444: a flat being built shows its valuation, and its handover

## The request

Arun, 20 Dec 2026: "So Merlin Ivy is valuation. Keep it as is [his figure]. Don't show whatever is paid so far.
That's in the loan. The valuation is valuation." Then: "keep the level as is, like under construction. That is fine,
so that I can understand that it's under construction, and put something like estimated date of handover as June 2029
for Merlin Ivy, so that I can see it." He chose to change the being-built screen.

What is there today. No board draws this sheet. The code composes it (`backend/src/mypaisa_agent/wealth/asset_sheet.py`
`building_sections`, mirrored in `web/src/lib/stub/asset-sheet.ts` `buildingSections`): its figure is read as "Paid so
far", with "At completion" and "Still to pay" beside it, then "Loan on it" and "Each third" (a third of what is paid);
the chips are Locked, Possession 2029 and An estimate; the list row reads "Being built · possession 2029". The local
stack was not started for this round, so there is no capture: the web board's last section, "Today, as built", draws
the sheet the code builds, in the picked MA-217 1a layout, and says it is drawn, not captured.

## The round

Artifact: https://claude.ai/artifact/8CGJJJnwNaSkt4XgoptKkM (private, created 20 Dec 2026, version 1797751487-860a).

Host page: `options.html` in this folder. Boards:

- `docs/design/app-v1/Web v4 · A flat being built.dc.html`: option A (`#A`), option B (`#B`) and today (`#now`).
- `docs/design/ios-v1/iPhone v4 · A flat being built.dc.html`: option A (`#A`) and option B (`#B`).

| Option | Web | iPhone |
| --- | --- | --- |
| **A, recommended** | `Browser · A flat being built · Option A · Light`, `Browser · A flat being built, phone · Option A · Dark`, `Browser · A flat being built, amounts hidden · Option A · Light` | `iPhone · A flat being built · Option A · Light`, `… · Option A · Dark`, `iPhone · A flat being built, amounts hidden · Option A · Dark` |
| B | `Browser · A flat being built · Option B · Light`, `Browser · A flat being built, phone · Option B · Dark` | `iPhone · A flat being built · Option B · Light`, `… · Option B · Dark` |
| Today | `Browser · A flat being built · Today · Light` (drawn from the code) | none |

Figures are illustrative, from household-v5: Merlin Ivy's `owner_estimate` ₹1,13,50,000 as the valuation, `home_loan_2`'s
balance ₹23,12,064 drawn of ₹71,40,000 sanctioned, £1 = ₹110.18; members Akash (admin, signed in), Mashu and Mani. The
household's real figures appear nowhere.

### What both options do

- The figure is the **valuation**, dated ("valued Sun 20 Dec 2026"), with its line: "Akash's valuation of the flat, an
  estimate. The money paid towards it is followed on the SBI loan." Nothing says "paid so far" or "still to pay".
- Chips: **Being built**, **Handover June 2029** (from `expected_possession`), An estimate. Locked leaves the chips,
  since Being built says it; the list and the totals still count the flat as locked.
- The loan drawn against it (₹23,12,064), the **equity** (valuation less the loan: ₹90,37,936; £103,013 − £20,984 =
  £82,029) and **each third** (a third of the valuation: ₹37,83,333) stay.
- A footnote says the SBI loan is Akash's alone, so in his own view it comes off his net worth, and Mashu's and Mani's
  thirds carry no loan (household-v5's per-member totals count it that way).
- The list row reads "Being built · handover June 2029" and shows the valuation.
- Update opens the chat on the record, admins only; nothing is created or deleted on the sheet.

### Option A, recommended: the valuation leads, like any other flat

The sheet keeps its shape. One block, The flat, holds six facts: Loan on it, Equity, Each third, Last valued, Handover
(June 2029, "expected, in about 2½ years") and, quietly, At completion (₹98,30,000, "the price with its charges; not
its value").

- **Best at:** it answers the request word for word with the fewest new parts. The sheet reads like the property sheet
  beside it (loan, equity, each share, last valued), so a flat being built and a finished flat look like the same kind
  of thing. The build changes only what `building_sections` composes, at both doors, with no new section kind.
- **Gives up:** "under construction" reads from two chips and one fact in a grid, not from a picture. The price at
  completion stays on the sheet, quiet but there; drop it if Arun wants nothing but the valuation.

### Option B: the valuation and the road to handover

The same head, then two new parts. **The handover**: June 2029 large, "in about 2½ years, 30 months from now", and a
strip from today to the handover month with year ticks. It is the calendar, not the building's progress, and its note
says so. Under it sit the price at completion and the size (1,077 sq ft RERA carpet). **The valuation, split**: one bar,
the loan 20.4% and the equity 79.6%, each part named with its share, then the loan, the equity and each third.

- **Best at:** "under construction" and "how long until it is ours" read at a glance, and the bar shows how much of the
  valuation is the household's own.
- **Gives up:** two new section kinds at both doors (a time strip and a split bar), each with its own privacy, Reduce
  Motion and Dynamic Type states, for facts a chip already states. A strip can be misread as construction progress,
  which no record holds (MA-217 Q1 c). The handover moves down a screen on the iPhone.

### Why A

Arun asked to keep the being-built level and to see the handover date. A's chips do both on the first line under the
figure, and the sheet becomes the property sheet he already knows, minus the gain (there is no price paid to measure a
gain against). B adds a picture of time that the chip already says, at the cost of two new components at both doors.
If he wants the at-a-glance strip, B's handover section can be added to A later without changing anything else.

No new token: B's strip and bar use `--mp-track`, `--mp-accent`, `--mp-hero`, `--mp-chart-5` and `--mp-chart-line`.

## What the build touches

- **Data and the record.** The record's value becomes the valuation (household-v5's `owner_estimate`). `expected_possession`
  is written as a month (`2029-06`) and read as "June 2029". household-v5 holds only the year, so the boards use Arun's
  June 2029; the seed's figures and kinds change with it (`backend/src/mypaisa_agent/seed/`, `docs/design/figures/household-v5.json`).
  The value moving from ₹34,13,684 to ₹1,13,50,000 changes What we own, Property's total and Home's figures, so the
  golden files are written again.
- **Backend.** `wealth/asset_sheet.py` `building_sections` (stats, chips, value note, line, sub), `record_words.py` if
  the list row's words move, and their tests. B also needs two new section kinds in the sheet's schema and `openapi.json`.
- **Web.** `web/src/lib/stub/asset-sheet.ts` `buildingSections` (held equal by `golden-assets.test.ts`),
  `backend/tests/golden/assets/` and `backend/tests/golden/home/` written again; B adds two components beside
  `web/src/lib/components/records/Sheet.svelte`, and `api-types.d.ts`.
- **iOS.** Nothing yet: the iPhone boards are the spec for when the app's sheet is built.
- **The trace.** MA-444's row gets these boards and `design: "planned"`, then `picked` once Arun picks.

## Questions for Arun

- Should an admin correct the valuation in place, as on any other property? Today the being-built sheet corrects
  nothing in place, and the boards draw Update (the chat) only.
- Does the price at completion stay as a quiet fact (both options), or go?

## The pick

Option A, Arun, 20 Dec 2026: "A". Built at both doors' sheet code (backend `building_sections` and the web stub's `buildingSections`). The boards' figure (household-v5's owner estimate as the valuation) is illustrative: household-v5 keeps its stored figure, and only its words change to describe a valuation.

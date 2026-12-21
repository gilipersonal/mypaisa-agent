# MA-450: an MIS deposit shows its monthly payout, and its rate

## The request

Arun, 20 Dec 2026: "I need you to show a monthly payout for MIS, because MIS means monthly income scheme, and show
percentage and other things."

A Post Office Monthly Income Scheme (MIS) is an Indian deposit: the principal is put in for five years, interest is paid
out every month at a fixed rate a year, and the principal comes back at maturity. Arun decided the content, so this
round is one board for his eye, with no options, as MA-444's was.

What is there today. No board draws this sheet. The code has no MIS sheet: `builder_of` in
`backend/src/mypaisa_agent/wealth/asset_sheet.py` sends a record of kind `mis` to `other_sections`, "any other record",
mirrored in `web/src/lib/stub/asset-sheet.ts`. As `backend/tests/golden/assets/asset.akash.mis_1.INR.json` records it,
that sheet shows the value, a "Locked until Tue 2 Apr 2030" chip, the "One value on record" note, and The record: At
maturity (the principal), Rate, Matures and Whose; Files "none yet". Nothing shows the monthly payout, how many payouts
are paid or still to come, or how the rate makes the payout. The local stack was not started for this round, so there
is no capture.

## The round

Artifact: https://claude.ai/artifact/LfjV4AMhhXA4bFd7247RTA (private, created 20 Dec 2026, version 1797791210-e9ca).

Host page: `options.html` in this folder. Boards:

- `docs/design/app-v1/Web v4 · An MIS deposit.dc.html`: `Browser · An MIS deposit · Light` (`#f-browser-light`, 1440),
  `Browser · An MIS deposit · Phone 390 · Dark` (`#f-browser-phone-390-dark`) and
  `Browser · An MIS deposit · Privacy on` (`#f-browser-privacy-on`, 390, light).
- `docs/design/ios-v1/iPhone v4 · An MIS deposit.dc.html`: `iPhone · An MIS deposit · Light` (`#f-iphone-light`).

Figures are illustrative, made up and round, in household-v5's household: one Post Office MIS, `MIS 5 yrs · Post
Office`, of ₹3,00,000 at 7.4% a year, opened Wed 2 Apr 2025, maturing Tue 2 Apr 2030, held by Akash and Mani half each.
It stands in for household-v5's three MIS (`mis_1` to `mis_3`), which are Mani's alone and pay in paise (₹5,018.75 a
month), so their totals could not add up to the rupee. £1 = ₹110.18; members Akash (admin, signed in) and Mani; "today"
is Sun 20 Dec 2026. The household's real figures appear nowhere.

### The sums, which every frame keeps

| Figure | Working | Shown |
| --- | --- | --- |
| A year's interest | ₹3,00,000 × 7.4% | ₹22,200 |
| The payout | ₹22,200 ÷ 12 | ₹1,850 a month (£17) |
| Paid so far | 2 May 2025 to 2 Dec 2026, 20 payouts × ₹1,850 | 20 of 60 paid, ₹37,000 so far |
| Still to come | 2 Jan 2027 to 2 Apr 2030, 40 payouts × ₹1,850 | 40 to come, ₹74,000 more |
| In all | 60 × ₹1,850 = 5 × ₹22,200 | ₹1,11,000 |
| At maturity | the principal, with the 60th payout | ₹3,00,000 comes back on Tue 2 Apr 2030 |
| Each half | ₹3,00,000 ÷ 2; ₹1,850 ÷ 2 | ₹1,50,000; ₹925 a month |
| In pounds | ₹3,00,000 ÷ 110.18; ₹1,850 ÷ 110.18 | £2,723; £17 |

Last payout Wed 2 Dec 2026, next Sat 2 Jan 2027, 3 years and 4 months (40 months) to maturity.

### The board: the payout leads, after the value

Top to bottom, at both doors:

1. **The head**, the sheet's usual pattern: "Monthly income scheme · India · Akash and Mani, half each", the name, the
   principal ₹3,00,000 as the value (£2,723 · the principal), the line "Put in on Wed 2 Apr 2025 for five years. The
   principal stays at ₹3,00,000: the interest is paid out each month, never added to it.", and two chips, **Monthly
   income** and **Matures April 2030**. Ask and Update open the chat (Update for an admin only).
2. **The payout**, the first and largest block after the value: ₹1,850 a month, with **7.4% a year** beside it, and one
   sentence that joins them: "7.4% a year on ₹3,00,000 is ₹22,200 a year, paid monthly: ₹1,850 on the 2nd of each
   month, into the joint Post Office savings account." Its value in pounds is a quiet line under it.
3. **Payouts**: "20 of 60 paid, ₹37,000 so far" and "40 to come, ₹74,000 more" at either end, over a strip of 60 steps
   (one a month, May 2025 to April 2030; paid in `--mp-chart-line`, to come on `--mp-track`) with the years under it
   and a Paid / To come key; then the last and the next payout.
4. **At maturity**: "₹3,00,000 comes back on Tue 2 Apr 2030", with the last of the 60 payouts; ₹1,11,000 paid out over
   the five years.
5. **Owners**, as today's sheet draws a joint record's shares: Whose (Akash and Mani, a joint deposit), Each half
   (₹1,50,000 of the principal) and Each half of the payout (₹925 a month).
6. **Events**, as today's sheet draws them: the last three payouts, the first payout ("20 so far, ₹1,850 each") and
   Opened, with "All 20 payouts in Activity" and "Next payout: Sat 2 Jan 2027."
7. **Files**: one row, "Deposit slip · photo", "JPEG · sent in the chat on Sat 19 Dec 2026", with Open, as the Files
   section of `Browser · An asset` draws a file row, and its five-minute link note. This is how MA-148's kept file
   appears on the record.

**Privacy on** (a 390 frame, light): every amount is masked the system's way (`.mp-mask`, ₹•••• and £••••); the rate,
the counts (20 of 60), the dates and the exchange rate stay, since none of them is the household's money.

- **Best at:** it answers Arun's words in his order: the payout first, the percentage beside it, and the other things
  (paid so far, to come, the principal back, the shares, the slip) one glance down. The strip says where the five years
  stand without a chart, and the counts are words above it, so colour is never the only signal.
- **Gives up:** one new part at both doors, the strip of 60 steps, with its own privacy, Reduce Motion and Dynamic Type
  states to build. The sheet has no chart: an MIS's value is flat for five years, so a line would say nothing.

No new token: the board uses `--mp-chart-line`, `--mp-track`, `--mp-surface-2`, `--mp-line` and the type tokens. Every
figure is set in tabular numerals; no `--mp-ink-3` carries anything a member reads; the buttons and rows are 44 px.

## What the build touches

- **Backend.** `backend/src/mypaisa_agent/wealth/asset_sheet.py`: a new `mis_sections` builder (the head's chips, value
  note and line; The payout; Payouts with the 60 steps; At maturity; Owners; Events; Files), `builder_of` sending kind
  `mis` to it, and `BUILDERS`. The payout counts and dates are worked out from `opened`, `maturity_date`, `rate` and
  `principal` (household-v5 also holds `monthly_payout`); the strip is a new section kind in the sheet's schema and
  `openapi.json`. Its tests, and `record_words.py` if the list row's words ("Monthly income · ₹1,850 a month") move.
- **Web.** `web/src/lib/stub/asset-sheet.ts`, the stub mirror (held equal by `golden-assets.test.ts`); the strip as a
  component beside `web/src/lib/components/records/Sheet.svelte`; `api-types.d.ts`.
- **Goldens.** `backend/tests/golden/assets/asset.*.mis_*.json` written again (household-v5's three MIS, in both
  currencies and each member's view).
- **iOS.** Nothing yet: the iPhone board is the spec for when the app's sheet is built.
- **The trace.** MA-450's row gets these boards and `design: "planned"`, then `picked` once Arun says yes.

## Questions for Arun

- Should an admin correct the rate, the principal or the opening date in place, as on a fixed deposit's Terms? The board
  draws Update (the chat) only.
- The board's chips are the two asked for, Monthly income and Matures April 2030; today's "Locked until Tue 2 Apr 2030"
  chip leaves, since Matures says when the money comes back. The list and the totals still count the MIS as locked.
  Keep Locked as a third chip?
- The board drops today's "One value on record" note: an MIS's value is flat by design, so no chart is promised.
- household-v5's MIS pay in paise (₹5,018.75 a month). Should the payout show to the rupee (₹5,019), with the totals
  worked from the exact figure, or with paise?

## The pick

Picked: the one board, 21 Dec 2026 (Arun: "Accept all", to the board and the recommended answers).

- Settled: Should an admin correct the rate, the principal or the opening date in place: yes, as on a fixed deposit's
  Terms (pencils on those three; the board's Update stays).
- Settled: Keep Locked as a third chip: no; Monthly income and Matures are the chips.
- Settled: Should the payout show to the rupee: no; a payout with paise shows its paise, and the totals are worked
  from the exact figure.
- The "One value on record" note leaves the MIS sheet, as drawn.

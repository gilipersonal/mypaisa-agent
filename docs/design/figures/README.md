# The illustrative household behind the v4 boards (MA-193)

The boards of MA-193 and the clickable prototype draw every figure from one set: `household-v4.json`.
`make_household.py` writes it, so the figures can be checked and a change made in one place. Run:
`python3 make_household.py > household-v4.json`. Lessons 10, 13 and 19: one figure set and one ledger behind every
set of boards, figures that add up, and one clock. The script is a design aid, not the product's engine; the product's
figures come from MA-191's engine and the registry. **Every name, balance and account here is illustrative.**

## The clock

- Today is Mon 26 Oct 2026.
- Prices are at the Fri 23 Oct close.
- £1 = ₹112.50, the ECB reference cross-rate of Fri 23 Oct.
- The prototype's later frames come in date order:
  - Sun 1 Nov: October's budget closes.
  - Thu 5 Nov: the HDFC EMI check-in.
  - Tue 10 Nov: the SIP.
  - Fri 20 Nov: the Barclaycard bill.
  - Mon 14 Dec: the saver matures.

## The household

Arun is the owner and admin; Asha is a member. Their five UK holdings are the iOS boards' own (MA-161). They sum to
£24,110:

| Holding | Owner | Value |
| --- | --- | --- |
| Balanced | Arun | £22,925 |
| NASDAQ 100 ETF | Asha | £512 |
| Robotics ETF | Arun | £304 |
| Silver ETC | Arun | £188 |
| Monzo pot | joint | £181 |

**Other assets**

| Asset | Owner | Value and terms |
| --- | --- | --- |
| Home, Reading | joint | £415,000 (valuation due Fri 30 Oct) |
| Fixed-rate saver | Asha | £10,000 at 4.6%, £10,460 on Mon 14 Dec |
| Workplace pension | Arun | £86,400 |
| SIPP | Asha | £31,250 |
| Flat, Pune | joint | ₹1,10,00,000, rent ₹18,000 a month |
| SBI FD | Arun | ₹5,00,000 at 7.1%, quarterly; ₹5,17,908 now, ₹6,17,538 on Sat 10 Mar 2029 |
| PPF | Arun | ₹6,80,000 |
| LIC endowment | Asha | surrender value ₹3,40,000 |
| Parag Parikh Flexi Cap | Asha | ₹5,61,995 from ₹4,60,000 of SIPs since Jan 2023; XIRR 10.7% |
| Infosys | Arun | ₹1,77,660; no history, so the agent asks |
| NRE savings | Arun | ₹2,15,000 |

**Debts**

| Debt | Balance | Payment | Ends |
| --- | --- | --- | --- |
| Mortgage | £224,353 | £1,456 a month | Oct 2045 (fixed to 30 Jun 2028; £5,000 overpaid on 1 Mar 2024) |
| Car loan | £8,939 | £347 a month | Feb 2029 |
| HDFC home loan | ₹15,13,257 | EMI ₹39,390 | Jul 2030 (the 180th EMI) |
| Barclaycard | £0 after the 1 Oct statement's £1,240 was paid in full on Tue 20 Oct | | |

**Net worth**
- £439,951 before the first record; £444,951 after it (₹5,00,56,988).
- The first record is £5,000 of Monzo savings, registered at 09:41 on Mon 26 Oct.
- After it, by country: UK £338,468, India £106,483.
- After it, by member: Arun £250,868, Asha £194,083.
- At 09:52, after the valuation check-in, Arun corrects the Home valuation in place: £415,000 → £428,000, labelled
  "your estimate".
- After the correction: £457,951 (₹5,15,19,488); by country UK £351,468, India £106,483; by member Arun £257,368,
  Asha £200,583.
- The Pune flat's valuation is overdue since 15 Jul, so it is a check-in on Mon 26 Oct.
- The HDFC balance is ₹14,84,587 after the Thu 5 Nov EMI.
- Sun 1 Nov at 08:44: the Barclaycard statement is confirmed, so its £1,458 is owed (due Fri 20 Nov). Net worth is
  £456,493 (₹5,13,55,462).
- Thu 5 Nov, after the HDFC EMI: £456,747 (₹5,13,84,038); India £106,737; Arun £256,164, Asha £200,583.
- Splits round by largest remainder, so they always sum to the total shown. A frame that moves only one member's
  records lets that member's figure absorb any rounding pound.

**October's budget**
- Income £7,560; EMIs £2,153; SIP £89.
- Spending: £2,682 planned, £2,246 actual.
- Surplus: £2,636 planned, £3,072 actual; a savings rate of 40.6%.
- The Barclaycard statement of Sun 1 Nov (£1,458) and the Monzo October statement sum, line by line, to the actuals.

**The Projection**
- Its runs come from `make_future_plans.py` (MA-264), month by month; they replaced this script's yearly sketch on
  28 Oct 2026. The 26 Oct run at 09:53 (`R26` in `future-plans-v4.json`) starts after the correction, at £457,951.
- **The 26 Oct run's middle path:** £1,472,000 in 2036, £3,378,000 in 2046 and £5,313,000 in
  2056. In 2056, 8 in 10 runs end between £4,597,000 and £6,356,000.
- The assumptions:
  - Parag Parikh's 10.7% XIRR is shrunk to 9.06% (3.8 years of history moves the prior only a little).
  - The FD and the PPF are at their contract rate of 7.1%.
  - Salary growth is 4.17% for Arun (his measured 4.8%, blended with the UK's 3.5%) until he sets 4.8% at 10:40, and
    3.5% for Asha.
  - Inflation is 2.5% in the UK and 5% in India.
- The plan items:
  - a home extension, −£35,000 in Jun 2027;
  - Asha's bonus, +£3,000 every March (growing 3.5% a year from Arun's correction at 10:44);
  - a new car, −£25,000 in Jun 2031.
- **The what-if** (10:20): £60,000 down on a second flat in Jun 2028 puts 2036's middle path at £1,395,000,
  £77,000 lower. Code flags cash £14,462 below zero in Jun 2028, back above zero in
  Nov 2028.

# The future plans (MA-264): `future-plans-v4.json`

`make_future_plans.py` reads `household-v4.json` (it never changes it) and runs the household forward month by month
from 1 Nov 2026 to Dec 2056, as MA-261's engine is described (ARCHITECTURE §6.6). Run:
`python3 make_future_plans.py > future-plans-v4.json` (about 40 seconds: 300 Monte Carlo paths per scenario). Like the
first set, it is a design aid, not MA-219's engine; every name and figure is illustrative.

## The clock

One evening, Thu 5 Nov 2026, 20:41 to 21:22. The HDFC EMI was answered Paid at 09:12 (net worth £456,747), and Prototype
v4's Projection steps ran that morning. Arun moved the evening here from Thu 5 Nov on 28 Oct 2026, so the prototype's
Thursday comes before the plans. Every board of MA-264 shares this clock.

- **The evening's base run** is R5N, Thu 5 Nov 09:13, after the EMI was confirmed. It has R0's figures (Sun 1 Nov
  09:03), since the EMI was already in November's flows.
- **Prototype v4's Projection** shows R5N. Its what-if at 10:20 (`what_if_5nov`) puts 2036's middle path at
  £1,423,000 against £1,501,000, £78,000 lower. Code flags cash
  £15,377 below zero in Jun 2028, back above zero in Nov 2028.

Two corrections drawn on the v4 Projection boards on Mon 26 Oct hold here (lesson 19): Arun's salary growth is 4.8% (he
set it at 10:40), and Asha's bonus grows 3.5% a year (corrected at 10:44).

## The ledger

- **Income:** each member's take-home, rising each April (Arun 4.8%, Asha 3.5%); the Pune rent in rupees, rising 5%
  each April; Asha's bonus each March. From 60 (Arun in Jan 2051, Asha in Jan 2053) a pension pays 4% of its pot a
  year, and cash pays any gap, Balanced only once cash has run out.
- **Spending:** October's plan per category (£2,682 a month), each category with its inflation key, stepping up each
  January: UK 2.5%, UK health 4% (Health), India 5% (Family support, ₹25,000 a month).
- **Commitments:** the three EMIs to their end dates (car Feb 2029, HDFC Jul 2030, mortgage Oct 2045), the Parag
  Parikh SIP (₹10,000), LIC's premium (₹42,000 each March to 2030).
- **Plans:** the extension (−£35,000, Jun 2027), Asha's bonus, the new car (−£25,000, Jun 2031); one-offs are paid
  from cash.
- **Cash:** the Monzo pot, the Monzo savings and the NRE savings (£7,092 on 1 Nov), plus the maturities (the saver in
  Dec 2026, the SBI FD in Mar 2029, the PPF and LIC in Mar 2031). October's card statement (£1,458) is paid from it
  in November. Cash earns 3%.
- **The surplus rule: all to cash** (Arun, 3 Nov 2026; `ARCHITECTURE.md` §6 and §15). Each month's surplus stays as
  cash, on the base path and the fan alike; nothing is swept into a holding or a loan. Until MA-224 redrew the figures
  (25 Nov 2026) cash kept six months of outgoings plus the year's one-offs and the rest went into Balanced (ISA). Two
  readings this aid makes, for Arun to confirm when he looks at the redrawn boards:
  - **One cash figure, in pounds.** The plan says "in its own currency"; the aid converts each rupee flow at its
    month's rate and holds no separate rupee balance.
  - **In retirement a gap comes out of cash first,** and Balanced is sold only for what cash cannot cover. It was
    "Balanced pays any gap" while cash was held to six months.
- **Arun's floor:** a surplus of £500 a month (his setting). A month below it is flagged while anyone in the
  household earns a salary (to Dec 2052); in retirement only cash running out is flagged (Arun, 28 Oct 2026).
- **FX:** £1 = ₹112.50 on 1 Nov, drifting 2.44% a year (the inflation gap); each rupee flow converts at its month's
  rate.
- **Checked:** every month, opening cash + its flows = closing cash; every year's lines (rounded by largest
  remainder) sum to its surplus; no option leaves cash below zero.
- **How a figure is rounded.** Each group of lines (income by member, spending by category, the EMIs) is rounded by
  largest remainder to its group's total, and a surplus shown is the sum of its shown lines. So a total can sit £1 or £2
  from its exact figure rounded on its own, and the lines on a board always add up. The floor and cash flags use the
  exact figures. A month the pot tops up to exactly £500 can therefore show £498 to £501, and it is not flagged. The
  boards fold such months into their year, and say "no month is flagged" rather than "£500 or more every month".

## The evening

1. **20:41** Arun: "£4,000 a month from Jan 2029 for my kid's schooling". MyPaisa asks three things with chips:
   until when (Jul 2041), how the fees grow (4.5% a year, the UK school-fees prior), paid from where (the monthly
   budget).
2. **20:42** The impact card. The middle path moves:
   - 2031: £855,000 → £698,000;
   - 2036: £1,501,000 → £996,000;
   - 2046: £3,548,000 → £2,441,000 (−£1,107,000).

   The surplus is below the floor in 50 months, Jan 2029 to Feb 2035, at worst −£903 in Jan 2029. Cash stays above
   zero.
3. **20:43** Confirm saves it, with its audit row. The plan leaves the household short, so code works out the
   options, and the agent ranks them. Each one covers the £19,058 gap:
   1. A School fees pot from this month: £690 a month, Nov 2026 to Dec 2028 (£17,940); November's planned surplus
      £2,636 → £1,946. 2046: £2,441,000.
   2. Holidays £400 → £150, Eating out £180 → £100, Shopping £250 → £150 a month, from Jan 2029 to Jul 2041, and
      £5,458 from Balanced in 2029 to 2031. 2046: £2,549,000.
   3. £19,058 from Balanced over 2029 to 2035, £9,090 of it in 2029. 2046: £2,421,000.

   Two more: start the fees in Jan 2032 instead (only if the date can move), or pause the SIP (it covers £3,436, not
   enough on its own).
4. **20:46** Arun confirms the pot: two audit rows (the plan item, and November's budget), each with Undo.
5. **20:52** and **20:58**, for the picked option's later states:
   - "my salary goes to £5,500 a month from Sep 2028" (a change_flow; his take-home would be £4,778 by then);
   - "close my HDFC loan with the SBI FD when it matures" (a record_event: ₹6,17,538 clears the ₹5,93,849 balance in
     Mar 2029, ₹23,689 is left over, and the ₹39,390 EMI stops 16 months early).

## Against MA-193's Projection boards

MA-193's fan was sketched yearly, with October's surplus growing a flat 3% a year: £2,769,000 in 2046. This ledger grows
pay, prices and each commitment month by month. Since MA-264 every run the boards show is the ledger's, the 26 Oct run
included, so the v4 Projection boards, Prototype v4 and the Agent Journey take their Projection figures from `R26`
and `what_if_26`.

MA-261's sentences are used as this household would say them, keeping lesson 13:
- the school fees verbatim;
- the salary step at £5,500, not £8,000, which would nearly double Arun's take-home;
- the loan closed is the HDFC loan, with the SBI FD; the household has no SBI home loan, and ₹2 crore is thirteen
  times the HDFC balance.

## The rest of the evening (the picked options' states)

**On the Plans tab (21:08 to 21:13)**, each step a new run:

| Time | What happens | 2046 middle path |
| --- | --- | --- |
| 21:08 | Arun pauses Replace the car | £2,802,000 |
| 21:09 | He resumes it, back to 21:05's run | £2,762,000 |
| 21:11 | He corrects School fees' end in place, Jul 2041 → Jul 2040 (version 2) | £2,858,000 |
| 21:13 | He ends Replace the car ("we're keeping the car") | £2,897,000 |

**The wedding (21:15 to 21:18).** Arun: "£20,000 for my sister's wedding in Mar 2027". It is a one-off with no source, so it is paid
from the surplus and then cash.

- Saved at 21:16, it takes 2046's middle path to £2,862,000.
- Cash goes £19,871 below zero in Jun 2027, when the extension is paid, and is back above zero in
  Mar 2028. This is the rearrangement offered for cash, not for the floor.
- The ways code finds, each keeping cash at zero or above and the surplus at the floor:
  1. Take it from Balanced (ISA) when cash runs short: Balanced (ISA) pays £19,871 in Jun 2027. 2046: £2,840,000.
  2. Move the home extension to Mar 2028. 2046: £2,863,000.
  3. Pause the School fees pot until Jun 2027, and take the rest from Balanced: Balanced (ISA) pays £14,302 in Jun 2027. 2046: £2,846,000.
- At 21:17 Arun applies the first way. At 21:18 he undoes it: the wedding stays saved, and cash is flagged again.
- At 21:20 Asha sees that state: the Budget forecast with the cash flag, the Plans tab without pencils, and in her own
  chat the ways, with nothing she can apply.

## Home's two chart cards (MA-355): `home_charts`

Arun picked option 1a of MA-355 c on Wed 25 Nov 2026: on Home, "Invested against owed" and "Where the growth comes
from" share one card and one row of horizon chips (5, 10, 20 and 30 years; it opens at 5). Their figures are the key
`home_charts`, written by `home_charts()` from the 26 Oct run (`R26`), on the plan's path: no market swings, future
pounds, every month's surplus kept as cash.

- **Invested** is everything owned except property: cash, deposits, investments and pensions (Arun, 25 Nov 2026).
  Property is the two homes. **Owed** is the mortgage, the HDFC loan and the car loan, each run off at its own rate
  and payment; nothing is owed on the card on Mon 26 Oct.
- `today`: £178,916 invested against £246,743 owed. The home's correction at 09:52 does not move either figure.
- `months`: 362 rows, Nov 2026 to Dec 2056, each `{month, invested, owed}` in whole pounds.
- `crossing`: the first month invested is at or above owed, Jun 2028 (£226,195 against £221,586), with the month
  before it.
- `horizons`: for 5, 10, 20 and 30 years (each December), the invested total split into three parts that add up to
  it by largest remainder, with `growth_share`:
  - `held_today`, what is invested today;
  - `saved_from_income`, each month's surplus kept as cash, the SIP and the LIC premiums, less the plans paid from
    cash (pension income and Balanced sold in retirement only move money already counted, so they are left out);
  - `growth_and_interest`, what is left: markets, deposit and cash interest, less the rupee's drift.

  Dec 2031: £430,362 = £178,916 + £180,249 + £71,197 (17% growth). Dec 2046: £2,529,610, 32% growth.
- A deposit maturing is not a part: it only moves money from a deposit into cash.
- Where it sits and what we owe (the ring) need no key: they are `household-v4.json`'s assets and debts after the
  first record, grouped as property, pensions, investments, deposits and cash.
- Adding the key changed no other figure: every leaf of the set as it was is still there with the same value.

# The prototype's figure sets (MA-291, cut by MA-307)

`make_prototype_v5.py` joins `household-v4.json`, `future-plans-v4.json`, `talk-v5.json`, `wealth-v5.json`,
`team-india-v5.json` and `prices-v5.json` into Prototype v5's data file. MA-307 (Arun, 2 Nov 2026) made MyPaisa a
wealth tracker only, so the Forecaster's figures (`forecaster-v4.json`, MA-281), the engine's and the news and share
sets went with their scripts; git history keeps them. `prices-v5.json` is the price part of the old engine set, the
prices that value the holdings. `talk-v5.json` and `team-india-v5.json` were cut by hand to match the prototype, so
`make_talk.py` would put the market rows back, and `make_team_india.py`, which still reads the deleted Forecaster and
engine sets, cannot run, until each is cut the same way.

# The real household's shape, made-up figures (MA-378): `household-v5.json`

`make_household_v5.py` writes the set: `python3 -I make_household_v5.py > household-v5.json`. `household_v5.py check
household-v5.json` checks it. The set has the owner's real household's records, by kind and by owner pattern, and none
of its figures. Every amount comes from `random.Random(378)`, sized for its kind and currency: a rupee deposit in lakhs,
a UK pension in tens of thousands of pounds. None is derived, scaled or perturbed from a real figure, and the dates are
made up too. **Every figure and every person here is made up.**

- **People.** Akash is the owner and admin. Mashu is a member. Mani, the mother, is a member called "Ma". Rishi is
  Akash and Mashu's son, a dependant with three school-fee plans.
- **Names kept.** The banks, insurers, assets and shares keep the names the owner chose to keep: SBI, Post Office, BOI,
  LIC, HDFC Life, the two Indian flats (Tattvam, Merlin Ivy) and the share names. No policy, account or folio number,
  street address or other person's name is in the set.
- **Ids.** Every id is new, made from its kind and a number (`fixed_deposit_3`, `home_loan_1`, `plan_spend_4`,
  `line_2027-01_2`). v4's records keep their own ids.
- **Ownership** follows the owner's rules:
  - the two Indian flats are owned in thirds, 33.34, 33.33 and 33.33;
  - both SBI home loans are Akash's, `paid_from: "akash"`;
  - a holding Mani shares with Akash is hers outright, with Akash as a 0% joint holder (`joint_holders`).
- **Rates.** `fx` holds made-up rates for Tue 1 Dec: £1 = ₹110.18, $1.2485 and, since MA-388, €1.17, the euro the
  boards and the scenes show (Arun's answer D1, 11 Dec 2026), written as a constant so no other figure moves. The seed
  stores the three pound rates (`GBPINR`, `GBPUSD`, `GBPEUR`) as the household's day rates and refuses a file without
  any of them, naming the key; `USDINR` and `USDPLN` are cross rates it leaves out. The schema names `GBPEUR` as
  optional, so an older file still passes `check`.
- **Blocks.** Exactly the HouseholdV5 blocks: `schema`, `about`, `clock` (Wed 2 Dec 2026), `fx` (made-up rates),
  `members`, `dependants`, `assets`, `debts`, `income`, `budget` (December to June), `payment_schedules` (the two
  flats), `plans`, `pot_projection`, `growth_policy` and `totals`.
- **Growth.** Policies, the ULIP and every deposit are `fixed_maturity`. Shares and mutual funds are `default` at 6%,
  or `xirr` where their flows are dated. Pensions and NPS are `valuation_xirr` (the Aviva pension at the default, see below). Property is `valuation_cagr` at 6%.
  Cash, savings and the rent deposit are `none`. The UK pot is projected at 3% a year simple interest, credited monthly
  on the principal at the end of the month before, never on interest.
- **v4's records are kept** as made-up extras, so the pages built on v4 still find them:
  - all 16 of v4's assets and 4 of its debts, with their v4 ids and figures;
  - owners remapped arun → akash and asha → mashu;
  - each with the growth method its class implies;
  - three v4 debt keys the v5 schema does not name are left out: `balance_after`, `balance_after_nov_emi` and
    `balance_note`;
  - the four priced holdings, `balanced`, `nasdaq`, `robotics` and `silver`, carry their `units` and `price` from
    `prices-v5.json`, placed after `value` (MA-217, Arun's Q1 a, 11 Dec 2026), so the seed stores them as
    `units_held` and `price` and the api can say them. The generator stops unless the units at the price make the
    value to the pound.

  v4's scene blocks (check-ins, statements, the what-if and the totals after each frame) are not in v5; MA-380 rebuilds
  them in `scenes-v5.json` (below). `household-v4.json` and `make_household.py` are unchanged.
- **Rolled forward to v5's clock** (MA-380, Arun's Q1, 2 Dec 2026). v4's extras stood at Mon 26 Oct; v5's day is
  Wed 2 Dec. No random figure is drawn for this, so every other figure stays as MA-378 drew it:
  - each v4 loan takes every payment due after v4's balance date up to and including today, by v4's own method (a
    month's interest on the balance, less the payment, to the penny; the lead, 2 Dec 2026): the mortgage two (1 Nov
    and 1 Dec), £224,353.48 → £223,079.75; the car one (20 Nov), £8,938.81 → £8,643.66; HDFC one (5 Nov),
    ₹15,13,257.40 → ₹14,84,586.73, v4's own balance after November, which the generator holds it to. HDFC's 5 Dec
    EMI is the scenes' pending one. Each `payments_made` goes up by the payments taken;
  - the card's Sun 1 Nov statement (£1,458) is shown paid in full on Fri 20 Nov; the next statement is Tue 1 Dec's,
    due Sun 20 Dec, and nothing is owed on the card today;
  - Home's valuation is due Sun 6 Dec, the same four days after today as v4's 30 Oct was after 26 Oct. The Pune
    flat's stays overdue since 15 Jul.
- **Plans carried and added** (MA-380, Arun's Q2 and Q3). v4's three plan items keep their v4 ids and figures, as
  v5's plans hold them, with a positive amount and a type: `extension` (Home extension, £35,000 in Jun 2027),
  `bonus` (Mashu's annual bonus, £3,000 each March to Mar 2052, growing 3.5% a year; it was Asha's) and `car2`
  (Replace the car, £25,000 in Jun 2031). The chat's schooling is Rishi's fourth plan, `plan_spend_19`: "Add £1,500 a
  month for my kid's schooling", Jan 2029 to Jul 2041, fees rising 4.5% a year (v4's evening's answers). Arun cut it
  from v4's £4,000 on 2 Dec 2026: £4,000 drove the UK pot below zero, and no way could cover it.
- **Workplace pension · Aviva** (`workplace_pension_1`, Arun, 2 Dec 2026): its rate is null, so it grows at the 6%
  default, as a pension with no reliable history does. Its made-up XIRR over two valuations (18.79%) compounded to
  about £11M; the valuations and their cash flows stay, as information. Its earlier values say what each is: "an
  earlier statement" (dated) and "a figure from an old sheet" (undated; MA-217, Arun's Q1 b, 11 Dec 2026). The seed
  writes a dated one's `what` as its valuation's `note`, and a valuation record's one undated value as its kind's
  `undated_value` and `undated_note` (kinds version 3).
- **Totals** count every non-stale record, v4's extras included, per member and per currency, in each record's own
  currency. Six matured deposits are stale and left out.

## The check

`python3 -I household_v5.py check <file>` exits 0 when the set holds and 1 with each fault listed. It exits 2 when the
file cannot be read or parsed. It refuses:

- a key the schema does not name, or a required one missing;
- a total that does not recompute from the records: by member, by currency, the budget's months, the living costs and
  the pot;
- an owners list that does not sum to 100 (99.99 is refused);
- an owner, `member_id`, `paid_from` or joint holder who is not a member;
- a `linked` id, which may name several ids separated by commas, that is not a record;
- a dependant's plan, a plan's dependant or a schedule's property that does not exist;
- a growth method outside its class in `growth_policy`;
- a `growth.flows` entry in any shape but `[date, amount]`, `[date, amount, units]` or `{date, amount, units}` (units
  optional, or null), an amount of zero or with more than two decimal places, or a flow dated after the record's figure
  date (`valued`, else `matures` once past, else an XIRR record's `growth.to`, else `clock.today`) (MA-110);
- a `clock.today` that is not a day, `YYYY-MM-DD`, and NaN or Infinity anywhere in the file (exit 2) (MA-110);
- an earlier value's `what` that is not text of 1 to 500 characters, and a second undated earlier value on a
  `valuation_xirr` or `valuation_cagr` record, which keeps one (MA-217; the seed refuses the same).

`test_household_v5.py` (stdlib, `python3 -I`) holds the cases. Each refusal mutates a copy and expects its own message.

## The local overlay (dev only)

The owner's real file stays on his laptop, in `.local/`, which git ignores. The lead turns it into the overlay with
`python3 -I docs/design/figures/household_v5.py overlay .local/dataset/household-real.json .local/household-local.json`:

- **Renamed:** `projection` → `pot_projection`, `*_alternative_per_term` → `alternative_per_term`, `alternative_from_*`
  → `alternative_rate`, `school_year_*` → `school_year` and `payment_<mon>_<yyyy>` → `payment_change`.
- **Dropped:**
  - everywhere: `src`, `also_src`, `ext`, `cell`, `gbp_cell`, `settled` and `*_sheet` mirrors;
  - at the top: `reconciliations`, `extensions` and `projection_sheet`;
  - in `fx`: `cells`, `fallbacks_in_formulas` and `note`;
  - in `totals`: `excluding_synthetic_balances` and `note`;
  - in the projection, its audit-only keys: `clock`, `sheet_2040` and `growth.why_monthly`;
  - any optional field whose value is null where the type does not allow null.
- **Packed:** a payment schedule's flat keys go into `figures` (numbers) and `notes` (text).
- **Filled:** a member's missing currency in `totals.by_member` gets nil totals.
- **Left as it is:** an earlier value with no `what`; `what` is optional, and no label is filled in.
- **Beyond the contract's wording, agreed with the lead (2 Dec 2026):** the packing and the nil totals above;
  `settled` dropped wherever it appears; a `growth_policy` class entry may be a kind or an id (the real file lists ids);
  and all of v4's records kept with their v4 ids, `pension_arun` and `sipp_asha` included.
- **Refused:** any other key. The adapter exits 1, prints the key paths to this terminal only and writes nothing.
- **Fails closed:** it writes only to a path `git check-ignore` passes, run in the output's own folder. Any other path
  exits 2 before the real file is read.

The fixture `fixtures/real-shaped-household.json` is a made-up file in the real file's shape, for the adapter's tests.

# The scenes on household-v5 (MA-380): `scenes-v5.json`

`make_scenes_v5.py` reads `household-v5.json` beside it (it never changes it) and writes the scenes the pages play:
`python3 -I make_scenes_v5.py > scenes-v5.json`. `test_scenes_v5.py` (stdlib, `python3 -I`) holds the cases. The web
stub's copy, `web/src/lib/stub/scenes-v5.json`, is the file byte for byte. Each scene is rebuilt from its host record,
found by id, at v5's clock: a figure is the host's, v4's extras keep v4's figures, members are v5's, and rupees are
at the set's own £1 = ₹110.18. A host that is missing stops the generator, naming it. **Every figure and every person
here is made up.**

- **`clock`:** Wed 2 Dec 2026; prices at the Tue 1 Dec close; `rate_day` the rates' day; £1 = ₹110.18 and $1.2485
  from v5; €1.17 kept from the boards (Arun's Q9).
- **`first_record`:** £5,000 of Monzo savings, Akash's, registered at 09:41 today (v4's record, `monzo_savings`).
- **`correction`:** Home's value corrected in place at 09:52, £415,000 (the host's) → £428,000, "your estimate".
- **`check_ins`:** v4's seven, each `{id, when, what, record, amount, asks}`, dated from its host's own day field
  and sorted by `when`. The id is `<record>:<YYYY-MM>`, the month its `when` falls in; closing the budget has no
  record and is `budget:<the month it closes>`.
  - A valuation is asked from the week before it is due, and today when it is overdue (v4's Home: due 30 Oct, asked
    26 Oct). So Home (due Sun 6 Dec) and the Pune flat (overdue since 15 Jul) are both today at 09:00.
  - Close November's budget: Tue 1 Dec, the 1st of the month after.
  - The HDFC EMI on its payment day (Sat 5 Dec), the Parag Parikh SIP on its day (Thu 10 Dec), the saver on its
    maturity (Mon 14 Dec, £10,460), and the card bill on its next statement's due day (Sun 20 Dec).
- **`emi`:** December's HDFC EMI, as `checkins.ts` works it: `before` is the host's balance, `interest` a month's on
  it, `after` the EMI taken from both, `payoff` the balance with the interest; `next` a month on. It replaces v4's
  `balance_after_nov_emi`, which v5 does not hold.
- **`card_bill`:** the card's Tue 1 Dec statement, due Sun 20 Dec, with November's card lines; its balance is its
  lines' sum (£1,394) and its minimum the last statement's (£25).
- **`budget_close`:** November's close, made up (Arun's Q4), in v4's `budget_oct` shape plus `month`, `closes` and
  `current_statement` (`recognised` and `spend_lines`):
  - each category's plan is December's spend lines in that category, or a living-cost item, rounded to the pound
    (Bills and council tax, Subscriptions, and the seven living costs: nine categories, £1,742);
  - each actual is seeded (`random.Random(380)`, never from a figure): Subscriptions, Contents insurance and Mobile at
    their plan, the rest between 70% and 120% of it (£1,718 in all);
  - the two statements sum, category by category, to the actuals: the card's (food, travel, fuel, eating out, the
    house, the Mac) and the Monzo current account's (energy, insurance, phone, Monzo Max);
  - income is December's pay (£8,000); the EMIs are December's debt lines and v4's three loans' payments, HDFC's
    at the day's rate (£2,922); the SIP is ₹10,000 at the day's rate (£91);
  - the surplus is income less spending, the EMIs and the SIP: £3,245 planned, £3,269 actual, a savings rate of 40.9%;
  - `recognised` holds what is not spending: the EMIs, the 1 Nov card statement's £1,458 paid on 20 Nov (a transfer),
    the two salaries and the two Future pot moves.
- **`expect`:** the tests' oracle, the household's totals at `start` and after each scene in turn (`after_first_record`,
  `after_correction`, `after_emi`, `after_card_statement`, each on top of the ones before): `own_gbp`, `owe_gbp`,
  `net_gbp`, `net_inr`, `by_country_gbp`, `by_member_gbp` and `liquid_gbp`. They are worked out as the stub's
  `sums.ts` works them: stale records left out, every rupee through the pound at ₹110.18, own and owe each rounded
  once, net their difference, the member and country splits by largest remainder, and the rupee net converted as
  `fx.ts` converts (rounded once, half away from zero). `net_inr` is so the rounded pounds converted, not what Home
  shows: since MA-486 Home adds the records up in rupees (₹9,46,69,365 at the start). Start: £859,224 (₹9,46,69,300);
  after the card statement:
  £876,092. Run on v4's records at ₹112.50, the same code gives v4's own totals before and after the first record and
  the correction exactly; after v4's statement and EMI it differs only where `make_household.py` rounded otherwise
  (the rupees half to even, and one member absorbing the pound).
- v4's `what_if` and `autopay_digest_week` are not carried: nothing reads them.

# The future plans on household-v5 (MA-380): `future-plans-v5.json`

`make_future_plans_v5.py` reads `household-v5.json` from its own folder (it never changes it) and runs the household
forward month by month from Dec 2026, the clock's month, to Dec 2056. Run: `python3 -I make_future_plans_v5.py >
future-plans-v5.json` (about 2 seconds, 300 seeded paths a run; compact JSON, about 178 KB). The web stub's
`future-plans-v5.json` is the same bytes, and `scripts/privacy_gate.py ci` holds both. `make_future_plans.py` and
`future-plans-v4.json` stay, for Prototype v5. A design aid, not MA-219's engine. **Every figure and every person is
made up.**

## The rules

- **Each record by its `growth.method`:**
  - fixed_maturity stays at `value_until_maturity` to its month, pays `at_maturity` (its value when that is unknown)
    into the UK pot then, and holds nothing after; one with no maturity day stays flat;
  - xirr and default compound at `growth.rate`, or the 6% default when it is null;
  - valuation_xirr the same, so a pension or NPS with no rate grows at 6% (the Aviva pension too, since Arun's call
    of 2 Dec 2026);
  - valuation_cagr at `property_cagr` (6%), the flat under construction included;
  - none is flat: cash stays flat.
- **The UK pot:** its planned path is `pot_projection.months` to Dec 2040, then 3% a year simple interest with no
  planned additions. Each month's surplus beyond the planned addition goes in too (or comes out, when the month
  leaves less), at the same 3% simple, credited monthly on the principal, never on interest. Its opening is taken
  as already in the cash records, so the path starts at today's net worth.
- **Debts:** by payment and rate (no rate is 0%; the budget's debt lines pay the debts they name; a loan clears its
  residue in its end month); by planned payoff (held, with any draws, then cleared at its balance, so its payoff
  plan is not counted twice); or by the pre-EMI schedule (each stage's pre-EMI, the balance held, then cleared).
- **The ledger:** take-home pay rising 3.5% each April to the made-up retirements (Akash Jan 2051, Mashu Jan 2053; a
  pension then pays 4% a year); the other income lines and rents; the budget's months, then its steady month, plus
  the living costs, rising 2.5% each January; the SIP and the dated premiums; and every dated plan with an amount
  (`settings.plans_left_out` lists the rest and why). Every month: the pot at the start + the month's flows = the pot
  at the end; every year's rounded lines add up to its surplus.
- **The fan:** `random.Random(380)` shocks each market class's year (UK and India shares and pensions, UK and India
  property) around each record's own rate; deposits, policies, cash, the PPF and the pot are never shocked.
- **The ways:** a way tops up only the months the school fees push under the £500 floor, never a month the
  household was already under without them (a term's fees, January's tax).

## The blocks

The v4 web extract's blocks and shapes (`settings`, `clock`, `runs`, `forecast`, `plans`, `rearrange`, `evening2`,
`home_charts`), plus `plan-figures.json`'s `conversation`, `impact` and `later`. v4's `R26` is now `base`. New:
`assumptions` (one per growth class and the pot), `plan_items` (the three hosts: `extension`, `bonus`, `car2`) and
`milestones` (maturities, loans ending, the mortgage's fixed rate ending, the retirements). The evening is Wed 2 Dec,
20:41 to 21:22, and Akash speaks; the school fees are Rishi's fourth plan, `plan_spend_19` (£1,500 a month from Jan
2029 to Jul 2041, rising 4.5% a year).

## What the figures say

- `base.start` is £859,224, Home's hero at the clock. Dec 2040: the pot £611,414 (planned path £569,836), net worth
  £2,716,000 on the plan path. 2056's middle path is £7,032,000, with 8 in 10 runs between £5,352,000 and
  £9,394,000.
- The base run's pot dips £1,271 below zero in Jan 2030, the one month the SBI loans are cleared at their balances;
  it is shown as it is.
- The school fees take 2046's middle path from £4,308,000 to £3,914,000 and open a £1,710 gap under the floor in
  4 months, Feb 2029 to Jan 2040. Each way covers it: a School fees pot of £60 a month from this month to Dec 2028;
  the trims with £389 from Balanced; or £1,710 from Balanced. With the fees the pot is below zero from Jan 2030,
  lowest −£21,131.
- The wedding (£20,000 in Mar 2027) takes the pot below zero from Apr 2027, lowest −£16,424 in Feb 2028. Taking it
  from Balanced (£16,368), or pausing the School fees pot and taking the rest from Balanced (£15,946), keeps the pot
  at zero or above before Jan 2030; moving the extension does not.

`test_future_plans_v5.py` (stdlib, `python3 -I`) holds a hand-worked case per rule, mutating a copy of household-v5
for each, and checks the start, the shapes, the hosts, that every way covers the gap, the size, the run time and the
byte copies.

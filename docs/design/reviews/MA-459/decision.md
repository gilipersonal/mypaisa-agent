# MA-459: investment accounts, with a curve, an XIRR and every payment by date

## The request

Arun, 21 Dec 2026: "I need to track this as a separate stock shares and investment section, not as deposit. It should
be able to calculate the XIRR, the date of investments, and other things that you feel is necessary. XIRR will be
calculated based on the data I give you. If nothing is given, assume 6%. I need the investments to be shown with proper
graphs and charts as needed, so that I can see the curve. This is just one. I'll be giving you more such investments
soon for myself and my wife and my other stock shares in India."

And: "I'll give you the detailed withdrawal and deposit [list] so that you can calculate XIRR. For now, just assume 6%."
Then: "Start the design".

## What is there today

- Assets has an **Investments** group. A holding known by its units and price has its own sheet; it opens beside the
  list at desktop and over it on a phone.
- An **account** known by its balance (a Stocks and Shares ISA, a general investment account, an Indian demat or fund
  folio) falls to a plain sheet that says "One value on record" (`asset_sheet.py`, `single()`). It has no curve, and
  nothing on it says what went in or when.
- The XIRR over dated payments, the household's 6% default with its "Default" chip, and the working behind the chip are
  built (MA-217: `wealth/returns.py`, `XirrChip.svelte`, `XirrWorking.svelte`).
- One existing sheet has a value-against-paid-in line: a fund on a SIP (`fund_sections`). Its monthly points are worked
  out, "each SIP grown at its XIRR", not recorded balances. This round's rule is stricter (question 4).
- The local stack was not started for this round, so there is no capture.

## The round

Artifact: https://claude.ai/artifact/JgPhPPfC8JCbixgGY7go39 (private, created 21 Dec 2026, version 1797852853-b46a). Host page: `options.html` in this folder.

| Option | Browser (`app-v1/Web v4 · Investment account.dc.html`) | iPhone (`ios-v1/iPhone v4 · Investment account.dc.html`) |
| --- | --- | --- |
| **1a, recommended** | `Browser · Investments 1a · Desktop` (`#f-1a-desktop`), `Browser · Investments 1a, all accounts · Desktop` (`#f-1a-all-desktop`), `Browser · Investments 1a · Phone 390 · Dark` (`#f-1a-phone`), `Browser · Investments 1a, all accounts · Phone 390 · Dark` (`#f-1a-all-phone`), and the states below | `iPhone · Investments 1a · Light` (`#f-1a`), `iPhone · Investments 1a, all accounts · Light` (`#f-1a-all`) |
| 1b | `Browser · Investments 1b · Desktop` (`#f-1b-desktop`), `Browser · Investments 1b, all accounts · Desktop` (`#f-1b-all-desktop`), `Browser · Investments 1b · Phone 390 · Dark` (`#f-1b-phone`), `Browser · Investments 1b, all accounts · Phone 390 · Dark` (`#f-1b-all-phone`) | `iPhone · Investments 1b · Light` (`#f-1b`), `iPhone · Investments 1b, all accounts · Light` (`#f-1b-all`) |
| 1c | `Browser · Investments 1c · Desktop` (`#f-1c-desktop`), `Browser · Investments 1c, an account · Desktop` (`#f-1c-account-desktop`), `Browser · Investments 1c · Phone 390 · Dark` (`#f-1c-phone`), `Browser · Investments 1c, an account · Phone 390 · Dark` (`#f-1c-account-phone`) | `iPhone · Investments 1c · Light` (`#f-1c`), `iPhone · Investments 1c, an account · Light` (`#f-1c-account`) |

1a's states, all in the browser file: put in known, no dates (`#f-no-dates`); one balance only, seen by a member who is
not an admin (`#f-one-balance`); at a loss (`#f-loss`); a rupee account (`#f-rupee`); Hide amounts (`#f-hide`); loading
(`#f-loading`); the curve did not load (`#f-error`, not built: the curve comes with the page); no account yet (`#f-empty`); a long name at 320 (`#f-long`).

1a on iPad, drawn after the pick, in `ios-v1/iPad v4 · Investment account.dc.html`: `iPad · Investments 1a · Light`
(`#f-ipad-1a`), the group and one account side by side in landscape. The foldable and iPad in portrait are not drawn.

Files the boards load (the iPad board loads the same `ios-v1` files as the iPhone one), by path under `docs/design`: `app-v1/support.js`, `app-v1/tokens.css`, `app-v1/motion.css`,
`app-v1/motion.js`; `ios-v1/support.js`, `ios-v1/tokens.css`, `ios-v1/ios.css`, `ios-v1/motion.css`,
`ios-v1/motion.js`. `tokens.css` in turn loads `ds-v1/fonts.css` and its four fonts:
`ds-v1/inter-latin-wght-normal.woff2`, `ds-v1/inter-latin-ext-wght-normal.woff2`,
`ds-v1/nunito-figures-latin-800.woff2` and `ds-v1/nunito-figures-rupee-800.woff2`.

### The figures

All made up: the accounts, platforms, shares, account numbers and amounts, and the rate £1 = ₹110. Akash (an admin,
signed in), Mashu and Mani are household-v5's test people. Today is Mon 21 Dec 2026. The totals beside the folded kinds
are household-v5's own; Investments' is this round's.

| Account | Balance | Put in | Taken out | Gain or loss | XIRR |
| --- | --- | --- | --- | --- | --- |
| Akash, Stocks and Shares ISA | £27,060 | £24,000, 42 payments | £1,500 | ▲ £4,560, 19.0% | 9.4%, 44 flows |
| Akash, demat account | ₹11,00,000 (£10,000) | ₹8,80,000, 7 payments | nothing | ▲ ₹2,20,000, 25.0% | 10.8%, 8 flows |
| Mashu, Stocks and Shares ISA | £8,640 | £9,000, no dates | nothing | ▼ £360, −4.0% | 6%, Default |
| Akash, general investment account | £7,120 | £8,000, 5 payments | nothing | ▼ £880, −11.0% | −5.4%, 6 flows |
| Mashu, fund folio | ₹4,75,200 (£4,320) | ₹3,96,000, 36 SIPs | nothing | ▲ ₹79,200, 20.0% | 12.6%, 37 flows |
| Mani, demat account | ₹2,20,000 (£2,000) | not on record | not on record | not known | 6%, Default |
| **All** | **£59,140** | **£52,600**, 5 accounts | **£1,500** | **▲ £6,040, 11.5%** | **7.0%**, all 6, 2 of them at the default |

The combined 7.0% follows Arun's answer under Pick: (£48,500 × 7.18% + £10,640 × 6%) ÷ £59,140 = 6.97%. £48,500 is
today's balance of the 4 accounts with dated payments, solved together over 92 flows (82.0% of the total); £10,640 is
Mashu's ISA and Mani's demat account at the household's default (18.0%). 1a's group shows it on every door; 1b's and
1c's keep the 7.2% over the 4 dated accounts that the round drew, as the record.

Gain is the balance plus what was taken out, less what was put in; its percent is over what was put in. Each XIRR is
solved from the payments drawn, the way the engine does it (years of 365.25 days, Newton's method from 8%), and checked
by a separate bisection.

### What every option keeps

- **Never an invented balance.** The line joins recorded balances, with a dot at each, and the page says how many. A
  reading lands only on a recorded balance.
- **Money in** is a blue step at each dated payment, net of what was taken out, so the gap between the two is the gain.
- **A payment between two balances** lifts the step before the line can show it. That is not a loss, so it is left
  unshaded: only a stretch beside a balance recorded below the money in is shaded as a loss.
- **A loss** is ▼, the word Loss, and `--mp-down-quiet`, the grey the system uses for a fall. Red stays for alerts.
- **Long lists fold.** A run of equal monthly payments is one row, so 43 movements read as four; "Show all 43 by date"
  opens them by tax year. A tab beside it holds the balances, six before the reader asks: the chart as a table.
- **6% is named for what it is.** On an account below what went in, the note says "assumed, not earned", so a 6% beside
  a loss does not mislead.
- Create in the chat, correct in place: Update and Ask open the chat, an admin's figures carry the pencil, and nothing
  adds, buys or sells. Key details and Files end the sheet.
- Tokens only, no new colour. The value line, money in and gain pass the dataviz check in light. In dark they fail only
  its lightness band, on purpose, as MA-446 records (they are tuned for 25% brightness).

### 1a, recommended: the curve leads

The curve is the first thing on the sheet: balance, money in, the gap shaded, a reading that follows the pointer or
finger, and 1M, 6M, 1Y, Tax year and All. A range with fewer than two balances is struck through and says why. Tax year
starts on 6 April in the UK and 1 April in India. For any range but All, a line says what it did: "From £20,310 on Sun
5 Apr 2026: £4,000 paid in, and the investments gained £2,750." Put in, taken out, gain, XIRR and the first and last
payment follow. The group is the same chart for every account together, then the accounts by whose they are.

- **Best at:** showing the curve, and how much of it is your own money.
- **Gives up:** the year-by-year split is one switch away, and accounts are compared in a list, not side by side.

### 1b: the story of the money

A sum first: put in, less taken out, plus what the investments did, is today's balance. Then each tax year as bars that
carry one year's balance to the next, with the same figures as a table, and the curve second. A tap on a year lights
its row; "This tax year" shows quarters. The group lays every account on one scale in pounds.

- **Best at:** telling your saving from the market's doing, and showing which year lost money.
- **Gives up:** the curve is below the fold. It needs a balance at each tax year's end, or that year cannot be split.
  At 320 its table has room for four of its five columns, so "Came out" is dropped there.

### 1c: all accounts first

Investments becomes its own page: a small curve for each account of its gain or loss as a share of what went in, all on
one scale, so a rupee folio and a pound ISA compare fairly. A pointer on one moves the reading on all of them, and the
tiles can be ordered by balance, gain or owner. An account opens with the others in a row above it, and its curve
switches between percent and pounds.

- **Best at:** comparing six or more accounts across people and countries.
- **Gives up:** an account's size is a number, not a shape; an account with no payments on record has no curve; and it
  leaves the list-beside-record layout every other kind uses.

### Why 1a

Arun asked to "see the curve", and 1a puts it first for one account and for all of them. It also copes best with what
he has now: with no dates it shows the two amounts and says what to send, and the curve appears once there are two
balances. 1b needs a balance at every year's end before it can say anything. 1c comes into its own with many
well-recorded accounts, and its percent tiles can join 1a's group later without changing the sheet.

## What the build touches (for 1a)

- **A new kind, yes:** `investment_account` in `backend/src/mypaisa_agent/seed/kinds.json`, known by its balance, in
  pounds or rupees. Today such an account has to borrow a kind made for units and a price (`share`). Its fields: the
  usual name, owner and currency, `invested` (the total put in, when there are no dates), the Key details fields, and
  the parts inside it with their amounts. Its events all exist already: `opening`, `valuation` for a dated balance,
  `contribution` and `withdrawal` for a dated payment.
- **Backend:** the kind's XIRR over its contributions and withdrawals through `wealth/returns.py`; an account section
  in `wealth/asset_sheet.py` with the balances, the steps, the payments and the parts; the group's totals and curve in
  `wealth/assets.py`; the pooled XIRR, which ARCHITECTURE §6 places in MA-212. Goldens in pounds and rupees.
- **The group's curve** needs a rule for accounts whose balances fall on different days. The board adds them at quarter
  ends, where each dated account has a balance, and converts rupees at today's rate.
- **Web:** the chart, its reading and range switch, the payments and balances list, and the group page in
  `web/src/lib/components/records/`, with selectors in `web/src/lib/test-ids.ts`.
- **Chat:** reading a list of payments and withdrawals, or a statement, into dated events behind one Confirm.
- **iOS:** Swift Charts with a selection, when Arun says.
- **Records, after the pick:** the trace row, PLAN, ARCHITECTURE §6, §8.3 and §8.4, and the Jira story.

## Questions for Arun

1. **How are your Indian shares kept: by account, or share by share?** Recommended: one entry for each demat account,
   with its shares listed inside when a statement names them, so nothing is counted twice. The shares tracked one by
   one today would move inside their account.
2. **Should the group's return count only accounts with dated payments?** Recommended: yes, and say how many. Mixing in
   the assumed 6% would make a guess look like a result.
3. **Which exchange rate should the group's past balances use?** Recommended: today's, as drawn, so the curve shows the
   investments and not the rupee. The rate on each day would be closer to what each payment cost in pounds.
4. **Should the fund sheet that exists today follow the same rule?** It draws a worked-out line between payments.
   Recommended: yes, dots only where a value is on record, as its own small story after this one.

## Pick

**1a, the curve leads.** Arun, 21 Dec 2026, picked "A: the curve first" of the three options, and answered:

- Settled: How are your Indian shares kept. One entry for each demat account, with its shares listed inside ("One entry
  per demat").
- Settled: Should the group's return count only accounts with dated payments. No: "All, using 6% for the rest". Every
  account counts. This is not what the round recommended or drew, so 1a's group frames are changed to it. How it is
  worked out (the lead's call, told to Arun the same day): the XIRR of the accounts with dated payments, solved over
  their payments together, and the household's default rate for the others, weighted by today's balances; the chip says
  how many accounts are at the default.
- Settled: Which exchange rate should the group's past balances use. Today's ("Today's rate").
- Question 4 (the fund sheet that exists today) was not put to him: it stays open, as its own small story.

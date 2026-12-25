# Home, pick a month: the contract (MA-477)

Arun, 24 Dec 2026, picked **1a, Pick a month** (`docs/design/reviews/MA-477/decision.md`). The boards are
`docs/design/app-v1/Web v5 · Home 1a.dc.html` and `docs/design/ios-v1/iPhone v5 · Home 1a.dc.html`; how they behave is
`docs/design/reviews/MA-477/home_a.js`, and how they look is `home_a.css` beside it. Every name and figure here is made up.

The api works out every figure, every share, every place on the line and every sentence with a sum behind it. The door
draws them, and adds nothing up.

## 1. The read

`GET /v1/home?view=<household or a member's id>&currency=<GBP|INR|USD|EUR>` answers `Home`. It takes the same query, gives
the same refusals (401, 403 `not_a_member`, 503 `no_rates` and `record_unreadable`) and answers a view the reader has no tab
for as the household's, as `GET /v1/overview` does. `/v1/overview` and `/v1/own-owe` stay as they are.

| Layer | File |
| --- | --- |
| Domain | `domain/home_page.py`: the frozen documents below, on `DomainModel` |
| Wealth maths | `wealth/home_page.py`: `compose_home(figures, reader, view, currency) -> Home`, pure |
| Service | `services/home_page.py`: `HomePageService(reader: HomeReader)`; it masks a viewer's document |
| Api | `api/schemas/home_page.py` (`home_out`), the route in `api/routers/wealth.py`, the provider in `api/deps.py` |

`HomeReader` reads what is needed already. What is left of a loan does not depend on its events, so a debt is
`debt_of(holding, ())` and Home makes no read it does not make today.

## 2. The document

Python names here; camelCase on the wire. `Fig` is `domain/overview.py`'s, a whole amount in the currency asked for. A
share or a place is 0 to 1. An index (`at_month`) points into `months`. Optional fields are left out, never null.

```
Home
  empty: bool                      no records at all; then `page` is left out, and the door draws today's empty Home
  head: str                        "Household · Thu 24 Dec", as the Overview's
  view: str, views: ViewOption[], currency
  rate: str                        the Overview hero's rate line, for the head's pill
  foot: str                        the Overview's
  page: HomeMonths?                everything below
  masked: bool                     as on the Overview

HomeMonths
  total: Total                     the headline
  owed_label: "Owed", net_label: "Net worth"
  months: Month[]                  [0] is today; at least one
  debt: "falls" | "stays" | "none"
  line: Line?                      only when debt is "falls"
  stays_text: str?                 only when debt is "stays"
  none_text: str?                  only when debt is "none"
  loans: Loan[]                    empty when debt is "none"
  payouts: Payouts?                left out when nothing has a day to pay out
  picks: Pick[]                    [0] is "all"; empty when nothing is owned

Total
  label: "Total wealth"            "What I own" and so on is the cards'; the headline is always "Total wealth"
  kept: "kept at today's value"    said beside it while a month ahead is picked
  figs: { currency, fig, rate? }[] the same total in GBP, INR, USD, EUR; rate is "£1 = ₹110.18", left out for GBP
  stats: { id, label, note, fig }[]
      ready     "Ready to spend"   "cash and investments"
      maturity  "At maturity"      "once every deposit pays out"
      to_come   "Still to come"    "from deposits"
      the last two are left out when no deposit has a maturity value

Month
  label: str                       "Today", then "Jan 2027"
  owed: Fig, net: Fig
  up: share                        how high the line stands
  owed_share: share                owed against owned, held to 0..1, for the ours and owed bar
  owed_pct: "27%", ours_pct: "73%" they add up to 100, unless more is owed than owned: then "0%" and the true figure

Line
  xs: ChartTick[]                  "Today" at 0, then January of years, six labels at most, none closer than 0.1
  ys: ChartTick[]                  one or two amounts, amount=True (masked)
  flat: Fig?, flat_up: share       the part with no end worked out, and how high it stands; left out and 0 when none
  flat_text: str?                  goes after the figure: "has no end date on record"
  clear_text, clear_short: str     "Loans with an end date are clear by Oct 2045", "Loans that end are clear by Oct 2045";
                                   with no flat part both are "Everything is paid off by Oct 2045"; when the flat part
                                   has an end date and no payment that clears it, "The other loans are clear by Oct 2045"

Loan
  id, name, short                  short is for the end buttons: "Car loan"; two of one kind are told apart by their place or
                                   their lender, said first: "Fern Bank home loan"
  href                             /debts/<id>
  payment: Fig?                    post " a month"
  stays: str?                      said in place of a payment: "Stays as it is"
  ends: str                        "Ends Oct 2045", or "No end date on record"
  end_label: str?                  "Oct 2045", for a loan that clears
  at_month: int?                   the month it is paid off, for a loan that clears
  left: { fig, share }[]           one a month from today up to and including the month before it is paid off;
                                   for a loan that stays, one a month to the end. share is of what is owed on it today

Payouts
  items: Payout[]                  the five soonest
  total: Fig                       the five together
  more: int                        how many come after them
Payout
  id, name, href                   /assets/<id>
  gets: Fig, note: str?            note when `gets` is not a maturity value: "sum assured", "worth today"
  whose: str                       "Akash", "Akash and Mashu"
  day: str                         "12 Jan 2027"; a day gone by is "Was due 12 Dec 2026"
  at_month: int?                   the first month that has seen it paid; left out past the last month
  so_far: Fig                      it and every one above it

Pick
  id: "all" | "kind:<class>" | "member:<id>" | "country:<code>"
  own:     { title, fig, note: "at today's values", href, link, kinds: Slice[] }
  whose:   { sub, sub_fig?, members: Bar[], countries: Bar[] }
  largest: { title, rows: Row[] }  seven at most; the door shows five on a phone
Slice  id, label, tone (c1..c5), fig, share, pct
Bar    id, label, fig, share, pct
Row    id, name, tone, note, fig, href
```

`Slice.id` and `Bar.id` are the pick they make ("kind:property"), so a tap on one shows the `Pick` of that id.

## 3. How each figure is worked out

1. **Today agrees with every other page.** `total` and month 0 are `in_display(totals(...))`'s own, owe and net.
2. **A month ahead agrees with Debts.** What is left of a loan in month `m` is what Debts' line reads for `m`: `loan_of`,
   `left_after`, the view's share, `in_head`. The two pages share one function for it, taken out of `wealth/debts.py`'s
   `runoff` with no change to what Debts answers.
3. **Months.** Month 0 is today, before this month's payment. Month 1 is next month, and the last is the last loan's to
   clear, and at least month 1. Debts' first reading is after this month's payment, so it is not Home's today. A loan
   cleared, or a deposit paid, by the end of this month has `at_month` 1.
4. **Each month adds up.** `owed` is rounded once; the loans' `left` are shared out by largest remainder to add up to it.
   `net` is today's total less `owed`: nothing owned is grown.
5. **What stays.** A loan with no end worked out (`Loan.open`), and a card with a balance, are owed the same every month.
   They are the flat part. A loan that has an end date but no payment that clears it stays too: its `ends` still says its
   date, and it has no `at_month`. When every one of them lacks a date `flat_text` is "has no end date on record"; when
   any has one, "has no payment that clears it on record".
6. **`debt`.** "none" when nothing is owed; "falls" when at least one loan clears; else "stays", with one month (today) and
   words in place of the line: "None of these loans has an end date on record, so there is no line to follow yet."
7. **At maturity** is the total, with each asset that has an `at_maturity` counted at that. A policy's sum assured is not in
   it. "Still to come" is the difference.
8. **Payouts** are every asset with a maturity day, the soonest first, as the Overview's Maturing next lists them: its
   `at_maturity`, else its sum assured, else its value today, at the view's share.
9. **Picks.** One for all, then one for each kind held, each member who owns something (household's view only) and each
   country. The group holding the pick keeps the household's whole figures, so its bars do not move; the other two groups and
   the largest list hold only the pick's part. In a member's own view `members` is empty.
10. **Every split adds up,** in money and in whole percentages (largest remainder); a part that is there and rounds to 0
    says "under 1%".
11. **Titles.** All: "What we own" ("What I own", "What Mani owns" by view), "Largest". A kind: the same, "Largest:
    property". A member: "What Akash owns", "Akash's largest". A country: "What we own in the UK", "Largest in the UK".
    `whose.sub`: "Tap a bar to see only that part"; a kind's is its name with `sub_fig`; a member's "Akash, by country"; a
    country's "Members' shares in the UK". `own.link` and `href`: "Assets" and `/assets`; a kind's its name and
    `/assets/kind/<class>`.
12. **More owed than owned, or nothing owned:** `owed_share` is held at 1; `picks` is empty when nothing is owned.
13. **A viewer's document** is masked by `services/masking.py`'s walk: every `Fig` 0, every amount label hidden. Shares and
    places stay, as they do in privacy mode, so the line is still drawn. No sentence in it holds an amount.

## 4. What the door does

- **One choice, the month,** and one more, the pick; neither is sent anywhere or kept after leaving the page.
- **The line** is a slider (`role="slider"`), one step a month: arrow keys a month, Page Up and Page Down a year, Home, End,
  and Escape back to today. A mouse previews, and a click or a drag let go keeps. A finger reads by sliding sideways and keeps the month it is
  lifted at; a finger moving up or down scrolls the page (`touch-action: pan-y`).
- **Reduce Motion** changes figures at once. Hide amounts covers every figure, the amount labels and the spoken value.
- **Where the older cards go.** The double ring, By country, By member, Liquid and locked, the run-off, Maturing next and
  Largest assets leave Home: this page says what each said. Their files stay for the empty Home and the chat. The cards still
  waiting for a backend (MA-95, MA-359) stay hidden, as today. A figure is corrected on its record, which a row opens.
- **The stub** has no such page: its `home()` refuses with one sentence. The door always reads it from the api, and its tests
  draw the golden files.

## 5. Acceptance

- **AC1** Home leads with total wealth, the same total in the other currencies a tap away, ready to spend, at maturity and
  still to come.
- **AC2** Owed and net worth sit beside a line of what is owed each month, which agrees with Debts; a loan with no end date is
  flat and named.
- **AC3** Picking a month by slide, click, key, arrow, loan or date moves owed, net worth, every loan and the payouts; Back
  to today returns.
- **AC4** Tapping a kind, a member or a country shows only that part in the three cards, and every split adds up.
- **AC5** Hide amounts and a viewer's copy hide every amount, the spoken ones too.
- **AC6** Reading, could not be read, no records, nothing owed, nothing that ends, one member's view, long names and each
  currency are drawn.
- **AC7** It fits from 320 to 1920 wide, light and dark, and never traps the page's scroll.
- **AC8** A record's name opens the record.

## 6. Tests

Golden files in `backend/tests/golden/home-page/`, written by the backend (`MP_WRITE_GOLDEN=1`) and drawn by the web's tests:
`board.json` is the boards' made-up household (`docs/design/reviews/MA-477/kit/figures.py`); household-v5's are
`v5.<asker>.<view>.<currency>.json`; and `viewer`, `nothing-owed`, `nothing-ends`, `owes-more`, `long-names` and `empty`.

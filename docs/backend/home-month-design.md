# Home, pick a month: the contract (MA-477)

Arun, 24 Dec 2026, picked **1a, Pick a month** (`docs/design/reviews/MA-477/decision.md`). The boards are
`docs/design/app-v1/Web v5 · Home 1a.dc.html` and `docs/design/ios-v1/iPhone v5 · Home 1a.dc.html`; how they behave is
`docs/design/reviews/MA-477/home_a.js`, and how they look is `home_a.css` beside it. Every name and figure here is made up.

The api works out every figure and share, and the sentences about the loans; the door words some card titles and the lines
that follow the month. The api also gives every place on the line. The door adds nothing up.

**Since MA-504 the browser draws this document as the home being paid for** (`ARCHITECTURE.md` §8.4), and the page below,
its five calendar leaves and its tap on a kind that narrows the cards included, only where the house's picture cannot be
fetched. The read, its figures and its rules stand. The fields MA-503 and MA-504 added are in `isles-design.md` §6.

## 1. The read

`GET /v1/home?view=<household or a member's id>&currency=<GBP|INR|USD|EUR>` answers `Home`. It takes the same query, gives
the same refusals (401, 403 `not_a_member`, 503 `no_rates` and `record_unreadable`) and answers a view the reader has no tab
for as the household's, as `GET /v1/overview` does. `/v1/overview` and `/v1/own-owe` stay as they are.

| Layer        | File                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| Domain       | `domain/home_page.py`: the frozen documents below, on `DomainModel`                                          |
| Wealth maths | `wealth/home_page.py`: `compose_home(figures, reader, view, currency) -> Home`, pure                         |
| Service      | `services/home_page.py`: `HomePageService(reader: HomeReader)`; it masks a viewer's document                 |
| Api          | `api/schemas/home_page.py` (`home_out`), the route in `api/routers/wealth.py`, the provider in `api/deps.py` |

`HomeReader` reads what is needed already. What is left of a loan does not depend on its events, so a debt is
`debt_of(holding, ())` and Home makes no read it does not make today.

## 2. The document

Python names here; camelCase on the wire. `Fig` is `domain/overview.py`'s, a whole amount in the currency asked for. A
share or a place is 0 to 1. An index (`at_month`) points into `months`. Optional fields are left out, never null.
The fields MA-503 and MA-504 added (`house`, `outgoing`, and those on a loan, a payout, a slice and a largest row) are in
`isles-design.md` §6, with what a viewer is sent of them.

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
  label: "Total wealth"            "What I own" and so on is the cards'; the headline is always "Total wealth", and the
                                   door makes it a link to Assets
  kept: "kept at today's value"    said beside it while a month ahead is picked
  figs: { currency, fig, rate? }[] the same total in GBP, INR, USD, EUR; rate is "£1 = ₹110.18", left out for GBP
  stats: { id, label, note, fig, change? }[]   `change` (MA-492) on "Still to come": what it adds to today's total, by when
      ready     "Ready to spend"   "cash and investments"
      maturity  "At maturity"      "once every deposit pays out"
      to_come   "Still to come"    "from deposits"
      the last two are left out when no deposit has a maturity value

Month
  label: str                       "Today", then "Jan 2027"
  owed: Fig, net: Fig
  owed_change: Change?, net_change: Change?   (MA-492) each against today, a debt that falls being good news; today's own say
                                   what is on its way, by the last month on the line; left out where nothing
                                   moved. A viewer's net_change is only which way it went
  up: share                        how high the line stands
  owed_share: share?               owed against owned, held to 0..1, for the ours and owed bar
  owed_pct: "27%"?, ours_pct: "73%"? they add up to 100, unless more is owed than owned: then "0%" and the true figure.
                                   The three are left out of a viewer's document (§3, rule 13)

Line
  xs: ChartTick[]                  "Today" at 0, then January of years, six labels at most, none closer than 0.1
  ys: ChartTick[]                  one or two amounts, amount=True (masked)
  flat: Fig?, flat_up: share       what is left at the line's end of the part with no end worked out, and how high it
                                   stands; left out and 0 when none
  flat_text: str?                  goes after the figure: "has no end date on record"
  clear_text, clear_short: str     "Loans with an end date are clear by Oct 2045", "Loans that end are clear by Oct 2045";
                                   with no flat part both are "Everything is paid off by Oct 2045"; when the flat part
                                   has an end date and no payment that clears it, "The other loans are clear by Oct 2045"

Loan
  id, name, short                  short is for the end buttons: "Car loan"; two of one kind are told apart by their place or
                                   their lender, said first: "Fern Bank home loan"
  href                             /debts/<id>
  payment: Fig?                    post " a month"
  stays: str?                      said in place of a payment: "Stays as it is", or "No payment on record" for a loan
                                   that clears with no payment on record
  ends: str                        "Ends Oct 2045", or "No end date on record"; "Clears Mar 2027" when its payment clears
                                   it before the end on record, and "Was due to end Jun 2026" for an end gone by
  end_label: str?                  "Oct 2045", for a loan that clears
  at_month: int?                   the month it is paid off, for a loan that clears
  left: { fig, share, change? }[]           one a month from today up to and including the month before it is paid off;
                                   for a loan that stays, one a month to the line's end. share is of what is owed on it
                                   today
                                   each month but today has a change where it moved (MA-492): how much less is
                                   owed than today; so a loan that stays has none
  cleared: Change?                 all of it, from the month it is paid off (MA-492); none for a loan that stays
  part: share?                     its part of what is owed today, 0 to 1; left out of a viewer's copy (MA-484)

Payouts
  items: Payout[]                  the first five, and every other one that pays on the fifth's day, so no day is split
  rest: Payout[]                   every later one the reader could open, in order, in the same shape (MA-504)
  total: Fig                       what `items` come to
  more: int                        how many come later in all; for a viewer it can be more than `rest` holds
  together: Together[]?            { on, gets, story }: a day two or more of the listed ones share, added up from the figures
                                   shown; only when each is a sum of what was put in and what it earned (MA-483)
Payout
  id, name, href                   /assets/<id>
  gets: Fig, note: str?            note when `gets` is not a maturity value: "sum assured", "worth today"
  whose: str                       "Akash", "Akash and Mashu"
  day: str                         "12 Jan 2027"; a day gone by is "Was due 12 Dec 2026"
  at_month: int?                   the first month that has seen it paid; left out past the last month
  so_far: Fig                      it and every one above it
  on: str                          the day itself, "2027-01-12"; `day` stays the words for it
  days: int                        how many from the household's today; under 0 when the day has gone by
  wait: str                        how soon, in words: "in 11 weeks", "tomorrow", "today", "was due"
  place: str                       the part of the name that leads: after its first " · ", without the digits at its end;
                                   the whole name when it has no dot
  term: str?                       the part before the dot: "1 yr deposit" (`what` until MA-503, which now names its picture)
  digits: str?                     the account's last figures, as the name ends: "…2041"
  share: num?                      of `items` together, to four places; none on a `rest` one; left out of a viewer's copy (MA-481)
  story: Story?                    how it came to be (MA-483)
Story
  rate: str?                       "6.6%", a year; left out when the record holds none
  put, earned: Fig?                what was put in and what it earned by its day, which add up to `gets`
  opened: str?, gone: share?       "18 Mar 2026", and how far through its time today is; both left out when the day it
                                   opened is not on record, or is not before the day it pays
  says: str?                       why there is no sum, with no figure in it

Pick
  id: "all" | "kind:<class>" | "member:<id>" | "country:<code>"
  own:     { title, fig, note: "at today's values", href, link, kinds: Slice[] }
  whose:   { sub, sub_fig?, members: Bar[], countries: Bar[] }
  largest: { title, rows: Row[] }  seven at most; the door shows five on a phone; a home being built also has `drawn`, as
                                   its record on an island has (isles-design.md, section 2), and a viewer's copy has none
Slice  id, label, tone (c1..c5), fig, share, pct
Bar    id, label, fig, share, pct
Row    id, name, tone, note, fig, href
```

`Slice.id` and `Bar.id` are the pick they make ("kind:property"), so a tap on one shows the `Pick` of that id. A bar
with no `Pick` is a plain row (§3, rule 9).

## 3. How each figure is worked out

1. **Today is the Overview's.** `total` and month 0 are `in_display(...)`'s own, owe and net: the figures Assets and
   Debts show, to the unit, in every currency (MA-486) and in every view (MA-488). A member's figure is their part of
   the household's total, shared out over every member (`totals.member_shares`), so their own view and their line in
   every list by member say one figure on Home, Assets and Debts.
2. **A month ahead agrees with Debts.** What is left of a loan in month `m` is what Debts' line reads for `m`: `loan_of`,
   `left_after`, the view's share, `in_head`. The two pages share one function for it, taken out of `wealth/debts.py`'s
   `runoff` with no change to what Debts answers.
3. **Months.** Month 0 is today, before this month's payment. Month 1 is next month, and the last is the last loan's to
   clear, and at least month 1. Debts' first reading is after this month's payment, so it is not Home's today. A loan
   cleared, or a deposit paid, by the end of this month has `at_month` 1.
4. **Each month adds up.** `owed` is rounded once. A loan held at its balance is rounded on its own, so its figure is the
   same every month; the others' `left` are shared out by largest remainder to add up to the rest. `net` is today's total less
   `owed`: nothing owned is grown. A card paid more than it owed holds money the other way: it is taken off every month's
   `owed`, never under nothing, and is no loan of its own, so the loans then add up to that much more.
5. **What stays.** A loan with no end worked out (`Loan.open`), and a card with a balance, are owed the same every month.
   They are the flat part. A loan that has an end date but no payment that clears it stays too: its `ends` still says its
   date, and it has no `at_month`. So does one whose payment would take over a hundred years to clear it, which falls by what
   it pays, as Debts says. When every one of them lacks a date `flat_text` is "has no end date on record"; when
   any has one, "has no payment that clears it on record".
6. **`debt`.** "none" when nothing is owed; "falls" when at least one loan clears; else "stays", with one month (today) and
   words in place of the line: "None of these loans has an end date on record, so there is no line to follow yet."
7. **At maturity** is the total, with each asset that has an `at_maturity` counted at that. A policy's sum assured is not in
   it. "Still to come" is the difference.
8. **Payouts** are every asset with a maturity day, the soonest first, as the Overview's Maturing next lists them: its
   `at_maturity`, else its sum assured, else its value today, at the view's share. Each says how soon it is (days under
   two weeks ahead, weeks under 90 days, then months, a year and years, rounded: the day itself stands beside it), its
   name in its parts and its share of `items`, which sizes its amount and its part of the strip. `items` never ends part way
   through a day, and `rest` holds every later one, so the sheet of every payout needs no other document (MA-504). A viewer's `rest`
   holds only what they could open (`reads_asset` in `domain/access.py`, the rule `GET /v1/assets` keeps), while `more`
   counts them all, so the sheet can say how many are not shown. A viewer's copy has no share, so their card has one size of amount and no strip (MA-481).
   A payout's story (MA-483) is a sum only for a deposit one sum goes into and one comes out of (a fixed deposit, a KVP,
   a fixed saver) whose principal and maturity value are on record: `put` is the principal at the view's share, rounded as
   `gets` is, and `earned` is `gets` less `put`, so the two add up to what is shown. For any other, `says` tells why: a
   policy is paid for by premiums, an MIS pays its interest out, a PPF is paid into as it goes, one shown at its value
   today has no maturity value, and one with no principal says so. One that pays back less than was put in shows what was
   put in and no gain.
9. **Picks.** One for all, then one for each kind held, each member who owns something (household's view only) and each
   country. The group holding the pick keeps the household's whole figures, so its bars do not move; the other two groups
   and the largest list hold only the pick's part. In a member's own view `members` is empty. A member's own part on the
   household's Home can be tapped only by a reader who has that member's tab (ARCHITECTURE §4.5, `tabs`): `picks` holds it
   for nobody else, and for them the member's bar is a plain row, as By member always was. Who has what of a kind or a
   country is for a reader with every member's tab: for anyone else those picks' `members` are empty.
10. **Every split adds up,** in money and in whole percentages (largest remainder); a part that is there and rounds to 0
    says "under 1%". An overdraft comes off the kind it sits in and no other, and never takes a kind under nothing; a
    kind, a member or a country with nothing above zero is no pick, and an overdrawn account is not among the largest.
11. **Titles.** All: "What we own" ("What I own", "What Mani owns" by view), "Largest". A kind: the same, "Largest:
    property". A member: "What Akash owns", "Akash's largest". A country: "What we own in the UK", "Largest in the UK".
    `whose.sub`: "Tap a bar to see only that part"; a kind's is its name with `sub_fig`; a member's "Akash, by country"; a
    country's "Members' shares in the UK", or "Only what is in the UK" when it has no `members`. A row of a joint record says
    whose part it is: "Akash's half", or "Your half" in the reader's own view. `own.link` and `href`: "Assets" and
    `/assets`; a kind's its name and `/assets/kind/<class>`.
12. **More owed than owned, or nothing owned:** `owed_share` is held at 1; `picks` is empty when nothing is owned.
13. **A viewer's document** is masked by `services/masking.py`'s walk: every `Fig` 0, every amount label hidden. The places
    on the line and the shares of one side (of what is owned, or of one loan today) stay, so the line is still drawn. What is
    owed against what is owned is left out (`owed_share`, `owed_pct`, `ours_pct`): Debts tells a viewer what is owed (Arun,
    20 Dec 2026), so the share of the two would tell them the total. Every share is sent to four places: one sent whole
    gives both its figures back. Of the later payouts,
    a viewer's `rest` holds only the payouts whose record they could open (`reads_asset`),
    each with no amount, and `more` counts them all (rule 8). What a viewer is sent of the fields MA-503 and MA-504 added is in
    `isles-design.md` §6. The Overview and What we own and owe keep the same two rules since MA-479
    (`backend/tests/api/test_viewer_shares.py` holds all three documents to them). No sentence in the document holds an
    amount.

## 4. What the door does

- **One choice, the month,** and one more, the pick; neither is sent anywhere or kept after leaving the page.
- **The line** is a slider (`role="slider"`), one step a month: arrow keys a month, Page Up and Page Down a year, Home, End,
  and Escape back to today. A mouse previews, and a click or a drag let go keeps. A finger reads by sliding sideways and keeps the month it is
  lifted at; a finger moving up or down scrolls the page (`touch-action: pan-y`).
- **Reduce Motion** changes figures at once. Hide amounts covers every figure, the amount labels and the spoken value.
- **Where the older cards go.** The double ring, By country, By member, Liquid and locked, the run-off, Maturing next and
  Largest assets leave Home: this page says what each said. Their files stay for the empty Home; `count.ts` and
  `charts/line.ts` are shared with the record pages. The cards still waiting for a backend (this month's cash flow, what moved
  net worth and where the saving went, MA-95; invested against owed, MA-359; what's due, MA-205) are on no page now: the old
  cards are drawn by `HomeEmpty.svelte` alone, and the story that lands one adds it to
  `components/home/house/` (and `month/`'s cards, which stand in for it when the picture cannot be fetched). A figure is
  corrected in place on any screen, but Home in the browser (MA-477), whose rows open the record (Arun, 25 Dec 2026: "No
  pencils on Home").
- **The stub** has no such page: its `home()` refuses with one sentence. The door always reads it from the api, and its tests
  draw the golden files.

## 5. Acceptance

- **AC1** Home leads with total wealth, what is owed and net worth together, with the same total in the other currencies a
  tap away, ready to spend, at maturity and still to come; the headline opens Assets and Debts.
- **AC2** Owed and net worth sit beside a line of what is owed each month, which agrees with Debts; a loan with no end date is
  flat and named.
- **AC3** Picking a month by slide, click, key, arrow, loan or date moves owed, net worth, every loan and the payouts; Back
  to today returns.
- **AC4** Tapping a kind, a member or a country shows only that part in the three cards, and every split adds up. (Since
  MA-504 this is the page drawn where the house cannot be: on the house a kind opens its records on Assets, and a member or a
  country makes the picture, the kinds and the largest theirs.)
- **AC5** Hide amounts and a viewer's copy hide every amount, the spoken ones too.
- **AC6** Reading, could not be read, no records, nothing owed, nothing that ends, one member's view, long names and each
  currency are drawn.
- **AC7** It fits from 320 to 1920 wide, light and dark, and never traps the page's scroll.
- **AC8** A record's name opens the record.
- **AC9** Every chart on Home answers a touch, a mouse and a keyboard in the same way, at every width, with a finger's scroll
  never trapped.
- **AC10** 44 px targets and Reduce Motion hold.
- **AC11** Nothing is created in place on Home.
- **AC12** Two or three design options, each on a laptop, at 390 and on an iPhone, with made-up figures; Arun picks one
  before any code.

Jira's first list had six lines; they are AC12, AC1, AC2, AC9, AC5 with AC7 and AC10, and AC11 (25 Dec 2026, the review's
R1-a1).

## 6. Tests

Golden files in `backend/tests/golden/home-page/`, written by the backend (`MP_WRITE_GOLDEN=1`) and drawn by the web's tests:
`board.json` is the boards' made-up household (`docs/design/reviews/MA-477/kit/figures.py`); household-v5's are
`v5.<asker>.<view>.<currency>.json`; and `viewer`, `member` (one with no tab for
another), `viewer-one-shares` (a viewer with whom one member shares), `nothing-owed`, `nothing-ends`,
`owes-more`, `long-names` and `empty`.


# Debts, drawn: what the server sends (MA-496)

Written for two looks; on 29 Dec 2026 Arun picked one design, 1d, The range and the islands (`docs/design/reviews/MA-496/decision.md`).
It reads the same document, designed here, with the figures of section 11 added. Every name and figure is made up: the drawings' own household on Wed 2 Dec 2026, £1 = ₹110.18.

**Status:** agreed ("Build debts", 29 Dec 2026), its three questions answered yes (section 10). The shapes are typed for the web in
`web/src/lib/wealth/debt-drawn.ts`; where a list below lacks a field that file has, section 11 says what it is.

The server works out every figure, share, count, date and sentence with an amount, in Decimal. The page draws them. A length is a number
from 0 to 1 of a scale the server names, to four places.

## 1. What does not change

- **No new route, record field, kind, event or migration.** `GET /v1/debts` and `GET /v1/debts/{id}` each gain one optional field, `drawn`.
  An older page ignores it. Without it, the new page shows today's layout.
- **What is already sent is not sent twice.** What is left each month (`summary.runoff.months`), each member's debts, Coming up, the card,
  and a debt's stats, events, history, details and files stay as they are. `drawn` points at them by id.
- **Today's composers are called unchanged.** A second one adds `drawn`, as `wealth/asset_page.py` does for an asset.

## 2. The Debts page

```python
# domain/debt_drawn.py (new). Y is a Decimal from 0 to 1, four places.
class DebtEnd(DomainModel):
    how: Literal["payments", "date", "payoff", "none", "revolving", "clear"]
    say: tuple[Bit, ...]           # "Its payments clear it in Mar 2027. On record it ends May 2027."
    month: str | None = None       # "2027-03"
    label: str | None = None       # "Mar 2027"
    recorded: str | None = None    # "May 2027", only when the record says another month
    lump: Fig | None = None        # cleared at once that month, beyond its payment
    frees: Fig | None = None       # what it gives back each month once it has ended

class DebtPay(DomainModel):  fig: Fig; own: Fig | None = None; interest_only: bool = False
class DebtNext(DomainModel): day: str; what: str       # its row in Coming up has the amount and the note

class DebtOnPage(DomainModel):
    id: str; kind: str; title: str; by: str | None     # "Home loan" and "Lotus Bank (Park Road)"
    tone: PartTone; owners: tuple[str, ...]; who: str  # "Joint"
    now: Fig; size: Y; was: Y | None                   # owed, and borrowed, on the page's scale
    lefts: tuple[Y, ...]                               # after each month of the run-off, to the month it ends
    end: DebtEnd; at: int | None                       # that month's place in the run-off
    pay: DebtPay | None; next: DebtNext | None; being_built: bool = False

class MonthEnds(DomainModel): at: int; ids: tuple[str, ...]; gone: int; frees: Fig | None; lump: Fig | None
class Rail(DomainModel):      fig: Fig; y: Y           # "each rail is £50,000"
class DebtsDrawn(DomainModel):
    today: str; debts: tuple[DebtOnPage, ...]; ends: tuple[MonthEnds, ...]; loans: int
    rail: Rail | None; rate_note: str | None
```

- **The scale** is the largest amount borrowed or owed in the view: £265,000, so the mortgage is 0.8418 now and was 1.
- **`ends`** has one entry for each month in which something ends. Here: Mar 2027 (frees £125), Sep 2027 (£14,150 cleared at once),
  Feb 2029 (£347), Jan 2030 (£150, and £44,473 at once), Jul 2030 (£715), Oct 2045 (£1,456). They free £2,793, today's monthly total.
- **`rail`** is the first of today's chart steps that leaves seven rails or fewer. `kind` is one of the six debt kinds, or `other`.

## 3. One debt

```python
class LoanYear(DomainModel):
    year: int; payments: int; made: int; paid: Fig; off: Fig; left: Fig; off_y: Y; left_y: Y
    interest: Fig | None; interest_y: Y | None; over: Fig | None    # `over`, overpaid, is inside `off`
class LoanMonth(DomainModel): month: str; label: str; left: Fig; left_y: Y; plan_y: Y | None; below: Fig | None
class LoanDraw(DomainModel):
    kind: Literal["loan"]; way: Literal["repays", "level", "open", "clear"]
    top: Fig; top_is: Literal["borrowed", "sanctioned", "today"]; left_y: Y   # `top` is what 1 stands for
    off: Fig | None; undrawn: Fig | None; so_far: SoFar | None      # SoFar: payments, paid, interest
    to_come: int; years: tuple[LoanYear, ...]; months: tuple[LoanMonth, ...]
    plan_end: PlanEnd | None; marks: tuple[LoanMark, ...]           # month, label; an event's id, day

class CardDraw(DomainModel):
    kind: Literal["card"]; state: Literal["clear", "owed", "part", "credit", "none"]; say: tuple[Bit, ...]
    statement: CardStatement | None  # day, fig, due, days, minimum, min_y, left, left_y, paid_day
    next: CardNext | None            # day, due, days, late

class DebtDrawn(DomainModel):
    today: str; kind: str; title: str; by: str | None; tone: PartTone; who: str; on: str | None
    being_built: bool; end: DebtEnd; draw: LoanDraw | CardDraw
```

The mortgage: 66 payments, £101,126 paid, of which £59,206 was interest and £41,920 came off the loan; 226 payments to come. A year's
figures add up, and the years add up to the totals. Amounts here are the debt's own currency, as today.

## 4. Where each is worked out

| What | From |
| --- | --- |
| `lefts`, `at`, `ends` | the months `runoff` already works out in `wealth/debts.py`, before they are rounded |
| `end`, `frees`, `lump` | `loan_of`, and `payment_in` for the month it ends |
| years, months, plan, `so_far` | `loan_of`'s `as_paid`, `left` and `plan` |
| card | the statement on record, today's balance, and repayments dated since the statement |
| page maker, debt maker, second composer | `wealth/debt_drawn.py`, `wealth/debt_sheet_drawn.py`, `wealth/debts_page.py` (new) |

## 5. The hard cases

| Case | What is sent |
| --- | --- |
| No opening amount | No `was`, `off` or `so_far`. The scale is today's balance, or the most its dated balances say (section 14); only the years to come are drawn |
| Opening terms that do not lead to today's balance (over 1 out), or a rate change on record | Borrowed, left and repaid; past years are not split |
| No payment, with a planned payoff | `level`: "No payment on record. What is left is cleared in Jan 2030, the planned payoff." |
| No payment and no payoff | `open`: no month, no years, never £0: "No payment and no end on record." An end date alone is said beside it |
| No rate | No interest on its years. Its own sheet shows no rate, no interest left or paid, no by-year bars and no what-ifs, and, where its payments pay it off, says that no rate is on record; a rate recorded as 0 is shown as 0%. On a loan with its terms an admin gets the missing rate among the key details, "Not on record", with its pencil. The page says "Five loans have no rate on record, so they add nothing to the interest left." |
| Interest only | `level`: each year's interest, nothing off, and all of it cleared at the payoff |
| Payment below the interest, no payoff | `open`: "Its payment does not cover the interest, and no payoff is planned." |
| Planned payoff, or an end date, before the payments would finish | The schedule stops there; the rest is `lump`, in no year's `paid` or `off` |
| Overpayments | In their year's `over`; `plan_y` and `below` on each month. Two in one month are added up (today the second replaces the first) |
| A rate that ends | The `fixed` mark's day. Later months stay at today's rate and are drawn dashed |
| Card with a balance owed | `owed`. It is on the page's scale and has no chain, ticket date or end |
| Card part paid | `part`, with `left` of the statement, only from a dated repayment. Otherwise `owed` |
| Card statement whose day has gone | `late`: "The next statement’s day was Tue 1 Dec. It is not in yet." |
| Closed, or nothing left | On the page as today; its own page is `clear`, with its past if its terms give it |
| Joint loan in a member's view | On the page, their share: £111,540 for Akash. Its own page is the whole loan |
| Rupees and pounds | The page's scale is in the page's currency; a debt's own page is in its own |
| 0, 1 or 25 debts | 0: no `drawn`, today's empty page. 1: the same shapes. 25: all are sent, and the page chooses how many to draw |

## 6. Which end wins

**The month the payments clear it.** The phone plan's record says May 2027, but £375 at £125 a month is gone in March 2027. The total by month,
the debt-free date and Home all follow the payments already, so any other answer would leave two on one page. The page says both: "Its payments
clear it in Mar 2027. On record it ends May 2027." The record keeps its date, with its pencil. An end date or planned payoff that comes sooner
still wins, because the schedule stops there.

## 7. What a viewer is sent

Debts are shown to a viewer in full (Arun, 20 Dec 2026), so `drawn` goes whole. It holds no asset's value and no share of what is owned; `on` is
a name. Each length still has its hidden form in `services/masking.py` (`UNDRAWN`), and Hide amounts on the page must match it:

| Field | Hidden |
| --- | --- |
| `size`; a year's `interest_y`, `off_y`, `left_y`; the loan's `left_y` | 0: every stone, link and band is one size |
| `was`, `rail`, `min_y`, the statement's `left_y` | left out |
| `lefts`, `months` | empty: a loan is level until the month it ends |
| a payment's `off_y` and `interest_y`, `course` (MA-505) | left out: every post and every course is one size |
| a dated balance's `left_y` (MA-505) | 0 |
| `types` (MA-502) | in the words' own order, never the largest first |
| dates, counts of payments, what ends when | stay |

## 8. The tests

- **Rules:** one test for each row of section 5, on made-up terms. The years add up to `so_far`, `off` and what is left. The `ends` free
  exactly what is paid each month. Each month's `lefts` match the run-off's own figures.
- **Goldens, written by the backend:** `tests/golden/debt-drawn/` holds the page in pounds, in rupees and for a member, every debt, made-up worlds
  for the cases household-v5 lacks, and `hidden.json`. Goldens carry household-v5's own names. The web draws these files.
- **Parity:** the old goldens are compared without `drawn`. **Hiding:** no length in the new shapes may be missing from `UNDRAWN`.
- **A viewer:** tripling every asset still moves nothing on Debts.

## 9. In what order

1. The shapes, the wire and the masking. 2. The page. 3. A loan. 4. A card. 5. The goldens and `openapi.json`. The server goes out first.

Two of today's figures change with it. The payments pop-up says £101,096 paid, the sum of rounded rows; it will say £101,126, the same as the
drawing. A loan with two overpayments in one month gets a lower balance by its terms.

## 10. Questions for Arun

1. **Which end wins when the record and the payments disagree?** I recommend the payments' month, saying the record's date beside it.
2. **When a loan's terms do not lead to the balance on record, may the past years stay undrawn?** I recommend yes: a split that does not
   end at your real balance would be invented.
3. **The card says "paid in full on Fri 20 Nov", but that is its due day; no paid day is on record.** I recommend "paid in full", with a day only when a
   dated payment gives one.

**Answered, 29 Dec 2026:** yes to all three. The payments' month wins and both are said; past years are not split where the terms do not lead
to the real balance; "paid in full" carries a day only from a dated payment.

## 11. What the picked design adds

Every one is worked out here because the page never adds, divides or subtracts money.

| Field | What it is | Rule |
| --- | --- | --- |
| `DebtsDrawn.debts` | the order | largest owed first, then by name; a card that owes nothing, last |
| `DebtOnPage.pct` | its part of all owed today, "69.9%" | one place; none when it owes nothing |
| `DebtOnPage.shares` | each owner's part of it, `{id, part}` | from the record's owners, in the household's view only, and only with more than one owner |
| `DebtOnPage.after` | what every debt after it in the list comes to | as shown it is the total less the ones before, so the figures on the page add up; none when that is nothing |
| `DebtsDrawn.months[i].less` | how much less is owed after `runoff.months[i]` than today | as shown: today's total less that month's |
| `DebtOnPage.being_built`, `DebtDrawn.being_built` | the home is not finished | the asset the loan is held against says so, or the loan is pre-EMI on its record. Never read out of a title |
| `LoanMonth.n`, `paid`, `interest`, `off` | by then, counted from `since` | as shown, `off` is the top less what is left, and `interest` is `paid` less `off` |
| `LoanMonth.interest_left`, `still` | the interest to come after it, and that with what is left | as shown, `still` is their sum |
| `LoanMonth.cut` | `off`, `interest`, `interest_left`, `left` as parts of `all` | the four make 1 to four places; only with a rate |
| `LoanDraw.since` | `first`, where the past is known (the rule for `so_far`), else `today` | from `today`, `off` is today's balance less what is left |
| `LoanDraw.all` | everything paid from `since` to its end | only where it `repays` and has a rate |
| `LoanDraw.to_go` | months until it ends, payments or none | none with no end |
| `LoanDraw.months` for a `level` loan | one for each month to its payoff | `n`, `paid`, `interest`, `interest_left`, `still` from its interest; `off` is 0; only `left` when it pays nothing |

**The mortgage so far** is 66 payments, £101,126 paid, £59,206 of it interest: the exact payments added up, then rounded. The £101,096 and
£59,176 in the live drawing added up rounded payments, and are wrong.

**A statement's day that has come with no statement** is late, "not in yet" (`next.late`), on that day too.

## 12. An account number (MA-499)

A debt's whole account number goes to every member who can open the record, as an asset's does (MA-452: "Full number always"), and
never to a viewer. A viewer's `GET /v1/debts` and `GET /v1/debts/{id}` carry the system's dots in its place, wherever the number stands
(details, history, notes), and the line under the details says the number is not shown to a viewer (`services/masking.py`). The page
offers no Copy beside the dots. `backend/tests/api/test_ma499_debt_account_numbers.py` signs in as an admin, as each member and as a
viewer, and looks for the whole number anywhere in the documents of a debt and of an asset.

## 13. What the build settled

- **A paid-off or closed loan** says so with the month its record gives, and sends nothing to come: no next payment, interest left, plan or
  payoff. One closed with a balance still on its record is never said to be paid off: its page says the last figure on record.
- **A closed card** is never said to be owed today or still to pay. Its spoken line opens with its closing, and a balance left on it is "the last figure on
  record". What was paid of its statement is "none on record", or "on record" where part of it was, never "not yet" or "so far".
- **A planned payoff whose month has gone** with money still owed is said to have passed. The run-off still takes the loan as cleared next
  month, since a total needs an end, and every place says that it is only taken, Home included.
- **An end date alone** is said as the record's own; how the loan is paid off is said not to be on record. With any loan that has no
  end, "Debt-free" names no month.
- **A card's statement still to pay** comes before the next one in Coming up, with what is left of it. "Paid in full" needs a statement
  that asked for something, and carries a day only from a dated payment, on Home and in Own and owe too. The
  search says "Nothing owed" instead, because the list's document does not say what became of a statement.
- **An end date that leaves a sum to clear** (a rate that rose, its end date kept): the page says what is left for that month and that it is
  cleared at once, and never that the loan is ahead of its plan or that an overpayment shortened it.
- **The interest still to pay** is rounded once, from the exact sum, in the strip and in the drawing alike; the whole is that and what
  was paid by now.
- **A short name** takes the place in a loan's brackets, never how it is paid: "Banyan (pre-EMI)" is "Banyan".
- **One pound apart:** the list shares out its rounding so that it adds up to the total, so a loan can read £1 more or less there than on its
  own page, which rounds that loan alone.

## 14. What the held island, the pictures and the search add (MA-505, MA-503, MA-502)

Arun picked these designs on 1 Jan 2027. Every field is an addition: nothing sent before has moved,
but for `top` with dated balances, below.

```python
# What and Form are domain/bits.py's. Y is a Decimal from 0 to 1, four places.
class DebtType(DomainModel): what: What; count: int; fig: Fig
class LoanPay(DomainModel):  fig: Fig; off: Fig | None; interest: Fig | None; over: Fig | None; off_y: Y | None; interest_y: Y | None
class LoanRead(DomainModel): day: str; left: Fig; left_y: Y
```

| Field | What it is | Rule |
| --- | --- | --- |
| `what`, `where`, `form`, on `DebtOnPage` and `DebtDrawn` | what the debt is, its record's country, and the home it bought | `wealth/what.py`; `form` is that of `asset_under`, and none where no home stands under it |
| `DebtOnPage.held` | who it is with | `by` without the place in its brackets; none where that is a member's name |
| `DebtsDrawn.types` | each sort of debt: how many, and what they come to | the sum of the figures the page shows, so they add up to its total; largest first, then the words' own order |
| `DebtDrawn.on_id` | the record id of the asset `on` names | none where `on` is none, or where the reader could not open that asset |
| `LoanMonth.pay` | that month's own payment | below; none in a month with nothing paid |
| `LoanDraw.course` | the part of the scale that is one course of the rock | the first of the chart's steps that leaves 15 or fewer. A loan that is over and was paid in 40 equal payments or fewer has one payment for its course. None when all of it is under the smallest step, 10,000 |
| `LoanDraw.read` | the day its balance is from | the record's own (`RecordState.as_of`) |
| `LoanDraw.reads` | its dated balances, soonest first | only where its terms give no past and there are two or more. The sheet then leaves out its note "One balance on record" |

**A payment's split is the schedule's own, rounded once.** `off` and `interest` in `LoanMonth` are running totals, each rounded, so the
difference of two can be a unit from what was paid: £1,457 beside the list's £1,456. `pay.fig` is `regular_of` (`wealth/debts.py`), which the list
of payments reads too. What was overpaid that month is `over`, beside it and in neither part; what is cleared at once at the end is in no
payment, as it is in no year. It is split only where the payments say what was interest: a rate on record, and a payment that covers it. All
of an interest only loan's is interest.

**A payment's lengths** are parts of the largest payment the loan's terms ask in the months drawn, which is its payment unless that changes, so
none is ever longer than 1. For a loan that is over it is the largest it was paid.

**`top` with dated balances.** Where nothing says what was borrowed or sanctioned, `top` is the most the balances say, and `top_is` is still
`today`. Where something does, it stays `top`, for what has come off is counted from it, and a balance above it is drawn as 1.

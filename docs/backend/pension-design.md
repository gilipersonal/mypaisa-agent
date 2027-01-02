# A pension's own page: the contract (MA-471)

Arun, 23 Dec 2026, picked **1a, How it grew** (`docs/design/reviews/MA-471/decision.md`). The boards are
`docs/design/app-v1/Web v5 · A pension 1a.dc.html`; the graph's drawing is `docs/design/reviews/MA-471/boards.js`
(`grew`, `scale`) and `boards.css`. Every name and figure here is made up.

The api works out every figure, every place on the graph and every sentence with an amount in it. The door draws them.

## 1. What a pension keeps

New versions in `seed/kinds.json`: `workplace_pension` 5, `nps` 5, `sipp` 4. Each keeps every field of the version
before it, is `"backdated": true` (its values and payments may be dated before the record was opened), takes an `amendment` (one
value or payment entered wrong is put right, as an investment account's is; a payment with `since` never moves to end on
or before it), and adds:

| Field | Type | On the page |
| --- | --- | --- |
| `employer` | text, editable | Employer |
| `fund` | text, editable | Invested in |
| `charge_pct` | rate | Charges, "0.35% a year" |
| `projected_income` | money | May pay later, "£5,200 a year" |
| `income_year` | money | the pension pays an income instead of holding a pot: what it pays a year |
| `lump_sum` | money | Lump sum, "at 65, if taken" |

**What its provider forecasts (MA-474;** Arun picked 1a, rows in Pension details, 24 Dec 2026,
`docs/design/reviews/MA-474/decision.md`**).** One version more, `workplace_pension` 6, `nps` 6, `sipp` 5, each the one
before it with five fields:

| Field | Type | On the page |
| --- | --- | --- |
| `started` | date | Started, "16 May 2016" |
| `last_paid` | money | Last pay-in: one the provider names with no day |
| `forecast_age` | int | the age both forecasts are for, never the one the pension opens at |
| `forecast_pot` | money | Forecast pot |
| `forecast_income` | money | Forecast income, " a year" |

- **Each is read by the details alone.** None is in a total, the graph, what was paid in or the yearly rate. A pay-in
  with a day is a `contribution`, as before; `last_paid` is only for one without.
- **The write service holds them together** (`wealth/valuation.py` `check_facts`): a forecast with no `forecast_age` is
  refused, and so is a `started` after today, when a record is registered and when one is corrected.
- **A pension already on record** is moved to the new version by the system (`upgrade_kind`), keeps all it has, and is
  then told these by a `correction` each, with its audit row; so each is marked `editable`. The page has no pencil on
  them, as it has none on the charges, and `forecast_age` is never taken from the correction route: it comes with its
  forecast.

- **A value on a day** is a `valuation` event. One read off a graph has a note that opens "Read off" (as a fee's note
  opens "Fee", MA-468): `is_read_off(note)` in `wealth/ledger.py`.
- **What was paid in** is a `contribution` event, and what was taken out a `withdrawal`. Either may carry `since`, an
  ISO day before its own: the money was paid between the two days, and no one day is known. `since` is allowed only on
  a backdated kind's contribution and withdrawal (`wealth/valuation.py` `_transaction`), and is refused when it is not
  a day or not before the event's own.
- Any other kind's page, rate and events are unchanged.

## 2. What counts as growth (`wealth/pension.py`, pure)

`read_pension(holding, events)` reads the dated values (`dated_valuations`, as today) and the payments.

- **The told window** is the stretch for which what was paid in is on record: the latest run of payments with `since`
  that join up, a gap of up to 31 days between two counting as joined. Payments that each have their one day are a list
  that starts with the first of them, so the window is then from the first such payment to the newest value, and says
  nothing of the time before: one payment recorded last month never makes five years of pay-ins look like growth. With
  no payment, there is no window.
- **Paid in by a day** adds each payment made by it; one with `since` is spread evenly by days between its two days.
- **Known days** are the ends of the payments with `since`, and every day when payments are listed one by one. On any
  other day a paid-in figure is an estimate and its `Fig.pre` is `"≈ "`; the growth beside it too (`"≈ "` after its
  arrow is not needed: it is `"≈ ▲ "`).
- **A stretch too long to spread.** A payment whose `since` is more than 762 days before its day (two years and a month)
  is known only as a total: nobody can say when in it the money went in, and spreading it evenly would show early
  payments as growth. Its two ends are known days; no day strictly inside it has a paid-in figure at all.
- **For a stretch from day s to day t:** `base` is the value on s; `paid` is paid-in at t less paid-in at s; `grew` is
  the value on t less both. Money paid in is never in `grew`. Rounded for show, `grew` is the shown value less the
  shown base and the shown paid, so the three always add up.
- **The yearly rate** is the XIRR over the window: the first value in it as money in, each payment on its day (one with
  `since` on the middle day of its stretch, `since + (day - since) // 2`), the newest value as money out. It is always
  an estimate. **With a stretch too long to spread in the window there is no rate:** `Solve(None, (), "paid_too_broad")`.
  **Under about a year (334 days, a year less the 31) there is no rate either:** `Solve(None, (), "paid_too_short")`. A
  few months' growth, turned into a year's, would mislead.
- `growth_of` (`wealth/returns.py`): a pension (`grouping.class_name == "pensions"`) with two or more dated values takes
  this rate as `valuation_xirr`. **With no told window it has no rate**: `Solve(None, (), "paid_unknown")`, a new
  `Reason`. With one value it keeps today's default. This holds for the SIPP too.

## 3. The sheet

`builder_of` still answers `pension` for a record with `unlocks_at`. Its sections, in order:

1. `grew` (below), or `one_value`, or `income`;
2. `details`, titled "Pension details";
3. `files`, with the new optional `title` "Where the figures came from".

The old "The pension" stats, the Events list, `PENSION_NOTE` and `valuations_chart` go when nothing else uses them. The
trail ("Try another figure") stays as it is, last, and there is none when the value is nothing.

The head: `over` "Akash's pension · UK" (curly apostrophe; two owners: "Akash and Mashu's pension"); `value`;
`value_source` the file its newest value came from (`Sources.of` that entry); `value_note` "on Wed 23 Dec 2026"; the
chip `{tone: "neutral", icon: "lock", text: "Opens at 57"}`; the growth chip (4). With `income_year` above nothing: `value` is
`income_year` with `post` " a year", `value_note` "from 65, for life", no pencil on the value, and the chip "Pays an
income, not a pot" with no icon.

```python
class GrewPart(DomainModel):
    kind: Literal["base", "paid", "grew"]
    label: str            # "There 5 years ago" · "Paid in since" / "Taken out since" · "Grown by investing" / "Lost by investing"
    fig: Fig              # grew: its size, with "▲ " or "▼ " before it
    up: bool | None = None  # on grew alone; None at nothing
    share: Decimal        # its part of the bar, 0 to 1; the three add up to 1. A loss: base and paid fill what is
                          # left of the value and the loss is the striped rest

class GrewPoint(DomainModel):
    day: str              # ISO
    label: str            # "Sun 23 Oct 2022"
    x: Decimal            # 0 to 1 across the range, by days
    y: Decimal            # 0 to 1 up the range's own scale
    fig: Fig              # the value that day
    note: str             # "that day" or "that day, read off the picture"
    paid_y: Decimal | None = None   # the height of base + paid; None when the range is not told, or on a day inside a
                                    # stretch too long to spread
    parts: tuple[GrewPart, ...] = ()  # three, or none where paid_y is None

class GrewRange(DomainModel):
    id: Literal["3m", "1y", "3y", "5y", "all"]
    label: str            # "3M" "1Y" "3Y" "5Y" "All"
    off: str | None = None  # why it cannot be drawn: "the first value on record is Mon 6 Jan 2025", or, when older values
                            # are on record but none near its start, "no value on record near Tue 23 Dec 2025"; then the
                            # rest is empty
    over: str = ""        # "In 5 years"; for all: "Since Mon 6 Jan 2025"
    change: Fig | None = None        # its size, no sign
    word: Literal["more", "less"] | None = None
    said: tuple[Bit, ...] = ()       # "£3,240 then, £21,056 now"; the newest value older than 31 days: "£… on Wed 2 Sep 2026"
    base_y: Decimal | None = None    # the height of base; None when not told
    xs: tuple[ChartTick, ...] = ()
    ys: tuple[ChartTick, ...] = ()
    foot: tuple[Bit, ...] = ()       # "Drag along the graph to read any month." (values more than 35 days apart on
                                     # average: "Drag along the graph to read each value on record.") and, when the scale does not start at
                                     # nothing, " This view starts at £19.5k, not zero." (the amount a Fig), and when
                                     # untold, why (below)
    points: tuple[GrewPoint, ...] = ()

class GrewSection(DomainModel):
    kind: Literal["grew"]
    title: str            # "How it grew"
    start: ...            # the widest range that can be drawn
    ranges: tuple[GrewRange, ...]    # 3m 1y 3y 5y, then all when the values reach back more than 45 days past 5 years,
                                     # or when 5y cannot be drawn
    aria: str             # no amount in it

class OneValueSection(DomainModel):
    kind: Literal["one_value"]
    title: str            # "How it grew"
    head: str             # "One value so far"
    text: str             # "so there is no growth to show yet"
    note: str             # "Send a picture of the provider's own graph, or an older statement. What it was worth on other
                          #  days, what was paid in and the growth are then shown."
    ask: str | None = None  # an admin's button, "Send a picture": opens the chat with this text

class IncomeSection(DomainModel):
    kind: Literal["income"]
    title: str            # "What it will pay"
    fig: Fig              # income_year / 12, post " a month"
    now: str              # "Now"
    begins: str           # "From 65"
    note: str             # "There is no pot, so nothing grows here and it is not added to what we own. It is
                          #  listed with the pensions, and counts as income later."
```

- **A range** ends on the newest value's day and starts 3, 12, 36 or 60 months before it. Its first point is the last
  value up to 45 days before that start or on it, else the first within 45 days after it; with neither it is `off`.
  `all` runs from the first value. A range needs two points.
- **A range is told** when its first point's day and the newest value's day are each within 31 days of a known day and
  the window covers the stretch between. Else its points have no parts and its `foot` says, for an admin or not: "How
  much of this was paid in is not on record for these dates, so growth is not split out."
- **A told range over a stretch too long to spread** has parts on its first and newest points alone (the sums at rest are
  exact), and its `foot` adds: " What was paid in is on record only as a total over 5 years, so the graph does not show
  when." (the length in whole years or months). The door draws the coloured bands only between two neighbouring points
  that both have `paid_y`, so here it draws the line alone, with the bar and its three figures under it. While a point
  with no parts is read, the bar and its figures stay as they are at rest.
- **An undated figure** (`undated_value`) is named in the `all` range's foot, or the widest one's: " £38,752, a figure
  with no date, is on record and left out." (the amount a Fig).
- **The scale** is `scale` in `boards.js`: from nothing, or, when the lowest height drawn is over half the highest, from
  a round line below it. `ys` labels are `scale_text` (`wealth/curve.py`), `amount=True`. `xs`: the years for `3y`, `5y`
  and `all` ("2023"), months for `1y`, days for `3m`, as `boards.js` places them, none so near another that they touch.

**Details**, only what the record has, in this order; no row is ever blank, and there is no scheme, opened, matures,
nominee, holders or Read from row:

| id | label | value |
| --- | --- | --- |
| `account_number` | "Pension number"; an `nps`: "PRAN"; with `income_year`: "Member number" | in fours when it is all digits, else as recorded; `private` |
| `held_with` | "Provider" | |
| `type` | "Type" | from the kind: "Workplace", "SIPP", "NPS"; with `income_year`: "Final salary" |
| `whose` | "Belongs to" | the owners' names |
| `unlocks_at` | "Opens at"; with `income_year`: "Pays from" | "57" |
| `employer`, `fund` | "Employer", "Invested in" | |
| `charge_pct` | "Charges" | "0.35% a year" |
| `projected_income` | "May pay later" | a figure, " a year", note "from 57, the provider's estimate" |
| `lump_sum` | "Lump sum" | a figure, note "at 65, if taken" |
| `started` | "Started" | "16 May 2016" |
| `last_paid` | "Last pay-in" | a figure, note "No day given, so not counted in paid in" |
| `forecast_pot` | "Forecast pot" | a figure, note "At 67, Northgate's estimate"; with no provider, "the provider's estimate" |
| `forecast_income` | "Forecast income" | a figure, " a year", note "From 67, Northgate's estimate" |

`KeyDetail` gains `fig: Fig | None` for the amounts (`value` is then ""), so no amount sits in a string. Pencils are
as today, on the text fields the kind corrects in place. A
number with letters on record is typed as it is written ("NG 4410 2278"); one of digits still takes digits alone, so a
letter typed for a digit is caught. `aside` is as today. The foot says the number by its own label:
"The pension number shows in full to everyone who can open this record; Hide amounts hides it." (or "The PRAN", "The
member number").

**Files.** What a file gave a pension reads as the board does: "Gave the value, the pension number, what was paid in,
and the graph, read off its line." Values read off a graph are one mark, id `graph`, label "The graph", text "60 values
read off its line", never sixty; a payment with `since` is "what was paid in", its mark's label "Paid in, 23 Dec 2021 to
23 Dec 2026". A forecast is said once, "the forecast at 67", however many of its figures the file gave, and each has its
own mark ("Forecast pot"). Other records' words do not change.

## 4. The growth chip

- Worked out: text "Grew about 7.4% a year · Estimate" ("Fell about 2.1% a year · Estimate"), tone `pause`. Its working
  is MA-467's steps (`wealth/xirr_steps.py` `steps_working`) over the flows above: the first value reads "Its value on
  that day", a payment with `since` "Paid in between 23 Dec 2021 and 23 Dec 2026, counted on the middle day".
- Two or more values and no told window: "Yearly growth not worked out", tone `pause`; its working says "What was paid
  in is not on record. Without it, money paid in would look like growth, so no rate is shown.", with today's offer of an
  earlier statement.
- A stretch too long to spread: the same chip; its working says "What was paid in is on record only as a total over 5
  years. Without knowing roughly when, a yearly rate would be a guess, so no rate is shown.", with the same offer.
- Under a year on record: the same chip; its working says "What was paid in is on record for only 3 months. A yearly rate
  from so short a time would mislead, so no rate is shown.", with the same offer.
- One value, or an income: no chip on the sheet.
- On the Assets page a row keeps its mark (`xirr_mark`): "XIRR 7.4% · From valuations", "XIRR · Not worked out", "XIRR 6%
  · Default". `methods_card`'s row for valuations says, for one record with no rate: "<whose><name>: what was paid in is
  not on record, so no XIRR", or "<whose><name>: when money was paid in is not on record, so no XIRR" (a stretch too
  long to spread), or "<whose><name>: what was paid in is on record for under a year, so no XIRR"; for one with a rate: "<whose><name>: XIRR over its values and what was paid in"; for
  several: "XIRR over each one's values and what was paid in".

## 5. The Assets page's row

- (Until MA-491, whose tag says "Locked in · until 57" in a row on Assets.) The line under the name says "opens at 57", not "unlocks at 57", on Home and Assets alike (`rows.py`, `assets.py`,
  and the stub's `overview.ts`, `assets.ts`).
- `RowPic(kind="pension")` has `points` (0 to 1 of the highest, at most 24) when there are two or more values: a small
  line in place of the arch. `PicKind` gains `income`, a dashed line stepping up to a solid one.
- `RowGain` is `up`, and `pct` or `fig`, one of them. A pension's is the `grew` of its widest told range as `fig` with
  no sign in `pre`: "▲ £4,016". Every other row keeps its `pct`.
- A pension that pays an income has its row's `fig` as `income_year` with `post` " a year", no `alt`; it adds nothing to
  any total, because its value is nothing.

## 6. On the wire, and the tests

`api/schemas/assets.py` mirrors all this in camelCase (`paidY`, `baseY`), optional fields omitted, places as JSON
numbers. `backend/openapi.json` is generated again.

The api's documents are the reference (as MA-459's and MA-469's are): the backend writes `backend/tests/golden/pensions/`
(`MP_WRITE_GOLDEN=1`), and the web's tests draw the same files:

| File | What |
| --- | --- |
| `grew.json` | the board's pension: 61 monthly values from Dec 2021 to 23 Dec 2026 (`figures.py`), 60 of them read off, paid in told by four payments with `since` (its known months 0, 24, 48, 57, 60), a file that gave them |
| `line.json` | the same values with no payment on record |
| `five_only.json` | 14 values about 140 days apart over five years, with one payment over all of them: 5Y told as a total only, no rate, the shorter ranges off or not told |
| `fell.json` | a pension worth less than what went in, its newest value 60 days old |
| `one.json` · `income.json` · `nps.json` | only a value · pays an income · an NPS in rupees |
| `reader.json` | `grew` as a member who does not write reads it |
| `rows.json` | the pensions group of the Assets page holding all of these |
| `v5.<id>.json` | household-v5's five pensions (`workplace_pension_1`, `workplace_pension_2`, `nps_1`, `pension_arun`, `sipp_asha`) |

Pension sheets leave the stub's golden set, because the stub has no such page: those five ids go from
`golden-assets.test.ts` and `test_assets_parity.py`, sheets only. The page's lists and Home stay held to the stub.

Every test's title starts `MA-471 AC<k>:`, by the story's acceptance lines:

1. keeps what the provider's app or statement says; 2. a graph over the years, readable at any date, paid in told apart
from growth, a point read off a picture says so; 3. its own details, no scheme, opening date, maturity or nominee, no
empty row; 4. another shape shows what it has and leaves out the rest; 5. money paid in is never growth, and a return
that cannot be worked out says so; 6. the value and every figure read from a kept file shows its picture.

MA-474's start `MA-474 AC<k>:`, by its own: 1. the start date, the last pay-in, the forecast pot and the forecast income
are rows of the details, each only when on record; 2. the forecast names its own age and whose estimate it is, and none of
it is in a total, the graph or the yearly rate; 3. Hide amounts covers the three amounts; 4. a pension already on record
keeps every field.

# Investment accounts: the data model, the API and the maths (MA-459)

Drawn up 21 Dec 2026 from the picked board (1a, the curve leads; `docs/design/reviews/MA-459/decision.md`) and the code
as it stood at `c86deb3a`. Status: accepted by Arun, 21 Dec 2026
("Build it"), with his answers in section 8; built 21 Dec 2026, with the differences in section 11. Every figure here is the board's,
made up.

**Superseded in part, 24 Dec 2026 (MA-476, `docs/design/reviews/MA-476/decision.md`).** Investments has no page of its own.
- **What went:** the page of all investments (`/assets/investments`), its route `GET /v1/investments` with its router,
  schema, service, domain and wealth modules, the combined return and its working in parts, the combined curve, the "All
  investments" row on Assets, and an account's way back to that page.
- **What stays:** the kind, an account's own sheet with its curve, returns, XIRR and payments, the correction route, and
  on Assets the Investments' total and the line "6 accounts · ▲ 11.5%". An account opens from Assets at `/assets/<id>`
  and goes back to Assets.
- The parts below that describe what went are marked "Went with MA-476" and kept as the record. Section 5's lanes and
  section 10's changes to them are how it was built on 21 Dec 2026, left as they were.

Backend paths are under `backend/src/mypaisa_agent/`.

## 1. Decisions

**1. A new kind, `investment_account` v1.** It is an asset, `last_figure`, `xirr_or_default`, grouping `investments`/`liquid`, with no country.
- **Events:** opening, valuation, balance_checkpoint, correction, contribution, withdrawal, closure.
- **Fields, in order:**
  - name (text, required), account, value_note, joint_holders, estimate (bool), estimate_basis
  - `invested` (money, editable), `inside` (new type, editable), opened (date, editable), valued (date)
  - then the six MA-452 key details (text, editable)
- **Why not extend `share`:** its sheet is built for units and a price, and falls to `other` without units (`wealth/asset_sheet.py:1726`).
- **What needs no change:** Home, totals, the ring and filters go by class, not kind (`own_owe.py:75`, `totals.py`, `rows.py:109`). The registry stores any spec.
- **Places that switch on kind and do change:**
  - `builder_of`: a new first branch, `account`
  - `record_words.KIND_WORDS`: "Investment account"
  - `assets.note_of:481`: always "owner · UK/India" for this kind
  - `assets.kind_line:579`
  - `CHART_NOUN` (`assets.py:1126`) and `own_owe.kind_note`: say "investments" once any account is held
  - `seed/plan.py:795`: its match on field types is exhaustive

**2. A backdated payment never moves the balance, but today it is refused.**
- **Already right:** `_figure` (`valuation.py:313`) ignores events with no figure, and a valuation dated before `as_of` moves nothing. Order is by `seq`; the date decides the figure.
- **Blocks the story:** `check_date` (`valuation.py:141`, called at `services/records.py:358`) and `apply` (`valuation.py:276`) refuse anything dated before the opening.
- **Distorts the return:** `_flows_of` (`returns.py:202`) keeps recorded order and counts payments made after the balance's day. On the board's ISA, one £500 payment after the last balance drops the XIRR from 9.4% to 8.4%.
- **Change:**
  - Add `KindSpec.backdated: bool = False`. `check_kind` allows it only on `last_figure`; `check_upgrade` refuses dropping it.
  - Add `floor_of(spec, event_type, state) -> date | None` in `valuation.py`, used by both the service and `apply`. It returns None for a backdated kind's `TRANSACTIONS`, `VALUATION` and `BALANCE_CHECKPOINT`, else `opened_on`.
  - Add `counted_flows(holding, events)` in `returns.py`. For backdated kinds it sorts by (day, seq) and keeps days on or before `as_of`; for every other kind it is today's `flow_events`. `_flows_of` and `xirr_words._pay_in_rows:194` both use it.
- **Must not move:** every other kind, corrections and closures before the opening (still refused), and all existing goldens.

**3. Holdings inside: one field, `inside`, of new `FieldType.INSIDE`.**
- **Stored** as canonical JSON text, so `AttrValue`, serde and audit are unchanged: `[["Global Index Fund","16500",null],["Example Ltd",null,"120"]]` (name, value, units).
- **Limits:** 1 to 100 parts, names of 1 to 120 characters, a value (2 places at most) or units on each, 12,000 characters in all. A text field stops at 500 characters, too few for a demat account.
- **Its day** is `state.attrs_as_of["inside"]`; no extra field.
- **Corrected** by one `correction` replacing the whole list, dated the statement's day.
- **Not child records:** `assets_of` would count them twice.
- **Waits:** pricing units, a pencil on the list, reading a statement in the chat.

**4. Dated payments win over `invested`.**
- Put in is the sum of counted contributions if there are any, else `invested`, else unknown. Taken out is the counted withdrawals.
- When both exist and differ, the returns section always says so in its foot: "The total given, £9,000, is £6,000 more than the dated payments, which are what counts here."

**5. A new route, `GET /v1/investments?view=&currency=`.** Went with MA-476. The curve would weigh down every Assets load. It uses `AssetsReader`, the same 401/403/503 answers, and an unknown view is the household's.

**6. The combined return** is in section 3. Went with MA-476.

**7. Moving an existing record** is in section 6: no product code.

**8. household-v5 is not changed.** An account there would move its totals and most Home and Assets goldens, and need a full TypeScript port of this sheet.
- The backend writes `backend/tests/golden/investments/*.json` from the board's made-up accounts. The web tests render those same files through the typed seam, so there is no second implementation to drift.
- `privacy_gate.py` and the figure-set tests are untouched.

## 2. Wire shapes

JSON is camelCase, money is a `Fig` with a decimal string, and optional fields are omitted.

**Rule for every new field:** no amount in any string. Text that needs one is `Bit[]`. `masking.py` then zeroes every `Fig` on its own walk. Add one case there: `Secret` (domain-only, for units) becomes `HIDDEN`.

```ts
Bit        { text?: string; fig?: Fig }                       // exactly one
GainFig    { word:'Gain'|'Loss'; fig: Fig; pct?: string; up?: boolean }
           // fig is absolute with pre "▲ "/"▼ "; pct "19.0%", "−4.0%" (U+2212); zero: word Gain, no up, no pre
CurvePoint { day; label; balance: Fig; moneyIn?: Fig; gain?: GainFig; y: number; inY?: number }
CurveStep  { day; y: number }                                 // net money in from that day on
CurveMark  { day; way:'in'|'out' }
CurveRange { id:'1m'|'6m'|'1y'|'tax'|'all'; label; off?: string; from; to; low: number; high: number;
             xs: ChartTick[]; ys: ChartTick[]; said?: Bit[] }

// new SheetSection kinds
curve    { kind; title; points[]; steps[]; marks[]; ranges[]; start:'all'; putLabel;
           legend: {key:'balance'|'in'|'gain'|'loss'|'paid'|'taken'; text}[]; foot; aria }
went_in  { kind; title; aside; rows: {label; fig; share: number}[]; text; ask?: string }
returns  { kind; cells: ReturnCell[]; foot?: Bit[][] }
ReturnCell { id:'put_in'|'taken_out'|'gain'|'xirr'|'first'|'last'; label; fig?; text?; up?; pct?;
             note: Bit[]; chip?: XirrChip; edit?: RecordEdit }
ledger   { kind; title; aside; payments?: {label; runs: LedgerRow[]; more?; years: {label; said: Bit[]; rows: LedgerRow[]}[]};
           balances: {label; first: 6; rows: LedgerRow[]; more?} }
LedgerRow { id; title: Bit[]; note: Bit[]; fig: Fig; alt?: Fig; gain?: GainFig }
inside   { kind; title; aside?; rows: {name; fig?; units?; share?: number; shareText?}[]; empty?; foot?: Bit[] }

// additions, absent everywhere else; all of these, and InvestmentsPage and AccountRow below, went with MA-476
RecordSheet.back?   { href:'/assets/investments'; label:'All investments' }
ListGroup.overview? { label:'All investments'; note:'the curve and every account'; href }
XirrWorking.parts?  { label; fig; shareText; note }[]     XirrWorking.sum?  Bit[]

InvestmentsPage { empty; emptyText?; admin; over; title; total: Fig; alt: Fig; altNote; currency; ask; update;
  sections: (curve|single|returns)[]; aside; groups: { label; total: Fig; rows: AccountRow[] }[] }
AccountRow { id; href; name; sub; putIn?: Fig; gain?: GainFig; xirr: XirrMark; fig: Fig; alt?: Fig; when }
```

```json
{"kind":"curve","title":"Balance against money in","putLabel":"Money in, net","start":"all",
 "points":[{"day":"2026-12-05","label":"Sat 5 Dec 2026","balance":{"amount":"26480","currency":"GBP"},
   "moneyIn":{"amount":"22500","currency":"GBP"},
   "gain":{"word":"Gain","fig":{"amount":"3980","currency":"GBP","pre":"▲ "},"pct":"16.6%","up":true},"y":0.9786,"inY":0.8315}],
 "steps":[{"day":"2023-07-03","y":0.1293}],"marks":[{"day":"2025-06-17","way":"out"}],
 "ranges":[{"id":"tax","label":"Tax year","from":"2026-04-05","to":"2026-12-21","low":0.65,"high":1.03,"xs":[],"ys":[],
   "said":[{"text":"From "},{"fig":{"amount":"20310","currency":"GBP"}},{"text":" on Sun 5 Apr 2026: "},
     {"fig":{"amount":"4000","currency":"GBP"}},{"text":" paid in, and the investments gained "},
     {"fig":{"amount":"2750","currency":"GBP","pre":"▲ "}},{"text":"."}]}],
 "legend":[],"foot":"Drawn from the 16 balances on record, a dot at each. …","aria":"…"}
```

Went with MA-476, the page of all investments:

```json
{"empty":false,"admin":true,"over":"6 accounts · Akash, Mashu and Mani · UK and India","title":"Investments",
 "total":{"amount":"59140","currency":"GBP"},"alt":{"amount":"6505400","currency":"INR"},"altNote":"£1 = ₹110 today",
 "currency":"GBP","ask":"Ask about Investments","update":"Update Investments","sections":[],"aside":"each in its own currency",
 "groups":[{"label":"Mashu","total":{"amount":"12960","currency":"GBP"},"rows":[{"id":"isa_m","href":"/assets/isa_m",
   "name":"Stocks and Shares ISA","sub":"Elm Invest · UK","putIn":{"amount":"9000","currency":"GBP"},
   "gain":{"word":"Loss","fig":{"amount":"360","currency":"GBP","pre":"▼ "},"pct":"−4.0%","up":false},
   "xirr":{"method":"default","text":"XIRR 6% · Default","tone":"pause"},
   "fig":{"amount":"8640","currency":"GBP"},"when":"on Fri 18 Dec 2026"}]}]}
```

**The sheet's head:** `over` is "Akash · UK · Harbour Invest" (`Built` gains `over`), `valueNote` is "on <as_of>", and there is an admin `valueEdit` on `value`. There are no chips and no top-level `xirr`: the chip sits in the returns cell.

**Section order:**
1. `curve` with two or more balances; `went_in` with one balance and a known put in; else `single`, "One balance on record".
2. `returns`, `ledger` (when there is a payment or a second balance), `inside`, key details, files.

**What the web computes:** slicing by `from`/`to`, linear placing from `y`/`low`/`high`, clipping the join at the window's edge, shading, and which point the pointer is on. No money arithmetic.

## 3. Rules and maths

All in `WIDE`, rounded once where shown.

**Balances** (`balances_of`)
- Mirror the fold: a same-day figure recorded later replaces the earlier; a correction changes the entry in force and moves its day to `max(as_of, day)`.
- A £0 opening is not a balance.
- Invariant: the last one equals `(state.as_of, state.value)`.

**At balance day d**
- `in(d)` and `out(d)` are contributions and withdrawals dated on or before d.
- Net money in is in − out; gain is balance + out − in; percent is gain ÷ in.
- Payments after the last balance are listed, left out of the figures, and named in the foot.

**Scale**
- `y` is the amount over the largest balance or step.
- All: low is `min(0, lowest)`, high is 1.08.
- Other ranges: low is `max(0, min − 12% of span)`, high is max + 8% of span.

**Ranges**
- The start is today less 1, 6 or 12 months. The tax year starts 6 April, or 1 April for an Indian account (or when the whole group is in India).
- The base is the last balance in the 7 days up to the start, else the first after it. `from = min(start, base day)`.
- Fewer than two balances from the base sets `off`: "one balance in the last month".

**Shading:** gain where the line is above the step. Loss only in a stretch that touches a balance recorded below its money in. Otherwise unshaded.

**Payment runs:** three or more equal contributions in consecutive calendar months with no other movement between are one row. At most eight rows are sent in `runs`; `years` holds every movement.

**Combined curve** (went with MA-476)
- It draws accounts with two or more balances and at least one dated contribution.
- There is a dot on each day any of them has a balance. The dot adds each account's last recorded balance by then, and that account's money in up to its own balance day. The dot's gain is therefore exactly the sum of gains on record.
- An account joins at its first balance. Steps move on the dots; there are no payment marks. Everything is at today's rate.

**Combined return** (went with MA-476)
```
D = accounts with ≥1 counted contribution; R = the rest; w = the view's share
flows  = every counted payment in D × w, at today's rate, by day; plus each account's balance at its own as_of,
         summed per day
r_D    = xirr(flows) × 100
r      = (r_D × V_D + default × V_R) ÷ (V_D + V_R)      V = today's balances × w, unrounded, in the display currency
```

| Case | Result |
| --- | --- |
| R empty | r_D; chip "From pay-ins", neutral |
| D empty | the default; chip "Default" |
| Mixed | chip "2 of 6 default", tone pause; note "a year, part assumed: 4 solved, 2 at the default 6%" |
| Withdrawals only | the account goes in R |
| Contributions, now worth £0 | stays in D |
| r_D unsolved | "Not worked out" and why; never replaced by the default |
| V_D + V_R = 0 | "Not worked out" |

- **Working:** title "XIRR 7.0% a year, part of it assumed"; `parts` "Solved: 7.18%" and "Assumed: 6.00%"; `sum` as the board has it.
- **New cells keep one decimal** ("7.0%"). `one_place_pct` drops it, so do not use it there. `rate_shown` writes a negative with U+2212; no golden holds one.
- **Put in, taken out and gain** sum only the accounts where put in is known. The others are named in the foot as in the total but not in the gain.
- **Below what went in at the default,** the note is "assumed, not earned: this account is below what went in".

**The group** on Assets counts every open record in the Investments class. `overview` (went with MA-476) and the line "6 accounts · ▲ 11.5%" show only once an `investment_account` is held, so today's goldens stay still.

## 4. Tests

Titles start `MA-459 AC<k>:`; number them to the Jira story.

1. A list of backdated payments after the opening leaves value, `as_of` and `figure_seq` unchanged, through the service and a rebuild.
2. A backdated balance joins the history and moves nothing.
3. `share` and `savings_account` still refuse both; a backdated kind still refuses an early correction or closure.
4. Every point is a recorded balance; combined dots fall only on recorded days.
5. ISA: 44 flows, 9.4%, gain £4,560, 19.0%. The same whatever order the payments were recorded in.
6. A payment after the last balance changes no figure and is named.
7. GIA: ▼ £880, −11.0%, XIRR −5.4%, "Loss".
8. Undated £9,000 against £8,640: ▼ £360, −4.0%, 6.0% Default, "assumed, not earned".
9. `invested` differing from the dated payments shows the foot, and the dated ones count.
10. (Went with MA-476.) Pooled 7.18% over 92 flows; combined 7.0%; the same in GBP, INR, USD and EUR; each edge case above.
11. Group: £52,600, £1,500, £6,040, 11.5%. Today's dot: £48,500, £42,100, £6,400, 14.7%.
12. Runs: 43 movements make four rows; never more than eight.
13. `inside`: refusals, a round trip, parts that do and do not add up, and its day.
14. A masked document has every `Fig` at 0, units hidden, and no currency amount in any string of the new sections.
15. A viewer gets 403.
16. Web: each golden renders; Hide amounts leaves no digit after a currency sign, `aria-valuetext` included; keys and pointer land only on points; a struck range says why; dates pass on `TZ=Asia/Kolkata`.

## 5. Lanes

| Lane | Agent | Owns | Done-check | Needs |
| --- | --- | --- | --- | --- |
| A. Backend (xhigh) | `crew:backend` | `backend/**`, including `openapi.json`, `kinds.json` and the goldens. New: `domain/inside.py`, `domain/investments.py`, `wealth/accounts.py`, `wealth/investments.py`, `api/routers/investments.py`, `api/schemas/investments.py` | ruff, pyright, lint-imports, pytest on files touched; no existing golden changed | nothing |
| B. Web chart | `crew:frontend` | New: `web/src/lib/wealth/curve.ts` (types), `components/records/{curve.ts,curve.test.ts,BalanceCurve.svelte,CurveCases.svelte}` | svelte-check, eslint, vitest on its files, both clocks | nothing |
| C. Web sheet and page | `crew:frontend` | The rest of `web/**`: `wealth/records.ts`, `api/*`, `api-types.d.ts`, `stub/source.ts`, `stub/key-details.ts` (`KIND_DATES`), `Sheet`, `AssetsScreen`, `KindsPane`, `ListPane`, `XirrWorking`, new section components and `InvestmentsPane.svelte`, `routes/assets/**`, `test-ids.ts`; and `ios/MyPaisaCore/Testing/TestIDs.swift` | the same, plus the seam's typecheck and golden renders | starts now on the shapes; finishes after A, B |
| D. Records | `crew:scribe` | `ARCHITECTURE.md` (§4.8 dates and kinds, §6, §8.3, §8.4, §12.1), `PLAN.md`, `docs/security/threat-model.md` (new route), `docs/backend/home-slice-design.md` | cited sections exist | nothing |

- **Seams:** B exports `<BalanceCurve section={CurveSection} />`. C adds a stub `investments()` that rejects, since only the api answers it. The page is `/assets/investments`, so a record with the id `investments` would be hidden behind it.
- **Test ids:** `mp.curve.scrub`, `.reading`, `.range`; `mp.ledger.tab`, `.more`; `mp.investments.all`, `.view`, `.account`.
- **Lead holds:** `docs/trace.json` (MA-459 has no row), `docs/roadmap.json`, the boards, and `review/MA-194/check.sh` (its `copy()` must take `golden/investments`).
- **Order:** A, B and D together with C's first half; then C finishes; then the join.
- **Gates at the join:** `backend_gates.sh`, `web_gates.sh`, `ios_gates.sh`, `privacy_gate.py ci`, `review_regress.py --every`.

## 6. Moving the owner's record

The lead runs this, with Arun's word in that turn; no figure is printed.

1. `define_kind` for the new spec, key `seed:kind:investment_account:1`.
2. `register` it with the same owners, country and currency, `invested`, the key details with `details_from`, and an opening on the balance's own day.
3. `RecordWriteService.link_document` with the stored `Document`. The writer must match its `via`: the system for `migration`, else the member who sent it.
4. Append `closure` (`closed`) to the old record. It leaves the totals but keeps its history and files.
5. Check that net worth is equal before and after.

Dev waits for MA-456.

## 7. Risks

- **`valuation.py` folds every record.** The flag defaults to off; tests 1 to 3 guard it.
- **There is no way for Arun to enter payments himself yet.** He can correct a payment on the page (`PATCH /v1/records/{id}`, section 9) but not add one: adding is the chat's, and reading a list there waits. Until then the lead enters them through the write service.
- **A payment cannot be removed** until MA-309 builds it in the chat. One entered twice waits.

**Where the build differs from the picked board** (change the board first):
- Two pencils on a payment or balance row, its amount and its date, where the board draws one.
- The curve cannot fail alone, because it comes with the record.
- (Went with MA-476.) The group's dots and foot words change, and it has no payment marks.
- List letters follow today's rule ("ST", not "SI").
- The single-account working kept its built words ("pay-in", "value at the close") until MA-462 told it in steps with every
  payment, behind an info icon beside the XIRR (`docs/design/reviews/MA-462/decision.md`).

## 8. Arun's answers (21 Dec 2026)

The first two were about the page of all investments, and went with it (MA-476, 24 Dec 2026).

- Settled: how the combined curve adds balances that fall on different days. Each account's last recorded balance by that
  day, and the page says so ("Last known balance").
- Settled: "All investments" includes the funds and shares tracked one by one ("Yes, include them").
- Settled: the pencils on payments. "No, include them now", against the recommendation to wait: MA-459 brings a way to
  correct a payment and to save it from the page. Sections 9 and 10 hold it.
- Settled: the move of his own record (section 6) is run by the lead once the build is in ("Build it").

## 9. Correcting a payment or a balance, and saving it

### 9.1 The ledger: one new event, `amendment`

A new type, not a `correction` with a target: `Event.figure`, the fold and the value index all read `correction` as a new figure, for every kind.

- **Payload:** `{target: <seq>, amount: Money}`. The event's `effective_date` is the entry's day as corrected. Both are always written, so one event states the whole entry.
- **Who takes it:** only a kind that lists it, and `check_kind` lets only a `backdated` kind list it. `HANDLED` excludes it, so no existing kind can.
- **What it corrects:** amount and day only, never which way the money moved.
- **Removing a payment waits for the chat** (MA-309). It will need its own event; `amount` must be above 0 here.

**New `wealth/ledger.py`:**

```python
class Entry(NamedTuple): seq: int; type: EventType; day: date; amount: Decimal; set_by: int
def entries(events: Sequence[Event]) -> tuple[Entry, ...]   # payments and balances as they stand
```

It walks events by `seq`. A payment or dated figure adds an entry, a `correction` of the value changes the balance in force, and an `amendment` replaces its target's amount and day. `set_by` is the last event that set the entry.

| Reader | Does |
| --- | --- |
| `apply(spec, state, event, history=())` | An amended payment moves only `seq`. For an amended balance, value, `as_of` and `figure_seq` come from the newest entry (`figure_seq` is its `set_by`). An amendment without its full history is a `ValueError` |
| `fold` | Passes the events so far, so a rebuild equals the stored view |
| `balances_of`, `counted_flows`, XIRR, runs | Read `entries` |
| `append_event` | For an amendment only, reads the record's events; fewer than `expected_version` is a stale refusal |
| Audit row | `before`: target, day and amount as they stood. `after`: the event with both as corrected. `via: inline_edit` |
| `check_upgrade` | Unchanged: a later version must keep taking `amendment` |

**Refused:**
- a target that is not a standing payment or balance
- a day after today
- an amount of 0 or less
- a balance moved onto a day that already has one

**Allowed:** a closed record takes an amendment, as it takes a correction.

**Must not move:** every existing kind's fold, view and goldens. Correcting a payment never moves the balance. Correcting a balance's date can, because that is what it means.

**A limit:** the history index keeps a payment as first recorded. No route reads it today; the first one that does must read `entries`.

### 9.2 The route: general, not payments only

| | (a) One route for every correction | (b) Payments and balances only |
| --- | --- | --- |
| Cost | A field allow-list, two aliases, pence in the editor | The same route, `seen`, idempotency and editor work |
| Result | Balance, key details, a debt's rate and dates save too | The balance above a saved payment still refuses |

**Recommended: (a).** Almost all the cost is shared.

**Some pencils cannot save honestly yet,** because the value must follow and nothing works it out:
- `units`, on every holding
- `principal`, on an MIS: its head would move while the totals would not
- `principal`, `rate`, `opened` and `maturity_date`, on a compounding fixed deposit

These keep refusing, with their own reason. Deposits belong with MA-94; units have no story that names this, so file one beside MA-42.

**Request**

```
PATCH /v1/records/{record_id}
{ "field": "event.17.amount", "value": "512.37", "seen": "500", "requestId": "<uuid>" }
200 { "recordId": "isa", "version": 47, "changed": true, "by": "Akash", "day": "Mon 21 Dec", "time": "09:52" }
```

All four fields are required and any other is refused.

**`field` is one of:**
- **`value`:** a home, a pension, cash or an investment account. On an account it amends the balance in force.
- **`event.<seq>.amount` or `event.<seq>.day`**
- **An `editable` field of the record's own kind version.** `bought` means `bought_for`. `details_from` and `inside` are never taken.

**Values**

| Type | Rule |
| --- | --- |
| Money | above 0, 2 places at most |
| Rate | 0 to 100, 2 places at most |
| Day | ISO. `opened` and `bought_on` not after today; `opened` not after the maturity |
| Text | trimmed, 200 characters at most |
| Account number | 6 to 34 digits |

**The correction's own day** is the day of what it corrects: `as_of` for a value, `attrs_as_of` for a field. Fixing a typo then never re-dates the figure or the XIRR.

**`CorrectionService.correct`, in order:**
1. Check the writer, before reading any record.
2. If this exact request was already made, answer 200 with `changed: false`.
3. Read the record, resolve the field, parse the value.
4. If the figure already equals `value`, answer 200 with `changed: false` and write nothing.
5. If `seen` is not the figure as it stands, refuse: `figure_moved`.
6. Append. On a lost race, go back to 3, three times at most.

**`seen`** is `RecordEdit.current` as the api sent it. One function, `current_text`, makes both sides, so they cannot drift.

**Idempotency:** the key is `inline:` plus a hash of member, `requestId`, record, field, value and `seen`. The same Save sent twice, from two tabs or after a lost answer, writes once.

| Status and code | When |
| --- | --- |
| 400 `not_correctable` | Not a field this record corrects in place |
| 400 `figure_follows` | The held-back list above |
| 400 `does_not_fit_kind` | A value outside the rules |
| 401 | No session, or it ended |
| 403 `not_a_writer`, `not_a_member`, `paused`, `origin_refused` | A member, a viewer, a stranger, another site |
| 404 `not_found` | No such record in this household, or a deleted one |
| 409 `figure_moved` | It changed at another door |
| 409 `stale_version`, `audit_chain_moved` | Still losing the race after three tries |
| 415, 422 | Not JSON; not this shape |

**No refusal holds an amount,** so none reaches a log or shows under Hide amounts. The answer holds no figure either; a viewer never gets one.

### 9.3 The web

- **Rows:** each single row has two pencils, its amount and its date, each opening the one existing editor. A folded run has none; open it by date.
- **`RecordCorrection` gains `id`.** Sheet (and Home until MA-477) makes one per Save and reuses it if that Save is retried. The outbox sends its existing `id`.
- **The outbox drops a correction only when the api answers 4xx, other than 401.** Today any error while online discards it.
- **Pence:** a record's amounts take up to two places (new figure kind `money`). Today the field drops the pence, and `figureDelta` throws on a figure that has them.
- **After Save:** every `wealth` query is read again, as now. The saved line is built from the answer with `auditLine`. "Open in Audit" is hidden there, since Audit still reads stub data.

### 9.4 Threats (for `threat-model.md`)

The first write route over records is a new entry point.

- **Another household:** the household comes only from the session, and every read and write is in its partition. Another's record is 404.
- **Another role:** the role is read from the household's members on every write, never from the request.
- **Another site:** the exact Origin and JSON checks, held by the walker.
- **Replay:** the request key, then `seen`.
- **Extra fields:** four fixed fields and an allow-list from the kind. Owners, status, kind, currency and files cannot be reached.
- **No trace:** the audit row is in the same transaction.
- **Left open:** the outbox keeps figures in clear in the browser (MA-375), now payments too. Text an admin types is untrusted once the chat reads it.

### 9.5 Stories

| Story | Change |
| --- | --- |
| MA-74 | Its corrections half is built here; who-sees-what stays To Do |
| MA-28 | Scope unchanged (the full audit model). Every "saving waits for MA-28" is reworded |
| MA-201 | Stays Done |
| MA-374 | Fixed for records; stays open for Budget and the Projection |
| MA-309 | Its "deleting an event" now names removing a payment |

### 9.6 Arun's answers (21 Dec 2026)

- Settled: the route is the general one, (a) in 9.2 ("All of those"): balances, property and pension values, key
  details, and loan rates and dates save too.
- Settled: the pencils that cannot save yet (a holding's units, an MIS's principal, a compounding deposit's terms) stay
  and say why ("Keep them, say why").

## 10. What section 9 changes in sections 1 to 7

Where this section and an earlier one differ, this one holds.

| Where | Replace with |
| --- | --- |
| §1.1, Events | "opening, valuation, balance_checkpoint, correction, amendment, contribution, withdrawal, closure" |
| §1.2, `floor_of` | "It returns None for a backdated kind's `TRANSACTIONS`, `VALUATION`, `BALANCE_CHECKPOINT` and `AMENDMENT`, else `opened_on`." |
| §1.2, `counted_flows` | Add: "It reads `ledger.entries`, so an amended payment counts as corrected." |
| §2, `LedgerRow` | Add `edits?: { amount: RecordEdit; day: RecordEdit }`, for an admin, on single rows only; fields `event.<seq>.amount` and `event.<seq>.day` |
| §2, after `XirrWorking.sum?` | Add `RecordCorrection.id: string` and `Kept { version; changed; by; day; time }`, which `correctRecord` resolves with |
| §3, Balances, first bullet | "Built from `ledger.entries`: a same-day figure recorded later replaces the earlier; a correction changes the entry in force and moves its day to `max(as_of, day)`; an amendment sets its target's amount and day." |
| §3, Payment runs | Add: "A run carries no pencil." |
| §4 | Add tests 17 to 27 below |
| §5 | The lanes and order below |
| §6, step 1 | Add: "The spec must already list `amendment`." |
| §7, second risk | "Arun can correct a payment on the page but not add one: adding is the chat's, and reading a list there waits. Until then the lead enters them through the write service." |
| §7, third risk | "A payment cannot be removed until MA-309 builds it in the chat. One entered twice waits." |
| §7, differences from the board, first item | "Two pencils on a payment or balance row, its amount and its date, where the board draws one." |

**New tests**

17. An amended payment leaves value and `as_of` alone; XIRR and gain use it; the rebuild equals the view.
18. An amended balance: an earlier one, the one in force, and a date change that makes another the newest.
19. An amendment after a correction, and after another amendment, each with the right audit `before` and `after`.
20. Each refusal in 9.1; every existing kind refuses `amendment`.
21. **Every pencil in every golden** either saves with `seen` equal to its `current`, or is on the held-back list. None is `not_correctable`.
22. A member, a viewer and another household's admin write nothing. A viewer learns nothing about whether a record exists.
23. The same request twice, one after the other and racing, makes one event and one audit row.
24. A stale `seen` is 409 and writes nothing. A race on another field still saves.
25. Extra keys, `details_from`, `inside`, `owners` and `status` are refused.
26. The walker's contract list names the new route. No refusal's text holds a digit after a currency sign.
27. Web: the outbox keeps a correction on a network error or 5xx and drops it on 409; two tabs send one id; pence survive the editor; a masked page shows no figure in the waiting or saved line.

**Lanes**

| Lane | Agent | Owns | Needs |
| --- | --- | --- | --- |
| A. Backend maths (xhigh) | `crew:backend` | As before, less E's files. Adds `wealth/ledger.py`, the amendment in `valuation.py` and `services/records.py` (with a public `check_writer`), and `openapi.json` last | nothing |
| E. Correction route (xhigh) | `crew:backend` | `services/corrections.py`, `wealth/corrections.py`, `api/routers/records.py`, `api/schemas/records.py`, `api/app.py` (both new routers), `api/deps.py`, `core/errors.py`, and their tests, with the walker's | Plain fields now; `event.*` after A's ledger |
| B. Web chart | `crew:frontend` | unchanged | nothing |
| F. Web corrections | `crew:frontend` | `components/correct/**`, `wealth/{edit,record-correct,correct-outbox}.ts` and tests, `HomePage.svelte`, `web/CLAUDE.md` | nothing |
| C. Web sheet and page | `crew:frontend` | As before, less F's files. Its `api/*` sends the PATCH | finishes after A, B, E, F |
| D. Records | `crew:scribe` | As before, plus §4.10, §8.3's "saving waits for MA-28", and 9.4 | nothing |

- **Order:** A, B, D, E and F start together with C's first half. A lands `ledger.py` first, then E finishes, A writes `openapi.json`, and C finishes.
- **At the join:** run `backend/tests/integration` on DynamoDB Local for test 23, since only the real table proves the race.
- **Review:** this is the first write route over records, so offer `crew:security` on E in the merge question.

## 11. As built (21 Dec 2026)

Where this section and an earlier one differ, this one holds.

**The correction route** (9.2):
- A lost race goes back to step 2, not 3, so the loser of two sends of one Save finds that it was made.
- A repeated request answers with the original save's version and time, and `changed: false`.
- A day is from 1900 to 2199, an amount has 12 digits at most before the point, and text is one line. A maturity is
  never before the opening.
- 503 `record_unreadable` is a new answer: the record's view, kind or events cannot be read, so nothing is saved.

**What the pages show:**
- Masking also hides a chart's scale labels, and drops every pencil (`edit`, `edits` and `valueEdit`).
- Payments and balances show their pence or paise.
- A single payment or balance row has two pencils, its amount and its date.
- This kind has no "Matures or ends" pencil.
- A rupee loan in its last month composes with no what-ifs.

**A file this contract did not name:** `wealth/curve.py`, an account's curve (for several together too, until MA-476).

**Left, each with its story:** a holding's units (MA-460); an MIS's principal and a compounding deposit's terms (MA-94);
removing a payment (MA-309); adding one (the chat); Budget's and the Projection's double send (MA-374); who sees what
(MA-74, MA-396).

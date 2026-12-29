
# Contract: `web/src/lib/wealth/debt-drawn.ts`

**29 Dec 2026, for 1d:** the file itself is the contract; what is printed below was written for the first round and lacks what 1d added
(`docs/backend/debts-page-design.md`, section 11): `after`, `pct`, `shares`, `months` on the page; `since`, `all`, `toGo` and, on each month, `n`, `paid`,
`interest`, `off`, `interestLeft`, `still` and `cut` on a loan; and months for a `level` loan. `kit/samples.py` writes the five samples with them.

Frozen once the lead writes it (wave 0). A change goes through the lead, to every lane at once. An optional field is left out, never `null`; an empty optional list is left out. `Y` is 0 to 1, four places. Money is a decimal string.

```ts
import type { Bit } from './curve.ts';
import type { Fig } from './overview.ts';
import type { PartTone } from './records.ts';

export type Y = number;
/** 'YYYY-MM-DD'; a mark for a planned payoff may be 'YYYY-MM'. */
export type Day = string;
export type Month = string;
export type DebtThing =
	| 'mortgage' | 'home_loan' | 'car_loan' | 'personal_loan' | 'bnpl' | 'credit_card' | 'other';

export interface DebtEnd {
	how: 'payments' | 'date' | 'payoff' | 'none' | 'revolving' | 'clear';
	say: Bit[];
	month?: Month; label?: string; // both, or neither: none, revolving and clear have no month
	recorded?: string; // the record's own end, only when it is another month
	lump?: Fig; // cleared at once that month, beyond its payment
	frees?: Fig; // a month
}

/* ---------- GET /v1/debts: DebtsPage.drawn ---------- */
export interface DebtOnPage {
	id: string; kind: DebtThing; title: string; by?: string; tone: PartTone;
	owners: string[]; who: string; beingBuilt?: boolean;
	now: Fig; size: Y; was?: Y;
	/** lefts[i] is what is left after runoff.months[i], to the month it ends (that value is 0). A debt that never ends has one for every month. */
	lefts?: Y[];
	end: DebtEnd;
	/** The index in runoff.months of the month it ends. */
	at?: number;
	pay?: { fig: Fig; own?: Fig; interestOnly?: boolean };
	next?: { day: Day; what: string }; // comingUp's row with the same id has the amount and note
}
export interface MonthEnds { at: number; ids: string[]; gone: number; frees?: Fig; lump?: Fig }
export interface DebtsDrawn {
	today: Day; debts: DebtOnPage[]; ends?: MonthEnds[]; loans: number;
	rail?: { fig: Fig; y: Y }; rateNote?: string;
}

/* ---------- GET /v1/debts/{id}: RecordSheet.drawn ---------- */
export interface LoanYear {
	year: number; payments: number; made: number;
	paid: Fig; off: Fig; left: Fig; offY: Y; leftY: Y;
	interest?: Fig; interestY?: Y; // absent: no rate on record
	over?: Fig; // overpaid that year, already inside `off` and `paid`
}
export interface LoanMonth { month: Month; label: string; left: Fig; leftY: Y; planY?: Y; below?: Fig }
export interface LoanDraw {
	kind: 'loan';
	way: 'repays' | 'level' | 'open' | 'clear';
	top: Fig; topIs: 'borrowed' | 'sanctioned' | 'today'; // what 1 stands for
	leftY: Y; off?: Fig; undrawn?: Fig;
	soFar?: { payments: number; paid: Fig; interest: Fig };
	toCome: number;
	years?: LoanYear[]; months?: LoanMonth[];
	planEnd?: { month: Month; label: string };
	marks?: { id: string; day: Day }[]; // the id of a row in the `events` section
}
export interface CardDraw {
	kind: 'card';
	state: 'clear' | 'owed' | 'part' | 'credit' | 'none';
	say: Bit[];
	statement?: { day: Day; fig: Fig; due?: Day; days?: number; minimum?: Fig; minY?: Y; left?: Fig; leftY?: Y; paidDay?: Day };
	next?: { day: Day; due?: Day; days?: number; late?: boolean };
}
export interface DebtDrawn {
	today: Day; kind: DebtThing; title: string; by?: string; tone: PartTone; who: string;
	on?: string; beingBuilt?: boolean; end: DebtEnd; draw: LoanDraw | CardDraw;
}
```

In `records.ts`, only `drawn?: DebtsDrawn` on `DebtsPage` and `drawn?: DebtDrawn` on `RecordSheet`. Never name it `picture`: `Sheet.svelte` sends any sheet with `picture` to the asset page.

**What each `way` has**

| way | years | months | leftY | end.how |
| --- | --- | --- | --- | --- |
| `repays` | yes; past ones only when `soFar` is there | yes | share of borrowed, else 1 | payments, date, payoff |
| `level` | only when it pays interest; `off` is 0 | no | share of sanctioned, else 1 | payoff |
| `open` | no | no | 1, or the share of what was borrowed | none |
| `clear` | past ones, when known | as years | 0 | clear |

**Looked up, never repeated**

| Needed | Where it is |
| --- | --- |
| Total at a month, other currency, "last payment of ..." | `summary.runoff.months[i].left`, `.alt`, `.note` |
| One debt at a month | `runoff.months[i].loans`, by `id`. The order varies; a missing id is cleared |
| Today's total and three facts | `summary.hero` |
| A debt's own-currency figure, repaid share, link | `groups[].rows[]`, by `id` |
| A member's debts, share and total | `summary.chart.switches[1].parts[]`; `lists[].lines[].to.record` is the debt |
| Payment, rate, ends, below plan, interest left | the sheet's `stats` section, by `id`: `payment`, `rate`, `then`, `ends`, `below`, `interest`, `sanctioned` |
| Next, last, overpaid, fixed, first, payoff | the `events` section, by `id` |

**Never print `note` or `sub` for a debt's end:** they carry the record's date. Print `end.say` or `end.label`.

**Month index used by both looks:** `at = 0` is today, `at = n` is `runoff.months[n - 1]`. So a debt's length is `size` at 0 and `lefts[n - 1] ?? 0` after, unless `lefts` is absent, when it stays `size`.

**Errors:** none new. `drawn` absent (an older server, no debts, a missing record) means today's layout.

# The five examples

Each file is an existing document plus `drawn`. The base documents hold everything else in full:

| Sample file, in `web/src/lib/components/debts/samples/` | Base document |
| --- | --- |
| `debts.json` | `docs/design/reviews/MA-496/kit/docs/debts.json` |
| `mortgage.json` | `docs/design/reviews/MA-496/kit/docs/mortgage.json` |
| `homeloan.json` | `docs/design/reviews/MA-496/kit/docs/homeloan.json` |
| `balance.json` | `backend/tests/golden/debts/debt.akash.personal_loan_2.GBP.json`, renamed as `kit/names.json` does, without its `ends` stat, `payoff` event and Ends chip |
| `card.json` | `docs/design/reviews/MA-496/kit/docs/card.json` |

Two long lists are shortened below with `/* fill */`. The rule that fills each is under its example.

## 1. The Debts page (household, pounds)

```jsonc
"drawn": {
 "today":"2026-12-02","loans":9,
 "rail":{"fig":{"amount":"50000","currency":"GBP"},"y":0.1887},
 "rateNote":"Five loans have no rate on record, so they add nothing to the interest left.",
 "debts":[
  {"id":"mortgage","kind":"mortgage","title":"Mortgage","by":"Willow","tone":"c2","owners":["akash","mashu"],"who":"Joint",
   "now":{"amount":"223080","currency":"GBP"},"size":0.8418,"was":1,"lefts":[0.8418,0.8394,0.837,0.8345 /* fill to 227 */,0],"at":226,
   "end":{"how":"payments","month":"2045-10","label":"Oct 2045","frees":{"amount":"1456","currency":"GBP"},"say":[{"text":"Its last payment is in Oct 2045."}]},
   "pay":{"fig":{"amount":"1456","currency":"GBP"}},"next":{"day":"2027-01-01","what":"Mortgage"}},
  {"id":"home_loan_1","kind":"home_loan","title":"Home loan","by":"Lotus Bank (Park Road)","tone":"c5","owners":["akash"],"who":"Akash",
   "now":{"amount":"23489","currency":"GBP"},"size":0.0886,"lefts":[0.0886 /* fill to 38 */,0],"at":37,
   "end":{"how":"payoff","month":"2030-01","label":"Jan 2030","lump":{"amount":"23489","currency":"GBP"},"say":[{"text":"No payment on record. What is left is cleared in Jan 2030, the planned payoff."}]}},
  {"id":"home_loan_2","kind":"home_loan","title":"Home loan","by":"Lotus Bank (Lake View, pre-EMI)","tone":"c5","owners":["akash"],"who":"Akash","beingBuilt":true,
   "now":{"amount":"20984","currency":"GBP"},"size":0.0792,"lefts":[0.0792 /* fill to 38 */,0],"at":37,
   "end":{"how":"payoff","month":"2030-01","label":"Jan 2030","lump":{"amount":"20984","currency":"GBP"},"frees":{"amount":"150","currency":"GBP"},"say":[{"text":"It pays interest only. All of it is cleared in Jan 2030, the planned payoff."}]},
   "pay":{"fig":{"amount":"150","currency":"GBP"},"own":{"amount":"16473","currency":"INR"},"interestOnly":true},"next":{"day":"2027-01-01","what":"Home loan"}},
  {"id":"car_loan_1","kind":"car_loan","title":"Car finance","tone":"c4","owners":["akash"],"who":"Akash",
   "now":{"amount":"15107","currency":"GBP"},"size":0.057,"lefts":[0.057,0.0557,0.0543,0.053 /* fill to 44 */,0],"at":43,
   "end":{"how":"payments","month":"2030-07","label":"Jul 2030","frees":{"amount":"357","currency":"GBP"},"say":[{"text":"No end on record. Its payments clear it in Jul 2030."}]},
   "pay":{"fig":{"amount":"357","currency":"GBP"}},"next":{"day":"2027-01-01","what":"Car finance"}},
  {"id":"hdfc","kind":"home_loan","title":"Home loan","by":"Banyan Bank","tone":"c5","owners":["akash"],"who":"Akash",
   "now":{"amount":"13474","currency":"GBP"},"size":0.0508,"was":0.137,"lefts":[0.0499,0.0489,0.0479,0.0468 /* fill to 44 */,0],"at":43,
   "end":{"how":"payments","month":"2030-07","label":"Jul 2030","frees":{"amount":"358","currency":"GBP"},"say":[{"text":"Its last payment is in Jul 2030."}]},
   "pay":{"fig":{"amount":"358","currency":"GBP"},"own":{"amount":"39390","currency":"INR"}},"next":{"day":"2026-12-05","what":"Banyan Bank EMI"}},
  {"id":"car","kind":"car_loan","title":"Car loan","by":"Willow Finance","tone":"c4","owners":["akash"],"who":"Akash",
   "now":{"amount":"8644","currency":"GBP"},"size":0.0326,"was":0.0547,"lefts":[0.0315,0.0304,0.0292,0.0281 /* fill to 27 */,0],"at":26,
   "end":{"how":"payments","month":"2029-02","label":"Feb 2029","frees":{"amount":"347","currency":"GBP"},"say":[{"text":"Its last payment is in Feb 2029."}]},
   "pay":{"fig":{"amount":"347","currency":"GBP"}},"next":{"day":"2026-12-20","what":"Car loan"}},
  {"id":"personal_loan_1","kind":"personal_loan","title":"Personal loan","by":"Northgate","tone":"c3","owners":["mashu"],"who":"Mashu",
   "now":{"amount":"7381","currency":"GBP"},"size":0.0279,"lefts":[0.0279,0.0279,0.0279,0.0279,0.0279,0.0279,0.0279,0.0279,0.0279,0],"at":9,
   "end":{"how":"payoff","month":"2027-09","label":"Sep 2027","lump":{"amount":"7381","currency":"GBP"},"say":[{"text":"No payment on record. What is left is cleared in Sep 2027, the planned payoff."}]}},
  {"id":"personal_loan_2","kind":"personal_loan","title":"Personal loan","by":"Harbour","tone":"c3","owners":["akash"],"who":"Akash",
   "now":{"amount":"6769","currency":"GBP"},"size":0.0255,"lefts":[0.0255,0.0255,0.0255,0.0255,0.0255,0.0255,0.0255,0.0255,0.0255,0],"at":9,
   "end":{"how":"payoff","month":"2027-09","label":"Sep 2027","lump":{"amount":"6769","currency":"GBP"},"say":[{"text":"No payment on record. What is left is cleared in Sep 2027, the planned payoff."}]}},
  {"id":"bnpl_1","kind":"bnpl","title":"Phone plan","tone":"c1","owners":["mashu"],"who":"Mashu",
   "now":{"amount":"375","currency":"GBP"},"size":0.0014,"lefts":[0.0014,0.0009,0.0005,0],"at":3,
   "end":{"how":"payments","month":"2027-03","label":"Mar 2027","recorded":"May 2027","frees":{"amount":"125","currency":"GBP"},"say":[{"text":"Its payments clear it in Mar 2027. On record it ends May 2027."}]},
   "pay":{"fig":{"amount":"125","currency":"GBP"}},"next":{"day":"2027-01-01","what":"Phone plan"}},
  {"id":"card","kind":"credit_card","title":"Harbour card","tone":"owed","owners":["akash"],"who":"Akash",
   "now":{"amount":"0","currency":"GBP"},"size":0,"end":{"how":"revolving","say":[{"text":"A card has no end date."}]},
   "next":{"day":"2026-12-20","what":"Harbour card bill"}}
 ],
 "ends":[
  {"at":3,"ids":["bnpl_1"],"gone":1,"frees":{"amount":"125","currency":"GBP"}},
  {"at":9,"ids":["personal_loan_1","personal_loan_2"],"gone":3,"lump":{"amount":"14150","currency":"GBP"}},
  {"at":26,"ids":["car"],"gone":4,"frees":{"amount":"347","currency":"GBP"}},
  {"at":37,"ids":["home_loan_1","home_loan_2"],"gone":6,"frees":{"amount":"150","currency":"GBP"},"lump":{"amount":"44473","currency":"GBP"}},
  {"at":43,"ids":["car_loan_1","hdfc"],"gone":8,"frees":{"amount":"715","currency":"GBP"}},
  {"at":226,"ids":["mortgage"],"gone":9,"frees":{"amount":"1456","currency":"GBP"}}
 ]
}
```

Fill `lefts`: for i from 0 to `at`, the debt's `fig.amount` in the base document's `summary.runoff.months[i].loans` (0 when missing) ÷ 265000, to four places. The sample script does this; no page ever does.

## 2. The mortgage

```jsonc
"drawn": {
 "today":"2026-12-02","kind":"mortgage","title":"Mortgage","by":"Willow","tone":"c2","who":"Akash and Mashu, half each","on":"Home, Northgate",
 "end":{"how":"payments","month":"2045-10","label":"Oct 2045","frees":{"amount":"1456","currency":"GBP"},"say":[{"text":"Its last payment is in Oct 2045."}]},
 "draw":{
  "kind":"loan","way":"repays","top":{"amount":"265000","currency":"GBP"},"topIs":"borrowed","leftY":0.8418,
  "off":{"amount":"41920","currency":"GBP"},
  "soFar":{"payments":66,"paid":{"amount":"101126","currency":"GBP"},"interest":{"amount":"59206","currency":"GBP"}},
  "toCome":226,"planEnd":{"month":"2046-06","label":"Jun 2046"},
  "marks":[{"id":"first","day":"2021-07-01"},{"id":"overpaid","day":"2024-03-01"},{"id":"last","day":"2026-12-01"},{"id":"next","day":"2027-01-01"},{"id":"fixed","day":"2028-06-30"}],
  "years":[ /* 25, one from each row of the table below; the first and the overpaid one in full: */
   {"year":2021,"payments":6,"made":6,"paid":{"amount":"8739","currency":"GBP"},"interest":{"amount":"5790","currency":"GBP"},"off":{"amount":"2949","currency":"GBP"},"left":{"amount":"262051","currency":"GBP"},"interestY":0.0218,"offY":0.0111,"leftY":0.9889},
   {"year":2024,"payments":12,"made":12,"paid":{"amount":"22478","currency":"GBP"},"interest":{"amount":"10657","currency":"GBP"},"off":{"amount":"11821","currency":"GBP"},"left":{"amount":"237767","currency":"GBP"},"interestY":0.0402,"offY":0.0446,"leftY":0.8972,"over":{"amount":"5000","currency":"GBP"}}
  ],
  "months":[ /* 292, Jul 2021 to Oct 2045; these seven are exact: */
   {"month":"2021-07","label":"Jul 2021","left":{"amount":"264513","currency":"GBP"},"leftY":0.9982,"planY":0.9982,"below":{"amount":"0","currency":"GBP"}},
   {"month":"2021-08","label":"Aug 2021","left":{"amount":"264024","currency":"GBP"},"leftY":0.9963,"planY":0.9963,"below":{"amount":"0","currency":"GBP"}},
   {"month":"2024-03","label":"Mar 2024","left":{"amount":"242952","currency":"GBP"},"leftY":0.9168,"planY":0.9357,"below":{"amount":"5000","currency":"GBP"}},
   {"month":"2026-12","label":"Dec 2026","left":{"amount":"223080","currency":"GBP"},"leftY":0.8418,"planY":0.8631,"below":{"amount":"5640","currency":"GBP"}},
   {"month":"2027-01","label":"Jan 2027","left":{"amount":"222439","currency":"GBP"},"leftY":0.8394,"planY":0.8608,"below":{"amount":"5661","currency":"GBP"}},
   {"month":"2028-07","label":"Jul 2028","left":{"amount":"210504","currency":"GBP"},"leftY":0.7944,"planY":0.8172,"below":{"amount":"6046","currency":"GBP"}},
   {"month":"2045-10","label":"Oct 2045","left":{"amount":"0","currency":"GBP"},"leftY":0,"planY":0.0433,"below":{"amount":"11462","currency":"GBP"}}
  ]
 }
}
```

All 25 years. `made` equals `payments` to 2026 and is 0 after; each `...Y` is the amount ÷ 265000.

| year | payments | paid | interest | off | left | | year | payments | paid | interest | off | left |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2021 | 6 | 8739 | 5790 | 2949 | 262051 | | 2034 | 12 | 17477 | 6822 | 10655 | 149587 |
| 2022 | 12 | 17477 | 11382 | 6095 | 255956 | | 2035 | 12 | 17478 | 6345 | 11133 | 138454 |
| 2023 | 12 | 17477 | 11109 | 6368 | 249588 | | 2036 | 12 | 17478 | 5846 | 11632 | 126822 |
| 2024 | 12 | 22478 | 10657 | 11821 | 237767 | | 2037 | 12 | 17477 | 5325 | 12152 | 114670 |
| 2025 | 12 | 17478 | 10295 | 7183 | 230584 | | 2038 | 12 | 17477 | 4780 | 12697 | 101973 |
| 2026 | 12 | 17477 | 9973 | 7504 | 223080 | | 2039 | 12 | 17478 | 4212 | 13266 | 88707 |
| 2027 | 12 | 17478 | 9637 | 7841 | 215239 | | 2040 | 12 | 17478 | 3618 | 13860 | 74847 |
| 2028 | 12 | 17477 | 9285 | 8192 | 207047 | | 2041 | 12 | 17478 | 2997 | 14481 | 60366 |
| 2029 | 12 | 17477 | 8918 | 8559 | 198488 | | 2042 | 12 | 17477 | 2348 | 15129 | 45237 |
| 2030 | 12 | 17478 | 8535 | 8943 | 189545 | | 2043 | 12 | 17478 | 1670 | 15808 | 29429 |
| 2031 | 12 | 17478 | 8135 | 9343 | 180202 | | 2044 | 12 | 17477 | 962 | 16515 | 12914 |
| 2032 | 12 | 17477 | 7716 | 9761 | 170441 | | 2045 | 10 | 13152 | 238 | 12914 | 0 |
| 2033 | 12 | 17478 | 7279 | 10199 | 160242 | | | | | | | |

A year of twelve payments reads 17,477 or 17,478 because the years are rounded so that they add up to the total.

Fill `months`: start at 265000 in Jul 2021. Each month, `left = left × (1 + 0.0439 / 12) − 1456.46`, then take 5000 more in Mar 2024. Restart from 223079.75 for Jan 2027. When a result is under 1, it is 0. The plan is the same from 265000 without the 5000. `below` is the plan less the balance. Round only what is written.

## 3. A home loan with one balance on record

```jsonc
"drawn": {
 "today":"2026-12-02","kind":"home_loan","title":"Home loan","by":"Lotus Bank (Lake View, pre-EMI)","tone":"c5","who":"Akash’s","on":"Flat, Lake View","beingBuilt":true,
 "end":{"how":"payoff","month":"2030-01","label":"Jan 2030","lump":{"amount":"2312064","currency":"INR"},"frees":{"amount":"16473","currency":"INR"},"say":[{"text":"It pays interest only. All of it is cleared in Jan 2030, the planned payoff."}]},
 "draw":{
  "kind":"loan","way":"level","top":{"amount":"7140000","currency":"INR"},"topIs":"sanctioned","leftY":0.3238,
  "undrawn":{"amount":"4827936","currency":"INR"},"toCome":37,
  "marks":[{"id":"next","day":"2027-01-01"},{"id":"payoff","day":"2030-01"}],
  "years":[
   {"year":2027,"payments":12,"made":0,"paid":{"amount":"197682","currency":"INR"},"interest":{"amount":"197682","currency":"INR"},"off":{"amount":"0","currency":"INR"},"left":{"amount":"2312064","currency":"INR"},"interestY":0.0277,"offY":0,"leftY":0.3238},
   {"year":2028,"payments":12,"made":0,"paid":{"amount":"197682","currency":"INR"},"interest":{"amount":"197682","currency":"INR"},"off":{"amount":"0","currency":"INR"},"left":{"amount":"2312064","currency":"INR"},"interestY":0.0277,"offY":0,"leftY":0.3238},
   {"year":2029,"payments":12,"made":0,"paid":{"amount":"197681","currency":"INR"},"interest":{"amount":"197681","currency":"INR"},"off":{"amount":"0","currency":"INR"},"left":{"amount":"2312064","currency":"INR"},"interestY":0.0277,"offY":0,"leftY":0.3238},
   {"year":2030,"payments":1,"made":0,"paid":{"amount":"16473","currency":"INR"},"interest":{"amount":"16473","currency":"INR"},"off":{"amount":"0","currency":"INR"},"left":{"amount":"0","currency":"INR"},"interestY":0.0023,"offY":0,"leftY":0}
  ]
 }
}
```

The four years' interest is ₹6,09,518, the sheet's own Interest left. The ₹23,12,064 cleared at once is `end.lump`, in no year.

## 4. A loan with nothing but a balance

Personal loan · Harbour with its planned payoff left off, to show the thinnest record there can be. (On the made-up record itself it has a payoff, Sep 2027, so it is `level` there, with `toCome` 0 and no years.)

```json
"drawn": {
 "today":"2026-12-02","kind":"personal_loan","title":"Personal loan","by":"Harbour","tone":"c3","who":"Akash’s",
 "end":{"how":"none","say":[{"text":"No payment and no end on record."}]},
 "draw":{"kind":"loan","way":"open","top":{"amount":"6769","currency":"GBP"},"topIs":"today","leftY":1,"toCome":0}
}
```

## 5. The card

```json
"drawn": {
 "today":"2026-12-02","kind":"credit_card","title":"Harbour card","tone":"owed","who":"Akash’s",
 "end":{"how":"revolving","say":[{"text":"A card has no end date."}]},
 "draw":{
  "kind":"card","state":"clear",
  "say":[{"text":"Nothing is owed. The Sun 1 Nov statement’s "},{"fig":{"amount":"1458","currency":"GBP"}},{"text":" was paid in full. The next statement’s day was Tue 1 Dec. It is not in yet."}],
  "statement":{"day":"2026-11-01","fig":{"amount":"1458","currency":"GBP"},"due":"2026-11-20","days":19,"minimum":{"amount":"25","currency":"GBP"},"minY":0.0171,"left":{"amount":"0","currency":"GBP"},"leftY":0},
  "next":{"day":"2026-12-01","due":"2026-12-20","days":19,"late":true}
 }
}
```

`paidDay` is absent because no dated payment is on record. Never fill it from the due day.

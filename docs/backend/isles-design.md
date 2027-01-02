# The turning islands, from the api (MA-497)

Assets draws what is owned as five islands, with its records standing on them (Home did too until MA-504, with what is owed as stones). It is option 3a of `docs/design/reviews/MA-497/build-plan.md`. The door draws; the api works out every figure, share and length. Every name and figure here is made up.

**Since MA-504 the browser draws them on Assets alone.** Home has a picture of its own, the home being paid for; its document still carries `isles`, and Home still reads from it each kind's count and its change (`kinds[].count`, `kinds[].changes`), and on a loan's sheet Repaid so far and whether the loan bought a home (its stone's `repaid` and `on`). Home shows a viewer no count and no change of a kind, because a viewer's islands hold only the records shared with them while each storey is the whole household's. Those move first, then MA-409 takes it off.

**Status: built beside today's page.** The door draws the islands when a document has `isles`, and today's page when it has none. The shapes are `domain/isles.py` and the web's
`web/src/lib/wealth/isles.ts`, which win where this page differs.

## 1. Where it is sent

| Document | `isles` | Left out |
| --- | --- | --- |
| `GET /v1/home`, inside `page` | the islands and the stones | when nothing is owned and nothing is owed; while the household has no settings, for what a record rose by is read with them, and Home itself never waited for any; for a viewer nobody shares an asset with, while the household has some |
| `GET /v1/assets`, at the top | the islands alone, no `stones` | when nothing is owned; when any filter is set |

There is no new route, record, kind or migration. Home now reads what Assets reads, in one go: the settings and every record's events beside what it read already.

Nothing is added up a second time. An island is Assets' own group (`wealth/assets.py`: its total, its share in words, its split, its changes, its rows), a member's and a country's part are Home's own picks
(`wealth/home_page.py`), and a stone is Home's own loan. `wealth/isles.py` only puts them side by side and works out the lengths. `tests/unit/test_wealth_isles.py` holds each to the page's.

## 2. What each field is, and what each length is a part of

A length is 0 to 1, sent to four places.

| Field | What it is | A part of |
| --- | --- | --- |
| `today` | the household's day, "YYYY-MM-DD" (MA-502). It is no amount, so a viewer is sent it too. The search's This year goes by it, never by the device's clock | |
| `kinds[]` | property, pensions, investments, deposits, cash, in that order; a kind whose records come to nothing is left out | |
| `kinds[].part`, `stones[].part` | one scale for both: its amount | the largest amount among the islands and the stones sent, in the document's currency |
| `kinds[].pct` | Assets' `shareText` and what it is of: "55.6% of what we own" | what the view owns |
| `kinds[].count` | what the kind's records are called on Assets' chart: "5 homes", "30 funds and shares" | |
| `kinds[].brief` | the figure, short: "£655k", "£1.18m", "₹23.9 L", "₹7.22 Cr" | |
| `who[]`, `where[]`, `soon[]` | the island split by member (each owner's share), by country, and by how soon it is money; `count` is how many of the island's things it finds | `share`: the island |
| `things[].part` | a record at the view's share of it; every record is there, the largest first, and one worth nothing is 0 | the largest on its island |
| `things[].up`, `down` | what the record's own change says it rose or fell by, held to 1; the other of the two is 0 | what it is worth now |
| `things[].gone` | the days from the day it opened to today | the days from the day it opened to the day it pays |
| `things[].drawn` | how much of its loan is drawn, on a home being built alone: the length its row's `floors` picture has. The door builds the walls that far | its loan |
| `things[].short` | what a small label can say (section 3) | |
| `stones[].repaid` | Debts' own share repaid | what was borrowed |
| `members[]`, `places[]` | a member's or a country's part of everything; `count` is their records, "41 records" | `share`: the largest of its list; `pct`: everything |
| `members[].kinds[]` | their part of themselves in each island, in ring order | `share`: them; `ofIsle`: the island |

A stone hangs under Property when the loan is a mortgage or a home loan, from the record's kind and never its name, and only while there is a Property island. At a month ahead its area is its `part` times that
month's `left[].share`.

**Left out when it is not known:** `up` and `down` with no change on record; `gone` with no opening day; `repaid` with no amount borrowed; `drawn` on anything but a home being built (with no loan or no limit on record it is 0, as its row's picture has it, and the door draws a frame with no walls); `alt` where the record is kept in the page's currency; `built` on
anything but a home being built, where it is `false`; `locked` on anything that is not.

**Whose:** the same rule as today's picks. A member's split across the islands is sent only to a reader who has that member's tab, and an island's `who` only to one who has every member's, or the one left out could be
worked out from the rest. In a member's own view there are no `members`.

## 3. A small label

- A deposit says its day, as its tag does: "9 Apr 2028", "until Mar 2031" for a PPF or a policy, and on the day after, "was due 10 Dec 2026". With no day on record it says its name.
- A home and an investment say their name before its first dot; a pension and an account say whose they are too, in the household's view ("Savings · Bela"), unless the name does already ("Joint savings").
- A loan says what tells it apart: "Mortgage", "Park Road", "Car loan", or its button's words on Home when two would say the same.
- What stands in brackets goes, and so does anything that could be an account number, whole or its last digits. If nothing is left, the label is what its kind is called.

## 4. What a viewer is sent (lesson 71, MA-479)

`even: true`, and:

| Sent | Why |
| --- | --- |
| only the records a member shares with them, on Home too | Assets tells them of no other (MA-396), and an island lists every record it has. So on Home their islands are Assets', and their stones are the debts they read on Debts. Home shows a viewer no count and no change of a kind, because a viewer's islands hold only the records shared with them while each storey is the whole household's |
| every amount 0, no `brief` | as in every document of theirs |
| every `part` 1 | a length over the largest gives an amount away beside one they know; a debt they do know. A record worth nothing is the same size as the rest, or its size would say so |
| every `share` of a list 0 | as a kind's `split` is today: there is no bar |
| `share` and `ofIsle` of a member's or a country's island 1 where they have some of it and 0 where they have none | the island stays or goes; their "0%" says as much today |
| no `up`, no `down`, no `repaid`, no `drawn` | parts of a hidden amount |
| `gone`, `pays`, `built`, `locked`, the tags, the names | days and words |
| `pct` and the changes' per cent | as Assets sends them today: one hidden amount over another |

Every length is named in `UNDRAWN` (`services/masking.py`), and `tests/unit/test_masking_pictures.py` fails on one that is not. It triples what is hidden in the whole of Home and Assets and fails when anything a
viewer is sent moves; `tests/unit/test_masking_isles.py` does the same for the islands alone, and names every number that is left in them.

## 5. The files the door's tests draw

The stub has no islands, so the backend writes them, and the parity test sets the field aside. All are household-v5 or `tests/home_page.py`'s households.

| File | Holds |
| --- | --- |
| `backend/tests/golden/home-page/*.json` | Home's whole pages, each with its `isles`. `viewer.json` has none: nobody there shares their detail. `viewer-one-shares.json` has those of the one member who does |
| `backend/tests/golden/isles/assets.akash.<view>.<currency>.json` | `{"isles": ...}` alone, to lay over the page of the same name in `backend/tests/golden/assets/`, which the stub writes |
| `backend/tests/golden/isles/viewer.home.json`, `viewer.assets.json` | the same for a viewer let in to every member's detail: `even`, and no amounts |

`MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_isles_golden.py tests/golden/test_home_page_golden.py`, from `backend/`, writes them again.

## 6. What the pictures, the search and Home's house add (MA-503, MA-502, MA-504)

Arun picked these designs on 1 Jan 2027. On the islands every field is an addition. On Home one field has a new name: a payout's words, "1 yr deposit", were `what` and are `term`, since `what` now says what its picture is.

| Field | On | What it is |
| --- | --- | --- |
| `what` | `things[]`; Assets' rows and a record's sheet; Home's loans, payouts and largest; a debt on Debts and its own page | one of the words of `What` (`domain/bits.py`): the picture the door draws. From the record's kind (`wealth/what.py`); a property's from its `form`, else its name, else its country ("IN" a flat, else a house) |
| `where` | the same | the record's country, "GB" or "IN" |
| `form` | the same, left out where there is none | the variation its picture takes: `silver`, or for a loan the home it bought. The door passes it on untouched |
| `things[].held` | an island's record | who it is with: what its record says, else what stands after the last dot of its name where that is no member's name. A share's or a fund's only from its record. Never an account number |
| `things[].handover` | a home being built | "2029" or "2029-06"; left out where the record says it any other way |
| `kinds[].types[]` | an island | `{what, count, fig}` for each finer type on it, the largest first; they add up to the island |
| `house` | Home's `page` | `{wide, loans: [{id, tall}]}`: the cloth's width against the house, never under 0.24, and each loan's height on it today. At a month ahead a loan stands at `tall` times its `left[].share`. Left out when nothing is owned |
| `outgoing` | Home's `page` | what is paid each month, as steps from the month each begins, and all the interest left. Today's are the figures at the head of Debts. Where nothing is paid and money is still owed, a step's figure is 0 and its `none` is false: `none` is true only when nothing is owed either, and the page says in words that no monthly payment is on record for what is left |
| `payouts.rest` | Home's `page` | every payout after `items`, in order, in the same shape, and `more` counts them all; a viewer's `rest` holds only the payouts whose record they could open (`reads_asset`). `items` is the first five and every other one that pays on the fifth's day, so a day is never split |
| `of`, `ready`, `side`, `pays`, `partPct`, `whose` | Home's slices, payouts, largest and loans | a pick's part of a kind; what is ready to spend once a day's payouts are in; a width against the largest, by square root; a loan's part of today's payments and of what is owed, and whose it is |

**What a viewer is sent of them.** `what`, `where`, `form`, `held` and `handover` are facts and stay. `types` comes in `What`'s own order, with every amount 0: largest first would say which is worth more. `house` is `{wide: 1, loans: [], even: true}`; `of`, `side`, `pays` and `partPct` are left out. Of the later payouts, a viewer's `rest` holds only the payouts whose record they could open (`reads_asset`), each with no amount, and `more` counts them all.

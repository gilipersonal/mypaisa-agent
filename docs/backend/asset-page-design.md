# A record's page as one picture, its two tags, what rose or fell, and its days (MA-489, MA-491, MA-492, MA-501)

Arun, 27 Dec 2026, picked **1a, One picture, everything round it** for an asset's page and **2a, States of matter** for its tags
(`docs/design/reviews/MA-489/decision.md`), and on 28 Dec **3a, Lit figures** for a rise or a fall (`docs/design/reviews/MA-492/decision.md`), with a PPF and a life policy counted as Locked.
On 1 Jan 2027 he picked **1b** for MA-501 (`docs/design/reviews/MA-501/decision.md`): its record's days on a ruler that turns an island, which section 9 adds. The browser draws that in the place of the drawings of section 3, which are still sent until MA-409 takes them off; every fact, tag, sentence and edit of the page stays, and for a pension and an investment account the graph stands under How it grew, below the island, with its ranges and its reading point; no other record's page has a graph.
Every name and figure here is made up.

**Status: approved (Arun, 28 Dec 2026: "Yes, build 3a") and built in the browser and the api; the iPhone waits for his word.** The shapes are `domain/pictures.py` and `domain/assets.py` (`Change`, `Tags`), which win
where this page differs. Where the build differs from the design as he approved it is in section 8.

The api works out every figure, every share a picture is drawn from and every sentence with an amount in it. The door draws them.

## 1. What does not change

This is what MA-489 left alone. Since then a loan's page was redrawn (MA-496, and MA-505 as an island), the page round an account's and a pension's graph is the island's (MA-501), and a
property gained a field, `form`, with a new version of its kind and a step for stored records, `scripts/seed.sh upgrade` (MA-503).

- **No record changes.** No new kind, field, event or migration: every fact below is worked out from what a record already holds. His data needs no step.
- **No new route.** `GET /v1/assets` and `GET /v1/assets/{id}` (and Home's) carry a few more fields. A door that does not know them ignores them, so the server can go first.
- The graphs he picked for a pension (MA-471) and an investment account (MA-459, MA-468) and the documents they are drawn from.
- Loans' pages: he did not ask for them. They keep their two sides.

## 2. The two tags (`wealth/tags.py`, new, pure)

`tags_of(holding, today) -> Tags` reads the record's kind, its status, its stored liquidity and its dates, in this order:

| Read | Nature | Liquidity | With |
| --- | --- | --- | --- |
| The kind's class is property (a home, a flat being built) | Immovable | Illiquid | |
| Status is matured | Movable | Liquid | "matured" |
| Status is closed or sold, of any kind | as its kind's | as its kind's | "closed", "sold"; no day |
| Open, its maturity day before the household's day | Movable | as it was: Fixed term, or Locked in for a PPF or a policy | "was due 10 Dec 2026" |
| The class is investments, and it is liquid | Movable | Marketable | |
| It is liquid (cash, a savings account) | Movable | Liquid | |
| A pension; a PPF; an endowment or a ULIP | Movable | Locked in | its age or its day, when on record |
| It has a maturity day (a fixed deposit, MIS, KVP, a fixed saver) | Movable | Fixed term | its day |
| It is stored as a fixed term, with no maturity day on record | Movable | Fixed term | "no date" |
| Anything else locked (a tenancy deposit) | Movable | Locked in | "no date" |

```python
class Tags(DomainModel):
    nature: Literal["immovable", "movable"]
    liquidity: Literal["liquid", "marketable", "fixed_term", "locked_in", "illiquid"]
    when: str | None = None      # "14 Apr 2027", "until 57", "until Apr 2034", "was due 10 Dec 2026", "matured", "no date"
    says: str | None = None      # that in a sentence: "Pays on Wed 14 Apr 2027."
```

**Once its day has passed.** A record whose day has passed with no word on its money keeps its tag and its card, with `when` "was due 10 Dec 2026" and `says` "Its day was Thu 10 Dec 2026. Nobody has said where the
money went." It is Liquid only when its status is matured. A closed or sold record says so and names no day.

`ListRow.tags` and `AssetSheet.tags` carry them. `AssetsPage.tags` has, for each word, how many records in the view carry it and what they add up to, and `ListGroup.split` a kind's
total by liquidity, so pressing a word filters the page with no sum in the door; each split adds up to its total by `largest_remainder`. The words and their meanings are the door's own copy, in `web/src/lib`, as the kinds' names are. A record's liquidity chip ("Locked until 57") goes, since the tag says it.

### The card at the top of Assets: settled, it follows the tags

Arun, 28 Dec 2026: "Yes, build 3a", to "Build 3a, and count PPF and life policies as Locked?". So the first of the two below is built (`side_of`, `wealth/tags.py`).

The options page told him that the three totals, Liquid now, Fixed term and Locked, would stay as they are. **That was wrong for one group.** The tags he picked call a PPF and
a life policy *Locked in*, and the card counts them under *Fixed term*, because they have a maturity day.

- **The card follows the tags (recommended, and drawn in `views/list-assets-*`).** A PPF and a policy move from Fixed term to Locked, on Assets, and in `GET /v1/overview`'s liquidity figures; Home in the browser has no such
  card since MA-477. What he owns does not change, only how it is split, and pressing a tag always finds the records its card counted. In the made-up household that is eight records and £38,800.
- **The card stays, and the tag changes.** A PPF and a policy are tagged Fixed term, with their day. No figure moves, and the tag is less exact: a PPF cannot be closed at will as a fixed deposit can.

`hero_parts` (`wealth/assets.py`), `liquidity` (`wealth/home.py`) and `totals` (`wealth/totals.py`) read `side_of`, which reads `tags_of`, so there is one rule and not three.

## 3. The picture (`wealth/pictures/`, new, pure)

`AssetSheet.picture`: one of the shapes below, told apart by `kind`, or `None` for a record the picture has nothing to say of (the page then draws its slice).
Every amount is a `Fig`; every length is a share, 0 to 1, of the picture's own scale, which starts at zero; every sentence is made of `Bit`s, so `services/masking.py`
hides its amounts with the figures.

| Shape | Which records | What it carries that today's page does not |
| --- | --- | --- |
| `flat` | A flat being built | paid for and still owed as shares of its value; each owner's share, their figure |
| `home` | A finished home | the mortgage's share; each owner's; every value on record with its day and whether it was the purchase; the change since it was bought, only when what was paid is on record; the next check-in |
| `slice` | Cash, a savings account, any record with one figure | its kind's total and how many records are in it, and this record's share |
| `steps` | A deposit that compounds each quarter (the stairs rule, below) | each quarter's day, interest and running value; interest so far; the next quarter |
| `payouts` | An MIS | the day of each payout, how many are paid, the sum paid and to come, and the day the principal comes back |
| `term` | An endowment, a ULIP, a PPF, a matured certificate | today's value, the sum assured and the value at maturity on one scale; the premiums still to pay, their days, and what is left to pay after each; each day interest is credited, with no amount: next year's rate is not known; how long ago a certificate matured |
| `holding` | A share, an ETF, an ETC | the number held, the price today and the price paid |
| `plan` | A fund bought every month | each month's money in and value |
| `account` | An investment account | what went in, came out and was gained, for each range and at each balance: the drawing worked these out on the page, and the build may not |
| `pension` | A pension | what each year added, and the value at each year of the What if |

- **`steps` reads `wealth/deposits.py` as it is,** so the picture and the figures never disagree. No new sum.
- **The stairs rule.** A deposit is drawn in quarterly steps only when its compounding is quarterly or not said, and any amount at maturity on its record agrees to the pence, or to the whole rupee or pound when the record says quarterly and holds a whole amount. Else it is drawn by its own dates and amounts
  (`term`), so the page never says a sum its record does not.
- **A fact not on record is not drawn.** It is counted in `not_on_record`, the one line the page opens to fill in; a guess is never drawn.
- **What if** stays where it is today (`trail_sheet.py`): its stops gain the picture's shares, so the drawing moves with the slider and the door works nothing out.

## 4. A rise or a fall (MA-492)

`Moved`: one shape for every figure that moved.

```python
class Moved(DomainModel):
    way: Literal["up", "down"]          # which way the figure went
    good: bool                          # what it means for the household: a debt coming down is good
    fig: Fig | None = None              # by how much
    pct: str | None = None              # of what went in, "12.4%"
    size: Literal["small", "medium", "large"] | None = None   # from the per cent, never from the pounds
    against: str                        # "more than went in", "less owed than today"
    by: str | None = None               # "by Oct 2045": set on anything that has not happened yet
```

- **Assets:** each kind, the page's Rose and Fell steps, and each record: today's `RowGain` and trail steps, read again in this shape.
- **Home:** each month's `owed` and `net` against today, each loan's figure at that month, the value at maturity against today. The door has the two figures and must not subtract them.
- **Nothing moved, or a record does not say what went in:** no `Moved`. Never a rise of nothing. A pension's gain, and net worth while more is owed than owned, have nothing to be measured against: they have one, with no `pct` and no `size`.
- **Since MA-501** an asset's own page shows a rise or a fall as a plain arrow with its figure; the badge is Home's, Assets' and its lists'.

## 5. What a viewer is sent

A viewer reads Assets with the amounts hidden, and may read what is owed (MA-396). So:

- every new amount is a `Fig` or in a `Bit`, and is hidden by the walk that is there;
- no length of a drawing that gives a hidden amount away is sent; two shares stay: how much of a loan is drawn, which Debts tells a viewer, and each owner's share of the record (`TOLD`, `test_masking_pictures.py`). The rest are left out, or 0 where the shape must hold a number;
- **a number of shares or units goes with the amounts,** as it does now (`Secret`): a price is public, so a count gives the value. The same holds on the owner's own screen under Hide amounts, in the text
  and in what a screen reader hears; `docs/design/reviews/MA-489/kit/hidden.cjs` found both in the first drawings;
- **a home's or a flat's mortgage share is not sent:** set against the loan, which a viewer may see, it gives the home's value away. The picture is drawn with no split;
- a holding's sides and a graph's columns are not sent: two of them give the third back. A deposit's quarters, a plan's months, a home's values and a policy's three heights keep their days and labels,
  with every amount and height 0, because a rate on record and one height give the principal, and a height left out reads as "not on record";
- the sentence over a picture at rest is `quiet`, which gives no share and does not say which of two amounts is more;
- **net worth's rise carries no per cent, no size and no note.** It rises by exactly what the debt falls, which a viewer sees, so either one gives net worth away;
- a What if is dropped, as now.

- the sizes and the lines of a record's days (section 9) go too, and a try's; a stop's day, its place and how much of a term has gone stay, which are time.

`tests/unit/test_masking_pictures.py` holds it as MA-479 does: triple every hidden amount and nothing a viewer is sent may move, for each shape.

## 6. The tests

- `tags_of`: a case for each row of the table and each kind in `kinds.json`, so a new kind with no tag fails.
- The three totals add up to what the view owns, before and after, in each view and currency.
- Each picture's shares add up, and its figures equal the page's own; a quarter's steps end on the value at maturity.
- `Change`: a debt that falls is down and good; a record with nothing paid in has none; a forecast always says by when.
- The golden documents (`tests/golden/assets`, `trails`, `home-page`) are written again and drawn by the web's own golden tests. The new `tests/golden/pictures` holds each drawing, a viewer's copy of each, and the page's tags; the
  backend's own test reads it.

## 7. In what order

1. The tags and `Change` (small, and both pages use them). 2. The pictures, kind by kind. 3. The door, which can start at once on the golden documents.

## 8. Where the build differs

- **`Moved` is `Change`** (`domain/assets.py`, made only by `wealth/changes.py`): `words` stands in place of `against` and `by` ("less owed by Oct 2045"), and `note` is what a press says. The amount is its size alone, with no sign.
- **`account` and `pension` are one shape, `graph`,** with `of` saying which, so there are nine drawings. The graph itself stays its own section of the sheet; the drawing adds the columns at its end, and for a pension what each year added.
- **`Picture` is what every kind shares** (`rest`, `quiet`, `says`, `facts`, `sums`, `asks`, `notes`, `event`), and `draw` is the drawing. `Picture.quiet` is read in place of `rest` with amounts hidden, and `PicSay.quiet` in place
  of a sentence marked `apart`; one with no `quiet` goes. A pension with one value, or one that pays an income, has no `draw`: the page leads with that section.
- **Every asset has a picture:** a record no other drawing suits is its slice, a deposit with no day on record among them. A deposit whose terms are not all on record, or that the stairs rule refuses, is a `term`, if it has a last day, and a monthly fund with no yearly rate a `holding`.
- **There is no `not_on_record`.** The door counts the details the sheet marks blank on one tile, and `asks` are what an admin may say in the chat.
- **`TermDraw.given_up`** says that today's value is, on its record, what giving it up pays. Only then does the drawing say "if given up today"; a ULIP's fund value is its value today.
- **A flat has a What if,** though it has no money trail. A stop that moves the drawing has `heights`, or `steps` for a deposit, and `WhatIfOut.key` names the figure it stands in for.
- **A row's `about`** is its line without the day or the age its tag says.
- **What a viewer is sent of a drawing.** No length of a drawing that gives a hidden amount away is sent; two shares stay: how much of a loan is drawn, which Debts tells a viewer, and each owner's share of the record (`TOLD`, `test_masking_pictures.py`). The rest are not sent even cut to three places (`UNDRAWN`, `services/masking.py`), nor are the columns of an account's or a pension's graph.
- **The money trail's steps** are on a record's own page only where one was read from a file nothing else there opens. They stay on Assets.

## 9. The record through its days (MA-501, `wealth/pictures/timeline.py`, `timeline_terms.py`, `ruler.py`)

`Picture.time` is the record as a list of dated stops on one ruler, soonest first, built beside the drawing by the same module call (`picture_of`): each maker of a drawing has the teller of its days (`DRAWN`), and
`ruler.py` places the stops and sizes them. `draw`, `says` and `facts` stay as they were. A record with a picture always has its days, one stop at least.

**Nothing is claimed between two dated facts.** A stop stands only where a record gives a day, a month to come or an age; a figure is there only when one is on record for that day, and a stop with none says so in its
sentence and sends no size.

| Record | `shows` | Its stops, by `id` | What a stop has no figure for |
| --- | --- | --- | --- |
| A home | `owed`, or `plain` with nothing owed in its own currency | `value:n`, each value on record, the purchase among them | none; what was owed on an earlier day is said not to be on record only where the loan gives no past, and only the newest has the line |
| A flat being built | the same | its values, then `keys` | `keys`: a month on record that has not passed; a year alone gives no stop |
| A deposit that compounds | `coins` | `opened`, `step:n` each quarter, `end` | none |
| An MIS | `coins` | `opened`, `day:n` each payout, `end`; no payout is counted when neither a rate nor a payout is on record | `opened`, when what was put in is not on record |
| Another deposit, a certificate, a policy, a PPF | `term` | `opened` when on record, `now`, `day:n` each premium or credit, `end` | every premium and credit; `end`, when what it pays is not on record |
| One whose day has passed | `term` | `opened` when on record, `end` | none; while nobody has said that it matured, what it paid is not on record: its figure is the one still in the totals, with what it was to pay beside it. One closed or sold before its day is not this: it is a bare record, and its last stop says it was closed before the day it was to mature, and the facts beside it say what it was to pay and when it was to mature, never that it will; its payouts and interest are counted to the day it was closed |
| Shares, an ETF, an ETC | `gain`, or `plain` when what went in is not a part of the value | `day:n` each payment, or `opened` where only a total and an opening day are on record, `now` at the price's day | every payment but a single purchase, which was worth what was paid; `opened` |
| A fund bought every month | `gain` | `month:n`, worked out at its yearly rate (`about`) but for the last | none |
| An investment account | `gain`, or `plain` with no payment on record | `value:n` each balance, with its payments as `flows`; `now` when there is one | none |
| A pension | `gain`, or `plain` where what was paid in is not on record | `value:n` each value, or `now`; `unlock`, the age it opens at, with no day; `begins` for one that pays an income, its figure a month and no size | `unlock` |
| Cash, a savings account, any bare record | `plain`, or `gain` when what went in is on record | `now`, with `opened` before it where a total and an opening day are on record, or `value:n` for two values or more | `opened`, but for a deposit's, whose principal went in that day |

- **One scale.** `size` is the figure over the largest the record has on its ruler or in its What if, from nothing, so `WhatIfStop.time` (`size`, `line`) is the same record tried on the same scale. `heights` and `steps` stay, on the drawing's own.
- **The line** (`line`) is how much of a stop's figure is owed, or was put in, 0 to 1 of that stop. None once some was taken out of a holding, or when what went in is not all on record.
- **A deposit's quarters.** Each quarter's figure is what the deposit then comes to. Where its interest is paid on its last day, so the record is still worth what was put in, each quarter
  before the end carries what was put in as its figure and the interest by then as a pair, and its sentence says that the interest is paid at maturity, on top of it. Its `size` and `line`
  still count the interest that is in, so the coins rise, and only the last stop's figure is what it comes to. Until the first quarter is in, nothing on record says which of the two it is, so each quarter before the last day carries what was put in as its figure,
  and its sentence says the interest to come and, after the first, what it comes to by then, on top of it. A deposit whose value is neither keeps the worked-out sum.
- **The ruler** (`at`) runs by days from the first stop or payment to the last, the household's day among them. A stop with no day stands at its end, and the days then keep to the first nine tenths.
- **`here`** is the newest stop that has come, or today's own. **`share`** is the record's part of its kind, sent in the ruler's place when there is one stop and the totals still count the record.
- **Pairs** are three at most, and what a home leaves over its loan is `apart`: with amounts hidden it goes and `quiet` is read.
- **The words of a stop.** A record owned jointly says "owned", never "yours". A fee is called a fee, in a name and words of its own. An opening with no dated payment on record has no figure, unless it is a deposit's, whose principal went in that day, and the trail says the total went in "since" that day, and "on" it only of what opened a deposit. A
  deposit closed early is never said to have matured.
- **The graph** of a pension (MA-471) and an investment account (MA-459) is not on the ruler. It stands under How it grew, and How it grew reads its figures from the old drawing. The page also reads from it
  the title "What each year pays" and the rule that hides the old lead section (`Columns.svelte`, `picture/page.ts`), and where a document has no `time` or no `what`, the record's part of its kind
  and what the thing is (`through/press.ts`). Those move before MA-409 takes that drawing off.
- **No sum is made twice.** The stops read what the drawings read (`climb_of`, `pays_of`, `premiums_of`, `moved_of`, `ground_of`), and a growth rate already solved is not solved again (`test_ma501_no_growth_is_solved_again_for_the_ruler`).

A record's page opened in the view of a member whose list is empty says that the record is not theirs (a debt) or not on their list (an asset), under the list's own heading. It is never said in the household's view, while the next view is read, or of a debt already paid off: there the record itself is drawn. An address with no record says so in every view.

`tests/unit/test_wealth_pictures_timeline.py` has each row of the table, and the rules every ruler keeps are checked on every record of the household, every account and every pension.

The sorts of thing on an island and on Debts (MA-502, `types`) come largest first to a member; a viewer's are in the words' own order, and a loan's new lengths (MA-505) go with the amounts hidden.

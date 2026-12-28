# A record's page as one picture, its two tags, and what rose or fell (MA-489, MA-491, MA-492)

Arun, 27 Dec 2026, picked **1a, One picture, everything round it** for an asset's page and **2a, States of matter** for its tags
(`docs/design/reviews/MA-489/decision.md`), and on 28 Dec **3a, Lit figures** for a rise or a fall (`docs/design/reviews/MA-492/decision.md`), with a PPF and a life policy counted as Locked.
Every name and figure here is made up.

**Status: approved (Arun, 28 Dec 2026: "Yes, build 3a") and being built.** The shapes are `domain/pictures.py` and `domain/assets.py` (`Change`, `Tags`), which win where this page differs.

The api works out every figure, every share a picture is drawn from and every sentence with an amount in it. The door draws them.

## 1. What does not change

- **No record changes.** No new kind, field, event or migration: every fact below is worked out from what a record already holds. His data needs no step.
- **No new route.** `GET /v1/assets` and `GET /v1/assets/{id}` (and Home's) carry a few more fields. A door that does not know them ignores them, so the server can go first.
- The graphs he picked for a pension (MA-471) and an investment account (MA-459, MA-468) and the documents they are drawn from.
- Loans' pages: he did not ask for them. They keep their two sides.

## 2. The two tags (`wealth/tags.py`, new, pure)

`tags_of(holding) -> Tags` reads the record's kind, its status, its stored liquidity and its dates, in this order:

| Read | Nature | Liquidity | With |
| --- | --- | --- | --- |
| The kind's class is property (a home, a flat being built) | Immovable | Illiquid | |
| Status is matured | Movable | Liquid | "matured" |
| The class is investments, and it is liquid | Movable | Marketable | |
| It is liquid (cash, a savings account) | Movable | Liquid | |
| A pension; a PPF; an endowment or a ULIP | Movable | Locked in | its age or its day, when on record |
| It has a maturity day (a fixed deposit, MIS, KVP, a fixed saver) | Movable | Fixed term | its day |
| Anything else locked (a tenancy deposit) | Movable | Locked in | nothing: no day is on record |

```python
class Tags(DomainModel):
    nature: Literal["immovable", "movable"]
    liquidity: Literal["liquid", "marketable", "fixed_term", "locked_in", "illiquid"]
    when: str | None = None      # "14 Apr 2027", "until 57", "matured"
```

`ListRow.tags` and `AssetSheet.tags` carry them. `AssetsPage.tag_totals` has, for each word, how many records in the view carry it and what they add up to, and `ListGroup.split` a kind's
total by liquidity, so pressing a word filters the page with no sum in the door; each split adds up to its total by `largest_remainder`. The words and their meanings are the door's own copy, in `web/src/lib`, as the kinds' names are. A record's liquidity chip ("Locked until 57") goes, since the tag says it.

### The card at the top of Assets: his to decide

The options page told him that the three totals, Liquid now, Fixed term and Locked, would stay as they are. **That was wrong for one group.** The tags he picked call a PPF and
a life policy *Locked in*, and the card counts them under *Fixed term*, because they have a maturity day.

- **The card follows the tags (recommended, and drawn in `views/list-assets-*`).** A PPF and a policy move from Fixed term to Locked, on Assets and on Home's card alike. What he owns does not
  change, only how it is split, and pressing a tag always finds the records its card counted. In the made-up household that is eight records and £38,800.
- **The card stays, and the tag changes.** A PPF and a policy are tagged Fixed term, with their day. No figure moves, and the tag is less exact: a PPF cannot be closed at will as a fixed deposit can.

Either way `hero_parts` (`wealth/assets.py`) and `liquidity` (`wealth/home.py`) read `tags_of`, so there is one rule and not three.

## 3. The picture (`wealth/pictures.py`, new, pure)

`AssetSheet.picture`: one of the shapes below, told apart by `kind`, or `None` for a record the picture has nothing to say of (the page then draws its slice).
Every amount is a `Fig`; every length is a share, 0 to 1, of the picture's own scale, which starts at zero; every sentence is made of `Bit`s, so `services/masking.py`
hides its amounts with the figures.

| Shape | Which records | What it carries that today's page does not |
| --- | --- | --- |
| `flat` | A flat being built | paid for and still owed as shares of its value; each owner's share, their figure |
| `home` | A finished home | the mortgage's share; each owner's; every value on record with its day and whether it was the purchase; the change since it was bought, only when what was paid is on record; the next check-in |
| `slice` | Cash, a savings account, any record with one figure | its kind's total and how many records are in it, and this record's share |
| `steps` | A deposit that compounds | each quarter's day, interest and running value; interest so far; the next quarter |
| `payouts` | An MIS | the day of each payout, how many are paid, the sum paid and to come, and the day the principal comes back |
| `term` | An endowment, a ULIP, a PPF, a matured certificate | today's value, the sum assured and the value at maturity on one scale; the premiums still to pay, their days, and what is left to pay after each; each day interest is credited, with no amount: next year's rate is not known; how long ago a certificate matured |
| `holding` | A share, an ETF, an ETC | the number held, the price today and the price paid |
| `plan` | A fund bought every month | each month's money in and value |
| `account` | An investment account | what went in, came out and was gained, for each range and at each balance: the drawing worked these out on the page, and the build may not |
| `pension` | A pension | what each year added, and the value at each year of the What if |

- **`steps` reads `wealth/deposits.py` as it is,** so the picture and the figures never disagree. No new sum.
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
- **Nothing moved, or the earlier figure is not on record:** no `Moved`. Never a rise of nothing.

## 5. What a viewer is sent

A viewer reads Assets with the amounts hidden, and may read what is owed (MA-396). So:

- every new amount is a `Fig` or in a `Bit`, and is hidden by the walk that is there;
- the shares of a picture go to three places, as every number on an asset's page does;
- **a number of shares or units goes with the amounts,** as it does now (`Secret`): a price is public, so a count gives the value. The same holds on the owner's own screen under Hide amounts, in the text
  and in what a screen reader hears; `docs/design/reviews/MA-489/kit/hidden.cjs` found both in the first drawings;
- **a home's or a flat's mortgage share is not sent:** set against the loan, which a viewer may see, it gives the home's value away. The picture is drawn with no split;
- a deposit's quarters, a holding's sides and a plan's line are not sent. Two of them give the third back, and a rate on record gives the principal;
- **net worth's rise carries no per cent and no size.** It rises by exactly what the debt falls, which a viewer sees, so either one gives net worth away;
- a What if is dropped, as now.

`tests/unit/test_masking_*.py` holds it as MA-479 does: triple every hidden amount and nothing a viewer is sent may move, for each shape.

## 6. The tests

- `tags_of`: a case for each row of the table and each kind in `kinds.json`, so a new kind with no tag fails.
- The three totals add up to what the view owns, before and after, in each view and currency.
- Each picture's shares add up, and its figures equal the page's own; a quarter's steps end on the value at maturity.
- `Moved`: a debt that falls is down and good; a record with nothing paid in has none; a forecast always says by when.
- The golden documents (`tests/golden/assets`, `trails`, `home-page`) are written again and drawn by the web's own golden tests.

## 7. In what order

1. The tags and `Moved` (small, and both pages use them). 2. The pictures, kind by kind. 3. The door, which can start at once on the golden documents.

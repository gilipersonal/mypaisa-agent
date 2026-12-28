# MA-489 and MA-491: an asset's details page, and the asset's tags

## The request

Arun, 27 Dec 2026, on three pages (a flat being built, a savings account, a one year term deposit): "The property details
page, the cache details page, and some of the other details page like TD, does not look good. Shows a lot of blank spaces. Can we
think of a better design so that it's compact, dense, and have maybe some motion graphics and animations compatible with
everything? iOS, iPhone. Make this very charming while keeping all the UI and visual aspects as per standards, whatever we have
done."

Then: "for the assets, I need you to tag them somehow with a really good animation effects, whether they are immovable or movable,
liquid or non-liquid, across all the categories that we have. For example, property is immovable. Look up the best financial terms
and tag them as needed, and use the best designs possible. Do everything in parallel if required and get things done faster."

## What was wrong

Measured on made-up records, on a laptop 1440 wide (`kit/today/`):

| Page | Card | Left side ends at | Right side ends at | Biggest blank block |
| --- | --- | --- | --- | --- |
| Flat being built | 951 px | 483 | 714 | 18% |
| Savings account | 917 px | 360 | 712 | 28% |
| Term deposit | 1,242 px | 684 | 1,037 | 21% |

Three causes, all from MA-473's two sides: eight key details at one row each, those that do not apply included; a line saying there is no
chart yet; and an event that repeats the figure at the top.

## The words of the tags

Two questions, one answer each (`kit/tags.json`).

- **Nature.** India's General Clauses Act 1897 calls land, and things fixed to it, immovable property, s.3(26), and everything else movable,
  s.3(36). HMRC's manuals treat land and buildings as immovable too. So homes, and a flat being built, are Immovable; every other
  kind is Movable.
- **Liquidity.** Liquid (cash now), Marketable (sold on a market, cash in a few days), Fixed term (pays on an agreed date), Locked in (not
  before a date or an age) and Illiquid (has to be sold, which can take months). Fund regulators grade by days to cash in the same
  way (the SEC's rule 22e-4, from highly liquid to illiquid).

The app keeps three answers today, liquid, fixed term and locked, one per record. The five split those and move no total (superseded by "Settled", below: a PPF and a life policy move to Locked): Liquid and Marketable
are "Liquid now"; Fixed term stays; Locked in and Illiquid are "Locked".

Sources, read as summaries on 27 Dec 2026 and not checked against the Acts themselves:
[immovable property in Indian law](https://www.casemine.com/in/column/defining-immovable-property-in-indian-law/view),
[HMRC, VATLP05740](https://www.gov.uk/hmrc-internal-manuals/vat-land-and-property/vatlp05740),
[17 CFR 270.22e-4](https://www.law.cornell.edu/cfr/text/17/270.22e-4),
[Fidelity on liquidity](https://www.fidelity.com/learning-center/trading-investing/liquidity).

## How the options are drawn

Each option is the real page, lifted from the running web app with made-up names and figures (`kit/capture.cjs`), with the option's own
markup, css and js in place of the record (`kit/build.py`): on a laptop (1440), in a phone's browser (390) and inside the iPhone (402), in light and dark.
`kit/check.cjs` plays each one and refuses text under the limits of MA-181, at full brightness and at 25%, at rest and while it moves, and
measures the biggest blank block in the card. No gate runs on boards (MA-303); this is the round's own check, because Arun asked for no
blank space and for low brightness.

## The options

Shown to Arun as a private Claude Artifact, https://claude.ai/artifact/LfN3tjEcMJg1qDc3xNyUPc, made from `options.html`. Two picks: the details pages (1a to 1c, MA-489) and the tags (2a to 2c, MA-491).

| Option | What it is | Best at | Gives up |
| --- | --- | --- | --- |
| **1a One picture, everything round it** (recommended) | Each record opens with one drawing that explains it, and every other fact sits in full rows underneath. A deposit is a staircase of interest with today on it. A flat is a building, part owned and part still the bank’s. An account is its slice of your cash. Press any part and it lifts, and the fact it belongs to lights up. | Seeing the whole record at a glance. The picture and the figures explain each other. | Each kind of record needs its own drawing, so it is the most to build. |
| **1b The real thing** | Each record is drawn as the thing it is. A deposit is a certificate with a ruled edge that fills as interest is added. An account is a passbook. A flat is the building itself, its lower floors still on the loan. Press the folded corner and it turns over to its details, pencils and files. | Charm. You know what you are looking at before you read a word, and it is the shortest page of the three. | The key details are on the back, one press away, and the front is hidden while you read them. |
| **1c Its line in time** | Each record is a line from its first day to its last, with a calendar leaf standing on today and close rows of facts underneath. Move the leaf and the day, its figure and its sentence change, and the rows about that day light up. | Saying what happened, what is next, and when. | A record with one date, such as a savings account, has little to tell. It is harder to compare two records. |
| **2a States of matter** (recommended) | Cash is drawn as what the word says. Liquid is still water, Marketable is water from a tap, Fixed term is a sealed jar with its date, Locked in is ice behind a clasp, Illiquid is stone. Immovable is a building with its feet in the ground, Movable is a box that slides. The word is always beside the drawing. | Understanding a tag without learning anything. Both words are on every row. | Two tags on a row, so “Movable” repeats often, and a phone row takes three lines. |
| **2b How far from cash** | One tape measure from cash to bricks, in five steps, with a clear break between liquid and non-liquid. Every asset carries a small tape pulled out to its step. Press a step on the big tape and its assets come together. | Comparing. On a laptop the tapes line up, so you see at once what is near cash and what is far. | In the list, immovable or movable is only a small mark, not a word. The small tape has to be learned once. |
| **2c Real tags** | The tag’s shape is the answer. Something immovable has a plate on two screws. Something movable has a luggage label on a string, which swings once and hangs still. Both words are on the one tag. Press it and it turns over to say what it means. | Telling immovable from movable by shape alone, with one tag for each asset. | A turned tag covers part of the next row, and on a phone the list is the longest of the three. |

Measured by `kit/check.cjs`, against today's pages (`0x`, the record as it is, made again by `python3 kit/build.py 0x` from `kit/pages/`):

| Page | Today | 1a | 1b | 1c |
| --- | --- | --- | --- | --- |
| Flat, on a laptop | 951 px, 18% blank | 564, 5% | 509, 7% | 583, 5% |
| Savings, on a laptop | 917 px, 28% blank | 628, 7% | 449, 7% | 563, 7% |
| Deposit, on a laptop | 1,242 px, 21% blank | 667, 7% | 502, 6% | 650, 5% |
| Flat, in a phone's browser | 1,634 px | 829 | 944 | 919 |
| Savings, in a phone's browser | 1,296 px | 776 | 729 | 891 |
| Deposit, in a phone's browser | 1,931 px | 986 | 889 | 1,054 |

1b's blank counts the hidden side as filled; its designer measured 7 to 10% without it.

## What the build would need

- **Any of 1a to 1c:** the key details, events and files become one block that fills its rows; a detail not on record is counted on one line and opens to be filled in by an admin. The server may have to send each quarter's day, interest and running sum, interest so far, each owner's share, and all the cash the household can use now (not checked).
- **1a** needs a drawing for each kind of record, **1b** an object for each kind, **1c** the dated facts of each kind.
- **Any of 2a to 2c:** a nature and one of five grades for every asset, worked out from its kind and its own dates; the three totals stay (superseded by "Settled", below).
- **Today's "What if the rate were" slider** on a deposit is on none of the six, because the made-up records hold no figures for it. It is kept: the picked option gives it a place before the build.
- Hide amounts works in 1a, 1c, 2a and 2b, and in 1b on the laptop; 2c shows no amount in its tags. The picked ones get it at every size, with the rest of their states, before the build.
- No option has been tried on a real iPhone or with a screen reader.

## The picks

Arun, 27 Dec 2026: "1a and 2a".

- **Details pages (MA-489): 1a, One picture, everything round it.**
- **Tags (MA-491): 2a, States of matter.**

Not picked, and kept here as the record: 1b, 1c, 2b and 2c. Before any code, the kinds the round did not draw get their own
picture in 1a, with their states, and the server's part is written down and shown to him (`docs/backend/asset-page-design.md`, his rule of 10 Dec 2026).

## The picked page on every kind of asset

Drawn on 27 and 28 Dec 2026 in `all/` (`all/brief.md` is the designers' brief, `kit/apple.md` what Apple's guidelines say of it) and shown at the same link, from `all.html`;
the six options stay there as `round1.html`. Heights in px, from `kit/check.cjs`, the biggest blank block in brackets:

| Record | Its picture | Laptop | Phone's browser |
| --- | --- | --- | --- |
| Flat being built | a building, part owned, part scaffolding | 565 (5%) | 850 |
| Savings account | its slice of the cash | 628 (7%) | 776 |
| One year deposit | a staircase of four quarters | 667 (7%) | 954 |
| Three year deposit | twelve thin steps in three flights | 679 (6%) | 998 |
| Monthly income | a wall calendar, a year a row, paid months torn off | 671 (7%) | 899 |
| Home with a mortgage | the house, the lender's part outlined, its earlier values beside it | 643 (8%) | 974 |
| Home, one valuation | a finished block, its value on the wall | 513 (7%) | 736 |
| Life policy | three amounts on one scale, the premiums a pile | 580 (9%) | 750 |
| PPF | a padlocked trunk and the days it is fed | 592 (7%) | 863 |
| Matured certificate | a stamped certificate, and "Where did the money go?" | 576 (8%) | 837 |
| Shares | shares wide by price tall | 644 (7%) | 957 |
| Monthly fund | a staircase of payments under the value's line | 610 (7%) | 917 |
| One figure only | its slice, and a jigsaw piece for each missing fact | 458 (7%) | 775 |
| Pension | the graph he picked (MA-471), and Then, More, Now | 698 (6%) | 894 |
| Investment account | the graph he picked (MA-459), and Put in, Withdrawn, Rose, Now | 699 (6%) | 999 |

Tags on Assets (`all/list-build.py`): every row, a key over the kinds that filters, and the dark card's three figures. A phone's rows move from 74 to 86 px for property, 88 to 95 for deposits, and get shorter for
pensions, investments and cash.

**Settled:** a PPF and a life policy are tagged Locked in, and the dark card counts them under Locked, on Assets, and in `GET /v1/overview`'s liquidity figures; Home in the browser has no such card since MA-477 (Arun, 28 Dec 2026: "Yes, build 3a", to "Build 3a, and count PPF and life policies as Locked?"). What is owned does not change.

**Loans:** Left: a loan's page keeps MA-473's two sides (Arun, 28 Dec 2026). The options page had said so ("Loans keep the pages they have."); he was told again before the merge that the story had asked for a drawing and none was made, and answered "Merge now".

**For the build:** at 1024 px the key's words nearly touch; "Movable" may leave a phone's deposit rows if they feel tall; the XIRR chip is 26 px tall with a larger press area; a pension's details have a pencil only where the app allows one.

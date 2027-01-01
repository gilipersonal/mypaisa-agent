# Pictures that are what they stand for (MA-503)

## What Arun asked

- 29 Dec 2026: "For all assets, debts, kind of assets and kind of debts, be it property assets, investment assets. **The pictures that we are showing on the islands or anywhere should be more relevant. Right now it shows tree blocks or something like that. It does not look relevant.** ... I need to think more around this and come up with some more relevant picturization."
- 30 Dec 2026: "the different pictorial representations for **properties, finances, deposits** that we are showing with motion animations and graphics on the asset stats, they **need to be more relevant**." And: "**Assets, whatever it is, keep it the same.**"

So: the Assets page keeps its five islands, their colours, its sheet, its turning and its movement. **Only the things that stand on the islands change**, and the ground right under them where it made sense only for the old thing (garden beds for trees, a lagoon for boats).

**Why today's pictures miss.** The picture follows the island, not the record. A share, a fund and silver are all clipped trees; a fixed deposit, a PPF and a life policy are all lidded jars; every pension is a lighthouse; every bank account a sailing boat. Look: `../MA-501/kit/look/isle-*.png`, and `../MA-496/kit/look*`, `../MA-501/kit/look/debt-*.png` for the debts.

## The one test

**At 48 px, with no label, would a person who has never seen the app say what it is?** Not "a nice purple thing": "a safe", "a passbook", "gold bars", "a house". The idea must be the one most people already carry for that thing, in India and in Britain. If it needs explaining, it is the wrong picture. Two pictures may never be mistaken for each other.

Then: is it lovely? Matt, faceted, warm, one low sun, soft shadow; a silhouette that charms from every side; one or two true small details; big calm shapes. Grown-up and charming: no cartoon faces, no emoji, no glossy plastic, no real logo, brand or bank's mark, no readable words on a thing except a currency sign, a % sign or a plain number that is part of the object. Coins, banknotes and a money box are allowed where they are the plainest sign (Arun is being asked; where two ideas are both good, draw both, as `a` and `b`).

## The types (every record has one)

| Type | Kind, tone | Proposal: improve on it where you can |
| --- | --- | --- |
| `house` | property c1 | a family house. UK brick and slate by default; `country: 'IN'` an Indian bungalow: flat roof with a parapet, a veranda, a water tank |
| `flat` | property c1 | a block of flats **with the family's own flat lit and its balcony in full colour**, the rest quiet. UK and IN styles |
| `villa` | property c1 | a low wide house in its garden, palms, an arched porch |
| `plot` | property c1 | fenced ground with boundary stones and a board on two posts |
| `building` | property c1 | a flat block in its scaffolding with a crane (today's is right: keep its idea) |
| `savings_account` | cash c3 | a: a small bank branch with its columns; b: a money box |
| `cash` | cash c3 | an open wallet with notes |
| `rent_deposit` | deposits c5 | a door key on its tag |
| `fixed_deposit` | deposits c5 | a: a safe whose dial turns to the day it opens; b: a sealed deposit certificate standing on an easel or rolled with its seal |
| `fixed_saver` | deposits c5 | a British cousin of the safe, told apart at a glance (a smaller strongbox with a clasp and a calendar leaf on it) |
| `mis` | deposits c5 | pays out every month: a safe with its tray out and a little calendar, or a tap that fills a monthly cup: choose what reads best |
| `kvp` | deposits c5 | the certificate itself, framed and sealed |
| `ppf` | deposits c5 | a passbook, thick, with its lock; or a cabinet with a drawer for each year |
| `life_policy` | deposits c5 | a family home under one large umbrella |
| `ulip` | deposits c5 | the same umbrella over a rising stack of bars: cover and investment in one |
| `share` | investments c4 | a: one company's office tower with a price board; b: a price chart of candles on a stand |
| `mutual_fund`, `oeic` | investments c4 | a: a basket holding many small company buildings; b: a pie cut in slices on a stand. `oeic` is the British fund: the same idea, a small difference |
| `etf` | investments c4 | a whole small skyline on one tray |
| `commodity` | investments c4 | a: bars of metal stacked in a pyramid (gold; silver when `form: 'silver'`); b: bars and coins |
| `investment_account` | investments c4 | an ISA or account that holds others: a market hall, or a display case, with a stall for each holding (`o.n`) |
| `workplace_pension` | pensions c2 | a: a veranda with an armchair at sunset; b: two deckchairs under a parasol. It opens at an age: a small garden gate, shut, carries it |
| `sipp` | pensions c2 | the same life, chosen by oneself: a variation that is its own (a bench by a lake, a hammock between two trees) |
| `nps` | pensions c2 | the Indian one: a cane chair and a tea table under a tree, or a swing seat (jhoola) |
| `mortgage`, `home_loan`, `home_loan_building` | debts c2, c5 | **the very home it bought** (drawn by the homes lane), with the lender's tag on a big key or a chain at its gate, so that a home that is owed on is told from one that is owned |
| `car_loan` | debts c4 | keep today's car; the second is the van |
| `personal_loan` | debts c3 | a signed loan paper with its pen; or hands-free: an envelope of notes |
| `bnpl` | debts c1 | a shopping bag with its instalment tags |
| `credit_card` | debts navy | a bank card, large, standing in its card machine or on its own |
| `other_loan` | debts stone | a parcel tied with a tag reading "?" is not enough: find better |

## True to the figures

A thing's **size** is its amount: the area its front covers is true, whatever its shape (`Things.fit`), as today. Beyond that, one part of a thing may say one more true thing where the record has it, as today's do: `full` (how far through its term: a dial, a fill, pages turned), `up` / `down` (the share of it that rose, fresh and green; what it fell by, a bare outline), `lock`, `soon` (pays within the month: its flag), `n` (how many holdings). Keep each of these for the types that have them today. What is not on record is not drawn. `o.hidden`: everything one size, no fill, no share, no count.

## Four places, and it is not done until all four are right

1. **3D by day and night** (`things/*.js`). 2. **Flat**, where there is no 3D (`flat` in the same file, drawn with `kit/pen.js`): the same object, same pose, as handsome. 3. **Small**: 48 and 32 px in pickers, rows and cards: the flat one with `f.small`, redrawn bolder, not shrunk. 4. **On its island** among 1, 5, 30 or 200 others, and on Debts.

## How it is built: read the head comments of `kit/place.js`, `kit/things.js` and `kit/pen.js` first

- `Things.add(type, 'a', { say, draw(p, C, o), low(p, C, o), flat(f, o) })`. `say` is one plain sentence naming the picture. Your file only adds; it never changes the kit. Look at `../MA-496/1d/things.js` (car, door, phone) for how solids make a charming thing.
- Budgets: a thing under 1,400 triangles (a home 3,000), `low` under 120. Nothing moves by itself. Everything faces +z and is lit by the one light. At night windows and lamps glow (`glow: true`).
- **Moments of movement** are wanted, as functions of time that the world plays, not loops: if your thing has one (the safe's door swings open when it pays out; the umbrella opens; the parasol turns; the key swings), give `move: { say, at(t) }` beside `draw` as a description plus a second drawing function `draw(p, C, Object.assign(o, { t: 0..1 }))`: `t` absent or 1 is the thing at rest; 0 is the start of its arrival. Keep it simple and only where it delights.
- **An island** (`isles/<kind>.js`) replaces `window.Models.<kind>` and keeps its whole contract (head comment of `../MA-497/3a/grown.js` and `kept.js`, and "Models" in `../MA-497/kit/blend.md`): same arguments, same `{ node, things }`, same arrangement idea and order (soonest deposit lowest and nearest, largest never hidden), under 14,000 triangles and 14 meshes, `low` things past 40 records. Start from a copy of today's function and change the things and the ground they need. A record's type: `rec.type` if it is there, else `(window.TYPES.get(rec.id) || {}).type`, else the kind's commonest; `country` and `form` the same way.
- **Look at your work** after every batch, with your own eyes: `node kit/look.cjs things out.png fixed_deposit:a,fixed_deposit:b,mis` and `node kit/look.cjs isle out.png deposits` (its head says the rest; write pictures to `shots/<your lane>/`). Then the real page: `python3 kit/build.py assets` and `ONLY=assets perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs p`. Give every node command a hard time limit that way.

## Rules

No new hex: colours are `C.*` and `S.c(...)` in 3D, `f.c(...)` names in the flat. `createElement` and `textContent` only, never `innerHTML`; no library but three.js as the kit loads it; no network; no `TABLE[key](...)` calls (use a Map or a switch); never the text `</script`. Plain British English, no em dashes. Never open Arun's own app or ports 443, 5173, 8443, 8787; never read `.local/`; no git writes; start no server that stays up; leave nothing running. Write only the files your prompt names. `kit/places.md` holds.

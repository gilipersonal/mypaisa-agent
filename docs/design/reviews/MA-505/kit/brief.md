# A debt's own page, more beautiful and more alive (MA-505)

Three options are drawn at the same time. Each is the **twin of one of the three designs for an asset's page** (MA-501: 1a The climb, 1b The island through time, 1c Cut open): one language for both, so that a mortgage and the home it bought feel like two sides of one place. Arun picks one language. Yours is in your prompt.

## What Arun asked

- 30 Dec 2026: "The asset details, **debt details need to be more uh, beautiful and eye-catching. Think about more motion graphics and animation effects.** While doing these designs, you have to also take care of the fact that this has to be rendered equally well on iPhone, mobile UI, and progressive web app."
- What he picked for debts on 29 Dec: "a blend between **paper mountain and floating islands**, not the tickets." Build on that; do not replace it.

**Today's page** (live since 29 Dec; its design is `../MA-496/1d/mortgage.js`, `homeloan.js`, `card.js`; build it: `cd ../MA-496 && python3 kit/build.py 1d`, and look on the three devices; pictures in `../MA-501/kit/look/debt-*.png`): a paper mountain true to what is owed, the thing it bought on a 3D island chained to the month it ends, a walker with a lantern under the finger, one full-colour card, a strip of facts, events, details, files. It is good. What is missing: it is flat paper seen from one side; the same few moves each time; and a loan with little on record gets a still picture with nothing to touch.

## The four pages you draw (`kit/records.json`, the only source of figures)

| Page | Record | Why it is here |
| --- | --- | --- |
| `mortgage` | everything on record: 66 payments made, 227 to come, an overpayment, a fixed rate that ends, the first plan beside it | the richest |
| `open` | a personal loan with **one balance, four months old, and nothing else** | **most real debts are like this, so it matters most.** It must be as beautiful as the others, answer the finger, claim nothing, and make adding what is missing (payment, rate, end) the natural next thing, in the chat |
| `card` | a credit card, paid in full | no end, a new statement each month |
| `clear` | a car loan paid off six months ago, its 25 balances on record | the happy one: it should feel like that |

Every fact and control of today's page stays, on the page or one press away: value and its other currency, chips, stats with their pencils, events and all payments in a pop-up that scrolls, details on record and not, files, notes, Update, Ask, Look inside (what each payment was made of), Hide amounts, the way back to Debts.

## Where you work

Folder `docs/design/reviews/MA-505/`. Write only `dN.css`, `dN.js` and `dN/*`; never edit `kit/` or another round's folder; no git writes; never open Arun's own app or ports 443, 5173, 8443, 8787; never read `.local/`; leave nothing running. `python3 kit/build.py d1 [page]`; `ONLY=mortgage perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs d1 d1/steps-mortgage.json` (the steps are described in its head; `shot` and `contrast` DURING the moves; pictures in `shots/d1/`).

Ready to use through `dN/parts.json`, never to edit (copy one into your folder to change it): `../MA-496/1d.css|js` (`window.D`: words, amounts and hiding, icons, chips, stats, events, details, pencils, calendar leaves, sliders, pop-ups, labels: read its head comment), `../MA-496/1d/ridge.css|js` (`Ridge`, the paper range), `../MA-496/1d/sky.js`, `../MA-496/1d/things.js`, `../MA-496/1d/plastic.js` (`Isle`), `../MA-497/kit/sheet.css|js` (`Sheet`), `../MA-497/3a/stuff.js`, `land.js`, and the new pictures `../MA-503/kit/place.js`, `kit/things.js`, `kit/pen.js`, `kit/types.js`, `things/homes.js`, `things/debts.js`, which other lanes are drawing while you work (`../MA-503/kit/brief.md`: a mortgage is the very home it bought with the lender's tag on its key; `Things.isle(S, 'mortgage')`, `Flat.draw('bnpl', { size: 48 })`; until a type is there, use `Models.debt` of `1d/things.js` and never wait). The twin you draw from: `../MA-501/1a*`, `1b*`, `1c*` (code, `lanes.md`, pictures in `../MA-501/shots/`). Other designers are finishing those files at the same time: read them, copy from them, never edit them.

## The rules

`../MA-501/kit/brief.md`'s twelve rules hold here word for word (true; one world; what you press becomes what opens; one rule for the hand; easily viewable; compact and full; every movement answers a touch; low brightness; everyone; Hide amounts; words; js), with "debt" for "asset", and `../MA-496/kit/blend.md` for what 1d promised, `../MA-496/kit/steer.md`, `../MA-496/kit/apple.md`, and **`../MA-503/kit/places.md`**, which is half of what he asked. What a debt's own terms fix (its schedule) may be drawn ahead, and looks different from what has happened. Warm and calm: what is owed is never a threat, never a joke; the end is good news.

**More movement means:** one signature arrival that tells the story (up to 900 ms); one moment he would show a friend on **every** page, `open` included; the picture answers the finger on every part of it, on the same frame, with depth and light; what is pressed on Debts becomes the page that opens. Never movement at rest, never a loop.

Load the skill `impeccable:impeccable` (Operate mode) and `threejs-animation`, `svg-animation`, `animation-principles` or `60fps-animation` as they help; these rules win over any skill.

**Done means:** all four pages build, the check says `clean` for each, `places.md` holds or you say plainly where not, and you have looked at the pictures yourself: would he stop and show this to someone?

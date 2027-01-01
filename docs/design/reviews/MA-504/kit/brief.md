# Home gets a look of its own (MA-504)

Three ideas are drawn at the same time; Arun then picks one. Make yours the best version of its own idea, not a safe middle one. Your idea and your files are in your prompt.

## What Arun asked (30 Dec 2026)

"The motion graphics and animation effects on the home page and asset page look more or less same, especially the pictures. **I need the home page to have something little different. It will show the overall view of the app. Obviously, I want to see the owned and the total and the debts that I have, like we saw that in** [his earlier app]**, but a little different from the assets.** Assets, whatever it is, keep it the same." And of everything in this round: "**beautiful and eye-catching. Think about more motion graphics and animation effects** ... rendered equally well on iPhone, mobile UI, and progressive web app."

**Why Home and Assets look alike:** both draw the same five islands, things, sky, arrival and turning (`../MA-497/3a`, pictures in `../MA-501/kit/look/isle-*.png`; build it: `cd ../MA-497 && python3 kit/build.py 3a home`, and look). Both break wealth down by kind, so Home tells him nothing that Assets does not.

**Taken, so not for Home:** a ring of floating islands, lighthouses, terraces (Assets); paper mountains, a walker, islands on chains, boats and the sea (Debts).

**What his earlier app's home did well.** A true overall view: on a laptop the first screen held five cards, and nearly every card was the door to one page. The card he points at is one sum at a glance, in two halves: **total wealth** the largest figure on the page, another currency under it, then three small ones (liquid today, at maturity, still locked); and beside it, one button that opens Debts: **what is owed**, with a minus, next to **net worth** at the same size, **one line of all borrowing falling to nothing**, and at its foot the share that is borrowed and the month it is clear. Figures short enough to read at a glance. What he would not want back: one shade of purple, no picture anywhere, rings (he turned circles down), charts that answer only a mouse.

## What Home must do

1. **One glance: the whole.** The total, what is ours, what is owed, and when the owing ends, in one picture that means what it shows and that no other page has. The total is the largest thing on the page and readable from the first frame.
2. **The overall view of the app.** Under or round the picture, one compact, moving card for each part with real figures, **each the door to its page**: Assets (what it is made of), Debts, what pays out next, whose it is and where, the largest. Not Budget, Projection or Activity: their data is not real yet, so leave them out and say nothing of them. As much as fits on a laptop's first screen (1440x900), and in one short scroll on a phone (under 2,000 px).
3. **Lose nothing Home carries today** (`../MA-497/3a/home.js`, and its page): other currencies a press away; ours and owed each with what changed; the **choice of month**, which drives the whole page, with the months a loan ends and the way back to today; whose and where, which repaint the picture with that part; ready to spend, still to come, at maturity; what pays out, as calendar leaves he can turn over, and the money that flies to the total; the largest; every loan, in a sheet; the way to Assets, which has no tab on a phone; Hide amounts.
4. **Answer the finger.** One signature arrival (up to 900 ms) that builds the sum in the order it is read. One moment he would show a friend: dragging through the months. Every card moves in its own way when touched, and what is pressed grows into what opens. At rest nothing moves. Nothing loops.

## Where you work

Folder `docs/design/reviews/MA-504/`. Write only the files your prompt names; never edit `kit/` or another round's folder; no git writes; never open Arun's own app or ports 443, 5173, 8443, 8787; never read `.local/`; leave nothing running.

- `K.all.home`, `K.all.assets`, `K.all.debts` are the three documents exactly as the server sends them (`../MA-497/kit/docs/*.json`) and **the only source of figures, names, dates, shares and sentences**. Read them before you draw: `page.total`, `page.months` (227 of them, each with owed, net, shares and changes), `page.loans`, `page.payouts`, `page.picks` (the same page for one person, country or kind), `page.line`. You may add two figures or take one from another, and say so in the report.
- `python3 kit/build.py h1` builds `desk` (1440x900, the content 1116 px wide), `phone` (390x844) and `iphone` (402x874, inside its bars). One markup for all three.
- Ready to use, never to edit, by `hN/parts.json`: `../MA-497/kit/sheet.css|js` (`Sheet`: the standing sheet on a phone and the one over it), `../MA-497/3a/stuff.js` (colours, solids and the one light), `../MA-497/3a/land.js` (rock, stone, chain, homes), `../MA-496/1d/things.js`, `../MA-503/kit/place.js`, `../MA-503/kit/things.js`, `../MA-503/kit/pen.js`, `../MA-503/kit/types.js` and `../MA-503/things/*.js`: **the new, relevant pictures of every kind of record**, drawn by other lanes while you work (read `../MA-503/kit/brief.md`; `Flat.draw(type, { size })` for a small one, `Things.isle(S, type)` for a 3D one; until a type has its picture, draw a plain rounded tile in its tone and never wait). Copy what you want from `../MA-497/3a.js` (words, figures, hidden amounts, lit figures) or `../MA-496/1d.js` into your own file. Three.js loads from `../../MA-497/kit/vendor/three.module.min.js` relative to your view, only when your picture needs it.
- `perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs h1 h1/steps.json` checks the three devices, light and dark: errors, width, contrast at full and 25% brightness, targets, blank blocks, the longest frame; pictures go to `shots/h1/`. Steps play your main moves with `shot` and `contrast` DURING them (its head comment). Look at every picture with your own eyes.

## The rules

`../MA-497/kit/brief.md`'s fourteen rules hold, but for its rule 1's stone: here you choose how what is owed looks, as long as it is never red and never mistaken for a pension. Also `../MA-496/kit/steer.md` (lively like Monzo, moving like a motion designer made it), `../MA-496/kit/apple.md`, and **`../MA-503/kit/places.md`**, which is half of what he asked. In short: true from zero; large saturated fields; one figure leads each card, its label close to it; nothing under 14 px on a phone (figures 17), 13 on a laptop (15); at most five labels on a picture, each on its own solid plate; 44 px targets; transform, opacity, clip-path, dash offset and the 3D canvas only; a new tap interrupts cleanly; `#calm`, `#flat` and Hide amounts are whole pages; plain British English, no em dashes, no instructions longer than a few words; tokens with `color-mix()`, no new hex; `createElement` and `textContent`, never `innerHTML`; no `TABLE[key](...)`; never the text `</script`.

He dislikes: circles and bubbles standing for money; blank space; label and figure far apart; long lists on the page; the same thing said twice; anything that shows everything at once with no context.

Load the skill `impeccable:impeccable` (Operate mode) and `threejs-animation`, `low-poly`, `svg-animation`, `micro-interaction` or `animation-principles` as they help; these rules win over any skill.

**Done means:** the page builds on the three devices, the check says `clean`, `places.md` holds or you say plainly where not, and you have looked at the pictures: would he stop and show this to someone? And beside today's Assets, does it plainly belong to the same app and plainly look different?

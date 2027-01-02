# An asset's own page, drawn as the debt page was (MA-501)

Three options are drawn at the same time, by different designers; the owner, Arun, then picks one. Make yours the best version of its own idea, not a safe middle one. Your idea, your files and your contract are in your prompt.

## What Arun asked (29 Dec 2026)

"I want you to work on **the asset details page. Make it illustrative with motion graphics and animations like you did for the debt details page.**"

What he has picked and loves, in this order. **Look at each before you draw** (`kit/look/*.png`, and build them to try them: `cd ../MA-496 && python3 kit/build.py 1d`, `cd ../MA-497 && python3 kit/build.py 3a`):

1. **The debt's own page** (`debt-the-mortgage-*.png`; code `../MA-496/1d/mortgage.js`): a paper mountain, true to the figures, a small 3D house on an island chained to the month the loan ends, a walker with a lantern under your finger, one full-colour card that tells the month, a strip of the facts, then events, details, files. Its bar is yours to beat.
2. **Assets as turning islands** (`isle-assets-*.png`; code `../MA-497/3a/`): one island for each kind; a press goes nearer to one record. **That record's thing is what grows into this page.** Same world, same light, same thing.
3. **An asset's page today** (`today-home-*.png`): flat drawings on a white card. True and complete, but from another world than 1 and 2. This is what you replace. Lose none of its facts.

He has also said: "extremely illustrative and interactive"; "Apple's human interface guidelines"; "accessible and easily viewable"; "the sheets that come out from the bottom are really cool"; "Monzo like, colourful"; "surreal". He dislikes: tickets; circles or bubbles standing for money; blank space; rows whose label and figure sit far apart; long lists on the page; anything that shows everything at once with no context.

`kit/apple.md` (Apple's guidelines, one page) and `../MA-496/kit/steer.md` (lively like Monzo, moving like a motion designer made it) hold here whole.

## The four pages you draw

| Page | Record | Why it is here |
| --- | --- | --- |
| `home` | a home, bought, valued twice, with a mortgage on it | three dated values; a part that is owed; a What if |
| `deposit` | a three-year deposit, interest added each quarter | its whole future is fixed by its own terms: nine more dates, each with its amount, to a known last day |
| `account` | an investment account: 43 payments in, 16 balances, a yearly return with its working, four holdings inside | long and rich: money put in against what it became |
| `savings` | a savings account with **one** figure on record, eight months old | thin: no history, no future. Most real records are like this. It must be as beautiful as the others and claim nothing |

After the pick the other eleven kinds are drawn from it (`flat` being built, `plot`, `mis` paying out monthly, `policy`, `ppf`, `matured`, `shares`, `fund`, `bare`, `pension`, another deposit), so your idea must plainly reach them. `kit/records.json` has all fifteen; say in your report how each would look, one line each.

## Where you work

Folder: `docs/design/reviews/MA-501/` of the checkout you are given. Write only the files your prompt names. Never edit `kit/` or another option's files: if one needs a fix, say so in your report and work round it. Never commit, push or run git writes. Never open the owner's own app or anything on ports 5173, 8443 or 8787; never read `.local/`; start no server that stays up; leave nothing running.

- `kit/records.json`: every made-up figure and **the only source of figures**. Each record has MA-489's form at its top and, for `account` and `pension`, `app`: the document the app draws today (its curve, returns, payments, what is inside). You may add two figures or take one from another, and must name it in the report.
- `python3 kit/build.py <option> [page ...]` puts your markup in the app's real page: `desk` (1440x900; the content is 1116 px wide), `phone` (390x844, a browser) and `iphone` (402x874, inside the iPhone's own bars). `<option>/<page>.html` is what goes inside the record's card, `<article id="rec">`. The same markup serves all three.
- `<option>/parts.json` lists the shared parts to load, in order. Ready to use, never to edit (copy one into your folder if you must change it): `../MA-496/1d.css`, `../MA-496/1d.js` (`window.D`: words, amounts and hiding, icons, chips, stats, events, details, pencils, calendar leaves, sliders, pop-ups, labels on a picture: read its head comment), `../MA-497/kit/sheet.css|js` (`Sheet`: the standing sheet and the one over it), `../MA-497/3a/stuff.js` (light and materials), `land.js`, `kept.js`, `grown.js` (`Models.isle`, `.property`, `.deposits`, `.pensions`, `.investments`, `.cash`: call each with one record), `../MA-496/1d/things.js` (`Models.debt`: a home of each sort on its own island), `../MA-496/1d/plastic.js` (`Isle`: a model as a live canvas or a still picture, with the flat drawing where there is no 3D), `../MA-496/1d/ridge.js|css` (`Ridge`: the paper range), `../MA-496/1d/sky.js` (`Sky`: islands and chains over it), and `kit/facts.css`, `kit/facts.js` (below).
- `node kit/model.cjs <model> out.png '<json options>'` pictures a model by day and night from four sides; `EXTRA=MA-501/1b/thing.js` adds your own file.
- `ONLY=home perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs <option> <option>/steps-home.json` checks one page on the three devices, light and dark, and takes pictures in `shots/<option>/`. Its steps play your main moves, with `shot` and `contrast` DURING the motion and after it. Look at the pictures with your own eyes; the check cannot see ugliness.

## The facts round the picture: `Facts` (one lane writes `kit/facts.js|css`, for all three options)

So that three designers do not write the same lists three times. Until it is there, stand in for it with a plain box; it lands while you draw the picture. It changes nothing about how you lay the page out: you place its nodes.

```
var F = Facts(K.data)          every kind of record, all fifteen
F.story  { kind, tone, first, now, end, stops: [{ id, iso, m, title, day, say, n, note, done, kind }], parts: [{ id, say, tone, owed, v: [one per stop] }], shape: 'dated' | 'fixed' | 'one' }
         m a month as a whole number (D.month); end null when the record has none; done false for a day to come; parts are what the value is made of, from the ground up
F.at(id)            the sentence, the figure and the pairs for a stop: { name, say, note, line, pairs: [[label, amount, tone, owed]] }
F.lead()            node: whose and what, the title, the figure (F.figure rolls), its second currency, the day it is from, chips, the two tags, each owner's part
F.strip()           node: the facts as a strip in the record's own colour, as on the debt page; F.light('key key') rings the ones the picture is telling; F.on('press', (key) => ...)
F.events(few)       node: the last few and "All of them" in the pop-up that scrolls, by year; pressing one says its id by F.on('stop', ...)
F.history()         node or null: payments, balances, payouts or premiums, a few rows and the rest in the pop-up
F.inside()          node or null: what is inside an account or a fund, with its shares
F.returns()         node or null: the yearly return and "How it is worked out" (the working opens over the page, as today)
F.whatif(go)        node or null: a slider over the record's own stops; go(stop | null) so that the picture answers
F.notes() F.details() F.files()   nodes: notes; key details with a pencil on each that can be corrected and the ones not on record behind one press; files
F.actions()         node: Update (it opens the chat), Ask
F.redraw            called for you when amounts are hidden or the width changes
```

## The rules

1. **True.** The dream is in the drawing, never in the figures. Every height, share, place on a line and date is a figure in the record, from zero, and one short line says how to read it. Never a projection, a growth rate or a date that is not in the record; between two values on record nothing is known, and the drawing must not claim it (a straight join or a step, said so). What the record's own terms fix (a deposit's dates) may be drawn ahead, and looks different from what has happened. What is not known says so in words.
2. **One world with Assets and Debts:** the thing is the thing of 3a, matt and faceted, in 3a's light; paper is 1d's paper. Colour by kind as in 3a (`U.tone(kind)` in `../MA-497/3a.js`), from the tokens with `color-mix()`; no new hex. Red and green stay for what fell and rose.
3. **What you press becomes what opens.** The page arrives from Assets: the island is large in the middle for a moment, then takes its place while the rest builds round it, up to 900 ms, once; under it the figure is already readable. The way back does the reverse.
4. **One rule for the hand, everywhere: swipe goes to the next one, a press goes nearer, back goes away.** Say what "next" is on this page. Every one of these also works with a button, with the arrow keys and with a slider that says its value.
5. **Easily viewable.** On a phone: figures 17 px or more, names 16, notes 14, nothing under 14. On a laptop: 15 and 13. At most five labels on the picture at once, each on its own solid plate, clear of each other. The value is the largest thing on the page. 44 px for everything pressable.
6. **Compact and full.** Laptop: the picture, the figure and the strip inside the first 900 px screen; the card under about 1,250 px in all; no blank block over 8% of it. Phone: the picture on top, a standing sheet from the bottom with three heights whose first line says the name and the figure; a press for more brings one sheet over it; never a third.
7. **Every movement answers a touch, or shows something true once as the page arrives.** Nothing loops. A tap answers inside 100 ms; routine moves 180 to 350 ms, one main moment up to 900 ms; a new tap interrupts cleanly. Transform, opacity, clip-path, dash offset and the 3D canvas only; 60 frames a second; the canvas draws only when something moves.
8. **Low brightness:** text at least 4.5:1, and 3:1 with the screen at 25%; large figures 3:1 and 2.4:1; a line or an edge that carries meaning 3:1, and 1.8:1 at 25%, during motion too. Never text over a busy drawing. Colour is never the only sign. `--mp-ink-3` is not for reading.
9. **Everyone:** real buttons and headings in reading order before the picture, which is `aria-hidden` with its sentence beside it; Esc closes; focus moves in and back; a visible focus ring. `#calm` (Reduce Motion) lands everything at once with the same information. `#flat` (no 3D) is whole and handsome too. Works from 320 px.
10. **Hide amounts** (the button in the head, `D.hide`): no length, share, count or height gives an amount away; dates stay. Say how yours behaves.
11. **Words:** plain British English, short, warm, no em dashes, no jargon the page does not explain. No instructions longer than a few words.
12. In your js: `createElement`, `createElementNS` and `textContent`, never `innerHTML` from data, an attribute or the hash; no library but three.js as the kit loads it; no network; never the text `</script`; no `.replace` that strips tags or comments, no `new RegExp` from input. Charming and grown-up: no emoji, confetti, cartoon faces, coins, piggy banks or glossy 3D.

## How to work

Load the skill `impeccable:impeccable` (Operate mode), and `threejs-animation`, `low-poly`, `svg-animation`, `animation-principles` or `60fps-animation` as they help; these rules win over any skill. Decide the construction first: what each part is drawn from, on all four pages. Build `home` until it is beautiful, then the others. Look at your own pictures (three devices, light and dark, at rest, mid-move, settled) and ask: would he stop and show this to someone? Is every shape drawn with care? Fix in batches; stop after a fourth look. Give every node command a hard time limit (`perl -e 'alarm shift; exec @ARGV' 280 node ...`); other designers use the same machine.

**Done means:** all four pages build, the check says `clean` for each, rules 5 and 6 hold or you say plainly where not, and you have looked at the pictures yourself.

## Report back (under 450 words)

1. In two plain sentences a non-designer would understand: what the page is like, and what happens when you touch it. 2. Best at, and gives up, a line each. 3. Each page: height and biggest blank block on the laptop. 4. What to press to show it off, in order, for each page (with the css selector). 5. What the server must send that `records.json` shows it does not today. 6. The other eleven kinds, a line each. 7. Hide amounts, `#calm`, `#flat`. 8. Anything not finished or not verified.

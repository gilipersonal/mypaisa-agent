# 1d, The range and the islands: the blend of 1a and 1b (MA-496, second round)

Read `kit/brief.md` and `kit/steer.md` first: their rules hold here whole (colour with meaning, true lengths, low brightness, Hide amounts, words, performance). This page says what is new and wins where they differ. `../MA-497/kit/blend.md` is the same step for
Home and Assets (3a, The turning islands): **the two must feel like one app**, one sky, one light, one rule for the hand, one kind of sheet.

## What Arun said, 29 Dec 2026, after trying the live designs

"Okay, for debts, I need **a blend between paper mountain and floating islands**, not the tickets. Tickets doesn't look good."

And the day before, of Home and Assets: "[Do] the designs carefully and make them **aesthetically really beautiful**. For iPhone, **the sheets that come out from the bottom are really cool. They should be implemented**. The UI should be **accessible and easily viewable** ... **I like the way how things can be moved around as a carousel.**"

There is no Tickets look any more and no switch between looks. This is one design.

## The idea: walk down the mountain to the things you will own

**1a's paper range is the land: it is the true graph of what is owed. 1b's islands float in the sky above it: each is the thing a loan bought, held down by a chain.** They are one picture, because the chain ties the two together: it runs from an island down to the little flag on the ground at the month its loan ends.

- **The range** falls from today, high at the left, to the sea at the right, where a big sun goes down at "Debt-free Oct 2045". Its height at a month is what is still owed after that month; each loan is one sheet of coloured paper in it. It is drawn from the figures, from zero, and stays paper: cut edges, soft shade between sheets, snow, pines.
- **The islands** are real 3D, matt and faceted, in 3a's light (`../MA-497/3a/stuff.js`): a house for the mortgage, two flats, one still in its scaffolding, two cars, a front door and a letter for the personal loans (a record does not say what a personal loan bought, so neither do we), a phone. The shape comes from the kind and the place in the list, never from a name. **All the same size: they say what a loan is, never how much.** How much is only ever said by the paper and by the figure.
- **Walk.** The little walker with the lantern goes along the ridge under your finger, month by month; the total goes down with the ridge. **When they pass the month a loan ends, its chain lets go, its sheet of paper folds flat, and its island rises free**, turning once, lit. Walk back and it is caught again. This is the moment to show a friend.
- **On a loan's own page** the same picture is drawn for that one loan: its own mountain, and its island, large, waiting over the far low end in front of the sun. The path leads down to it. At the end the chain drops, and it is yours.

The picture has a shape that works on every screen: **the mountain is high at the left, the sky is free at the right**, and that is where the island in front stands.

**One rule for the hand, everywhere, as in 3a: swipe goes to the next one, a press goes nearer, back goes away.**

| Level | What you see | Swipe the sky | Press | Drag the ridge |
| --- | --- | --- | --- | --- |
| All debts | the whole range; the islands in a row in the sky, in the order they end, one in front | the next loan to end comes to the front and **the walker walks to its last month** | nearer, to that loan | any month |
| One loan (still on the Debts page) | the others stand back; its sheet is lifted out of the range as its own mountain, drawn larger and said to be ("8 times larger than in the range") | the next loan | its page | any month of it |
| Its page | its own mountain and its island | nothing | a flag, a payment, a notch says what it was | any month |

"Next free" is the button for the same swipe. Arrow keys, two buttons, a slider with a spoken value: every one of these is possible without a swipe, and without seeing the picture.

## The sheets, the picker, the cards

`../MA-497/kit/sheet.js` and `sheet.css` make every sheet (read their head comments; use them as they are, never edit them). On a phone the picture is on top and **a standing sheet** is at the bottom with three heights; its first line says which loan is in front, what is left of it and when it ends; swiping its head turns to the next loan too. A press that asks for more brings **a second sheet**; never a third. On a laptop
the standing sheet is a card at the right of the picture and the second one a panel or a window.

- **The picker**: the islands small, side by side, with a name and what is owed, the front one marked: the carousel's tabs, as in 3a.
- **Under the picture**, in this order: *Every loan* (full-colour cards in the kind's colour, each with its island and **its own mountain, all to one scale**, so that they can be compared; a few, the rest in the scrolling sheet), *Coming up* (calendar leaves), *Whose* (each person's own small range), *Harbour card*. Nothing said twice. No blank holes.
- **The card** looks like a card, on water: 1a's wave, as high as the statement, 1b's harbour. It is not a loan and has no end: on the Debts page it lies in the sea beside the shore, on its own small raft, never on the range.

## Easily viewable

On a phone: figures 17 px or more, names 16, notes 14, nothing under 14. On a laptop: 15 and 13. One thing said at a time; at most five labels on the picture at once (the walker's month, the front island's name and month, the sun's date, two years), each clear of the others and of what it names, and never over a busy ground: a label on the
picture has its own solid plate. The total is the largest thing on the page. Everything pressable is 44 px and looks pressable. Contrast as `brief.md` says, on every ground the text can meet, dawn, dusk and night included.

## Beautiful

The bar is `shots/1a/*.png` and `shots/1b/*.png` together with `../MA-497/kit/look.png` and what 3a has become (`python3 kit/build.py 3a` there, then look). 1a's paper is loved: keep its layers, its big sun, its mist, its snow. Take from 1b the charm of the things, the chain and the letting go, and leave its grey stones behind: the paper has taken their place. Then go beyond
both: air between far and near, the sky's colour changing with the walk (noon today, gold at the end; at night a moon, lit windows, a lantern that lights the paper round it), the islands' soft shadows on the paper below them, one gull. Big calm shapes, nothing fussy. If a thing is not beautiful, make it simpler.

**Two worlds, one light.** The sun stands low at the right in the paper; the islands must be lit from there too (warm on the right, blue shade on the left, warmer as the walk goes on). The paper is flat and the islands are solid, and that contrast is the look: do not fake paper on the islands nor depth in the paper.

## The parts (nobody edits another's)

| File | Holds |
| --- | --- |
| `1d/things.js` | the models: `Models.debt(S, { what, tone })` |
| `1d/plastic.js` | `Isle`: turns a model into a picture or a live little canvas; the flat drawing where there is no 3D |
| `1d/sky.js` | `Sky(o)`: the row of islands, the hand, the chains, the letting go |
| `1d/ridge.js`, `1d/ridge.css` | `Ridge(o)`: the paper range, sun, sea, sky, walker, flags, folding, and small ranges for cards |
| `1d.js`, `1d.css` | what all pages share: words, icons, figures, the picker, stats, events, details, calendar leaves, chips, Hide amounts (start from the best of `1a.js` and `1b.js`) |
| `1d/debts.*`, `1d/mortgage.*`, `1d/homeloan.*`, `1d/card.*` | the pages |
| `1d/stub.js` | stand-ins for `Ridge`, `Sky` and `Isle` until the real ones are there. They step aside by themselves |

`1d/parts.json` is the load order; a part that is not there yet is left out. `window.Models`, `window.Isle`, `window.Ridge`, `window.Sky`, `window.D` (all of `1d.js`). Build with `python3 kit/build.py 1d [page]`, check with `node kit/check.cjs 1d 1d-steps-<page>.json` (each page's lane owns its steps file), picture a model with `node kit/model.cjs debt out.png '{"what":"car","tone":"c4"}'`.

(The browser already has a `Range` of its own; ours is `Ridge`.)

Months are whole numbers everywhere: `year * 12 + month - 1` (`D.month('2030-01')`, `D.sayMonth(m)`).

### `Models.debt(S, { what, tone, r })` -> `{ node, top, hook }`

`what`: `house`, `flats`, `frame` (being built), `tower`, `car`, `van` (the second car: a different body), `door`, `letter`, `phone`, `raft` (the credit card standing on its small raft with a mooring post), `parcel` (any other). Each stands on its own small island about `r` = 3 across (`Models.isle`, so the rock is the same rock as in 3a), except the raft. The homes come from `Models.property` with one record.
The front faces +z, y is up. `top` is the height of the thing, `hook` the point under the island where its chain is fixed. Under 3,500 triangles each, at most 6 meshes. Beautiful from every side, told at 48 px by its outline alone.

### `Isle`

- `Isle.live({ what, tone, night, size })` -> `{ node, turn(angle), sun(hour), night(on), px(size), hook: {x, y}, free() }`: `node` is a canvas (or, with no 3D or `K.flat()`, an svg from 1b's drawings) exactly `size` px square, transparent, the island in its middle. It draws only when told. All of them share ONE renderer (draw off screen, copy with `drawImage`), at most twice the pixels.
- `Isle.picture(what, tone, size)` -> a node with the same thing, still: for the picker, cards, rows. Kept and shared by (what, tone, night, size).
- `Isle.ready` a promise; before it, a soft disc in the tone stands in the same box so that nothing jumps. If 3D fails or the graphics are lost, the flat drawing takes over in the same box.

### `Ridge(o)`: `o = { host, height, t, sheets, now, near, ghost, marks, end, hidden, night, calm, pad, walker }`

- `t` the months, `sheets: [{ id, tone, nth, v }]` from the ground up, `v` in pounds, one for each `t`. `near: { t, share }` gives the months up to `t` that share of the width (and the page says that the later years are drawn closer). `now` is today; months before it are the walked part. `ghost: { t, v, say }` a dashed ridge behind (a first plan; a sum not drawn yet). `marks: [{ t, id, kind: 'end' | 'flag' | 'lamp' | 'notch', tone, say }]`. `walker: false` for a still one. `pad` `{ top, right, bottom, left }`.
- Gives `r`: `r.t`, `r.go(month, ms)`, `r.x(month)`, `r.y(month)` (the ridge there, px in the host), `r.foot(id)` `{x, y}` (the ground under a mark), `r.fold(id, on, ms)`, `r.lift(id | null, ms)` (its sheet becomes its own mountain, the rest stand back; `r.lifted.times` is how many times larger), `r.hide(on)` (all heights equal steps, no lengths left), `r.dark(on)`, `r.fit()`, `r.free()`, `r.on('move' | 'let' | 'mark' | 'frame', f)`.
- The drag is inside: one finger along the ridge or the ground, one to one, settling on a month; `touch-action: pan-y`; under 8 px it is a press. The sky above the ridge is left to `Sky`.
- Folding and lifting move by transform alone, worked out as in 1a (`P.land`: `fits`, `pose`, `moveSheets`), so that nothing ever parts from what it lies on.
- `Ridge.small({ sheets, t, width, height, most, sun })` -> a still svg to a given scale (`most` pounds = its full height), for cards and rows.

### `Sky(o)`: `o = { host, ridge, isles, front, size, calm, night, pad }`

- `isles: [{ id, what, tone, name, say, end }]` in the order they end (`end` a month, or null: no chain, it stands furthest right and says "no end date on record"). Lies over the range, in the same host.
- Gives `s`: `s.front`, `s.go(id | +1 | -1, { ms })`, `s.near(id | null, ms)`, `s.free(id, on, ms)`, `s.at(id)` `{x, y, r, front}`, `s.fit()`, `s.free_all()` (takes it away), `s.on('front' | 'press' | 'slide' | 'frame', f)`.
- One in front, large, and on a phone a neighbour looking in at each side; on a laptop five to seven, smaller and paler with distance, on a gentle arc. They keep an even distance from each other whatever the months, and **the chain leans** to its flag, as a balloon's string does. The front one's chain is bright and whole; the others' are thin.
- Sideways drag moves the row with the finger one to one, throws with its speed, settles with a soft spring; the front island turns a little as it comes, and once when it is freed.
- A chain carries no number and nobody may say it does.

### Page rules

`debts.*` owns which loan is in front and which month it is, and passes it between the two: `Sky` says `front` -> `Ridge.go(end)`; `Ridge` says `move` past an end -> `Sky.free(id, true)`. No loop: only the hand's own mover speaks.

A page is whole with none of its scripts' graphics: figures, names and dates are real text in the page, in reading order, before any picture.

### States every page has

Light, dark, `#calm`, `#flat`, Hide amounts (no height, share or length gives an amount away), 2, 25 and no debts (`#few`, `#many`, `#none`), a loan with only an end date, a loan with no end date, 320 px to 1,440 px.

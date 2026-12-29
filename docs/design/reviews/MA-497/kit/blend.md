# 3a, The turning islands: the blend of 2a and 2b (MA-497, second round)

Read `kit/brief.md` first: its rules hold here whole (colour with meaning, true sizes, low brightness, hide amounts, words, performance). This page says what is new and wins where they differ.

## What Arun said, 28 Dec 2026, after trying the four live designs

"For home and assets, I need a **blend of 2A and 2B**." And: "[Do] the designs carefully and make them **aesthetically really beautiful**. For iPhone, **the sheets that come out from the bottom are really cool. They should be implemented**. The UI should be
**accessible and easily viewable**. Use all your skills to better the UI and create a blend of 2A and 2B. **I like the way how things can be moved around as a carousel.** At the same time, the other aesthetics should be taken care of."

## The idea

**2a's world, in 2b's real depth.** Five islands float in one sky, each a place with its own things on it, drawn with 2a's charm: cream walls, roofs and trees in the kind's colour, faceted rock, stones on chains. They stand on a ring, in real 3D, and **the ring turns under your
finger like a carousel**: the next island comes round to the front, lit by the same sun, and you see round its side as it comes.

**One rule for the hand, at every level: swipe goes to the next one, a press goes nearer, back goes away.**

| Level | What you see | Swipe | Press |
| --- | --- | --- | --- |
| The ring (Home) | all five islands, their stones, the sun on its way | the next island comes to the front | nearer, to that island |
| An island (Assets) | one island fills the sky, its records standing on it; the others wait small, behind | the next island | nearer, to that thing |
| A thing | one home, lighthouse, tree, jar or boat, its island turned so that it is in front | the next thing on this island | its page (not in this round) |

- **The sun is the light.** On Home, sliding the months moves the sun along its arc (2a), and the light and shadows go with it. Stones shrink and go as each loan ends, and Property rides higher.
- **A picker** goes with the ring everywhere: the five islands small, flat, side by side on one line **in one plane and to one scale** (2a's strip), with name and amount, the front one marked. They are the carousel's tabs, and the honest comparison of size that depth cannot give.
- **Night** is its own picture: moon on the arc, lamps and windows lit, deep blue islands with lit edges.

## The sheets

On an iPhone and in a phone's browser the picture is on top and **a sheet stands at the bottom, over it, as in Apple's Maps**; it is where the words and figures are. `kit/sheet.js` makes every sheet on both looks.
- The standing sheet has three heights: low (its first line, always readable), half, and full. It follows the finger, settles with a spring, and its first line says what is in front; **swiping its head sideways turns the ring too**. At full height the scroll takes over; pulling down from the
  top of the scroll brings it down again. The picture moves up a little and dims slightly as the sheet rises, and its camera re-centres in what is left (`pad`).
- A press that asks for more (a thing, a loan, a payout, all 30 investments, a filter) brings **a second sheet from the bottom**, over the first: a grabber, a title, a close button; it goes by a pull, the button, Esc or a press outside. Never a third.
- Every sheet has a real button for each height (44 px, named), works from a keyboard, holds focus only when it is over the page, returns it after, is told to a screen reader, keeps clear of the tab bar and the home bar, and under `#calm` is simply there.
- **On a laptop the same content is a card at the right of the picture**, and the second sheet a panel in its place or a window over it.

## Easily viewable

On a phone: figures 17 px or more, names 16, notes 14, nothing under 14. On a laptop: 15 and 13. One thing said at a time; at most five labels on the picture at once, each clear of the others and of what it names. The total is the largest thing on the page. Everything pressable is 44 px and looks pressable. Contrast as
`brief.md`, rule 6, on every ground the text can meet, the sky at every hour included.

## Beautiful

`kit/look.png` is the look: matt, faceted, warm, one low sun, soft shadows. Go far beyond it in form: silhouettes that charm from every side, small true details (a porch light, a mailbox, a crane, a gull-white lighthouse gallery, a jetty), big calm shapes, nothing fussy, no two things alike by accident. The sky has depth: a
long gradient that changes with the hour, two or three layers of paper clouds, far hills in haze. Pictures of 2a (`shots/2a/`) are the bar: the 3D must be **at least as lovely as the drawing**. If a thing is not beautiful, make it simpler.

## The parts (nobody edits another's)

| File | Holds |
| --- | --- |
| `3a/stuff.js` | the colours, the shape builder and the light; `kit/model.cjs <name> <png> ['{json}']` pictures one model from four sides, day and night, in about 5 s (needs the Mac's own graphics, already set) |
| `3a/land.js` | `Models.isle`, `Models.stone`, `Models.chain`, `Models.property` |
| `3a/kept.js` | `Models.pensions`, `Models.cash` |
| `3a/grown.js` | `Models.investments`, `Models.deposits` |
| `3a/world.js` | `World(o)`: the ring, camera, gestures, sun, sky, stones, picking, in three.js |
| `3a/flat.js` | `WorldFlat(o)`: the same contract with 2a's drawn islands in a CSS 3D carousel, for `#flat` and devices without WebGL |
| `kit/sheet.js`, `kit/sheet.css` | the sheets, for this look and for Tickets |
| `3a.js`, `3a.css` | what both pages share: words, icons, figures, the picker, the card's parts (start from the best of `2a.js` and `2b.js`) |
| `3a/home.*`, `3a/assets.*` | the two pages; `3a-steps.json` the steps for the check |

`3a/parts.json` lists the load order; a part that is not there yet is left out, and `3a/stub.js` stands in for the world until `world.js` exists. Build with `python3 kit/build.py 3a [page]`, check with `node kit/check.cjs 3a 3a-steps.json`.

### Models: `window.Models[name] = function (S, o)`

- `S` is `Stuff(THREE, night)`. Units: 1 is about a storey. y is up, the ground's top is y = 0, the front faces +z.
- `Models.isle(S, { tone, r, seed })` -> `{ node, r, spots(n), hooks }`: an island whose top covers exactly `Math.PI * r * r`; `hooks` are points under it for chains (`[x, y, z]`, the root first).
- `Models.stone(S, { w })` a block whose top covers `w * w`; `Models.chain(S, { links, pitch })` hangs from its own y = 0 down.
- `Models.property | pensions | investments | deposits | cash (S, { recs, r })` -> `{ node, things }`. `recs` is a list, largest first, of `{ id, size, ...}` with `size` from 0 to 1 (the square root of its amount against the largest, so a thing scaled by `size` covers an area true to its amount), and what the record is:
  `up` (share of it that rose, 0 to 1, or null), `down`, `built` (false while being built), `when` ('2028-04-09' or null), `full` (how far through its term, 0 to 1), `lock` (true while it cannot be reached), `name`. `things[id]` = `{ at: [x, y, z] (the middle of its foot), h, r, node }`, its own node so that it can be lit or lifted. The function also builds its island
  with `Models.isle` and arranges things so that the largest are never hidden from the front, small ones sit before big ones, and 1, 5, 30 or 200 records all look composed (over about 40, the smallest become one low bed that is a single mesh).
- An island with all its things: under 14,000 triangles and 12 meshes. Everything built once; nothing in a model moves by itself.

### `World(o)`: `o = { host, kinds, stones, hidden, night, calm }`

`kinds`: `[{ id, tone, label, total, recs }]` in ring order; `stones`: `[{ id, amount, on: kindId | null }]` (those with `on` hang under that island, the rest lie on the ground in front). All sizes on Home share one scale from zero: `Math.PI * r * r` of land, and `w * w` of stone, per pound; if `hidden`, all equal.
Gives back `w`: `w.front`, `w.level` (0, 1, 2), `w.thing`; `w.go(kindId | +1 | -1, { ms })`; `w.near(null | kindId | { kind, record })`; `w.month({ at: 0..1, stones: { id: amount }, lift: { kindId: 0..1 } }, ms)`; `w.part({ kindId: share } | null, ms)`; `w.light(function (recordId, kindId) { return true | false; } | null)`; `w.above(on)` (looks straight down, all five in one plane);
`w.hide(on)`; `w.pad({ top, right, bottom, left }, ms)` (what cards and sheets cover, in px; the camera composes in the rest); `w.at(id)` -> `{ x, y, seen, front }` in px of the host for a kind's, record's or stone's label; `w.fit()`; `w.free()`; `w.on(event, f)` with events `front`, `pick` (`{ kind, record, stone }`), `level`, `settle`, `frame` (after each drawn frame: place labels here), `ready` (`w.real` says whether it is 3D).
Gestures inside: a sideways drag turns the ring with the finger one to one, throws with its speed and settles on an island with a soft spring (`touch-action: pan-y`, so the page still scrolls); under 8 px of travel it is a press. Arrow keys, wheel sideways, and buttons the page provides call `go`. The camera is a long lens (about 20 degrees) so that near and far differ little.
Drawn on demand, at most twice the pixels, one frame per change, nothing at rest, paused out of sight, everything freed on leaving.

### `Sheet`

`Sheet.stand({ into, head, body, heights: ['low', 'half', 'full'], at, onheight, onswipe })` -> `{ to(height), head, body, height, cover() (px it covers now), free() }`; on a laptop (`Sheet.wide()`), a card: always open, no grabber.
`Sheet.open({ title, sub, tone, body, foot, from, onclose })` -> `{ close(), body }`: over the page, from the bottom on a phone, a window or side panel on a laptop.

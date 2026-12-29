# Home and Assets, in the world of the floating islands, with real depth (MA-497)

You draw ONE option of four. Four designers draw at the same time; the owner, Arun, then picks. Make yours the best version of its own idea, never a safe middle one.
Your idea and your files are in your prompt.

## What Arun asked (28 Dec 2026)

"Think of revolutionizing the home screen and asset screen also based on the concepts that you have used in the [Debts] screen. I like this concept. Aesthetically pleasing,
surreal looks, and 3D motion graphics, animations. You have all the necessary skills. Use them to the best and make it really good. At the same time, is to be accessible.
Come up with the best design."

- For Debts he has just picked **1b Floating islands** (`../MA-496/1b*`, pictures in `../MA-496/shots/1b/`), with a switch that turns the whole app into **1c Tickets out** (`../MA-496/1c*`,
  `shots/1c/`). Look at both first, every page, light and dark. Home and Assets must feel like more of that world, one step richer: its sky, light, ground, stone, chains, islands and night
  are the family's; you may reuse its drawings (`../MA-496/1b.js`, `1b/*.js`) and must match their care.
- **Surreal, and really in depth.** He wants to reach in and move it. Things have a near side and a far side, light from one direction, shade on the ground; layers slide past each other as you
  drag. Matt and tactile: paper, clay, stone, water, cloth. Never glossy plastic, never a stock 3D look.
- **Lively the way Monzo is,** true to Apple's guidelines: `../MA-496/kit/steer.md` holds here whole. `kit/apple.md` too.
- What he has picked before and must still find, in your own form: **slide along the months** and the whole of Home follows (MA-477); **calendar leaves** that turn over to show a payout's story
  (MA-481, MA-484 1a); **follow the money**, a pressed payout travels to what it adds to (MA-484 2a); **figures that light up** when they rise or fall (MA-492 3a, `.lit` in the css); **tags that
  behave like states of matter**: immovable, liquid, fixed term, locked in (MA-491 2a); **put in, withdrawn, rose, fell** (MA-469). Their boards are in `docs/design/app-v1/Web v6 · *`.
- What he disliked: circles or bubbles standing for money; things that look like checkboxes; blank space; the same list twice; long lists on the page (a few rows, the rest in a pop-up that
  scrolls); label and figure far apart.

## What is wrong today (look first: `kit/today/*.png`)

| Page | Laptop | Phone's browser | What is wrong |
| --- | --- | --- | --- |
| Home | 1,864 px | 3,460 px | nine loans shown three times; a 200 px hole in the navy card; a ring, five bars and a list say one thing three ways; it reads like a report |
| Assets | 2,030 px | 2,541 px | the five kinds listed twice; a 560 px hole at the left; grey bars that say little; the lovely tags are hidden until a kind is opened |

Aim for: Home under about 1,300 px on a laptop and 2,000 on a phone; Assets under about 1,350 and 1,700.

## The two pages

- **Home** answers, in this order: what do we have; how much of it is ours and how much is owed; how does that change by when; what pays out next; what is it made of, whose, and where.
- **Assets** answers: what do we own, by kind; how soon can we reach it (the tags); how did it get there (put in, withdrawn, rose, fell, not known); what needs a look; what matures next; and lets
  you find one of 87 records quickly: open a kind, filter by country, by when it matures, by tag, by owner. An asset's own page is not in this round (he picked it days ago); pressing a record may simply light it.
- Pressing a kind on Home goes into that kind on Assets, and it should feel like flying nearer, not like a new page (a link to `<option>-assets-<device>.html#…`, carrying the theme, is enough;
  arrive already moving).

## Where you work

Folder `docs/design/reviews/MA-497/` of the checkout in your prompt. You own exactly your option's files: `2x.css`, `2x.js`, `2x/home.{html,css,js}`, `2x/assets.{html,css,js}`, more files in `2x/` if you
need them, and `2x-steps.json`. Never edit `kit/` or another option. Never commit, push or run git writes.

- **`K.all.home`, `K.all.assets`, `K.all.debts`** are the three documents exactly as the server sends them (`kit/docs/*.json`), and **the only source of figures, names, dates, shares and sentences**. Read
  them whole before you draw: 87 records with their tags, gains, pictures and dates; 227 months of owed and net; payouts with their stories; the parts by kind, owner and country; what needs a look; how
  each XIRR is worked out. You may add two figures up or take one from another; say so in the report, because the server must send it in the build. Never a projection that is not there.
- `python3 kit/build.py 2x [page]` puts your markup under the app's real header: `desk` (1440x900; the content is 1116 px wide), `phone` (390x844, a browser; 358 px) and `iphone` (402x874, 16 px margins). One
  markup for all three: container queries on `#rec`, and `html[data-device="iphone"]` only for what is the iPhone's own. A second switch, for the look, will sit in the header: draw none.
- Classes and tokens are the app's (`kit/pages/app.css`: `mp-card`, `mp-hl`, `mp-num-l`, `mp-chip`, `mp-btn`, `mp-seg`, `lit`…; `--mp-*`). Icons Lucide, inline. No new font, no new hex: mix from the tokens.
- `kit/kit.js`: `K.play`, `K.flip`, `K.roll`, `K.later`, `K.stop`, `K.reduced`, `K.flat`, `K.seen`, `K.onPlay`, `K.scroller`, `K.pounds`, `K.ease`, `K.ms`. Read it first.
- `node kit/check.cjs 2x 2x-steps.json` (or `ONLY=home …`) prints sizes, the biggest blank block, contrast at full and 25% brightness, anything too wide, and the longest frame, with pictures in `shots/2x/`. Steps:
  `press`, `hover`, `key`, `wait`, `shot`, `contrast`. Play your main moments, with shots DURING them.

## The rules

1. **Colour with meaning.** What is owned wears its kind's colour everywhere: property `--mp-chart-1`, pensions `--mp-chart-2`, cash `--mp-chart-3`, investments `--mp-chart-4`, deposits `--mp-chart-5`. On these two pages
   what is **owed is stone**: neutral, heavy, from the ink and the hero's navy, so blue here is always a pension. Green and red stay for what rose and fell. Large, saturated fields of colour are wanted.
2. **Surreal but true.** Every size, height, depth, length, distance and date you draw is a figure in the documents, on one scale that starts at zero, with a one-line key. In perspective a near thing looks
   bigger than a far one, so **never let depth carry an amount**: compare amounts in one plane, or write them. What is not known says so.
3. **Depth.** `perspective` and `transform-style: preserve-3d`, svg planes at different depths, canvas, or WebGL where your prompt says so. One light, from the upper left. A drag or the pointer moves the view a
   little (up to about 12 degrees, or more where turning it is the point) and it settles. The camera never moves on its own, never spins, never shakes; one move into something and the same move back, 500 to 900 ms.
4. **Smooth and light.** 60 frames a second on a phone. Nothing draws when nothing moves: no endless loop, no idle animation. Transform, opacity, clip-path and dash offset for the page; canvas and WebGL
   render on demand, at no more than twice the pixels, and stop when out of sight. Say what your page would weigh.
5. **The picture is never the only way.** Everything in the scene that can be pressed is a real button over it, 44 px, with its name and figure, in reading order; the scene itself is one sentence for a screen reader;
   arrows move what a finger drags; Esc comes back out; focus follows. **`#flat`** (no 3D, or none on the device) shows the same picture drawn flat, still beautiful, still complete. **`#calm`** (Reduce Motion)
   lands every movement at once, with no tilt and no camera.
6. **Low brightness:** text 4.5:1 and 3:1 with the screen at 25%; big figures 3:1 and 2.4:1; a line, edge or focus ring that carries meaning 3:1 and 1.8:1. During motion too. Text has a quiet ground of its own.
   Colour is never the only sign.
7. **Hierarchy.** One glance: what we have. Two: ours and owed, and which way it is going. If the scene competes with the total, the total wins; it is readable from the first frame.
8. **Compact and full.** No blank block over 8% of the page; no column that ends early; 13 px text at the least; nothing cut that carries meaning; no two labels touching at 1440, 1180, 1024, 768, 430, 390 and 360 px.
9. **Never lose a fact.** Everything on today's two pages is on the page or one press away, each once.
10. **Real households differ:** it must work with 3 records or 200, no debts, one kind only, a member's own view, more owed than owned, amounts in four currencies, and long names.
11. **Hide amounts:** no size, height or share may give an amount away. Say what your scene becomes.
12. Dark is a designed night, not an inversion; it may be your best picture. Fields stay deep and saturated, type light on them.
13. Words: plain British English, short, warm, no jargon, no em dashes, no instructions longer than a few words. A panel opens on a fact, never on how to use it.
14. In js: no `innerHTML` from data, an attribute or the hash; no network; never the text `</script`; no tag-stripping `.replace`. No emoji, confetti, particles for their own sake, cartoon faces or coins.

## How to work

Load `impeccable:impeccable` (Operate mode, `bolder`, `overdrive`) and whichever help: `isometric-animation`, `threejs-animation`, `low-poly`, `svg-animation`, `60fps-animation`, `accessible-animation`, `micro-interaction`. These
rules win over any skill. Build the scene first from the figures, then the page round it, then the motion. Take the arrival and the main moment as strips of six pictures and look at them as a film: does it have weight, does it
explain something, would he show it to a friend? Fix in one batch, look again, stop after a third look. Every node command has a hard limit (`perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs …`). Scratch files go to
`/private/tmp/claude-501/s/417296653129/scratchpad/<option>/`. Never open the owner's own app, never read `.local/`, no docker, no server left up, nothing left running.

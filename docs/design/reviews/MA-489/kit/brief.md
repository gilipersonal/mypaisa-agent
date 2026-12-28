# One design option, as a real moving page (MA-489, MA-491)

You draw ONE option. Six designers work at the same time, one option each; the owner, Arun, then picks. Make yours the best version of
its own idea, not a safe middle one. Your idea is in your prompt.

## What Arun asked (27 Dec 2026)

- On a flat being built, a savings account and a term deposit: "The property details page, the cache details page, and some of the other
  details page like TD, does not look good. Shows a lot of blank spaces. Can we think of a better design so that it's compact, dense,
  and have maybe some motion graphics and animations compatible with everything? iOS, iPhone. Make this very charming while keeping all the
  UI and visual aspects as per standards, whatever we have done."
- Then: "for the assets, I need you to tag them somehow with a really good animation effects, whether they are immovable or movable, liquid
  or non-liquid, across all the categories that we have. For example, property is immovable. Look up the best financial terms and tag them as
  needed, and use the best designs possible."
- What he has liked before: calendar leaves that turn over; money that travels to what explains it; "extremely illustrative and
  interactive"; two sides on a laptop; pop-ups that scroll. What he disliked: circles standing for money, things that look like
  checkboxes, blank space, rows whose label and figure sit far apart.

## What is wrong today (look first: `kit/today/*.png`)

| Page | Laptop card | Left side ends at | Right side ends at | Biggest blank block | In a phone's browser |
| --- | --- | --- | --- | --- | --- |
| Flat being built | 951 px tall | 483 | 714 | 18% of the card | 1,634 px |
| Savings account | 917 px | 360 | 712 | 28% | 1,296 px |
| Term deposit | 1,242 px | 684 | 1,037 | over 20% | 1,931 px |

Three causes: eight key details at one row each, "Not applicable" ones included; a line saying there is no chart yet; an event that
repeats the figure at the top.

## Where you work

Folder: this round's folder, `docs/design/reviews/MA-489/` of the checkout you are given. You own exactly the files your prompt names, and
write nothing else. Never edit `kit/`: if it needs a fix, say so and work round it in your own files. Never commit, push or run git writes.

- `kit/records.json` holds the three made-up records, every fact on them, and what may be corrected; `kit/tags.json` the tags' words, their
  meanings and twelve records. **They are the only source of figures.** You may add two of them up or take one from another; nothing else.
- `kit/build.py <option>` puts your markup in place of the record, inside the app's real page: `desk` (1440x900, the card is 1116 px wide),
  `phone` (390x844, a browser, the card is 358 px wide) and `iphone` (402x874, inside the iPhone's own bars, with 16 px margins).
  The same markup serves all three: lay it out with container queries on `#rec`, and `html[data-device="iphone"]` only for what is the iPhone's own.
- `kit/pages/*.html` and `kit/pages/app.css` are the app's own markup and css: use its classes (`mp-hl`, `mp-foot`, `mp-sub`, `mp-num-l`,
  `mp-chip`, `mp-btn`, `mp-seg`, `mp-group` and so on) and its tokens (`--mp-*`). Never a new hex, never a new font. Icons are Lucide, as inline svg, like the page's own.
- `kit/kit.js` has the motion helpers: `K.play(node, keyframes, ms, more)`, `K.flip(keyed, change, ms)`, `K.roll(node, from, to, say, ms)`,
  `K.later`, `K.stop()`, `K.reduced()`, `K.seen(node, go)`, `K.onPlay(fn)` (register one: it puts the view back to rest and plays its arrival),
  `K.data` (the page's record; for a tags page, `kit/tags.json`), `K.page`, `K.device`, `K.ease`, `K.ms`. Read it and `kit/kit.css` first; they are short.
- `ONLY=flat node kit/check.cjs <option> <option>-steps.json` checks one page and takes pictures in `shots/<option>/`; with no ONLY it checks
  them all (about 3 minutes). It prints the record's size and its **biggest blank block**. Steps must play your main interactions, with `shot` and
  `contrast` DURING the motion and after it.

## The rules

1. **Compact and full.** On the laptop the whole record fits in the window with little or no scrolling (aim for a card under about 680 px),
   and no blank block is over 8% of it. In a phone's browser and on the iPhone, aim for about half of today's height. Nothing is squeezed: rows
   breathe on the 4 px grid, and text keeps the app's own sizes (13 px and up).
2. **Never lose a fact.** Everything in the record is on the page or one press away: every key detail, who can correct what (the pencil on each
   editable one), copy on the account number, files and what each gave, the events, Update, the way back. A detail that is not on record takes
   no row of its own: say how many there are and let a press show them, each still open to be filled in by the admin.
3. **Layouts fill themselves.** The page must also work for a record with more or less than these. No fixed heights; no column that ends early.
   Say in your report how your layout copes with a home with a value line, an MIS with 60 payouts, a policy with four facts.
4. **Every movement answers a touch, or shows something true once as the page arrives.** Nothing loops. A figure is readable and a control
   works from the first frame; a tap answers inside 100 ms; routine moves take 180 to 350 ms, one main moment up to 900 ms. A new tap interrupts
   cleanly (`K.stop()` leaves the page true). Transform, opacity, clip-path and an svg line's dash offset only; 60 frames a second.
5. **Charming, not childish.** One well-drawn idea with care in its details. No gradients, glows, particles, confetti, emoji, parallax, coins or 3D spectacle.
6. **Honest figures.** Never a projection, a growth rate or a forecast that is not in the record. What is not known says so.
7. **Low brightness.** Text at least 4.5:1, and 3:1 with the screen at 25%; large figures 3:1 and 2.4:1; a line, a bar or a focus ring 3:1, and
   1.8:1 at 25%. This holds DURING motion for anything a member must read. `--mp-ink-3` does not hold it. Colour is never the only sign. Green and red mean only rise and fall.
8. **Each device is designed.** Targets 44 px or more on a phone; hover only as an extra on a laptop; nothing under the iPhone's tab bar (it covers the
   last 110 px). A sheet comes from the bottom on a phone and is a pop-up on a laptop. On the iPhone the parts are the system's inset cards.
9. **Keyboard and screen reader:** real buttons, `aria-expanded` and the rest as fits, focus moved in and back, Esc closes, a visible focus ring, a
   sentence for every picture. **Reduce Motion** (`#calm`): everything lands at once, the same information.
10. **Hide amounts:** no length, share or count you add may give away an amount the page would hide. Say how yours behaves.
11. Words: plain British English, short, no em dashes, no jargon the page does not explain, no instructions longer than a few words.
12. In your js: no `innerHTML` from data, an attribute or the hash (`createElement` and `textContent`); no libraries, no network, never the text `</script`.
    No tag-stripping or comment-stripping `.replace`.

## How to work

Load the skill `impeccable:impeccable` (Operate mode) and `micro-interaction`, `60fps-animation` or `svg-animation` if useful; these rules win over any skill. Build
fully, look at your pictures (laptop, phone and iPhone, light and dark, rest, mid-motion and settled), fix everything in one batch, look once more, stop.
Give every node command a hard time limit: `perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs ...`. Never open the owner's own app; never read
`.local/`; start no server that stays up; leave nothing running.

## Done means

The build runs, the check says `clean`, the blank block and the heights meet rule 1 (or you say plainly where they do not and why), and you have looked at the pictures yourself.

## Report back (under 400 words)

1. In two plain sentences a non-designer would understand: what the page is like now, and what happens when you touch it.
2. Best at, and gives up: one line each.
3. For each page: the card's height and biggest blank block on the laptop, and the height in a phone's browser.
4. What to press to show it off, in order, on each page.
5. What the real build needs: which parts change, and any figure the server does not send today.
6. How it copes with the other records (rule 3), Hide amounts and Reduce Motion.
7. Anything not finished or not verified.

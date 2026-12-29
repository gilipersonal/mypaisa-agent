# One design for Debts, as real moving pages (MA-496)

You draw ONE option of three. The three are drawn at the same time by three designers; the owner, Arun, then picks. Make yours the best
version of its own idea, not a safe middle one. Your idea, your files and which pages are yours are in your prompt.

## What Arun asked (28 Dec 2026)

"I need you to think about a debt screen UI, the debt screen summary page and the details page. Both of them don't look that great. Make it
more colorful, detailed. The card should be more proper. Think about more beautiful designs which are eye-catching, surreal, accessible."

- **Surreal and eye-catching** is his word and it leads: a picture nobody has seen in a money app, that he wants to touch, drawn with real craft.
  Not a tidier version of today's page. It must still be read in one glance: what is owed, how it falls, when it ends.
- **The card should be more proper:** every card on the page looks made, with a clear head, body and foot, its parts aligned, nothing floating; and
  the credit card itself looks like a card.
- What he has liked before: one drawing with every fact round it; calendar leaves that turn over; money that travels to what explains it;
  "extremely illustrative and interactive"; two sides on a laptop; pop-ups that scroll; figures that light up.
- What he disliked: circles or bubbles standing for money; things that look like checkboxes; blank space; rows whose label and figure sit far
  apart; long lists on the page (a few rows, the rest in a pop-up that scrolls).

**He has since added to this: read `kit/steer.md` too. As eye-catching and colourful as Monzo, motion design used to the full, still true to Apple's guidelines. Where it
and this page differ, it leads.**

## What is wrong today (look first: `kit/today/*.png`)

| Page | Laptop | Phone's browser | What is wrong |
| --- | --- | --- | --- |
| Debts | 2,146 px tall | 2,558 px | the nine loans are listed twice; a 770 px hole under Coming up; letters in grey squares; the graph's key is a paragraph |
| Mortgage | 1,343 px card | 2,191 px | a 400 px hole; "Not applicable" six times; the graph says little of what was paid |
| Home loan, one balance on record | 906 px card | 1,588 px | a grey box says there is no chart; "Not applicable" seven times |
| Credit card, clear | 884 px card | 1,451 px | the same three facts as text, tiles and events |

**Most real debts are thin.** Many have only: what is left, when it ends or a planned payoff, sometimes a monthly payment or a rate, an estimate's
mark, and no history. Your idea must look as good on `homeloan` as on `mortgage`, and in the list for a loan with only an end date.

## Where you work

Folder: `docs/design/reviews/MA-496/` of the checkout you are given. You own exactly the files your prompt names, and write nothing else. Never edit
`kit/`: if it needs a fix, say so and work round it. Never commit, push or run git writes.

- `kit/records.json`: every made-up figure, and **the only source of figures**: `debts` (the page: total, facts, 10 debts, coming up, by member, the
  card, and `schedule`, what is left of each loan after every month to Oct 2045), `mortgage`, `homeloan`, `card`. You may add two of them up
  or take one from another. `worked_out_here` is allowed on the mortgage if you say so in the report. Draw every length from the figures (`n`, `left`), never by eye.
- `python3 kit/build.py <option> [page ...]` puts your markup in the app's real page: `desk` (1440x900; the content is 1116 px wide), `phone` (390x844, a
  browser; 358 px wide) and `iphone` (402x874, inside the iPhone's own bars, 16 px margins). The same markup serves all three: lay it out with
  container queries on `#rec`, and `html[data-device="iphone"]` only for what is the iPhone's own. `debts.html` is everything under the page's header;
  the other three are what goes inside the record's card, "All debts" back link first.
- `kit/pages/*.html` and `kit/pages/app.css` are the app's own markup and css: use its classes (`mp-card`, `mp-hl`, `mp-foot`, `mp-sub`, `mp-num-l`, `mp-chip`,
  `mp-btn`, `mp-seg` and so on) and its tokens (`--mp-*`). Icons are Lucide, as inline svg, like the page's own. No new font.
- `kit/kit.js` has the motion helpers: `K.play(node, keyframes, ms, more)`, `K.flip(keyed, change, ms)`, `K.roll(node, from, to, say, ms)`, `K.later`, `K.stop()`,
  `K.reduced()`, `K.seen(node, go)`, `K.onPlay(fn)` (register one: it puts the view back to rest and plays its arrival), `K.data` (this page's record),
  `K.all` (all four), `K.page`, `K.device`, `K.ease`, `K.ms`. Read it and `kit/kit.css` first. `kit/apple.md` is what Apple's guidelines say that bears on this.
- `ONLY=mortgage node kit/check.cjs <option> <option>-steps.json` checks one page and takes pictures in `shots/<option>/`; with no ONLY it checks all that exist.
  It prints the size and the **biggest blank block**. Steps must play your main interactions, with `shot` and `contrast` DURING the motion and after it.
- In keeping with what he has already picked, so the app stays one app: `docs/design/reviews/MA-489/1a/` (an asset's page: one picture, everything round it),
  `MA-489/2a/` (the tags) and `docs/design/reviews/MA-484/` (money that travels). Look at them; do not copy them.

## The rules

1. **Colour with meaning.** Each kind of debt has one colour, on every page: mortgage `--mp-chart-2` blue, home loans `--mp-chart-5` violet, car loans `--mp-chart-4` amber,
   personal loans `--mp-chart-3` green, buy now pay later `--mp-chart-line` coral, cards the hero's navy. Two loans of one kind are told apart by shade, pattern and name, not by
   hue. Make tints and shades with `color-mix()` from the tokens; no new hex. Large fields of colour are wanted: skies, grounds, paper. A soft two-stop blend is allowed in a
   scene's sky or water, never behind text. Red and green as rise and fall stay for figures that rose or fell: what is owed falling is good.
2. **Surreal but true.** The dream is in the drawing, never in the figures: every height, length, link or date in it is a figure in the record, and a one-line key says how to
   read it. Never a projection, a growth rate or a date that is not in the record. What is not known says so.
3. **Compact and full.** On the laptop: Debts under about 1,250 px, a details card under about 700 px; no blank block over 8% of the page or card. On a phone about half
   to two thirds of today's height. Text keeps the app's own sizes (13 px and up); rows breathe on the 4 px grid.
4. **Never lose a fact.** Everything in the record is on the page or one press away, each once: every debt with its two currencies, share, what is repaid, its payment and its
   end; by loan and by member; coming up; the card; the notes. On a details page: every stat, event, chip, all 66 payments (in a pop-up that scrolls, by year), the pencil on
   each editable detail, files, Update, the way back. Details not on record take no row each: say how many there are and let a press show them.
5. **Layouts fill themselves.** The page must work with 2 debts or 25, in one country, and for a member with none. No fixed heights; no column that ends early.
6. **Every movement answers a touch, or shows something true once as the page arrives.** Nothing loops. A figure is readable and a control works from the first frame; a tap
   answers inside 100 ms; routine moves take 180 to 350 ms, one main moment up to 900 ms. A new tap interrupts cleanly (`K.stop()` leaves the page true). Transform,
   opacity, clip-path and an svg line's dash offset only; 60 frames a second.
7. **Low brightness.** Text at least 4.5:1, and 3:1 with the screen at 25%; large figures 3:1 and 2.4:1; a line, a bar, an edge that carries meaning or a focus ring 3:1, and
   1.8:1 at 25%. This holds DURING motion for anything a member must read. `--mp-ink-3` does not hold it. Text never sits on a busy drawing: give it its own quiet ground. Colour is never the only sign.
8. **Each device is designed.** Targets 44 px or more on a phone; hover only as an extra on a laptop; nothing under the iPhone's tab bar (it covers the last 110 px). A sheet comes from the
   bottom on a phone and is a pop-up on a laptop. The scene is recomposed for a phone, not shrunk: labels stay at 13 px or more.
9. **Keyboard and screen reader:** real buttons, `aria-expanded` and the rest as fits, focus moved in and back, Esc closes, a visible focus ring, a sentence for every picture. A thing you drag also
   answers the arrow keys. **Reduce Motion** (`#calm`): everything lands at once, the same information.
10. **Hide amounts:** no length, share or count you add may give away an amount the page would hide. Say how yours behaves.
11. Words: plain British English, short, no em dashes, no jargon the page does not explain, no instructions longer than a few words.
12. In your js: no `innerHTML` from data, an attribute or the hash (`createElement`, `createElementNS` and `textContent`); no libraries, no network, never the text `</script`. No tag- or
    comment-stripping `.replace`. Charming and grown-up: no emoji, confetti, particles, cartoon faces, coins or glossy 3D.

## How to work

Load the skill `impeccable:impeccable` (Operate mode, `bolder` and `colorize` as fits) and `svg-animation` or `60fps-animation` if useful; these rules win over any skill. Sketch the scene's
construction first (what each part is drawn from), build fully, look at your own pictures (laptop, phone and iPhone, light and dark, rest, mid-motion and settled), and ask of each: would someone stop and look at this?
Is it drawn with care, or are these flat boxes? Fix everything in one batch, look again, and stop after a third look. Give every node command a hard time limit: `perl -e 'alarm shift; exec @ARGV' 280 node
kit/check.cjs ...`. Never open the owner's own app; never read `.local/`; start no server that stays up; leave nothing running.

## Done means

The build runs, the check says `clean`, the blank block and heights meet rule 3 (or you say plainly where they do not and why), and you have looked at the pictures yourself.

## Report back (under 400 words)

1. In two plain sentences a non-designer would understand: what the page is like now, and what happens when you touch it.
2. Best at, and gives up: one line each.
3. For each page: its height and biggest blank block on the laptop, and its height in a phone's browser.
4. What to press to show it off, in order, on each page.
5. What the real build needs: which parts change, and any figure the server does not send today.
6. How it copes with 2 or 25 debts and with thin loans (rule 5), Hide amounts and Reduce Motion.
7. Anything not finished or not verified.

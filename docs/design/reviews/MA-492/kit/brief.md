# Figures that rise or fall, made to catch the eye (MA-492)

You draw ONE of three options on the real Home and Assets pages. Arun then picks. Make yours the best version of its own idea.

## What Arun asked (27 Dec 2026)
"home assets and let's make all the numbers, the letters, like increasing or decreasing, those kind of facts. When the numbers increasing, make it more colorful and relevant. See how you can make them more eye-catching." Then: "Roll your best skills ... Apple's human
interface guidelines, and see what's best can be done. Make sure the UI look and feel and everything is up to date."

He has liked: calendar leaves that turn; money that travels to what explains it; "extremely illustrative and interactive". He has disliked: circles standing for money, things that look like checkboxes, blank space, a label far from its figure.

## What is wrong today (look: `kit/today/*.png`)
- **Assets:** a rise is a 13 px green figure with a small triangle, under the value; £125.8k and £2.3k look the same. A row's gain is a small percentage.
- **Home:** nothing says that anything rose or fell, though the page is full of it: what is owed falls month by month as you slide along the line, and net worth rises with it; at maturity the household has more than today; each loan empties; each deposit pays more than went in.

## The facts to dress, each one found in `K.data` (nothing else, and never a change that is not there)
- Assets: each kind's rise and fall (By kind), the Rose and Fell steps and their list, each record's gain or loss (open a kind: `K.state('open-investments')` and the others are the page's own markup in that state), the total.
- Home: Owed and Net worth at the month shown against today (move along the line: `K.data.page.months`), At maturity against today, Still to come, each loan's fall at the month shown (`K.state('at-mortgage')` and the others), what each payout earns if the page's data holds it.
- A record or kind with no rise or fall on record says nothing: never dress it as a rise, never leave a gap.

## The meaning, the same in all three options
- **The arrow is the direction, the colour is what it means for the household, the words say it.** An asset up: ▲ green. An asset down: ▼ red. **A debt coming down: ▼ green, "less owed".** A debt going up: ▲ red.
- Magnitude shows, honestly: a large move looks larger than a small one by a scale you can state in one sentence, judged by per cent of what went in, not by pounds; never a scale that flatters.
- No forecast is dressed as a gain already made: what a deposit will pay, or a debt will fall to, says when ("by Oct 2045", "when it pays").

## Where you work
Folder: this round's folder, `docs/design/reviews/MA-492/`. You own exactly `<option>.css`, `<option>.js` and `<option>-steps.json`; write nothing else; never commit or push. Your css and js run over the app's own page:
add, restyle and move what is there. `kit/pages/*.html` is the page's markup, `kit/pages/app.css` its css and tokens: use its classes and `--mp-*` tokens, its fonts, Lucide icons as inline svg. **A richer green or red may be proposed as a new token pair** (light, dark) in your css under `:root`,
`.t-dark`, named `--rf-*`, with its contrast stated; no other new colour.
- `python3 kit/build.py <option>` builds `views/<option>-{home,assets}-{desk,phone,iphone}.html`. Desk 1440x1000, phone browser 390x844, iPhone 402x874 inside its own bars.
- `kit/kit.js`: `K.play`, `K.flip`, `K.roll`, `K.later`, `K.stop()`, `K.reduced()`, `K.seen`, `K.onPlay(fn)`, `K.data`, `K.state(name)`, `K.page`, `K.device`. Read it first.
- `ONLY=home perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs <option> <option>-steps.json` checks one page (contrast at full and 25% brightness, at rest and moving; targets; overflow) and takes pictures into `shots/<option>/`.
- Read `../MA-489/kit/apple.md` (Apple's guidelines, one page).

## The rules
Rules 4 to 9, 11 and 12 of `../MA-489/kit/brief.md` hold (every movement answers a touch or shows something true once; no gradients, glows, particles, confetti; low brightness; targets; keyboard, screen reader and Reduce Motion; plain British English; safe js). And:
- **The rest of the page stays as it is.** No figure, row or control is lost or moved far; the page gets no taller by more than 5%.
- Not everything shouts: on each page one change leads, the others follow. Say which and why.
- Hide amounts (`[data-testid="mp.head.hide"]`, make it work in your views): the arrow, the words and a percentage may stay; no height, width or grade that lets an amount be worked out.
- Your interactions on Home: sliding or stepping to another month (`>` beside Today, the loan buttons) updates Owed and Net worth and their change; draw it for at least Today, one step, and Oct 2045. On Assets: opening Investments, and the Rose and Fell steps.

## Done means
Clean check on both pages, and you have looked at your pictures on laptop, phone and iPhone, light and dark, at rest, moving and settled. Fix in one batch, look once more, stop. Leave nothing running. Never open the owner's own app; never read `.local/`.

## Report (under 400 words)
1. Two plain sentences: what is different, and what happens when you touch it. 2. Best at, gives up. 3. The scale, in one sentence. 4. What to press to show it off, in order, on each page. 5. What the build needs: tokens, components, any figure the server does not send. 6. Hide amounts, Reduce Motion, screen reader. 7. Anything unfinished.

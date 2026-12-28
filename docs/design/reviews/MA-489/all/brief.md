# 1a on every kind of asset (MA-489)

Arun picked option **1a, One picture, everything round it** (and 2a for the tags). Read `kit/brief.md` first: its rules 1 to 12, how to work and "done means" all hold, except where this
page says otherwise. Read `kit/apple.md` (Apple's guidelines, one page). Then look at 1a itself: `shots/all/flat-desk-light-0.png`, `savings-*`, `deposit-*`, and the code in `all/pics/first.js`.

He has not seen your kinds drawn, so they must be as good as the three he picked: one drawing that truly explains THIS kind of record, dense, charming, honest.

## The pieces
- `all/records.py` writes `all/records.json`: every figure, made up. Your picture reads `P.D`. You may add two figures or take one from another. **If you need a figure that is not there, compute it from ones that are, and name it in your report.** Do not edit records.py.
- `all/frame.js`, `all/frame.css`: the head, the line above the picture, the rows, the key details, the foot, the pop-ups, the What if. Not yours to edit: report what you need.
- **You own only** `all/pics/<yours>.js`, `all/pics/<yours>.css` and `all/steps/<yours>.json`. Start your js as `first.js` does and add your functions to `P.PICS`.
- A picture function returns `{node, rest, says, lift(key), play(), strip, sum?, event?, what?(stop)}`:
  - `rest` is the sentence above the picture at rest; `says[key]` the sentence when `key` is lit. One line on a laptop, two on a phone.
  - `lift(key)` moves the parts for a lit key, and puts all back for null. `play()` is the arrival. Parts carry class `a-part` and move by `--x`/`--y`.
  - `strip`: the figures round it, `{l: label, v: value, s: a few words, f: 'key key2', w: 1 if long, small: 1, dup: 1 if the picture already says it (hidden on a phone), raw: 1 for a rate that Hide amounts leaves, act: [word, spoken words, fn?]}`.
  - `sum`: up to three figures joined by signs, `[[value, words, key, '+'], ...]`.
  - `what(stop)`: the What if tries `stop` (`{say, n, outs}`): your picture morphs to it by transform; `null` puts the record back. Only where the record has `what_if`.
  - `P.hit(key, css, spoken words)` lays a button over a part; 44 px or more on a phone.
- `P.hidden` is true while amounts are hidden: draw the picture again without any length, share, count or height that gives an amount away (dates, days and counts of months may stay).
- Build: `python3 all/build.py <record> ...`. Check: `ONLY=<record>,<record> perl -e 'alarm shift; exec @ARGV' 280 node kit/check.cjs all all/steps/<yours>.json` (one or two records at a time: other designers are running it too). Pictures land in `shots/all/`.

## Targets
Laptop: the card at 700 px or less, biggest blank block 8% or less. Phone browser: 1,000 px or less. Your steps press each part, take pictures during and after, run the What if where there is one
(open it, drag it to both ends, back), and press Hide amounts once on the laptop (`[data-testid="mp.head.hide"]`), with a `contrast` in each state.

## Report (under 350 words)
What each picture shows and what a press does, in plain words; sizes and blank blocks; what the server must send that `today`'s page does not already show; how it copes with more or less than this record; Hide amounts; anything unfinished.

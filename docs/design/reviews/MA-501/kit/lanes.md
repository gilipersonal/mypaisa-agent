# What the designers said (MA-501, MA-502), and where each one stood when the round was stopped

Stopped on 29 Dec 2026 at 23:43, on Arun's word ("I'll continue this tomorrow"). The prompts are in `kit/draw.workflow.js`. The reports are claims, not proof.

| Lane | Files | Stood at |
| --- | --- | --- |
| Facts | `kit/facts.js`, `kit/facts.css` | finished |
| 1a, The climb | `1a.*`, `1a/` | runs on all four pages, check clean; no report written; still polishing the laptop pictures |
| 1b, the island in 3D | `1b/grow.js`, `1b/flat.js` | finished |
| 1b, its pages | `1b.*`, `1b/*.html`, `1b/<page>.js` | runs on all four pages, check clean; no report written; still polishing |
| 1c, the cut in 3D | `1c/cut.js`, `1c/flat.js` | finished |
| 1c, its pages | `1c.*`, `1c/<page>.*` | finished |
| 1c, the fresh look | all of 1c | had looked at every picture and was about to make its changes; none is in the files |
| 2a, Ask the picture | `2a.*`, `2a/` | runs on both pages, check clean; no report; three faults it had found are in the handover |
| 2b, One place to look | `2b.*`, `2b/` | runs on both pages, check clean; no report; still checking Debts |
| The fresh looks at 1a, 1b, 2a and 2b, and every `show.json` | | not started |

## facts

**Facts is ready for all fifteen records.** Every contract name is unchanged; the head comment of `kit/facts.js` documents everything.

**Added to the contract**
- `story`: `here`, `pic`, `grew` (money in, then growth), `flows` (each payment).
- `stops`: `x`, `short`, `put`, `line`, `keys` (for `F.light`), `undated`.
- `parts`: `css`.
- Functions: `F.stop`, `F.next`, `F.grown()` ("How it grew", account and pension), `F.figure(id)`, `F.figure.to(n, note)`, `F.money`, `F.words`.
- Events: `F.on('span')`, `F.on('chat')`.

**What the records cannot answer** (`n` or `v` is null, or the words say so)
- **Home:** the mortgage is known only today. Earlier stops use one undivided part, `whole`.
- **Pension:** paid in, so one part.
- **PPF, policy:** values between today and the end; PPF's end too.
- **Flat:** its value at the keys.
- **`deposit` (on no page):** its value stays ₹4,00,000 until maturity, but its parts include accrued interest (₹4,13,919).

I worked out two figures: premiums left × premium, and a What if's quarterly interest at the tried rate (its end is the record's own).

**Sizes:** `facts.js` 62.8 KB (20 KB gzipped), `facts.css` 18.6 KB, plus `facts-steps.json`.

**Checked**
- Parts add up at every stop that has a figure.
- No amount shows when hidden, except public prices.
- Nothing is too wide at 320 px on seven records; focus returns after a pop-up.
- Fourteen pages on three devices, light and dark: the only fault left is the shell's "Valued Thu 30 Apr" on phones (contrast 4.0). It is also untrue for most records, and long titles get "Ask about this loan". 1b and 1c have code for this; I found none in 1a.

**Not verified:** real iPhone, screen reader, the `deposit` record by eye, and Facts inside 1a, 1b or 1c. The last CSS edit (owners' shares fade during What if) had only a spot check.

My zf trial files are deleted and nothing is left running.

## 1c cut (3D)

**Option 1c: the 3D cut and its flat twin are drawn and run on the page designer's pages.** Unreviewed; `kit/check.cjs` not run.

Files, in `docs/design/reviews/MA-501/1c/`: `cut.js`, `flat.js`. I also ran `kit/build.py 1c`, which rewrites `views/1c-*`.

**What each length is** (from zero, one scale)
- **Home:** owed £221,400 (dark rock), yours of the price £106,600, rises £43,000 and £41,000.
- **Deposit:** put in ₹2,50,000, three seams of interest, nine outlined up to ₹3,09,680.
- **Account:** net paid in each year, 2023 to 2026, then growth of £4,560. The withdrawal comes off the newest payments. Green on the tree is growth's share.
- **Savings:** ₹64,250 of water.

**The other eleven**
- flat: owed rock, yours, under a crane
- plot: one layer, tower
- shares, fund: put in, growth
- bare: one layer, tree
- pension: one layer, lighthouse
- mis, ppf, matured: one layer, jar
- policy: worth now, outlined to maturity
- deposit: principal, two seams, two outlined

**Cost:** 4,000 to 8,500 triangles. Arrive, lift and turn: median 16.7 ms, worst 16.8, in headless Chrome on this Mac. Nothing draws at rest.

**Added to the contract:** `paint` on layers; `c.what(v, ms)` (does nothing for savings); `c.at('thing'|'zero'|'top')`; `c.on('thing')`; `c.ready`.

**Know this**
- `flat.js` handles no pointer events and ignores `c.look`. `1c.js` does the pressing when there is no canvas.
- Hidden amounts: layers are equally thick, but parts and years can still be counted.
- On `deposit`, the outlined seams overlap the topsoil.
- Crystals, stones and bedding lines stand for no amount.

**Not checked:** a real phone, Safari, 25% brightness, contrast.

## 1c pages

**Option 1c, Cut open: pages.** All four build and the check says `clean`. Files: `docs/design/reviews/MA-501/1c.css`, `1c.js`, `1c/`.

1. Your asset is a floating piece of land cut open, each layer as tall as its amount, with its name, amount and date beside it. Press a layer and it slides out while the card tells its story; swipe for the next.
2. **Best at:** showing what the money is made of. **Gives up:** the journey over time; there is no line of past values, only Events and Balances.
3. **Laptop** (picture, figure and strip fit 900 px):

| Page | Height | Biggest blank |
|---|---|---|
| home | 868 | 4% |
| deposit | 1,195 | 8% |
| account | 1,178 | 5% |
| savings | 1,029 | 5% |

Phone browser 0%. iPhone reads 14%, but that block is behind the standing sheet.

4. **Show it off:**
   - All: `.r-back` closes the island (laptop only), `.o-open` replays the arrival.
   - home: `.o-note`, `.o-go[data-step="-1"]`, `[data-mode="years"]`, `[data-mode="what"]`, then drag `.fx-what .p-slider`.
   - deposit, account: `[data-mode="years"]`, `.o-fine` (every quarter or payment), `.o-note`, `[data-mode="what"]`.
   - savings: `.o-note`, `.fx-acts .main`.
   - Phones: `.sht-grip` twice.
5. **Server** (judged from `records.json`, not the API): amounts as plain numbers with ISO dates; the mortgage balance on each valuation date, so By year can show what was owed; the other three cash accounts by name. By year takes a withdrawal from the year it left.
6. **Other kinds** (not built):
   - `flat`: owed and yours under a half-built tower.
   - `plot`: one layer, or two valuations.
   - `mis`: one steady layer, with a spring paying out monthly.
   - `policy`: today's value, hollow up to maturity.
   - `ppf`: one layer, credits dated.
   - `matured`: whole, closed, "ready to collect".
   - `shares`, `fund`: put in, then gained.
   - `bare`: one layer beside its neighbours, like savings.
   - `pension`: as the account.
   - Another deposit: as this one.
7. **Hide amounts:** layers, bars and shares are drawn alike, no amount or share shows, dates stay. What if goes away, because where gain turns to loss would give the ratio. **`#calm`:** everything lands at once; only the strip's 140 to 200 ms highlight (`facts.css`) and the shell's reveal remain. **`#flat`:** works on all four at rest; flat What if untried.
8. **Not finished or not verified:**
   - Frames: 17 ms in a quieter run, with one of 33 to 50 ms on the first press. The last check, on a busy machine, showed single frames of 67 to 683 ms, so measure again.
   - Swipe was tried with a mouse, never on a real phone.
   - 320 px was checked on home, deposit and account; small screens show three notes, not five.
   - The kit's phone heading says "Valued Thu 30 Apr" and "Ask about this loan" on every page. I correct it in `1c.js`; it belongs in the kit.

No figures were added or borrowed. Shares and each layer's half are worked out from the record.

## 1b island (3D)

1b/grow.js and 1b/flat.js are finished: four kinds, day and night, whole contract. Tried on the 1b pages; the iPhone view was not checked (its frame did not load in my test server).

**What each length is**
- **Home:** house volume = value (£328,000, £371,000, £412,000). Brick from the ground up = £221,400 owed, laid only at the valuation where the debt is on record. Garden = years owned.
- **Deposit:** tower height = balance. Plain shaft = put in; one course a quarter; courses to come are outlines. The gate opens on the last day.
- **Account:** one scale. Terraces = net money in, by calendar year; four crowns = holdings; green = gain. The path has a flag per payment, a dark gap for the withdrawal.
- **Savings:** pool, boat, one dated mark. No size is an amount; dragging moves only the light.

**Not literal:** stops are evenly spaced, not to time. The account's split is known only today, so earlier trees keep today's proportions.

**Measured:** models 10,700 to 16,800 triangles, up to 33,600 with the shadow pass. 16.7 ms a frame (worst 16.8) at 1440x900, 2x, in headless Chrome on this Mac; no phone tested. Still at rest. Flat: 327 to 620 paths, same frame time; it takes over if WebGL is lost.

**For the page designer**
- 1b.js line 239 calls K.flat() every frame while waiting, and each call opens a WebGL context (Chrome warned). Use g.flat.
- g.at('in') means the part; pass a number for the stop.
- Extra: g.what(amount, ms).
- At 320x640 the island is tiny.

**Other eleven (ideas, not drawn):** flat: block rising to handover. plot: staked field. mis: well filling a monthly pail. policy: lighthouse, a ring per premium. ppf: five-lock canal. matured: open tower. shares: one tree. fund: orchard. bare: still pool. pension: walled garden, gate at 57. Other deposit: shorter tower.

**Unfinished:** no grow-*.json was needed.


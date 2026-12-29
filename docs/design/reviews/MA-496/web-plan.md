

> **29 Dec 2026: written for the first pick, two looks and a switch between them. Arun has since asked for one design, a blend of 1a and 1b (`decision.md`). What is said here of the document, reading, hiding amounts, pop-ups and the corrections still holds; what is said of the switch, the look and Tickets does not. It is rewritten after his OK.**
# How the web is built

## 1. The look, one choice for the whole app

- **Kept as the currency is.** `prefs.ts` gains `type Look = 'islands' | 'tickets'`, `readLook` and `saveLook` (key `mp.look`; islands removes the key; a blocked store is ignored). `HeaderChoice` gains `look`, `setLook` and `turns`. No new context.
- **`turns`** is true while the page on screen has both looks. `DebtsScreen` sets it when its document has `drawn`, and clears it on leaving. The switch shows only then. MA-497 sets it from Home and Assets and gets the same switch.
- **The switch** (`components/look/LookSwitch.svelte`) is `switch.js` as drawn: a `radiogroup` called "Look", two radios, 44 px, arrow keys, and a status line that says the new look. From 1024 px it stands in the side bar over `.side-foot`. Under that it is in the page's head: beside the title from 600 px, a full-width last row below 600. It is outside the "How the money is shown" toolbar, whose five buttons a spec counts.
- **Each look's code is fetched when chosen.** `components/debts/looks.ts` holds four `import()`s and nothing else imports a look. A pointer or focus on the other radio starts its fetch.

**The turn** (`components/look/turn.ts`, its browser parts injected as in `shell/theme-change.ts`):

1. Fetch the other look. If that fails, nothing changes and the status says "Tickets could not be loaded. Try again."
2. Start a View Transition and change `look` inside it. The sum, each debt and the card carry the names `mp-sum`, `mp-debt-<id>` and `mp-card`, so they fly from place to place. Timings are `switch.css`'s.
3. Focus stays on the radio. Under Reduce Motion it is a 160 ms cross-fade. Without View Transitions it is a short fade out and in.

The turn changes no address, query or `#main`, so the page, debt, view, currency and scroll place stay. The month, picked debt, member tab and year stay because they live in `Reading`, which `DebtsScreen` owns. A look that is turned to does not replay its arrival.

## 2. What both looks share

```ts
// components/debts/reading.svelte.ts
export class Reading {
	at = $state(0);               // 0 is today; n is runoff.months[n - 1]
	picked = $state<string>();    // a debt
	who = $state<string>();       // a member; undefined is everyone
	year = $state<number>();      // on a debt's own page
	settle(months: number, ids: readonly string[]): void; // after new data, keeps what still exists
}
// components/debts/facts.ts: pure lookups by id, no sums of money
sumAt(page, at): { fig: Fig; alt?: Fig; label?: string; note?: string }
owedAt(page, id, at): Fig | undefined;  lengthAt(debt, at): number
rowOf(page, id); comingOf(page, id); statOf(sheet, id); eventOf(sheet, id)
nextEnd(drawn, at): MonthEnds | undefined;  goneBy(drawn, at): number
inOrder(debts, hidden): DebtOnPage[]    // largest first; hidden: soonest end, then name
// components/debts/hide.ts: equals the server's hidden.json
hidePage(d: DebtsDrawn): DebtsDrawn;  hideDebt(d: DebtDrawn): DebtDrawn
// the props every look's page receives
interface DebtsLookProps { page: DebtsPage & { drawn: DebtsDrawn }; reading: Reading; narrow: boolean; fresh: boolean }
type DebtLookProps = Props of records/picture/Page.svelte, with `drawn: DebtDrawn` for `picture`, plus reading and fresh
```

`fresh` is false when the page came from a turn. `drawn` arrives already hidden when amounts are hidden, so a look never checks before drawing a length.

Shared pop-ups, in `components/debts/pops/`, all on `lists/Popup.svelte`: `EveryDebt` (by loan, by member, with search and order), `Coming`, `CardFacts`, `EveryYear`. The rest is reused as it is: the header controls, Ask, Money, Bits, CountUp, EditFigure, Editor, SavedLine, SaveId and the outbox, History, KeyDetails, FileViewer, and `picture/Pop.svelte` and `picture/Details.svelte`.

**The door may** count the rows it was sent, turn an index into a place, and turn a length into pixels. **It never** adds or divides money, reads a figure or date out of words, or names a debt by its id.

## 3. Every feature of today, and where it goes

| Today | Islands | Tickets |
| --- | --- | --- |
| Total, other currency, three facts, line, count-up | The navy sum card; the rest is a "How this is worked out" line | The departures board's head |
| Run-off by month: drag, arrows, Page, Home, End, Esc | The time slider under the sky | The train on its line |
| What ends next | "Next free" button | The top departure |
| A debt's quick facts, then its page | Press an island: a card with Open | Press a ticket: it flips, with Open |
| List by kind, kind's address, Show all, search | "Every debt" card; `/debts/kind/<kind>` opens `EveryDebt` | Wallet; the same pop-up |
| By loan, by member, joint note | Tabs on "Every debt"; theirs stay lit | Tabs on the wallet; their strands stay lit |
| Coming up | Three rows (two on a phone), then the pop-up | The same |
| Credit card | The Harbour card on its own shelf, then `CardFacts` | The engraved card, then `CardFacts` |
| Loans with no rate | `rateNote` under the sum | `rateNote` under the board |
| A debt: head, chips, lock line, Update, Ask | Coloured head | Ticket head |
| Balance against plan, a year's interest and what came off | Chain of years; press a link | Curve with a train; press a year |
| Prepay what-ifs, call-outs | A card under the stats, from their section | A stub under the stats |
| Payment, rate, ends and the rest, with pencils | Stats beside the picture | Stats strip |
| Events | Event rows | Stops on the line |
| History, details, files, viewer | Two tiles that open pop-ups | Foot row of links |
| "All debts", phone crumb, focus and place kept | unchanged, in `DebtsScreen` | unchanged |
| Loading, error, empty, missing, paused banner | today's | today's |

On a member's tab, the drawing dims what is not theirs and the sum is that member's today. At a later month the sum stays the household's and says so. "See Mashu's view" changes the head's view, where every month is hers.

A picked debt shows `end.say`, so both dates of the phone plan are read there. Rate-dependent months after the `fixed` mark are dashed. A car loan, personal loan or phone plan has no drawing of its own page: use the mortgage's page when `way` is `repays` and the home loan's when it is `level`, with that kind's thing.

**Thin and full pages.** `open`: the thing stands with a plain stone, no chain, no date, and `end.say`. Never a credit-card shape, never £0. One debt: "1 debt". Only a clear card: the card and "Nothing owed", no slider. 25 debts: nine are drawn on a laptop (four tickets on a phone) in `inOrder`, and "16 more in the list" opens `EveryDebt`; the sum and the strands count all of them.

## 4. Drawing maths, motion and access

- **Maths apart from components,** as in `records/picture`: `.ts` files that take numbers and return numbers or path strings, each with a test. Components hold markup only. This is also what the 90% coverage counts.
- **Reduce Motion:** nothing travels. The month, the picked debt and the turn change by a cross-fade of 160 ms or less. Idle drifting stops, and also stops off screen and in a hidden tab.
- **Hidden amounts:** one stone size, even strands, level lines to each end. No pattern, order or box is seeded from an amount.
- **Keyboard:** the slider is one `role="slider"` with `aria-valuetext` from `runoffSaid`. Islands and tickets are real buttons in reading order. Escape puts back what was picked.
- **Screen reader:** each drawing is `aria-hidden` with a list beside it that says the same facts. The live line speaks when a drag ends, not on every step.
- **Widths:** laptop from 1024 px, tablet from 600, phone below, down to 320, measured by `PageWidth`. No sideways scroll of the page. A finger drag along the slider still lets the page scroll up and down.
- **Style:** tokens only, no hex, no inline script or remote asset. Class prefixes `isl-` and `tkt-`, since the drawings' own class names clash with the app's. SVG and CSS only: no new dependency.

### Where the boards win over the live drawings

The live pages (`1b*`, `1c*`) show the sample household only. The boards also draw the loans it lacks, and there the drawings are wrong; build to the boards:

- **1c, a loan with nothing but a balance:** the drawing says "The loan is cleared" and "One payment Dec 2026", which is untrue. The board drops the house, sun, flag, month and years and says "No end date on record", "The line gets its end once there is one" and "Next payment: Not on record, add it with Update". Those words are ours, not from the picked drawing: Arun sees them before they ship.
- **1b, the same loan:** no Events heading over nothing.
- **1b, the count:** "10 debts" is typed into the drawing; the page counts.
- **1b, the Phone plan's row:** it says "Ends May 2027" (its record) while the picture says Mar 2027 (when its payments clear it). 1c explains this on the ticket's back; the row in 1b needs the same words.

## 5. The lanes

**Wave 0, the lead, before any lane:** writes `wealth/debt-drawn.ts` from the contract, the two optional fields in `records.ts`, the five samples, the test ids below, and four one-line entry components, so every lane compiles from its first minute.

Test ids (`test-ids.ts`; the lead mirrors the three-part ones in `ios/MyPaisaCore/Testing/TestIDs.swift`): `mp.look`, `mp.debts.drawing`, `mp.debts.thing` (with `data-id`), `mp.debts.next`, `mp.debts.list`, `mp.debts.coming`, `mp.debts.card`, `mp.debt.drawing`, `mp.debt.year`, `mp.debt.stops`, `mp.debt.details`, `mp.debt.files`. The slider keeps `mp.runoff.scrub` and `mp.runoff.reading`.

Paths below start at `web/src/lib/` unless they say otherwise. "Web checks" means, on the lane's own files: `corepack pnpm@12.16.1 --dir web exec vitest run <files>`, the same with `TZ=Asia/Kolkata`, `exec svelte-check`, `exec eslint <files>` and `exec prettier --check <files>`.

### Lane 1, server (`crew:backend`, extra effort)
- **Starts:** when Arun has approved the server design.
- **Owns:** `backend/**` including `backend/openapi.json` and all goldens; `stub/debts.ts` and `stub/golden-debts.test.ts`.
- **Delivers:** the shapes, both makers, the second composer, the wire, `UNDRAWN`, the exact payment totals (backend and stub), overpayments in one month added up, and `backend/tests/golden/debt-drawn/`.
- **Done when:** `uv run --directory backend pytest tests/unit tests/golden`, `ruff check`, `pyright` and `lint-imports` pass. Never `backend_gates.sh`, integration tests or the local stack: the owner's database is up on this Mac.
- **Proved by:** `tests/unit/test_debt_drawn.py` (a test per hard case), `tests/golden/test_debt_drawn_golden.py`, `tests/unit/test_masking_pictures.py`, `tests/api/test_viewer_assets.py`.

### Lane 2, the door and what is shared (`crew:frontend`)
- **Starts:** after wave 0.
- **Owns:** `wealth/prefs.ts`, `components/header/choice.svelte.ts`, `components/shell/AppShell.svelte`, `components/look/*` (not its two folders), `components/debts/*` and `components/debts/pops/**` (not `islands/`, `tickets/` or `samples/`), `components/records/DebtsScreen.svelte`, `components/records/Sheet.svelte`, `styles/look.css`, `src/app.css` (the styles index), and their tests.
- **Delivers:** the choice, the switch, the turn, `Reading`, `facts.ts`, `hide.ts`, the pop-ups, and the door that picks a look, or today's page without `drawn`. Also the two frame faults: a long name wraps in the Ask button, and a line under a title never begins with a dot. Also a sample view for lanes 3 to 6, dev server only, absent from a build.
- **Done when:** web checks pass, and every existing Debts test passes unchanged.
- **Proved by:** `look/turn.test.ts` (fetch before change, failure keeps the look, focus stays), `look/look.svelte.effect.test.ts` (turning keeps debt, month, tab and scroll), `debts/hide.test.ts`, `debts/facts.test.ts`.

### Lane 3, islands: the art and the Debts page (`crew:frontend`, extra effort)
- **Starts:** after wave 0. **Drawings:** `docs/design/reviews/MA-496/1b.js`, `1b.css`, `1b/debts.*`, `shots/1b`.
- **Owns:** `components/look/islands/**` and `components/debts/islands/page/**`. Entry: `page/Page.svelte`, taking `DebtsLookProps`.
- **Delivers first,** for lane 4, these signatures, then the page:
  - `Thing.svelte {kind, tone, beingBuilt?, width}`; `Stone.svelte {size, was?, tone, max}`; `Chain.svelte {links, gone, lit?, onpick?}`
  - `maths.ts`: `linksFor(months, monthsPerLink)`, `stoneSide(size, max)`, `skyLayout(debts, width)`. `max` is 186 on a laptop and 108 on a phone.
- **Done when:** web checks pass, and samples draw at 320, 390, 768 and 1440, light and dark.
- **Proved by:** `look/islands/maths.test.ts`, `debts/islands/page/page.test.ts` (five samples, 0, 1 and 25 debts, hidden).

### Lane 4, islands: a debt's page (`crew:frontend`)
- **Starts:** after wave 0, coding to lane 3's signatures. **Drawings:** `1b/mortgage.*`, `1b/homeloan.*`, `1b/card.*`.
- **Owns:** `components/debts/islands/debt/**`. Entry: `debt/Debt.svelte`, taking `DebtLookProps`.
- **Delivers:** the page for `repays`, `level`, `open`, `clear` and each card state. One link is a year for `repays`, half a year for `level` (a press reads its year), and a day for a card.
- **Done when:** web checks pass, and samples draw at the same widths.
- **Proved by:** `debts/islands/debt/debt.test.ts`, including a pencil's Save, Cancel and offline line in this layout.

### Lane 5, tickets: the art and the Debts page (`crew:frontend`, extra effort)
- **Starts:** after wave 0. **Drawings:** `1c.js`, `1c.css`, `1c/debts.*`, `shots/1c`.
- **Owns:** `components/look/tickets/**` and `components/debts/tickets/page/**`. Entry: `page/Page.svelte`, taking `DebtsLookProps`.
- **Delivers first,** for lane 6, these signatures, then the page:
  - `Scene.svelte {kind, seed, width, height}`, where the seed is the debt's id, never an amount; `Ticket.svelte {title, by?, kind, state: 'open' | 'cleared', children, stub}`; `Stops.svelte {stops: {id, at, title}[], on?, onpick}`; `Flap.svelte {text}`
  - `maths.ts`: `railPath(width, height)`, `strands(debts, at, scale)`, `curvePath(points)`
- **Done when:** web checks pass, and samples draw at the same widths.
- **Proved by:** `look/tickets/maths.test.ts`, `debts/tickets/page/page.test.ts` (the same cases as lane 3).

### Lane 6, tickets: a debt's page (`crew:frontend`)
- **Starts:** after wave 0, coding to lane 5's signatures. **Drawings:** `1c/mortgage.*`, `1c/homeloan.*`, `1c/card.*`.
- **Owns:** `components/debts/tickets/debt/**`. Entry: `debt/Debt.svelte`, taking `DebtLookProps`.
- **Delivers:** the curve with its plan and stops; the tower drawn and not drawn yet; the card, its statement slip and next stub; the thin ticket with no date.
- **Done when:** web checks pass, and samples draw at the same widths.
- **Proved by:** `debts/tickets/debt/debt.test.ts`, the same cases as lane 4.

### Who holds each shared file

| File | Holder |
| --- | --- |
| `test-ids.ts`, `records.ts`, `wealth/debt-drawn.ts`, `components/debts/samples/` | the lead, in wave 0, then frozen |
| `prefs.ts`, `choice.svelte.ts`, `src/app.css` | lane 2. A look's own css is imported by its component, not by the index |
| the stub's `debts.ts`, `openapi.json` | lane 1 |
| `api-types.d.ts`, `TestIDs.swift`, `docs/trace.json`, `PLAN.md`, `ARCHITECTURE.md`, `docs/backend/`, the boards, `web/CLAUDE.md` | the lead, at the join |

**Before the server is approved:** wave 0 and lanes 2 to 6 can start. They need only the contract and the samples. The boards come first if the plan's rule is kept (see Risks). Lane 1 waits.

**At the join, the lead:** regenerates the api types; adds `debts/drawn-golden.test.ts`, which draws every `debt-drawn` golden in both looks and holds `hide.ts` to `hidden.json`; then runs the web and backend gates.

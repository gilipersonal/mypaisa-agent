# Building the range and the islands (MA-496)

Arun, 29 Dec 2026, of the finished blend 1d: "Build debts". The drawing is the spec: `1d.js`, `1d/`, `1d.css` and the shared `../MA-497/kit/sheet.*`, `../MA-497/3a/{stuff,land}.js`, live after `python3 kit/build.py 1d` (views in `views/`), pictures in `shots/1d/`. What it is and why: `kit/blend.md`.
Where this page and the drawing differ, this page wins; where neither says, today's page does. It is the sister of Home and Assets (`../MA-497/build-plan.md`): one app, one light, one hand, one kind of sheet.

## The rules that decide

1. **The api works out every figure, length, share, month and sentence with an amount.** One optional field, `drawn`, on `GET /v1/debts` and `GET /v1/debts/{id}` (`web/src/lib/wealth/debt-drawn.ts`, `docs/backend/debts-page-design.md`). A page stacks and scales lengths into pixels, counts rows and turns an index into a place. It never adds, takes away or divides money, never reads a
   figure, a date or "pre-EMI" out of words, and never knows a debt by its id. What the drawing worked out by itself is now sent: `after`, `pct`, `shares`, `months[].less`, and on a loan's months `n`, `paid`, `interest`, `off`, `interestLeft`, `still`, `cut`.
2. **The door:** a page draws this when its document has `drawn` and `DEBTS_OPEN` (`components/debts/door.ts`); without either, today's page, unchanged.
3. **Nothing he picked before is lost.** Inside the new layout stand the app's own components, looking as the drawing has them: the pencils and the saved line (`EditFigure`, `Editor`, `SavedLine`, the outbox, MA-459), payouts' calendar leaves, History and every payment in a pop-up that scrolls (never on the Activity page), files that open beside the page, "from a file" on a figure,
   `Money`, `CountUp`, `Lit`, `lists/ShowAll` and `Popup`, the header with Ask, view and currency, the pause banner, the phone's crumb, a page's kept place.
4. **What a debt's end is:** `end.say` or `end.label`, never the `note` or `sub` of a row, which carry the record's own date. A card says "paid in full" with a day only when `paidDay` is sent. A statement's day that came with no statement is "not in yet" (`next.late`).
5. **Hidden amounts** (the switch): `hide.ts` turns `drawn` into the hidden form before any part sees it (every sheet as thick as the next and level to its last month, no `size`, `pct`, `cut`, `leftY`, bar or wave that gives an amount away; dates and counts stay), equal to the server's `hidden.json`. The order is by end date then name, never by size.
6. **3D only when it is drawn:** three.js comes by the dynamic import that MA-497's `world/open.ts` uses, after the page's figures; the flat drawing stands in the same box until then, and stays without WebGL, with `prefers-reduced-data`, or when the graphics are lost. Nothing is drawn at rest or out of sight. The range is paper: SVG, never 3D.
7. **Reduce Motion, a keyboard and a screen reader reach everything.** The picture is `aria-hidden`; the walker is one `role="slider"` with a spoken value; the picker is tabs; plates and marks are buttons; the sheets say it all.
8. **The web's own rules** (`web/CLAUDE.md`): Svelte 5 runes, `#lib/…` imports with extensions, tokens and never a hex value (the world's paint reads them at start, as `world/stuff.ts` does), 44 px, no em dashes, comments that say why. The drawing's dense js is not pasted in: port the thinking and keep its numbers.

## The parts (nobody edits another's)

Paths start at `web/src/lib/` unless they say otherwise.

| Lane | Owns |
| --- | --- |
| server | `backend/**` with `backend/openapi.json`, the goldens; `api-types.d.ts`; `stub/debts.ts`, `stub/golden-debts.test.ts` |
| ridge | `components/debts/ridge/` (`Ridge.svelte`, `Small.svelte`, their maths and hand), `styles/debts-ridge.css` |
| things | `world/debts.ts` (the ten models and the raft), `components/debts/isle/` (`Isle.svelte`, `plastic.ts`, `flat.ts`, `look.ts`) |
| sky | `components/debts/sky/` (`Sky.svelte`, its row, chain and letting go), `styles/debts-sky.css` |
| Debts page | `components/debts/page/`, `components/records/DebtsScreen.svelte`, `components/debts/{hide,facts,reading.svelte,props}.ts`, `styles/debts-page.css` |
| a loan's page | `components/debts/loan/` (`Debt.svelte`, the frame of every debt's own page; `Repays.svelte`), `components/debts/bits/` (what the pages share: stats, events, details, chips, the walk's steps), `components/records/Sheet.svelte`, `styles/debts-loan.css` |
| level, open and cleared loans | `components/debts/level/` (`Level.svelte`, `Open.svelte`, `Clear.svelte`), `styles/debts-level.css` |
| the card | `components/debts/card/` (`Card.svelte`), `styles/debts-card.css` |
| boards | the two v7 board files of 1d, `boards/` here |

The lead's, frozen: `wealth/debt-drawn.ts`, `components/debts/{parts,door}.ts`, `components/debts/samples/`. A hole is filled with the simplest additive answer and named in the report. `test-ids.ts` and `ios/MyPaisaCore/Testing/TestIDs.swift` take new ids only under one `MA-496` block, each lane adding its own lines. MA-497's files
(`world/*` but `debts.ts`, `components/{isles,sheets,home,records/isles}/`) are used as they are and never edited: they are being finished in another checkout; a change one needs goes in the report.

### `components/debts/parts.ts`

`Ridge.svelte` takes `RidgeProps`, `Small.svelte` `SmallRidgeProps`, `Isle.svelte` `IsleProps`, `liveIsle(look, { size, night })` gives a `LiveIsle`, `Sky.svelte` takes `SkyProps`. `isle/look.ts` exports `looksOf(debts: DebtOnPage[]): Map<string, DebtLook>` (from `kind`, `beingBuilt` and the order they came in) and `lookOf(debt: DebtDrawn): DebtLook`. Sky lies over Ridge in one host, and the page passes
Ridge's `onframe` view on to it. **Only the hand's own mover speaks:** a page that sets `at` or `front` hears nothing back, so there is no loop. The page holds the state: `front`, `near`, `at`, `lifted`, `folded` (what `ends` has before `at`), one `Reading`.

### A debt's own page

`Sheet.svelte` draws `loan/Debt.svelte` when the sheet has `drawn` and the door is open. `Debt.svelte` keeps the head, Update, Ask, chips, the lock line, stats with pencils, events, history, details, files; and in the picture's place draws, by `drawn.draw`: `Repays` (`way: 'repays'`), `Level`, `Open`, `Clear`, or `Card`. Each picture takes
`PictureProps` (`loan/picture.ts`, written by the loan lane in its first ten minutes): `{ sheet, drawn, reading, hidden, wide, height, onsheet }`, draws its own standing sheet's head and first lines through the snippets the frame gives it, and tells the frame which row of the events it stands at.

## The pages

As drawn. What today's page has that the drawing leaves out goes in the place its neighbours suggest, never nowhere:

| Today | There |
| --- | --- |
| Total, other currency, three facts, count-up | over the range; how it is worked out behind the i button, with `rateNote` |
| The run-off by month: drag, arrows, Page, Home, End, Esc | the walker |
| By kind, a kind's address, Show all, search | Every loan; `/debts/kind/<kind>` opens its list over the page |
| By member with its note, "See Mashu's view" | Whose: each member's own range (`shares`), press for theirs alone |
| Coming up | calendar leaves, three rows and the rest in the pop-up |
| The credit card | on its raft in the sea; its facts one press on; its own page |
| A debt: every stat, event, history, detail, file, what-if, call-out, pencil, saved line | its own page |
| Loading, error with Try again, nothing owed, a record that is missing, paused | as today, in the new page's shapes |

- **25 debts, 1 debt, only a card that owes nothing, a loan with no end, one with only a date:** each is drawn and tested. The picker scrolls; at most five plates on the picture.
- **On a laptop** the page is no taller than it must be (the drawing's 1,406 px is over; aim for 1,250 at 1440 wide), and the first chains hang better than the drawing's: they are its weakest part.
- **Widths:** 320, 390, 768, 1024, 1440, 1920. No sideways scroll. A finger along the range still lets the page scroll up and down.

## Tests

Pure maths apart from components, each tested in Node: the range's places and folds, the row, the chain, the models (triangles and meshes, no NaN, the same seed the same thing), `hide.ts` against `hidden.json`, `look.ts`. Components as the app's others are (`render` to a string; `.svelte.effect.test.ts` for effects). A title starts `MA-496:` and says what it proves. Coverage stays over 90% with no new exclusion. Only the
made-up household's figures.

Lanes run only their own checks: `corepack pnpm@12.16.1 --dir web exec vitest run <their files>`, `… exec eslint <their files>`, `… exec prettier --check <their files>`, `… exec svelte-check --tsconfig ./tsconfig.json` (whole; report only their own errors). The join runs the gates.

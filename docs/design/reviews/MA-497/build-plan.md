# Building the turning islands (MA-497)

Arun, 29 Dec 2026, of the finished blend 3a: "Yes build it". The drawing is the spec: `3a.js`, `3a/`, `3a.css`, `kit/sheet.*`, live after `python3 kit/build.py 3a` (views in `views/`), pictures in `shots/3a/` of the MA-496 worktree
(`/Users/arundutta/projects/mypaisa-agent/.claude/worktrees/MA-496/docs/design/reviews/MA-497/shots/3a/`). What it is and why: `kit/blend.md`. Where this page and the drawing differ, this page wins; where neither says, today's page does.

## The rules that decide

1. **The api works out every figure, share, length and sentence with an amount.** One new optional field, `isles` (`web/src/lib/wealth/isles.ts`, `docs/backend/isles-design.md`), on Home's page document and on Assets' document. The page draws.
2. **The door:** a page draws the islands when its document has `isles`; without it, today's page, unchanged. So both live side by side until the join.
3. **Nothing he picked before is lost.** The drawing stands for the picture, the sheets and the order of things. Where it shows something the app already has with a behaviour he picked, the app's own component is used inside it, not the drawing's copy: the payouts' calendar leaves that
   turn over (MA-481, MA-483), money that travels to what explains it (MA-484), figures that light up (`records/change/Lit.svelte`), the two tags and their pop-up (`records/tags/`), How it got here (`TrailCard`), the XIRR working (`XirrWorking`), Needs a look, Maturing next, the
   long lists that open over the page (`lists/`). Change how they look only where the drawing needs it.
4. **The web's own rules** (`web/CLAUDE.md`): Svelte 5 runes, `#lib/…` imports with extensions, tokens and never a hex value (the world's own paint is the one exception, and it is read from the tokens at start: `stuff.ts`), test ids in both files, 44 px, no em dashes, comments that say why.
   TypeScript is written to be read: the drawing's one-line js is not pasted in.
5. **Hidden amounts** (the switch, or a viewer's copy: `isles.even`): every island, thing and stone the same size, bars gone, no share said that gives an amount away; `privacy/` and `maskedMoney` as everywhere.
6. **3D is loaded only when it is drawn:** `import('three')` inside `world/open.ts`, after the page's figures; the drawn world shows first and stays when WebGL is missing, `prefers-reduced-data` is set, or the graphics are lost. Nothing is drawn at rest or out of sight.
7. **Reduce Motion, a keyboard and a screen reader** reach everything: the picture is `aria-hidden`; the picker (tabs), the plates (buttons), the slider and the sheets say it all.

## The parts (nobody edits another's)

| Lane | Owns |
| --- | --- |
| world | `web/src/lib/world/world.ts`, `ring.ts`, `camera.ts`, `sky.ts`, `hand.ts`, `open.ts` (picks 3D or drawn), `web/src/lib/components/isles/Islands.svelte`, their tests |
| models a | `web/src/lib/world/stuff.ts`, `land.ts`, `models.ts` (the table of makers), tests |
| models b | `web/src/lib/world/pensions.ts`, `cash.ts`, `investments.ts`, `deposits.ts`, tests |
| drawn world | `web/src/lib/world/flat/`, `web/src/lib/styles/isles-flat.css`, tests |
| sheets | `web/src/lib/components/sheets/`, `web/src/lib/styles/sheets.css`, tests |
| server | `backend/…`, `backend/openapi.json`, `web/src/lib/api-types.d.ts`, the goldens, the stub's parity, `docs/backend/isles-design.md` |
| Home | `web/src/lib/components/home/isles/`, `HomePage.svelte`, `web/src/lib/components/isles/{Picker,Plates,plates.ts,MiniIsle,shared bits}`, `web/src/lib/styles/isles.css`, `isles-home.css`, tests |
| Assets | `web/src/lib/components/records/isles/`, `AssetsScreen.svelte`, `web/src/lib/styles/isles-assets.css`, tests |
| boards | `docs/design/app-v1/Web v7 · Home and Assets, islands 3a.dc.html`, `docs/design/ios-v1/iPhone v7 · Home and Assets, islands 3a.dc.html`, `docs/design/reviews/MA-497/boards/` |

`web/src/lib/world/types.ts` and `web/src/lib/wealth/isles.ts` are the contracts: the lead's. A hole is filled with the simplest additive answer and named in the report. `web/src/lib/test-ids.ts` and `ios/MyPaisaCore/Testing/TestIDs.swift` take new ids only under one `MA-497` block, each lane adding its own lines.

### `<Islands>` (`components/isles/Islands.svelte`)

Props: `isles: Isles`, `month?: MonthPose`, `front` (bindable `KindId`), `level` (bindable 0, 1, 2), `thing` (bindable record id or null), `part?` (a member's or country's), `light?`, `hidden`, `sun?`, `pad`, `label`, `onpick(Pick)`, `onframe()`, `children` (what lies over the picture; it gets `at(id)`, `arc(t)`, `real`).
It turns `Isles` into the world's options, follows the theme, Reduce Motion, size and visibility, keeps one world for its life, and moves it when a prop changes; a swipe sets `front` or `thing`. Under a test (no DOM) it draws its fallback markup.

### `Sheet`

`sheets/Stand.svelte`: `height` (bindable `'low' | 'half' | 'full'`), `heights`, `label`, `tone?`, snippets `head` and `body`, `onheight(px)`, `onswipe(1 | -1)`; on a wide page (from 760 px of page) it is a card in the flow with no grabber. `sheets/Over.svelte`: `open` (bindable), `title`, `sub?`, `tone?`, snippets, on bits-ui's Dialog as
`lists/Popup.svelte` is; from the bottom on a phone, a panel or window on a wide page; never a third. `sheets/drag.ts` holds the maths (rubber, throw, nearest height), pure and tested. The phone's sheet stands above the app's own tab bar (`shell/AppShell.svelte`) and under a dialog.

## Tests

Every pure module is tested in Node (ring, camera framing, hand, drag, plates' placing, the models: triangle and mesh limits at 1, 5, 30 and 200 records, no NaN, things inside the island, the same seed the same island, three.js runs in Node without a canvas). Svelte parts are tested as the app's others are (`render` to a string, `.svelte.effect.test.ts` for effects). What needs a
canvas or a finger is kept thin in `world.ts`; coverage stays over 90% with no new exclusion but `world/world.ts` if it cannot be avoided, named in the report. A test's title starts `MA-497:` and names what it proves. Only made-up figures: household-v5 and the goldens.

Lanes run only their own checks: `corepack pnpm@12.16.1 --dir web exec vitest run <their files>`, `… exec eslint <their files>`, `… exec prettier --check <their files>`, `… exec svelte-check --tsconfig ./tsconfig.json` (whole; report only their own errors). The join runs the gates.

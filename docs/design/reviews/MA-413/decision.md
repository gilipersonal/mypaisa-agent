# MA-413: menus that stand clear of the page, an options round

Fri 11 Dec 2026.

## The request, in Arun's words

With a screenshot of the header's Whose view menu open over one asset's sheet, in dark:

> "When drop downs appear, it seems to get lost in the background for visibility... can we do something (both in light
> and dark mode"

## Today

Every web menu is one popover, `.vpop` in `web/src/lib/components/header/header.css`: background `--mp-surface`, edged by
`0 0 0 1px var(--mp-line)` and `--mp-shadow` twice (Increase Contrast steps the edge to `--mp-ink-3`). The cards under it
are also `--mp-surface`, so the menu's paper is the card's paper: 1.00:1 fill to fill in both themes. In dark the hairline
is 1.31:1 against the card (1.09:1 at 25% brightness) and a black shadow on near-black barely shows, so the menu's rows
run into the sheet's own title and figures behind them; in light it is white on white with the same 1.31:1 hairline. The
menus that use it: the header's pills (whose view, currency, appearance), the Assets and Audit filter pills
(`.vpop.au-pop-w` in `web/src/lib/styles/audit.css`), Activity's day menu and the Projection's title menu. Under 600 px
each is a sheet over a scrim (`.vsheet`, `.mp-scrim`).

The screenshots of today: `current/assets-sheet-whose-view-dark.png` and `current/assets-sheet-whose-view-light.png`.

## Where it lives

- The round's page: `options.html` in this folder (one tab per option, each loading its board), published as a
  private Claude Artifact with root `docs/design`: https://claude.ai/artifact/UMVyAb2Hh1gmd1f7efvJWs (version
  1797025846-af57, 11 Dec 2026).
- The boards, each a new file; no existing board is changed:
  - `app-v1/Web v5 · Menus 1a.dc.html`: option a, raised paper (recommended).
  - `app-v1/Web v5 · Menus 1b.dc.html`: option b, dim the page.
  - `app-v1/Web v5 · Menus 1c.dc.html`: option c, edge and band.
- Each board draws, at 1440 in light and dark, Whose view open over Home, Reading's sheet on Assets (t1) and the currency
  menu on Audit, over a card's edge and the bare ground (t2); the sheet at 390 in light and dark and at 320 in dark (t3);
  and one note (t4): the CSS in words, any token, the contrast on the menu's own fill, Increase Contrast, Reduce
  Transparency, the phone's sheet and the states.
- `tokens.css`: the snapshot of `docs/design/ds-v1/tokens.css` on the day. The round changes no token; options a and b
  each propose tokens (below).
- Figures: household-v5's golden Assets page (87 assets, £1,178,527 on Wed 2 Dec) and Home, Reading's sheet (£415,000),
  from `backend/tests/golden/assets/`; the people are the stand-ins Akash, Mashu and Mani. Every board is marked
  Illustrative.
- Contrast is the WCAG 2.2 ratio, then the same at 25% brightness (each luminance times 0.25, the 0.05 of room light
  kept, as MA-181 set). Targets: primary 7:1 and 4.5:1 dimmed, secondary 4.5:1 and 3:1, an edge or mark 3:1 and 1.8:1.

## The options

### a. Raised paper (recommended)

The menu gets its own paper and shadow: `--mp-raised` (#FFFFFF light, #263041 dark, over the cards' #151C27),
`--mp-raised-line` (#C9C2B7, #4C576B), `--mp-raised-hover` (#F0EDE8, #303A4A) and a three-layer `--mp-shadow-raised`
with a faint lit top edge in dark. Nothing behind the menu changes. The 390 sheet takes the same paper. Increase Contrast
steps the edge to `--mp-ink-3`; Reduce Transparency changes nothing (a web menu is paper, never glass).

- Numbers: primary text 17.92:1 · 5.75 light, 12.16:1 · 4.85 dark; secondary 7.59 · 4.16, 8.22 · 3.49; hovered row
  primary 15.34 · 5.03, 10.51 · 4.60. Paper against the card 1.00 light, 1.29 dark (today 1.00); edge against the card
  1.77 · 1.61 light, 2.35 · 1.39 dark (today 1.31 · 1.26 and 1.31 · 1.09).
- Best at: fixing the cause where Arun saw it (in dark the menu is no longer the card's colour); stays a light popover
  with no scrim or lock; one rule for every menu.
- Gives up: four new tokens with their copies and iOS colour assets; the edge alone is not 3:1, the separation is the
  paper and shadow together; in light it leans on the shadow.
- Proposes: `--mp-raised`, `--mp-raised-line`, `--mp-raised-hover`, `--mp-shadow-raised`. The brief's #222B3A was
  lifted to #263041 for a clearer step off the card while primary text stays over 4.5:1 at 25%.

### b. Dim the page

Today's paper with a firmer edge (`--mp-track`), and while a menu is open the rest of the window dims under
`--mp-scrim-menu` (rgba(0,0,0,.45) dark, rgba(20,23,31,.16) light); the pill that opened it stays lit; a click on the
scrim only closes the menu. The 390 sheet is unchanged. Increase Contrast deepens the scrim (.6 and .28) and steps the
edge to ink-3; Reduce Transparency keeps the scrim (no blur).

- Numbers: menu text as today (17.92 · 5.75, 15.67 · 5.26). The page's text under the scrim falls to 12.80 · 4.31 light
  and 5.33 · 2.16 dark on its card; the paper stands 1.40 · 1.33 light and 1.12 · 1.03 dark off the dimmed card; the edge
  1.29 light, 2.39 dark against it.
- Best at: the strongest quieting of the page in dark; the same idea as the phone's sheet; one token.
- Gives up: every menu becomes a small modal (no scroll or click-through while open) and the window flickers dark for each
  quick choice; in light it does least; each menu's component changes (a scrim and a spotlight in its portal), not only
  the CSS.
- Proposes: `--mp-scrim-menu`.

### c. Edge and band

No new token: a 1.5 px outline in `--mp-ink-3`, the heading on a `--mp-surface-2` band across the top, the checked row on
`--mp-hold-bg` with its tick in `--mp-hold`. The 390 sheet puts its grabber and heading on the band; no outline there.
Increase Contrast makes the outline 2 px of `--mp-ink`; Reduce Transparency changes nothing.

- Numbers: menu text as today; heading on the band 6.50 · 3.64 light, 9.41 · 3.65 dark; checked row primary 15.12 · 4.97,
  13.49 · 5.02; outline against the card 5.42 · 3.49 light, 8.36 · 3.14 dark, against the ground 4.94 · 3.22, 9.38 · 3.24.
  Against the navy hero in light (a menu on Home) 2.97 · 1.60, a hair under 3:1, though the white paper is 16:1 off it.
- Best at: an edge that passes 3:1 almost everywhere, and the smallest change (CSS only, `header.css` and `audit.css`).
- Gives up: it reads drawn rather than lifted; nothing else floating in the app has an outline; in dark the rows still sit
  on the sheet's colour.
- Proposes: no token.

## What the build would touch

`web/src/lib/components/header/header.css` (`.vpop`, its rows and footer, `.vsheet`, the Increase Contrast rule) in every
option; `web/src/lib/styles/audit.css` for 1c's pressed rows; for 1a and 1b the proposed tokens in `ds-v1/tokens.css`
and its copies (app-v1, ios-v1, `web/src/lib/styles/tokens.css`) and, for 1a's colours, the iOS colour assets through
`scripts/ios_tokens.py`; for 1b also `PillChoice.svelte`, `audit/FilterBar.svelte`, `audit/ActivityPage.svelte` and the
Projection's title menu. Not in this round: the Plans row menu (`.pmenu`), the Admin center's people menu, the XIRR
popover (`.xw-pop`) and the ⌘K palette, which float on their own styles; the pick could be carried to them.

## The pick

Pick: **1a, raised paper** (Arun, 11 Dec 2026: "1a").

Built on this branch: the four tokens (`--mp-raised`, `--mp-raised-line`, `--mp-raised-hover`, `--mp-shadow-raised`)
in `ds-v1/tokens.css`, its app-v1 and ios-v1 copies and `web/src/lib/styles/tokens.css`, and the iOS colour assets
(`scripts/ios_tokens.py`, which skips the shadow as it skips the card's); every web menu on the raised paper: the
header's and Audit's (`.vpop`, `header.css`, `audit.css`), the phone sheet (`.vsheet`, Audit's `.au-fsheet`), the
Projection's title menu (`.tpop`), the Plans row menu (`.pmenu`) and the Admin people menu (`.ad-menu`), each row's
hover on `--mp-raised-hover`. The XIRR popover (`.xw-pop`) is a small dialog, not a menu, and keeps its paper.

# MA-371: wave 1 of the web UI, an options round

Tue 1 Dec 2026.

## The request, in Arun's words

1 Dec 2026, asked "is all UI done?" and shown 69 web stories with no UI yet: "lets build all the UI for webapp and
PWA". Then "Start wave 1". Browser only (his rule of 1 Dec 2026): desktop 1440 and phone 390, light and dark; iPhone and
iPad follow the picks when iOS starts.

Before drawing, MA-35's three open questions were settled (Arun, 1 Dec 2026): any admin may resume a pause; the first-run
setup's answers are saved as they are given; Pause and privacy act at once from You, the two exceptions to the
card-and-Confirm rule. ARCHITECTURE §2 and the trace say so.

## Where it lives

- The round's page: `options.html`, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/4Cab3RsBHJE5S86zBavqTu (published Tue 1 Dec 2026).
- The boards, in this folder, each with `?embed=<option id>`:
  - `a · Cards and Ask.dc.html` (MA-80): a1 Ask in the page head (recommended), a2 Ask on every card, a3 the chat knows
    the page.
  - `b · Chat basics.dc.html` (MA-35): b1 a card per step and chips that follow the conversation (recommended), b2 one
    setup card and a command tray.
  - `c · A file in the chat.dc.html` (MA-37): c2 a "What the file says" fold (recommended), c1 source lines inline, c3 the
    file beside the card; shared states `cs`.
  - `d · What changed this week.dc.html` (MA-40): d1 by day, every change (recommended), d2 by member, d3 the week in a
    few lines.
  - `e · Portfolio and Confirm cards.dc.html` (MA-34, MA-36): e1 a compact list and the built Confirm card
    (recommended), e2 a summary tile, e3 two columns on the desktop.
  - `f · Correct in place.dc.html` (MA-201): f1 in the row (recommended), f2 a popover, a sheet below 600 px.
  - `g · Delete and restore.dc.html` (MA-309): g1 before → after, line by line (recommended), g2 one verdict with the
    figures in a fold, g3 the changed cards previewed; shared states `gs`.
  - `h · Currency check.dc.html` (MA-156): h1, the 25 Oct pick 1b carried into today's sheet with its four undrawn
    states; no pick needed.
- `tokens.css`: the snapshot of `docs/design/ds-v1/tokens.css` on the day; the round changes no token. Part g proposes a
  destructive (red) Confirm, new to the design system if picked.
- The boards were drawn from generators kept outside the repo; they are flat files and are the record.

Each part's questions only Arun can answer, with the suggested answer, are on the round's page.

## Found along the way

- MA-372: Hide amounts leaks in the built chat cards (the Technical fold's units and rate, a typed amount with no sign,
  the guided purchase's Units row) and in the in-place editor, which fills its field with the real figure.
- MA-373: two picked boards whose figures disagree with their own lists (Assets and debts 1a's Parag Parikh sheet;
  Overview cards' phone Home).
- MA-356 (comment): `ds-v1/lucide.js` joins icon paths with a relative `m`, so ten icons draw wrong on the boards.

## The pick

Waiting for Arun.

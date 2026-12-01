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

Tue 1 Dec 2026, Arun, in answer to the round's questions: **a1, b1, c2, d1, e1, f1, g1** (each the recommended
option), h1 stands as the 25 Oct pick 1b, and "Take all suggested": every suggested answer on the round's page stands.

- a1 (MA-80): Ask in each page's head puts the question in the composer, and "Why?" does the same; Activity and Files
  get an Ask, the Admin center does not; /web copies its address.
- b1 (MA-35): a holding named at setup step 2 gets its own card and Confirm; a member who is not an admin may not pause
  (her own quiet hours are offered); an invited member gets a short setup, how often to be told things; Hide amounts
  from the chat has no audit row; "pause" typed offline waits in the outbox.
- c2 (MA-37): a file from a member who is not an admin is kept, the admin is told and can read it into a card from
  Files; a PDF's password may be typed in the composer, sent once and never stored; a file dropped on a page opens the
  chat; offline a file fails with Try again.
- d1 (MA-40): "this week" is the last seven days; file openings are counted, not listed; a member sees only what she
  may, with no hint of more; the chips follow the conversation; the asker is "you".
- e1 (MA-34, MA-36): Undo for admins until the record next changes; pensions and the SIPP stay off the Portfolio card;
  its tabs follow the head's whose-view pill; a member who is not an admin sees no Confirm card.
- f1 (MA-201): "Show this figure" under Hide amounts; offline corrections queued; Home's pencils on the check-in's
  figure and Largest assets' values.
- g1 (MA-309): deleting a debt first asks "paid off, or added by mistake?"; a plan item paying the deleted record pauses
  and returns with it; every delete takes the second check; Audit offers admins "Restore it in the chat"; a red
  Confirm for deletes only.
- h1 (MA-156): the NAV stays visible under privacy; the refusal does not name the mismatch; the web board settles the
  browser half of the privacy item, the iPhone half waits for iOS.

ARCHITECTURE §4.10 and §8.4 say so. The picked frames are carried into `app-v1/` as `Web v4 · Ask and card links`,
`Chat basics`, `A file in the chat`, `What changed this week`, `Portfolio and Confirm cards`, `Correct in place`,
`Delete and restore` and `Currency check`.

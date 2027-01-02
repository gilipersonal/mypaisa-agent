# QA: MA-501 to MA-505, the four picked designs built in the browser

## Run

- **When and who asked:** 2 Jan 2027. Arun: "Yes", to: sync, scan and raise the PR, then review first.
- **What was run:** `48c70b35`, as `vite preview` serves the built app, against the server's own code on made-up
  households.
- **How:** four `crew:qa-web` lanes by hand in Chromium and WebKit, from 320 to 1920 wide, light and dark, with a mouse,
  touch events and the keyboard alone: Home; an asset's page; Debts and a debt's page; the search and the pictures.
- **Not started:** the Playwright suite, and `qa-web.yml` (Argos and axe), which runs only when Arun asks for it.

## Result on `48c70b35`

Not clean: 8 faults that block, 13 others of weight (P2) and 16 small ones (P3).

| Acceptance | Result |
| --- | --- |
| MA-501 2, 5, 7: every kind has its picture, the page fills its space, nothing draws at rest | pass |
| MA-501 3, 6: true to the record, hidden amounts give nothing away | fail (QA-a1, QA-a2) |
| MA-501 4: every fact and control of the old page | in part: a save could not be tried |
| MA-502 4, 5: one press and the keyboard, nothing found, hidden amounts | pass |
| MA-502 2, 3, 6: finds while typing, goes straight there, 1 record to 200 | in part (QA-s1, QA-s2, QA-s3, QA-s4) |
| MA-503 3: a picture says what it is | pass |
| MA-503 1, 2, 4 to 6: every kind, everywhere it stands | in part: the kinds no made-up household held were not seen |
| MA-504: one glance, the keyboard, Reduce Motion, no 3D, hidden amounts, a viewer | pass |
| MA-504: figures true, every size, a finger | fail (QA-h1, QA-h2, QA-h3) |
| MA-504: Assets does not change | not tried |
| MA-505: dark, Reduce Motion, no 3D, hidden amounts, a viewer, back and forth | pass |
| MA-505: the rest | in part (QA-d1) |

## What it found, and was fixed

The eight that blocked:

- **QA-h1** a tap on a loan's cloth on a phone opened its sheet and closed it again. A picture is pressed on the click
  now, on Home, Assets and Debts.
- **QA-h2** a day that paid six deposits counted three. No day of payouts is split.
- **QA-h3** payout amounts ran under the next leaf from 820 to 1180 px wide. The leaves take the room there is.
- **QA-a1** on ten fixed deposits the large figure and its sentence disagreed. See the server's change below.
- **QA-a2** with amounts hidden, the mask's size told how many digits it hid. It has one size (also R1-f201).
- **QA-d1** Show all payments lay under the ruler on a laptop. Every control was tried at 49 points: nothing lies on one.
- **QA-s1** and **QA-s2** amounts were cut off on the search's tiles, and its buttons closed it in Safari. 4,560 amounts
  were measured at 12 widths in each engine and none is cut; each button was pressed by mouse, finger and sheet.

The others, QA-a3 to a7, d2 to d9, h4, h5, h7 to h10 and s3 to s11, are fixed in the same change, each with a test that
carries its id, but for three older than this work that are fixed beside it: the tab bar's lost blur in Chromium (h6 and
s11), the household's own day on Assets (s10) and a monthly payment's sign (a7).

## Not covered

- A save with the pencil, and Assets as a viewer: the made-up server allowed neither then. One that does is ready for the
  next pass.
- Safari on a real iPhone, and the app added to a phone's home screen.
- A real screen reader, text at 200% on a real browser, and 25% brightness by eye.
- Argos and axe.
- The iOS app, whose screens wait for Arun's word.

## Verdict

Not clean on `48c70b35`. The fixes have not been through QA again: the merge question offers it.

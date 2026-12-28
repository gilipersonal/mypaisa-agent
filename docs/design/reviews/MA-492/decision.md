# MA-492: figures that rise or fall, made to catch the eye

## The request

Arun, 27 Dec 2026: "home assets and let's make all the numbers, the letters, like increasing or decreasing, those kind of facts. When the
numbers increasing, make it more colorful and relevant. See how you can make them more eye-catching." Then: "Parallelize our work and get
all these things done concurrently as much as possible, as fast as possible. Roll your best skills, and if nothing is present, check on the
internet. Apple's human in UI guidelines, interface guidelines, and see what's best can be done. Make sure the UI look and feel and everything
is up to date."

## What was wrong

- **Assets:** a rise is a 13 px green figure with a small triangle under the value, and a large one looks like a small one.
- **Home:** nothing says that anything rose or fell, though the page holds it: what is owed falls month by month as net worth rises, and each loan
  empties.

## The meaning, the same in every option

The arrow is the direction, the colour is what it means for the household, and the words say it. An asset up is green, an asset down is red. **A debt
coming down is ▼ and green, "less owed".** Until now green and red meant only a rise and a fall (Arun, 22 Dec 2026, MA-468); this changes nothing for an
asset and stops a debt being paid off from reading as a loss. It is his to confirm with the pick.

Apple's guidelines bearing on the round are in `../MA-489/kit/apple.md`.

## The options

| Option | What it is | Best at | Gives up |
| --- | --- | --- | --- |
| **3a Lit figures** (recommended) | Every rise or fall is a solid green or red badge with a bold arrow as tall as its figure; under 10% small, 10 to 50% medium, 50% and over large | Being seen at once, on a phone at low brightness too | Quiet: it is the strongest use of colour, and an open badge covers what is under it |
| **3b It climbs** | Every figure that moved stands on the slope it climbed, as high as the per cent it moved | Showing how big a move was before the figure is read | Small moves look small, and most are; up to 5% more page |
| **3c The row takes the colour** | A row fills with green as far across as it rose, a full row being 100%, and with red from the right if it fell | Seeing which records lead across a list | Calm: a long list is a lot of green, and words sit across two colours |

`kit/check.cjs` passes all three on both pages, on a laptop, a phone and the iPhone, in light and dark, at full and 25% brightness. Not tried on a real iPhone or with a screen reader.
Not sent by the server today, and worked out in the drawings: the household's gain where it is on record, what went into the homes, and each month's change (`docs/backend/asset-page-design.md`, 4).

Shown to Arun with MA-489's pages, at https://claude.ai/artifact/LfN3tjEcMJg1qDc3xNyUPc.

## How the options are drawn

The app's own Home and Assets, lifted from the running web app with made-up names and figures (`kit/capture.cjs`; every call to the server is answered from
`backend/tests/golden`), with each option's css and js over it (`kit/build.py`), on a laptop, in a phone's browser and inside the iPhone. `kit/check.cjs` plays
each one and refuses text under the limits of MA-181 at full brightness and at 25%, at rest and while it moves.

## The pick

Arun, 28 Dec 2026: "Yes, build 3a". **3a, Lit figures**, with its meaning: the arrow is the direction, the colour is what it means for the household, and
the words say it, so a debt coming down is a green ▼ "less owed". Not picked, and kept here as the record: 3b and 3c.

28 Dec 2026: on a closed kind's row a press anywhere opens the kind, and the badge's note opens once the kind is open (found by the review: on a phone the badge covered the middle of the row).

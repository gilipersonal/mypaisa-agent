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

## How the options are drawn

The app's own Home and Assets, lifted from the running web app with made-up names and figures (`kit/capture.cjs`; every call to the server is answered from
`backend/tests/golden`), with each option's css and js over it (`kit/build.py`), on a laptop, in a phone's browser and inside the iPhone. `kit/check.cjs` plays
each one and refuses text under the limits of MA-181 at full brightness and at 25%, at rest and while it moves.

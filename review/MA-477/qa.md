# QA: MA-477, Home leads with total wealth, what is owed and net worth

## Run

- **When and who asked:** 25 Dec 2026. Arun: "Test and review first".
- **What was run:** the tree that follows `f037042e` with review round 1's fixes in it, against stub mode on household-v5
  (`scripts/local/stack.sh up`), as `vite preview` serves the built app.
- **How:** the whole Playwright suite, `@smoke`, `@regression` and `@sweep`, in Chromium and WebKit, at 390 x 844 and
  1440 x 900, light and dark, and at every width of the sweep (320 to 1920). The lead ran it.
- **Not started:** `qa-web.yml` (Argos and axe), which runs only when Arun asks for it.

## Result

304 tests: 286 passed, 0 failed, 18 skipped, 0 flaky.

| Acceptance | Passed | Failed | Skipped |
| --- | --- | --- | --- |
| AC1 the headline, and its links to Assets and Debts | 16 | 0 | 0 |
| AC2 the line agrees with Debts | 24 | 0 | 0 |
| AC3 picking a month moves the page | 52 | 0 | 4 |
| AC4 a kind, a member, a country | 16 | 0 | 0 |
| AC5 amounts hidden, and a viewer's copy | 16 | 0 | 0 |
| AC6 the page's states and currencies | 16 | 0 | 0 |
| AC7 it fits, 320 to 1920 | 8 | 0 | 0 |
| AC8 a name opens its record | 8 | 0 | 0 |
| AC9 a touch, a mouse and a keyboard | 10 | 0 | 6 |
| AC10 44 px targets, Reduce Motion | 12 | 0 | 4 |
| AC11 nothing is created on Home | 8 | 0 | 0 |
| The shell (MA-304) and the head's pills (MA-475) | 100 | 0 | 4 |

AC12 is the design round's: three options were drawn and Arun picked 1a before any code (`docs/design/reviews/MA-477/`).

The skipped tests do not apply to the project they were skipped in: the mouse at 390, the finger at 1440, the 44 px measure at
1440, and MA-475's 600 to 1280 px at 390. A real finger's slide can be sent in Chromium alone, so in WebKit it is held by the
unit tests of `slide.ts`.

## What it found, and was fixed

- The total's link to Assets, new in this round, was 24 px high: it is 44 px now.
- A loan's name was 42 px high at 390: 44 px now.
- On a laptop the cards below moved up by 40 px while the line was slid, as a loan's name went lighter and wrapped
  differently: they keep their height now, and a test holds it.

## Not covered

- Safari on a real iPhone, and Home added to a phone's home screen.
- Argos and axe.
- The iOS app, whose Home waits for Arun's word (MA-208).

## Verdict

Nothing blocks the merge.

# MA-483 and MA-484: a tapped payout, and how the pages move

## The request

Arun, 25 Dec 2026: "for home page, assets and debts page. I want some more motion graphics interactiveness on them using
Claude's latest skills and techniques. At the same time, maintain the UI UX experience. You have the best skills. Use them as the
payout on a home screen. It's okay, but when I click on them, it shows all the payouts at once. Not that sensible and
contextual. Better it and give me some designs." And, the same day: "keep in mind both iOS, mobile and desktop screens in mind
and visibility on mobile apps in low screen brightness like we did before".

## What was wrong

- **A tapped payout.** A calendar leaf takes Home to its month (MA-477, MA-481). When every payout listed falls in one month, one
  press tears every leaf, so the answer is about the month and never about the payout pressed.
- **The pages.** Home, Assets and Debts arrive and then mostly change colour or filter. Little shows where money sits, where it
  came from or where it goes.

## How the options are drawn

Each option is the real page, lifted from the running web app with made-up names and figures (`kit/capture.cjs`), with the
option's own css and js over it (`kit/build.py`): on a laptop (1440), in a phone's browser (390) and inside the iPhone (402), in light
and dark. `kit/check.cjs` plays each one and refuses text under the limits of MA-181, at full brightness and at 25%, at rest and
while it moves. No gate runs on boards (MA-303); this is the round's own check, because Arun asked for low brightness.

## Where the round stands

Stopped by Arun on 25 Dec 2026 ("Stop all work for now"), before any option was drawn. Ready: the lifted pages, the kit, the
brief with the six ideas (`kit/brief.md`), and the page they are picked from (`options.html`; its words come from
`kit/options.json`, not filled in yet). To go on: give each designer the brief and one idea, build with `python3 kit/build.py <option>`,
check with `node kit/check.cjs <option> <option>-steps.json`, then fill the page and show it as a private Claude Artifact.
Recommended so far, before seeing them drawn: 1a and 2a.

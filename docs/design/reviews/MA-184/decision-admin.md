# MA-184, part 2: the Admin center on the web

An options round. Tue 1 Dec 2026. Part 2 of MA-184's round: the Admin center. Part 1, Audit, Activity and Files, is
`decision-audit.md`.

## The request, in Arun's words

1 Dec 2026: "complete the UI implementation end to end with stub data. Leave the iOS for now", and "Browser only".
His rule of 25 Nov 2026 applies: each planned area gets an options round and his pick before anything is built.

The story is MA-184, "The web app's Audit, Files and Admin center pages work in a browser, with the second check for
the owner's actions". It covers:

- MA-102: People, meaning sign out a device or everywhere, pause, restore and remove.
- MA-116: the Claude ceiling.
- MA-137: the caps and the alerts, with routing, quiet hours, the cooldown and the digest.
- MA-145: Replay.
- MA-76: the second check.

## Where it lives

- **The boards:** one per option, in `admin/`. Each board's intro says what the option is, and `?embed=1` hides it.
  - `1a · Three pages.dc.html`
  - `1b · One list, one pane.dc.html`
  - `1c · One page, in place.dc.html`
- **The frames:** each board draws nine browser frames.
  - At 1440: People, Spend and Alerts as whole pages, light and dark.
  - At 1440: the ceiling moved to $180 and refused, then Replay with the second check.
  - At 390: four frames, including Pause with the second check and Hide amounts on.
- **The round's page:** `options-admin.html` is this part of the round's page, in MA-355's shape, with its root at
  `docs/design`. Its tabs read the board paths from a table in its script. The lead merges it into `options.html` and
  publishes the round as a private Claude Artifact. The link is pending.
- **`current/`, the web app today:** at `/admin` the web app shows the shell's "Admin center is not built yet" page.
  - `admin-1440-light.png`, `admin-1440-dark.png`, `admin-390-light.png` and `admin-390-dark.png` show it. They were
    captured from the dev server as the stub owner (`?as=arun`).
  - `admin-planned-spend-1440-light.png` and `admin-planned-people-390-dark.png` are the planned board,
    `app-v1/Web v4 · Admin center.dc.html`, which was this round's starting point.
- **The figures:** every figure is from `docs/design/figures/talk-v5.json`, MA-291's phase-8 set, on Mon 26 Oct 2026
  at 10:00. They are illustrative, and Arun and Asha are illustrative too.
- **The tokens:** no token changed. The lead holds the round's `tokens.css` snapshot.
- **How the boards were made:** they were drawn from a generator kept outside the repo, so the boards themselves are
  the flat-file record.

## The options

The recommended option is listed first.

| | What it is | Trade-off |
| --- | --- | --- |
| **1a · Three pages under one head** | People, Spend and Alerts are pages in a row under the title, each using the shell's two columns. Every change opens the chat sheet's own window (MA-357): it says what the change does, in the engine's figures, and ends in the second check. Phase 8's Evals (MA-255) and phase 13's Approvals and Agents join the same row. | Something that needs the admin can sit on a page that is not open; the count on Alerts carries it. It has the most screens to build: three pages and about nine dialogs. At 390 a page is long; Spend is about 3,400 px. |
| 1b · What needs you, then one list and a pane | One list holds every person, meter and setting, with what needs the admin first. The chosen row opens in a pane beside the list, where its values are fields. A change raises a save bar that ends in the second check. Nothing covers the page, and under 760 px each row pushes its pane as a page. | A phone has two levels. Finding one setting means scanning a long list. Two fields changed in one pane share one check, which is harder to word. It is the least like the web app's other pages. |
| 1c · One page, every value corrected in place | One page of grouped rows, label left and value right, with an index beside it. A pencilled value opens under its own row, in §4.10's correction-in-place grammar: the before and after, what it does, then the second check as its Save. One row component makes it the cheapest to build. | It is one long page, about 4,300 px at 390. A ceiling move's consequences are cramped in a row. The meters and the routing matrix become rows. Labelling the judges' runs (MA-255) does not fit a row. |

**Recommended: 1a.** There are three reasons.

1. The changes made here are rare and weighty: a ceiling past the credit, pausing someone, the AWS cap. Each needs its
   consequence said in full before the check, and the dialog has room for that.
2. 1a keeps the structure Arun picked on 24 Oct (A · People first) and the iPhone's Admin sections.
3. 1a grows into phase 8's Evals and phase 13's Approvals and Agents without a redesign.

1b is the better choice if the Admin center is mostly reached from an alert. 1c is the better choice if it should feel
like every other page.

## What all three share

- **The second check (MA-76, ARCHITECTURE §4.5):**
  - The buttons are the sign-in page's own Continue with Apple and Continue with Google. A passkey joins them once one
    is added. Arun has none in the figure set, so the boards say where to add one.
  - The check is the change's Confirm, and it is made for that one change. Admin center 2's "Fresh check good until
    08:33" for every action is gone.
  - The fine print says what the server checks: the sign-in is yours, under five minutes old and made for this change.
    Then the server writes an audit row.
  - A refused value never reaches the check: its buttons stay off.
- **Access:** nothing in the Admin center changes the household's records. A member or a viewer never sees the Admin
  center. People's actions are the owner's alone, and roles change in the chat (MA-308).
- **The head's controls:** the head carries only the appearance and Hide amounts. Whose view and the currency do not
  apply: Claude is shown in dollars, as the Console bills it, with pounds beside it at $1.30; AWS is shown in pounds,
  as its cap is set.
- **Hide amounts:** it masks every dollar and pound. Percentages and meters stay.
- **Prod only:** each environment has its own dashboard, so the prod Admin center shows and moves prod's figures. Dev's
  ceiling appears only in the credit's sum.
- **The shell:** the Admin center sits under More below 1024 px. From 1024 px it is the sidebar's last item, as built.
  The chat sheet is closed in every frame.

## Admin center 2 and 3, reconciled

MA-137's row says that Admin center 3 adds entry buttons and a Queues card that Admin center 2 does not have, and that
it leaves out five things Admin center 2 has. This is how each option settles them.

| What the two disagreed on | 1a | 1b | 1c |
| --- | --- | --- | --- |
| Admin center 3's entry buttons (Move the ceiling, Change the steps, Renewal day, Change the guards, Type the hard limit, Change the cap, Change the routing, quiet hours, Change the tries) | Kept, one under each card; each opens its dialog | Gone: each value is a field in the pane | Gone: each value is its own entry, marked with a pencil |
| Admin center 3's Queues card (tries and backoff) | A card on Alerts, beside the routing it feeds | A row under Alerts, with its own pane | The last group on the page |
| Admin center 2's Each agent's share card | Waits for MA-136 (phase 13): a card on Spend | Waits for MA-136: a row under Spend | Waits for MA-136: rows in Claude |
| Admin center 2's agent guard | Waits for MA-136: a fourth guard | Waits for MA-136: a fourth guard in the Guards pane | Waits for MA-136: a fourth guard row |
| Admin center 2's paid-feeds line | Back, in AWS and others: "None this month" | Back, in the AWS pane | Back, as a read-only row |
| Admin center 2's line that the meter was checked against the Console | Back, in Behind Claude's meter: "every Monday, last today" | Back, in that pane | Back, as a read-only row |
| Admin center 2's Every budget setting link | Gone: the Spend page holds every budget setting (the Settings page is phase 13's, MA-130) | Gone: the list is every setting | Gone: the page is every setting |
| "Fresh check good until 08:33" for every action (2 and 3) | Gone in all three: each check is made for its own change (§4.5) | | |
| The Prod and Dev switch in each dialog (3) | Prod only in all three (a question below) | | |
| Telegram messages and columns (2 and 3) | The admins' chat and push in all three (MA-161) | | |

The meter's check against the Console is shown without Admin center 2's "$0.12 apart": the figure set holds no
difference, so none is drawn.

## Quiet hours, the cooldown and the digest

MA-137 left these to the designer. All three options settle them the same way, as defaults an admin changes. The
options differ only in where they are changed: a dialog in 1a, the pane in 1b, under the row in 1c.

- **Push:** quiet from 22:00 to 07:00. A critical alert breaks through, time-sensitive and with sound. The rest arrive
  quietly, with no amount on a lock screen.
- **Email:** held from 22:00 to 07:00, then sent at 07:00. A critical alert goes at once.
- **Cooldown:** the same alert at most once in 6 hours. Failed work alerts once per queue until it is replayed. A spend
  step alerts once per cycle.
- **Daily digest:** at 19:00, in the admins' chat, with one quiet push. It lists the day's alerts that were not
  critical, and what was fixed on its own. Those alerts still arrive at once, quietly, so the digest repeats them and
  never holds them back.
- **Why these values:** `talk-v5.json` already uses them, in its `quiet` block. §14.2 gives each channel its own quiet
  hours. A digest that held alerts back would have delayed the failed-work alert that the figure set shows arriving at
  21:52 on Fri 23 Oct.

## MA-137's open question stays Arun's

The question is the admin's alert address: does it go in a plain Terraform variable, or is the SNS subscription made
outside a Terraform resource?

No option draws an answer. The address is shown read-only, as Admin center 2 showed it: "ar•••@icloud.com,
subscription confirmed. Set where the topic is made, not here". Nothing on any board changes it.

## Yours to settle with the pick

- **Dev's ceiling:** Admin center 3's dialogs had a Prod and Dev switch. Drawn: each environment moves its own ceiling,
  and dev's is moved on dashboard-dev. The other answer is that the prod Admin center moves both.
- **The head:** only the appearance and Hide amounts are drawn, with no whose view and no currency. Is that right?
- **1a only:** `/admin` opens on People, as A · People first did. Should it open on Alerts instead when something is
  waiting?

## Found along the way

- **The planned spend figures disagree with the trace:** the planned `Web v4 · Admin center` and
  `iPhone v4 · Admin center` boards say $35.20 of $160. The trace rows (MA-116, MA-137, MA-184) and `talk-v5.json` say
  $18. These boards draw $18; the iPhone and iPad boards follow the pick.
- **The planned Replay disagrees with the figure set:** the planned boards' Replay reads "3 replayed, 2 ran, 1 failed
  again (CAMS timeout)". The figure set holds one job, Prices · Silver ETC, replayed at 10:12 and run at 10:12:30.
  These boards draw the figure set's job. The 3, 2 and 1 become the "fails again" state after the pick.
- **The ladder's wording:** `talk-v5.json`'s wording ("No debate…") is older than §14.1's after MA-307. The boards
  follow §14.1.
- **The daily guard:** the figure set says $15 a day, and §14.1 says "about $16". A 31-day cycle gives $15.48, so the
  boards say "about $15".
- **The security log's checks:** `talk-v5.json`'s rows for pausing and restoring Asha say "Checked with Sign in with
  Apple and Face ID", which is the app's check. A web row would name the browser's check. These boards draw the log at
  10:00, before the pause.
- **The planned board's chat:** it still draws the chat as a column beside the page, which MA-355 a 1a superseded.

## To draw after the pick

Each of these states is drawn at 1440 and 390, light and dark.

- **The second check:**
  - Refused, because another account signed in.
  - Stale, over five minutes old.
  - Cancelled in Apple's window.
  - While waiting for Apple's or Google's window.
  - A member with a passkey, through the browser's own passkey sheet.
  - A Google-only member.
- **Spend:**
  - A ceiling move that passes: before and after, and the step it puts MyPaisa on.
  - Past the $200 credit, with the explicit yes.
  - Below what is already spent, so Claude stops at once.
  - Type the hard limit.
  - The steps, the renewal day and the guards.
- **AWS:**
  - The cap and its step switches.
  - An alert firing: the 70% heads-up, AWS at 80% with its flag set, and the forecast over the cap.
- **Replay:**
  - It runs (10:12:30).
  - It fails again (the planned boards' 3 replayed, 2 ran, 1 failed again).
  - Empty queues, with no alerts at all.
- **People:**
  - Asha paused, then Restore.
  - Remove.
  - Unlink, refused for the last way in.
  - Signing out one device.
  - Invite, with its link made.
  - The owner's own row, where only sign-outs are offered.
  - An admin who is not the owner: People with no actions.
- **The routing matrix:** being changed, with "Include holding values in email" turned on and its warning.
- **The page:** loading; the api unreachable; a long device or member name; widths 320, 1024 and 1920; Reduce Motion;
  privacy on in the dialogs.

## If picked, it changes

- **The web app:** routes under `web/src/routes/admin/`, on stubbed figures:
  - 1a: `people`, `spend` and `alerts`, with dialogs.
  - 1b: one route, with the pane's row in the address.
  - 1c: one route.
- **New pieces:** a second-check component reusing `Ways.svelte`'s buttons, and the shell's Admin center entry.
- **The boards:** `app-v1/Web v4 · Admin center.dc.html` is redrawn from the pick with its remaining states.
- **iOS:** the iPhone and iPad Admin center boards in `ios-v1/` follow in a later round.
- **The records:** the trace rows MA-184, MA-102, MA-116, MA-137, MA-145 and MA-76 go to `picked` with the new board
  names.

## Not checked

- **Motion:** the screenshots were taken with motion off (`?static=1`).
- **Contrast and 25% brightness:** these are QA on the built code (MA-304).
- **Browsers:** WebKit was not checked.
- **Other widths:** 320, 1024 and 1920 were checked only by reflowing the drawn frames in a script. No overflow was
  found, and those widths are not drawn on the boards.
- **Outside windows:** Apple's and Google's own windows and the browser's passkey sheet are not drawn.

## The pick

Pick: **1a, three pages under one head**. Arun, Tue 1 Dec 2026, asked to take the recommended options, all recommended: "All recommended, ship". The questions this round left open keep the answers it drew, unless Arun says otherwise; MA-137's alert address stays his open question.

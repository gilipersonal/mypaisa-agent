# MA-197: registering any kind of record in the web chat

An options round. Tue 1 Dec 2026.

## The request, in Arun's words

1 Dec 2026:

> complete the UI implementation end to end with stub data. Leave the iOS for now

and, the same day, "Browser only". His rule of 25 Nov 2026 holds: every planned area gets an options round and his pick
before it is built (`.claude/skills/design-first/SKILL.md`).

The story: MA-197, "Kind specs and the generic draft tools let the agent register any kind of asset or debt, asking
only what is missing" (phase 2), with MA-203 (savings, cash, a property's value and a pension's value registered
through the chat), MA-206 (shares, ETFs and funds) and MA-216 (SIPs) on the same boards, and MA-254 (each kind's
generated cases, shown on the approval card). What a round must show, from ARCHITECTURE §4.8 and §7: the agent asks
only what is missing, one thing at a time, with chips; a card shows what code parsed, derived and still needs; Confirm
commits exactly that draft; a new kind is approved by an admin behind the second check (§4.5, settled by Arun on 26 Oct
2026), with the result of its generated cases on the approval card (§21.5); a member who is not an admin is refused
politely; Claude never produces a number.

## Where it lives

- The boards, one per option, in this folder: `1a · One draft card that fills in.dc.html`,
  `1b · Ask in the conversation, then one card.dc.html`, `1c · The draft pinned above the composer.dc.html`. Each has
  four sections: 1 a record and its question, 2 long content, 3 a new kind and the second check, 4 who may write and
  the states.
- The round's page: `options.html`, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/R3HoPFhz8jp6oGLNfXxhtp (published Tue 1 Dec 2026).
- `current/`: how it looks now. The built web chat follows the picked boards `Web v4 · Chat sheet` (the sheet at 1440,
  a Confirm row, a member who is not an admin) and `Web v4 · Shell and chat` (the phone's Confirm card and its saved
  state); this round's starting points are the planned boards `Web v4 · Register` (Desktop Light, Phone 390) and
  `iPhone v4 · Register` (Monzo savings, the Premium Bonds approval). The built app itself was not captured: the
  preview on 4173 refused the headless browser and the dev server on 5173 opens at sign-in.
- `tokens.css` here is the snapshot of `docs/design/ds-v1/tokens.css` on the day; the round changes no token.
- The boards are flat files written by a generator kept outside the repo; the boards are the record.

Every option draws the same three moments, so they compare line for line, from `figures/household-v4.json`:

- **Monzo savings**, Mon 26 Oct 09:40: "£5,000 in Monzo savings". One question (whose), Confirm, saved; net worth
  £439,951 → £444,951 (₹4,94,94,488 → ₹5,00,56,988).
- **The Pune flat**, setup day, Sun 25 Oct 10:15: one sentence gives the owners, the value (₹1,10,00,000, Jan 2026),
  the purchase (₹65,00,000, Jul 2015) and the rent (₹18,000 a month). Worked out: £97,778 at ₹112.50 per £; India, in
  rupees, locked; the six-monthly valuation was due Jul 2026, so its check-in asks on Mon 26 Oct (the set's check-ins).
  Not given, and optional: the day the rent arrives. Drawn at 390 and at 320.
- **NS&I Premium Bonds**, Sat 31 Oct 10:20: Arun asks to add Asha's bonds; MyPaisa does not know the kind and proposes
  one from the templates (cash at the last figure given, no interest, prizes as income). Its 24 generated cases run on
  the seed household: 8 phrasings, 4 currencies, 6 date forms, 6 with a missing field. No amount is drawn: the figure
  set holds no Premium Bonds.
- **Asha**, Sat 31 Oct 10:12, not an admin: "Add my NS&I Premium Bonds", refused politely.

## The options

Recommended first.

| | What it is | Best at | Trade-off |
| --- | --- | --- | --- |
| **1a · One draft card that fills in** | The first reply is the draft: one card with every line of the kind, each marked where it came from (unmarked: the message; "worked out": the engine; "needed" or "optional": not known yet), the one question on its own amber line with chips. Answers fill the card in place; with nothing left its foot becomes Confirm; Confirm saves exactly the card on screen, which edits in place to Saved. The approval card is the same card, its checks updating in place. | Catching a wrong reading at the first reply; one object from sentence to Saved | A new card type at both doors, carrying its own question, so the chips move from under the message into the card; the card is tall from the first reply (nine lines for the Pune flat at 390). |
| 1b · Ask in the conversation, then one card | The chat as built (MA-199). Each missing thing is a short message with chips under it, its sentence repeating what was understood; the answer is the member's bubble. The Confirm card comes once nothing is missing, its lines grouped under "from what you said", "worked out by MyPaisa's engine" and "not given". The kind's checks report as messages; only a kind that passed comes as an approval card. | The smallest build; reads like a conversation | The draft is unseen until the end, so a worked-out figure first appears at Confirm; two bubbles per question scroll the start away; the groups break the kind's own order of lines. |
| 1c · The draft pinned above the composer | While a draft is open it sits in a tray above the composer, in the suggestion chips' place: the record in one line and its one question, or Confirm. Opening the tray shows every line with its mark. Several drafts can be open at once (`PendingAction` holds a flow per id, §4.8), and a kind to approve waits there with its checks' meter. On Confirm the tray closes and the saved card goes into the conversation. | Long or several drafts; Confirm always in one place | A new surface in the chat, unlike any card; opened, it takes most of a 390 screen and a keyboard takes the rest; until saved, the draft is not in the conversation's history. |

**Why 1a.** It is the only option where what code parsed, derived and still needs is on screen from the first reply,
which is the point of the story: the member sees the engine's reading before answering anything, and the card they
confirm is the card they watched fill, so "Confirm commits exactly that draft" is visible. It keeps the chat's card
language (the Confirm card's lines, buttons and chips, MA-199) and its habit of editing a card in place by its id
(MA-174), so it fits whichever guided-flow option MA-39 picks.

### The undrawn item each option draws

MA-197's row lists one item undrawn: "The new-kind approval card's eval result (its generated cases passed, failed
with the failing cases named, or still running), carried by MA-254". Every option draws all three states, at 1440 and
390, light and dark:

- **1a:** on the approval card, updating in place: a meter and the four groups while running (9 of 24, all passed so
  far, Approve not yet live); "24 of 24 passed" with each group's count; "3 of 24 failed" with each failing case named
  (the words it was tried with, what the draft did, what it should have done) and no Approve.
- **1b:** as messages: a progress card while running, then "24 of 24 passed" and the approval card, or "3 of 24
  failed" with the cases named in a card that offers Change it and Reject.
- **1c:** in the tray: the meter in the closed tray while running; passed in one line, with the groups when opened;
  failed opens the tray to the named cases.

The three failing cases drawn: Dates, "£2,000 as of 03/04/26", read as Wed 4 Mar 2026 where it should be Fri 3 Apr
2026; Currencies, "$1,300 in Premium Bonds", drafted in dollars where it should refuse (they are held in pounds only);
A missing field, "Premium Bonds for Asha", drafted at £0 where it should ask how much. They are test phrasings on the
seed household, not the household's money.

### Drawn in every option

- **The second check**, after Approve (§4.5, MA-76): a dialog over the sheet at 1440, a sheet over the chat at 390. It
  says what is being approved and why it asks, offers the member's passkey first and Apple again (Google again for a
  member who signs in with Google), is bound to this one change for five minutes, and approves nothing on Cancel. The
  approved card then says how it was checked and "Approved · in the audit log".
- **Who may write:** Asha's chat at 1440 and 390. No draft is made for her; the reply names Arun as the admin, says
  nothing was saved and offers "What's registered for me". A member sees no Add anything chip.
- **The states,** on the sheet's ground at its width: empty (Add anything, tapped), loading, an error at Confirm
  (offline: nothing written, the draft kept, Try again), privacy mode (every amount masked, the strip too), the
  technical detail (each field's own words, the typed value, its source, the draft's hash) and the plain line.
- **Widths:** 1440, 390 and 320. The sheet is 600 px at every desktop width from 1024 to 1920 (MA-357), so 1920 adds
  only a wider dimmed page and is not drawn.

## Yours to settle with the pick

1. **Does a member's request reach the admin?** `iPhone · A new kind for the admin: Premium Bonds` has Asha's chat say
   "I've asked Arun to add the kind and register your bonds" and Arun's card say "Asked for by Asha". ARCHITECTURE §7
   says no tool can "message anyone but the member it is answering", and `propose_kind` is an admin's. Drawn here: the
   reply names the admin and claims nothing was sent. If a member's request should reach the admin, the guardrail and
   the tool list change first.
2. **Can a kind whose checks fail be approved anyway?** Drawn as no: Change it or Reject, and the 24 run again after a
   change. §21.5 says only that the card shows the result before Confirm; a failing safety case blocks a
   `ChangeRequest` (MA-256), and the boards follow that.
3. **Are worked-out lines marked in simple mode, or only in Technical?** Drawn as marked in simple mode.
4. **The order of the second check's ways in a browser:** drawn as the member's passkey first, then Apple (or Google)
   again.
5. **1c only:** does an open draft outlive a new conversation? Drawn as yes, kept by its flow until a day of silence
   clears it (§7).

## Found along the way

- `Web v4 · Register`, which MA-197's row cites for its web screens, draws the whole-wealth Register page (a dashboard
  screen with its in-place correction), not registering a record in the chat, and its phone tab bar (Overview,
  Register, Projection, More) is not the picked shell's (Chat, Home, Activity, You). After the pick, MA-197's row
  (and MA-206's and MA-216's, which cite the same file) should cite the picked chat boards in `app-v1/`, and the
  Register boards stay with the stories that build that page.
- `docs/design/ds-v1/lucide.js` keeps an alias table after its paths (`"lock": "lock"`, `"history":
  "rotate-ccw-clock"`), so a reader that takes every quoted pair overwrites real paths with names; with MA-356's
  joined-path fault, the round's boards draw each icon's sub-paths as separate paths from the first table only.
- The approval card on the iPhone board shows no checks' result; it follows the pick when the iOS boards are redrawn.

## Not checked

Motion at full frame rate (the stills are taken with motion off; each frame plays its arrival when it scrolls into
view on its board, and the boards load with motion on with no errors); contrast and 25% brightness (QA on the built code, MA-304); WebKit; 768
and 1920; keyboard focus order and the live-region announcements, which are written in the notes, not drawn.

## To draw after the pick

On the picked option, before the build:

- a new conversation's empty thread in the sheet; a draft expired after a day of silence ("nothing was saved",
  Start again); Cancel ("Cancelled · nothing was saved"); Edit reopening a line;
- Joint, and the shares question that follows it;
- an admin registering for another member, with the owner named twice (Asha's Parag Parikh fund, MA-206), a looked-up
  value (its NAV, AMFI, Fri 23 Oct) and a SIP as a commitment (MA-216);
- a member's own estimate (MA-215) and a record in dollars or euros;
- a second question after the first (the SBI deposit's interest in 1a and 1b, drawn only in 1c);
- the second check failed or timed out, drawn as a frame (written as a state today);
- Reduce Motion, Increase Contrast and Reduce Transparency; keyboard focus on the chips and the card's actions; 768;
- the iPhone and iPad boards in `ios-v1/` (Arun: "Leave the iOS for now"), and `Web v4 · Register`'s citations moved
  as above.

## What the build would touch

All three: the card JSON (MA-174) gains a source for each line (said, worked out, looked up, your answer, needed or
optional) and a note; `draft_record` already returns what is missing or uncertain, and would return the source with
each field; the kind approval card and its checks' status from the evals job (MA-254); the second check in a browser
(MA-76: a WebAuthn assertion or a fresh Apple or Google sign-in, bound to the action); the member's refusal. All on
stub data first, as Arun asked.

- **1a:** a new `DraftCard.svelte` in `web/src/lib/components/chat/` (its lines with their marks, its question with
  chips, its foot), routed from `Message.svelte`; the card updates in place by id; the approval card the same.
- **1b:** `ConfirmCard.svelte` gains grouped lines; a small checks-progress card; `Message.svelte`'s chips unchanged.
- **1c:** a new `DraftTray.svelte` in `ChatPanel.svelte` between the timeline and the composer, the open flows (a list
  of `PendingAction` by flow id) and their tabs; a saved card into the conversation.

Nothing is built until the picked boards are carried into `app-v1/` with their remaining states, and MA-197's row is
marked picked with its undrawn item drawn (rule 3 and rule 4 of `.claude/rules/plan-sync.md`).

## The pick

Pick: **1a, one draft card that fills in**. Arun, Tue 1 Dec 2026, asked to take the recommended options, all recommended: "All recommended, ship". The questions this round left open keep the answers it drew, unless Arun says otherwise.

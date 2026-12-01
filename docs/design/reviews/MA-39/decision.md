# MA-39: guided flows in the web chat

An options round. Tue 1 Dec 2026.

## The request, in Arun's words

The story, MA-39: "Guided flows with buttons log a transaction, add a holding, update a valuation or change a setting".
Planned until now, started for the build on Tue 1 Dec 2026, when Arun asked:

> complete the UI implementation end to end with stub data. Leave the iOS for now

and, the same day, for this round: "Browser only". His rule of 25 Nov 2026 holds: a planned area gets an options round and
his pick before it is built.

ARCHITECTURE §2 says what the flows do ("Asks one thing at a time, with chips: bought or sold, which holding, how much,
when; skips whatever you already said; a Confirm card at the end"), and §8.1 how ("one card per question, edited in place
so the conversation stays tidy; answers are chips, Pick a date opens the system's date picker, and anything already said
is skipped. Long lists (many holdings) become a short list plus More and Type the name"). The round also draws what MA-39
shares with its neighbours: the currency check on a transaction typed in another currency (MA-156, picked 1b), the card
that opens its screen and a screen's Ask or Update that opens the chat about it (MA-80), and "I put £200 into Balanced"
(MA-38).

## Where it lives

- The boards, one per option, each in six numbered parts (`?embed=s1` to `?embed=s6` shows one part), in this folder:
  `1a · A card per question.dc.html`, `1b · One card that fills in.dc.html`, `1c · Answers at the composer.dc.html`.
- The round's page: `options.html`, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/NYjwAmjb3f3BfPL5ux2Xjb (published Tue 1 Dec 2026).
- `current/`: the chat as built today (MA-199, MA-357), captured from the local dev server on its stub data, at 1440 and
  390, light and dark: the one scripted question ("£5,000 in Monzo savings", then "Whose is it?") and its Confirm card,
  and the check-in's short flow (`checkin-short-flow-390-light.png`), whose folded answer 1a takes up. Today a question is
  the agent's words with chips under them, and the answer you tap comes back as a bubble of yours.
- The planned board this round starts from, `app-v1/Web v4 · Chat and guided flows.dc.html` (boards "Browser · Guided
  Flows & Currency Check 1b · Desktop" and "… · Phone 390"), draws the flows as a list of summaries, not as cards in the
  chat.
- `tokens.css` here is the snapshot of `docs/design/ds-v1/tokens.css` on the day; the round changes no token.
- The boards were drawn from a generator kept outside the repo, as MA-355's were; the boards are flat files and are the
  record.

## The options

Recommended first. Every option draws the same moments, so they can be set side by side: the transaction flow step by
step (What kind, the short list, More opened, How much, Pick a date, Confirm, Confirm in technical mode, Saved); what is
skipped when your message already said it; the currency check with privacy off and on; the other three flows in the
whole window at 1440 and 1920 over Home; a card opening its screen and a screen's Update value opening the chat (MA-80);
the Chat tab at 390 and 320; and seven states (empty, loading, an answer it cannot use, long content, a member, cancelled,
changing an answer). Light and dark throughout.

| | What it is | Best at | Trade-off |
| --- | --- | --- | --- |
| **1a · A card per question, folded to its answer** | Each question is its own small card with its step ("2 of 4") and Cancel. Answered, it folds in place to one 44 px line ("Holding · Balanced ✓") and the next question arrives as the next card; the Confirm card stands on its own at the end. | It is the check-ins' short flow (MA-205, built in `CheckInCard`) and plans' 2a a card per step (MA-264), both Arun's picks; every card keeps one job and one plain line for push and VoiceOver. | The longest conversation: four folded lines, then the Confirm card repeats them as rows; in the 600 px sheet the first answers scroll out of view by the Confirm. |
| 1b · One card that fills in | One card from the first question to Saved. Its rows are the record, every field shown from the start ("—" until answered), the row being asked marked; the question and its answers sit under the rows. The last answer turns the same card into Confirm, with the engine's rows marked "· engine". | The tidiest conversation and the clearest sense of how long the flow is; given fields arrive filled ("from your message"); changing an answer is a tap on its row. | It is the "one card that grows" passed over for plans (MA-264, 2b) and departs from the check-ins' pattern; the card is tall at 390; its plain line changes every step and each change has to be announced. |
| 1c · Answers at the composer | The question is a card in the conversation, large, edited in place each step, with the answers so far as tags. The answers sit in a tray that takes the suggestions' place above the composer, numbered for the keyboard; More and Pick a date open inside the tray, and typing a name filters the list. | The fastest to answer: 1 to 9 on a laptop, the thumb at the foot of a phone; Type the name is a real search. It carries §8.1's "shortcut chips above it that follow the conversation" into the flow. | The question and its answers are apart, top and bottom of the sheet; the tray is a new part at both doors (glass on iOS, as the composer's chips are); with the long list open it leaves about 250 px of conversation. |

**Why 1a.** Arun has already chosen this shape twice for the same kind of job: the check-in's short flow folds an
answered card to its line and asks the next question in a new card, and a plan is made "a card per step". Taking it for
the guided flows gives the chat one way of asking at every door, and the build starts from parts that exist
(`CheckInCard`'s folded answers, `ConfirmCard`, the chips). Each card keeps one plain line, which push and VoiceOver
need, and it reads at 390 and 320 without a tall card. The cost is length, and the sheet already scrolls.

**The product's rules hold in all three.** Only an admin writes: a member who asks to log money is told at once, before
any question, that records are an admin's to change, and nothing is saved ("Tell Arun", as the plans refusal has);
her own quiet hours are hers to set (ARCHITECTURE §2, MA-308). Nothing is saved before Confirm, a separate tap.
Every figure is the engine's or the registry's. No button buys or sells. With privacy on, money cards follow Currency
check 1b·4b: no amount and no rate on the card, the member's own message masked, and Show amounts reveals one card.

**Plain lines** (what push and VoiceOver read), the same in every option for the Confirm card:

- "Bought £200 of Balanced on Mon 26 Oct, about 10.8 units. Confirm, Edit or Cancel."
- "Bought £177.78 of Balanced, the ECB estimate for the ₹20,000 you typed. Confirm, Edit or Cancel."; with privacy on,
  "Bought Balanced in pounds, from an amount typed in rupees; amounts hidden. Confirm, Edit or Cancel."
- "New savings account at Monzo: £5,000, Arun's. Confirm, Edit or Cancel."
- "Home, Reading, £415,000 to £428,000, your estimate. Confirm, Edit or Cancel."
- "Quiet hours 21:00 to 07:00, red alerts still come through. Confirm, Edit or Cancel."
- A question, in 1a and 1c: "Log a transaction, question 1 of 4: What kind? Bought, Sold, Dividend or Fee."; in 1b
  the card's line names what is answered and what is asked next.

## The figures

Mon 26 Oct 2026 in the morning, Arun signed in as the admin; prices at the Fri 23 Oct close; £1 = ₹112.50 (ECB, Fri
23 Oct). From `docs/design/figures/household-v4.json`: Balanced £22,925; the Monzo savings at 09:41, £5,000 (net worth
£439,951 → £444,951, liquid £32,596 → £37,596); Home, Reading £415,000 → £428,000, your estimate (net worth £444,951 →
£457,951, Arun and Asha +£6,500 each); Flat, Pune ₹1,10,00,000, valued 15 Jan, overdue since 15 Jul; Parag Parikh
₹5,61,995 at NAV 87.30; every holding's owner, account and currency.

Worked from them as the engine would, and shown on the boards with their sums: £200 ÷ 18.57 = 10.77 units, and Balanced
£22,925 + £200 = £23,125; ₹20,000 ÷ 112.50 = £177.78, ÷ 18.57 = 9.57 units; ₹10,000 ÷ 87.30 = 114.55 units, and
₹5,61,995 + ₹10,000 = ₹5,71,995; Home, Reading's next valuation six months on, Mon 26 Apr 2027 (the set values it every
six months). Balanced's NAV of 18.57 is ARCHITECTURE §8.2's (the figure set holds no units for Balanced), as MA-156's
round used it. The £200 buy is not in the set's later totals, so no frame shows a net worth after it.

Asha's member frame, the quiet hours (21:00 to 07:00) and the typed answers ("about 200", "Par") are the member's own
words, not figures.

## What the build would touch (after the pick)

- `web/src/lib/cards/`: a question card type (its step and count, its answers, a short list with More, Type the name,
  Pick a date, a folded answer), beside `checkin.ts` and `kinds.ts`; MA-174 owns the schema both doors draw.
- `web/src/lib/components/chat/`: a question card component; `Message.svelte` (a tapped chip makes no bubble);
  `ConfirmCard.svelte` gains its Technical fold, an engine's before → after row and an Open row (MA-80); for 1b the
  Confirm card becomes the flow card's last state; for 1c `Composer.svelte` gains the tray and its keys.
- `web/src/lib/chat/fake.ts` and a flows script beside `checkins.ts` and `plans.ts`: the four flows and the currency
  check on the stub household; `web/src/lib/test-ids.ts`.
- A record's page gains Ask about it and Update value (MA-80), opening the sheet on the right flow with the record given.
- The board `app-v1/Web v4 · Chat and guided flows.dc.html` is redrawn from the pick, and the trace rows MA-39, MA-38,
  MA-156 and MA-80 list the picked boards. The iPhone and iPad boards in `ios-v1/` follow the pick in a later round
  ("Browser only"); nothing in `ios-v1/` changes in this one.

## Yours to settle with the pick

- **The setting drawn is quiet hours.** The planned board changed the check-in reminder time (09:00 to 08:30), which no
  record names; ARCHITECTURE §2 names "no pings after 9 pm" as a preference card, so the boards draw quiet hours.
- **A typed answer makes a bubble; a tapped chip does not.** Or should typed answers fold into the card too?
- **The member's refusal comes first, with "Tell Arun".** Keep "Tell Arun"?
- **In 1c, on iOS,** the tray would be the composer's glass chip row; in 1a and 1b the answers stay on the solid card.

## To draw after the pick, on the picked option only

A flow resumed after a day (one conversation per member at every door, ARCHITECTURE §2); a flow expired (a flow that
gets no answer for a day is dropped quietly, §8.1); two members mid-flow at once; offline (Confirm needs a connection,
§8.1); and the picked option at the iPad and iPhone sizes, when iOS comes back.

## Found along the way

- The planned board's figures disagree with the figure set: it gives Flat, Pune as ₹95,00,000 → ₹96,50,000 (the set:
  ₹1,10,00,000) and the fixed-rate saver as £12,000 + £540 (the set: £10,000 at 4.6%, £10,460 at maturity). The round
  uses the set's figures; the planned board is redrawn from the pick.
- The `lucide.js` sub-path fault (MA-356) is still open: these boards draw each icon's sub-paths as separate paths, so
  every icon draws right.
- MA-156's `undrawn` list names "a long holding name" and "the Technical details fold open with privacy on"; the long
  name is drawn here in a transaction's Confirm (Parag Parikh Flexi Cap · Direct Growth, part 6), not inside the
  currency check; the technical fold with privacy on is not drawn. Both stay on MA-156's list.

## Not checked

Motion at full frame rate (the screenshots are stills, with motion off); contrast and 25% brightness (QA on the built
code, MA-304); WebKit; the boards in any browser but Chromium; a keyboard walk through 1c's tray.

## The pick

Pick: **1a, a card per question, folded to its answer**. Arun, Tue 1 Dec 2026, asked to take the recommended options, all recommended: "All recommended, ship". The questions this round left open keep the answers it drew, unless Arun says otherwise.

## Carried into app-v1

Tue 1 Dec 2026. The pick is the web spec in `docs/design/app-v1/Web v4 · Guided flows 1a.dc.html` (ten numbered boards,
`?embed=s1` to `?embed=s10`). It loads app-v1's own `support.js`, `tokens.css`, `motion.css` and `motion.js`, and changes no
token. Boards 1 to 6 are 1a's frames from this round, retitled to plain `Browser · …` names, unchanged otherwise. Boards 7 to
10 draw the states this round left for after the pick: a flow resumed the next morning, a flow expired, two members mid-flow
at once, and offline. The planned `Web v4 · Chat and guided flows.dc.html` is left as it was; its flows are superseded by
this file. Registering a record stays MA-197's pick (one draft card that fills in) and is not drawn here.

What the new states decide, for the build:

- **Resumed:** the open question keeps its place; a question asked on an earlier day gets a footer, "Asked yesterday at
  20:41 · open until 20:41 today" (the PendingAction's 24 h, ARCHITECTURE §4.1). The door a flow began on shows under the
  first message ("in the iPhone app").
- **Expired:** closed in place, quietly (no push, no message): the answers dimmed, chips and Confirm gone, the footer
  "Closed after a day with no answer · nothing was saved" (or "with no Confirm"), and **Start again**, which asks from the
  first question. A Confirm closes too, so a stale Confirm is never tappable: `ConfirmCard` gains a fourth state, closed.
- **Two members:** each member's flows are their own; only the admin writes records, so two flows never change one record;
  Arun's Confirm moves Asha's dashboard at once (§19.5) and leaves her open flow alone.
- **Offline:** the built chat's banners, word for word. A tapped answer waits like a typed message (a clock for its tick,
  "Waiting · sends when you're back online"); Confirm is never queued: it is held, nothing saved, the card left open.

Not drawn: the pick at the iPad and iPhone sizes, which waits until iOS comes back (Arun, 1 Dec 2026: "Browser only").

The board titles, exactly:

- Browser · Guided flow, log a transaction, 1 What kind? · Light
- Browser · Guided flow, log a transaction, 2 the short list · Light
- Browser · Guided flow, log a transaction, 2 More opened · Light
- Browser · Guided flow, log a transaction, 3 How much? · Light
- Browser · Guided flow, log a transaction, 4 Pick a date · Light
- Browser · Guided flow, log a transaction, Confirm · Light
- Browser · Guided flow, log a transaction, Confirm in technical mode · Light
- Browser · Guided flow, log a transaction, saved · Light
- Browser · Guided flow, already said and skipped · Light
- Browser · Guided flow, already said and skipped · Dark
- Browser · Currency check, the question · Light
- Browser · Currency check, Confirm · Dark
- Browser · Currency check, privacy on, the question · Light
- Browser · Currency check, privacy on, Confirm · Dark
- Browser · Guided flow, add a holding, Confirm, at 1440 · Light
- Browser · Guided flow, add a holding, Confirm, at 1440 · Dark
- Browser · Guided flow, update a value, the long list, at 1440 · Light
- Browser · Guided flow, update a value, Confirm, at 1440 · Dark
- Browser · Guided flow, change a setting, at 1920 · Light
- Browser · Guided flow, change a setting, Confirm, at 1440 · Dark
- Browser · Guided flow, a card opens its screen: the pointer on Open Home, Reading · Light
- Browser · Guided flow, its screen: Home, Reading, the chat lowered · Light
- Browser · Guided flow, a screen’s Update value opens the chat: Flat, Pune · Dark
- Browser · Guided flow, log a transaction, phone 390, the short list · Light
- Browser · Guided flow, log a transaction, phone 390, the short list · Dark
- Browser · Guided flow, log a transaction, phone 390, Pick a date · Light
- Browser · Currency check, phone 390, privacy on · Dark
- Browser · Guided flow, log a transaction, phone 320, More opened · Light
- Browser · Guided flow, empty: nothing to log against yet · Light
- Browser · Guided flow, loading: the engine works out the Confirm · Light
- Browser · Guided flow, an answer it cannot use · Dark
- Browser · Guided flow, long content: a long name, rupees · Light
- Browser · Guided flow, a member: refused at once, her own setting allowed · Light
- Browser · Guided flow, cancelled · Dark
- Browser · Guided flow, changing an answer before Confirm · Light
- Browser · Guided flow, resumed the next morning: the question still open · Light (after the pick)
- Browser · Guided flow, resumed the next morning: answered, the next question today · Light (after the pick)
- Browser · Guided flow, resumed the next morning, phone 390 · Dark (after the pick)
- Browser · Guided flow, expired: a question closed after a day · Light (after the pick)
- Browser · Guided flow, expired: a Confirm closed after a day · Dark (after the pick)
- Browser · Guided flow, two members at once: Arun’s Confirm at 1440 · Light (after the pick)
- Browser · Guided flow, two members at once: Asha’s quiet hours, phone 390 · Light (after the pick)
- Browser · Guided flow, two members at once: Arun’s saved, Home moved at 1440 · Dark (after the pick)
- Browser · Guided flow, two members at once: Asha’s Confirm, phone 390 · Dark (after the pick)
- Browser · Guided flow, offline: an answer waits · Light (after the pick)
- Browser · Guided flow, offline: Confirm held, nothing saved · Dark (after the pick)
- Browser · Guided flow, back online: the answer sent, the next question · Light (after the pick)
- Browser · Guided flow, offline: Confirm held, phone 320 · Light (after the pick)

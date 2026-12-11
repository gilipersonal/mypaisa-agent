# MA-217 round 2: XIRR at the default, and a pension's XIRR

An options round. Fri 11 Dec 2026. It draws the new states of the picked board's XIRR working panel
(`docs/design/app-v1/Web v4 · Assets and debts 1a.dc.html`, round 1's pick 1a) that
`docs/backend/home-slice-design.md` §12 lists before any code: the `default` method, and a pension's
`valuation_xirr` with two valuations or more and with fewer than two.

## The request, in Arun's words

11 Dec 2026:

> I need the UI to calculate 6% default XIRR if no pay-in/pay-outs are defined. On UI show a provision somehow to
> show an info how XIRR is calculated and defaulted to 6% if nothing is present.

On pensions: "XIRR from its valuations". On a record with no history: "6% shown, agent offers" (the default figure
is shown, labelled as the default with its working, and the agent still offers to take past transactions or an
estimate to replace it). The backend computes every figure; the page only shows it (§12).

## Where it lives

- The board: `c · XIRR default and pension.dc.html`, in this folder, with options `2a`, `2b` and `2c`
  (`?embed=<id>` shows one). It loads `support.js`, `tokens.css`, `motion.css` and `motion.js` from
  `docs/design/app-v1/`, as the picked file does, and its frames' styles are the picked file's own; the classes the
  round adds are at the end of its style block and use existing tokens only. No token changes.
- The round's page: `options.html`, in this folder, built like round 1's, its iframes at their paths under
  `docs/design`. Published as a private Claude Artifact on Fri 11 Dec 2026: https://claude.ai/artifact/HWJpd8YzoedYATCBLDaKEP
- `current/`: the picked frames as they stand: Assets at 1440 and 390, An asset with the working shown at 1440 and
  390, A pension at 1440 and 390, an asset with amounts hidden at 390, a member who is not an admin, and Update
  opening the chat.
- The figures: `docs/design/figures/household-v5.json` (Wed 2 Dec 2026, £1 = ₹110.18, ECB Tue 1 Dec), the set
  the built stub reads. The list's kinds, totals and rows are those the web app draws on it today. The picked board
  was drawn on household-v4, so its names and totals differ from these.

## What every option keeps

- The picked 1a layout: the list and the record beside it from 700 px of page, a page each on a phone; the
  sidebar, the head's four pills, the chat as a sheet.
- §12's words for the `default` row, word for word, wherever an XIRR is the default, a pension with one valuation
  included: "No dated pay-ins or pay-outs are on record, so this uses the household's default growth of 6% a year.
  Add a pay-in with its date and the real XIRR replaces it."
- The figure shown is 6%, labelled the default. It is the backend's figure; the page works out nothing.
- The working, whatever its method: the flows or the valuations with their dates, the engine's solve, and the rate
  that makes them meet; for a default, the rule and what was found ("no dated flow on record", "1, Thu 8 Oct 2026").
- The agent's offer opens the chat sheet on the record, never a form: "Give MyPaisa the past pay-ins" for a fund,
  "Send MyPaisa an earlier statement" for a pension. In the chat the agent asks for a statement, the dated pay-ins
  or an estimate; each comes back as a card to confirm (MA-215 keeps the asking).
- Only admins write: a member who is not an admin sees the words and the working, no pencil, no Update and no
  offer, with "Only an admin adds pay-ins or valuations; ask one in the chat."
- Hide amounts masks every amount, in the working too; the 6% and the other rates stay, as no rate gives an amount
  away.
- The "No buy history" chip on a row at the default gives way to the option's own words for the default, which say
  the same with its consequence.

## The options

Recommended first.

| | What it is | Trade-off |
| --- | --- | --- |
| **2a · Named beside the figure, explained one tap away** | The XIRR figure reads "6%" with the word Default beside it and an info button; the button, and the panel's own line, open the working in place, the panel 1a already opens for flows, now with a default state and the offer under it. A row's line ends "XIRR 6% default", "XIRR 18.8% from valuations" or "XIRR 10.7%"; the Investments line says "29 at the default 6%". | The reason is a tap away, and in the list a default differs from a measured rate only by its word. The page stays as quiet as 1a. |
| 2b · The working always open, a line in each row | "How this XIRR is worked out" is its own section, always open, first under the value: the rate in large figures, a tinted band marked Default when it is one, then the working and the offer. The flows table folds to four rows. Each list row gets a line of its own. | Impossible to miss. A record is about 270 to 430 px longer than 2a's with its panel shut (measured on the board); each row is 80 px against 60, so a kind's list is a third longer. |
| 2c · A method chip on every XIRR, the working in a popover | Every XIRR wears a chip, From pay-ins, From valuations or Default (amber), in the list and on the record; the chip opens the working in a popover at 1440 and a sheet on a phone. The kind lines count the methods, and the summary pane gains "How each XIRR is worked out": 1 from pay-ins, 1 from valuations, 34 at the default; 51 records take no XIRR. | Best for scanning, but 29 of 30 investment rows wear the same amber chip, which reads as a list of warnings. The popover is new to build (placement, focus, Escape); the chip is a 26 px mark with its hit area stretched to 44 px; a row is 83 px against 60. |

Why 2a: Arun asked for "an info" on how XIRR is worked out and defaulted, and 2a is that, beside the figure, using
the working panel 1a already has, so one pattern explains all three methods. With 29 of 30 investments at the
default, a word in the row says enough without turning the list amber, and the offer sits where the reason is read.

## Each state, and the records it shows

Every option draws the same five items, at 1440 and 390, in light and dark (16 frames an option, 48 in all).

1. **The list.** Pensions open, nothing chosen, the summary beside it (1440, light; 390, light); Investments open
   with Parag Parikh Flexi Cap chosen (1440, dark); the Investments page, all 30, on a phone (390, dark).
   Pensions · 5, £202,962: Workplace pension · Aviva £86,400 (`pension_arun`, one valuation, so the default);
   Workplace pension · Aviva £64,396 (`workplace_pension_1`, two dated valuations, 18.8%); SIPP · Vanguard £31,250
   (`sipp_asha`, the default); Workplace pension £16,535 (`workplace_pension_2`, one valuation); NPS · Mashu
   ₹4,82,679, £4,381 (`nps_1`, one valuation). Investments · 30, £176,058: the eight largest, all at the default
   (£121,048 together), and Parag Parikh Flexi Cap ₹5,61,995, £5,101 (`ppfas`, 47 dated flows, 10.7%), the only
   record in the set with dated flows. The fold under the eight is 22 records, £55,010; with Parag Parikh shown
   above it, 21 and £49,909; with Mutual funds · Akash, 21 and £49,235. Assets: £1,178,527 over 87 records (93 in
   the set less the 6 stale deposits).
2. **One asset at the default.** Mutual funds · Akash (`mutual_fund_1`): ₹6,36,274, £5,775; method `default`,
   no flows, rate 0.06. Its panel shut and opened, the offer opening the chat sheet (1440 light and dark; 390 light
   and dark).
3. **A pension over its valuations.** Workplace pension · Aviva (`workplace_pension_1`): −£48,440 on Mon 6 Jan 2025
   and +£64,396 on Wed 2 Sep 2026, 604 days or 1.65 years apart; (64,396 ÷ 48,440)^(1 ÷ 1.6537) − 1 = 18.789%,
   shown 18.8% a year. Newton from 8%: 8% → 17.515% → 18.771% → 18.789%. Its undated £38,752 ("an undated figure
   from an old sheet") is listed and left out. The chart joins the two valuations at that rate (1440 light, 390
   dark).
4. **A pension with fewer than two valuations.** NPS · Mashu (`nps_1`): ₹4,82,679, £4,381, one dated valuation,
   Thu 8 Oct 2026, unlocks at 60; the default 6% with the default row's words (1440 dark, 390 light).
5. **Amounts hidden, and a member who is not an admin.** Mutual funds · Akash with Hide amounts on, as Akash (1440
   light); as Mashu, a member (1440 dark); as Mashu with Hide amounts on (390 dark).

Parag Parikh's working is the picked board's, re-solved on household-v5: 46 SIPs of ₹10,000 from Tue 10 Jan 2023
to Sat 10 Oct 2026 and ₹5,61,995 on Fri 23 Oct 2026; 8% → 10.501% → 10.686% → 10.687%, shown 10.7%.

## For Arun to settle with the pick

- **A pension's default words.** §12 gives a pension with fewer than two valuations the `default` row's words,
  which end "Add a pay-in with its date and the real XIRR replaces it". What replaces a pension's default is a
  second dated valuation. Every option keeps the words as written and puts "Send MyPaisa an earlier statement"
  under them.
- **A pension's XIRR over its valuations counts its contributions as growth.** Whatever was paid in between the
  two statements is in the 18.8%. Every option says so in a footnote under the working. The figure set's own note on
  this pension (the owner, 2 Dec 2026) says its two valuations are not to be used and it grows at 6%; §12 and
  "XIRR from its valuations" supersede it, as §12 says.
- **Three valuations or more.** §12 says "the XIRR over them" but not how a valuation between the first and the
  newest enters the flows. The board draws the two the set holds, the first as money in and the newest as money out.
- **6% or 6.0%.** The default is drawn "6%", a rate set by the household; a measured rate keeps one decimal
  (10.7%, 18.8%).

## Found along the way

- The built stub's Investments fold says "The other 22 investments · £55,010" when Parag Parikh Flexi Cap is
  chosen and shown above it; it should say 21 and £49,909 (the board draws 21). That is the web app's, not this
  round's.
- The built stub's pension sheets say "XIRR needs dated contributions ... so no return is shown", and its funds
  say "XIRR Not yet" with the note "so the default 6%"; §12 supersedes both, and the stub follows in MA-217 (§12).
- The built stub's Parag Parikh sheet says "the NAV at the Tue 1 Dec close" while its working ends at the value
  on Fri 23 Oct (the record's growth runs to 23 Oct). The board keeps both as the stub has them.
- `workplace_pension_1` and `pension_arun` are both "Workplace pension · Aviva", Akash's: the second is a v4
  record kept in v5.

## Not drawn

- **Loading:** an XIRR comes with its record's document (§12), so its loading state is the picked board's record
  skeleton, unchanged.
- **A long holding name:** no record at the default in household-v5 has one longer than "Balanced (BlackRock
  MyMap 5)", which the list draws at 1440 and 390; the picked board's long-name frames stand.
- The iPhone and iPad boards (browser only, as round 1).

## Not checked

Contrast and 25% brightness, WebKit, the keyboard order and motion at full frame rate are QA on the built code
(MA-304). Each frame was opened in Chromium with the device in light and in dark, whole and under each
`?embed=`, with no console error.

## The pick

Picked: **2c · A method chip on every XIRR, the working in a popover**, by Arun on Fri 11 Dec 2026: "2c: Method chip
on every XIRR" (not the recommended 2a). Every XIRR wears a chip, From pay-ins, From valuations or Default (amber), in
the list and on the record; the chip opens the working in a popover at 1440 and a sheet on a phone; the kind lines
count the methods, and the summary gains "How each XIRR is worked out", which counts them.

His answers to the two questions above, the same day:

- **A pension's XIRR over its valuations counts its contributions as growth:** "Show it, with a footnote". The 18.8%
  over Akash's two dated valuations is shown, with the footnote under the working that whatever was paid in between
  the two valuations counts as growth.
- **A pension's default words:** "Say 'an earlier valuation'". A pension with fewer than two dated valuations keeps
  the default figure, 6% a year, but its last sentence asks for an earlier valuation instead of "Add a pay-in with its
  date". The words, exactly, wherever such a pension is drawn or built:

  > No second dated valuation is on record, so this uses the household's default growth of 6% a year. Send an earlier
  > statement with its date and the real XIRR replaces it.

  These are the words Arun was shown with the option he picked ("For a pension: '...Send an earlier statement with its
  date and the real XIRR replaces it.'"), so the boards use "statement"; an earlier statement is how an earlier
  valuation arrives.

  Every other kind that takes the default keeps §12's `default` row's words exactly. The offer under the pension's
  words stays "Send MyPaisa an earlier statement".

The pick gave no answer to the other two (three valuations or more; "6% or 6.0%"): the boards keep the two
valuations the set holds, and "6%", as drawn.

Carried out:

- On this round's board, 2c's two frames of a pension with one valuation (`2c · Browser · A pension with one valuation,
  the default · Dark` and `..., phone · Light`) now say the pension's words; 2a and 2b, not picked, stay as shown.
  The board's plan line records the pick, and 2c carries a Picked mark beside 2a's Recommended.
- The picked spec, `docs/design/app-v1/Web v4 · Assets and debts 1a.dc.html` (plan-sync rule 4), carries 2c: a new
  part, "How each XIRR is worked out, as picked in round 2 (2c)" (groups 23 to 27, sixteen frames on household-v5),
  and the chip on every record of the 1a frames that takes an XIRR (household-v4): Parag Parikh From pay-ins, its
  working moved from the in-place panel into the chip's popover (a sheet on a phone); every other investment, the PPF,
  the SIPP and the workplace pension valued once at the Default, the "No buy history" chip and the pension's "no
  return is shown" giving way to it; the Investments and Pensions lines counting the methods; and the summary's new
  card in the two-pane frames. No existing caption or canvas title changed. The iPhone and iPad boards follow when
  iOS starts.

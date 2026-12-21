# MA-452: every record's sheet shows its key details, the account number among them

## The request

Arun, 21 Dec 2026: "The screenshot ... has an account number. Can you please track that too? If no account number is
given, just leave that field not applicable. ... The record section needs to track all the null flags or the most
important metadata for a particular transaction or asset or debt."

And, asked how the account number shows: in full, always, to everyone who can open the record; privacy mode hides it.

- Settled: Account numbers on a record: **full number always** (Arun, 21 Dec 2026). This replaces MA-148's line that
  extracted records never keep an account number (`ARCHITECTURE.md` §13, "extracted records never keep a PAN, an
  address or an account number", and §20.2, "The records never keep the PAN, the address or an account number";
  `PLAN.md`'s MA-148 line, "no PAN, address or account number in any record"). The PAN and the address stay out of
  every record. The guards that keep an account number out of logs, spans, metrics and the agent's replies (the leak
  test, MA-232; the policy gate, `PLAN.md` §21) are not changed by it.

Arun decided the content, so this round is one board set for his eye, with no options, as MA-444's and MA-450's were.

## What the sheet shows today

No sheet has a Key details section, and the account number is on no sheet: no record holds one. Each kind in
`backend/src/mypaisa_agent/seed/kinds.json` has an `account` field, but it holds the wrapper the record is held in,
not a number: household-v5's values are "Post Office deposit", "Demat · HDFC Securities", "ISA", "SBI account" and
the like. `scripts/privacy_gate.py` (MA-378) holds it so: an `account` field in household-v5 may end in at most four
digits, and no string there may hold five or more digits in a row. The facts the section gathers (who the record is in
the names of, when it opened, when it ends, what it was read from) are scattered across the sheet's sections today,
where a kind shows them at all, and a missing one is simply absent. The local stack was not started for this round,
so there is no capture.

## The round

Artifact: https://claude.ai/artifact/X4ekKxXoq7hkWi2tFz32Ef (private, created 21 Dec 2026, version 1797842830-9691). Host page: `options.html` in this folder.

Boards:

- `docs/design/app-v1/Web v4 · Key details.dc.html`:
  - `Browser · Key details · Light` (`#f-browser-light`, 1440): MA-450's MIS sheet as picked, signed in as Akash
    (admin), with Key details between Events and Files.
  - `Browser · Key details · Phone 390 · Dark` (`#f-browser-phone-390-dark`): the same, scrolled to the end of the
    sheet; Copy answering "Copied".
  - `Browser · Key details · Not applicable` (`#f-browser-not-applicable`, 390, light): household-v5's Flat, Pune, as
    Mashu (not an admin) sees it: four rows Not applicable, no pencils.
  - `Browser · Key details · Correcting` (`#f-browser-correcting`, 390, light): Akash correcting the account number,
    the before → after line with Save and Cancel.
  - `Browser · Key details · Privacy on` (`#f-browser-privacy-on`, 390, light): the account number as the system's
    dots, its Copy and pencil gone; the events' amounts masked above it.
- `docs/design/ios-v1/iPhone v4 · Key details.dc.html`: `iPhone · Key details · Light` (`#f-iphone-light`): MA-450's
  iPhone sheet with Key details as an inset group above Files.

Every file the boards load, by path under `docs/design`: `app-v1/support.js`, `app-v1/tokens.css`,
`app-v1/motion.css`, `app-v1/motion.js`; `ios-v1/support.js`, `ios-v1/tokens.css`, `ios-v1/ios.css`,
`ios-v1/motion.css`, `ios-v1/motion.js`. No image or font of their own.

### The section

**Key details**, the last section but one on every asset's and every debt's sheet, just above Files. Eight label and
value rows, always all eight, in this order (on a debt seven, Nominee left off: settled in The pick); a row the record has no value for reads **Not applicable**, in secondary
ink (`--mp-ink-2`), never the tertiary grey:

| Row | The MIS (illustrative) | The flat (illustrative) |
| --- | --- | --- |
| Account number | 5566 7700 1234, with Copy | Not applicable |
| Held with | Post Office, Rose Lane S.O | Neem Court Co-operative Housing Society |
| Scheme or type | Monthly Income Scheme | Residential flat, "in a co-operative housing society" |
| In the names of | Akash and Mani, joint, "as the slip names them" | Akash and Mashu, joint |
| Opened | Wed 2 Apr 2025 | Wed 1 Jul 2015, "the day it was bought" |
| Matures or ends | Tue 2 Apr 2030 | Not applicable |
| Nominee | Not applicable, "the slip names none" | Not applicable |
| Read from | The deposit slip, sent Sat 19 Dec 2026, opening the kept file | Not applicable |

- **The account number** is shown in full: every digit, tabular figures, set in fours for reading only (the record
  keeps the digits). A small Copy button beside it puts the digits on the clipboard and answers "Copied" for a moment.
  A line under the section says so: "The account number shows in full to everyone who can open this record; Hide
  amounts hides it."
- **Read from** names the document the details came from, the same file Files lists under it; the whole row opens the
  kept file in MA-148's file viewer (`Web v4 · A file opened`). Where nothing was read, Not applicable, and the line
  under the section says the details were typed in the chat.
- **Correct in place**, the house pattern (`Web v4 · Correct in place`): an admin taps a row's pencil, types, and a
  before → after line appears with Save and Cancel; Save writes a `correction` with its audit row (`via: inline_edit`).
  Read from has no pencil: it changes only when another file is read. Nothing is created in place: no Add button, no
  empty row. A member who is not an admin sees the same rows and no pencil, and the section's aside reads "as the
  record holds them" instead of "tap a detail to correct it".
- **Privacy on**: the account number becomes the system's dots (`.mp-mask`, `••••`, as every hidden figure), and its
  Copy and pencil go with it; the other seven rows stay, since none of them is money.
- **Widths.** From 560 px of sheet the label sits beside its value; under it the label sits over its value, with Copy
  and the pencil at the right, 44 px each. On iPhone, each row is a label over its value in an inset group.

- **Best at:** one place that answers "what is this, where is it held, whose is it, and where did we read that", the
  same on every record, so a missing fact is seen ("Not applicable") rather than hidden. The account number Arun asked
  for leads it, ready to copy.
- **Gives up:** some facts repeat what other sections show (the MIS's opened and maturity dates are also in its head
  and At maturity; the owners are also in Owners). The section names facts; the sections above keep the figures.

No new token: the board uses `--mp-ink-2`, `--mp-line`, `--mp-accent`, `--mp-add`, `--mp-bg`, `--mp-focus` and the
type tokens. Every number is in tabular numerals; no `--mp-ink-3` carries anything a member reads; the buttons and
rows are 44 px.

### The illustrative figures

MA-450's household, kept exactly: household-v5's Akash (admin, signed in) and Mani; one Post Office MIS, `MIS 5 yrs ·
Post Office`, of ₹3,00,000 at 7.4% a year, opened Wed 2 Apr 2025, maturing Tue 2 Apr 2030, Akash and Mani half each,
₹1,850 a month (20 of 60 paid); the deposit slip in Files, sent in the chat on Sat 19 Dec 2026; "today" Sun 20 Dec 2026.
The account number, 5566 7700 1234, and the branch, Rose Lane S.O, are made up. The flat is household-v5's
`Flat, Pune` (₹1,10,00,000, valued Thu 15 Jan 2026; bought Wed 1 Jul 2015 for ₹65,00,000; Akash and Mashu half each);
its society, Neem Court Co-operative Housing Society, is made up. No real person's name, number or branch appears.

## What the build touches

- **Backend.** A key-details section in every composer, before `files_section`:
  `backend/src/mypaisa_agent/wealth/asset_sheet.py` (`fund_sections`, `deposit_sections`, `mis_sections`,
  `property_sections`, `building_sections`, `holding_sections`, `pension_sections`, `cash_sections`, `other_sections`)
  and `backend/src/mypaisa_agent/wealth/debt_sheet.py` (`undated_sections`, `loan_sections`, `card_sheet`); a new
  section kind in the sheets' schemas (`domain/asset_sheet.py`, `domain/debt_sheet.py`) and `backend/openapi.json`, with the eight rows, each a value or Not
  applicable, and each row's `RecordEdit` for an admin (`edit_for`). `kinds.json`: an account number field beside
  `account` on every kind (`account` keeps the wrapper; "Held with" is drawn from it, with a branch field), and the
  fields the other rows read where a kind lacks them (`nominee`; `joint_holders` already exists; `opened` and the end
  date per kind); the write service's correction path for each. Read from is the record's source document (MA-148's
  `DocumentLink`). The extraction that reads a slip keeps the account number on Confirm (the change Arun settled).
  Superseded by The pick for the fields alone: every kind gains six text fields, `account_number`, `held_with`,
  `scheme`, `holders`, `nominee` and `details_from`, so Held with is its own field rather than drawn from `account`,
  and Read from names `details_from`'s document; `account` still keeps the wrapper. The rest of this list stands.
- **Web.** `web/src/lib/components/records/`: a Key details component beside `Sheet.svelte` (the rows, Copy, the
  pencil and the correction line, the mask under privacy); `api-types.d.ts`; both stubs, `web/src/lib/stub/asset-sheet.ts`
  and `web/src/lib/stub/debts.ts` (with their golden tests); `web/src/lib/test-ids.ts` for Copy and each row's pencil.
- **Goldens.** Every `backend/tests/golden/assets/*.json` and `backend/tests/golden/debts/*.json` written again.
- **The privacy gate.** `scripts/privacy_gate.py` (MA-378) refuses an `account` field in household-v5 with more than
  four digits, and any string there with five or more digits in a row. A made-up full account number in household-v5
  needs the gate changed in the same PR, on Arun's word (the gate is his guard on the public repo), with its selftest
  cases kept (lesson 22).
- **The records.** `ARCHITECTURE.md` §13 and §20.2 and `PLAN.md`'s MA-148 line changed to the settled answer;
  `docs/security/threat-model.md` gains the account number as personal data kept on a record (`.claude/rules/security.md`,
  "Keeping the threat model current"); the trace row's `open` question cleared with its `Settled:` note.
- **iOS.** Nothing yet: the iPhone board is the spec for when the app's sheet is built.
- **The trace.** MA-452's row gets these boards and `design: "planned"`, then `picked` once Arun says yes.

## Questions for Arun

Answered 21 Dec 2026 (see The pick).

- May an admin fill a Not applicable row in place (a nominee added later, say), or only through the chat? The board
  draws a pencil on every row but Read from, Not applicable ones included: filling one corrects a field of a record
  that exists, and creates nothing. Recommended: in place.
- On a debt, the rows read the same (a loan's account number, its lender and branch, Home loan, the borrowers, the
  sanction date, the last payment, Nominee, the sanction letter). Nominee on a debt will almost always read Not
  applicable. Keep the eight rows the same on every sheet? Recommended: yes, as asked ("every row always present").
- Under Hide amounts, the board takes the account number's Copy away with the number. Recommended: keep it so, since
  copying a hidden number would show nothing on screen of what was copied.

## The pick

Picked: the one board set, 21 Dec 2026 (Arun: "Build it as drawn"): `Web v4 · Key details` (`Browser · Key details ·
Light`, `Browser · Key details · Phone 390 · Dark`, `Browser · Key details · Not applicable`, `Browser · Key details ·
Correcting`, `Browser · Key details · Privacy on`) and `iPhone v4 · Key details` (`iPhone · Key details · Light`).

- Settled: May an admin fill a Not applicable row in place: yes, on the sheet (Arun: "On the sheet"). Filling one
  corrects a field of a record that exists and creates nothing; Read from keeps no pencil.
- Settled: Keep the eight rows the same on every sheet: no; a debt shows seven, with Nominee left off (Arun: "Leave
  Nominee off debts"). Every asset's sheet keeps all eight.
- Settled: Under Hide amounts, the account number's Copy hides with the number, as drawn (Arun: "Hide Copy too").
- Settled: Account numbers on a record: full number always (above). The record keeps the account number and shows it
  in full to everyone who can open the record; privacy mode hides it. The PAN and the address stay out of every record.

What the build adds: text fields on every kind in `kinds.json`, `account_number`, `held_with`, `scheme`, `holders`,
`nominee` and `details_from` (the id of the kept document the details were read from); the existing `account` field
stays what it is, the wrapper the record is held in (as "ISA"). Saving a correction in place waited for MA-28 when
this was picked; MA-459 built it on 21 Dec 2026 (the general save route, `PATCH /v1/records/{id}`).

Left for later, not built in MA-452: the agent's evals gain a document-reading set (images and PDFs: slips,
statements) so the agent reads key details correctly. It belongs with the chat's evals (`ARCHITECTURE.md` §21.3) and
is named in the story and its trace row as the part left out; nothing new is filed for it now.

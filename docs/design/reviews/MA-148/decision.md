# MA-148: a kept file opens inside the app

## The request

Arun, 21 Dec 2026: "The file opener is not looking good. I want it to be opening in a pop-up like thing inside the
app. Think of a good UI design and do that, please."

How it works today: Open on a Files row of a one-asset sheet opens a new browser tab, inside the click, before any
`await` (`web/src/lib/components/records/open-file.ts`). It then asks the api to open the file
(`POST /v1/documents/{document_id}/open`, which logs the opening first and answers a link that works for five minutes,
`docs/backend/files-design.md` §4) and sends the tab to it. The file shows in the browser's own viewer, outside MyPaisa.
If the browser blocks the tab, the row says "This file could not be opened: the browser stopped its new tab. Allow
pop-ups for MyPaisa and try again." The app has no Open yet. The Audit screen's viewer (MA-149, planned) is already
drawn as a dialog over the page: `app-v1/Web v4 · Audit, activity and files.dc.html`, board "Browser · Audit with
files · PDF viewer open". It has a preview with page and zoom controls and an Extracted records side panel, and it
stacks below 780 px. The iPhone Audit board draws no viewer.

## The round

Artifact: https://claude.ai/artifact/9MjTMGuSwLPXc3wQsfxuCS (private, created 21 Dec 2026, version 1797795976-b114).

Host page: `options.html` in this folder. It shows each option's boards in tabs, and its board paths live in the
script's own table. Boards:

- `docs/design/app-v1/Web v4 · A file opened.dc.html`: options A (`#A`), B (`#B`) and C (`#C`).
- `docs/design/ios-v1/iPhone v4 · A file opened.dc.html`: options A, B and C.

| Option | Web (1440 light, 390 dark) | iPhone (light) |
| --- | --- | --- |
| **A, recommended** | `Browser · A file opened, A · Light`, `… A · PDF · Light`, `… A · Phone 390 · Dark`, `… A · Opening · Phone 390 · Dark`, `… A · Could not open · Phone 390 · Dark`, `… A · Amounts hidden · Phone 390 · Dark` | `iPhone · A file opened, A · Light`, `… A · Dark`, `… A · PDF · Light`, `… A · Opening · Light`, `… A · Could not open · Light`, `… A · Amounts hidden · Light` |
| B | the same six names with `B` | the same six names with `B` |
| C | the same six names with `C` | the same names with `C`, except `Dark`: the lightbox is dark at both themes, so a Dark frame would repeat the Light one |

Figures and files are made up. The backdrop is household-v5's made-up scene record `sbi_fd`: Fixed deposit · SBI,
Akash's, ₹5,17,908 accrued (£4,701 at £1 = ₹110.18), ₹5,00,000 at 7.1%, paying ₹6,17,538 on Sat 10 Mar 2029, so
₹1,17,538 interest. Its Files section holds two files, both kept on Sun 20 Dec 2026:

- `SBI FD receipt.jpg`, "Photo · the deposit receipt", JPEG, 1.2 MB, 3024 × 4032, kept at 18:42;
- `SBI FD advice.pdf`, "PDF · the deposit advice", 2 pages, 184 KB, kept at 18:40.

Both are drawn illustrations made with the design system's tokens and labelled "illustration · made up". None is a
photo, a real document, a bank's mark, a name or an account. The file was opened at 10:14, so its link lapses at
10:19. Akash (admin) is signed in.

### What every option does

- **The wait.** Open shows the viewer at once, with the name and caption the row already has. The stage holds the
  file's shape (it breathes three times at most) and says "Opening the photo… The opening is logged first, then the
  link comes back." Download waits.
- **The five minutes, in plain words.** "Opened at 10:14, and the opening is logged in Audit. Its link works for five
  minutes; after that what is on screen stays until you close it." When the link lapses while the file is open,
  nothing changes: the picture and the pages are already loaded. Download after the five minutes asks the api again,
  which is logged as a second opening.
- **The error.** "This file could not be opened" and "Nothing has changed; try again." are the words `openRefusal`
  uses today. The error has Try again (focused) and Close, and the viewer stays open. The api's more specific refusals
  (404, 403, 503) keep their own sentences in this place.
- **Hide amounts.** A receipt or a statement may show amounts, so with Hide amounts on, the file opens covered: "This
  photo may show amounts, so it opens covered. Show it when no one can see your screen." Show uncovers it for this
  opening only. The opening was still logged when Open was pressed. This is a new behaviour, so Arun should confirm it
  (question 2).
- **Keyboard and focus.** Escape and Close return to the record, and focus goes back to the Open that was pressed (drawn
  ringed on the page behind in A and C). The zoom works with + and −, and 0 fits the file. Every target is 44 px.
- **Glass only where it floats.** In A and B the stage and the facts are content. The web's A uses MA-432's raised
  paper over `--mp-scrim` and `--mp-scrim-blur`. On iPhone only the bars and the sheet's Close are glass. In C every
  control floats over the photo, so each is glass on iPhone and `--mp-material` on the web.
- **No new token.** Every colour is a DS v1 token. The illustrations sit in a `t-light` scope so the paper looks the
  same in either theme, as a photo would.

### Option A, recommended: a viewer over the page

On a desktop it is a dialog: centred, up to 1120 px wide, 44 px from the window's top and bottom, on MA-432's raised
paper over the dim and blur. The header holds the type icon, the name and the caption, and Close. Under it, the left
side is the stage, recessed into the paper, with the toolbar above it: the photo's size, or Page 1 of 2 with ‹ ›, then
− Fit + (Fit width for a PDF). The right side is a 340 px panel, "About this photo": Sent by, Kept, Type, Size and
With, the five-minute note, then Download and Close. At 390 and on iPhone it is a full-height sheet with a grabber. The
same parts run in one column: the stage, then "Pinch or double-tap to zoom" with the buttons kept for keyboards, a
one-line summary of the facts, the note, Download and Close (Save to Files on iPhone). A swipe down closes it.

- **Best at:** it is the pop-up Arun asked for, and it is the Audit screen's viewer (MA-149) with About this photo where
  Audit has Extracted records. So one component opens a file wherever one opens, at both doors. The record stays where
  it was underneath.
- **Gives up:** the side panel takes 340 px of a desktop's width, and on a phone the facts sit under the photo. A modal
  dialog that holds focus (and the inert page behind it) is more to build than a page.

### Option B: in place

No layer. On a desktop the record's pane becomes the file: a Back link to Fixed deposit · SBI (focused), the name and
caption, Download, the toolbar and a 360 px stage, then the four facts in a row and the note. The list keeps the
deposit selected. At 390 and on iPhone the file is a page of its own with the back arrow, like any detail. On iPhone,
Save to Files sits in the toolbar.

- **Best at:** the plainest to build and to use with a screen reader. The file has an address, so the browser's Back
  works.
- **Gives up:** it is not a pop-up. The photo is only the pane's width (about 700 px at 1440) and the record is out of
  sight while the file is open. Reloading the page, or opening it from history, logs a new opening.

### Option C: a lightbox

The window goes dark at both themes and the photo fills it. Close, the name with "1 of 2", About (i) and Download float
at the top. ‹ › at the sides, and a swipe on a phone, move between the record's files. The zoom pill sits at the
bottom. A toast gives the five minutes when the file opens and fades after four seconds (under Reduce Motion it stays
until the next tap). About opens a raised panel on a desktop (drawn on the PDF frame) and a sheet on iPhone.

- **Best at:** the largest picture, and the quickest way to look through several files. On iPhone it is close to Quick
  Look.
- **Gives up:** it is a dark screen even in the light theme. The facts are a tap away, not beside the file. It is the
  furthest from the Audit viewer, so MA-149's board would change to match. Quick Look itself (QLPreviewController)
  would offer the share sheet and need the file on the device first.

### Why A

Arun asked for "a pop-up like thing inside the app". A is that at every width, and it is the viewer already drawn for
Audit, so the two places a file opens look and behave alike at both doors. B is not a pop-up. C is a pop-up but puts
the record's facts and the five-minute note behind a tap, and makes the light theme go dark. If Arun wants C's larger
picture, A's dialog can take a "full window" toggle later without changing its parts.

## What the build touches (for the picked option)

- `web/src/lib/components/records/Sheet.svelte`: Open opens the viewer instead of a tab. No blank tab is needed any
  more, so `BLOCKED` and the pop-up workaround go.
- `web/src/lib/components/records/open-file.ts` and `open-file.test.ts`: a viewer state (opening, open, could not open,
  covered) in place of the tab.
- A new viewer component, `web/src/lib/components/records/FileViewer.svelte` (A: a dialog and sheet that MA-149 reuses),
  with zoom and pan and a PDF renderer.
- `web/vite.config.ts`, the CSP, which today is `img-src 'self' data: blob:`, `connect-src 'self'`,
  `frame-src 'none'`:
  - the photo needs `img-src` to allow the documents bucket's host (dev's and prod's S3 host, and the laptop's
    versitygw at `http://127.0.0.1:7070`);
  - for the PDF, the brief's `frame-src` (the browser's own viewer in an iframe) would end MA-426's "the page frames
    nothing". It also shows a different toolbar in each browser, and on a phone it often shows the first page alone,
    which none of the boards draws. The drawn page controls need a PDF renderer in the page, such as pdf.js, which
    needs `connect-src` for the bucket's host, `worker-src 'self'` (already there) and a CORS rule on the documents
    bucket for the web app's origin. That rule is a Terraform change in `infra/modules/mypaisa/s3.tf`, and versitygw
    needs the same on the laptop. This is question 3 for Arun.
- `#lib/api/documents.ts` and the api: the viewer shows Sent by, Kept and Size, but today a file row carries only `id`,
  `name` and `note`, and the open answer `url`, `expiresAt`, `name` and `mime`. The row, or the open answer, needs
  `sentBy`, `sentAt` and `size`. The backend's `DocumentLink` already copies the Document's display fields
  (files-design §3), so this is a change to the sheet's composer and the api's shapes, not to the rows kept.
  Download needs a link with `Content-Disposition: attachment`: either a second open (`{"from": "sheet", "as":
  "download"}`, logged) or the bytes already fetched by the renderer.
- `web/src/lib/test-ids.ts` and `ios/MyPaisaCore/Testing/TestIDs.swift`: ids for the viewer, Close, Download, the zoom
  and Try again.
- iOS, when the app gets Open: a SwiftUI large sheet (A), with PDFKit's `PDFView` and a zoomable image view.

## Questions for Arun

1. Which option: A, B, C, or none of these.
2. Hide amounts: should a file open covered when amounts are hidden (as drawn), or open as it is?
3. PDFs: draw their pages in the app (pdf.js, needs a bucket CORS rule), as the boards show, or use the browser's own
   viewer in a frame (allows framing the bucket's host)?
4. Download after the five minutes: ask again (a second opening in Audit), as drawn?

## Not drawn

- Drawn for A after the pick (21 Dec 2026), no longer missing: the narrowest (320) and widest (1920) web widths, a long
  file name with a long caption, iPad, and the iPhone at AX5 text. The boards are listed under the pick below.
- B and C stay as the round drew them: no 320, 1920, iPad, AX5 or long-name frames, as they were not picked.
- A record with many files. Only C moves between a record's files; in A and B you close the file and open the next.

## The pick

Picked: **A, a viewer over the page**, 21 Dec 2026 (Arun: "A, as recommended", with the recommended answers).

- Settled: Hide amounts: a file opens covered while amounts are hidden, until the member taps Show.
- Settled: PDFs: their pages are drawn in the app with pdf.js, which needs a CORS rule on the documents bucket (GET from
  the web app's own origin) and the bucket's host allowed for fetches and images in the CSP.
- Settled: Download after the five minutes: it asks again, a second opening logged in Audit.
- Before the build, A gets its remaining states: 320 and 1920, iPad, AX5 text, a long name.

A's remaining states, drawn 21 Dec 2026 (made-up files, as the round's):

- `app-v1/Web v4 · A file opened.dc.html`, under option A:
  - `Browser · A file opened, A · 320 · Light`: the sheet at the window's width; the zoom keeps its three 44 px
    buttons and the hint wraps.
  - `Browser · A file opened, A · Long name · Light`: a long name and a long caption wrap in full in the header (the
    icon and Close hold to the first line); the Files row behind wraps the same way.
  - `Browser · A file opened, A · 1920 · Light`: the dialog stops at 1120 px, centred, 44 px from the top and bottom;
    the stage grows taller.
- `ios-v1/iPad v4 · A file opened.dc.html` (new): `iPad · A file opened, A · Light`, a regular-width window with the
  web's desktop dialog (stage at the left, About this photo at the right, Save to Files), on the iPad frame and glass
  sidebar of `iPad v4 · Budget, assets and debts`. A compact window keeps the iPhone's sheet.
- `ios-v1/iPhone v4 · A file opened.dc.html`, under option A: `iPhone · A file opened, A · AX5 · Light`, drawn tall
  (the whole sheet, the screen's edge marked): Close alone on the top line and pinned, the name and caption wrap in
  full, the facts stack label above value, and Save to Files wraps.
- Both earlier boards' plan line now reads "A picked, Mon 21 Dec 2026." instead of "Options, not picked."; no other
  frame or board name changed.

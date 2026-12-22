# Every file kept, shown and opened from its record (MA-148)

Status: **accepted, 21 Dec 2026** (Arun: "Accept all", to every recommended answer in section 10; his rule is that the
backend design is shown before any backend code). ARCHITECTURE §4.6, "Every file is kept, and opens from the log", is the requirement; this is how MA-148 builds
it. The Audit screen's Files view is MA-149; the chat's upload is MA-37. Examples use made-up names.

## 1. What it does

1. A file is checked (its real type, read from its bytes, and its size: at most 20 MB), then copied to S3 under
   `<household>/<member>/<yyyy>/<mm>/<document_id>`, **before** anything else is written. Nothing is ever deleted.
2. Then one DynamoDB transaction writes a `DOC#` row (the Document), a `DOCOF#` link to the record it belongs to, and
   its audit row. The document id is derived from the sender and the file's SHA-256, so keeping the same file again
   changes nothing.
3. A record's one-asset sheet lists its files in its Files section; **Open** asks the api, which writes an audit row
   for the opening first and then answers a link to the file that works for five minutes.
4. Who opens what (§4.5, §4.6): an owner or admin any file, a member only files they sent, a viewer none. A file the
   reader may not open is not listed, and opening it is a 404, so its existence is not confirmed.

## 2. What exists today

- The unit of work (`registry/uow.py`) writes exactly one audit row per transaction and refuses a commit without it;
  events and audit rows already carry `document_id` (`services/records.py`, `domain/audit.py`).
- Before MA-148: no S3 code in `backend/src`; the api Lambda had no S3 grant (it now reads its own documents bucket on
  dev, decision 7); the laptop's S3 stand-in was a moto server whose data
  is lost when its container stops (`scripts/local/compose.yaml`).
- Terraform's `mypaisa-<env>-documents` bucket exists: private, encrypted, TLS only, no lifecycle rule, prod
  versioned and protected (`infra/modules/mypaisa/s3.tf`).
- The sheet's Files section is a placeholder that is always empty (`wealth/asset_sheet.py`, `no_files`), drawn by
  `web/src/lib/components/records/Sheet.svelte`, whose Open today opens the chat. **A deposit's sheet has no Files
  section at all**, on its picked board or in code (decision 1).

## 3. The design, layer by layer

**Domain, `domain/documents.py` (new, pure).** `Document` (written once, never changed): `document_id`, `sent_by`,
`original_name` (cleaned, never in a key), `mime` (sniffed from the bytes: JPEG, PNG, WebP, HEIC, PDF; HTML, SVG and
zip refused), `size`, `sha256`, `s3_key`, `sent_at`, `via` (migration now, chat with MA-37), `kind`, `caption`.
`DocumentLink` (one per record and document, copying the Document's display fields so the sheet reads in one query).
`OpenLink` (url, expires_at, name, mime). `domain/access.py` gains `can_open(reader, sent_by)`; `domain/audit.py`
gains entity `document`, action `open` and `via: sheet`. `FileRow` gains an optional `id`.

**Ports, `repositories/documents.py` (new).** `DocumentStore` (`get`, `of_record`) and `FileStore` (`put`, write once
with S3 checking the SHA-256; `link`, a presigned GET signed locally). `UnitOfWork` gains `keep_document`,
`link_document` and `record_opening`, each one transaction with its audit row and idempotency key.

**Registry, `registry/documents.py` (new).** `DOC#<document_id>` and
`DOCOF#<record_id>#<sent_at>#<document_id>`, both written once with a condition; no new index (§4.1 holds). At most
five items per transaction.

**Gateway, `gateways/s3.py` (new).** `S3FileStore`: `put_object` with `ChecksumSHA256` and `IfNoneMatch="*"`; the
presigned link sets the response type, `inline` for images and PDFs (else `attachment`), and `no-store`. It has no
delete method. On the laptop the link is signed for the host the browser uses (`127.0.0.1`), since the signature
covers the host.

**Services.** `DocumentService.keep` (check, put the bytes, then the rows through the one write service; a failed
put writes no row; a retry reuses the same key), `link`, and `open` (role check, audit row, then the link).
`AssetsService.asset` passes the record's links the reader may open to the composer, so `wealth` still imports only
the domain.

**Audit rows** (`entity: document`): keep is `create` with the Document's fields and the record; link is `link`;
open is `open` with when the link expires. A row never holds the bytes or the link.

**The sheet.** Each `no_files` becomes `files_section`: empty, byte-identical to today; with files, "1 file", rows
newest first, the note `Photo · <caption>` when a caption was given, else `Photo · Sun 20 Dec 2026 · 1.2 MB`.

**Settings and wiring.** `documents_bucket`, and on the laptop `s3_endpoint` with `s3_link_endpoint` (loopback only);
the laptop never builds a client for real AWS S3. `api/container.py` wires `documents` and `files`; three
lint-imports contracts gain one allowed import each, proved by planted imports.

## 4. The API

- `GET /v1/assets/{record_id}`: unchanged, except each file row carries its `id`.
- `POST /v1/documents/{document_id}/open`, body `{"from": "sheet" | "download"}`: 200 `{url, expiresAt, name, mime,
  size, sentBy, sentAt, caption}`, which the in-app viewer (option A, `docs/design/reviews/MA-148/`) shows; `download`
  is its own logged opening (audit `via: download`) whose link is always an attachment; 403 for a
  viewer, 404 for a file the reader may not open, 503 when no file store is set up. A POST, not a GET, because
  opening writes an audit row: it gets the Origin and JSON checks every write has, and the link never sits in the
  browser's history (decision 9).

## 5. How the slip gets in before the chat takes files

A seed subcommand run by the owner: `stack.sh keep --owner <record-id> <file> --caption "the deposit slip"`, which
calls the same `DocumentService.keep` the chat will. It reuses the seed's guards (loopback, never prod; his database
and dev only from his own terminal, refused under Claude Code); on household-v5 agents and tests run it with made-up
images. No upload route is added: adding happens in the chat (§4.10).

## 6. The laptop's file store

moto loses files on restart. MinIO is out (no official images since Oct 2025, maintenance mode since Dec 2025).
**versitygw** (Apache-2.0, official image, files on a Docker volume, SigV4 and presigned links) replaces moto for S3
alone, on one named volume per database (`mypaisa-local-s3-v5`, `mypaisa-local-s3-owner`), published on
127.0.0.1:7070; moto stays for SNS and SSM. A link from the laptop's HTTPS page to `http://127.0.0.1:7070` is a
top-level navigation, which mixed-content rules allow. SeaweedFS is the fallback.

## 7. Tests

Unit tests with fakes (type sniffing, ids, keys, the 20 MB cap, `can_open`, bytes before rows, audit row before link,
the five-minute link, the rows' words); integration on DynamoDB Local (the transactions, the chain head, time order);
the gateway on moto in process; the api's shapes and refusals; the local stack in Docker (keep a made-up PNG, stack
down and up, and it still opens); the web's Open (Vitest, `MA-148 AC<k>:`). household-v5 keeps no files, so every
asset golden stays byte-identical, except the deposit's empty Files section if decision 1 is yes.

## 8. Build lanes

Wave 0, the lead: the contract files (domain, ports, schemas, the thin router, regenerated api types). Wave 1, four
lanes with one owner per file: data (registry), backend (services, gateway, wiring, the keep command), local stack
(versitygw, volumes, `stack.sh keep`), web (Open on the sheet). Wave 2 on decision 7: dev's read grant in Terraform.

## 9. Left out (lesson 54)

Reading a file into a card (MA-37), the chat's upload (MA-37), the Audit screen's Files view and thumbnails (MA-149),
import ids (MA-111), Debts' Files rows (decision 6), prod's grant (MA-418), Object Lock and S3 data events (not filed).

## 10. Decisions for Arun

| # | Question | Settled (Arun, 21 Dec 2026: "Accept all") |
| --- | --- | --- |
| 1 | A deposit's sheet has no Files section. Add it, board first? | Yes. MA-450's MIS board already draws it; the fixed deposit's board gets the same section |
| 2 | A file row's note | `Photo · <caption>` with a caption, else `Photo · <day> · <size>` |
| 3 | What a member who is not an admin sees in Files | Only the files they sent |
| 4 | How the slip gets in now | The `stack.sh keep --owner` command, run from your terminal |
| 5 | Does `stack.sh reset --owner` empty your files too? | No: only `reset --owner --files` does |
| 6 | The loan sheet's made-up "HDFC statement" row | A follow-up story replaces it with kept files |
| 7 | Dev: let the api read its documents bucket, in this story? | Yes (no cost) |
| 8 | A photo's location data (EXIF) | Kept untouched: the original is the record |
| 9 | Open is a POST, a change to §4.10's "every other data route is GET" | Accept |
| 10 | The laptop's file store | versitygw on a volume per database |

Not yet checked, each a lane's done-check: versitygw on Docker Desktop's volumes and its support for the checksum and
conditional write; the open-in-a-new-tab step under dev's cross-origin policy; whether the developer role may put
objects into dev's documents bucket.

## 11. The in-app viewer (after the first build)

Arun, 21 Dec 2026: "The file opener is not looking good. I want it to be opening in a pop-up like thing inside the
app." Picked: option A, a viewer over the page (`docs/design/reviews/MA-148/decision.md`). Open shows the file in a
dialog (a full-height sheet on a phone) with zoom, a PDF's pages drawn by pdf.js, who sent it, when it was kept, its
type and size, Download and Close; while amounts are hidden it opens covered until Show. The page loads the file from
the bucket's host, so the web app's CSP names the three hosts in `img-src` and `connect-src`
(`http://127.0.0.1:7070`, `https://mypaisa-dev-documents.s3.amazonaws.com`,
`https://mypaisa-prod-documents.s3.amazonaws.com`: one build serves every place), and each documents bucket carries a
CORS rule for GET and HEAD from its own web app's origin (`scripts/local/aws.py`, `infra/modules/mypaisa/s3.tf`).

## 12. Which figures a file gave (MA-463)

Arun, 22 Dec 2026: "I need a way for you to tag that calculation or the amount with the screenshot that I have shared.
So there is kind of a lineage, data lineage." Picked: 1a, one list with the file beside it
(`docs/design/reviews/MA-463/decision.md`).

**What is stored.** A `SourceLink` (`domain/sources.py`) at `GAVE#<record_id>#<source_id>`: the record, the kept file,
when, and what it gave. Each figure is named as a correction names it: `event.<seq>` for a payment or a balance, a
field's name for a detail. On a photo it may say where the figure is read (`top` and `height`, parts of the picture's
height), so the picture opens with that line lit. It holds no amount and no words from the file. The record's events
stay as they were written. A link is written once and never changed; a second link of the same file adds to the first.

**How it is written.** `DocumentService.link_source`: the file must be kept with the record, and every figure must stand
on it, or nothing is written. One transaction, four items, one audit row (`document`, `link`, with the names of what it
gave). The link's id is worked out from what it says, so the same link again writes nothing.

**How it is read.** `wealth/sources.py` gives each row its source: a picture (numbered as the list meets them), typed in,
or an estimate. "Typed in" is said only once some file is tied to the record. A file the reader may not open is "in a
file", with no id and no number. A figure corrected after its file was tied says so. `wealth/history.py` composes the
list; the XIRR's steps carry the same marks (MA-462), and Files says what each file gave.

**A detail's mark (MA-466).** The head's value (while it is the principal), every figure under it and every key detail
carry the source of the field they are read from, with `mark`, the field's name among what the file gave, so the file
opens with that line lit. A detail no file gave has no mark and is not called typed in; a figure worked out from others
(a compounding deposit's value at maturity) never has one.

**The command, until the chat does it (MA-37).** `stack.sh link [--owner] <record-id> <sources.json>`, or
`scripts/seed.sh link local|dev`, with keep's guards: the owner's households are his own hand's alone. The JSON is a
list, one entry a figure: `document_id`, then `day`, `amount` and `what` (`in`, `out`, `balance`), or `field`; and
optionally `top` and `height`. Every entry is matched to exactly one figure on record before anything is written; one
that matches none, or could be more than one, refuses the run. Two alike on one day are matched only by a file that
shows both. A second run writes nothing. It prints ids and counts, never a day, an amount or a file's name.

**Left out.** Tying a figure to its file as the chat reads it (MA-37), a file's figures on the Audit screen's Files view
(MA-149), and links across records, such as one statement for two loans (link each record's own).

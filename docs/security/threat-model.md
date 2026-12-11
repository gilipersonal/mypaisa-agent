# MyPaisa threat model

Drafted 26 Nov 2026 (MA-363) from the repository at e17bb30, by `crew:security`, read only. Corrected the same day
against the scanner work MA-363 added (`scripts/security_scan.sh`, its `ios` mode and `swift-proof`). Method: STRIDE
on each trust boundary.

**What exists today.** A FastAPI app with two public health routes; a SvelteKit PWA on stubbed data with a stubbed
sign-in; an iOS shell with one SwiftUI piece and no sign-in; Terraform for one table, four buckets, the SSM
parameters, the watch tower and the CI roles; five workflows; and, on the laptop only, the local stack (MA-198), its
stand-ins in Docker since MA-387 (DynamoDB Local, ElasticMQ, a moto server, the OpenTelemetry Collector with Jaeger,
WireMock and the local app, every published port on 127.0.0.1), with a database volume of the owner's own that only
he may seed, through MA-110's seed; and, since MA-270, the DynamoDB registry's core in
`backend/src/mypaisa_agent/registry/` (the table that refuses a Scan, the unit of work with the hash-chained audit
row, signed cursors); and, built in part since MA-27, the household's records: `domain/audit.py` (a minimal
`AuditEvent`), the one write service `services/records.py` with its audit row on every write, its `_writer` refusing a
stranger to the household and any member who is not the household's owner or an admin, and the reads in
`services/record_queries.py` under `domain/access.py`; and, since MA-110, the seed (`backend/src/mypaisa_agent/seed/`,
run by `scripts/seed.sh`), which writes household-v5 through that write service as the system actor
(`system:migration`, `domain/system.py`), the one writer that is not a member; no route calls any of it yet. Everything else in this file is the design in
ARCHITECTURE.md, and is marked **planned**. A control is **built** only where a file is named.

**Severity.** P0: household data exposed or changed now. P1: one step from that, or a bypass in built code.
P2: needs a foothold, or a design gap to close before the named story ships. P3: hardening.

How the standards map onto this file is `docs/security/standards-map.md`; what the scanners miss is
`docs/security/scanner-gaps.md`; who checks what, and when, is `docs/security/README.md` and
`.claude/rules/security.md`.

## Assets

| # | Asset | Where |
| --- | --- | --- |
| A1 | The household's records, events and views | `mypaisa-prod-core` (DynamoDB) |
| A2 | Every file a member sends, kept for good; workbooks waiting to import; the nightly Parquet copy | `mypaisa-prod-documents`, `-imports`, `-exports` (S3) |
| A3 | Identities and sessions: Cognito users, refresh tokens, the web session cookie, passkey credentials, invite tokens, the session epoch | Cognito, DynamoDB, the Keychain, the browser (planned) |
| A4 | Secrets: the Claude keys, Twelve Data, the APNs key, the Sign in with Apple key, the Web Push key, the HMAC key that signs the page cursors (planned: its parameter is MA-392; `backend/src/mypaisa_agent/registry/pagination.py` takes it at run time, MA-270); and the sign-in ids that act as audiences | SSM `/mypaisa-agent/<env>/` |
| A5 | The audit log and the RunRecords (their integrity) | DynamoDB: the hash chain built in MA-270 (`registry/uow.py`); built in part (MA-27): a minimal `AuditEvent` (`domain/audit.py`) and the write service `services/records.py`, which writes it with every change; built (MA-110): the entities `member` and `household`, and the actor `system:migration` with `via: migration`, written only by the seed; planned (MA-28): §4.1's `via` values and a run setting `run_id` (today the row carries a `via` from the event's source (`chat` for a member's kind, `migration` for the seed's), and no `run_id`), the actions and entities beyond what the seed adds (MA-110), and reading rows back; planned (MA-397): the weekly chain walk and the reconciliation of records and events with their audit rows; the chain is unkeyed, so it finds an edit only by someone who does not re-chain the rows after it, and MA-397 anchors the chain (the head's hash copied where the app's role cannot write, or an HMAC key that role cannot read), its walk also checking each event's index copies against the event, each view against the fold of its events, and each kind's spec against its audit row (once MA-28 puts the kind's whole spec or its hash in its row); the RunRecords planned (MA-29) |
| A6 | The agent's authority: its tools, Confirm, memory notes, settings | the agent loop (planned) |
| A7 | Money: the Claude ceiling, the AWS budget | Anthropic Console, AWS Budgets |
| A8 | The delivery chain: `main`, the CI roles, Terraform state, the ECR images, the GitHub `prod` environment | GitHub, `wealth-tracker-tfstate`, ECR |
| A9 | Keys on the laptop: the developer role's session, the identity under it, the `gh` token, the App Store Connect key, the signing certificate, the dev Claude key in a process | the laptop |
| A10 | The domain: the `mypaisapp.com` zone, the wildcard certificate, the dashboard origin (the web code's origin and the passkeys' relying party), the association file | Route 53, ACM, CloudFront (planned) |
| A11 | The app staying up, and a TestFlight build that has not expired | all of it |
| A12 | The owner's real household figures (MA-378): the real file and the overlay made from it | the laptop only, in a git-ignored `.local/` (`.local/dataset/household-real.json`, `.local/household-local.json`); the Vite dev server under `pnpm dev:local`; since MA-387 the Docker stack's owner database: the volume `mypaisa-local-ddb-owner`, to be seeded only by the owner (`scripts/local/stack.sh seed --owner`, through MA-110's seed), and while it is up served by DynamoDB Local on 127.0.0.1:8000 with no sign-in |

## Actors

| Actor | Can | Wants |
| --- | --- | --- |
| Owner | everything an admin can; approves prod; security actions | |
| Admin, member, viewer, invitee | per ARCHITECTURE §4.5 | a member or viewer may try to read or write past the role |
| Outsider | reach the public hosts with no account | data, spend, takeover |
| Holder of a lost or stolen device | open the app or a signed-in browser | data, a lasting way in |
| Untrusted text | a file, a statement line, a workbook cell, a fetched page, a merchant name | steer the agent, leak data |
| A sibling host on `mypaisapp.com` | the old tracker at the apex; `dashboard-dev`, `api-dev` | ride or plant a prod cookie |
| A poisoned dependency | npm, PyPI, SwiftPM, a GitHub Action, a base image, a scanner's rules | run in CI or in the app |
| A process or agent tool on the laptop | a plugin, an MCP server, a hook, a prompt-injected session | the keys in A9 |
| Dev principals | the developer role, `ci-dev-deploy`, dev's stack roles | should never reach prod |
| A CI job | any job that holds `id-token` | a role |
| Providers | Apple, Google, Anthropic, AWS, GitHub | trusted; an outage or a breach there is out of our hands |
| The other app in the account | the wealth tracker's roles and resources | outside MyPaisa's guard |

## Findings

Twelve findings from the first pass, filed as one Jira task, **MA-366**. Each is
detailed in the rows below, where its id is named. Status as of this file's date.

| Id | Sev | One line | Blocks |
| --- | --- | --- | --- |
| F1 | P1 if true, not verified | The identity behind the developer role may keep standing admin rights (an IAM user with keys on the laptop) | The first release with household data in prod |
| F2 | P2 | `ci-dev-deploy` can be assumed by any job on `main`, not only the release's dev job | Nothing today; fix at the next bootstrap apply |
| F3 | P2 | "Claude never reads a secret, never puts a prod value, never approves prod" rests on words in the lead's session; `.claude/settings.json` denies only `git push` forms | Nothing; do it with MA-363's rule |
| F4 | P2, design | The developer role's one prod exception also covers the ids that decide who may sign in | MA-109 and MA-143 reaching prod |
| F5 | P2, partly addressed | The replacement for CodeQL Swift scanned almost nothing. MA-363 added Swift SAST on the laptop (`p/swift`, `p/mobsfscan`), `swift-proof` and the `ios` mode. Still open: `p/swift` gives only 2 rules without a Semgrep login, no rules of our own, `ios/src` (TypeScript) is not scanned | MA-363's own merge, now met for the records; the login question stays |
| F6 | P2, partly conditional | The prod guard does not cover what is shared or what already exists in the account (PassRole, AssumeRole, re-trust, Route 53, no resource-side deny) | The first release with household data in prod |
| F7 | P2, design | The web session cookie shares its site with hosts MyPaisa does not control equally (no `__Host-` prefix, no `Origin` check, `/docs` in dev loads a third party's script) | MA-109 and MA-73 reaching prod |
| F8 | P2, owner decision | Linking a new sign-in needs no second check (MA-77), against ASVS L2 | Nothing until Arun answers |
| F9 | P3 | An image with a known critical CVE is pushed and deployed unchecked (`trivy image` is planned, MA-267) | MA-347, the first Lambda on the image |
| F10 | P3 | The SAST gate can lose rules and still pass: the rulesets are fetched at run time and nothing counts them; semgrep and zizmor are pinned by version, not by hash | Nothing |
| F11 | P3, partly addressed | Nothing kept a key file out of a public commit. MA-363 added `*.p8`, `*.p12`, `*.pem`, `*.mobileprovision` and `AuthKey_*.p8` to `.gitignore` and `ios/.gitignore`. Still open: where the App Store Connect key lives (MA-167), and a tree check in the `ios` mode | MA-167 |
| F12 | P3, partly addressed | The built app's hardening is done but not proved. The `ios` mode now asserts the Release app's ATS keys. Still open: `mpBench` is read in every build and is in no gate's list; `style-src 'unsafe-inline'` against ARCHITECTURE.md:1995-1997 | Nothing |

### Open questions for Arun

1. **Linking a sign-in (F8, MA-77).** ARCHITECTURE.md:473-479 lets a signed-in member link a new Apple or Google
   account or a passkey with no second check. ASVS L2 asks for re-authentication before a change to how an account
   signs in. Keep the decision and record it as an accepted risk, or put linking behind the second check?
2. **Semgrep login (F5).** Semgrep's Swift rules are mostly behind a login: `p/swift` gives 2 rules without one,
   65 withheld. Sign the laptop in to Semgrep (free tier; it sends scan metadata to Semgrep), or stay logged out
   with `p/mobsfscan` and rules of our own?
3. **Read-only AWS calls (F1, F6).** May the lead make four kinds of read-only call to the account: `aws iam
   list-users`, `aws iam list-access-keys` and `aws iam list-attached-user-policies` for each user (F1), and `aws iam
   list-roles` with each role's trust and policies when it has no `mypaisa-dev-boundary` (F6)? Add `aws sso-admin
   list-permission-sets` if Identity Center is used. They change nothing.
4. **Money (F4, CIS).** Three fixes cost money or change an owner decision, so each needs his word and its price
   first (`.claude/rules/aws-changes.md`): a customer KMS key, a CloudTrail trail with its bucket, and GuardDuty.

## Boundary 1: the browser and the web app

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| S | The stub session and the dev switches (`DEV_SWITCHES` in `guard.ts`: `?as=`, `?stub=`, `checkin`, `forecast`, `flow`, `records`, `evening`, `audit`, `admin`, `check`, `local`, and MA-35's `setup` (the first-run setup, with `save` for a save that is slow or fails) and `pause` (a pause that fails); and the stub's review states `statements`, `budget`, `home`) count as signed in or pick stub states | `web/src/lib/auth/session.ts:37-104`, `guard.ts:10-25`, `routes/+layout.ts:12-17` | Built as a stub on purpose; no data behind it. Planned: the api's cookie and authorizer (§13) | No check fails if the stub or a switch survives the real sign-in; the web gate looks only for `auth/local` (`scripts/web_gates.sh:143`) | P2 |
| S, T | A sibling host rides or plants the session cookie | ARCHITECTURE.md:2700-2706 | Planned: `HttpOnly`, `Secure`, `SameSite=Strict`, CORS for the dashboard only | No `__Host-` prefix and no `Origin` check in the design (F7) | P2 |
| T | Script injected through a reply, a card or a member's text | `web/src/lib/components/chat/` | Built: no `{@html}` in `web/src` (searched 26 Nov 2026); CSP with SvelteKit's hashes (`web/vite.config.ts:15-31`), asserted by `scripts/web_gates.sh:34-38`; `no-eval` rules (`web/eslint.config.js:41-43`); a card never supplies a URL: its link opens one of seven pages or an `assets/` or `debts/` record whose id is `[a-z0-9_-]+` (`web/src/lib/components/shell/nav.ts`, proved against hostile links in `nav.test.ts`, MA-80), or Audit at one row (`audit?row=` a number) or on all time (`audit?range=all`), and no other query (MA-40, `nav.test.ts`), and the /web card shows only the app's own hosts (`web/src/lib/cards/kinds.ts`, `links.test.ts`, MA-80) | semgrep cannot read `.svelte`; no planted `{@html}` proves the lint bites; `style-src` allows `unsafe-inline` (`vite.config.ts:21`; F12) | P3 |
| T | The page framed by another site | | Planned: security headers on CloudFront (§8.4). The CSP is a meta tag, which cannot carry `frame-ancestors` | No CloudFront in `infra/` yet; the header scan is planned (`docs/RESEARCH.md` §7.2, gate 7) | P2 |
| R | A change made in the browser with no trace | `web/src/lib/wealth/correct-outbox.ts`, `web/src/lib/components/correct/queue.svelte.ts` (MA-201), `confirm.undo` in `web/src/lib/chat/flows.ts` (MA-36) | Planned: an audit row in the same transaction (§4.6). Built on stub data (MA-201, 2 Dec 2026): a correction saved offline carries the member who made it and is sent only in that member's session; sign-out discards it (`correct-outbox.test.ts`, `waiting.test.ts`, `session.test.ts`) | Not built server side; two tabs can send one queued correction twice and `seen` is optional (MA-374) | P2 |
| I | An amount seen, heard or found while Hide amounts is on | `web/src/lib/privacy/mask.ts`, `web/src/lib/components/home/cards/text.ts`, `components/records/{Money,Words}.svelte`, `admin/Money.svelte`, `audit/Fig.svelte`; in the chat (MA-372) `components/chat/Said.svelte`, `Message.svelte`, `ConfirmCard.svelte` (`foldRows`, `tech.masked`), `DraftCard.svelte`, `chat/heard.ts` | Built (MA-95, 1 Dec 2026): every hidden amount is the fixed text `£••••` with its currency, never the figure or its length, in the page and the accessibility tree; scale words (`crore`, `m`, `bn`) hidden with the digits; proved by `masks.test.ts`, `mask.test.ts`, `text.test.ts`. In the chat (MA-372, 9 Dec 2026): the Technical fold hides the units, the rate and the sum and keeps the public price; every amount the chat reads from a member's words is marked on her message and hidden where it stands, as `role="img"` "hidden"; a bare figure is also hidden after a verb that moves money, before "into" or "in" a named place, with a scale word or a currency word; proved by `chat/amounts-read.test.ts` (every form the parsers accept), `chat/flows.test.ts`, `chat/register.test.ts`, `components/chat/message.test.ts`, `privacy/mask.test.ts` | Record and member names are not masked (a name holding a figure would show it); `text.test.ts` reads card data, not rendered cards; a board's `.mp-mask` hides its text but leaves it in the DOM, so a web component copied from a board must write the mask text itself; amounts with no currency sign ("65 lakh") are not masked outside the chat; in the chat a bare figure the chat did not read as an amount and that fits none of `maskSaid`'s contexts still shows ("EMI 39390", "my pension is 85000"), and one the chat reads later shows until its answer comes (about 500 ms on the stub); how wide "a money context" is was decided in Arun's place and is put to him on MA-372; a card body's unit counts are MA-386; the Confirm card's unsure, Undo and undone lines and the Portfolio card's notes are drawn without the mask (MA-376). MA-201's editor never puts a hidden figure in its field until Show this figure (`correct/editor.test.ts`) | P3 |
| I | Figures left on a shared laptop | `web/src/lib/sw/shell.ts:15-28`, `web/src/lib/chat/outbox.ts` (`mp.chat.outbox`), `web/src/lib/wealth/correct-outbox.ts` (`mp.correct.outbox`, MA-201), `web/src/lib/auth/session.ts` | Built: the service worker never stores `/v1` or `/.well-known` (`shell.test.ts`); sign-out empties the chat outbox and discards the member's queued corrections (MA-201, `session.test.ts`) | Both outboxes keep unsent words in `localStorage` in the clear with no expiry, the correction outbox with its figure before and after (MA-375); a session that ends without signing out leaves the chat outbox for the next member | P3 |
| I | The invite token in the address | `web/src/routes/join/[token]/` | Planned: single use, 24 hours, bound to household and role (§4.5) | `Referrer-Policy: no-referrer` and keeping the path out of logs are not stated | P3 |
| D | Many open streams | | Planned: one leader tab, closed 60 s after hidden, reserved concurrency of about 20 (§19.5) | Not built | P3 |
| E | A role enforced only in the page | the in-place pencils and the correction queue (MA-201), Undo on the Confirm card (MA-36), the delete, restore and close cards and Audit's Restore it in the chat (MA-309, `chat/delete.ts`, `components/chat/SecondCheckDialog.svelte`) | Planned: the authorizer and the write service decide (§4.5, §4.10). In the page: pencils, the waiting line and Undo are shown only to an admin, and the stub refuses a member (`stub/record-correct.ts`, `chat/flows.ts`, `chat/delete.ts`: a member's delete or restore is refused before any card, `chat/delete.test.ts`, MA-309 AC1) | Not built server side; Undo needs one conditional write on the record as the save left it; the stub's second check before a delete or a restore is the page's own (MA-309), and the api must verify a fresh assertion bound to that one action before it writes (§4.5) | P2 |

## Boundary 2: the iOS app

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| S | The sign-in stub or a base URL override in a shipped build | `ios/MyPaisa/AppConfig.swift:10-14`, `:28-32` | Built: `#if DEBUG`; `scripts/ios_gates.sh` greps the Release binary and bundle (`:49`, `:79-95`); `scripts/security_scan.sh ios` also refuses the local stack's address, dev's host, `MP_PROBES` and the stub's launch hook in the Release app, read from `scripts/security/ios-allow.json` | `mpBench` is read in every build (`SceneDelegate.swift:41-44`) and is in neither list (F12) | P3 |
| T | Traffic read or changed on the way | `ios/MyPaisa/Info.plist:33-39`; `project.pbxproj:405`; `ios/Config/Prod.xcconfig:6` | Built: ATS on, local networking removed outside Debug, an https base URL compiled in and checked (`ios_gates.sh:85`). The `ios` mode refuses a loosened ATS in every `Info.plist` and in the built Release app, and an exception domain the allow-list does not name (MA-363, laptop only). No pinning, by decision (§13) | The Dev app's built plist is not read (only the Release app) | P3 |
| T | A link opens the app and acts | `SceneDelegate.swift:51-57` passes every URL to React Native | No URL scheme, no associated-domains entitlement, an empty association file (`web/static/.well-known/apple-app-site-association`). The allow-list already names the only associated domains allowed | When `/join/<token>` lands: one place checks host and path, and no link acts without a tap | P2 |
| I | Tokens or the offline copy read from the device or a backup | | Planned: Keychain, this device only, after first unlock; complete file protection; the switcher snapshot hidden (§13) | No code and no entitlements file yet. On the laptop semgrep's Swift rules now read the Swift (`p/swift` gives 2 rules logged out; `p/mobsfscan` adds Keychain accessibility, logging, weak hash and the like) and `ios-allow.json` limits `keychain-access-groups` to the app's own ids. No rule of our own yet (F5) | P2 |
| I | A figure or token in a log, a screenshot or a notification | `SceneDelegate.swift:43` logs timings only | Planned: no amount in a notification unless asked (§13). `p/mobsfscan` has logging rules for Swift | Not built | P3 |
| I | The privacy manifest says nothing is collected | `ios/MyPaisa/PrivacyInfo.xcprivacy:32-35` | True today | Must change with the first real data; no scan reads it | P3 |
| D | A TestFlight build expires | | Planned: a day-60 alert, a day-75 banner, a minimum-version route (§17.4) | Not built | P3 |
| E | Face ID on the phone taken as server proof | | Planned: the second check is a server-verified assertion bound to the action (§4.5) | Not built | P2 |
| T | A poisoned native dependency | `ios/Packages/MyPaisaUI/Package.resolved`; `web/pnpm-lock.yaml` | Built: osv-scanner reads both (`scripts/security_scan.sh`, `scan_deps`); pnpm waits a day for a new version and runs no install script but esbuild's (`web/pnpm-workspace.yaml:48-50`) | React Native's prebuilt frameworks are fetched at `spm update`; their integrity was not examined | P3 |

## Boundary 3: API Gateway and the Lambdas

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| S | A route ships with no authentication | `backend/src/mypaisa_agent/api/routers/` | Built: only `/v1/health` and `/v1/health/ready`, public by design (`health.py:9-24`). Planned: the authorizer on every call, and a smoke that expects 401 on every OpenAPI route (§17.4) | No test yet fails a new router that lacks the auth dependency | P2 |
| T | A request changes fields it should not | | Planned: `PATCH /v1/records/{id}` takes only editable fields, from an admin, through the write service (§13). Built: strict Pydantic models and typed problems (`api/problems.py`) | Not built | P2 |
| R | A write with no audit row; a run with no record | `backend/src/mypaisa_agent/registry/uow.py` | Built in part (MA-270): `TransactWriteUnit` commits a change and its hash-chained audit row as one transaction and refuses to commit with no audit row, sending nothing (`backend/tests/unit/test_registry_uow.py`, `test_a_write_with_no_audit_row_is_refused_and_nothing_is_sent`); one failing condition writes nothing at all (`backend/tests/integration/test_registry.py`, `test_one_failing_condition_writes_nothing_at_all`). The refusal holds only through `TransactWriteUnit`: `DynamoTable.put` (`registry/client.py`) writes one item with no audit row, for tests and items that are not a household's change. Built in part (MA-27): the one write service, `services/records.py` (`RecordWriteService`), writes every record, event and kind change with its audit row through `TransactWriteUnit`, and only the household's owner or an admin writes (`backend/tests/unit/test_record_services.py`, `test_only_an_owner_or_an_admin_writes`; `backend/tests/integration/test_records.py`, `test_a_stale_version_and_a_replay_are_refused_with_nothing_written`). Built (MA-110): the seed writes only through the write service, as the system actor, each change with its audit row: a member's says `entity: member`, the household's settings' `entity: household` (`backend/tests/unit/test_system_writes.py`, `test_only_the_system_adds_a_member_and_its_audit_row_says_entity_member`, `test_only_the_system_sets_the_households_settings_once`; `backend/tests/integration/test_seed.py`). Planned (MA-28): §4.1's `via` values and a run setting `run_id` (today the row carries a `via` from the event's source (`chat` for a member's kind, `migration` for the seed's), and no `run_id`), the actions and entities beyond what the seed adds (MA-110), and reading rows back; a RunRecord per run (§9.1, MA-29) | Nothing yet stops a household's change written with `DynamoTable.put`; the test that fails a change written around the write service is MA-28's; no RunRecord yet | P2 |
| I | An error or a log line carries content | `api/problems.py:48-62`; `api/app.py:21-28` | Built: a 500 says nothing; validation errors carry location and type only; prod serves no `/docs`. Planned: the leak test (§9.9) | `/v1/health` tells anyone the version and environment; `/docs` in dev loads a third party's script (F7) | P3 |
| D | Floods on the open routes (`/auth/nonce`), or on Claude | | Planned: the ceiling and its guards (§14.1), reserved concurrency on the stream | No throttle or WAF is defined in `infra/` | P2 |
| E | One member reads another household, or another member's detail | `backend/src/mypaisa_agent/services/record_queries.py`, `domain/access.py` | Built in part (MA-27, MA-33): every item of a household keyed by it; reads go through `services/record_queries.py`, which applies §4.5's rule from `domain/access.py` (the household's owner or an admin sees every record, a member their own and those of members who share their detail, a viewer the records of members who share their detail, nothing else; masking a viewer's figures is §11's, at the API (Planned: MA-388 for Home, MA-396 for every other read) and the screens), with the member's role read from the store, never from the caller (`backend/tests/integration/test_records.py`, `test_a_member_cannot_read_another_members_unshared_record`, `test_another_household_is_never_read`; `backend/tests/unit/test_record_services.py`, `test_a_viewer_reads_a_sharers_records_and_transactions_and_nothing_else`; `test_a_members_pages_hold_exactly_what_they_see_and_tokens_tell_nothing_else`, in `backend/tests/unit/test_record_services.py` and `backend/tests/integration/test_records.py`; `test_an_owners_pages_are_one_query_each_and_carry_no_marks`, in `backend/tests/unit/test_record_services.py`). For the household's owner or an admin each question is one Query; for any other member the service reads on, past events they may not see, until a page is full, and every token it hands back is positioned at an event they may see. Built (MA-110): the seed is the one writer of `MEMBER#` items today, as the system, create only, each with its audit row, and a second owner is refused (`backend/tests/unit/test_system_writes.py`, `test_only_the_system_adds_a_member_and_its_audit_row_says_entity_member`, `test_a_second_owner_is_refused`). Planned: the principal from the api's authorizer on every route (MA-75, MA-388); the other writers of `MEMBER#` items, whose role and `share_detail` decide every read (MA-32, MA-168, MA-185, MA-308, MA-102, MA-172); a member turning sharing their detail on or off (MA-395); a kind's second check before it is approved (MA-197) | No route reads records yet; the rule holds only through `RecordQueryService`. A member's read costs, in latency and read capacity, every event it passes over, so its timing tells roughly how many hidden events it passed: a known gap; Planned: a read bounded by what the member sees (MA-398) | P1 |
| E | A member acting as the system | `backend/src/mypaisa_agent/domain/system.py`, `domain/members.py`, `services/records.py`, `backend/pyproject.toml` (import-linter) | Built (MA-110): the system is its own type, `SystemActor`, writing as `system:migration` with `via: migration`, and only the seed acts as it; no member or principal id starts with `system:`, in any case (`backend/tests/unit/test_seed_domain.py`, `test_a_member_or_principal_named_as_the_system_is_refused`); a member's write that claims `migration` or `system` as its source is a `SystemOnlyError` before anything is read or written, and the system writes only as `migration` (`backend/tests/unit/test_system_writes.py`, `test_a_member_cannot_write_as_migration_or_system`, `test_the_system_writes_only_as_migration`); only the system adds a member or sets the household's settings (`test_only_the_system_adds_a_member_and_its_audit_row_says_entity_member`, `test_only_the_system_sets_the_households_settings_once`); a member or a viewer is still refused every write (`test_a_member_or_viewer_is_still_refused_every_write`); the api never imports `domain/system.py` and nothing imports the seed, import-linter contracts each proved by a planted import; and no module under `api/` names `SystemActor` or `Writer`, by any import path, `services.records` included, an AST test proved by a planted name (`backend/tests/unit/test_layer_contracts.py`) | The type is a check inside the package, not a boundary: any module that may import `domain/system.py` can make a `SystemActor`. The api's import-linter contract refuses only a direct import, since the api will import services, which import the actor; the AST test in `backend/tests/unit/test_layer_contracts.py` (MA-110 review round 1, R1-c3) closes that path by refusing `SystemActor` and `Writer` named under `api/`. Both are checks on the code at the gate, not a boundary at run time | P2 |
| E | A function's role reaches more than its job | `infra/modules/mypaisa/probe.tf:16` | Built: dev's roles carry the boundary. Planned: a role per function naming its own resources (§17.1) | Prod's roles carry no boundary | P2 |

## Boundary 4: Apple, Google and Cognito

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| S | A forged, replayed or misdirected identity token | | Planned: issuer, audience, expiry, issue time under five minutes, the api's nonce, replay refused; mapped by `sub`, never by address (§13) | Not built. Also to state: an algorithm allowlist, keys only from the provider's published set, a conditional write on the nonce | P1 when built |
| S | The audience is swapped from the laptop | `infra/bootstrap/prod_guard.tf:56-73`; `infra/modules/secrets/main.tf:33-41` | The put is logged by CloudTrail | F4 | P2 |
| S | A live session links a new sign-in and keeps it | ARCHITECTURE.md:473-479 | Planned: an audit row and a new-device message | No second check, by decision (F8) | P2 |
| T | A passkey made for one host used on another | | Planned: the relying party is the dashboard's own host, fixed before anyone registers (§4.5) | Good: a sibling host cannot assert it | |
| R | A sign-in, link or unlink with no trace | | Planned: each is an audit row | Not built | P2 |
| I | A client secret or provider key read by CI | `infra/bootstrap/roles.tf:110-113` | `ci-plan` holds `ReadOnlyAccess` less the denies | Keep the pool's clients without a secret and use no Cognito identity provider: `DescribeUserPoolClient` and `DescribeIdentityProvider` return them | P3 |
| D | The custom-auth triggers called without end | | | No limit stated for `/auth/*` | P2 |
| E | An invite used twice or for a higher role | | Planned: single use, bound to the role | The redemption must be one conditional write | P2 |

## Boundary 5: DynamoDB

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| T | A dev principal writes prod's table | `infra/bootstrap/prod_guard.tf:19`, `:141-146` | Built: denied by name and by tag; proved by `scripts/infra_guard_check.py:80` | Roles that already exist, and no resource policy on the table (F6) | P2 |
| T | A write crosses households | `backend/src/mypaisa_agent/registry/uow.py`, `registry/client.py` | Built in part (MA-270): a unit is opened for one portfolio and refuses an item keyed to another portfolio's partition (`backend/tests/unit/test_registry_uow.py`, `test_a_unit_refuses_to_write_into_another_portfolios_partition`); every read is a Query on one partition and a Scan is refused (`backend/tests/unit/test_registry_client.py`, `test_a_scan_is_refused_and_never_reaches_the_client`; `backend/tests/integration/test_registry.py`, `test_a_scan_is_refused_against_the_real_table`). The refusal holds only through `TransactWriteUnit`: `DynamoTable.put` (`registry/client.py`) writes one item with no audit row, for tests and items that are not a household's change. Built in part (MA-27): the write service's `_writer` (`services/records.py`) refuses a principal who is not a member of the household it writes to, and writes nothing (`backend/tests/unit/test_record_services.py`, `test_a_stranger_to_the_household_writes_nothing`). Planned: the portfolio a unit is opened for comes from the calling member's rights (`CurrentMember`, MA-388; the authorizer, MA-75), tested member by member (§4.5) | Nothing yet ties the portfolio to the caller; `DynamoTable.put` takes any key | P1 when built |
| R | An audit row edited or removed | `backend/src/mypaisa_agent/registry/uow.py` | Built in part (MA-270): each row's hash is `sha256(prev_hash + canonical JSON of the row)`, the portfolio's `AUDITHEAD` item moves to it only under a condition (a lost race is `AuditChainMismatchError`), and a row's `ts` is never earlier than the head's (`backend/tests/unit/test_registry_uow.py`; `backend/tests/integration/test_registry.py`, `test_the_audit_chain_links_each_row_to_the_last_and_verifies_as_read`, `test_an_edited_audit_row_no_longer_verifies`, `test_a_wrong_audit_head_is_a_chain_mismatch`). The refusal holds only through `TransactWriteUnit`: `DynamoTable.put` (`registry/client.py`) writes one item with no audit row, for tests and items that are not a household's change. Built in part (MA-27): a minimal `AuditEvent` (`domain/audit.py`), written by `services/records.py` with every change. The chain itself breaks only when an audit row is edited (a removed row leaves the next one following nothing). An edit to a record or event item leaves its audit row as it was, so the item disagrees with its audit row, and MA-397's reconciliation finds it (Planned). The chain is unkeyed, so it finds an edit only by someone who does not re-chain the rows after it: MA-397 anchors the chain (the head's hash copied where the app's role cannot write, or an HMAC key that role cannot read), and its walk also checks each event's index copies against the event, each view against the fold of its events, and each kind's spec against its audit row (once MA-28 puts the kind's whole spec or its hash in its row) (Planned). Planned (MA-28): §4.1's `via` values and a run setting `run_id` (today the row carries a `via` from the event's source (`chat` for a member's kind, `migration` for the seed's), and no `run_id`), the actions and entities beyond what the seed adds (MA-110), and reading rows back; the weekly chain check (§4.6, `AuditChainOk` in §9) is MA-397's | The chain detects an edit to an audit row, it does not prevent one: the app's role can still change any item, the chain is unkeyed, so it finds an edit only by someone who does not re-chain the rows after it, and nothing anchors the chain, walks it or reconciles the items on a schedule yet (MA-397) | P2 |
| I | Read at rest or from a backup | `infra/modules/mypaisa/main.tf:16`, `:28-32` | Built: deletion protection and point-in-time recovery in prod; the AWS-owned key | No customer key, by cost | P3 |
| I | CI reads items | `infra/bootstrap/roles.tf:190-214` | Built: denied; proved by the guard check | | |
| D | On-demand cost runs away | `infra/bootstrap/budget.tf` | Built: alerts at 80% and 100% | Alerts only | P3 |

## Boundary 6: S3 (documents, imports, exports, the site)

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| S | A link to a file passed on | | Planned: five-minute links after a role check, each opening an audit row (§4.6) | Not built | P2 |
| T | A file overwritten or deleted | `infra/modules/mypaisa/s3.tf:22-24`, `:57-65` | Built: `prevent_destroy`; versioning in prod | No Object Lock; the app's role must never hold `DeleteObject*` | P2 |
| T | A hostile file: HTML, SVG, a macro workbook, a zip bomb, a PDF | `web/src/lib/chat/files.ts`, `web/src/lib/components/chat/Composer.svelte` (MA-37) | Planned: read by a quarantined extractor with no tools (§21.2). Built on stub data (MA-37, 9 Dec 2026): the chat takes one file at a time, a PDF or a PNG, JPEG, GIF or WebP image, from +, a drop or a paste, by its declared type (`chat/files.test.ts`); the stub reader is `web/src/lib/chat/reader.ts` | Not stated: a type allowlist checked on content, a size cap on the upload itself (a presigned PUT does not cap size), `attachment` disposition and a fixed type on the open link, the link staying on S3's host | P2 |
| T | A file name becomes a path | | Planned: `<household>/<member>/<yyyy>/<mm>/` (§4.6) | Say that the key is made by the server and the name is only metadata | P3 |
| R | A file read with no trace | | Planned: each opening is an audit row | No S3 access log or data events | P3 |
| I | A bucket or an object made public | `s3.tf:27-55`, `:67-94`; `infra/.trivyignore:3-7` | Built: owner enforced, all four public blocks, S3 encryption, TLS only; trivy's key finding accepted with its reason | No deny for principals other than prod's own (F6) | P2 |
| I | The Parquet copy outlives its use | | Planned: "encrypted, with a set retention" (§11.1) | No lifecycle rule yet | P3 |
| D | Storage grows for good | | By decision: every file is kept | No rule for old versions; the 20 MB cap is planned for workbooks only | P3 |
| I | A PDF's password seen, kept or logged | `web/src/lib/components/chat/Composer.svelte`, `web/src/lib/chat/session.svelte.ts` (`unlock`) | Built on stub data (MA-37, 9 Dec 2026): the composer becomes a password field for that one file, nothing binds its value, it clears once sent, and the password goes straight to the transport, never into the conversation (which shows "Password sent · not kept"), the outbox, the session, `localStorage` or a log (`session-files.svelte.test.ts`, MA-37 AC4); the stub knows only the locked file's hash | The server side is not built: for the password, the password goes with the read request straight to the code that opens the PDF in memory, before the extractor's model call, and is then forgotten; it never reaches the model, a queue, a dead-letter queue, a ChatTurn, a RunRecord, a span or a log, and a read that fails asks for it again rather than retrying (ARCHITECTURE §8.4, §21.2); how a CAS statement sent in the chat is opened is an open question on MA-152, with three answers on record: §20.2 opens it on the device and never sends the password; the Agent Journey explainer takes it in a secure field in the app, never in the chat, and sends it with the file's id to the worker; MA-37's pick c2 takes it in the composer. The stub's check is `draftHash` (FNV-1a, fast and unsalted, `web/src/lib/cards/draft.ts`): fine for its made-up password, never for a real one; real unlocking is the server's (MA-37 security scan, 9 Dec 2026) | P2 |
| I | A member's waiting file left on a shared laptop | `web/src/lib/stub/file-inbox.ts` (`mp.stub.files`, MA-37) | Stub only: so an admin opened in the same browser is told of a member's file, the stub keeps what Files lists (name, kind, size, who, when, her words) in `localStorage`; never the file's bytes or a password (the caller, `stub/audit.ts`, passes only those fields; `file-inbox.test.ts`) | Kept with no expiry and not cleared on sign-out; it goes when the api keeps files (§4.6) | P3 |
| E | A member who is not an admin reads a file into a card | `web/src/lib/stub/audit.ts` (`canRead`), `web/src/lib/components/audit/FileCard.svelte` (MA-37) | Built on stub data (MA-37, 9 Dec 2026): Read it into a card shows for an admin only (`components/chat/files.test.ts`, MA-37 AC6); a member's own file is kept and not read | A client gate only (the stub's member comes from `?as=`): the api must refuse a member's read and any write drafted from it, with an audit row (§21.2, MA-308); and it must check a file's content, not its name or type (the composer takes a `.pdf` by name) | P2 |
| E | The one-time upload link (§17.5) used by someone else | | Planned: one `.xlsx`, 20 MB, 15 minutes, nothing written until Confirm with the second check | Not built | P2 |

## Boundary 7: the Claude API and the agent's tools

All planned (ARCHITECTURE §21.2, §22.3, §11.1) but the last row. Nothing here can be tested until MA-271.

| | Threat | Planned control | Gap | Sev |
| --- | --- | --- | --- | --- |
| S | Text in a file or page speaks as the system or a tool | Third-party text only as labelled data in a tool result or a document block | | P1 when built |
| T | An injection makes a write | Drafts write nothing; Confirm commits the draft whose hash `PendingAction` holds; the policy gate; admin tools in code | | P1 when built |
| T | A poisoned note steers later runs | A run that read untrusted text writes no note; notes are read as data (§22.3) | | P2 |
| R | "Why did it say that" has no answer | The RunRecord with each tool call and the guards' decisions (§9.1) | | P2 |
| I | Data leaves through a search query or a fetched link | Server tools only in a call with no household figure; fetch only links already in the conversation; a tainted conversation loses outbound tools | A holding's name and ISIN still go to the search; accepted | P2 |
| I | Household figures at Anthropic | A key per environment in SSM | Anthropic's retention terms for the workspaces are not recorded in ARCHITECTURE | P2 |
| I | The system prompt is public | The repository is public | Rule to write down: no secret and no real figure in any prompt, recording or eval case | P3 |
| D | Spend without end | The ceiling's ladder, per member, day and run; the Console limit (§14.1) | | P2 |
| E | The model's SQL reads past the asker | DuckDB read only, external access off, configuration locked, 10 s and 10,000 rows, over the asker's views (§11.1) | | P1 when built |
| T | A poisoned SDK or model change | Built: `backend/uv.lock` with hashes, installed with `--require-hashes` (`Dockerfile:31-34`); pip-audit (`scripts/backend_gates.sh:23-27`) | The local agent uses a model alias (`scripts/local/agents.py:18`); prod must pin snapshots | P3 |

## Boundary 8: GitHub Actions, OIDC and Terraform

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| S | Another repository, a fork or a rename assumes a CI role | `infra/bootstrap/roles.tf:52-97`; `ecr.tf:81-100` | Built: GitHub's immutable subject with the owner's and the repository's ids, audience `sts.amazonaws.com` | | |
| S | Any job on `main` assumes `ci-dev-deploy` | `roles.tf:62-65` | | F2 | P2 |
| T | An action is replaced under us | every `uses:` in `.github/workflows/` | Built: pinned to commit SHAs; zizmor (`scripts/security_scan.sh`, `scan_workflows`); actionlint (`ci.yml:442-461`); CodeQL for the workflows (`codeql.yml`) | A weekly grouped update is merged on green checks | P3 |
| T | The plan applied is not the plan read | `release.yml:252-259` | Built: the digest must match | | |
| T | A value put by hand is overwritten by an apply | `release.yml:157-158`, `:272` | Built: `release.py secrets-safe` | | |
| T | An image is swapped or ships a known CVE | `ecr.tf:13`, `:16`; `ci.yml:418-440` | Built: immutable tags; the digest is carried | Nothing reads the scan (F9) | P3 |
| R | Who released what | | Built: the release run in GitHub; CloudTrail's 90-day event history | No trail, no alert on a prod parameter change | P3 |
| I | CI reads secrets, records or files | `roles.tf:144-215` | Built: explicit denies; proved by `infra_guard_check.py:112-146` | Object keys and parameter names stay listable; the alert address is in the two states it may read | P3 |
| I | A secret in state | `infra/modules/secrets/main.tf:49-60` | Built: `value_wo`; separate secrets roots | | |
| I | The plan comment leaks, or the commenting job holds AWS | `ci.yml:247-335` | Built: two jobs, one with `id-token`, one with `pull-requests: write` | | |
| D | A dev principal deletes the OIDC provider | `prod_guard.tf:187-199` | Creation is denied | Deletion is not | P3 |
| E | A dev principal reaches prod | `infra/bootstrap/prod_guard.tf` | Built: by tag, by name, by boundary; `tf.sh` refuses a local prod apply (`infra/scripts/tf.sh:45-48`) | F6 | P2 |
| E | Workflow text injection | `jira-key.yml:32-38`; `ci.yml:70-78`; `release.yml:58-64` | Built: untrusted fields pass through `env`; the `workflow_run` trigger is fenced to a push to `main` in this repository; zizmor reads every workflow | | |

## Boundary 9: the laptop and its keys

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| S | The identity under the developer role is itself an admin | `infra/README.md`, "The first time" | | F1, not verified | P1 if true |
| S | The developer session is lifted from the laptop | `infra/bootstrap/roles.tf:9-30` | Built: MFA to assume | A session lasts 12 hours and any local process can use it | P2 |
| T | An agent session reads a secret, puts a prod value or approves prod | `.claude/settings.json:41-51` | The crew guard, inside crew agents; the rule `.claude/rules/security.md` (MA-363) says agents never read a secret's value | F3: no deny or hook in the lead's session | P2 |
| E | The owner's `gh` token approves prod | `infra/bootstrap/github.tf:9-16` | Arun is the one reviewer | The token can approve through the API; hardware-key 2FA on GitHub does not cover a token already on disk | P2 |
| I | The App Store Connect key file is copied or committed | `README.md:270`; `PLAN.md:112` | Kept out of GitHub by rule; since MA-363 `*.p8`, `*.p12`, `*.pem`, `*.mobileprovision` and `AuthKey_*.p8` are in both ignore files; gitleaks reads history and staged files | F11: where it lives is MA-167's; no tree check yet | P3 |
| I | The dev Claude key in a local process | `scripts/local/run.py:22-34` | By design; never printed | | P3 |
| I | The local stack reached from another machine or page | `scripts/local/app.py` (`create_local_app`'s `loopback_only` middleware); `scripts/local/config.py` (`peer_allowed`, `is_loopback`, `is_private`, `in_docker`) | Built: every request is checked by peer and by Host, and the Host must be loopback; outside Docker the peer must be loopback too; in Docker mode (`in_docker`: its flag and Docker's own marker file) any private-range peer is admitted, since the host's requests reach the `api` container through the bridge's gateway; every published port binds to 127.0.0.1 (MA-387) | The stub's tokens are guessable by design; in Docker mode any private-range peer that sends a loopback Host is admitted (other containers, through host.docker.internal); the stack is not always synthetic data: under `stack.sh up --owner` it may hold the owner's figures (Boundary 10) | P3 |
| E | A plugin, MCP server or hook runs with the owner's rights | | | No inventory, no pinning. The agent supply chain (ASI04) is widest here | P2 |
| R | An act on AWS with no name | `roles.tf:12` | `sts:SetSourceIdentity` is allowed | Not required | P3 |

## Boundary 10: the owner's real figures on the laptop

Added 2 Dec 2026 (MA-378). The web app's stub runs on made-up figures: household-v5 by default since MA-380,
with the shape of the owner's own household (`ARCHITECTURE.md` §8.4). The real figures load only on the
owner's laptop, from a file git ignores, by his own hand: in the web app's dev server and in his Docker stack's owner
database (MA-110) (A12). The new entry point is the Vite dev server's virtual
module `virtual:mypaisa/local-figures` under `pnpm dev:local`; since MA-387, also the Docker stack's owner database,
served by DynamoDB Local on 127.0.0.1:8000 with no sign-in while it is up. The repo is public, so a real figure committed or built
is exposed at once.

| | Threat | Where | Control today | Gap | Sev |
| --- | --- | --- | --- | --- | --- |
| I | The real file or the overlay is committed to the public repo | `.gitignore` (`/.local/`, `**/household-real*.json`, `**/household-local*.json`) | Built: git-ignore, and (MA-378) `scripts/privacy_gate.py ci`, one step in `.github/workflows/ci.yml`'s Security job after its `selftest` (fixtures in `scripts/privacy/fixtures/`), refuses a tracked path under `.local/` or named `household-real*`, `household-local*` or `privacy-terms*`, and fails closed on a file it cannot read; its `selftest` (24 cases, MA-378-AC5) plants each fault | `git add -f` or a copy under another name is caught only by CI, after the push, when the branch is already public; no pre-commit block (accepted) | P2 |
| I | A real figure typed into a tracked figure set or the stub's JSON | `docs/design/figures/household-v5.json`, `docs/design/figures/*.json`, `web/src/lib/stub/*.json` | Built (MA-378): `scripts/privacy_gate.py ci` refuses a `household-v5.json` that differs from `make_household_v5.py`'s output, a failing `household_v5.py check`, an account field with more than four digits, a v5 string with five or more digits in a row, and any string of nine or more digits in those JSON files. v5's figures come from a seeded generator (`random.Random(378)`), never from a real figure | A real figure under five digits, or a real name, in a file the check does not read is not caught; no sweep of the whole repo (accepted) | P3 |
| I | The real figures reach the built site | `web/local-figures.ts`, `web/src/virtual-modules.d.ts` | Built (MA-378): the plugin is on only for the dev server, in development mode, with `MYPAISA_FIGURES=local`; a build, `pnpm preview`, Vitest and CI get `null` and never read the path. `web/src/lib/stub/local-figures.test.ts` holds six cases (a build pointed at a path that throws still returns `null`). `scripts/web_gates.sh` runs its one build with the flag on and a canary file holding a random marker, reads a known string first (lesson 49), then fails on the marker or a file named `household-local*` in `build/`; `scripts/web_gates_selftest.sh` plants each failure | | P3 |
| I | The dev server shows or serves the real figures | the Vite dev server under `pnpm dev:local`, `virtual:mypaisa/local-figures` | Built (MA-378): off unless the flag is set; when on, the page title starts `Local figures` | Any process or page that reaches the dev server reads the module; a screenshot or capture taken under `dev:local` shows real figures (accepted) | P2 |
| T | The overlay carries a field the schema does not know, or is written where git tracks it | `docs/design/figures/household_v5.py overlay` | Built (MA-378): the adapter drops the source's cell references and notes, refuses any key the schema does not name (the key path printed to the local terminal only), and exits 2 unless the output path passes `git check-ignore`; the plugin refuses a file whose `schema` is not `household-v5`; `docs/design/figures/test_household_v5.py` (MA-378-AC2) proves each refusal | | P3 |
| I | An agent session reads `.local/` and carries a figure into a log, a Jira comment, a commit or a report | `.local/` | Rule only: a crew brief says never read `.local/` | No settings deny on `.local/` for agents (accepted) | P2 |
| I | The owner's figures in the Docker stack read by something other than the owner's browser (MA-387) | `scripts/local/compose.yaml`, `scripts/local/stack.sh` (`owner_only`, `owner_up`), `scripts/seed.sh`, `backend/src/mypaisa_agent/seed/guards.py`, `scripts/backend_gates.sh`, `backend/tests/integration/conftest.py` | Built (MA-387, 10 Dec 2026): every published port bound to 127.0.0.1; the owner's figures given a volume of their own, `mypaisa-local-ddb-owner`, found by its volume whatever the compose project's name; `--owner` needs an interactive terminal and is refused under Claude Code and its agents (exit 2); `seed --owner` refuses unless the owner's volume is up, and plain `seed` refuses while it is; `stack.sh check`, the backend gate and the integration tests' conftest refuse while the owner's volume is up; shell tests with a fake `docker` prove these refusals; the api's Docker mode needs Docker's own marker file as well as its flag (`backend/tests/local/test_docker_mode.py`); agents, tests and CI use the household-v5 volume alone. Built (MA-110): the seed itself, which loads the owner's file only through `stack.sh seed --owner` and refuses an endpoint that is not loopback and any environment but `local`; `seed.sh local` with the owner's file needs an interactive terminal and is refused under `CLAUDECODE`, and without it refuses while the owner's database is up, failing closed if `docker ps` fails; the seed prints counts, ids and keys, never a figure or a name (`backend/tests/unit/test_seed_guards.py`, `backend/tests/local/test_seed_sh.py`, `backend/tests/local/test_stack_refusals.py`). Planned: the leak test that keeps every figure and name out of spans and log lines, so Jaeger holds none (MA-232, ARCHITECTURE §9.3; nothing sends spans until MA-266) | Docker Desktop's own access to the volume; a backup of the laptop carries the volume; the guards keep an agent from stumbling onto his figures, not a process that sets out to: DynamoDB Local has no sign-in, so while his database is up anything on this machine can read 127.0.0.1:8000, and unsetting Claude Code's variables in a terminal, or Docker itself, gets past `--owner`; in Docker mode any private-range peer that also sends a loopback Host may call the api (other containers, through host.docker.internal; Boundary 9) | P2 |
| T | The owner's figures, or a stray table, reaching dev or prod through the seed | `scripts/seed.sh`, `backend/src/mypaisa_agent/seed/guards.py` | Built (MA-110): every guard runs before a client is made, and before the file is read when the refusal is about the target, each an exit 2: prod is refused as a target, an environment or a table name; `local` needs a loopback endpoint (`localhost.evil.example` and a private address are refused), a `mypaisa-local-*` or `mypaisa-test-*` table and the dummy key pair; `dev` takes no endpoint, no table but `mypaisa-dev-core`, no `MYPAISA_SEED_FILE` and no file but the checkout's household-v5, and `seed.sh dev` refuses one that differs from HEAD; the module runs only through `seed.sh` (`backend/tests/unit/test_seed_guards.py`, under `moto.mock_aws` for dev, never real; `backend/tests/local/test_seed_sh.py`) | The guards catch a mistake, not intent: anyone with the developer role can write dev's table by other means, and IAM is the boundary (§17.1); `MYPAISA_SEED_ENTRY` names `seed.sh` and proves nothing. Dev's first run waits for Arun's word (MA-401), and `seed.sh dev` asks him first, a permission prompt in `.claude/settings.json`; the deployed images carry the seed's package, which nothing deployed imports, until MA-402 leaves it out | P3 |

## Accepted, by the owner's decision

- One AWS account for dev and prod, kept apart by IAM (§17.1).
- S3's own encryption and DynamoDB's AWS-owned key, no customer key (`infra/.trivyignore:3-7`, `main.tf:32`).
- The alerts topic is not encrypted (`infra/.trivyignore:9-14`).
- No certificate pinning in the app (§13).
- The developer role may put prod's parameters (Arun, 24 Nov 2026, MA-26). F4 asks to narrow it.
- Linking a sign-in needs no second check (Arun, 29 Oct 2026, MA-77). F8 asks him again.
- No VPC until after phase 15 (MA-283).
- No Swift analysis on GitHub; it runs on the laptop (Arun, 26 Nov 2026, MA-166).
- The owner's real figures are kept out of the public repo by three safeguards only: the git-ignored `.local/`, the
  dev-only overlay with its canary in the web gate, and one CI step, `scripts/privacy_gate.py ci`. No pre-commit
  block, no settings deny on `.local/` for agents, and no sweep of the whole repo (Arun, 2 Dec 2026, MA-378).
- A screenshot taken under `pnpm dev:local` shows the owner's real figures (MA-378).

## Keeping this file current

Update it in the same pull request when a change:

- adds an asset (a new bucket, table, queue, secret or kind of personal data);
- adds an entry point (a route, a link type, a push action, a tool, a schedule, a webhook);
- adds or moves a trust boundary (a new provider, a new role, a new host, a new place a key lives);
- turns a "planned" row into code: name the file, and the test or gate that proves it;
- changes an accepted risk.

A row is "built" only with a file and, where one exists, the check that fails without it. The stories that will
change the most rows: MA-109, MA-143, MA-76, MA-102 (boundary 4), MA-30, MA-266, MA-27 (3 and 5), MA-148, MA-149
(6), MA-271, MA-247, MA-253 (7), MA-107, MA-347, MA-108 (8), MA-167 (9), MA-73 (1), MA-165 and its sign-in (2),
MA-378 and MA-380 (10).

A phase exit refreshes the whole file (`crew:security`, `/sec-check --phase`), and the first prod release adds a
deep audit (`claude-security:attack-surface-analysis`). See `docs/security/README.md`.

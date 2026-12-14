# Standards map

Drafted 26 Nov 2026 (MA-363), corrected against the scanner work of the same story. For each standard: what checks it
today, by path, and what is missing. "Planned" means ARCHITECTURE describes it and no code exists. Requirement
numbers are given only where sure; confirm any number against the standard's own text before quoting it.

The standards the project holds itself to (`.claude/rules/security.md`): OWASP ASVS 5.0 at Level 2 for the web app
and the API; OWASP MASVS 2.x at the L1 profile for the iOS app; the OWASP Top 10 for LLM Applications 2025 and the
OWASP Top 10 for Agentic Applications 2026 for the agent; the CIS AWS Foundations Benchmark for the account, read
through trivy for the Terraform and, once built, a read-only `cis` check for the account itself.

## The checks that exist

| Id | Check | Path | Runs |
| --- | --- | --- | --- |
| C1 | gitleaks, whole history and staged | `scripts/security_scan.sh` (`secrets`, `staged`), `.gitleaks.toml`, `.pre-commit-config.yaml:7-12` | CI, weekly, pre-commit |
| C2 | semgrep: python, fastapi, typescript, javascript, secrets, github-actions over `backend web scripts .github`; on a Mac also `p/swift` and `p/mobsfscan`'s Swift rules over `ios/MyPaisa`, `ios/MyPaisaCore` and `ios/Packages` (MA-363) | `scripts/security_scan.sh sast` | CI and weekly (Linux, no Swift); the laptop (Swift) |
| C3 | osv-scanner over `uv.lock`, both npm locks and `Package.resolved` | `scripts/security_scan.sh deps`, `web/osv-scanner.toml` | CI, weekly |
| C4 | zizmor and actionlint over the workflows | `scripts/security_scan.sh workflows`, `.github/workflows/ci.yml:442-461` | CI |
| C5 | CodeQL: actions, javascript-typescript, python. No Swift (MA-166) | `.github/workflows/codeql.yml` | every PR, push, weekly |
| C6 | ruff with every rule (Bandit's `S` included), pyright strict, import layers, pytest at 90% | `scripts/backend_gates.sh`, `backend/pyproject.toml:50` | CI |
| C7 | pip-audit, strict, by hash | `scripts/backend_gates.sh:23-27` | CI, weekly |
| C8 | The built web app's CSP, fonts, stub absent; pnpm audit; eslint and svelte-check | `scripts/web_gates.sh:34-56`, `web/eslint.config.js` | CI |
| C9 | The Release app: bundle id, base URL, Debug hooks and stub absent | `scripts/ios_gates.sh:79-95` | laptop |
| C10 | trivy config (HIGH, CRITICAL), tflint, validate, `tf.sh` refusals | `scripts/infra_gates.sh` | CI |
| C11 | The prod guard and ci-plan's denies, by IAM's simulator | `scripts/infra_guard_check.py` | laptop, at a bootstrap apply |
| C12 | The release's refusals: plan digest, secrets-safe, values-ready | `scripts/release.py`, `.github/workflows/release.yml` | every release |
| C13 | Dependabot, weekly and grouped: uv, npm, docker, actions | `.github/dependabot.yml` | weekly |
| C14 | GitHub secret scanning with push protection | repository setting (ARCHITECTURE §17.4) | always |
| C15 | `scripts/security_scan.sh ios`: every `Info.plist` and entitlements file against `scripts/security/ios-allow.json` (App Transport Security, exception domains, background modes, entitlement keys and values), and the built Release app's plist, binary and `main.jsbundle` for deny-listed strings, then gitleaks over the bundle and the binary's strings (MA-363) | `scripts/security_scan.sh`, `scripts/security/ios-allow.json`, proved offline by `scripts/security_scan_selftest.sh` (26 cases) | laptop only (MA-166) |
| C16 | `scripts/security_scan.sh swift-proof`: semgrep's Swift rules on a planted Swift file, each fault named, so a ruleset that stops biting is seen (MA-363) | `scripts/security_scan.sh` | laptop, on Arun's yes (it fetches semgrep) |
| C17 | `crew:sec-scan`, `crew:security`, `claude-security:scan`, `crew:sec-verify`, the verified sweep, all through `/sec-check` | `.claude/skills/sec-check/SKILL.md`, `.claude/rules/security.md`, `.claude/crew.json` flow `security` | laptop, on Arun's yes |

## OWASP ASVS 5.0, Level 2

Chapter titles are ASVS 5.0.0's own. The sign-in design of 13 Dec 2026 (`docs/backend/auth-design.md`, MA-109) and
its security review (threat model, findings F-A to F-M) map onto V3, V6, V7 and V9 to V14 below. Every requirement
number quoted there was checked against ASVS 5.0's own text on 13 Dec 2026. PR 1 built the broker trigger, the pools
and their broker keys, each built in code; live on dev once the release applies it (V6, V11, V13 below); every other
requirement is Planned with its story.

| Chapter | Where it applies | Covered today by | Gaps |
| --- | --- | --- | --- |
| V1 Encoding and Sanitization | Replies and cards at both doors; the model's SQL; file names | C2, C5, C6, C8 (`no-eval`, no `{@html}` in the source) | No scanner reads `.svelte` markup but eslint; no planted case. Output encoding of model text: planned (§13) |
| V2 Validation and Business Logic | Every request body; amounts parsed by code; Confirm; limits | Pydantic strict models (`backend/src/mypaisa_agent/api/schemas/`); C6 | Business limits and anti-automation: planned (§14.1, §21.2). No throttle in `infra/` |
| V3 Web Frontend Security | CSP, cookies, CORS, framing, third-party content | C8 asserts `script-src` hashes and no `unsafe-inline` there; fonts from self | `style-src 'unsafe-inline'`; the header scan is planned. Planned by the sign-in design: 3.3.1 to 3.3.4, the session cookie `__Host-mp_session`, `Secure`, `HttpOnly`, `SameSite=Strict` (MA-185; F7, F-D); 3.4.1 and 3.4.3 to 3.4.6, HSTS, the CSP as a header, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and `frame-ancestors 'none'` from CloudFront (MA-73); 3.4.2, no CORS for the web, since the web app and the api share one origin, and one exact origin if that ever changes; 3.5.1 to 3.5.3, every state-changing route refuses a request without the exact `Origin` or a JSON body, proved by a route walker (MA-75, F-D); 3.5.4, met by design (the dashboard is not the apex); 3.7.2, after sign-in the page sends the member home, never to an address the request supplies. The CSP admits Google's sign-in script on `/sign-in` and `/claim` alone (threat model, Boundary 12) |
| V4 API and Web Service | FastAPI, the SSE stream, OpenAPI | OpenAPI is generated and diffed (`backend/tests/api/test_openapi.py`); prod serves no docs (`api/app.py:21-28`); typed problems | Authentication on every route: planned. Method and content-type rules, SSE re-check every 60 s: planned |
| V5 File Handling | Uploads, the open link, the Excel importer | None | All planned (§4.6, §17.5). Missing from the design: type allowlist by content, size cap on the upload itself, `attachment` disposition, server-made keys |
| V6 Authentication | Apple, Google, passkeys, the second check, claim links, the laptop's stub mode | The broker trigger (MA-109), built in code (`backend/src/mypaisa_agent/handlers/cognito.py`, `identity/broker.py`; `backend/tests/unit/test_cognito_triggers.py`, `test_identity_broker.py`); live on dev once the release applies it: only an HMAC under the pool's key, over a challenge Cognito issued, and the user's immutable anchor sign a user in; no password flow on any client, built in code (`infra/modules/mypaisa/cognito.tf`, `auth_lambda.tf`, `infra/modules/secrets/main.tf`; the cases in `scripts/infra_guard_check.py`); live on dev once the release applies it | Everything else planned (§4.5). No passwords, so V6.2 does not apply; V6.7 is L3. Linking a sign-in with no re-authentication (F8) does not meet L2 as designed. Planned by the sign-in design: 6.1.1 and 6.3.1, method throttling on `v1/auth/{proxy+}` in the REST API's stage settings and nothing guessable (MA-144, F-L); 6.1.3 and 6.3.4, every way in documented together (ARCHITECTURE §4.5, §17.3), the stub documented as unreachable outside stub mode on household-v5 (MA-417, F-F); 6.3.2, no stub account answers in Cognito mode (planted test 2, MA-417); 6.3.3, not met by a member who signs in only with Google, met by a passkey with user verification, and accepted by Arun on 13 Dec 2026 (F-J); 6.4.1, claim and invite tokens of 256 random bits, short-lived and single use (MA-416); 6.8.1, the member is found by `(issuer, sub)`, never by address (MA-109, F-C); 6.8.2, every token's signature checked (MA-185, F-G); 6.8.4, cannot be met with Google Identity Services, whose token carries no proof of Google's own two-factor (F-J) |
| V7 Session Management | The cookie, tokens, the epoch, sign-out, the thirty-day browser session | None | All planned. Planned by the sign-in design (MA-75, MA-185, MA-172): 7.1.1, 7.3.1 and 7.3.2, 30 days at most and 7 days unused (Arun, 13 Dec 2026); 7.1.2, one session per browser, any number of browsers, listed later under Members and devices (MA-102); 7.2.1, `CurrentMember` checks every call inside the api, with no cached authorizer (F-I); 7.2.3, a 32-byte reference token from a CSPRNG, stored only as its SHA-256; 7.2.4, a new session at every sign-in; 7.4.1, sign-out deletes the session item; 7.4.2, a paused or removed member loses every session on the next call, through the status and the session epoch; 7.4.3, sign out everywhere exists, but offering it after a passkey is added is not in the design; 7.5.1, adding a passkey needs a sign-in under 10 minutes old, and linking a second provider needs none (F8, not met); 7.4.5, the owner ends a member's sessions (MA-102); 7.5.2, a member views and ends sessions (MA-102, MA-76); 7.6.2, a session only by the member's own act (`auto_select: false`) |
| V8 Authorization | Roles, household and member scope, files by role | The records' object-level tests (MA-27, MA-33): another household is never read, a member never reads another member's unshared record, only the household's owner or an admin writes, and a stranger to the household writes nothing (`backend/tests/unit/test_record_services.py`, `backend/tests/integration/test_records.py`), through `services/record_queries.py` and `domain/access.py`. The system's writes (MA-110): only the system actor (`system:migration`, `domain/system.py`), which only the seed acts as, adds a member or sets the household's settings, and a member's write that claims `migration` or `system` as its source is refused (`backend/tests/unit/test_system_writes.py`); no member or principal id starts with `system:` (`test_seed_domain.py`); the api never imports `domain/system.py` nor the seed, import-linter contracts, and no module under `api/` names `SystemActor` or `Writer` by any import path, an AST test (`backend/tests/unit/test_layer_contracts.py`) | No route reads or writes records yet, so the principal is not yet the authorizer's (MA-75, MA-388); a viewer's figures masked at the api (MA-388 for Home, MA-396 for every other read); a member turning sharing their detail on or off (MA-395); a member's history read bounded, so its timing tells nothing of what is hidden (MA-398); files by role (a viewer opens no file) are planned (§4.5) |
| V9 Self-contained Tokens | Apple's, Google's and Cognito's JWTs | None | Planned by the sign-in design (MA-185, MA-109): 9.1.1 to 9.1.3, RS256 only, keys only from the issuer's published set, an algorithm allowlist; 9.2.1, `exp` with 30 s of leeway and `iat` no more than 300 s old; 9.2.3, exactly one audience per door, the web's own client id on the web route (F-G); the audience values move out of hand-put SSM into reviewed code (F4, MA-143). Cognito's tokens never reach the web; checking their type for iOS (9.2.2) is MA-168's |
| V10 OAuth and OIDC | Sign in with Apple and Google as an OIDC client | None | Planned: PKCE for Google on iOS (MA-168), nonce, no client secret. Planned by the sign-in design: 10.1.1, the web holds no token, only the api's session (MA-185); 10.1.2 and 10.5.1, the ID token from this browser's own flow, its nonce bound to the browser's pre-auth cookie and consumed once; 10.5.2, `sub` is the key; 10.5.4, `aud` is exactly the client id; 10.4.1 does not apply while there is no Cognito domain, no hosted UI and no redirect URI, and the Google web client has none. Exact origin allowlists: dev's web client lists `https://dashboard-dev.mypaisapp.com` and `https://local.dashboard-dev.mypaisapp.com`, prod's only `https://dashboard.mypaisapp.com`, never `localhost` (MA-143, F-G). 10.4.5 and 10.4.8, refresh rotation and its absolute expiry, are iOS's (MA-168); 10.4.8 is not verified |
| V11 Cryptography | TLS, at-rest keys, the audit hash chain, WebAuthn, the Cognito broker | C10 (encryption at rest); AWS-managed keys; the broker's HMAC-SHA256, compared in constant time, built in code (`backend/src/mypaisa_agent/handlers/cognito.py`, `identity/broker.py`; `backend/tests/unit/test_cognito_triggers.py`, `test_identity_broker.py`); live on dev once the release applies it | No hand-rolled crypto exists. Algorithm: built (MA-270, `registry/uow.py`): sha256 over the previous hash and the row's canonical JSON, unkeyed. Anchor: Planned (MA-397): the head's hash copied where the app's role cannot write, or an HMAC key that role cannot read. Planned by the sign-in design (MA-109, MA-185): 11.4.1, SHA-256 for every stored token, session and credential hash and HMAC-SHA256 for the broker, compared in constant time; 11.5.1, every nonce, challenge, token and session id 32 bytes from a CSPRNG; WebAuthn checked by py_webauthn, not by our own code |
| V12 Secure Communication | CloudFront, API Gateway, ATS, S3 | S3 TLS only (`infra/modules/mypaisa/s3.tf:67-94`); ATS (`ios/MyPaisa/Info.plist:33-39`), now asserted in source and in the Release app by C15 | Minimum TLS on the custom domains and HSTS: planned. Planned by the sign-in design (MA-73, MA-144, MA-417): the web only over HTTPS through CloudFront, with HSTS; the api's regional custom domain with the default execute-api endpoint off; on the laptop, Cognito mode on its own HTTPS name (`local.dashboard-dev.mypaisapp.com`, port 443) and only stub mode on plain HTTP, on `localhost` |
| V13 Configuration | Secrets, settings, debug features, dependencies | C1, C3, C7, C12, C13, C14; `value_wo`; no secret in settings (`backend/src/mypaisa_agent/core/config.py`); key-file patterns in both `.gitignore` files (MA-363) | No guard on secret reads in the lead's session (F3); image scan not gated (F9). 13.2.3, 13.3.1 and 13.3.2: in part. MA-415's roles were applied on 13 Dec 2026 (`infra/bootstrap/roles.tf`): the owner's own identity with MFA and no access key, the agents' read-only role made, and `mypaisa-admin`, the break-glass role (`AdministratorAccess`, MFA required, one hour, used only to apply `infra/bootstrap`, assumable by `mypaisa-owner` with MFA in the last hour, from its CLI sign-in on this laptop or its console session); the local api's narrow role (`infra/modules/mypaisa/local_api_role.tf`) and the broker keys in SSM, each read only by its trigger and its api, are built in code (`infra/modules/mypaisa/cognito.tf`, `auth_lambda.tf`, `infra/modules/secrets/main.tf`; the cases in `scripts/infra_guard_check.py`); live on dev once the release applies it (MA-109). Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`. Root's retirement is in progress, not done (`infra/README.md`, "The first time"): until step 0, `agent-toolkit` holds root's keys and agents and the AWS MCP act as root; until step 7, root's keys stay on the laptop. Not yet recorded: root's keys gone (F-A). 13.4.5: `/docs` is served in dev today (`api/app.py`); Planned (MA-185): only on the laptop (F-D) |
| V14 Data Protection | Records, files, caches, logs, the Parquet copy | The service worker caches the shell only (`web/src/lib/sw/shell.ts`); log retention 14 days (`observability.tf:38-50`) | Data classification is not written as one list; the leak test is planned (§9.9); export retention has no rule. 14.2.1: not met by an invite token in the path; Planned (MA-416, MA-32): invite and claim tokens in the address's fragment (F-H). 14.3.1: built in part (sign-out empties the outboxes, `web/src/lib/auth/session.ts`); Planned (MA-172): sign-out deletes the session at the api, then clears the query cache and the outboxes; no audit row holds a token, nonce, email, sub or key (MA-185) |
| V15 Secure Coding and Architecture | Layers, dependencies, the documented decisions L2 asks for | C6 (import layers), C3, C7, C13; ARCHITECTURE §13 | The threat model (`docs/security/threat-model.md`) and this map are the documented decisions; the SBOM is the lockfiles, with no export |
| V16 Security Logging and Error Handling | Audit rows, RunRecords, CloudTrail, alarms | Generic 500 (`api/problems.py:61-62`); alarms and the topic (`observability.tf`); the hash-chained audit row on every records write (`registry/uow.py`, MA-270; `services/records.py` and a minimal `AuditEvent` in `domain/audit.py`, MA-27), tested in `backend/tests/unit/test_record_services.py` and `backend/tests/integration/test_records.py` | MA-28: §4.1's `via` values and a run setting `run_id` (today the row carries a `via` from the event's source (`chat` for a member's kind, `migration` for the seed's), and no `run_id`), the actions and entities beyond what the seed adds (MA-110), and reading rows back, and the test that fails a write around the write service. The weekly chain walk and the reconciliation of records and events with their audit rows: MA-397, which anchors the chain (the chain is unkeyed, so it finds an edit only by someone who does not re-chain the rows after it) and also checks each event's index copies against the event, each view against the fold of its events, and each kind's spec against its audit row (once MA-28 puts the kind's whole spec or its hash in its row). RunRecord: planned (MA-29). No alert on a prod parameter change; no trail |
| V17 WebRTC | | | Not applicable: no WebRTC |

## OWASP MASVS 2.x, the L1 profile

The iOS app is a shell today, so nearly every control is planned. `NETWORK-2` and `AUTH-3` belong to L2,
`RESILIENCE` to the R profile and `PRIVACY` to the P profile; they are listed so the choice is on record.

| Control | Design | Covered today by | Gaps |
| --- | --- | --- | --- |
| STORAGE-1 stores sensitive data securely | Keychain, this device only; complete file protection (§13) | C2's Swift rules on the laptop (`p/swift` logged out has the UserDefaults rule only; `p/mobsfscan` adds Keychain accessibility and file protection); C15 limits `keychain-access-groups` to the app's own ids | No Swift code stores anything yet; no rule of our own for `ThisDeviceOnly` (F5) |
| STORAGE-2 prevents leakage | Snapshot hidden; no amount in notifications; no figure in logs | `p/mobsfscan` logging and pasteboard rules (C2) | No test; keyboard cache and pasteboard not mentioned in the design |
| CRYPTO-1, CRYPTO-2 | Platform crypto only; keys in the Keychain and Secure Enclave | `p/mobsfscan` weak-hash and insecure-random rules (C2), proved by C16 | No rule of our own for a hard-coded key |
| AUTH-1 secure protocols | Apple, Google with PKCE, passkeys; five-minute tokens, rotating refresh | Nothing | Planned |
| AUTH-2 local authentication | Face ID lock is comfort only; never authorises the server | Nothing | Planned |
| AUTH-3 step-up (L2) | The second check, bound to the action | Nothing | Planned |
| NETWORK-1 secure traffic | ATS, https only | C9 checks the base URL; the build removes local networking outside Debug (`project.pbxproj:405`); C15 refuses loosened ATS in the source and in the Release app | The Dev app's built plist is not read |
| NETWORK-2 pinning (L2) | None, by decision | | Accepted. `scripts/security_scan.sh` leaves out `p/mobsfscan`'s pinning rule |
| PLATFORM-1 IPC and links | Universal links on the dashboard's host | C15 allows only the dashboard's associated domains. No scheme, no entitlement, an empty association file | Link handling to be written and tested |
| PLATFORM-2 WebViews | None in the design; Google's sheet is the system's | `p/swift`'s WebView rule (C2) | A rule that fails on `WKWebView` appearing |
| PLATFORM-3 user interface | Privacy mode; snapshot hidden; notifications without figures | Nothing | Planned |
| CODE-1 platform version | iOS 26 (`ios/Config/Shared.xcconfig:4`) | Built | |
| CODE-2 enforced updates | `GET /v1/app/minimum-version`; day-75 banner | Nothing | Planned |
| CODE-3 no known-vulnerable components | | C3 (npm lock and `Package.resolved`), C13 for npm | Dependabot has no `swift` entry; React Native's prebuilt frameworks not examined |
| CODE-4 validates untrusted input | The shell formats, a piece only draws; JSON decoded into typed models (`ios/Packages/MyPaisaUI/Sources/MyPaisaUI/Pieces/HeroCoding.swift`) | XCTest and snapshots in `scripts/ios_gates.sh` | No fuzz or hostile-JSON case; card JSON from the api arrives later |
| RESILIENCE-1 to 4 (R) | None | C9 strips Debug hooks; C15 refuses the stub and probes in the Release app | Not sought: TestFlight only, a household's app |
| PRIVACY-1 to 4 (P) | No tracking; no third-party SDK that collects | `ios/MyPaisa/PrivacyInfo.xcprivacy` | The manifest must change with the first real data, and no scan reads it; leaving the household deletes the member (MA-172), planned |

## OWASP Top 10 for LLM Applications, 2025

Every control is planned (ARCHITECTURE §21.2); the only model call in the repository is the local stack's, with
no tools (`scripts/local/agents.py:84-110`). The check that will hold them is the T0 suite (MA-246, MA-247,
MA-249, MA-253), not built.

| Risk | Where §21.2 stops it | In §21.2's table | Gap |
| --- | --- | --- | --- |
| LLM01 Prompt injection | One way in for untrusted text; the quarantined extractor; taint drops outbound tools; Confirm | yes | Not built |
| LLM02 Sensitive information disclosure | Scope in the gate and in every read; nothing of a prompt in CloudWatch | yes | Not built; Anthropic's retention terms not recorded |
| LLM03 Supply chain | Pinned model snapshots; `uv.lock` with hashes (`Dockerfile:31-34`); C3, C7 | **no** | Add the row. The local agent uses a model alias |
| LLM04 Data and model poisoning | No training or fine-tuning; memory notes guarded (§22.3); eval cases from incidents | **no** | Add the row. Who may add an eval case or a recording, and that neither holds real data |
| LLM05 Improper output handling | Plain text and card fields under the CSP; SQL only in the locked DuckDB | yes | Not built |
| LLM06 Excessive agency | Least agency; the manifest; the gate; the second check | yes | Not built |
| LLM07 System prompt leakage | | **no** | Add the row. The repository is public, so the prompt is public: no secret, no rule that only the prompt enforces |
| LLM08 Vector and embedding weaknesses | | **no** | Not applicable: no embeddings or vector store. Say so |
| LLM09 Misinformation | The figure check; structured outputs; the plain template | yes | Not built |
| LLM10 Unbounded consumption | The ceiling, its guards, the tool-call cap | yes | Not built |

## OWASP Top 10 for Agentic Applications, 2026

| Risk | Where §21.2 stops it | In §21.2's table | Gap |
| --- | --- | --- | --- |
| ASI01 Agent goal hijack | As LLM01 | yes | Not built |
| ASI02 Tool misuse | The policy gate; strict schemas; caps | yes | Not built |
| ASI03 Identity and privilege abuse | Admin tools in code; the member as principal on every call | yes | Not built |
| ASI04 Agentic supply chain | | **no** | Add the row. In the product: our own tools and Anthropic's two server tools, no MCP. On the laptop: plugins, MCP servers, hooks and crew agents with the owner's rights (threat model, boundary 9; F3) |
| ASI05 Unexpected code execution | The model writes only SQL, in the locked DuckDB | yes | Not built |
| ASI06 Memory and context poisoning | §22.3 | yes | Not built |
| ASI07 Insecure inter-agent communication | Typed messages on the bus (§18) | yes | Phase 13 |
| ASI08 Cascading failures | Each agent's manifest and suite; change requests | yes | Phase 13 |
| ASI09 Human-agent trust exploitation | Confirm shows exactly what is written | yes | Not built |
| ASI10 Rogue agents | As ASI08 | yes | Phase 13 |

## CIS AWS Foundations Benchmark

Sections as in versions 3 to 5; the newest version's control numbers are not certain, so none are quoted.
Nothing checks the account against CIS today: trivy reads Terraform, not the account, and the account-wide
settings are in no Terraform of this repository.

| Section | Covered today by | Gaps |
| --- | --- | --- |
| Identity and Access Management | C11 for the guard; OIDC with no stored key (`infra/bootstrap/roles.tf`); MFA to assume the developer role; since MA-415 (applied 13 Dec 2026), one IAM user, `mypaisa-owner`, with MFA and no access key (`aws login`), who may assume the developer role, the agents' read-only role and `mypaisa-admin` | Root MFA, no root keys, the password policy, Access Analyzer: not in this repository and not examined (F1, F-A). Four roles hold `AdministratorAccess`: the developer role, `ci-dev-deploy`, `ci-prod-deploy` and `mypaisa-admin`, the break-glass role (`AdministratorAccess`, MFA required, one hour, used only to apply `infra/bootstrap`, assumable by `mypaisa-owner` with MFA in the last hour, from its CLI sign-in on this laptop or its console session), which sits outside the guard, an accepted risk (threat model, "Accepted") |
| Storage | C10; S3 blocks, encryption and TLS (`s3.tf`) | The account-level public access block: not here. No MFA delete or Object Lock on the documents |
| Logging | Log groups with retention (`observability.tf`) | No CloudTrail trail, no Config, no S3 access logs in this repository. ARCHITECTURE §17.1 leans on CloudTrail for the prod put: only the 90-day history backs that |
| Monitoring | Alarms on functions, queues and spans to one topic | None of the benchmark's alarms (root use, IAM changes, sign-in without MFA, trail changes). An EventBridge rule on prod parameter changes costs nothing known; confirm the price before applying |
| Networking | No VPC, by decision (MA-283) | Not applicable until the VPC option is taken |

**To close it:** a `cis` mode that only reads, run by `crew:sec-scan` on Arun's yes: either a pinned `prowler`
through `uvx` under a role with `SecurityAudit` and ci-plan's denies, or a dozen read-only calls
(`iam get-account-summary`, `iam get-account-password-policy`, `iam list-users`, `cloudtrail describe-trails`,
`s3control get-public-access-block`, `accessanalyzer list-analyzers`, `configservice describe-configuration-recorders`,
`guardduty list-detectors`). It is planned, not built. Turning on a trail, Config or GuardDuty costs money: ask first
(`.claude/rules/aws-changes.md`).

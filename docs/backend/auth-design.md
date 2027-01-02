# Sign-in on the web, end to end: the design

13 Dec 2026. Designed before any code was written, as `home-slice-design.md` was, and agreed by the owner the same day
(section 14: "Accept all"). **What PR 1 built** (MA-109, MA-347, MA-393, MA-415):

- the broker trigger: built in code (`backend/src/mypaisa_agent/handlers/cognito.py`, `identity/broker.py`;
  `backend/tests/unit/test_cognito_triggers.py`, `test_identity_broker.py`); live on dev once the release applies it;
- the pools and their broker keys: built in code (`infra/modules/mypaisa/cognito.tf`, `auth_lambda.tf`,
  `infra/modules/secrets/main.tf`; the cases in `scripts/infra_guard_check.py`); live on dev once the release applies
  it;
- the table's TTL: built in code (`infra/modules/mypaisa/main.tf`, `scripts/local/aws.py`;
  `backend/tests/local/test_table_definition.py`); live on dev once the release applies it;
- MA-415's identities: built (`infra/bootstrap/roles.tf`: `mypaisa-owner`, the agents' read-only role and
  `mypaisa-admin`; the cases in `scripts/infra_guard_check.py`), applied on 13 Dec 2026. Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`. Root's retirement is in progress, not done (`infra/README.md`, "The first time"): until step 0, `agent-toolkit` holds root's keys and agents and the AWS MCP act as root; until step 7, root's keys stay on the laptop.
- the local api's role: built in code (`infra/modules/mypaisa/local_api_role.tf`; the cases in `scripts/infra_guard_check.py`: it trusts the developer role alone, carries no managed policy, and reaches only the laptop's pool and its key); live on dev once
  the release applies it. Its start-up check and `stack.sh`'s Cognito mode are built in PR 2 (MA-417, below);
- MA-347's digest passing: built (`scripts/release.py image-digest`, `.github/workflows/release.yml`; the
  `image-digest` cases in `python3 scripts/release.py selftest`): the release gives dev's plan the digest of the
  `lambda` image CI's Images job pushed for the same commit;
- the image keep (MA-109's review, R1-a1 and R2-a2): built (`scripts/release.py image-keep` and the dev job's keep step
  in `.github/workflows/release.yml`; the `live-` lifecycle rule in `infra/bootstrap/ecr.tf`, keeping the last fifty
  images an environment ran; `mypaisa-ci-image`'s trust of the `dev` environment, `infra/bootstrap/ecr.tf`; the guard's
  `ecr:PutImage` deny for every guarded principal, `ci-dev-deploy` included, `infra/bootstrap/prod_guard.tf`; the
  `image-keep` and wiring cases in `python3 scripts/release.py selftest`, `scripts/infra_guard_check.py ecr` and the
  guard check's ci-image trust and simulator cases). The bootstrap half was applied on 13 Dec 2026; the release runs the
  keep once PR #214 merges. The dev job tags the image `live-dev-<sha>` as `mypaisa-ci-image`; what IAM enforces is wider: any step of that job can assume it (Planned: MA-421; threat model F-N);
- the probe: retired in code (`infra/dev/main.tf` sets `probe = false`); the next dev apply removes it. No check holds
  it.

**What PR 2 built** (MA-75, MA-185, the api's half of MA-172, MA-416, MA-417; 14 Dec 2026), the api's half of
sign-in and the laptop's two modes. Each is built in code, with the test that fails without it; where the code differs
from the design below, the section carries an **As built** note, and the design's own words stay as agreed:

- `CurrentMember` and the per-call check (§3.5): `api/deps.py`, `services/sessions.py`;
  `backend/tests/unit/test_session_gate.py`, `backend/tests/api/test_current_member.py`;
- the cookies (§5.3): `api/cookies.py`; `backend/tests/api/test_current_member.py`;
- the exact Origin, JSON and `no-store` (§5.4): `api/origin.py`; `backend/tests/api/test_origin_walker.py`;
- the routes (§5.1) and the flows (§3.1 to §3.4, §3.6, §3.7): `api/routers/auth.py`, `api/schemas/auth.py`,
  `services/auth.py`; `backend/tests/api/test_auth_routes.py`, `backend/tests/unit/test_sign_in_service.py`;
- the checks (§3.1 step 5, §3.3, §3.4): `identity/google.py`, `identity/webauthn.py`, `identity/secrets.py`;
  `backend/tests/unit/test_identity_google.py`, `test_identity_webauthn.py`, `test_identity_secrets.py`;
- the gateways (§5.5): `gateways/cognito.py`, `gateways/ssm.py`, `gateways/google_keys.py`;
  `backend/tests/unit/test_gateways_cognito.py`, `test_gateways_ssm.py`, `test_gateways_google_keys.py`;
- the items and their writes (§5.2, §5.6, §5.7): `registry/keys.py`, `registry/identity.py`, `registry/uow.py`,
  `services/records.py`; `backend/tests/integration/test_identity_items.py`, `test_uow_identity.py`,
  `backend/tests/unit/test_write_service_identity.py`;
- the settings (§5.6, planted test 5): `core/config.py`; `backend/tests/unit/test_settings.py`,
  `backend/tests/api/test_no_stub_route.py`;
- the laptop's two modes (§6.1 to §6.4, planted tests 1 and 2): `scripts/local/app.py`, `run.py`, `config.py`,
  `stack.sh`; `backend/tests/local/test_local_auth_modes.py`, `test_stack_refusals.py`;
- the claim command (§3.2 steps 1 to 3, §6.5): `backend/src/mypaisa_agent/seed/claim.py`, `scripts/seed.sh`,
  `scripts/local/stack.sh`; `backend/tests/unit/test_seed_claim.py`, `backend/tests/local/test_stack_refusals.py`;
- planted test 4 (§6.6): `scripts/web_gates.sh`; `scripts/web_gates_selftest.sh`;
- the web's session (§8.2): `web/src/lib/auth/session.ts`, `guard.ts`, `web/src/lib/api/client.ts`;
  `web/src/lib/auth/session.test.ts`, `guard.test.ts`, `web/src/lib/api/client.test.ts`;
- the door's states (§3.8, §8.3; MA-185 round 2's picks a1, b1, f): `web/src/lib/components/auth/door.ts`,
  `SignInPage.svelte`, `Door.svelte`, `Ways.svelte`, `Notice.svelte`; `door.test.ts`, `pages.test.ts`;
- the claim page (§3.2 steps 4 and 5; c1, d, e): `web/src/routes/claim/+page.svelte`,
  `web/src/lib/components/auth/ClaimPage.svelte`, `web/src/lib/auth/client.ts`; `door.test.ts`, `pages.test.ts`,
  `web/src/lib/auth/client.test.ts`;
- Google's button and the CSP (§3.1 step 3, §8.4): built by MA-185 as Google Identity Services' own button, in
  `web/src/lib/auth/google.ts` and `web/vite.config.ts`, and replaced by MA-426 (below);
- passkeys and the offer (§3.3 step 3, §3.4 step 2, §3.1 step 11): `web/src/lib/auth/passkey.ts`,
  `web/src/lib/components/auth/PasskeyOffer.svelte`; `web/src/lib/auth/passkey.test.ts`, `session.test.ts`,
  `pages.test.ts`;
- signing out, and Sign out everywhere under the sheet's buttons (§3.6, §3.7; s1): `web/src/lib/auth/signout.ts`,
  `web/src/lib/components/shell/SignOutSheet.svelte`; `web/src/lib/auth/signout.test.ts`;
- Home's hidden cards and Home and Assets from the api alone (§6.7): `web/src/lib/api/wealth-composite.ts`
  (`hideWaiting`), `wealth-api.ts`; `web/src/lib/api/wealth-composite.test.ts`;
- the service worker leaving other origins alone (§8.1): `web/src/service-worker.ts`, `web/src/lib/sw/shell.ts`;
  `web/src/lib/sw/shell.test.ts`;
- the laptop's HTTPS host in Vite (§6.3): `devHost` in `web/vite.config.ts`; `web/src/lib/auth/csp.test.ts`;
- Playwright's stub-mode sign-in (§6.7): `web/e2e/fixtures/test.ts`.

**What MA-426 changed** (14 Dec 2026; a bug under MA-10). The picked boards (`docs/design/app-v1/Web v4 · Real
sign-in states.dc.html` and the Join boards of `Web v4 · Login, invite and responsive.dc.html`) draw Google's way in
as a MyPaisa button, the passkey button's twin: outlined, Google's G in Google's colours, then "Sign in with Google"
(or "Continue with Google" on a link). MA-185 had built Google Identity Services' own button, which cannot be
restyled. Arun chose, 14 Dec 2026: "Our button, redirect"; the picked board is the spec (plan-sync rule 4).
MyPaisa's own Google button sends the browser to Google's sign-in page and back to `/auth/google`, which hands the ID
token to the page in memory; no Google script, frame or style is on the page, and the CSP names no Google host
(Arun, 14 Dec 2026, MA-426: "Our button, redirect"). The api is unchanged. Built (MA-426): the button in
`web/src/lib/components/auth/Ways.svelte`; the redirect, its `sessionStorage` entry and the hand-over in
`web/src/lib/auth/google.ts`, beside the nonce in `web/src/lib/auth/client.ts`; the return in
`web/src/routes/auth/google/+page.svelte`; the CSP in `web/vite.config.ts`, held by `web/src/lib/auth/csp.test.ts`
and by the web gate's `style-src` check in `scripts/web_gates.sh`, which allows no host, with its selftest in
`scripts/web_gates_selftest.sh`; the Vitest cases are titled `MA-426 AC<k>:` (`web/src/lib/auth/google.test.ts`, `csp.test.ts`, `web/src/lib/components/auth/pages.test.ts`). §3.1 steps 2 to 4, §3.2 step 5, §3.8,
§8.1, §8.3, §8.4, §10 C, §12 and §15 carry it. The one step left is the owner's: the Google client's authorised
redirect URI (§10 C).

Cognito mode on the laptop is built and cannot run yet: it refuses to start until the laptop pool's public ids
(dev's Terraform output, once the release applies MA-109) and the dev Google web client's id (MA-143) are written in
`scripts/local/config.py`. Joining by invite waits for MA-32: the join page, `/join#t=`, shows the stub's invite, and
its Continue with Google goes to `/sign-in` until then. The claim peek also answers `owner_name`, the household's owner by
the name the household knows them by, and the claim page names them as the picked board c1 does (built:
`services/auth.py` `peek`, `components/auth/door.ts` `claimWords`; `test_ma416_a_claim_is_peeked_with_whose_it_is_and_the_address_to_hint`,
`door.test.ts`). The household itself has no name stored yet, so the page says "your household".

**What PR 3 builds** (MA-266, MA-144, MA-73, MA-268; 15 Dec 2026), dev serving the web app, section 7 step 4. Each
piece is built in code for dev alone (PR 3: MA-266, MA-144, MA-73, MA-268); live on dev once the release applies it; prod's plan shows no change, since everything new sits behind the module's
`web_hosting` flag, which only `infra/dev/main.tf` sets:

- the api's Lambda handler, Mangum over `create_app()` with `lifespan="on"`, so the broker key load runs on a cold
  start and a failed load fails the invocation closed (MA-266): `backend/src/mypaisa_agent/handlers/api.py`
  (`backend/tests/unit/test_api_handler.py`); the Dockerfile's build step imports the handler and fails unless it is
  callable;
- the correlation middleware (MA-266): `backend/src/mypaisa_agent/api/middleware.py`
  (`backend/tests/api/test_correlation.py`). The request id comes from the Lambda event first, then one safe
  `x-amzn-requestid`, else a fresh one, never the viewer's own `x-request-id`; every response, 2xx to 5xx and
  Starlette's own 500 included, carries `x-request-id` and `x-mypaisa-trace-id`, and `no-store` under `/v1`. Spans
  are recorded per route template but exported nowhere yet (the exporter and the X-Ray link: MA-232);
- the claim's admin calls on dev, as the Lambda's own role (MA-266): `api/container.py`, `gateways/cognito.py`
  (`backend/tests/unit/test_gateways_cognito.py`, `backend/tests/api/test_auth_routes.py`);
- the api Lambda `mypaisa-dev-api` and its role, the REST API `mypaisa-dev-api` with its three proxy resources under
  the stage's throttle (the sign-in routes' own: MA-430), the custom domain `api-dev.mypaisapp.com` and API Gateway's logging role (MA-266, MA-144):
  `infra/modules/mypaisa/api.tf`, `dns.tf`;
- CloudFront on `dashboard-dev.mypaisapp.com`, its `/v1/*` behaviour, its CloudFront Function and its response
  headers policy (MA-73): `infra/modules/mypaisa/site.tf`, `infra/modules/mypaisa/site/` (the Function and its Node
  test), `dns.tf`, `s3.tf`, and `infra/dev/main.tf`, which sets `web_hosting`; the zone and the certificate are looked
  up, never created or changed: the certificate by its name, `mypaisapp.com`, which carries `*.mypaisapp.com` as its
  second name, and the plan fails closed if none is issued;
- the web app's path to dev, and dev's smoke over HTTP with `--up-to-phase` (MA-268): CI's Web job builds the web app afresh on each push to `main` (`--frozen-lockfile`; `web_gates.sh --check-stub` and `--check-csp` and `release.py web-check` on that build) and uploads it as the `web-build` artifact; the release's `web` job fetches that artifact (`release.py web-fetch`), checks it again, and the dev job publishes those exact bytes before the smoke; nothing in `release.yml` installs or builds code (`.github/workflows/ci.yml`,
  `.github/workflows/release.yml`, `scripts/release.py` `web-check`, `web-fetch` and `web-publish`); `scripts/smoke.py`.

What PR 3 leaves, each with its story: the stream Lambda and `GET /v1/stream` (MA-30), the chat routes (MA-31,
MA-139), `GET /v1/app/minimum-version` (MA-167), the iOS Dev scheme (MA-165), the association file's `applinks` and
`webcredentials` (MA-162), the end-to-end X-Ray round trip (MA-232), prod's web hosting, the web manifest's rollback
and the alarm check (MA-418), and AWS WAF, looked at again before prod (OQ-13). After the merge the owner adds dev's
redirect URI to the Google client (§10 C), then seeds and claims dev (§10 G).

Everything else here is still the design, Planned with its story. The stories are
MA-143, MA-109, MA-347, MA-393, MA-75, MA-185, the web part of MA-172, MA-266, MA-144, MA-73 and MA-268's sign-in
checks, plus three new ones, MA-416, MA-417 and MA-415 (section 11). Read it beside ARCHITECTURE §4.5, §8.4, §13 and
§17, `backend/CLAUDE.md`, `web/CLAUDE.md`, `.claude/rules/aws-changes.md` and `.claude/rules/security.md`.

The security review of 13 Dec 2026 (crew:security, xhigh) is part of this design. Its points are marked **[S1]** to
**[S11]**. Where a point needs the owner's word, section 14 asks for it. Where this design differs from ARCHITECTURE's
prose, section 1.3 lists the difference and the record that changes with it (plan-sync rule 5).

Names: the made-up household (household-v5) has Akash (owner), Mashu and Mani. The owner's own database is called
"the owner's database", and its people are "the owner and the two members of the owner's database". Their ids and
names live only in his git-ignored figures file, and they never appear in the repo, in a test or in this document.

## 0. In one paragraph

A member signs in in a browser with MyPaisa's own Google button, which goes to Google's sign-in page and back
(MA-426), or with a passkey. **The api checks the proof itself:** the
Google ID token, or the passkey's WebAuthn assertion. It then asks the environment's Cognito user pool to vouch for
that member through a custom-auth "broker" challenge, which only the api can answer because only the api and the
trigger hold the environment's broker key. **Cognito is used at sign-in only.** The api revokes the refresh token
Cognito returns straight away, and sets its own opaque session cookie, `__Host-mp_session`. The session item lives in
DynamoDB. `CurrentMember` reads that session, then checks the member's status and session epoch on every call. No
Cognito token ever reaches the browser. On the laptop the same code runs against a real Cognito pool in AWS, a pool
of its own (OQ-1). Each person in a local database is linked to their own Google account by a single-use
claim link that the owner makes himself. Automated tests and household-v5 get in through a stub mode that cannot
start on the owner's database, cannot reach AWS and is never in a build. On AWS dev the web app and the api share
one origin, `dashboard-dev.mypaisapp.com`: CloudFront sends `/v1/*` to the api. Apple slots in later as a third
provider, with nothing redesigned.

## 1. What it must do

### 1.1 Acceptance, by story

| Story | Done when |
| --- | --- |
| MA-143 | The dev Google OAuth web client exists, and its authorised origins (and, since MA-426, its redirect URIs) are exactly those in section 10. Its id is in reviewed code [S7] (OQ-5). |
| MA-109 | Two Cognito pools exist through Terraform: `mypaisa-dev-users`, and `mypaisa-local-users` for the laptop (OQ-1). Both are Essentials, have no self sign-up and no password flow, and allow custom auth only. Each has its own broker trigger. Verify accepts only a correct broker MAC whose subject is the user's immutable anchor sub. A wrong MAC, a wrong subject, a second answer or an unknown user is refused, and each is proved by a planted test. |
| MA-347 (part) | The release passes the Images job's `lambda` digest to dev's apply and moves the triggers' `live` aliases. Dev's probe Lambda goes. |
| MA-393 | The table's TTL is on, on `expires_at`, in Terraform and on the laptop alike. It is held equal by `test_table_definition.py`. |
| MA-75 | `CurrentMember` answers every request from the session cookie: the session exists and has not expired, the member is `active`, and the session was made at or after the member's `session_epoch`. Otherwise it refuses with `unauthenticated`, `session_ended` or `paused`. Every state-changing route checks the exact Origin and a JSON content type, proved by a route walker test [S4]. The bearer half, for iOS, is MA-168's (section 1.4). |
| MA-185 | Google and passkey sign-in work in a browser, with the passkey offered once per browser after the first Google sign-in there. The states in section 8.3 are drawn and built. The stub sign-in has left the normal path. |
| MA-172 (web) | Sign out of this browser deletes its session and clears the cookie. Sign out everywhere moves the member's session epoch, with an audit row. Leaving the household stays in MA-172's later part. |
| MA-416 (N1): claim links | The owner links each member of a seeded database to their own Google account with a single-use, 30-minute claim link that he makes himself. One Google account can never hold two members of one database. Each link is audited. |
| MA-417 (N2): laptop modes | `MYPAISA_LOCAL_AUTH=stub|cognito`. Stub mode starts only on a table that carries household-v5's seed marker, never with `--owner` and never with AWS credentials. Cognito mode has no stub route. Five planted tests prove these (section 6.6) [S9]. |
| MA-415 (N3): identities | The laptop and its agents never use root. The owner has a human identity with MFA and no access key, agents have a read-only role, `mypaisa-admin` is the break-glass role for `infra/bootstrap` alone, and the local api has its own narrow role, which it checks it is running as when it starts [S10]. |
| MA-266 (part), MA-144, MA-73 | On AWS dev, `dashboard-dev.mypaisapp.com` serves the web app, and `/v1/*` reaches the api Lambda through CloudFront. A member signs in there the same way. |
| MA-268 (part) | Dev's smoke checks that `/v1/auth/local` answers 404, that a request with no session gets a 401, and that `/docs` is not served. |

### 1.2 What the owner decided (12 and 13 Dec 2026)

- Google and a passkey first. Apple later, once the Apple Developer membership exists (MA-162).
- The laptop signs in against real Cognito in AWS, not an emulator. He first said dev's pool; on 13 Dec he took the
  security review's recommendation, a pool of the laptop's own (OQ-1).
- The stub sign-in leaves the normal path. Then, 13 Dec: "ignore all other stubbings for Login/Logout and Home and
  Assets page". On the laptop, sign-in, sign-out, Home and Assets have no stub path; Home and Assets read only the api.
- On the laptop, the owner and the two members of the owner's database sign in for real, each as themselves.
- The order is web end to end first: Cognito, the authorizer, web sign-in, sign-out, then dev on AWS.
- The owner makes the Google OAuth clients himself, from exact steps.
- 13 Dec: every recommendation in section 14 accepted ("Accept all"), the laptop on
  `https://local.dashboard-dev.mypaisapp.com`, served on the standard HTTPS port, 443; Arun: retire root first, before any apply of the sign-in work.

### 1.3 Where this design differs from ARCHITECTURE §4.5, §8.4, §13 and §17.2

Each row is a change to ARCHITECTURE (and to the trace notes and the Jira story) in the same PR that builds it. The
records lane carries it.

| ARCHITECTURE says | This design | Why |
| --- | --- | --- |
| Cognito's verify trigger checks Google's token (issuer, audience, nonce, replay) and the passkey's signature | The api checks both proofs. The trigger checks only an HMAC from the api over a challenge that Cognito itself issued [S2] | Anyone can call Cognito's public `InitiateAuth` directly, so the trigger must be the boundary. A broker MAC is a small, constant-time check, inside Cognito's fixed 5-second trigger limit. The laptop's database is not reachable from AWS, so a trigger could not read the laptop's nonces or passkeys anyway. |
| The browser's session is Cognito's five-minute access tokens behind a cookie | The api's own opaque session: 32 random bytes, stored as SHA-256. Cognito's refresh token is revoked at sign-in [S1] | No token in the browser. One device can be signed out by deleting its item. One lookup per call. |
| `/auth/nonce`, `/auth/google`, `/auth/passkey/options`, `/auth/passkey` | `/v1/auth/...` | `backend/CLAUDE.md`: every route is versioned under `/v1/`. The Vite proxy and the service worker already route `/v1` (OQ-11). |
| The api's host `api-dev` sets the cookie; CORS admits the dashboard | Same origin: CloudFront serves `/v1/*` on `dashboard-dev`. No CORS for the web. `api-dev` stays for iOS (OQ-2) | `__Host-` cookies on one host. No preflight. The laptop's Vite proxy already works this way. A sibling subdomain (the old tracker on `dev.mypaisapp.com`) cannot toss the cookie. |
| An invite link is `/join/<token>` | `/join#t=<token>` and `/claim#t=<token>`. The token is 256 bits, stored hashed [S5] | A fragment never reaches a server log, CloudFront or a `Referer`. |
| Google's ids live in SSM, put by hand | The client ids are public, so they go in reviewed code and Terraform, not SSM [S7] (OQ-5, settled) | A reviewed change, and nothing hidden to drift. |
| The member is found by the `sub` linked to their Cognito user | The api's identity index `IDENTITY#<issuer>#<sub>`. The Cognito user carries an immutable anchor sub that the trigger checks [S3] | One index the api owns. A Cognito user cannot be pointed at someone else. |
| The passkeys' relying party is the dashboard's domain | Dev: `dashboard-dev.mypaisapp.com`. The laptop: `local.dashboard-dev.mypaisapp.com` over HTTPS on port 443 (OQ-3, settled) | A browser allows only a relying party the page's own host ends in. Passkeys made on the laptop stay apart from dev's. |
| The `Member` row carries `cognito_sub` | It carries `cognito_username` (derived from the anchor sub), `google_sub`, `apple_sub?`, `webauthn_handle`, `status` and `session_epoch` | The broker addresses Cognito by username. |

**Where the plan already settles it, this design follows the plan (plan-sync rule 6).** The first draft put the api
behind the other API Gateway type, which cannot stream. ARCHITECTURE settles the question (MA-229, Done): the api is
a REST API, because only REST APIs stream, and the stream (§19.5) is a route of the same api. So section 7 builds a
REST API, throttled by method in its stage settings, and section 13 prices a REST API ($3.50 per million requests).

### 1.4 What is left out, and where it goes (lesson 54)

- **iOS** (MA-168): bearer Cognito tokens from a separate iOS app client, checked against the pool's JWKS by a
  second path in `CurrentMember`. MA-75's summary used to name "the access token or the session cookie". This design builds
  the cookie half and leaves the bearer half to MA-168, with the slot named (section 5.6). The lead records the
  narrowing on MA-75 and on MA-168.
- **The new-device notice and `Device` rows** (MA-76, MA-102): they need push and the chat. The session item records
  a coarse browser label now, so the notice has something to read later.
- **The second check** (MA-76), **adding a second sign-in from You** (MA-77), **the owner signing out or pausing
  others** (MA-102), **leaving** (MA-172's later part) and **owner-made join invites** (MA-32). Each uses this design's
  pieces: the broker, the session store, the epoch, the identity index and the claim's single-use transaction.
- **Prod** (MA-418). Prod's pool, its Google client and its broker key come with the first release that ships the web app to
  prod (OQ-12).
- **Sign in with Apple in a browser** (MA-419): section 9's slot, once the Apple Developer membership exists (MA-162).
  Until then Apple's button is hidden (OQ-4).
- **The stream** (§19.5, MA-30, MA-195): the stream opening reads the same session; its 60-second re-check is MA-30's.

## 2. The shape

```
 browser (SvelteKit SPA)                         laptop: Vite on https://local.dashboard-dev… (443); stub mode on http://localhost:5173
   │  Google by redirect (/auth/google), WebAuthn dev:    CloudFront dashboard-dev.mypaisapp.com
   │  cookie __Host-mp_session (HttpOnly)               /v1/* → API Gateway → api Lambda; /* → S3
   ▼
 api (FastAPI)  ──── checks Google's ID token (JWKS, cached)  ──►  www.googleapis.com/oauth2/v3/certs
   │  checks a passkey assertion (py_webauthn) against its own PASSKEY# item
   │  IDENTITY#, CLAIM#, PREAUTH#, SESSION#, PASSKEY#, MEMBER# ──►  DynamoDB (local DDB, or mypaisa-dev-core)
   │
   │  InitiateAuth CUSTOM_AUTH(username) ─► Cognito pool ─► Define ─► Create: C, a fresh random challenge
   │  RespondToAuthChallenge(ANSWER = {provider, subject, mac}) ─► Verify: HMAC(K, …|C|…) ok, subject == anchor
   │  ◄─ tokens; RevokeToken(refresh) at once; tokens dropped
   ▼
 Set-Cookie __Host-mp_session=<32 random bytes>   (SESSION#<sha256> holds who, when, until when)
```

The two keys:

- **K, the broker key**, is per pool: `/mypaisa-agent/dev/auth/broker_key` and `/mypaisa-agent/dev/auth/local_broker_key`.
  Each is a SecureString made with a write-only placeholder and put by the owner by hand. Only that pool's trigger
  and its api read it, at run time. It is the one new secret (lesson 66).
- **The session id** is minted by the api at sign-in. Only its SHA-256 is stored.

## 3. The flows

Every POST below carries `Content-Type: application/json`, and its `Origin` must equal the environment's web origin
exactly (section 5.4). Every cookie is `HttpOnly; SameSite=Strict; Path=/`, and on HTTPS also `Secure` with the
`__Host-` prefix (section 5.3).

### 3.1 Google sign-in, for a member already linked

1. The sign-in page calls `GET /v1/auth/config` and gets `{providers: ["google", "passkey"], google_client_id}`.
2. When the member presses MyPaisa's Google button, the page calls `POST /v1/auth/nonce` with
   `{purpose: "google_sign_in"}`. The api makes two values of 32 random bytes: P, the pre-auth id, and N, the nonce.
   It writes `PREAUTH#<sha256(P)>` / `google_sign_in`, holding
   `sha256(N)` and `expires_at` = now + 10 minutes. It sets the cookie `__Host-mp_pre=P` (Max-Age 600) and answers
   `{nonce: N}` [S2]. While the nonce is fetched the button shows its busy state; a nonce that cannot be had shows
   the no-answer state.
3. The page makes `state`, 32 random bytes from `crypto.getRandomValues`, unpadded base64url. It writes one
   `sessionStorage` entry, `mp.google-return`: `{v: 1, state, purpose, back, at}`, where `purpose` is
   `google_sign_in` (or `claim`), `back` is the page's own path and query (`location.pathname + location.search`; the app page to
   go on to after sign-in is kept apart, in the tab's `mp.door.return`, which survives the trip) and `at` is the time
   it was written; a claim's entry also holds `claim`, the claim token, so the claim survives the trip and never goes
   to Google. A tab that cannot keep the entry (storage blocked or full) is refused before it leaves, with the
   no-answer state. Then it sends the browser
   (`location.assign`) to `https://accounts.google.com/o/oauth2/v2/auth` with `client_id`, `redirect_uri` = the page's
   own origin + `/auth/google`, `response_type=id_token`, `scope=openid email`, `nonce=N`, `state` and
   `prompt=select_account`: OpenID Connect's implicit flow, an ID token only, no code and no client secret [S8]. Only
   the member's press starts it. (Changed 14 Dec 2026, MA-426: Arun, "Our button, redirect". Until then the page drew
   Google Identity Services' own button into the door, in a popup; it is superseded.)
4. Google sends the browser back to `/auth/google#id_token=…&state=…`, or `#error=…&state=…` when the member cancels.
   Since MA-435, `web/src/app.html` paints the hand-off's curtain and a first-party head script,
   `web/static/curtain.js`, runs before the route's first act; curtain.js reads only `location.pathname` (held by the
   `curtain.test.ts` cases that give it a `location` which throws on any other key); then the route clears the fragment
   with `history.replaceState` before anything else of its own. That first act reads the fragment and takes it out of
   the address bar and the history (`history.replaceState`, keeping `history.state`, where SvelteKit keeps its router's
   place and no token). Then it reads the `sessionStorage` entry and deletes it.
   It refuses, and sends the member to `/sign-in` with the state the door shows for `401 proof_refused`, when there
   is no entry, the entry does not parse, its `v` is not 1 or it is older than 10 minutes, `state` is missing or not
   exactly the entry's, or neither `id_token` nor `error` is there. An `error` with a matching `state` is a cancel:
   back to `back` with nothing changed (a claim's cancel hands its claim token back, in memory, so the claim page
   still knows its link). A good token is handed to the page at `back` in memory only, never in
   storage or the address, and taken once (`takeGoogleReturn()` in `#lib/auth/google.ts`). `back` is used only when
   it is a path that starts with exactly one `/` (not `//`, not `/\`) and names no scheme; otherwise the page goes
   to `/sign-in` (a claim: `/claim`). The sign-in page takes the token and posts `POST /v1/auth/google` with
   `{id_token}`. The pre-auth cookie travels with that call, since the return lands on our own origin first.
5. The api checks the token itself [S2]:
   - RS256 only, against Google's JWKS. The keys are cached for their `Cache-Control` age and fetched once more on an
     unknown `kid`.
   - `iss` is `https://accounts.google.com` or `accounts.google.com`.
   - `aud` is exactly the web client id. There is one audience per door: the iOS client id is not accepted on the
     web route.
   - `exp` is in the future, with 30 seconds of leeway.
   - `iat` is no more than 300 seconds ago and no more than 30 seconds ahead.
   - `nonce` is present.
6. The api consumes the nonce: a conditional `DeleteItem` on `PREAUTH#<sha256(P from the cookie)>` /
   `google_sign_in`, on condition that `nonce_hash = sha256(token.nonce)` and `expires_at > now`. If the item is
   missing, does not match or has expired, the answer is `401 proof_refused`. This makes the nonce single-use and
   ties it to the browser that asked for it.
7. The api reads `IDENTITY#https://accounts.google.com#<sub>`. None: `401 not_linked`. Then it reads the member. A
   member that is `left`, missing or not linked any more gets `401 not_linked`, the same refusal as an unknown account
   (§4.5: a removed member meets the isn't-linked page). A `paused` member gets `403 paused`.
8. **The broker** (section 4.3). The api calls `InitiateAuth(CUSTOM_AUTH, USERNAME=member.cognito_username)` on the
   web app client. Define returns `CUSTOM_CHALLENGE`. Create puts a fresh 32-byte C in both `publicChallengeParameters`
   and `privateChallengeParameters`. The api computes
   `mac = HMAC-SHA256(K, "mp-auth-v1|<pool id>|<client id>|<username>|<C>|google|<anchor sub>")` and calls
   `RespondToAuthChallenge` with `ANSWER = {"v":1,"provider":"google","subject":"<anchor sub>","mac":"<b64url>"}`.
   Verify recomputes the MAC and compares it in constant time, and checks that `subject` equals the user's immutable
   `custom:google_sub`. Define issues tokens. A Cognito user disabled by a pause (MA-102) is refused here by Cognito
   itself.
9. The api calls `RevokeToken` on the refresh token, so Cognito's tokens end their life here, and it drops all three
   tokens [S1].
10. The api makes S, 32 random bytes. In one transaction it writes `SESSION#<sha256(S)>` (who, `way: google`,
    `created_at`, `last_seen_at`, `idle_until` = +7 days, `expires_at` = +30 days) and the member's `sign_in` audit
    row (section 5.7). It sets `__Host-mp_session=S` (Max-Age 30 days), clears `__Host-mp_pre`, and answers
    `200 {me: MemberOut}`.
11. The page sends the member home. If this browser has never shown the passkey offer, it shows it now: once per
    browser, with Not now remembered in `localStorage` (`mp.passkey.offered`). That is a preference, not a session.

**As built (MA-185).** Steps 1, 2 and 4 to 10 are built (`services/auth.py`, `identity/google.py`,
`gateways/google_keys.py`, `gateways/cognito.py`). Where the code goes past or differs from the steps above:

- Step 1: `GET /v1/auth/config` names `passkey` only where a relying party and a web origin are set, and answers 503
  `sign_in_unavailable` where no broker, broker key or Google web client id is set. Apple is not offered until MA-162
  (`backend/tests/unit/test_sign_in_service.py`, `test_ma185_with_no_relying_party_only_google_is_offered`,
  `test_ma185_with_no_broker_every_sign_in_answers_unavailable`).
- Step 5 also refuses an `nbf` more than 30 seconds ahead, a `sub` that cannot be a key, a token over 8 KB and a
  signing key under 2048 bits. Google's keys are cached for `max-age` less `Age`, capped at a day; `no-store`,
  `no-cache` or no age keep nothing; a stale cache is never used; an unknown `kid` fetches once more, at most once a
  minute; no redirect is followed (`backend/tests/unit/test_identity_google.py`, `test_gateways_google_keys.py`).
- Step 6: the table door has no single conditional `DeleteItem`, so the consume is a one-item `TransactWriteItems`
  with the same condition, compared against the exact deadline, `expires_at_us` (`registry/identity.py`;
  `backend/tests/integration/test_identity_items.py`).
- Step 11 is the web's, built (MA-185): `web/src/lib/auth/client.ts`, the offer in `PasskeyOffer.svelte`
  (`web/src/lib/auth/session.test.ts`, "the passkey offer, once per browser"). After a sign-in the page goes to the
  app page this tab kept when the session ended (b1), else Home.
- Steps 2 to 4 on the page are built (MA-426): the button in `web/src/lib/components/auth/Ways.svelte`, the nonce in
  `web/src/lib/auth/client.ts`, the redirect and the hand-over in `web/src/lib/auth/google.ts`, the return in
  `web/src/routes/auth/google/+page.svelte`; the Vitest cases are titled `MA-426 AC<k>:` (`web/src/lib/auth/google.test.ts`, `csp.test.ts`, `web/src/lib/components/auth/pages.test.ts`).

### 3.2 Claiming a member: the first link (MA-416)

There is no self sign-up. A person becomes linked to a member that already exists only by a claim link the owner
makes himself.

1. On his own terminal, the owner runs `scripts/local/stack.sh claim --owner <member-id> --email <their Google address>`
   for his own database, or `stack.sh claim <member-id> --email …` for household-v5. For dev it is
   `scripts/seed.sh claim dev <member-id> --email …`. Each form is owner-only: it needs an interactive terminal, and
   it is refused under Claude Code and its agents (`CLAUDECODE`), as `--owner` already is [S9].
2. The seed writes, as the system, through the write service and with its audit row:
   `CLAIM#<sha256(T)>` = `{portfolio_id, member_id, email (normalised, kept only until used), created_at,
   expires_at (+30 min), used_by?, used_at?}`. T is 32 random bytes. The command prints the link once:
   `https://local.dashboard-dev.mypaisapp.com/claim#t=<T>` on the laptop, or `https://dashboard-dev.mypaisapp.com/claim#t=<T>`
   on dev. T is stored nowhere in clear.
3. **The owner binds himself first.** The command refuses a claim for any other member while the database's owner
   (`role: owner`) has no linked Google account [S9].
4. The member opens the link in their own browser profile, on the owner's laptop for a local database. The page reads
   T from the fragment, removes it from the address bar at once (`history.replaceState`), keeps it in memory, and
   calls `POST /v1/auth/claims/peek {token}`. The answer is `{member_name, login_hint, expires_at}`, or
   `410 claim_used` or `410 claim_expired` (both drawn as the used page) or `404 claim_unknown`.
5. The Google button works as in 3.1, with a nonce of purpose `claim` and `login_hint=<the address the peek
   gave>` added to Google's address. The claim token goes into the `sessionStorage` entry beside `state`, for at most
   the entry's 10 minutes, and never into Google's address. After the return the claim page takes the token and the
   claim token once and posts `POST /v1/auth/google {id_token, claim: T}` (changed 14 Dec 2026, MA-426).
6. The api checks the token and consumes the nonce as in 3.1. Then:
   - The claim exists, is unused and has not expired.
   - Its member exists, is `active`, and has no `google_sub`.
   - **As a guard only:** `email_verified` is true and `email` equals the claim's email. The `sub` stays the key;
     this check only stops the wrong person using a link the owner handed over [S9].
   - `IDENTITY#https://accounts.google.com#<sub>` does not exist in this database. One Google account never holds two
     members [S3].
7. **Cognito.** The username is `g_` + the first 32 hex characters of `sha256("mp-user-v1|google|" + sub)`. It is
   opaque, and the same sub always gives the same username. The api calls `AdminCreateUser(username,
   [custom:google_sub = sub], MessageAction=SUPPRESS)`, then `AdminSetUserPassword` with 128 random characters,
   `Permanent=true`, which nobody keeps (section 4.1). A `UsernameExistsException` means this person was linked
   before, in another local database or before a reset. The api then reads the user with `AdminGetUser` and goes on
   only if its `custom:google_sub` equals `sub`.
8. **One `TransactWriteItems`** [S5]:
   - the claim is marked used (condition: `attribute_not_exists(used_by) AND expires_at > :now`), and its email is
     removed;
   - `IDENTITY#https://accounts.google.com#<sub>` is put (condition: `attribute_not_exists(pk)`);
   - `IDENTITY#cognito#<username>` is put (condition: `attribute_not_exists(pk)`), for MA-168's bearer path;
   - the member is updated with `google_sub`, `cognito_username` and `linked_at` (condition: `attribute_not_exists(google_sub)`
     and the version it read);
   - the member's `link` audit row is written, actor the member, `via: claim`, chained as every audit row is.

   If any condition fails, nothing is written. The refusal is `409 already_linked` (this Google account holds another
   member here), `409 member_already_linked` or `410 claim_used`. A Cognito user left over from a failed transaction
   is harmless: step 7 reuses it.
9. Then the broker, the session and the cookie, as 3.1 steps 8 to 11.

**As built (MA-416).** Steps 1 to 3 and 6 to 9 are built (`seed/claim.py`, `scripts/seed.sh`, `scripts/local/stack.sh`,
`services/auth.py`, `gateways/cognito.py`, `services/records.py`, `registry/uow.py`). Where the code differs:

- Step 6: a Google account whose verified address is not the claim's is refused with **403 `claim_wrong_account`**
  (Arun, 14 Dec 2026), and the claim is left unused, so the right person can still use it
  (`backend/tests/unit/test_sign_in_service.py`,
  `test_ma416_a_google_account_the_claim_was_not_made_for_is_refused_and_leaves_it_unused`). The checks run in this
  order: the claim (404, 410), the address (403), the member (`not_linked` if gone or left, `paused`), the member's own link
  (409 `member_already_linked`), the account's link here (409 `already_linked`).
- Step 7: the admin calls were built only where `environment` is local, as the local api's role (§6.2), and on dev a
  claim answered 503 `sign_in_unavailable`. Since PR 3 the api builds them on dev and prod too, as the Lambda's own
  role, with no caller check, which may make only those three calls on `mypaisa-dev-users` (MA-266, MA-144;
  `backend/tests/api/test_auth_routes.py`,
  `test_ma266_on_dev_and_prod_the_admin_calls_run_as_the_lambdas_own_role_with_no_caller_check`):
  built in code for dev alone (PR 3: MA-266, MA-144, MA-73, MA-268); live on dev once the release applies it; the laptop keeps its caller check.
- Step 4's page and step 5's button are the web's, built (MA-416, round 2's c1, d and e):
  `web/src/routes/claim/+page.svelte`, `web/src/lib/components/auth/ClaimPage.svelte`, `door.ts`'s `claimWords` and
  `claimOutcome` (`web/src/lib/components/auth/door.test.ts`, `pages.test.ts`; `web/src/lib/auth/client.test.ts`).
  The wrong account (403 `claim_wrong_account`) keeps the Google button and names the address the link is for, masked;
  an account already linked (409 `already_linked`) offers Sign in; a link used, expired or unknown reads as the used
  page. The page names the owner who made the link from the peek's
  `owner_name`, and says "your household's owner" only when the owner has no name stored; the household has no name
  stored yet, so it says "your household".

**How dev's Cognito users relate to a local database's members.** A Cognito user is a person in one pool. The api's
database decides which member that person is. With the laptop's own pool (OQ-1, settled), laptop users live in
`mypaisa-local-users`, and that pool is shared by every local database: household-v5 and the owner's. One Google
account can be Akash in household-v5 and the owner in the owner's database, because each database holds its own
`IDENTITY#` item. Within one database, the `attribute_not_exists` conditions stop one account holding two members, and
the member's `google_sub` condition stops two accounts claiming one member. The trigger only ever lets an account
authenticate as its own Cognito user, because the username comes from the verified `sub` and Verify checks the
immutable anchor. Had the owner kept dev's pool, the same would hold, but the laptop would hold dev's broker key
(section 6.2).

### 3.3 Adding a passkey: offered once, after the first Google sign-in in this browser

1. The member taps Add a passkey on the offer. The page calls `POST /v1/auth/passkey/register/options` (signed in).
   The api refuses with `401 sign_in_again` if the session was made more than 10 minutes ago (OQ-7: a fresh sign-in,
   not a second check).
2. The api makes a challenge, stored like a nonce: `PREAUTH#<sha256(P)>` / `passkey_register` with a fresh pre-auth
   cookie. It answers with `PublicKeyCredentialCreationOptionsJSON`:
   - `rp`: `{id: settings.passkey_rp_id, name: "MyPaisa"}`
   - `user`: `{id: member.webauthn_handle, name, displayName}`. The handle is 32 random bytes, made on the member's
     first registration; it is never their id or address.
   - `challenge`
   - `pubKeyCredParams`: `[-7 (ES256), -257 (RS256)]`
   - `authenticatorSelection`: `{residentKey: "required", userVerification: "required"}`
   - `attestation: "none"`, `excludeCredentials`: the member's own credential ids, `timeout`: 120000
3. The browser makes the credential under Face ID or Touch ID (`@simplewebauthn/browser` `startRegistration`). The
   page posts `POST /v1/auth/passkey/register {credential}`.
4. The api consumes the challenge (a conditional delete whose challenge equals the one in `clientDataJSON`). It calls
   `webauthn.verify_registration_response` with the expected challenge, `expected_rp_id = settings.passkey_rp_id`,
   `expected_origin = settings.web_origin` (exact) and `require_user_verification=True`.
5. One transaction:
   - `PASSKEY#<sha256(raw credential id)>` = `{portfolio_id, member_id, credential_id, public_key (COSE), sign_count,
     rp_id, aaguid, transports, created_at}` (condition: `attribute_not_exists`);
   - the member's `webauthn_handle`, if it is new;
   - the `passkey_add` audit row.

   The answer is `201 {passkeys: n}`, or `409 passkey_known`.

**As built (MA-185).** Steps 1, 2, 4 and 5 are built (`services/auth.py`, `identity/webauthn.py`, `registry/uow.py`).
Where the code differs:

- Step 2: a member's first WebAuthn handle is that first registration's own challenge: 32 random bytes, public, made
  at the first registration (`identity/secrets.py`'s `new_token`), which step 5 keeps as the handle. So the handle needs
  no store of its own between the two calls, and it is still never the member's id or address
  (`backend/tests/unit/test_sign_in_service.py`,
  `test_ma185_a_fresh_session_adds_a_passkey_and_its_challenge_becomes_the_handle`).
- Step 1's session must be the asker's own, as well as under 10 minutes old; one that is not is 401 `session_ended`
  (`test_ma185_a_passkey_is_added_only_from_the_askers_own_session`).
- A registration whose challenge was not issued to this browser, or that does not hold, is 400 `proof_refused`.
- Step 5 also lists the passkey under its member, in the household's partition (`PASSKEYOF#<member>#<credential
  hash>`, section 5.2), in the same transaction.
- Step 3 is the web's, built (MA-185): `@simplewebauthn/browser` 14.2.0 through `web/src/lib/auth/passkey.ts`
  (`web/src/lib/auth/passkey.test.ts`, "adds a passkey for this browser with the api’s options").

### 3.4 Passkey sign-in

1. `POST /v1/auth/passkey/options` stores a `passkey_sign_in` challenge as above and answers
   `{challenge, rpId, userVerification: "required", allowCredentials: [], timeout}`. The empty list means a
   discoverable credential: the member taps, and types nothing.
2. `startAuthentication`. Then `POST /v1/auth/passkey {credential}`.
3. The api consumes the challenge and reads `PASSKEY#<sha256(credential.rawId)>`. None: `401 not_linked`. The browser
   offered a passkey this database does not know, which is "a passkey this device does not hold", drawn as its own
   state. The `userHandle` must equal the member's `webauthn_handle`.
4. `verify_authentication_response(credential_public_key, credential_current_sign_count, expected_rp_id,
   expected_origin, require_user_verification=True)`. py_webauthn checks the count only when either count is
   non-zero; synced passkeys report 0.
5. Member status as in 3.1 step 7. Then the broker with `provider: "passkey"` and `subject` = the member's anchor sub,
   then revoke. Then one transaction: the session, the passkey's `sign_count` and `last_used_at`, and the `sign_in`
   audit row (`via: passkey`). Then the cookie. A passkey sign-in does not show the offer.

**As built (MA-185).** Steps 1 and 3 to 5 are built (`services/auth.py`, `identity/webauthn.py`). The member's status
(step 5) is checked before the assertion is verified (step 4), not after; a member who left, or whose passkey's member
is gone, is 401 `not_linked`, and one with no handle is 401 `proof_refused`
(`backend/tests/unit/test_sign_in_service.py`). Step 2 is the web's, built (MA-185): `web/src/lib/auth/passkey.ts`,
with the button hidden where the browser has no WebAuthn (`web/src/lib/auth/passkey.test.ts`).

### 3.5 Every call: `CurrentMember` (MA-75)

1. Read `__Host-mp_session` (`mp_session` in stub mode over plain HTTP, section 5.3). None: `401 unauthenticated`.
2. `GetItem SESSION#<sha256(S)>` with `ConsistentRead=true`. Missing, `now > expires_at` or `now > idle_until`:
   `401 session_ended`, and the cookie is cleared.
3. `GetItem` the member with `ConsistentRead=true`. If they are `left`, missing or unlinked, the answer is
   `401 session_ended`. If the session's `created_at` is before `session_epoch`, the answer is also
   `401 session_ended`. A `paused` member gets `403 paused`.
4. When `last_seen_at` is more than an hour old, a conditional update moves `last_seen_at` on and sets
   `idle_until` = now + 7 days.
5. `CurrentMember` returns `Principal(portfolio_id, member_id)`, as today. No router changes.

This is the authoritative check on every call [S6]. There is no API Gateway authorizer. If one is ever added, its
cache TTL is 0. The stream checks the same way when it opens.

**As built (MA-75).** Steps 1 to 5 are built: `api/deps.py`'s `get_current_member` reads the cookie through
`api/cookies.py` and calls `services/sessions.py`'s `SessionGate` (`backend/tests/unit/test_session_gate.py`,
`backend/tests/api/test_current_member.py`). Where the code goes past the steps above:

- The reads are strong because the registry reads every sign-in item strongly (`registry/identity.py`), and the
  touch, like the consume, is a one-item `TransactWriteItems` that never makes a session signed out meanwhile.
- A stub session (`way: stub`, made only by the laptop's stub mode, section 6.4) is refused as ended anywhere
  `environment` is not local, and on the laptop it skips the linked check of step 3 alone, since household-v5's
  members are never linked; its status and epoch checks still run (`test_ma75_a_stub_session_is_refused_everywhere_but_the_laptop`,
  `test_ma75_on_the_laptop_a_stub_session_still_keeps_status_and_epoch`).
- Every ended session gets the same words, and a paused member's session is not touched
  (`test_ma75_every_ended_session_is_told_in_the_same_words`,
  `test_ma75_a_paused_member_is_refused_403_paused_and_their_session_is_not_touched`).
- The stream (MA-30) is not built; its check when it opens is Planned with it.

### 3.6 Sign out of this browser (MA-172, web)

`POST /v1/auth/sign-out {everywhere: false}` deletes `SESSION#<sha256(S)>` and writes the `sign_out` audit row in one
transaction. It answers `204` with `Set-Cookie: __Host-mp_session=; Max-Age=0`. It is idempotent: with no session or
an expired one it still answers 204 and clears the cookie. There is never a `Clear-Site-Data: "cookies"` from the api
[S4]. The web app then clears TanStack Query's cache, the correction outbox, the chat outbox and what the search
looked at lately (MA-502), as `signOut` does today. Signing in drops what the search looked at lately too, for a session that ended with no page open. Cognito needs no call, because its refresh token was revoked at sign-in.

**As built (MA-172's api half).** Built (`api/routers/auth.py`, `services/auth.py`;
`backend/tests/api/test_auth_routes.py`, `test_ma172_signing_out_is_204_and_clears_the_session_cookie`,
`test_ma172_signing_out_with_no_session_is_still_204`). A stub session is never written for (it has no audit row,
section 6.4): signing it out clears the cookie and leaves the session item to its own expiry
(`backend/tests/unit/test_write_service_identity.py`, `test_ma172_a_stub_session_is_never_signed_out_with_a_row`). The
sign-out still passes the Origin and JSON checks of section 5.4. What the web app clears after it is built (MA-172:
`web/src/lib/auth/signout.ts`, `session.ts`'s `forget`; `web/src/lib/auth/signout.test.ts`).

### 3.7 Sign out everywhere

`POST /v1/auth/sign-out {everywhere: true}` does three things in one transaction:

- sets the member's `session_epoch` to the next whole second after now;
- deletes this browser's session;
- writes the `end_sessions` audit row.

Every other session of this member in this database fails step 3 of 3.5 on its next call. When MA-168 brings iOS's
Cognito tokens, this route also calls `AdminUserGlobalSignOut` (slot named).

**As built (MA-172's api half).** Built (`services/auth.py`'s `next_whole_second`, `services/records.py`'s
`end_sessions`; `backend/tests/api/test_auth_routes.py`,
`test_ma172_signing_out_everywhere_ends_the_other_browsers_session`; `backend/tests/integration/test_uow_identity.py`,
`test_ending_sessions_sets_the_epoch_and_deletes_this_browsers_session`). The page's Sign out everywhere is built
(MA-172, round 2's s1): under the sign-out sheet's buttons, a hairline and Sign out everywhere instead, which asks the
bigger question in the same sheet (`web/src/lib/components/shell/SignOutSheet.svelte`, `web/src/lib/auth/signout.ts`;
`web/src/lib/auth/signout.test.ts`, "sign out everywhere (s1) ends every session the member has").

### 3.8 The refusals, in one table

| Case | Where it is caught | Answer | The page shows |
| --- | --- | --- | --- |
| Google account linked to no member, and no claim | 3.1 step 7 | 401 `not_linked` | The isn't-linked page |
| A removed member (`left`), or links deleted by MA-32's remove | 3.1 step 7 | 401 `not_linked` | The same, with no line of its own (§4.5) |
| A paused member | 3.1 step 7, 3.4 step 5, 3.5 step 3 | 403 `paused` | "The household's owner has paused your access to MyPaisa." |
| Token forged, for another audience, too old, or with a wrong, reused or expired nonce | 3.1 steps 5 and 6 | 401 `proof_refused` | Couldn't sign you in; try again |
| A return to `/auth/google` with no entry in this tab, one that does not parse or is over 10 minutes old, a `state` that is not the entry's, or no token (MA-426) | 3.1 step 4, on the page | none: nothing is posted | The same as `proof_refused` |
| Google's page cancelled (`#error=` with a matching `state`, MA-426) | 3.1 step 4, on the page | none | Back where the member was, nothing changed |
| A passkey this database does not know | 3.4 step 3 | 401 `not_linked` | "A passkey this device does not hold" (to draw, section 8.3) |
| A claim used, expired or unknown | 3.2 steps 4 and 8 | 410 `claim_used`, `claim_expired`, or 404 | The used page, with its time |
| A claim's Google account already holds another member here | 3.2 step 6 | 409 `already_linked` | Its own line (to draw) |
| A POST from another origin, or not JSON | 5.4 | 403 `origin_refused`, 415 | Nothing: it is not our page |
| Cognito or Google cannot be reached | 3.1 step 8, JWKS | 503 `sign_in_unavailable` | The no-answer state |
| A session that ends while the app is open | 3.5 | 401 `session_ended` | Back to sign-in with a line (to draw) |

**As built (MA-185, MA-416).** Every row above is built in the api (`core/errors.py`, `api/problems.py`,
`api/origin.py`), with four refusals the table did not list:

| Case | Where it is caught | Answer |
| --- | --- | --- |
| A claim used with a Google account whose verified address is not the one the owner named (Arun, 14 Dec 2026) | 3.2 step 6 | 403 `claim_wrong_account`; the claim stays unused |
| A passkey added from a session over 10 minutes old | 3.3 step 1 | 401 `sign_in_again` |
| A passkey registration that does not hold | 3.3 step 4 | 400 `proof_refused` |
| Sign-in not set up here (no broker, broker key or Google web client id; no relying party for a passkey; no admin calls for a claim) | 5.6 | 503 `sign_in_unavailable` |

What each page shows for them is the web's, built (MA-185, MA-416): `door.ts`'s `momentOfRefusal` and `claimOutcome`
(`web/src/lib/components/auth/door.test.ts`, "each door state comes from the api’s code").

## 4. Cognito in Terraform (MA-109)

### 4.1 The pools and the web client

They are in `infra/modules/mypaisa/cognito.tf`: built in code (`infra/modules/mypaisa/cognito.tf`, `auth_lambda.tf`,
`infra/modules/secrets/main.tf`; the cases in `scripts/infra_guard_check.py`); live on dev once the release applies
it. Each environment's root says which pools it wants: dev's root wants `dev` and `local` (OQ-1), and prod's root
wants none until OQ-12. The block below is the design as drawn; the file is the record, and where the two differ the
file wins.

```hcl
resource "aws_cognito_user_pool" "users" {
  for_each            = var.cognito_pools          # dev: { dev = {...}, local = {...} }
  name                = "mypaisa-${each.key}-users" # mypaisa-dev-users, mypaisa-local-users
  user_pool_tier      = "ESSENTIALS"
  deletion_protection = "ACTIVE"
  mfa_configuration   = "OFF"                       # Google's own 2FA (MA-72); passkeys are the api's

  admin_create_user_config { allow_admin_create_user_only = true }   # no self sign-up
  account_recovery_setting {
    recovery_mechanism {
      name     = "admin_only"
      priority = 1
    }
  }
  password_policy {                                 # passwords exist but no client flow can use one
    minimum_length                   = 99
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = true
    temporary_password_validity_days = 1
  }
  username_configuration { case_sensitive = true }

  schema {                                          # the anchor: set once at AdminCreateUser, never changed
    name                = "google_sub"
    attribute_data_type = "String"
    mutable             = false
    string_attribute_constraints {
      min_length = 1
      max_length = 255
    }
  }
  schema {                                          # the Apple slot, unused until Apple (section 9)
    name                = "apple_sub"
    attribute_data_type = "String"
    mutable             = false
    string_attribute_constraints {
      min_length = 1
      max_length = 255
    }
  }

  lambda_config {
    define_auth_challenge          = aws_lambda_alias.auth_live[each.key].arn
    create_auth_challenge          = aws_lambda_alias.auth_live[each.key].arn
    verify_auth_challenge_response = aws_lambda_alias.auth_live[each.key].arn
  }

  lifecycle { prevent_destroy = true }              # a new pool strands every link
}

resource "aws_cognito_user_pool_client" "web" {
  for_each                             = aws_cognito_user_pool.users
  name                                 = "mypaisa-${each.key}-web"
  user_pool_id                         = each.value.id
  generate_secret                      = false      # a public client: no secret to reach state
  explicit_auth_flows                  = ["ALLOW_CUSTOM_AUTH"]                # no refresh: the api never refreshes
  prevent_user_existence_errors        = "ENABLED"
  enable_token_revocation              = true
  allowed_oauth_flows_user_pool_client = false      # no hosted UI, no OAuth
  supported_identity_providers         = ["COGNITO"]
  auth_session_validity                = 3          # minutes, the broker's window
  access_token_validity                = 5
  id_token_validity                    = 5
  refresh_token_validity               = 60         # the minimum; revoked at sign-in anyway
  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "minutes"
  }
  read_attributes  = ["custom:google_sub", "custom:apple_sub"]
  write_attributes = ["locale"]                     # never empty: an unset list lets the client write every attribute
}
```

Notes for the build:

- **No password flow.** No client allows `USER_PASSWORD_AUTH`, `USER_SRP_AUTH`, `ADMIN_USER_PASSWORD_AUTH` or
  `USER_AUTH`, and no choice-based sign-in is set. Cognito still gives every user a password. Ours is 128 random
  characters that nobody keeps.
- **`AdminSetUserPassword` with `Permanent=true`** moves a new user from `FORCE_CHANGE_PASSWORD` to `CONFIRMED`.
  AWS's docs did not say whether `CUSTOM_AUTH` runs for a user in `FORCE_CHANGE_PASSWORD` (unsure; see section 15).
  So the user is confirmed either way, and the lane proves a sign-in on a fresh user.
- **`ALLOW_REFRESH_TOKEN_AUTH` is left out.** The api never refreshes on the web client, so the built client lists
  `ALLOW_CUSTOM_AUTH` alone (`infra/modules/mypaisa/cognito.tf`; section 15, item 2).
- **`write_attributes`** set to a harmless standard attribute keeps the client from writing anything that matters.
  The anchors are immutable anyway.
- **Custom attributes can be added later but never changed or removed.** The two schema blocks are therefore written
  once, with their constraints, so Terraform never plans a new pool. Apple's anchor is defined now for that reason.
- **Tags:** `env = dev`, plus `part = users` or `part = local-users`.

### 4.2 The broker trigger: one function per pool, all three triggers

`infra/modules/mypaisa/auth_lambda.tf`. The functions are `mypaisa-dev-auth` and `mypaisa-dev-auth-local`. Both run
the shared `lambda` image (MA-237) with `image_config.command = ["mypaisa_agent.handlers.cognito.handler"]`. Each
dispatches on `triggerSource`, so one warm container serves Define, Create and Verify in one sign-in. The settings
are:

- `arm64`, `memory_size` 1024 (more CPU for a fast cold start), `timeout` 5 (Cognito's fixed limit);
- active tracing on, with no OpenTelemetry wrapper and no Application Signals policy until the `lambda` image carries the layer: the runtime exits on a wrapper that is missing (`AWS_LAMBDA_EXEC_WRAPPER`; ARCHITECTURE §9.3);
- in dev, the role carries dev's permissions boundary;
- environment: `MYPAISA_ENVIRONMENT`, and `MYPAISA_BROKER_KEY_PARAM`, the SSM name of that pool's key.

There is one function per pool because a function's environment cannot name its own pool's id without a Terraform
cycle.

The role (least privilege) has `ssm:GetParameter` on its one broker key parameter, which the account's `aws/ssm` key
decrypts. It has nothing else: no DynamoDB, no Cognito admin, no AWS call beyond SSM.

The permission is `aws_lambda_permission` with principal `cognito-idp.amazonaws.com`, `source_arn` = the pool's ARN
[S10], and `qualifier = "live"`. The pool points at the `live` alias, which `scripts/release.py lambdas publish`
moves, and which it rolls back on a failed smoke (MA-347).

The function list in `variables.tf` gains `auth` and `auth-local`, so each gets its log group (14 days) and its
errors and throttles alarms. The probe is retired: dev sets `probe = false` (`infra/dev/main.tf`), and the next dev
apply removes it, since the broker triggers are the first real functions (MA-231, MA-347).

### 4.3 What the trigger checks

The code lives in `backend/src/mypaisa_agent/handlers/cognito.py`: built in code
(`backend/src/mypaisa_agent/handlers/cognito.py`, `identity/broker.py`; `backend/tests/unit/test_cognito_triggers.py`,
`test_identity_broker.py`); live on dev once the release applies it. It imports only `identity/broker.py` and boto3's
SSM client, never FastAPI; import-linter refuses requests, urllib, urllib3, http, httpx, httpcore, h11, websockets, ssl and socket. The key is read at cold start and kept in memory for 10 minutes.

| Trigger | Does |
| --- | --- |
| Define | `userNotFound` true: return `CUSTOM_CHALLENGE` anyway (a fake challenge, so an unknown user looks like a known one), which Verify then refuses. Empty session: `CUSTOM_CHALLENGE`. Exactly one entry, `CUSTOM_CHALLENGE` with `challengeResult: true`: `issueTokens`. Anything else, including a second answer: `failAuthentication` [S2]. |
| Create | C = 32 random bytes, base64url. `publicChallengeParameters = {"c": C}`, `privateChallengeParameters = {"c": C}`, `challengeMetadata = "MP_BROKER_V1"`. |
| Verify | `answerCorrect = true` only when all of these hold. The answer parses as `{"v":1,"provider","subject","mac"}`, and `provider` is one of `google`, `passkey` and later `apple`. The key is set: neither the placeholder nor shorter than 32 bytes, or the trigger fails closed. `hmac.compare_digest(mac, HMAC-SHA256(K, "mp-auth-v1|" + event.userPoolId + "|" + event.callerContext.clientId + "|" + event.userName + "|" + private.c + "|" + provider + "|" + subject))`. `subject` equals the user's anchor: `custom:google_sub` if set, otherwise `custom:apple_sub`. `userNotFound` is false. It writes nothing and consumes nothing, since Cognito may retry a trigger; C is fresh per session and Define allows one answer. It trusts nothing in `clientMetadata` [S2]. |

`identity/broker.py` is the one place that builds the MAC string. The api's broker and the trigger import the same
function, so the two can never drift apart.

**The 5-second limit.** The trigger makes one SSM call at cold start. Its imports are limited:
import-linter refuses requests, urllib, urllib3, http, httpx, httpcore, h11, websockets, ssl and socket (boto3 reaches the network inside its own package, which import-linter does not follow; other standard-library modules that open connections (asyncio, smtplib, ftplib, xmlrpc) are not refused, and the role, not the contract, keeps boto3 to its one SSM key). The
done-check measures a cold Define, Create and Verify sequence on dev and records it. The bar is under 1.5 s at p95,
cold. If an image cold start is ever too slow, the fallback is a zip of `handlers/` and `identity/broker.py` alone
(standard library and boto3 only), which the release would then also publish.

**RunRecord.** Every handler leaves a RunRecord (backend rule 3), but MA-29 builds RunRecords and is not built yet.
Until then the trigger logs one structured line per call, with the trace id, the trigger source and the verdict, and
never the answer or C. "RunRecord: Planned, MA-29" is how the records say it (lesson 60).

### 4.4 The broker key in SSM

`infra/modules/secrets/main.tf` gains two secrets (built in MA-109 (#214), with the pools):

- `"auth/broker_key"`: "Cognito broker HMAC key for mypaisa-dev-users (MA-109)"
- `"auth/local_broker_key"`: "Cognito broker HMAC key for mypaisa-local-users (MA-109); dev only"

The second is behind a `local_pool` flag, as `evals_key` is. Both are SecureString with the write-only placeholder and
never bumped. The owner puts each value by hand after `dev-secrets` is applied (section 10). The release's
secrets-safe check already refuses any plan that touches an existing parameter's value. Prod's key comes with OQ-12,
and the release refuses to ship a Lambda while it is still at version 1 (MA-107).

### 4.5 Where the code lives, and how it ships

| What | Where | Ships as |
| --- | --- | --- |
| The broker MAC | `backend/src/mypaisa_agent/identity/broker.py` | in the `lambda` image |
| The three triggers | `backend/src/mypaisa_agent/handlers/cognito.py` (`handlers/` is new; MA-266's `handlers/api.py` joins it) | `lambda` image, `image_config.command` per function |
| The image | `Dockerfile`: only its comment changed, which now names the broker's triggers and says there is no Lambda authorizer | CI's Images job on main, `lambda-<sha>`, the digest into the release |
| Terraform | `infra/modules/mypaisa/cognito.tf`, `auth_lambda.tf` | the release's dev job, with `-var lambda_image_digest=<digest>` (MA-347) |

The `Dockerfile` comment used to say "the authorizer", meaning a Lambda authorizer. This design has none:
`CurrentMember` is the authorizer, inside the api. PR 1 corrected the comment.

The order matters. The image is pushed only from main, so the trigger code merges first (PR 1). The release then
applies dev with that digest, and only after that can the laptop sign in end to end (PR 2).

## 5. The api

### 5.1 Routes and bodies (the contract)

Every route is under `/v1/auth/`. Every POST is `application/json` and is checked for Origin. Errors are RFC 9457
problems carrying the `code` shown. `MemberOut` is the existing `{id, name, role}` (MA-412).

| Route | Session | Body | 2xx | Errors (`code`) |
| --- | --- | --- | --- | --- |
| `GET /v1/auth/config` | none | | `{providers: ("google"|"passkey"|"apple")[], google_client_id: string}` | 503 `sign_in_unavailable` |
| `POST /v1/auth/nonce` | none | `{purpose: "google_sign_in"|"claim"}` | `{nonce: string}`, sets `mp_pre` | 400 `invalid` |
| `POST /v1/auth/google` | none | `{id_token: string, claim?: string}` | `{me: MemberOut}`, sets `mp_session`, clears `mp_pre` | 401 `proof_refused`, `not_linked`; 403 `paused`; 409 `already_linked`, `member_already_linked`; 410 `claim_used`, `claim_expired`; 404 `claim_unknown`; 503 `sign_in_unavailable` |
| `POST /v1/auth/claims/peek` | none | `{token: string}` | `{member_name, login_hint, expires_at}` | 404 `claim_unknown`; 410 `claim_used`, `claim_expired` |
| `POST /v1/auth/passkey/options` | none | `{}` | `PublicKeyCredentialRequestOptionsJSON`, sets `mp_pre` | 503 |
| `POST /v1/auth/passkey` | none | `{credential: AuthenticationResponseJSON}` | `{me: MemberOut}`, sets `mp_session` | 401 `proof_refused`, `not_linked`; 403 `paused`; 503 |
| `POST /v1/auth/passkey/register/options` | yes | `{}` | `PublicKeyCredentialCreationOptionsJSON`, sets `mp_pre` | 401 `sign_in_again` |
| `POST /v1/auth/passkey/register` | yes | `{credential: RegistrationResponseJSON}` | `201 {passkeys: int}` | 400 `proof_refused`; 409 `passkey_known` |
| `POST /v1/auth/sign-out` | optional | `{everywhere: boolean}` | `204`, clears `mp_session` | none |
| any other `/v1/...` | yes | | as today | 401 `unauthenticated`, `session_ended`; 403 `paused` |

`GET /v1/members` (MA-412) stays the web app's "who is signed in". Its 401 means signed out.

`/docs` and `/openapi.json` are served only when `environment == "local"` [S4]. Today they are hidden only in prod.

**As built (MA-185).** Every route above is built (`api/routers/auth.py`, `api/schemas/auth.py`;
`backend/tests/api/test_auth_routes.py`), and so are `/docs` and `/openapi.json` on the laptop alone
(`test_ma185_the_docs_and_the_schema_are_served_on_the_laptop_alone`). Where the code goes past the table: `GET
/v1/auth/config` lists `google` and, where a relying party is set, `passkey`, never `apple` until MA-162; every route
that starts or ends a sign-in answers 503 `sign_in_unavailable` with no broker here
(`test_ma185_with_no_broker_the_sign_in_routes_answer_503`); `POST /v1/auth/google` also answers 403
`claim_wrong_account` for a claim (section 3.8); `POST /v1/auth/passkey/register/options` and `/register` also answer
401 `unauthenticated` or `session_ended` and 403 `paused`, through `CurrentMember`; a body with a field the route does
not name is refused (`test_ma185_an_unknown_body_field_is_refused`); every POST may also answer 403 `origin_refused`
or 415 `unsupported_media` (section 5.4). No route `/v1/auth/local` is built by `create_app()`, in any environment
(`backend/tests/api/test_no_stub_route.py`).

### 5.2 The items (DynamoDB, the single table)

They follow §4.1's keys, and they fill the four lookups §4.1 left unkeyed: a member by sub, a passkey by credential id,
an invite or claim by token, and, by MA-400, the nonce and the challenge.

| `pk` | `sk` | Holds | `expires_at` (TTL, MA-393) |
| --- | --- | --- | --- |
| `IDENTITY#<issuer>#<sub>` | `LINK` | `portfolio_id`, `member_id`, `cognito_username`, `provider`, `linked_at`. The issuer is `https://accounts.google.com`, later `https://appleid.apple.com` | none |
| `IDENTITY#cognito#<username>` | `LINK` | `portfolio_id`, `member_id`, for MA-168's bearer path | none |
| `PASSKEY#<sha256 hex of the raw credential id>` | `PASSKEY` | `portfolio_id`, `member_id`, `credential_id`, `public_key`, `sign_count`, `rp_id`, `aaguid`, `transports`, `created_at`, `last_used_at`. The hash keeps the key under 128 characters | none |
| `PREAUTH#<sha256(P)>` | the purpose: `google_sign_in`, `claim`, `passkey_sign_in` or `passkey_register` | `nonce_hash` or `challenge_hash`, `created_at` | +10 min. A deadline the code checks; the TTL only tidies |
| `SESSION#<sha256(S)>` | `SESSION` | `portfolio_id`, `member_id`, `way`, `created_at`, `last_seen_at`, `idle_until`, `label` ("Safari on a Mac") | +30 days, absolute (OQ-9) |
| `CLAIM#<sha256(T)>` | `CLAIM` | `portfolio_id`, `member_id`, `email` (until used), `created_by`, `created_at`, `used_by?`, `used_at?` | +30 min. A deadline the code checks |
| `PORTFOLIO#<p>` | `MEMBER#<m>` | as today, plus `status` (`active`, `paused` or `left`; default `active`), `session_epoch?`, `google_sub?`, `apple_sub?`, `cognito_username?`, `webauthn_handle?`, `linked_at?` | none |
| `PORTFOLIO#<p>` | `HOUSEHOLD` | as today, plus `seeded_from` (`household-v5` or `owner`), which stub mode reads (section 6.4) | none |

Each item carries `schema_version`. No email is ever a key [S3]. A member written before this change reads back as
`active`, with no epoch and no links.

**As built (MA-185, MA-416).** Every item above is built (`registry/keys.py`, `registry/identity.py`,
`registry/uow.py`; `backend/tests/integration/test_identity_items.py`, `test_uow_identity.py`), with two additions:

- **`PORTFOLIO#<p>` / `PASSKEYOF#<member>#<credential hash>`**, in the household's partition, written with the
  `PASSKEY#` item, so a member's passkeys are listed by one `Query` (`PasskeyStore.of_member`; the table above had no
  key for it). No other `sk` begins with `PASSKEYOF`.
- A deadline is written twice: `expires_at`, whole epoch seconds rounded up, the attribute the table's TTL reads, and
  `expires_at_us`, the exact deadline in epoch microseconds, which every condition compares and every read gives back
  (`test_a_pre_auth_item_holds_hashes_and_a_ttl_number_never_the_secret`,
  `test_the_tables_ttl_is_on_the_attribute_deadlines_are_written_to`).

A `CLAIM#` item's `email` is removed when the claim is used, in the transaction that links the member.

### 5.3 Cookies

All cookie names live in one module, `api/cookies.py`, and nothing else names a cookie.

| Setting | HTTPS (dev, prod, the laptop on `local.dashboard-dev…`) | Plain HTTP (stub mode on `http://localhost:5173` only) |
| --- | --- | --- |
| Session | `__Host-mp_session`: `Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000` | `mp_session`: the same without `Secure` |
| Pre-auth | `__Host-mp_pre`: the same, `Max-Age=600` | `mp_pre` |

Safari refuses `Secure` and `__Host-` cookies on `http://localhost`, hence the plain-HTTP form. `Settings` refuses
`session_cookie_secure=False` unless `environment == "local"`, and planted test 5 proves it (section 6.6).

### 5.4 Cross-site requests: SameSite, the exact Origin, JSON, and no CSRF token

- `SameSite=Strict` keeps every cross-site request from carrying the session.
- **`api/origin.py`**, a middleware, refuses any `POST`, `PUT`, `PATCH` or `DELETE` whose `Origin` is not exactly
  `settings.web_origin`, and any such request whose content type is not `application/json`. That covers a missing
  Origin, `null` and a sibling subdomain. The answers are 403 `origin_refused` and 415 `unsupported_media`. A route
  walker test enumerates every state-changing route in `create_app()` and proves each refuses a wrong origin and a
  form body [S4]. MA-168's bearer requests, which carry no cookie, are exempt by that rule alone.

  **As built (MA-75):** `api/origin.py`, installed once by `create_app()`, refuses every such request on any path,
  checks the Origin before the content type, refuses every write when no `web_origin` is set, and reads no body; it
  holds no exemption yet, so MA-168's bearer path is Planned with that story
  (`backend/tests/api/test_origin_walker.py`, which also plants an unguarded route and finds every fault on it). The
  same middleware puts `Cache-Control: no-store` on every `/v1` response, a refusal included, replacing a route's own.
  It does not reach an unexpected 500: Starlette's outermost error middleware writes that answer outside the guard.
  **As built (PR 3, MA-266):** the correlation middleware (`api/middleware.py`) answers that 500 itself, with
  `no-store` under `/v1`, `x-request-id` and `x-mypaisa-trace-id` (`backend/tests/api/test_correlation.py`). Refusing
  a request that carries two session cookies is not built (the threat model's F-D).
- **No CSRF token is needed.** A cross-site request carries no cookie. A same-site sibling, such as the old tracker on
  `dev.mypaisapp.com`, is refused on Origin. A form cannot send JSON. Only a script on our own origin could pass
  these, and a token would not stop that script either.
- **No CORS.** On the laptop the Vite proxy makes it same-origin. On dev, CloudFront does (OQ-2). If the owner chooses
  `api-dev` cross-origin instead: exactly one allowed origin, `Access-Control-Allow-Credentials: true` and
  `Vary: Origin`, never a wildcard [S4].

### 5.5 Layers, and how lint-imports holds them

Three packages are new under `mypaisa_agent/`:

| Package | Holds | May import | Contract (each proved by a planted import, lesson 65) |
| --- | --- | --- | --- |
| `identity/` | Pure checks: `google.py` (claims of a decoded token against settings passed in), `webauthn.py` (wrappers over py_webauthn), `broker.py` (the MAC), `secrets.py` (random values and their hashes, usernames) | `domain`, PyJWT, `webauthn`, `cryptography`, the standard library | imports no `api`, `services`, `repositories`, `registry`, `gateways`, `core`, `seed`, `handlers`, boto3 or FastAPI; import-linter refuses requests, urllib, urllib3, http, httpx, httpcore, h11, websockets, ssl and socket |
| `gateways/` | Adapters to services outside the table: `cognito.py` (InitiateAuth, RespondToAuthChallenge, RevokeToken; AdminCreateUser, AdminGetUser, AdminSetUserPassword; the caller check), `ssm.py` (the broker key), `google_keys.py` (JWKS over HTTPS, cached) | `domain`, `repositories`, `core`, boto3, the standard library | never imports `api`, `services`, `registry`, `seed` or `handlers`. Only the composition roots import it: `api/container.py` and `handlers/*` |
| `handlers/` | The Lambda entry points: `cognito.py` now, `api.py` with MA-266 | anything a composition root may import | nothing imports `handlers` |

The existing contracts hold. `services` call ports in `repositories/identity.py`, never `gateways`. `api` imports
`gateways` only in `api/container.py`, as it does the registry. `tests/unit/test_layer_contracts.py` names every
top-level package, so the three are added there, and its seed contract then still names them all.

**As built (MA-185).** The contracts are in `backend/pyproject.toml`, each proved by planted imports in
`backend/tests/unit/test_layer_contracts.py`. The gateways import more than the table's "May import" column names:
`identity` (`gateways/cognito.py` builds the broker's answer with `identity/broker.py` and a password with
`identity/secrets.py`; `gateways/ssm.py` decodes the key with `identity/broker.py`), `cryptography`
(`gateways/google_keys.py` turns a JWKS entry into PEM) and Pydantic. `lint-imports` allows each: the gateways'
contract forbids only `api`, `services`, `registry`, `seed` and `handlers`. `gateways/google_keys.py` fetches with the
standard library's `urllib` over HTTPS alone. The api's only gateway import is `api/container.py`; the laptop's
`scripts/local/app.py`, outside the package, also imports `gateways/cognito.py` for its start check.

### 5.6 The ports (written first, by the lead: the contract the lanes build to)

These go in `repositories/identity.py`, with the value objects in `domain/identity.py`.

```python
class IdentityIndex(Protocol):
    async def by_subject(self, issuer: str, subject: str) -> IdentityLink | None: ...
    async def by_cognito(self, username: str) -> IdentityLink | None: ...            # MA-168

class PreAuthStore(Protocol):
    async def issue(self, pre_id_hash: str, purpose: Purpose, value_hash: str, until: datetime) -> None: ...
    async def consume(self, pre_id_hash: str, purpose: Purpose, value_hash: str, now: datetime) -> bool: ...

class SessionStore(Protocol):
    async def get(self, session_hash: str) -> Session | None: ...
    async def touch(self, session_hash: str, seen: datetime, idle_until: datetime) -> None: ...

class PasskeyStore(Protocol):
    async def get(self, credential_hash: str) -> Passkey | None: ...
    async def of_member(self, portfolio_id: str, member_id: str) -> tuple[Passkey, ...]: ...

class ClaimStore(Protocol):
    async def get(self, token_hash: str) -> Claim | None: ...

class CognitoBroker(Protocol):                 # the public calls: no IAM
    async def start(self, username: str) -> BrokerChallenge: ...                       # session, C
    async def answer(self, challenge: BrokerChallenge, answer: BrokerAnswer) -> CognitoTokens: ...
    async def revoke(self, refresh_token: SecretStr) -> None: ...

class IdentityAdmin(Protocol):                 # the admin calls: IAM, the claim only
    async def ensure_user(self, username: str, anchor: Anchor) -> None: ...            # create, confirm, or check

class ProviderKeys(Protocol):
    async def signing_key(self, issuer: str, kid: str) -> bytes: ...                  # PEM, RS256 only

class BrokerKey(Protocol):
    def mac(self, message: bytes) -> bytes: ...                                        # never returns the key
```

Writes go through the one write service, `services/records.py`, and its unit of work. It gains
`link_identity(who, claim, link)`, `record_sign_in(who, session, passkey_use?)`, `record_sign_out(who, session_hash)`,
`end_sessions(who, epoch)`, `add_passkey(who, passkey)` and, for the seed, `make_claim(SystemActor, claim)`. The unit of
work learns to commit items outside the household's partition (the `IDENTITY#`, `CLAIM#`, `SESSION#` and `PASSKEY#`
items) in the same `TransactWriteItems` as the audit row.

The `Container` gains `uow`, `identities`, `preauth`, `sessions`, `passkeys`, `claims`, `broker: CognitoBroker | None`,
`identity_admin: IdentityAdmin | None`, `google_keys` and `broker_key`. With no broker, the sign-in routes answer 503.
That is the case in stub mode and in the tests that do not need Cognito. `build_container` makes them from the
settings and calls nothing.

The services are new files:

- `services/auth.py`: `SignInService`, which runs 3.1 to 3.4 and 3.6 to 3.7, using `identity/` for the checks and the
  ports for everything else;
- `services/sessions.py`: `SessionGate`, which runs 3.5.

`api/routers/auth.py` stays thin and `api/schemas/auth.py` holds the wire. `api/deps.py`'s `get_current_member` reads
the cookie through `api/cookies.py` and calls `SessionGate`. `CurrentMember` keeps its name, and no other router
changes.

`Settings` (`core/config.py`, still no secrets) gains:

- `web_origin` (exact);
- `passkey_rp_id` (validated as the origin's host or a suffix it ends in);
- `google_web_client_id`;
- `cognito_pool_id`, `cognito_web_client_id`;
- `broker_key_param`;
- `session_cookie_secure = True`;
- `session_days = 30`, `session_idle_days = 7`.

The errors (`core/errors.py`) are subclasses of the existing classes, so `problems.py` maps them as it does today:

- `ProofRefusedError` and `NotLinkedError`: 401, new parents `UnauthenticatedError`;
- `SessionEndedError`: 401;
- `PausedError`: 403;
- `AlreadyLinkedError` and `PasskeyKnownError`: 409;
- `ClaimGoneError`: 410, a new `GoneError` parent;
- `OriginRefusedError`: 403;
- `SignInUnavailableError`: 503.

**As built (MA-185, MA-416).** The ports, the `Container`, the services and the settings are built as above
(`repositories/identity.py`, `api/container.py`, `services/auth.py`, `services/sessions.py`, `core/config.py`;
`backend/tests/api/test_auth_routes.py`, `backend/tests/unit/test_settings.py`). Where the code differs:

- The `Container` also carries `on_start`: the steps the app runs once as it starts, in order (`api/app.py`'s
  lifespan): reading the broker key from SSM and, on the laptop in Cognito mode, checking that the admin calls run as
  `mypaisa-dev-local-api`. A step that fails stops the start
  (`test_ma185_the_start_steps_run_once_in_order_as_the_app_starts`,
  `test_ma185_a_start_step_that_fails_stops_the_app_starting`). A pool, web client or key parameter named without the
  other two stops it too (`test_ma185_cognito_half_named_stops_the_container`).
- `identity_admin` was built only where `environment` was local. **As built (PR 3, MA-266):** it is built on dev and
  prod too, as the Lambda's own role, with no caller check; the laptop keeps its STS caller check (`api/container.py`,
  `gateways/cognito.py`; `test_ma266_on_dev_and_prod_the_admin_calls_run_as_the_lambdas_own_role_with_no_caller_check`).
- `Settings` also has `local_auth` (`stub` or `cognito`, the laptop's mode, refused anywhere but local, and `stub`
  refused beside any Cognito setting), checks `web_origin` is exactly what a browser sends (HTTPS, but on the laptop),
  `passkey_rp_id` against it, the pool id's region, the key parameter's environment, and that a session's idle days
  do not exceed its days.
- The errors as built: `ClaimUsedError` and `ClaimExpiredError` (410, under `GoneError`), `ClaimUnknownError` (404),
  `ClaimWrongAccountError` (403 `claim_wrong_account`), `MemberAlreadyLinkedError` (409), `SignInAgainError` (401),
  `RegistrationRefusedError` (400 `proof_refused`), `UnsupportedMediaError` (415), beside those listed; there is no
  `ClaimGoneError`.

### 5.7 Audit rows

Every link, sign-in, sign-out and passkey added is an audit row on the household's chain (§4.5; OQ-10). The registry's
unit of work writes it in the same transaction. `domain/audit.py` gains:

- actions: `link`, `sign_in`, `sign_out`, `end_sessions`, `passkey_add`;
- `via` values: `claim`, `google`, `passkey`.

The entity is `member` and the entity id is the member's id. A row's `before` and `after` hold the provider and the
first 8 hex characters of the session or credential hash. They never hold a token, a nonce, a challenge, an email, a
sub or a public key. This coordinates with MA-28, which completes the audit model: these values become part of it.

**As built (MA-185, MA-416, MA-172).** Built (`domain/audit.py`, `services/records.py`, `registry/uow.py`;
`backend/tests/unit/test_write_service_identity.py`, `backend/tests/integration/test_uow_identity.py`,
`test_sign_ins_rows_are_chained_as_every_audit_row_is`). The claim made by the seed has its own row, as the system,
holding the member's id, the claim's first 8 hex and when it ends, never the token or the address
(`backend/tests/unit/test_seed_claim.py`, `test_ma416_the_claims_audit_row_holds_no_token_and_no_address`). A stub
session writes no row at all (section 6.4).

### 5.8 Dependencies

- `backend/pyproject.toml` and `uv.lock` (one lane holds them, section 11): `pyjwt[crypto]` (RS256 with the
  `cryptography` backend) and `webauthn` (py_webauthn 3.0.x: Python 3.10 or later; it pulls in `cbor2`,
  `cryptography`, `pyOpenSSL` and `pyasn1`).
- The web: `@simplewebauthn/browser` 14.x, which has no runtime dependencies.
- Both pass the existing audits (`pip-audit --strict`, `pnpm audit` at high).

## 6. The laptop

### 6.1 Three ways to start the stack

| Command | Database | Sign-in | AWS credentials in the api container | Who may run it |
| --- | --- | --- | --- | --- |
| `scripts/local/stack.sh up` | household-v5 | **stub mode** (`MYPAISA_LOCAL_AUTH=stub`): `POST /v1/auth/local {member}` makes a real session for a household-v5 member; no Cognito | none, ever | anyone: agents, tests, CI, QA |
| `stack.sh up --cognito` | household-v5 | **Cognito mode** against `mypaisa-local-users`; no stub route | the local api role's, for 1 hour (6.2) | the owner alone (TTY; refused under `CLAUDECODE`) |
| `stack.sh up --owner` | the owner's | Cognito mode, as above | as above | the owner alone, as today |

The stub mode is the only way in for automated tests. It is never on with `--owner` or `--cognito`, and the web app
has no button for it (section 6.7).

**As built (MA-417).** The three ways are built (`scripts/local/stack.sh`, `scripts/local/run.py`,
`scripts/local/app.py`; `backend/tests/local/test_stack_refusals.py`, `test_local_auth_modes.py`). The local app reads
its mode from `MYPAISA_LOCAL_AUTH`, stub when unset; `stack.sh` always sets it. Stub mode serves `http://localhost:5173`
unless `MYPAISA_WEB_ORIGIN` names another page, such as Playwright's preview
(`test_stub_mode_takes_another_page_for_playwright`).

### 6.2 What the local api uses to call Cognito

Most of the calls need no AWS credentials at all. `InitiateAuth`, `RespondToAuthChallenge` and `RevokeToken` are
Cognito's public calls, made with the public client id. Three things need IAM:

- reading the broker key at start-up;
- `AdminCreateUser`, `AdminGetUser` and `AdminSetUserPassword`, only when a claim is redeemed;
- the start-up check of who the api is running as.

So the local api gets a role of its own [S10]: **`mypaisa-dev-local-api`**, in `infra/modules/mypaisa/local_api_role.tf`.
It is made only where the `local` pool is. The role is built in code (`infra/modules/mypaisa/local_api_role.tf`; the cases in `scripts/infra_guard_check.py`: it trusts the developer role alone, carries no managed policy, and reaches only the laptop's pool and its key); live on dev
once the release applies it. The start-up check below and how the credentials reach the container are built in PR 2
(MA-417): `gateways/cognito.py`'s `CognitoAdmin.check_caller`, run as the app starts, and `scripts/local/stack.sh`'s
`cognito_credentials` (`backend/tests/unit/test_gateways_cognito.py`,
`test_a_caller_other_than_the_local_api_role_is_refused_before_any_admin_call`;
`backend/tests/local/test_local_auth_modes.py`, `test_cognito_mode_refuses_to_start_as_any_caller_but_the_local_api_role`;
`backend/tests/local/test_stack_refusals.py`,
`test_ma417_up_cognito_hands_the_api_the_local_roles_credentials_and_no_profile`). The role itself is live once the
release applies it, and Cognito mode refuses to start until the laptop pool's ids are written in
`scripts/local/config.py`.

- **Trust:** the developer role, `mypaisa-dev-developer`, with no MFA condition of its own: role-chained credentials
  carry none, and the developer role's MFA covers it.
- **Allows:** `cognito-idp:AdminCreateUser`, `AdminGetUser` and `AdminSetUserPassword` on the `mypaisa-local-users`
  pool's ARN, and `ssm:GetParameter` on `/mypaisa-agent/dev/auth/local_broker_key`. Nothing else: no DynamoDB, no S3,
  and no other pool. The pool is named by its ARN, since the role is in the same root. The review suggested
  `aws:ResourceTag/env=dev` instead; whether Cognito's admin calls honour that condition is not confirmed (section 15).
- **Carries** dev's permissions boundary, as every role dev's stack makes does.
- **The start-up check:** `sts:GetCallerIdentity` must return `arn:aws:sts::<account>:assumed-role/mypaisa-dev-local-api/*`.
  Anything else, root included, and the api refuses to start in Cognito mode.

**How the credentials reach the container.** `stack.sh up --owner` (or `--cognito`) runs this on the owner's own
terminal:

```
aws configure export-credentials --profile mypaisa-local-api --format env-no-export
```

That prompts once for his MFA code, through `mypaisa-dev`'s `mfa_serial`. The three values go into the api
container's environment only, and are never shown. MyPaisa writes them nowhere, but the AWS CLI caches assumed-role
credentials from `aws configure export-credentials` in `~/.aws/cli/cache` for up to their hour. Role chaining caps
them at one hour.
The key is read once at start-up and held in memory, and an ordinary sign-in needs no IAM, so expiry only touches a
claim being redeemed. That claim then answers "dev's credentials have expired: run `stack.sh auth`", which restarts
the api with fresh ones. Agents never get here: both flags are owner-only.

**Live mode past the hour (MA-449).** Live mode (MA-448) builds the app again on every reload, and the start reads the
key and checks the caller, so a reload after the hour would stop the api. In live mode and Cognito mode alone, a start
whose one fault is expired credentials starts with sign-in waiting (`scripts/local/app.py`, `start_or_wait`): the key
is not read, so a new sign-in or a claim answers that sign-in is unavailable, while a member already signed in keeps
working, since the session lives in the laptop's table. The caller is still checked before any admin call
(`CognitoAdmin.ensure_user`), so expired credentials can make none. Every other refusal stops the start as before (the
wrong role, no admin calls), and outside live mode expired credentials still do
(`backend/tests/local/test_live_credentials.py`). `stack.sh auth` restarts a live api live.

**Why not dev's pool (OQ-1, settled):** the role would then be scoped to `mypaisa-dev-users` and dev's broker key, and
the laptop could mint a Cognito sign-in for any person in dev's pool. That is why the laptop has a pool of its own.

### 6.3 Origin and relying party on the laptop

| Option (OQ-3) | Origin | Passkey RP id | Cookies | Google's authorised origins |
| --- | --- | --- | --- | --- |
| **Picked** [S9] (Arun, 13 Dec 2026) | `https://local.dashboard-dev.mypaisapp.com`, no port: Vite serves it on 443 over HTTPS, with a mkcert certificate; `/etc/hosts` points the name at 127.0.0.1 | `local.dashboard-dev.mypaisapp.com` | `__Host-` and `Secure`, as on dev | that origin, written with no port |
| localhost (not picked) | `http://localhost:5173` | `localhost` | `mp_session` without `Secure` (Safari drops `Secure` cookies on `http://localhost`) | `http://localhost` and `http://localhost:5173` |
| none (not picked) | `http://localhost:5173` | no passkeys on the laptop | as above | as above |

The picked host keeps the laptop's cookies and passkeys the same shape as dev's, and apart from them. A passkey
made there is offered only on that host, never on `dashboard-dev`. Stub mode stays on `http://localhost:5173`, because
agents cannot install a certificate. Settings allow plain-HTTP cookies only when `environment == "local"`.
`vite.config.ts` turns HTTPS on only when `MYPAISA_DEV_HOST` and the certificate paths are set (owner-only; outside
the repo, in `~/.config/mypaisa/certs/`).

### 6.4 Stub mode, and why it can never reach the owner's database, a build or AWS

`scripts/local/app.py` mounts `POST /v1/auth/local` only when every one of these holds, and otherwise refuses to start:

1. `MYPAISA_ENVIRONMENT == "local"`, and DynamoDB is at the compose service or a loopback endpoint.
2. **The seed marker:** the household's `HOUSEHOLD` item says `seeded_from: "household-v5"`. A missing field or
   `owner` refuses. The seed writes the field with each seed run, and an older household-v5 database is reseeded once
   (`stack.sh reset`, `up`, `seed`) [S9].
3. `MYPAISA_DB_VOLUME` is not the owner's volume, and `stack.sh up` has already refused while the owner's database is
   up (its existing `owner_up` check).
4. The container's environment has no AWS credentials and no Cognito settings. A stub-mode container that finds
   `AWS_ACCESS_KEY_ID`, `AWS_PROFILE` or `MYPAISA_COGNITO_POOL_ID` refuses to start.

The route writes a real `SESSION#` item, with `way: stub`, through the registry for a household-v5 member, and sets
the session cookie. From there on the real `CurrentMember` runs, with its status and epoch checks. The old
`Authorization: Bearer local.<id>` path and the `mp_local_session` cookie are deleted. All of it lives in
`scripts/local/`, never in `backend/src`, and the images' `.dockerignore` sends only `backend/src` to the builder
(lesson 62).

**As built (MA-417).** Built in `scripts/local/app.py`, `run.py` and `stack.sh`, proved by
`backend/tests/local/test_local_auth_modes.py` and `test_stack_refusals.py`. Where the code differs:

- Item 2: a household marked `owner`, or not marked at all, refuses the start; a table with no household yet starts,
  so `stack.sh up` then `stack.sh seed` still works on a fresh volume, and its stub sign-in answers no member until
  the seed has marked it. The route reads the marker again on every sign-in, so a marker that changes after the start
  closes it (`test_planted_1_a_marker_that_changes_after_start_closes_the_stub`,
  `test_a_fresh_table_starts_but_signs_no_member_in_until_the_seed_marks_it`).
- Item 4: `stack.sh up` and `run.py` refuse stub mode beside any AWS credential, named and never shown; `Settings`
  refuses it beside any Cognito setting (`test_stub_mode_refuses_to_start_beside_an_aws_credential`,
  `test_stub_mode_refuses_any_cognito_setting`, `test_ma417_stub_up_refuses_beside_an_aws_credential_and_never_shows_it`).
- The stub session writes no audit row (`test_a_stub_sign_in_writes_no_audit_row`); signing it out clears the cookie
  and leaves the item to expire (section 3.6).
- `Authorization: Bearer local.<id>` is a 401 on every real route in both modes. The chat's stand-ins of MA-198
  (`owner_arun`, `member_asha`, `viewer_guest`, no member of any household) keep a `local.<id>` token, sent as
  `Authorization: Bearer` or the `mp_local_chat` cookie, for the stand-in chat api and stream alone, in stub mode
  alone, refused on a table not marked household-v5 (`test_a_chat_stand_in_gets_its_chat_token_and_no_session`,
  `test_in_stub_mode_no_stub_token_reads_home`). `mp_local_session` is gone.

### 6.5 The claim command (MA-416)

`scripts/local/stack.sh claim [--owner] <member-id> [--email <address>]` asks for the email address if it is not
given. It is owner-only and needs a terminal. It refuses:

- unless the matching database is the one up (`--owner` needs the owner's database up, and the plain form needs
  household-v5's);
- unless the stack is in Cognito mode.

It calls `scripts/seed.sh claim local <member-id>`. The seed's existing guards hold: loopback for `local`, and only
`mypaisa-dev-core` for `dev`. The seed writes the claim as the system with its audit row, applies the owner-first rule,
and prints the link with the stack's web origin. For dev, the same is `scripts/seed.sh claim dev <member-id>`, run by
the owner with his `mypaisa-dev` profile. Writing into dev only through the seed or the app is what
`aws-changes.md` allows.

**As built (MA-416).** Built: `scripts/local/stack.sh claim`, `scripts/seed.sh claim` and
`backend/src/mypaisa_agent/seed/claim.py` (`backend/tests/local/test_stack_refusals.py`,
`backend/tests/unit/test_seed_claim.py`). It is the owner's alone: refused under Claude Code and its agents
(`CLAUDECODE` or `CLAUDE_CODE_ENTRYPOINT`) and from anything but an interactive terminal, in all three. The owner binds
himself first; a link lasts 30 minutes, is used once, is kept only as its hash, and is printed once, never with the
address. `--owner` refuses unless the owner's database is up, and the plain form refuses while it is.

### 6.6 The five planted tests [S9]

| # | Proves | Where |
| --- | --- | --- |
| 1 | Stub mode on a table without household-v5's marker, or marked `owner`, refuses to start, and `POST /v1/auth/local` cannot answer 200 | `backend/tests/local/test_local_auth_modes.py` |
| 2 | Cognito mode: `POST /v1/auth/local` is 404, and `Authorization: Bearer local.akash` is 401 | the same file |
| 3 | Dev's smoke: `POST https://dashboard-dev.mypaisapp.com/v1/auth/local` is 404 | `scripts/smoke.py` and its selftest (MA-268) |
| 4 | No web build carries the stub: `scripts/web_gates.sh` fails on `/v1/auth/local`, `mp_local_session`, `StubSession` or `mp.session`. It counts with `grep -c` after reading a known string, and a planted file proves it bites (lesson 49) | `scripts/web_gates.sh`, `scripts/web_gates_selftest.sh` |
| 5 | Deployed settings refuse the stub: `Settings(environment="dev", session_cookie_secure=False)` raises; no route `create_app()` builds is `/v1/auth/local`, in any environment; the local app refuses `MYPAISA_LOCAL_AUTH=stub` unless `environment == "local"` | `backend/tests/unit/test_settings.py`, `backend/tests/api/test_no_stub_route.py` |

### 6.7 `pnpm dev`, the stub source, and the gates

- **`pnpm dev`** is the app. Home and Assets read only the api. Sign-in is real in Cognito mode, or, in stub mode,
  done by Playwright's fixture calling `/v1/auth/local`.
- **Removed:**
  - the browser's stub session (`#lib/auth/session.ts`'s `StubSession`, replaced by the real session client);
  - MA-414's `#lib/local/session.ts` and `signInLocal`;
  - `?as=`, and `?stub=` as a sign-in switch;
  - the sign-in page's `?state=` review switches, whose states are proved in Vitest and drawn on boards instead;
  - `source-mode.ts` and `VITE_WEALTH_SOURCE` for Home and Assets;
  - `pnpm dev:stub` and `pnpm dev:api`;
  - `wealthSourceGuard` in `vite.config.ts`, replaced by planted test 4 (OQ-8).
- **Kept:**
  - The stub's data for pages with no backend yet (Debts, Budget, Projection and the rest) through
    `wealth-composite.ts`, until each page's own backend story moves it.
  - `pnpm dev:local`, which overlays the owner's figures on those stub pages only, with its canary.
  - The golden parity tests (`golden-home`, `golden-assets`) until the owner retires them: a check is retired only by
    his word (lesson 41; OQ-6).
- **Home's five cards the api does not compose yet** (`due`, `cash-flow`, `moved`, `saving`, `invested-owed`) and
  Assets' Portfolio card: hidden until their backend lands, rather than stub figures beside real ones (OQ-6). Since MA-477
  Home's five are on no page: the story that lands one adds it to the new Home.
- **Playwright** (`web/e2e`, MA-304) runs against `stack.sh up` (stub mode) and `pnpm preview`. Its fixture signs in
  through `/v1/auth/local`. The QA flow in `.claude/rules/testing.md` already starts `stack.sh up`, never `--owner`.
- **The backend's tests** use fakes for every new port (`tests/fakes.py`), botocore's Stubber for the Cognito and SSM
  gateways, an RSA key pair made in the test for Google's tokens, and a software authenticator for WebAuthn. No test
  reaches AWS or Google.

**As built (PR 2).** Planted tests 1, 2, 4 and 5 are built in the files the table in section 6.6 names; planted test 3,
dev's smoke finding `/v1/auth/local` 404 (`scripts/smoke.py`), is built in code for dev alone (PR 3: MA-266, MA-144, MA-73, MA-268); live on dev once the release applies it. The backend's tests are built as the last bullet says. Planted test 4 also
counts `auth/local`, MA-198's older string (lesson 22). Every web bullet of this section is built (MA-417, MA-185): the
removals (`web/src/lib/auth/session.test.ts`, "the stub has left the normal path"; `guard.test.ts`, "no address switch
lets a page in any more"); what is kept; Home's five cards hidden by `hideWaiting` in `wealth-composite.ts`
(`wealth-composite.test.ts`), while Assets hides nothing: it reads only the api and has no Portfolio card (Arun,
14 Dec 2026, round 2: "Nothing to hide"); and Playwright's sign-in (`web/e2e/fixtures/test.ts`). The preview serves
`http://localhost:4173` and the fixture sends that `Origin`, so e2e and QA start the stack with
`MYPAISA_WEB_ORIGIN=http://localhost:4173 scripts/local/stack.sh up`, with no AWS credential set
(`.claude/rules/testing.md`).

## 7. AWS dev: what has to exist, in order

0. **The bootstrap apply, before any dev apply** (section 10, step B; MA-415, OQ-14): `mypaisa-owner` with MFA, the
   agents' read-only role and `mypaisa-admin`; and, from the round-2 re-apply for MA-109's review, built and applied on
   13 Dec 2026, `ci-dev-deploy` denied `ecr:PutImage` again and `mypaisa-ci-image` trusting `main`'s branch and the `dev` environment, which allows only `main`. Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`.
   Root's retirement is in progress, not done (`infra/README.md`, "The first time"): until step 0, `agent-toolkit` holds root's keys and agents and the AWS MCP act as root; until step 7, root's keys stay on the laptop. The owner also makes the Google client (MA-143, section 10, step C). OQ-14's "before PR 1's applies" means the applies made
   from the laptop: PR #214 merges without waiting for steps 3 to 7, CI applies dev, and root is retired afterwards
   (Arun, 13 Dec 2026: "Merge, don't wait").
1. **PR 1 merges.** CI's Images job pushes `lambda-<sha>`. The release's dev job:
   - tags the image `live-dev-<sha>` as `mypaisa-ci-image` (what IAM enforces is wider: any step of that job can assume it (Planned: MA-421; threat model F-N));
   - applies `dev-secrets`, which makes the two broker-key placeholders;
   - applies `dev` with `-var lambda_image_digest`: the two pools, their web clients, the two auth functions and their
     `live` aliases, the local api role, the table's TTL, and no probe;
   - publishes and moves the aliases;
   - runs the smoke.

   The trigger fails closed until the keys are put.
2. **The owner puts the two broker keys by hand** (section 10, step D).
3. **PR 2 merges.** The laptop signs in for real. Nothing new on AWS.
4. **PR 3: dev serves the web app.**
   - **The api Lambda** `mypaisa-dev-api` (MA-266), on the `lambda` image with
     `image_config.command = ["mypaisa_agent.handlers.api.handler"]` (Mangum over `create_app()`); arm64, 1024 MB,
     29 s, with the dev boundary.
     - Its role: on `mypaisa-dev-core` only, `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`, `Query`,
       `ConditionCheckItem` and `TransactWriteItems`, with no `Scan`; `AdminCreateUser`, `AdminGetUser` and
       `AdminSetUserPassword` on `mypaisa-dev-users`; `ssm:GetParameter` on `/mypaisa-agent/dev/auth/broker_key`.
     - Its environment: `MYPAISA_ENVIRONMENT=dev`, `MYPAISA_WEB_ORIGIN=https://dashboard-dev.mypaisapp.com`,
       `MYPAISA_PASSKEY_RP_ID=dashboard-dev.mypaisapp.com`, `MYPAISA_GOOGLE_WEB_CLIENT_ID`, `MYPAISA_COGNITO_POOL_ID`,
       `MYPAISA_COGNITO_WEB_CLIENT_ID` and `MYPAISA_BROKER_KEY_PARAM`. None is a secret.
   - **API Gateway REST API** `mypaisa-dev-api` (MA-144; a REST API, because only REST APIs stream, MA-229):
     - two resources, `v1/auth/{proxy+}` and `{proxy+}`, each with `ANY` through a Lambda proxy integration to the
       api, so the sign-in routes can be throttled apart;
     - the `dev` stage, writing its access log to `mypaisa-dev-api-access`, which already exists;
     - method throttling in the stage settings: `v1/auth/{proxy+}` at 5 requests a second with a burst of 10, and
       everything else at 20 with a burst of 40 (OQ-13);
     - the regional custom domain `api-dev.mypaisapp.com` and its Route 53 alias, with the execute-api endpoint turned
       off;
     - `api_id` passed to the module, so the api's 5xx and latency alarms and widgets appear (MA-30's note).
   - **CloudFront for `dashboard-dev.mypaisapp.com`** (MA-73):
     - The site bucket is an origin through an origin access control, and the bucket policy admits that distribution
       alone (TLS-only stays). `api-dev.mypaisapp.com` is an HTTPS origin.
     - `/v1/*` goes to the api with the **CachingDisabled** cache policy, the AllViewerExceptHostHeader origin
       request policy and every method. The api also sets `Cache-Control: no-store` on every `/v1` response, and the
       smoke checks it. A cached response with a `Set-Cookie` would hand one member's session to another.
     - The default `*` behaviour goes to S3, with a viewer-request CloudFront Function that sends extension-less paths
       to `/index.html` and leaves `/.well-known/` and real files alone (MA-229).
     - The response headers policy [S8] sends HSTS (two years), `Content-Security-Policy: frame-ancestors 'none'`
       (a meta tag cannot carry it), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
       `Cross-Origin-Opener-Policy: same-origin` (settled by MA-73, 15 Dec 2026: Google's popup went with MA-426,
       which opens none; `same-origin-allow-popups` was kept only for it, and Apple's JS, when MA-419 brings it,
       is checked against `same-origin` then), and a
       `Permissions-Policy` that keeps `publickey-credentials-get=(self)` and `publickey-credentials-create=(self)`.
     - Price class 100; the `dashboard-dev` A and AAAA aliases.
   - **The certificate.** CloudFront and the regional domain both use the account's ACM certificate in us-east-1.
     Whether it covers `*.mypaisapp.com` is not known yet, so the infra lane looks it up with a `data` source by that
     name, and the plan fails closed if it is absent. Then a certificate of MyPaisa's own for `dashboard-dev` and
     `api-dev` needs DNS validation records in the tracker's zone, which the owner is asked about first (OQ-18).
     As built (PR 3): the zone and the certificate are `data` sources, looked up and never created or changed; the
     certificate by its name, `mypaisapp.com`, which carries `*.mypaisapp.com` as its second name; no certificate of
     MyPaisa's own is made.
   - **The release's Dev app step:** `pnpm build`; `aws s3 sync` to `mypaisa-dev-site` with cache headers by file
     (`index.html` no-cache, hashed assets immutable, the association file as `application/json`); invalidate `/` and
     `/index.html`.
   - **The smoke** (MA-268; against `dashboard_url`, through CloudFront, and `api_url`; read-only HTTP calls, and
     prod keeps its read-only AWS checks):
     - `/v1/health` answers;
     - a `/v1` route with no session answers 401 with `no-store`;
     - `/v1/auth/local` answers 404, and `/docs` answers 404;
     - the security headers are present;
     - `InitiateAuth` for a username that does not exist answers with a challenge (the fake one), so Define and Create
       ran;
     - a wrong answer is refused, so Verify ran;
     - the association file is served as `application/json`.

   **As built (PR 3, 15 Dec 2026).** Step 4 is built in code for dev alone (PR 3: MA-266, MA-144, MA-73, MA-268); live on dev once the release applies it, in the files "What PR 3 builds" names at
   the top of this document. Every new resource is made only when the module's `web_hosting` is true, and only
   `infra/dev/main.tf` sets it. Where the build differs from the list above:
   - the role has no `TransactWriteItems`, which is no IAM action: a transaction is authorised as its parts,
     `ConditionCheckItem`, `PutItem`, `UpdateItem` and `DeleteItem`;
   - the REST API has three proxy resources, not two: `v1/auth/{proxy+}`, `v1/{proxy+}` and `{proxy+}`. A static
     resource's siblings are not matched by a greedy proxy above it, so `/v1/health` needs `v1/{proxy+}`;
   - the sign-in routes have no throttle of their own (MA-428): on dev the sign-in routes share the stage's throttle, 20 a second with a burst of 40, until MA-430 gives them their own 5 a second with a burst of 10 again (Arun, 15 Dec 2026: "Yes remove throttle, I want dev up"). API Gateway refused their method setting
     twice, as `v1/auth/{proxy+}/ANY` and as `~1v1~1auth~1{proxy+}/ANY` (`Invalid method setting path`; release runs
     49537102467 and 49548742806). MA-430 brings it back in a form API Gateway accepts, proved on dev;
   - the module's `api_id` is gone: the api's 5xx and latency alarms and widgets stand wherever `web_hosting` makes
     the REST API, on its metrics (`5XXError`, `Latency`, by `ApiName` and `Stage`);
   - API Gateway's logging role, `mypaisa-dev-api-gateway-logs`, is named in the account's API Gateway settings and
     made by dev's root alone (`owns_account_observability`); it carries AWS's `AmazonAPIGatewayPushToCloudWatchLogs` and nothing else (API Gateway's UpdateAccount refused a narrower inline policy on dev's first release, MA-428); that policy lets it create and write any log group and read and filter log events in the account; it is trusted by API Gateway alone, dev's boundary keeps it out of every prod log group, and with execution logs off API Gateway writes with it only `mypaisa-dev-api-access`. The setting is
     one per account and region, so prod's hosting (MA-418) needs its own answer;
   - the response headers policy is on `/v1/*` too; HSTS lasts two years without `includeSubDomains`; the
     `Permissions-Policy` also turns off camera, microphone, geolocation, payment and usb;
   - the certificate is looked up by its name, `mypaisapp.com`, which carries `*.mypaisapp.com` as its second name;
     the plan fails closed if none is issued, and no certificate of MyPaisa's own is made (OQ-18 not needed);
   - the release does not build the web app, as the step's bullet has it (`pnpm build` in the Dev app step): CI's Web job builds the web app afresh on each push to `main` (`--frozen-lockfile`; `web_gates.sh --check-stub` and `--check-csp` and `release.py web-check` on that build) and uploads it as the `web-build` artifact; the release's `web` job fetches that artifact (`release.py web-fetch`), checks it again, and the dev job publishes those exact bytes before the smoke; nothing in `release.yml` installs or builds code.
     CI's Web job runs only on a push to `main`, holds `contents: read` and no role, and keeps the artifact 14 days,
     hidden files included; the release's `web` job holds `contents: read` and `actions: read` only, no environment,
     secret or `id-token`, takes the artifact of the same CI run the lambda digest comes from (for a run by hand, the
     newest passing CI run of a push of that commit to `main`), refuses anything but exactly one live artifact of
     that commit and run, and unpacks it with every path checked. CodeQL's cache-poisoning rule moved the build out:
     a privileged workflow must not run a package manager on the commit. A run by hand whose artifact has expired
     stops and says to rerun CI's Web job on it. The smoke reads the web app the dev job published. A failed smoke rolls back the Lambda aliases and leaves the new web app (its rollback:
     MA-418). The smoke runs `--up-to-phase 1` on dev and `0` on prod;
   - the api Lambda's alias `live` is made as the auth functions' are, so the release's publish moves it.
5. **Data on dev:** `scripts/seed.sh dev` (MA-401, on the owner's word), then `scripts/seed.sh claim dev <member>` for
   each person.
6. iOS later (MA-168): `api-dev.mypaisapp.com` directly, with an iOS app client and bearer tokens.

## 8. The web

### 8.1 Files

| Change | Files |
| --- | --- |
| New | `#lib/auth/client.ts` (config, nonce, Google, passkey, claim peek, sign-out, over the typed client); `#lib/auth/google.ts` (since MA-426: makes the `state`, writes the `sessionStorage` entry, sends the browser to Google, and hands the returned token over in memory, taken once; MA-185's Google Identity Services loader is superseded); `src/routes/auth/google/+page.svelte` (MA-426: Google's return. Since MA-435, `web/src/app.html` paints the hand-off's curtain and a first-party head script, `web/static/curtain.js`, runs before the route's first act; curtain.js reads only `location.pathname` (held by the `curtain.test.ts` cases that give it a `location` which throws on any other key); then the route clears the fragment with `history.replaceState` before anything else of its own.); `#lib/auth/passkey.ts` (`@simplewebauthn/browser`); `src/routes/claim/+page.svelte` (reads `#t=`, clears it from the address bar); `components/auth/ClaimPage.svelte` |
| Changed | `#lib/auth/session.ts` (the real session: `GET /v1/members`, and the passkey offer flag); `#lib/auth/guard.ts` (a 401 sends to `/sign-in`); `#lib/auth/signout.ts` (calls the api, then clears the cache, the outboxes and, since MA-502, what the search looked at lately); `components/auth/SignInPage.svelte`, `Door.svelte`, `Ways.svelte`, `Notice.svelte`, `PasskeyOffer.svelte`, `door.ts` (states from api codes, no switches); `components/shell/AppShell.svelte` (no local sign-in, and the signed-in member from the api); `#lib/api/client.ts` (a middleware: 401 `session_ended` clears and goes to sign-in with the ended state; 403 `paused` goes to the paused state); `#lib/api/wealth-api.ts` and `wealth-composite.ts` (Home and Assets from the api only); `vite.config.ts` (the CSP, the HTTPS dev host, no `wealthSourceGuard`); `src/service-worker.ts` (never caches a cross-origin request); `package.json` and `pnpm-lock.yaml`; `api-types.d.ts` (made again); `test-ids.ts` with `ios/MyPaisaCore/Testing/TestIDs.swift` (the ios gate holds the two equal); `web/e2e/fixtures` (stub-mode sign-in) |
| Deleted | `#lib/local/session.ts` and its test; `#lib/api/source-mode.ts`; the stub sign-in in `session.ts`; the `dev:stub` and `dev:api` scripts |

### 8.2 The session in the app

The member's session is TanStack Query's `members` query (`GET /v1/members`). Success means signed in; a 401 means
signed out. There is no refresh: the session is the api's. Every fetch is `credentials: "same-origin"`. On
`session_ended` from any call, the client:

- clears the query cache, the correction outbox, the chat outbox and what the search looked at lately (MA-502);
- goes to `/sign-in` with the ended state.

On `paused`, it goes to the paused page.

### 8.3 The states (MA-185's picked door 1b; MA-331's list)

| State | Comes from | Drawn? |
| --- | --- | --- |
| Ready | load | yes |
| Waiting | a request in flight | yes |
| Offline | `navigator.onLine` false, or a fetch `TypeError` | yes |
| No answer | 503 `sign_in_unavailable`, or a timeout | yes |
| Isn't linked | 401 `not_linked` from Google | yes |
| Paused | 403 `paused` | yes |
| A passkey this device does not hold | 401 `not_linked` from a passkey | **no** (MA-185 `undrawn`) |
| A session that ends while the app is open | 401 `session_ended` | **no** (MA-185 `undrawn`) |
| Cancelled (Google's page cancelled, back through `/auth/google` with `#error=`, MA-426; or a WebAuthn `NotAllowedError`) | the browser | back to Ready with no message, as MA-331 asks for a cancel |
| Claim: "Sign in as <member name>" with Google | `claims/peek` | **no**: the join page draws an invite, not a claim |
| Claim used or expired | 410 | the used page is drawn; expired is a board note (MA-185 `undrawn`) |
| This Google account already belongs to another member | 409 `already_linked` | **no** |
| Apple's button | until MA-162 | OQ-4 |

Plan-sync's rule 2 and MA-185's `undrawn` list mean these are drawn before MA-185 reaches In Review. The design lane
draws them, in MA-331's round or MA-185's own. The owner picks, and only then is the page built to them.

### 8.4 Google's button, the CSP and passkeys

- **Google's button** is MyPaisa's own, the passkey button's twin, as the picked boards draw it: a real `<button>`
  (`mp.signin.google` stays on it), outlined, about 50 px high with 14 px corners and the column's full width,
  Google's G in Google's colours, then "Sign in with Google" (or "Continue with Google" on a link). While busy it
  carries `aria-busy`; it is never `disabled`, only `aria-disabled`, as the passkey button is. A press fetches the
  nonce and goes to Google's sign-in page (§3.1 steps 2 and 3), with `login_hint` on a claim. Google comes back to
  `/auth/google` (step 4), a route built like `/sign-in` and `/claim`, with the same prerender and ssr settings.
- **The CSP** (SvelteKit's `csp.directives` in `vite.config.ts`) [S8] names no Google host: no source of Google's in
  `script-src`, `frame-src`, `connect-src` or `style-src`. As built: `script-src`, `connect-src` and `style-src` are
  `'self'` (with the build's script hashes, and `style-src 'unsafe-inline'` as before), and `frame-src 'none'`, since
  no page uses a frame; the web gate fails a built CSP that names `google` anywhere or any host in `style-src`. Going to Google's sign-in page is a top-level navigation,
  which the CSP does not govern, and Google's answer comes back in the fragment of our own address. Fonts stay
  self-hosted (MA-340); nothing on the page is loaded from Google.
- **What it replaced** (MA-426, 14 Dec 2026; Arun: "Our button, redirect"). MA-185 loaded Google Identity Services
  from `https://accounts.google.com/gsi/client` on `/sign-in` and `/claim`, drew Google's own button with it, in a
  popup, and let its script, frames, calls and style in through four CSP sources. That button could not take the
  board's shape (40 px, Google's colours, square corners, and at times a "Sign in as" line naming the account, on
  two lines). All of it is superseded and removed.
- **Passkeys:** `browserSupportsWebAuthn()` false hides the passkey button, with no error.
- **Sign out** stays where it is: at the sidebar's foot from 1024 px, and as More's last row below that (`mp.signout.sheet`,
  `mp.signout.confirm`). "Sign out everywhere" sits where MA-172's boards draw it; if the web's sheet does not draw
  it, the design lane adds it to the round.
- **New test ids:** `mp.signin.google`, `mp.signin.passkey`, `mp.signin.notice`, `mp.claim.view`, `mp.claim.google`,
  `mp.passkey.offer.add`, `mp.passkey.offer.later` and `mp.signout.everywhere`.

**As built (MA-185, MA-416, MA-172; 14 Dec 2026).** The files of 8.1 are built as listed, and the stub's are deleted.
Every state of 8.3 is drawn and picked (round 2, 14 Dec 2026: a1, a passkey this device does not hold, said in the
heading; b1, signed out while open, back to sign-in and then to the page; c1, the claim page; d, the account already
linked and the wrong account; e, a link expired, used or unknown; f, no Apple, and the join page at `/join#t=`; s1,
Sign out everywhere instead, under the sign-out sheet's buttons) and built in
`web/src/lib/components/auth/door.ts`, `ClaimPage.svelte` and `web/src/lib/components/shell/SignOutSheet.svelte`
(`door.test.ts`, `pages.test.ts`, `web/src/lib/auth/signout.test.ts`). 8.4's Google button and CSP were built by
MA-185 with Google Identity Services and are replaced by MA-426 (below); passkeys go through `@simplewebauthn/browser`
14.2.0 with the button hidden without WebAuthn (`passkey.test.ts`), and the service worker leaves every request to
another origin alone (`web/src/service-worker.ts`; `web/src/lib/sw/shell.test.ts`). The test ids are in
`web/src/lib/test-ids.ts`, with `mp.signout.everywhereConfirm` for the bigger question's button. Joining by invite
waits for MA-32: until then the join page's Continue with Google goes to `/sign-in`, where the Google button is.

**As built (MA-426, 14 Dec 2026).** 8.4's Google button and CSP are built as written: the button in
`web/src/lib/components/auth/Ways.svelte`, the redirect and the hand-over in `web/src/lib/auth/google.ts`, the return
in `web/src/routes/auth/google/+page.svelte`, and the CSP in `web/vite.config.ts`, which names no Google host
(`web/src/lib/auth/csp.test.ts`; the web gate's `style-src` check in `scripts/web_gates.sh` allows no host at all,
and `scripts/web_gates_selftest.sh` plants a foreign style host and expects the refusal). The Vitest cases are titled
`MA-426 AC<k>:`.

### 8.5 Taking the stub out safely, in one PR, in this order

1. The real session client and the stub-mode Playwright fixture.
2. Delete the stub session and MA-414's local session.
3. Home and Assets read only the api.
4. Delete `source-mode.ts` and `wealthSourceGuard`.
5. Planted test 4's canary, with its selftest. It lands in the same PR, so no build between steps 2 and 5 can carry
   the stub.

## 9. The Apple slot: exactly what is added later

Nothing here is redesigned. Each item below is an addition, built by MA-419 (Sign in with Apple in a browser) once the
Apple Developer membership exists (MA-162).

- **The owner (MA-162).**
  - Join the Apple Developer Program.
  - Make an App ID with Sign in with Apple.
  - Make a Services ID for the web app in dev, for example `com.mypaisapp.agent.dev.web`, with the domain
    `dashboard-dev.mypaisapp.com` and the return URL `https://dashboard-dev.mypaisapp.com/sign-in`. Apple JS's popup
    mode still needs a return URL.
  - Apple is believed to refuse `localhost` as a Services ID domain. Whether `local.dashboard-dev.mypaisapp.com` is
    accepted is checked when MA-162 lands (section 15).
- **The pool:** nothing. `custom:apple_sub` is defined now.
- **The trigger:** nothing. Verify already takes `provider: "apple"` and the `custom:apple_sub` anchor.
- **`identity/apple.py`:**
  - RS256 against `https://appleid.apple.com/auth/keys`;
  - `iss` is `https://appleid.apple.com`;
  - `aud` is the Services ID on the web, or the bundle id on iOS;
  - `iat` is no more than five minutes old, and `exp` is in the future;
  - `nonce` equals the SHA-256 hex of our nonce. The page passes the hashed nonce to Apple, as the native SDK does,
    so the web and the app check alike;
  - the email may be a relay address, and is never a key.
- **The api:** `POST /v1/auth/apple {id_token, claim?}` runs the same service method with `provider: apple`, and
  `IDENTITY#https://appleid.apple.com#<sub>`. An Apple-first person's username is `a_<hash>`. `GET /v1/auth/config`
  lists `"apple"` once the Services ID is set.
- **The web:** Apple's own JS button, first, as the board draws it. The CSP adds
  `script-src https://appleid.cdn-apple.com`, `frame-src https://appleid.apple.com` and
  `connect-src https://appleid.apple.com`.
- **Later stories:** linking Apple to a member who has Google (MA-77) adds a second `IDENTITY#` item to the same member,
  and the Cognito anchor stays Google's. Leaving (MA-172) revokes Apple's token with the existing `apple/siwa_key`.
- **The ids:** the Services ID and the bundle id are public, so they go in code (OQ-5, carried to Apple's Services ID and bundle id by section 9 of the agreed design). The existing
  `apple/services_id` SSM parameter stays, unused, until the owner retires it.

## 10. The owner's steps, in order

**A. Decide the open questions** (section 14). Done on 13 Dec 2026: every recommendation accepted. OQ-1, OQ-3, OQ-5
and OQ-14 shaped the steps below.

**B. Retire root from daily use** (MA-415, OQ-14; first, before any dev apply; bootstrap applied on 13 Dec 2026, root's
retirement in progress) [S10].

The procedure is `infra/README.md`, "Bootstrap after MA-415" and "The first time". It is not copied here, so the two
cannot drift. In short:

- No access key, for anyone. The one IAM user is `mypaisa-owner`, with MFA, and the CLI signs it in with
  `aws login` (AWS CLI 2.32 or later).
- The owner may assume the developer role, the agents' read-only role and `mypaisa-admin`, each with MFA. Their
  profiles in `~/.aws/config` are `mypaisa-dev` (`duration_seconds = 14400`), `agent-toolkit` (the read-only role,
  `mypaisa-dev-agent-readonly`, `duration_seconds = 14400`) and `mypaisa-admin` (`duration_seconds = 3600`), with
  `mypaisa-local-api` chained from `mypaisa-dev`.
- There is `mypaisa-admin`, the break-glass role (`AdministratorAccess`, MFA required, one hour, used only to apply
  `infra/bootstrap`, assumable by `mypaisa-owner` with MFA in the last hour, from its CLI sign-in on this laptop or its console session).
- Root's acts: the bootstrap applies (step 1) and proving the guard (step 2), the owner's password and MFA device in
  the IAM console (step 3), and deleting its own access keys (step 7); then no more. Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`.
  Root's retirement is in progress, not done (`infra/README.md`, "The first time"): until step 0, `agent-toolkit` holds root's keys and agents and the AWS MCP act as root; until step 7, root's keys stay on the laptop.

**C. Google Cloud: the dev web client** (MA-143).

1. In console.cloud.google.com, create the project "MyPaisa Dev". It needs no billing.
2. Under Google Auth Platform, Branding: app name "MyPaisa Dev", your support email, **no logo** (a logo starts
   Google's brand verification), authorised domain `mypaisapp.com`, and your developer contact.
3. Under Audience: user type **External**, publishing status **Testing**. Add the test users: your Google account, the
   two members' accounts, and any test account. Testing allows up to 100 test users. Sign-in that asks only for
   `openid`, `email` and `profile` needs no verification by Google.
4. Under Data access: `openid`, `email` and `profile` only.
5. Under Clients, Create client:
   - type **Web application**, name "MyPaisa dev web";
   - authorised JavaScript origins: `https://dashboard-dev.mypaisapp.com` and
     `https://local.dashboard-dev.mypaisapp.com`, each written with no port (OQ-3);
   - authorised redirect URIs: `https://local.dashboard-dev.mypaisapp.com/auth/google`, and
     `https://dashboard-dev.mypaisapp.com/auth/google` once the release applies PR 3 (MA-266, MA-73), each exactly
     as written.
     Google sends the ID token back only to an address listed here (MA-426, 14 Dec 2026: Arun, "Our button,
     redirect"). Until MA-426 this list was empty, as Google Identity Services' popup needed none; on a client made
     before then, add the address now, under Clients, the client, Authorised redirect URIs, and save. The
     authorised JavaScript origins stay as they are.
6. Copy the client id, which ends `.apps.googleusercontent.com`. **Ignore the client secret Google shows.** Copy it
   nowhere: MyPaisa uses none.
7. Give the id to the lead for the PR. It is public, so it goes in reviewed code and Terraform, not SSM (OQ-5).

8. Prod comes later (OQ-12): its own client, "MyPaisa web", whose only origin is `https://dashboard.mypaisapp.com`
   and whose only redirect URI is `https://dashboard.mypaisapp.com/auth/google` (MA-426). It never lists
   `localhost` [S7]. Its publishing status is In production, with basic scopes and no logo.

**D. The broker keys** (after PR 1's release has made the two parameters in `dev-secrets`). Each value is made on the
laptop and never shown:

```
KEY=$(openssl rand -base64 48) && aws ssm put-parameter --name /mypaisa-agent/dev/auth/broker_key \
  --type SecureString --value "$KEY" --overwrite --profile mypaisa-dev; unset KEY
KEY=$(openssl rand -base64 48) && aws ssm put-parameter --name /mypaisa-agent/dev/auth/local_broker_key \
  --type SecureString --value "$KEY" --overwrite --profile mypaisa-dev; unset KEY
```

Never put a value before the change that made its parameter (`aws-changes.md`). Rotating a key is the same command
again; every session already made lives on, because sessions are the api's own.

**E. The laptop's HTTPS host** (OQ-3; Planned with MA-417):

```
echo "127.0.0.1 local.dashboard-dev.mypaisapp.com" | sudo tee -a /etc/hosts
brew install mkcert nss && mkcert -install
mkdir -p ~/.config/mypaisa/certs && cd ~/.config/mypaisa/certs && mkcert local.dashboard-dev.mypaisapp.com
```

Then set `MYPAISA_DEV_HOST=local.dashboard-dev.mypaisapp.com` in your shell profile. mkcert's root key stays on this
laptop; never copy it anywhere.

**As built (MA-425, 14 Dec 2026).** macOS lets an ordinary process take a port under 1024 only on every address, never
on 127.0.0.1, so `pnpm dev` failed with `listen EACCES ... 127.0.0.1:443`. Vite now listens on `MYPAISA_DEV_PORT`
(8443 by default, 1024 to 65535) on the host's loopback address, with live reload pointed back through 443, and a pf
rule forwards 443 to it on lo0, so the address keeps no port and nothing else in this design changes. Load the rule
once, with your Mac password, and again after each restart of the Mac; it goes into Apple's own `com.apple/*` anchor
point, so the system's rules stay as they are:

```
echo "rdr pass on lo0 inet proto tcp from any to 127.0.0.1 port 443 -> 127.0.0.1 port 8443" | sudo pfctl -a com.apple/mypaisa -f - && sudo pfctl -E
```

**F. The first sign-ins on your own database** (after PR 2):

1. `scripts/local/stack.sh up --owner`. It asks for your MFA code once.
2. `stack.sh claim --owner <your member id>`. It asks for your Google address and prints the link. Open it, choose
   Continue with Google, and add a passkey when offered.
3. `stack.sh claim --owner <member id>` for each of the other two. Open each link in that person's own browser profile
   on this laptop. Each signs in with their own Google account, within 30 minutes.

**G. Dev** (after PR 3): `scripts/seed.sh dev` (MA-401, on your word), then `scripts/seed.sh claim dev <member id>` for
each person, and open each link on `https://dashboard-dev.mypaisapp.com`.

## 11. Stories and lanes

### 11.1 The stories

The estimates are build days. "Estimate now" is `docs/roadmap.json`'s figure on 13 Dec 2026, after the lead moved it;
"Suggested" is what this design first proposed.

| Story | What of it this design builds | Estimate now | Suggested |
| --- | --- | --- | --- |
| MA-143 | The dev Google web client; its id in code (owner) | 0.5 | 0.5 |
| MA-109 | The two pools, their clients, the broker trigger, the broker keys | 3 | 3 |
| MA-347 | The release passes the `lambda` digest to dev and moves the aliases; the probe goes | 1 | 1 |
| MA-393 | TTL on `expires_at`, in Terraform and on the laptop | 0.5 | 0.25 |
| MA-75 | `CurrentMember` from the api's session; Origin and JSON on every write route (the bearer half moves to MA-168) | 1.5 | 1.5 |
| MA-185 | The sign-in routes and services, Google and passkey, the web's sign-in, the stub out of the app, the drawn states | 4 | 4 |
| MA-172 | Sign out of this browser and everywhere, on the web (leaving stays) | 2 | 0.5 for this part |
| **MA-416** (N1) | "Each member of a seeded database is linked to their own Google account by a single-use claim link the owner makes": the claim item, the seed's `claim`, the `/claim` page, the email guard, the owner-first rule | 1.5 | 1.5 |
| **MA-417** (N2) | "On the laptop, sign-in has a stub mode for tests only and a Cognito mode for people, and the stub can never reach the owner's database, a build or AWS": the modes, the marker, the five planted tests | 2 | 1.5 |
| **MA-415** (N3) | "The laptop and its agents never use root: the owner's own identity with MFA, the agents' read-only role and the local api's narrow role" | 0.5 | 0.5 |
| MA-266 | The api Lambda's Mangum handler | 0 | 0.5 |
| MA-144 | The REST API, `api-dev`, its method throttling, and CloudFront's `/v1/*` | 1 | 1.5 |
| MA-73 | CloudFront and S3 for `dashboard-dev`, its headers, the release's site sync | 2 | 1.5 |
| MA-268 | The smoke's sign-in checks | 0 | 0.5 for this part |

The three new stories, N1, N2 and N3 in the first draft, are MA-416, MA-417 and MA-415, each with its Jira issue, PLAN
bullet, trace row and estimate (plan-sync, New work): MA-416 and MA-417 under phase 1's epic, and MA-415 under phase
0's. MA-414 (In Progress, merged as #213) is superseded by MA-417, and its code goes.

### 11.2 Three PRs, in lanes

**Wave 0: the lead writes the contract (0.5 day).** No lane starts before it is on the branch:

- `repositories/identity.py`, `domain/identity.py`;
- `domain/members.py` (`status`, `session_epoch`, the links), `domain/household.py` (`seeded_from`),
  `domain/audit.py` (the new actions and `via` values);
- `core/errors.py`, `core/config.py`;
- the empty `identity/`, `gateways/` and `handlers/` packages;
- `backend/pyproject.toml` (the two dependencies and the lint-imports contracts) and `backend/uv.lock`;
- `tests/unit/test_layer_contracts.py` (the three packages, each contract with its planted import);
- `tests/fakes.py` (a fake for every new port).

**PR 1: Cognito and its broker on dev** (MA-109, MA-347, MA-393, MA-415's Terraform). After the merge, the release applies
dev, and the owner puts the keys.

| Lane | Agent (effort) | Owns | Delivers | Done-check | Needs |
| --- | --- | --- | --- | --- | --- |
| 1 Broker | crew:backend (high) | `identity/broker.py`, `handlers/cognito.py`, `tests/unit/test_identity_broker.py`, `tests/unit/test_cognito_triggers.py`, `Dockerfile` (the comment only) | The three triggers in one handler, and the one MAC builder | A planted refusal for a wrong MAC, a wrong C, another pool, client or username, a wrong subject, the placeholder key, a short key, `userNotFound`, a malformed answer and a second answer; `handlers/cognito.py` imports no FastAPI (contract); its import takes under 300 ms (`python -X importtime`); ruff, pyright and the tests touched | wave 0 |
| 2 Infra | crew:infra (high) | `infra/modules/mypaisa/cognito.tf`, `auth_lambda.tf`, `local_api_role.tf`, `main.tf` (TTL), `variables.tf`, `outputs.tf`; `infra/dev/main.tf`, `infra/prod/main.tf` (no pools); `infra/modules/secrets/main.tf`, `variables.tf`; `infra/dev-secrets/main.tf`; `infra/bootstrap/roles.tf`, `outputs.tf`, `prod_guard.tf` (if a guard holder changes); `scripts/infra_guard_check.py`; `infra/README.md` | Sections 4.1, 4.2, 4.4 and 6.2, and N3's user and agent role | `scripts/infra_gates.sh`; `tf.sh dev plan`, `dev-secrets plan` and `bootstrap plan` to files, each read by the lead; simulator cases: the local api role cannot reach prod, DynamoDB or another pool; the trigger role reads only its key; the agent role reads no contents | wave 0 |
| 3 TTL on the laptop | crew:data | `scripts/local/aws.py`, `scripts/local/config.py`, `backend/tests/local/test_table_definition.py` | The local table's TTL equal to Terraform's | That test, and the local stack's tests | lane 2's TTL block |
| 4 Release | crew:cicd | `.github/workflows/release.yml`, `scripts/release.py` | The dev job reads the CI run's `image-digest-lambda` for this commit and passes it to dev's plan; prod passes none yet | `release.py selftest`; CI's workflow lint | wave 0 |
| 5 Records | crew:scribe | `ARCHITECTURE.md` (§4.1's keys, §4.5, §8.4, §13, §17.2, §17.3), `docs/security/threat-model.md`, `docs/security/standards-map.md` | Every row of section 1.3; the new entry points, trust boundaries and the broker key as an asset (lesson 66) | Lessons 2 and 17: searched in every record and phrasing; plan-sync on the owner's yes | wave 0 |

**PR 2: sign-in on the laptop** (MA-75, MA-185, the web part of MA-172, MA-416, MA-417). There are ten lanes in one wave, at
the cap; if the cap is tight, lanes 14 and 15 go first.

| Lane | Agent (effort) | Owns | Delivers | Done-check | Needs |
| --- | --- | --- | --- | --- | --- |
| 6 Data | crew:data | `registry/keys.py`, `registry/identity.py` (new), `registry/records.py` (member and household fields), `registry/uow.py` (items outside the partition), `tests/integration/test_identity_items.py`, `tests/integration/test_uow_identity.py` | Section 5.2's items; consume-once; the conditions | On DynamoDB Local: a second consume is false, an expired one is false, `attribute_not_exists` is refused, an old member reads `active`, and one transaction across partitions with the audit row | wave 0 |
| 7 Checks | crew:backend (high) | `identity/google.py`, `identity/webauthn.py`, `identity/secrets.py`, `tests/unit/test_identity_google.py`, `tests/unit/test_identity_webauthn.py` | The token and assertion checks | Refused: `alg: none`, HS256 signed with the public key, an unknown `kid`, a wrong `iss`, the iOS `aud` on the web, `exp` past, `iat` 301 s old or 31 s ahead, no `nonce`; for WebAuthn a wrong origin, a wrong RP, UV off, a falling count and a wrong challenge; a software authenticator's good pair passes | wave 0 |
| 8 Gateways | crew:backend | `gateways/cognito.py`, `gateways/ssm.py`, `gateways/google_keys.py`, `tests/unit/test_gateways_*.py` | The adapters, and the caller check | botocore Stubber: every call and its errors mapped (`NotAuthorizedException` refused, `UsernameExistsException` read back, throttling unavailable); the JWKS cache and its refetch on an unknown `kid`; a caller other than the local api role refused; no network | wave 0 |
| 9 Authorizer | crew:backend (high) | `services/sessions.py`, `api/deps.py`, `api/cookies.py`, `api/origin.py`, `tests/unit/test_session_gate.py`, `tests/api/test_current_member.py`, `tests/api/test_origin_walker.py` | Section 3.5 and section 5.4 | Each refusal; the epoch to the second; idle and absolute expiry; the touch once an hour; the route walker over every write route; `no-store` on every `/v1` response | wave 0 |
| 10 Sign-in | crew:backend (high) | `services/auth.py`, `services/records.py` (the identity writes), `api/routers/auth.py`, `api/schemas/auth.py`, `api/container.py`, `api/app.py`, `api/problems.py`, `backend/openapi.json`, `tests/unit/test_sign_in_service.py`, `tests/unit/test_write_service_identity.py`, `tests/api/test_auth_routes.py`, `tests/api/test_no_stub_route.py` | Sections 3.1 to 3.4, 3.6, 3.7 and 5.1; `/docs` only on local | Every flow on fakes; each claim condition; no audit row holds the token, nonce, email, sub or key (a test searches every row's JSON); `openapi.json` made again; planted test 5's route half | wave 0, and lane 9's `origin.install` name |
| 11 Laptop | crew:backend | `scripts/local/app.py`, `run.py`, `compose.yaml`, `stack.sh`, `README.md`, `config.py` (the local pool's public ids); `backend/src/mypaisa_agent/seed/claim.py`, `seed/cli.py`, `seed/run.py` (`seeded_from`), `seed/wiring.py`; `scripts/seed.sh`; `tests/local/test_local_auth_modes.py`, `test_stack_refusals.py`, `test_local_home.py`; `tests/unit/test_seed_claim.py`, `tests/unit/test_settings.py` | Sections 6.1 to 6.6 | Planted tests 1, 2 and 5's settings half; stack.sh's refusals with a fake `docker`; owner-first; `claim` refused under `CLAUDECODE` and with no terminal | wave 0 |
| 12 Web | crew:frontend | Section 8.1's files, the iOS `TestIDs.swift` line included | Section 8 | `scripts/web_gates.sh` (the build, the CSP, Vitest at 90%, two clocks); the session client, the door's states, the claim page clearing its fragment, GIS (mocked) and passkeys (mocked) in Vitest; types made again from lane 10's `openapi.json` at the join | wave 0; lane 14's picks before MA-185 reaches In Review |
| 13 Canary | crew:cicd | `scripts/web_gates.sh`, `scripts/web_gates_selftest.sh` | Planted test 4 | The selftest plants each string and the gate fails; a clean build passes | none |
| 14 Design | crew:designer | `docs/design/app-v1/Web v4 · Login, invite and responsive.dc.html`, `Web v4 · Shell and chat.dc.html`, `docs/design/reviews/MA-185/` | The undrawn states of section 8.3, the claim page, Apple's place (OQ-4), sign out everywhere if not drawn | The lead publishes the round as a private Artifact and the owner picks (`/design-first`) | none |
| 15 Records | crew:scribe | `backend/CLAUDE.md`, `web/CLAUDE.md`, `.claude/rules/testing.md`, `docs/qa/README.md` | `CurrentMember` answered by the session; the three packages and their contracts; no stub path; the modes; QA in stub mode | Lesson 2: every phrasing searched | none |

**PR 3: sign-in on AWS dev** (MA-266, MA-144, MA-73, MA-268).

| Lane | Agent (effort) | Owns | Delivers | Done-check | Needs |
| --- | --- | --- | --- | --- | --- |
| 16 Hosting | crew:infra (high) | `infra/modules/mypaisa/api.tf`, `site.tf`, `dns.tf`, `variables.tf`, `outputs.tf`; `infra/dev/main.tf`; `scripts/infra_guard_check.py`; `infra/README.md` | Section 7, step 4 | `infra_gates.sh`; `tf.sh dev plan` read by the lead; the certificate lookup fails closed; simulator: the api role has no `Scan` and no prod | PR 2 merged |
| 17 Handler | crew:backend | `handlers/api.py`, `tests/unit/test_api_handler.py` | Mangum over `create_app()` | A REST API (v1) proxy event in, a response out; cookies passed through | PR 2 |
| 18 Release and smoke | crew:cicd | `.github/workflows/release.yml`, `scripts/smoke.py` | The site build, its sync and the invalidation; the api digest; the smoke checks of section 7 | `smoke.py selftest` on canned answers; workflow lint | PR 2 |

### 11.3 Files more than one lane would touch

| File | Held by |
| --- | --- |
| `backend/pyproject.toml`, `backend/uv.lock` | the lead, in wave 0; frozen after |
| `backend/tests/fakes.py` | the lead in wave 0, then lane 10 alone |
| `backend/openapi.json` | lane 10; lane 12 runs `pnpm api:types` at the join |
| `web/pnpm-lock.yaml`, `web/src/lib/test-ids.ts`, `ios/MyPaisaCore/Testing/TestIDs.swift` | lane 12 |
| `infra/modules/mypaisa/variables.tf`, `outputs.tf`, `infra/dev/main.tf` | lane 2 in PR 1, lane 16 in PR 3 |
| `scripts/local/config.py` | lane 3 in PR 1, lane 11 in PR 2 |
| `ARCHITECTURE.md` | lane 5 in PR 1, lane 15 in PR 2 if anything is left |
| `docs/trace.json`, `docs/roadmap.json`, `docs/confluence.json`, `docs/jira-sync.json` | the lead |

### 11.4 The gates

Each lane runs its own fast checks on its own files. At each join the lead runs:

- `scripts/backend_gates.sh`, `scripts/web_gates.sh` and `scripts/infra_gates.sh`;
- `scripts/ios_gates.sh`, because lane 12 touches `TestIDs.swift` and `web/src/lib/**`, and the ios gate holds the
  test ids equal;
- `scripts/review_regress.py` for any story with a ledger.

Plan-sync and the security scan run on the owner's yes, in the one question. This work changes auth and IAM, so
`claude-security:scan` on the branch diff is offered there too.

## 12. Risks, and what is costly to undo

| Risk | Why it is costly | Held by |
| --- | --- | --- |
| **The pools' custom attributes and the username scheme** | Attributes cannot be changed or removed, and a new pool or scheme strands every link | Both written once (section 4.1); `prevent_destroy` and deletion protection on the pools, dev included; lane 2 at high effort and reviewed |
| **The passkeys' RP ids** (`dashboard-dev.mypaisapp.com`, `local.dashboard-dev.mypaisapp.com`) | A changed RP id strands every passkey made under it | Fixed in settings and in Terraform; a test holds them equal to ARCHITECTURE's; settled before anyone registers (MA-109's note) |
| **IAM**: the local api role, the trigger roles, the agent role, root's retirement, the api role | A wide grant lets the laptop or an agent act on dev or prod | Scoped by ARN; the dev boundary; `infra_guard_check.py` cases; the owner applies bootstrap himself |
| **The broker key**, the one new secret | Whoever holds K can mint Cognito sign-ins for that pool | SecureString, write-only placeholder, put by hand; the trigger fails closed on the placeholder; never logged (a log-scan test); one key per pool (OQ-1) |
| **`/v1/*` through CloudFront** | A cached response carrying `Set-Cookie` would sign one member in as another | CachingDisabled; `no-store` from the api; the smoke checks both |
| **The stub's walls** | A stub reaching the owner's figures, a build or AWS | Section 6.4's four refusals and the five planted tests |
| **The first release that ships a Lambda** (MA-347) | A broken trigger stops every sign-in | The pool points at `live`; the release rolls the aliases back on a failed smoke; dev's smoke reaches the triggers through Cognito (the fake challenge, and a wrong answer refused; `scripts/smoke.py`, built in code for dev alone (PR 3: MA-266, MA-144, MA-73, MA-268); live on dev once the release applies it); MA-420's release smoke that invokes a broker trigger once stays Planned (MA-420) |
| **Cognito's 5-second trigger limit** | A slow cold start fails a sign-in | One SSM call, 1024 MB, no FastAPI import; the cold timing is measured and recorded; a zip fallback |
| **The audit head** | Two sign-ins at once contend for it | The unit of work retries on `AuditChainMismatchError`, as for every write |
| **Google's return to `/auth/google`** (MA-426) | A redirect URI listed loosely lets Google send a member's ID token elsewhere, and a missing one stops every Google sign-in; a forged return could sign a member in as someone else; a loose `back` could send a member off the site | Exact redirect URIs, one per web origin, never `localhost` on prod (§10 C) [S7]; the token comes back in the fragment, which reaches no server. Since MA-435, `web/src/app.html` paints the hand-off's curtain and a first-party head script, `web/static/curtain.js`, runs before the route's first act; curtain.js reads only `location.pathname` (held by the `curtain.test.ts` cases that give it a `location` which throws on any other key); then the route clears the fragment with `history.replaceState` before anything else of its own. The `state` must equal this tab's `sessionStorage` entry, at most 10 minutes old; the api's nonce still binds the token to the browser that asked (§3.1 step 6); `back` only a path with exactly one leading `/`; the `MA-426 AC2:` and `AC3:` cases in `web/src/lib/auth/google.test.ts` |

The lanes that deserve the most effort are 1, 2, 7, 9, 10 and 16.

## 13. What it costs on AWS dev (estimates)

The prices are AWS's published ones on 13 Dec 2026, in us-east-1, and are not checked against the account's bill.

| Item | A month | Basis |
| --- | --- | --- |
| Cognito Essentials, two pools | $0 | Free for 10,000 monthly active users a month, per account, for Lite and Essentials, with no 12-month end; a household is under 10. Above that, $0.015 a user |
| Lambda: two auth functions and the api | $0 | Free tier, 1 million requests and 400,000 GB-seconds a month; a sign-in is three trigger calls |
| API Gateway REST API | about $0.20 to $0.70 | $3.50 per million requests (the first 333 million a month), for the 50,000 to 200,000 requests a month this estimate assumes. Its 12-month free tier is for new accounts and probably does not apply |
| CloudFront | $0 | Always free: 1 TB out, 10 million requests and 2 million function calls a month |
| Route 53 | $0 more | The zone is the tracker's ($0.50 already paid); alias queries to CloudFront and API Gateway are free |
| ACM | $0 | Public certificates are free |
| SSM and KMS | $0 | Standard parameters; a few hundred `aws/ssm` decrypts, inside KMS's free 20,000 requests |
| DynamoDB, on demand | under $0.05 | A few thousand session reads and writes |
| CloudWatch | +$0.20 to $0.40 | Two alarms each for `auth` and `auth-local` at $0.10; the probe's two go; logs of a few MB |
| AWS WAF (not taken: OQ-13 chose throttling) | about $5, +$1 a rule, +$0.60 per million requests, if ever added | |
| **Total** | **about $0.50 to $1.20 a month** | Inside the £50 AWS cap and the $95 budget (AWS Budgets, the Terraform backstop, about £75) |

## 14. Open questions for the owner

**Decided, 13 Dec 2026.** Arun accepted every recommendation below ("Accept all"). OQ-3 with one change: the laptop serves `https://local.dashboard-dev.mypaisapp.com` on the standard HTTPS port, 443, not 5173 (his words: "I want option A, but use https port, not 5173"). OQ-14: Arun: retire root first, before any apply of the sign-in work. Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`.

Each has a recommendation. "[S]" marks a question the security review raised.

| # | Question | Recommendation |
| --- | --- | --- |
| OQ-1 [S] | The laptop's Cognito: a pool of its own, `mypaisa-local-users`, or dev's pool as you first said? | **Its own.** It is still real Cognito in AWS, and it is free. With dev's pool, the laptop holds dev's broker key and could mint a sign-in for anyone in dev's pool. |
| OQ-2 | Dev's web origin: same origin through CloudFront (`/v1/*` on `dashboard-dev`), or `api-dev` cross-origin with exact CORS, as ARCHITECTURE has it? | **Same origin.** `__Host-` cookies, no preflight, the same shape as the laptop's proxy, and safe from the old tracker's sibling hosts. `api-dev` stays for iOS. |
| OQ-3 [S] | The laptop's passkeys: `https://local.dashboard-dev.mypaisapp.com`, no port, served on 443 (mkcert and `/etc/hosts`), `http://localhost:5173`, or none? | **local.dashboard-dev.** Cookies and passkeys the same shape as dev's, and apart from them. It costs you two installs (step E). |
| OQ-4 | Until Apple's membership exists, hide Apple's button (with a note on the picked board, plan-sync rule 4), or show it unavailable? | **Hide it**, with the note. |
| OQ-5 [S] | Google's client ids: in reviewed code and Terraform, or put by hand into SSM as you said (the parameters exist)? | **In code.** They are public, and a review sees every change. The existing SSM id parameters stay, unused, until you retire them. |
| OQ-6 | Home's five cards and Assets' Portfolio card that the api does not compose yet: hidden until their backend, or a quiet "comes with <story>" card? And keep the golden parity tests? | **Hide them**, and keep the parity tests until you say otherwise (lesson 41). Since MA-477 (24 Dec 2026) Home's five are on no page, and the story that lands one adds it to the new Home. |
| OQ-7 [S] | Adding a passkey: behind the second check, after a fresh sign-in (under 10 minutes), or with any session? | **A fresh sign-in under 10 minutes.** It keeps your decision of 29 Oct (no second check to add a sign-in) and closes most of the risk. |
| OQ-8 | Retire `pnpm dev:stub`, `pnpm dev:api` and `VITE_WEALTH_SOURCE`, and keep `pnpm dev:local` for the pages still on the stub? | **Yes.** |
| OQ-9 [S] | Sessions last 30 days at most, and end after 7 days unused? | **Yes.** |
| OQ-10 | An audit row on the household's chain for each link, sign-in, sign-out, passkey added and "everywhere"? | **Yes**, as §4.5 says; never one per request. |
| OQ-11 | Routes under `/v1/auth/...` (`backend/CLAUDE.md`) rather than `/auth/...` (ARCHITECTURE)? | **`/v1/auth`**, and ARCHITECTURE follows. |
| OQ-12 | Prod's pool, Google client and broker key: with the first release that ships the web app to prod, not now? | **Later**, as its own story. |
| OQ-13 [S] | AWS WAF on `/v1/auth/*` (about $5 a month, +$1 a rule) or API Gateway's method throttling in the REST API's stage settings (free)? | **Throttling now**; look at WAF again before prod. |
| OQ-14 [S] | Retire root now: your own identity with MFA, one root apply of bootstrap on your yes, agents on a read-only role, root's keys deleted? | **Yes, before PR 1's applies.** The local api's role chain needs it anyway. |
| OQ-15 [S] | Require a passkey after the first Google sign-in, or offer it ("Not now" remembered), relying on Google's own two-factor (MA-72)? | **Offer it**, as you picked. |
| OQ-16 | Claim links: 30 minutes, single use, the email as a guard, you first? | **Yes.** |
| OQ-17 | MA-75 builds the session half now, and the bearer half moves to MA-168, which brings iOS? | **Yes**, recorded on both stories (lesson 54). |
| OQ-18 | If the account's certificate does not cover `*.mypaisapp.com`: a MyPaisa certificate for `dashboard-dev` and `api-dev`, with its DNS validation records in the tracker's zone (free)? | **Yes**, if the plan shows it is needed. |

## 15. Facts checked, and what is still unsure

**Checked on 13 Dec 2026:**

- A Cognito trigger has a fixed 5-second timeout, and Cognito retries it up to three times.
- Custom auth chains Define, Create and Verify. Create and Verify run only when Define returns `CUSTOM_CHALLENGE`.
- `RespondToAuthChallenge`'s `ClientMetadata` reaches the challenge triggers. This design trusts none of it.
- Refresh-token rotation needs `GetTokensFromRefreshToken`. A rotated token keeps the original window, not a new one.
  Revoking a refresh token revokes the tokens issued from it. `GlobalSignOut` takes the user's own access token.
- Native Cognito passkeys allow one RP id per pool, which is why passkeys stay in the api [S11].
- Essentials is free for 10,000 monthly active users per account, then $0.015 a user.
- The Terraform AWS provider has `user_pool_tier` (`LITE`, `ESSENTIALS`, `PLUS`) and the `refresh_token_rotation`
  block. `access_token_validity` runs from 5 minutes to a day, and `auth_session_validity` from 3 to 15 minutes.
  Custom attributes can be added but not modified or removed.
- py_webauthn (`webauthn`) is at 3.0.1 (25 Sep 2026) and needs Python 3.10 or later. Its
  `verify_authentication_response` takes `expected_origin` as a string or a list and `expected_rp_id` as a string;
  `require_user_verification` defaults to false; the count is checked only when either count is non-zero.
- `@simplewebauthn/browser` is at 14.2.0, with no dependencies.
- GIS takes a `nonce`. Its CSP needs `accounts.google.com/gsi/` for script, frame, connect and style. With FedCM no
  COOP change is needed; without it, `same-origin-allow-popups`. (MA-185's facts; superseded by MA-426, which loads
  nothing of Google's.)
- Safari drops `Secure` and `__Host-` cookies on `http://localhost`. A WebKit commit of March 2026 may change that; it
  is not confirmed as shipped.
- API Gateway REST APIs cost $3.50 per million requests for the first 333 million a month. CloudFront's always-free tier is 1 TB, 10 million requests
  and 2 million function calls.

**Unsure, and how the build settles each:**

1. Whether `CUSTOM_AUTH` runs for a user in `FORCE_CHANGE_PASSWORD`. Settled by confirming every user with
   `AdminSetUserPassword`, and by lane 2's sign-in of a fresh user.
2. Whether Cognito requires `ALLOW_REFRESH_TOKEN_AUTH` in `explicit_auth_flows`. Settled: the built web client lists
   `ALLOW_CUSTOM_AUTH` alone (`infra/modules/mypaisa/cognito.tf`), since the api never refreshes on the web client.
3. Whether Cognito's admin calls honour `aws:ResourceTag` (the review's suggestion). The design scopes by ARN, so it
   does not depend on the answer.
4. Whether the account's certificate covers `*.mypaisapp.com`. The plan fails closed if not (OQ-18).
5. Apple's rules for Services ID domains (`localhost`, `local.dashboard-dev`). Checked when MA-162 lands.
6. Whether GIS may be initialised again with a new nonce on the same page. No longer asked: MA-426 removed GIS, and
   the nonce is fetched at the press.
7. The terms of CloudFront's flat-rate plans (not relied on).
8. Google's implicit flow as MA-426 uses it (`response_type=id_token` with a `nonce`, the token and `state` returned
   in the fragment, the redirect URI matched exactly, `login_hint` and `prompt=select_account` honoured), from
   Google's OpenID Connect page, not checked again on 14 Dec 2026; and the `SameSite=Strict` pre-auth cookie sent
   with the page's own call after a return that began on Google's site. Settled by the owner's first Google sign-in on
   the laptop after he adds the redirect URI (§10 C).

Sources: [Cognito Lambda triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-working-with-lambda-triggers.html) ·
[Custom authentication challenge triggers](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-challenge.html) ·
[Verify Auth challenge response trigger](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-verify-auth-challenge-response.html) ·
[Refresh tokens](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-refresh-token.html) ·
[RefreshTokenRotationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_RefreshTokenRotationType.html) ·
[WebAuthnConfigurationType](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_WebAuthnConfigurationType.html) ·
[Passwords and policies](https://docs.aws.amazon.com/cognito/latest/developerguide/managing-users-passwords.html) ·
[AdminSetUserPassword](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminSetUserPassword.html) ·
[Cognito pricing](https://aws.amazon.com/cognito/pricing/) ·
[Terraform aws_cognito_user_pool](https://raw.githubusercontent.com/hashicorp/terraform-provider-aws/main/website/docs/r/cognito_user_pool.html.markdown) ·
[Terraform aws_cognito_user_pool_client](https://raw.githubusercontent.com/hashicorp/terraform-provider-aws/main/website/docs/r/cognito_user_pool_client.html.markdown) ·
[py_webauthn on PyPI](https://pypi.org/pypi/webauthn/json) ·
[py_webauthn verify_authentication_response](https://github.com/duo-labs/py_webauthn/blob/master/webauthn/authentication/verify_authentication_response.py) ·
[@simplewebauthn/browser](https://registry.npmjs.org/@simplewebauthn/browser/latest) ·
[Sign in with Google and FedCM](https://developers.google.com/identity/sign-in/web/gsi-with-fedcm) (MA-185's, superseded) ·
[GIS HTML reference](https://developers.google.com/identity/gsi/web/reference/html-reference) (MA-185's, superseded) ·
[Google's OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) (MA-426) ·
[WebKit bug 232088](https://bugs.webkit.org/show_bug.cgi?id=232088) ·
[API Gateway pricing](https://aws.amazon.com/api-gateway/pricing/) ·
[CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/pay-as-you-go)

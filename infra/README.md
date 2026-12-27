# infra: MyPaisa's AWS, in Terraform only

Arun, 24 Oct 2026 (MA-106): every AWS change goes through Terraform, the AWS MCP only reads, and prod is
deployed only by GitHub CI. The rules are in `.claude/rules/aws-changes.md`; the design is ARCHITECTURE §17.

| Root | What it holds | Applied by | State key |
| --- | --- | --- | --- |
| `bootstrap/` | The developer role and its prod guard, the CI roles (`mypaisa-ci-plan`, `-dev-deploy`, `-prod-deploy`, `-image`), dev's permissions boundary, the GitHub `dev` and `prod` environments, the account's budget backstop, the `mypaisa` ECR repository the Lambda images live in (MA-237), and since MA-415 the owner's user `mypaisa-owner`, the agents' role `mypaisa-dev-agent-readonly` and the break-glass `mypaisa-admin` | Arun, from the laptop, only when he asks. Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`. | `mypaisa-agent/bootstrap/infra.tfstate` |
| `dev/` | `modules/mypaisa` with dev's settings; its plan takes the lambda image's digest (`-var lambda_image_digest=sha256:<64 hex>`, MA-347) | the laptop (developer role) or CI's `mypaisa-ci-dev-deploy` | `mypaisa-agent/dev/infra.tfstate` |
| `prod/` | `modules/mypaisa` with prod's settings | CI only, in the `prod` environment after Arun approves (MA-107) | `mypaisa-agent/prod/infra.tfstate` |
| `dev-secrets/` | `modules/secrets` with dev's settings: every SSM parameter, secret or id | the laptop (developer role) or CI's `mypaisa-ci-dev-deploy` | `mypaisa-agent/dev/secrets.tfstate` |
| `prod-secrets/` | `modules/secrets` with prod's settings | CI only, in the `prod` environment after Arun approves (MA-107) | `mypaisa-agent/prod/secrets.tfstate` |

The parameters live apart from the stack (Arun, 24 Nov 2026, MA-25): the provider reads a SecureString with
decryption on every refresh, so whatever plans a root that holds one can read it. CI plans `dev/` and `prod/` on
every pull request with `mypaisa-ci-plan`, and never the secrets roots. `ci-plan` reads configuration, never contents:
explicit denies refuse it every parameter value in the account, every `kms:Decrypt` but Lambda's own (so a refresh
reads each function's environment, which holds no secret; MA-349), every S3 object but those two states and the lock
files, DynamoDB items, Cognito users, log lines and secret values (`bootstrap/roles.tf`).

The state bucket is the account's `wealth-tracker-tfstate`, with S3's own lock files. The `mypaisapp.com` zone
and certificate belong to the wealth tracker's `dns/` root and are looked up by name when the first record is
made (MA-107). Since PR 3, dev's plan looks both up with `data` sources (`dns.tf`): the certificate by its name,
`mypaisapp.com`, in us-east-1, which carries `*.mypaisapp.com` as its second name. They are never created or changed
here, and the plan fails closed if no such certificate is issued.

## What the modules make today (MA-26, MA-25)

- `mypaisa-<env>-core`: the single DynamoDB table (pk, sk; on demand). Prod has deletion protection and
  point-in-time recovery.
- `mypaisa-<env>-documents`, `-exports`, `-imports`, `-site`: private S3 buckets, owner-enforced, S3-encrypted
  and TLS only. Prod's are versioned.
- In `modules/secrets`, called by `dev-secrets/` and `prod-secrets/`: the SSM parameters under
  `/mypaisa-agent/<env>/`, each made with a write-only placeholder (see below).
- The watch tower (MA-231, ARCHITECTURE §9.3 to §9.9), in `modules/mypaisa/observability.tf` and `dashboard.tf`:
  a 14-day log group for each function (`/aws/lambda/mypaisa-<env>-<part>`) and for the api's access log
  (`mypaisa-<env>-api-access`); the topic `mypaisa-<env>-admin-alerts`, emailing the admin; errors and throttles for
  each function, each queue's age and dead letters, the api's 5xx and latency wherever `web_hosting` makes the REST
  API (dev since PR 3; the REST API's metrics, `5XXError` and `Latency` by `ApiName` and `Stage`), and
  the composite `mypaisa-<env>-unhealthy`, each with its OK action; the dashboard `mypaisa-<env>` (eight panels); ten
  saved Logs Insights queries under `mypaisa-<env>/` (`modules/mypaisa/queries/`). The functions, queues, metric
  namespace and the sixteen metric names are variables of the module; its outputs hand each function its
  OpenTelemetry environment and role policies.
- Dev's root alone (`owns_account_observability`): Transaction Search (the logs policy for `aws/spans`, the X-Ray
  destination, indexing at the free 1%), Application Signals' service-linked role, `aws/spans` (imported, 30 days)
  and its 1 GB-a-day ingestion alarm. They are one setting per account; prod's spans ride on them.
- Sign-in (MA-109, `docs/backend/auth-design.md` §4), in dev only; prod makes none until OQ-12:
  - two Cognito pools, `mypaisa-dev-users` for hosted dev and `mypaisa-local-users` for the laptop (`cognito.tf`):
    Essentials, users made only by the api, opaque usernames, no email or phone, recovery by an admin only, the
    immutable anchors `custom:google_sub` and `custom:apple_sub`, `prevent_destroy`, and deletion protection always
    `ACTIVE`, whatever `protect_data` says. Each has one web client `mypaisa-<key>-web`: public, `ALLOW_CUSTOM_AUTH`
    alone, no OAuth, no domain, 5-minute tokens, token revocation on, no custom attribute writable;
  - one broker trigger per pool, `mypaisa-dev-auth` and `mypaisa-dev-auth-local` (`auth_lambda.tf`): the shared
    `lambda` image by the digest the release passes, arm64, 1024 MB, 5 s, traced, its 14-day log group and alarms, a
    `live` alias the pool calls, and an invoke permission for its own pool and this account alone. Its role writes
    only its own log group and reads only its own pool's broker key. It sets no OpenTelemetry wrapper and no `OTEL_`
    setting: the image carries no `/opt/otel-instrument`, and the runtime exits on a wrapper that is not there
    (`scripts/infra_guard_check.py image` holds the two together; MA-109's review, R1-f1);
  - the local api's role `mypaisa-dev-local-api` (`local_api_role.tf`), assumed from the developer role: the claim's
    three Cognito admin calls on the laptop's pool, by its ARN, and the laptop's broker key; nothing in DynamoDB, S3,
    SQS, Lambda or Logs;
  - the table's TTL on `expires_at` (MA-393), the same on the laptop.
- Dev serving the web app (PR 3: MA-266, MA-144, MA-73, MA-268; `docs/backend/auth-design.md` §7 step 4), built in code for dev alone (PR 3: MA-266, MA-144, MA-73, MA-268); live on dev once the release applies it.
  Everything below is made only when the module's `web_hosting` is true, and only `infra/dev/main.tf` sets it, so
  prod's plan shows no change:
  - the api Lambda `mypaisa-dev-api` (`api.tf`): the shared `lambda` image by the digest the release passes, its
    command `mypaisa_agent.handlers.api.handler`, arm64, 1024 MB, 29 s, traced, under dev's boundary, with a `live`
    alias the release moves; its role reads and writes `mypaisa-dev-core` (`GetItem`, `PutItem`, `UpdateItem`,
    `DeleteItem`, `Query` and `ConditionCheckItem`; a transaction is authorised as its parts, since
    `TransactWriteItems` is no IAM action) with no `Scan`, makes the three Cognito
    admin calls on `mypaisa-dev-users`, reads dev's broker key and reads the objects of `mypaisa-dev-documents`
    (`s3:GetObject` alone, to sign the five-minute link Open answers; no put, delete or list, and no other bucket:
    `docs/backend/files-design.md` decision 7, MA-148), and nothing else but its log group and X-Ray; its
    settings name the web origin, the relying party, the pool, the clients, the broker key's parameter and the
    documents bucket, never a secret;
  - the REST API's binary media types, `*/*` (`api.tf`, MA-478), so the api's gzipped reads, sent as base64, reach the
    caller as bytes. To take it away, first release an api that does not compress, then remove the setting: the release
    applies Terraform before it moves the `live` alias;
  - the documents bucket's one CORS rule (`s3.tf`, MA-148), for the in-app viewer's PDF fetch: `GET` and `HEAD` from
    `https://dashboard-dev.mypaisapp.com` alone, `Range` allowed, `Accept-Ranges`, `Content-Disposition`,
    `Content-Length`, `Content-Range` and `Content-Type` shown, kept 300 s; no other bucket answers CORS. It grants
    nothing: the link's signature decides what is read;
  - the REST API `mypaisa-dev-api` (`api.tf`), stage `dev`, with three proxy resources, `v1/auth/{proxy+}`, `v1/{proxy+}`
    and `{proxy+}`, all under the stage's `*/*` throttle at 20 a second with a burst of 40: on dev the sign-in routes share the stage's throttle, 20 a second with a burst of 40, until MA-430 gives them their own 5 a second with a burst of 10 again (Arun, 15 Dec 2026: "Yes remove throttle, I want dev up"). API Gateway
    refused the sign-in routes' own method setting twice (`Invalid method setting path`, for `v1/auth/{proxy+}/ANY` and
    for `~1v1~1auth~1{proxy+}/ANY`; release runs 49537102467 and 49548742806), so `api.tf` has none; the method-path
    check in `scripts/infra_guard_check.py alarms` still holds any method setting to `*/*` or its path escaped with
    `~1` (a static resource's
    siblings are not matched by a greedy proxy above it, so `/v1/health` needs `v1/{proxy+}`); its access log in
    `mypaisa-dev-api-access`, the regional custom domain `api-dev.mypaisapp.com` with its Route 53 alias (`dns.tf`),
    and the execute-api endpoint off;
  - API Gateway's logging role `mypaisa-dev-api-gateway-logs` (`api.tf`), named in the account's API Gateway
    settings and made by dev's root alone (`owns_account_observability`); it carries AWS's `AmazonAPIGatewayPushToCloudWatchLogs` and nothing else (API Gateway's UpdateAccount refused a narrower inline policy on dev's first release, MA-428); that policy lets it create and write any log group and read and filter log events in the account; it is trusted by API Gateway alone, dev's boundary keeps it out of every prod log group, and with execution logs off API Gateway writes with it only `mypaisa-dev-api-access`.
    That setting is one per account and region, so prod's hosting (MA-418) needs its own answer;
  - CloudFront for `dashboard-dev.mypaisapp.com` (`site.tf`; `site/`, the CloudFront Function and its Node test): the
    site bucket through an origin access
    control, `/v1/*` to `api-dev` with caching off, a CloudFront Function that sends page paths to `/index.html`
    and leaves `/.well-known/` and real files alone, the response headers policy on every behaviour, `/v1/*`
    included (HSTS for two years without `includeSubDomains`, `Cross-Origin-Opener-Policy: same-origin`, and a
    `Permissions-Policy` that keeps passkeys for the page and turns off camera, microphone, geolocation, payment and
    usb), price class 100, and the A and AAAA aliases (`dns.tf`); the site bucket's policy admits this distribution
    (`s3.tf`); AWS WAF is not made (trivy's AWS-0011 accepted in `infra/.trivyignore` on OQ-13, looked at again before
    prod);
  - outputs `site_bucket`, `site_distribution_id`, `dashboard_url`, `api_url` and `api_function_name` (null where
    `web_hosting` is false).
- Dev's probe Lambda `mypaisa-dev-probe` stood until the first real function and went with the broker triggers
  (`probe = false`, MA-231, MA-347).
- Every resource is tagged `env`, `app` and `owner`. The table and the buckets carry `prevent_destroy` in both
  environments; the Cognito pools carry it in dev, and prod has no pool yet (OQ-12).

Each of these comes with the story that needs it:

- prod's api Lambda, API, CloudFront and its `api` and `dashboard` records, the web manifest's rollback and the
  alarm check: MA-418, which also brings prod's documents read and CORS rule, since both stand where `web_hosting`
  does; the stream Lambda and `GET /v1/stream`: MA-30; the chat routes: MA-31 and MA-139; the
  schedules: MA-29 and MA-107;
- AWS WAF in front of the sign-in routes: looked at again before prod (OQ-13);
- prod's pool, its Google client and its broker key: OQ-12;
- `ci-evals`: MA-250.

CI's Plan job (MA-25) plans `dev/` and `prod/` on every pull request from this repository that touches `infra/`, and
posts the plan on the PR from a second job that holds no AWS role. Until bootstrap is applied `ci-plan` does not
exist, so that job fails.

Every role dev's stack makes must carry the `mypaisa-dev-boundary` permissions boundary. The guard refuses one
without it.

Dev's plan needs the lambda image's digest, which has no default, so no pool is ever planned without its trigger's
image: the release passes the digest CI pushed for its commit; on the laptop, pass the one dev runs now or the one CI
pushed for your commit (`-var lambda_image_digest=sha256:<64 hex>`). CI's Plan job plans dev too, so it must pass one
as well.

### The alerts' address

The repository is public, so the admin's address is never written in it. `dev/` and `prod/` take it as the sensitive
variable `alert_email`, so a plan shows it as `(sensitive value)`: on the laptop `export TF_VAR_alert_email=...`
before `tf.sh dev plan`; in CI, from the repository secret `MYPAISA_ALERT_EMAIL`, which every plan step reads
(`ci.yml`, `release.yml`). A plan without it fails, by design. AWS emails a link to confirm the subscription once.

### Bootstrap after MA-237

`bootstrap/ecr.tf` adds the one ECR repository the Lambda images live in, `mypaisa` (immutable tags, scan on push, the
last five images of each target kept, and since MA-109's review the last fifty an environment ran, a repository policy
that lets Lambda pull for `mypaisa-*` functions only), and `mypaisa-ci-image`, the role CI's `Images` job assumes on a
push to `main` to push there and do nothing else; the guard gains a deny that keeps dev's principals from pushing to,
deleting from or re-keeping that repository (since round 2 of MA-109's review the release's dev job also assumes
`mypaisa-ci-image`, to tag dev's image `live-dev-<sha>`; what IAM enforces is wider: any step of that job can assume it (Planned: MA-421; threat model F-N); below). The
images are built on GitHub's free `ubuntu-24.04-arm` runner (the repository is public), so there is no CodeBuild
project, no connection to GitHub to authorise and no build-minute budget (MA-238 is retired).

**Apply it before MA-237's pull request merges.** Until `mypaisa-ci-image` exists, the `Images` job fails on every
push to `main`, and a release waits for a green CI. The apply adds five resources and changes the three guard
policies and nothing else (the budget shows a change only if the alert address differs). ECR storage costs about a
few cents a month ($0.10 per GB; the base layers are stored once and a code-only build adds a layer of a few hundred
KB). Prove the guard against the same plan as below: 66 cases, eight of them on the repository.

### Bootstrap after MA-415: retiring root from daily use

`bootstrap/roles.tf` adds the owner's own identity and the roles the laptop works through (`docs/backend/auth-design.md` OQ-14;
Arun: retire root first, before any apply of the sign-in work, 13 Dec 2026):

| Name | What it is | Who assumes it | Session |
| --- | --- | --- | --- |
| `mypaisa-owner` | An IAM user, the one human identity. Terraform makes no password and no access key for it, so neither reaches state: Arun sets the console password and assigns the MFA device from the root console, once, and the CLI signs in with `aws login`. It may only sign the CLI in on this device, see its own MFA device, change its own password from a session signed in with MFA, and assume the three roles below. It manages no MFA device: a stolen session that could add one could assume `mypaisa-admin` with it (MA-109's review, R1-f2), so root assigns it and a later change goes through `mypaisa-admin` | Arun | the console's |
| `mypaisa-dev-developer` | Unchanged but its session: four hours at most, not twelve | `mypaisa-owner`, with MFA | 14400 s |
| `mypaisa-dev-agent-readonly` | `ReadOnlyAccess` with ci-plan's own denies, the same document: configuration, never a parameter's value, a decrypt but Lambda's, an object but the two plan states, a record, a Cognito user, a log line or a secret; it writes only dev's plan lock files (`mypaisa-agent/dev/*.tflock`, never prod's), so `tf.sh dev plan` works as `agent-toolkit` | `mypaisa-owner`, with MFA; the `agent-toolkit` profile and the AWS MCP | 14400 s |
| `mypaisa-admin` | Break-glass: `AdministratorAccess`, outside the guard, used only to apply this root | `mypaisa-owner`, with an MFA code entered in the last hour | 3600 s |

All four are guard holders: no guarded principal may change them. The local api's role, `mypaisa-dev-local-api`, is
dev's (above), assumed from `mypaisa-dev` with no second MFA: AssumeRole's credentials carry no MFA context, so a
second hop could never meet one; the developer role's own MFA stands for it.

Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`.
Root's retirement is in progress, not done (`infra/README.md`, "The first time"): until step 0, `agent-toolkit` holds root's keys and agents and the AWS MCP act as root; until step 7, root's keys stay on the laptop. The order is in "The first time" below. Nothing here costs money: IAM is free.

### Bootstrap after MA-109's review

Round 1 of MA-109's review changed `bootstrap/` again, with nothing that costs money. MA-415's first apply has run, so
this was a bootstrap apply of its own, built and applied by root (`mypaisa-root`) on 13 Dec 2026; a later one runs as
`mypaisa-admin` once steps 3 to 6 of "The first time" work. Its plan adds 2 resources, changes 6 and destroys 1: the repository's lifecycle policy is
replaced (deleted and made again with the new rules, so for a moment no rule expires anything; no image is touched),
the agents' lock policy is added, and the guard's three documents, the owner's policy and the admin role change in
place.

- `mypaisa-owner` manages no MFA device and changes its password only from a session signed in with MFA (R1-f2).
  `mypaisa-admin`'s trust also wants the MFA code entered in the last hour, and its description reads "Break-glass:
  AdministratorAccess, used only to apply infra/bootstrap" (R1-f11).
- The guard denies `iam:CreateGroup`, `iam:AttachGroupPolicy`, `iam:PutGroupPolicy` and `iam:AddUserToGroup` to every
  guarded principal: MyPaisa uses no groups, and a group holding AdministratorAccess and the owner would step around
  the guard (R1-f3).
- `mypaisa-dev-agent-readonly` takes a state lock (R1-f4); since round 2, dev's alone (below).
- The `mypaisa` repository's lifecycle keeps the last fifty images tagged `live-`, ahead of the five-a-target rules:
  the release tags the digest it deploys `live-dev-<sha>` by putting the image's own manifest under that tag, so the
  images of merges that release nothing (the docs, say) never push dev's running image out (R1-a1). Round 1 let
  `mypaisa-ci-dev-deploy` put that tag; round 2 took the put back (below).

`scripts/infra_guard_check.py` also checks what IAM's simulator cannot see, the managed policies on each sign-in role
and the owner's groups and attachments (R1-a2), and the infra gate runs its selftest (R1-a4).

### Bootstrap after round 2 of MA-109's review

Round 2 changed `bootstrap/` again, with nothing that costs money and nothing that cannot be put back. Its plan adds
nothing, changes 5 and destroys nothing (a sixth change, the budget's, shows only when the plan runs with an alert
address other than the one applied). Built and applied on 13 Dec 2026, before PR #214 merges, as root: `mypaisa-ci-dev-deploy`
is denied `ecr:PutImage` again and `mypaisa-ci-image` trusts `ref:refs/heads/main` and `environment:dev`, both live.
PR #214 merges without waiting for steps 3 to 7 of "The first time": OQ-14's "before PR 1's applies" means the applies
made from the laptop, so CI applies dev as `mypaisa-ci-dev-deploy` and root is retired afterwards (Arun, 13 Dec 2026:
"Merge, don't wait"). From PR #214's merge the release's keep step assumes `mypaisa-ci-image`, and `main`'s release does not yet run that
step, so nothing on `main` needs the old grant in between.

- No guarded principal puts an image in `mypaisa`, `mypaisa-ci-dev-deploy` included (R2-a2): ECR has no condition key
  for an image's tag, so a put open to the role that runs every dev apply could take a future `lambda-<sha>` tag first
  (CI's first attempt fails on an existing tag) or fill a target's last five. The guard's three documents put
  `ecr:PutImage` back among the repository's denies, as before round 1. `mypaisa-ci-image` (no CI role but `ci-image` pushes; `ci-prod-deploy` and `mypaisa-admin` hold `AdministratorAccess` and are not barred from the repository)
  also trusts the repository's `environment:dev` subject, matched exactly, beside `main`'s (the two `mypaisa-ci-dev-deploy`
  trusts), so the release's dev job assumes it for the keep step; what IAM enforces is wider: any step of that job can assume it (Planned: MA-421; threat model F-N); it still pushes to `mypaisa` and does nothing
  else, and its description says so.
- `mypaisa-dev-agent-readonly`'s lock document is its own, `mypaisa-agent/dev/*.tflock` alone: ci-plan's covers every
  MyPaisa key, prod's too, and an agent that could write or remove prod's lock file could hold up a prod release's
  plan (R2-f3).

Dev's next apply also takes `CloudWatchLambdaApplicationSignalsExecutionRolePolicy` off the two broker trigger roles
(two attachments destroyed): nothing in the image writes Application Signals until the OpenTelemetry wrapper comes
back, and X-Ray's write stays for the active tracing (R2-f6). `scripts/infra_guard_check.py ecr`, run by the infra
gate, holds the lifecycle's `live-` rule ahead of every target's rule and counting at least fifty images (R2-a1).

### Bootstrap after MA-231

`bootstrap/prod_guard.tf` gained prod's alarms (`alarm:mypaisa-prod-*`) and its dashboard (`dashboard/mypaisa-prod`)
among the names the guard denies to dev's principals. Bootstrap is applied by Arun, so the guard covers them from his
next bootstrap apply; until then prod's alarms and dashboard are guarded by their `env=prod` tag (the alarms) or not
at all (the dashboard, which holds no data).

## Running it

Always through `infra/scripts/tf.sh`, never bare `terraform`. It checks that the state key matches the root. It
applies only a saved plan file. It refuses a local apply of prod, and it refuses destroy.

```bash
infra/scripts/tf.sh dev plan -var lambda_image_digest=sha256:<64 hex> -out=dev.tfplan
infra/scripts/tf.sh dev show dev.tfplan
infra/scripts/tf.sh dev apply dev.tfplan
```

`scripts/infra_gates.sh` is the offline gate, and CI's Infra job. With no credentials, it checks `fmt` and
`validate` on all five roots, tflint (`.tflint.hcl`) and trivy's HIGH and CRITICAL misconfigurations (accepted ones in
`.trivyignore`, each with its reason), the guard check's selftest, that every image function's handler is imported by
the Dockerfile's build check and sets no OpenTelemetry wrapper the image does not carry
(`scripts/infra_guard_check.py image`), that every metric alarm the composite alarm names carries
`create_before_destroy`, so removing one never stops a release, and that every API Gateway method setting names `*/*` or
its resource path escaped with `~1`, which UpdateStage requires for a nested resource (`scripts/infra_guard_check.py
alarms`, MA-423, MA-428), and that
`tf.sh` refuses what it must. Since PR 3 it also runs the CloudFront Function's test
(`modules/mypaisa/site/viewer_request.test.js`), so it needs `node`.

### The first time (Arun)

0. **Give root's access keys a profile of their own.** They sit under the `agent-toolkit` profile today, which step 5
   gives to the agents' role. Rename the profile that holds them (in `~/.aws/credentials` or `~/.aws/config`) to
   `mypaisa-root`, then check that `aws sts get-caller-identity --profile mypaisa-root` names `:root`. Until step 5,
   `agent-toolkit` and the AWS MCP have no credentials.
1. **Apply bootstrap as root**, with root's profile, from the laptop. It makes `mypaisa-owner` and the roles above.
   Root applied bootstrap from the laptop on 13 Dec 2026 (the MA-415 apply and two re-applies for MA-109's review); root applies bootstrap until steps 3 to 6 of `infra/README.md`, "The first time", work; after that, `mypaisa-admin`.

   ```bash
   export AWS_PROFILE=mypaisa-root
   export GITHUB_TOKEN=$(gh auth token)
   export TF_VAR_budget_alert_emails='["<your address>"]'
   infra/scripts/tf.sh bootstrap plan -out=bootstrap.tfplan
   infra/scripts/tf.sh bootstrap show bootstrap.tfplan
   infra/scripts/tf.sh bootstrap apply bootstrap.tfplan
   ```

2. **Prove the guard** against the same plan and a plan of dev, before or after the apply, still as `mypaisa-root`
   (or as `mypaisa-dev` once step 5 is done). It runs IAM's policy simulator over the guard, ci-plan's and the agents'
   denies, the owner's own policy, and dev's sign-in roles inside dev's boundary, as planned, checks what the
   simulator cannot see, and reads nothing in the account (`selftest` proves its plan readers offline):

   ```bash
   export AWS_PROFILE=mypaisa-root TF_VAR_alert_email=<your address>
   infra/scripts/tf.sh dev plan -var lambda_image_digest=sha256:<64 hex> -out=dev.tfplan
   (cd infra/bootstrap && terraform show -json bootstrap.tfplan) > /tmp/bootstrap.json
   (cd infra/dev && terraform show -json dev.tfplan) > /tmp/dev.json
   python3 scripts/infra_guard_check.py /tmp/bootstrap.json /tmp/dev.json
   ```

3. **Give `mypaisa-owner` its password and MFA, as root, in the IAM console:** Users, `mypaisa-owner`, Security
   credentials: enable console access with a password you choose (no forced reset), then assign a virtual MFA device
   whose name starts `mypaisa-owner` (as `mypaisa-owner-phone`). Create no access key. The device is assigned here,
   by root, and never from the owner's own session: its policy grants no MFA device action.
4. **Sign the CLI in as the owner** (AWS CLI 2.32 or later): `aws login --profile mypaisa-owner`, choosing
   `mypaisa-owner` in the browser.
5. **Add the profiles** to `~/.aws/config`, with the MFA device's ARN from step 3:

   ```ini
   [profile mypaisa-owner]
   login_session = arn:aws:iam::545595341442:user/mypaisa-owner
   region = us-east-1

   [profile mypaisa-dev]
   role_arn = arn:aws:iam::545595341442:role/mypaisa-dev-developer
   source_profile = mypaisa-owner
   mfa_serial = arn:aws:iam::545595341442:mfa/mypaisa-owner-phone
   duration_seconds = 14400
   region = us-east-1

   [profile agent-toolkit]
   role_arn = arn:aws:iam::545595341442:role/mypaisa-dev-agent-readonly
   source_profile = mypaisa-owner
   mfa_serial = arn:aws:iam::545595341442:mfa/mypaisa-owner-phone
   duration_seconds = 14400
   region = us-east-1

   [profile mypaisa-admin]
   role_arn = arn:aws:iam::545595341442:role/mypaisa-admin
   source_profile = mypaisa-owner
   mfa_serial = arn:aws:iam::545595341442:mfa/mypaisa-owner-phone
   duration_seconds = 3600
   region = us-east-1

   [profile mypaisa-local-api]
   role_arn = arn:aws:iam::545595341442:role/mypaisa-dev-local-api
   source_profile = mypaisa-dev
   region = us-east-1
   ```

   `agent-toolkit`, the profile `tf.sh` and the AWS MCP use by default, now reads and never writes but a plan's lock
   file. Work in dev names `--profile mypaisa-dev` (or `AWS_PROFILE=mypaisa-dev`); a later bootstrap apply names
   `AWS_PROFILE=mypaisa-admin`, whose MFA code must be fresh (an hour at most). `mypaisa-local-api` exists once dev is
   applied.
6. **Check each:** `aws sts get-caller-identity --profile <name>` names the role it should, and asks for the MFA code
   once per session.
7. **Delete root's access keys** (CIS AWS Foundations 1.4), with root's profile, once `mypaisa-dev` and
   `mypaisa-admin` work. First check that root has its own MFA: the first command must print `1`; if it does not,
   stop and assign root an MFA device in the console before going on.

   ```bash
   aws iam get-account-summary --profile mypaisa-root --query SummaryMap.AccountMFAEnabled
   aws iam list-access-keys --profile mypaisa-root
   aws iam delete-access-key --access-key-id <each key's id> --profile mypaisa-root
   ```

   Then remove the `mypaisa-root` profile. Root keeps its own MFA and is not used again.
8. **Apply dev-secrets, then dev**, as `mypaisa-dev`, after reading each plan, or let the release do it (better: the
   release tags the image it deploys `live-dev-<sha>`, which the lifecycle keeps; an image applied from the laptop is
   not tagged). Prod and prod-secrets are applied by CI, through the release workflow (below).

   ```bash
   export AWS_PROFILE=mypaisa-dev TF_VAR_alert_email=<your address>
   infra/scripts/tf.sh dev-secrets plan -out=dev-secrets.tfplan
   infra/scripts/tf.sh dev-secrets show dev-secrets.tfplan
   infra/scripts/tf.sh dev-secrets apply dev-secrets.tfplan
   infra/scripts/tf.sh dev plan -var lambda_image_digest=sha256:<64 hex> -out=dev.tfplan
   infra/scripts/tf.sh dev show dev.tfplan
   infra/scripts/tf.sh dev apply dev.tfplan
   ```

### Releasing (MA-107)

`.github/workflows/release.yml` deploys; nothing else applies prod. It starts when CI passes on a push to `main`,
and ships only when the commit changes something a release ships (`infra/`, `backend/`, `web/`, the release scripts
or the workflow) since the commit prod last ran. Otherwise it stops before AWS and asks nothing.

1. **Dev**, with `mypaisa-ci-dev-deploy`: reads the `lambda` image's digest from the `image-digest-lambda` artifact of
   the CI run on its commit, then, as `mypaisa-ci-image` for the keep step (what IAM enforces is wider: any step of that job can assume it (Planned: MA-421; threat model F-N); no CI role but `ci-image` pushes; `ci-prod-deploy` and `mypaisa-admin` hold `AdministratorAccess` and are not barred from the repository), checks
   that the image is still in ECR and tags it `live-dev-<sha>` (`scripts/release.py image-keep`), so the lifecycle
   keeps it while dev runs it (`bootstrap/ecr.tf`, the last fifty `live-` images); then plans `dev-secrets` and `dev`
   to files, dev's with that digest
   (`-var lambda_image_digest=sha256:<64 hex>`, MA-347), and applies those files. It moves each Lambda's `live` alias,
   the broker triggers' and the api's among them. Then it publishes the web app (PR 3): the exact bytes the `web` job
   fetched (below), synced to the `site_bucket` output (`index.html` and the service worker `no-cache`, hashed assets
   `public, max-age=31536000, immutable`, the association file as `application/json`), then `/` and `/index.html`
   invalidated on `site_distribution_id` (`scripts/release.py web-publish`). Then it runs
   `scripts/smoke.py --env dev --up-to-phase 1`, whose HTTP checks go through `dashboard_url` and `api_url`, so it
   reads the web app just published: `/v1/health` 200, a `/v1` route with no session 401 with `no-store`,
   `/v1/auth/local` and `/docs` 404, the security headers, the association file as JSON, and two unsigned calls to
   Cognito (the fake challenge, and a wrong answer refused). A failed smoke moves the aliases back and stops the run;
   the new web app stays (its rollback is MA-418). Nothing of the web publish runs for prod (MA-418).

   The release does not build the web app. CI's Web job builds the web app afresh on each push to `main` (`--frozen-lockfile`; `web_gates.sh --check-stub` and `--check-csp` and `release.py web-check` on that build) and uploads it as the `web-build` artifact; the release's `web` job fetches that artifact (`release.py web-fetch`), checks it again, and the dev job publishes those exact bytes before the smoke; nothing in `release.yml` installs or builds code. CI's Web job runs only on a push to `main`, with
   `contents: read` and no role, and keeps the artifact 14 days, hidden files included. The release's **web** job
   ("Web app, as CI built it": `contents: read` and `actions: read` only, no environment, no secret, no `id-token`)
   takes the `web-build` of the same CI run the lambda digest comes from (for a run by hand, the newest passing CI
   run of a push of that commit to `main`), refuses anything but exactly one live artifact of that commit and run,
   unpacks it with every path checked, runs the three checks again and hands the files to the dev job. A release by
   hand of a commit whose artifact has expired stops: rerun CI's Web job on that commit, then the release. Prod's plans take no digest: prod has no pool yet (OQ-12).
2. **Prod plan**, with `mypaisa-ci-plan` and no approval: the whole plan of `infra/prod` goes in the run's summary,
   with its digest. Read it there.
3. **Prod**, in the `prod` environment once you approve:
   - plans `infra/prod` again and refuses a plan whose digest is not the one you read;
   - plans `prod-secrets` and refuses anything but a new parameter or a change to a parameter's tags (the same
     rule holds for `dev-secrets`);
   - refuses a release that ships a Lambda while any `/mypaisa-agent/prod/*` parameter is still at version 1;
   - applies both, moves the aliases, then runs the read-only `scripts/smoke.py --env prod --up-to-phase 0`. A failed smoke moves
     every alias back.

A test run by hand (Actions, Release, Run workflow, from `main` once CI is green on it) takes `force_smoke_failure`:
`dev` stops the run before prod, `prod` rolls the aliases back. `python3 scripts/release.py selftest` and
`python3 scripts/smoke.py selftest` hold every refusal, and the infra gate runs both.

The first run applies dev's and prod's empty stacks. Then put prod's values (below). The Lambda stages are proved
on the first Lambda (MA-347).

### After PR 3 merges (Arun)

**Before the first apply**, read the account's API Gateway setting:
`aws apigateway get-account --query cloudwatchRoleArn` (read only). The apply sets the account's logging role to
`mypaisa-dev-api-gateway-logs`, replacing any role named there now; if one is named, say which before it merges.

The release applies dev's hosting on its own. Three steps are yours after it, in this order:

1. **Google's redirect URI.** In Google Cloud, under Clients, the dev web client ("MyPaisa dev web"), Authorised
   redirect URIs, add `https://dashboard-dev.mypaisapp.com/auth/google` exactly as written, and save
   (`docs/backend/auth-design.md` §10 C). Until then Google sign-in on dev is refused by Google.
2. **Seed dev, on your word** (MA-401): `scripts/seed.sh dev`. It writes the made-up household into
   `mypaisa-dev-core` through the seed, the one way data enters dev (`.claude/rules/aws-changes.md`).
3. **Claim each member:** `scripts/seed.sh claim dev <member> --email <their Google address>` for each person, on
   your own terminal. Open each link it prints, on `https://dashboard-dev.mypaisapp.com`, in that person's own
   browser profile, within 30 minutes.

### Putting a value

Terraform makes each parameter with a write-only placeholder (`value_wo`), so no value is ever in state. You
put the real one by hand, after the apply that made the parameter:

```bash
read -rs V && aws ssm put-parameter --overwrite --name /mypaisa-agent/dev/anthropic/api_key --type SecureString --value "$V" && unset V
```

Prod's values go in the same way, from the laptop. The developer role's one exception to its `env=prod` deny is
`ssm:PutParameter` on `/mypaisa-agent/prod/*`, for Arun to put prod's secret values by hand; it never reads,
decrypts, deletes or tags a prod parameter, and Claude never runs it (Arun, 24 Nov 2026, MA-26). The put must
overwrite a parameter Terraform made: a new name under prod's path is refused.

The two Cognito broker keys (MA-109), once `dev-secrets` has made them, are made on the laptop and never shown
(`docs/backend/auth-design.md` §10, step D). Until each is put, its trigger refuses every answer:

```bash
KEY=$(openssl rand -base64 48) && aws ssm put-parameter --overwrite --name /mypaisa-agent/dev/auth/broker_key --type SecureString --value "$KEY" --profile mypaisa-dev; unset KEY
KEY=$(openssl rand -base64 48) && aws ssm put-parameter --overwrite --name /mypaisa-agent/dev/auth/local_broker_key --type SecureString --value "$KEY" --profile mypaisa-dev; unset KEY
```

Never change `value_wo_version`, or any argument of a parameter but its tags, once it exists. A bump sends the
placeholder over the real value; an in-place change sends an empty value
(`.claude/rules/aws-changes.md`).

# AWS changes: Terraform only, the MCP reads, prod through CI

Arun, 24 Oct 2026 (MA-106): "all things on AWS will be controlled using MCP and
applied via terraform only, deployments to prod will be via Github CI".
`ARCHITECTURE.md` §17 holds the design; this file is how to behave.

## The two environments

One account (`545595341442`, `us-east-1`), every component twice:
`mypaisa-dev-<part>` and `mypaisa-prod-<part>`, every resource tagged `env`.
SSM paths are `/mypaisa-agent/dev/...` and `/mypaisa-agent/prod/...`. Dev holds
the owner's own household, loaded from his figures file by his own hand (Arun,
16 Dec 2026, MA-431: "Dev, change the rule"; made-up data until then); prod
holds the household's, through the app. Agents may read dev's data (his answer:
"Agents can read it"), and never carry a figure or a name into a log, a commit,
a Jira comment or a report.

## What to do, and what never to do

| Act | Here |
| --- | --- |
| Read anything in AWS (describe, list, logs, metrics, costs, Terraform state) | the AWS MCP, read-only calls; no asking |
| Create, change or delete any AWS resource | **Terraform only**, in `infra/`; never the console, the CLI, the MCP or a script |
| `terraform plan` for dev or prod | do it, no asking; plan to a file (`-out`) and read the whole plan |
| `terraform apply` on dev | the saved plan file only, after reading it; say what it changes and what it costs before applying |
| `terraform apply` on prod | **never from the laptop**; only the release workflow, after Arun approves in the GitHub `prod` environment |
| `infra/bootstrap` (the CI and developer roles) | applied from the laptop once, and again only when Arun asks |
| Deploy code to prod | only the release workflow from `main`; never `aws lambda update-*` by hand |
| Put a secret value | Arun, by hand, into SSM (`read -rs` then `put-parameter --overwrite`), after the apply that made the parameter; Terraform creates the parameter with a write-only placeholder (`value_wo` and `value_wo_version`, Terraform 1.11 or later and the `hashicorp/aws` provider 5.87 or later), never `value` or `insecure_value`: the AWS provider stores a SecureString's decrypted value in state on every refresh, whatever `ignore_changes` says, and a write-only value is never stored (MA-159). `value_wo_version` is set once and never bumped: a bump sends the placeholder again, over the real value. Every other argument of a secret's parameter but its tags stays fixed too (`description`, `tier`, `type`, `key_id`, `allowed_pattern`, `data_type`, `name`): an in-place change sends an empty value and a replacement writes the placeholder; if one must change, bump `value_wo_version` in that apply and put the value again by hand straight after. A secret is rotated by hand, the same way. Prod's values go in the same way, from the laptop: the developer role's one exception to its `env=prod` deny is `ssm:PutParameter` on `/mypaisa-agent/prod/*`, for Arun to put prod's secret values by hand; it never reads, decrypts, deletes or tags a prod parameter, and Claude never runs it (Arun, 24 Nov 2026, MA-26). A value put before its parameter existed is reported to Arun: he deletes that parameter himself, by hand (an exception to Terraform only, as putting a value is), then the apply makes it, then he puts the value again. Claude never deletes it. Never put a value before Terraform has made its parameter: the create then fails, and importing it would read the value into state |
| Read a secret value | never; code reads it at run time, and nothing prints it |
| Write data into dev | only through the seed or the app. `scripts/seed.sh dev` loads household-v5; the owner's own file (`MYPAISA_SEED_FILE`) and `--replace`, which empties `mypaisa-dev-core` first, are Arun's alone, from his own terminal, refused inside Claude Code (MA-431). Claude never empties or loads dev's table with his figures |
| Write data into prod | only through the app: the app's guided flows and the Excel importer (MA-111), whose workbook may come from Claude Code through the owner's one-time upload link, written only when the owner confirms its dry run in the app (ARCHITECTURE §17.5); no script, no console edit, no MCP call |
| Delete a prod table, bucket or user pool | never; prod's data resources carry `prevent_destroy` and deletion protection |
| Change the `mypaisapp.com` zone or certificate | not here; they belong to `wealth-tracker/infra/terraform/dns/` until MA-97 hands them over; MyPaisa only adds its own records |
| Add anything that costs money | ask first, with the price |

## Drift

If the nightly drift check (MA-108) or a plan shows a difference nobody made in
Terraform, do not "fix" it in AWS. Say what changed, then bring it back through
Terraform: import it (never a secret's parameter: that reads its value into
state), change the code to match, or let the next apply put it right, as Arun
chooses. For a secret's parameter, changing the code to match is the only way that
keeps the value without putting it again; a plain apply over a drifted
argument sends an empty value, so apply with `value_wo_version` bumped and
put the value again by hand straight after. A prod release waits while a
secret's parameter has drifted.

## Names and text

No em dashes in AWS resource names, tags or descriptions; use hyphens.

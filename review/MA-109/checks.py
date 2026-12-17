"""MA-109's ledger checks that read the records (review round 1). Each exits 0 while its fix holds.

    python3 review/MA-109/checks.py <name>
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def text(path: str) -> str:
    return re.sub(r"\s+", " ", (ROOT / path).read_text(encoding="utf-8"))


def row(key: str) -> dict:
    return next(r for r in json.loads((ROOT / "docs/trace.json").read_text())["items"] if r["key"] == key)


JOIN_FRAGMENT = "the invite link as /join#t=<token> on the picked boards (auth-design \u00a71.3, [S5]; MA-32 moves the route)"


def listed_or_drawn(key: str, item: str) -> bool:
    """Lesson 6: a to-do item holds while it is listed, and once done only by the row's own `Drawn: <item>` note."""
    r = row(key)
    return item in r.get("undrawn", []) or f"Drawn: {item}" in r["notes"]


def has(path: str, needle: str) -> bool:
    return needle in text(path)


RECORDS = ("ARCHITECTURE.md", "PLAN.md", "README.md", "TECH_STACK.md", "docs/backend/auth-design.md",
           "docs/security/threat-model.md", "docs/security/standards-map.md", "infra/README.md")

# Phrases a record may carry when it quotes the decision, not the state (OQ-14's question and its answer).
QUOTED = ("Retire root now", "retire root first, before any apply", "root is retired afterwards")


def unquoted(path: str) -> str:
    t = text(path)
    for q in QUOTED:
        t = t.replace(q, "")
    return t


ROOT_RETIRED = re.compile(r"\broot\b[^.;:|]{0,40}?\b(?<!being )retired\b|\bretired\s+root\b", re.I)
ROOT_ONCE = re.compile(
    r"\b(applied\s+(bootstrap\s+)?once|appl(y|ies)\s+(bootstrap|it)\s+(only\s+)?once|bootstrap\s+once\s+as\s+root"
    r"|once\s+as\s+root|applied\s+bootstrap\s+(twice|three\s+times)|the\s+last\s+thing\s+root\s+does)\b",
    re.I,
)
# Code comments that repeat what the records say (MA-109 review R4-a3, R4-a7).
COMMENTS = ("infra/bootstrap/roles.tf", "infra/bootstrap/ecr.tf", "infra/bootstrap/prod_guard.tf", ".github/workflows/release.yml")
ONLY_TO_TAG = re.compile(r"\b(only|just|solely)\s+to\s+tag\b|for\s+the\s+(keep\s+step|live-dev-\S*\s+tag|tag)\s+alone|only\s+for\s+the\s+keep\s+step|for\s+that\s+one\s+step", re.I)
WIDER = "any step of that job can assume it"
# The phrase R3-b2 removed from MA-109's description and notes.
OLD_TESTS = re.compile(r"sign-in\s+tests\s+in\s+dev\s+move", re.I)


CHECKS = {
    # R1-b1: prod's pool has its own story, and MA-109 says what it leaves.
    "b1": lambda: row("MA-418")["epic"] == "MA-10" and "Left: prod's pool (MA-418)" in row("MA-109")["notes"],
    # R1-b2: MA-109's notes record the broker and the 13 Dec decisions.
    "b2": lambda: "Settled: The laptop's Cognito" in row("MA-109")["notes"]
    and "custom-auth triggers verify Google's ID token" not in row("MA-109")["notes"],
    # R1-b3: MA-185 owns real sign-in and lists the claim page and Apple's place to draw.
    # Lesson 6 (14 Dec 2026, MA-185 round 2): listed as undrawn, or the row's notes say it was drawn.
    "b3": lambda: "Not built here: real sign-in" not in row("MA-185")["notes"]
    and listed_or_drawn("MA-185", "the claim page (MA-416)"),
    # R1-b4: the bearer half moved from MA-75 to MA-168, on both rows.
    "b4": lambda: "access token" not in row("MA-75")["summary"] and "bearer" in row("MA-168")["notes"],
    # R1-b5, R1-b6: the partly built stories claim their code.
    "b5": lambda: "infra/modules/mypaisa/main.tf" in row("MA-393")["code"],
    "b6": lambda: "scripts/release.py" in row("MA-347")["code"],
    # R1-c1: the design's owner steps point at infra/README.md and hold no access key or 12-hour session.
    "c1": lambda: has("docs/backend/auth-design.md", "infra/README.md")
    and not has("docs/backend/auth-design.md", "duration_seconds = 43200")
    and not re.search(r"create one access key", text("docs/backend/auth-design.md"), re.I),
    # R1-c2: the break-glass role is in every security record, and the map counts four admin roles.
    "c2": lambda: all(has(f, "mypaisa-admin") for f in ("docs/security/threat-model.md", "docs/security/standards-map.md", "ARCHITECTURE.md"))
    and has("docs/security/standards-map.md", "Four roles hold `AdministratorAccess`"),
    # R1-c3: what this PR built is no longer called unbuilt.
    "c3": lambda: not has("ARCHITECTURE.md", "Until MA-393 turns the TTL on") and not has("docs/security/threat-model.md", "Nothing of it is built"),
    # R1-c4: the api host is a REST API (MA-229), not an HTTP API.
    "c4": lambda: not re.search(r"HTTP API", text("docs/backend/auth-design.md")),
    # R1-c5 to R1-c8: no record keeps the session on the api's host, the old invite path or the unversioned routes.
    "c5": lambda: not re.search(r"session cookie on the api'?s host|cookie reaches the api host", text("ARCHITECTURE.md")),
    "c6": lambda: not re.search(r"/join/<token>|`/auth/nonce`", text("PLAN.md")),
    "c7": lambda: not re.search(r"/join/<token>|`/auth/nonce`", text("TECH_STACK.md")),
    "c8": lambda: not has("README.md", "Never create an IAM user") and has("README.md", "--profile mypaisa-dev"),
    # Round 2.
    # R2-a5: README names the sign-in routes only as /v1/auth/*, never the old unversioned form.
    # MA-426 added the web app's own return page, <origin>/auth/google, which is not an api route; the check still
    # refuses any other /auth/... route named without its /v1 (lesson 22: the old refusals stay, in selftest)
    "a5": lambda: has("README.md", "/v1/auth/*") and not re.search(r"(?<!/v1)(?<!mypaisapp\.com)(?<!<origin>)/auth/(nonce|google|apple|passkey)", text("README.md")),
    # R2-b1: MA-109's summary is what it builds (the pools and the broker), not the whole sign-in.
    "r2b1": lambda: "broker" in row("MA-109")["summary"] and "Apple" not in row("MA-109")["summary"],
    # R2-b2: Apple in a browser has its own story, named on MA-109 and MA-185, and MA-185 no longer promises it.
    "r2b2": lambda: row("MA-419")["epic"] == "MA-10" and "MA-419" in row("MA-109")["notes"]
    and "MA-419" in row("MA-185")["notes"] and "Apple" not in row("MA-185")["summary"],
    # R2-b3: MA-143 leaves prod's client to MA-418 and cites the build order to the design, not OQ-5.
    "r2b3": lambda: "prod half finishes" not in row("MA-143")["notes"] and "MA-418" in row("MA-143")["notes"]
    and "reviewed code" in row("MA-143")["summary"],
    # R2-b4: MA-144's summary has the web app on its own host's /v1/*.
    "r2b4": lambda: "/v1/*" in row("MA-144")["summary"] and "dashboard host" in row("MA-144")["summary"]
    and not re.search(r"web app[^;]*(api(-dev)?\.mypaisapp\.com|\(-dev\)\.mypaisapp\.com|the api host)", row("MA-144")["summary"]),
    # R2-b5: the drawn invite route stays /join/<token> in the notes; the fragment is an undrawn item MA-32 moves.
    # Lesson 6 (14 Dec 2026, MA-185 round 2): MA-185's item may now be drawn, and its Drawn: note is the one place its
    # notes may name the fragment.
    "r2b5": lambda: "#t=" not in row("MA-185")["notes"].replace("Drawn: " + JOIN_FRAGMENT, "")
    and "#t=" not in row("MA-32")["notes"].split("Moves its invite route")[0]
    and any("/join#t=<token>" in u for u in row("MA-32").get("undrawn", []))
    and listed_or_drawn("MA-185", JOIN_FRAGMENT),
    # R2-b6: MA-185 lists the claim refused for an already linked Google account as still to draw.
    # Lesson 6 (14 Dec 2026, MA-185 round 2): listed as undrawn, or the row's notes say it was drawn.
    "r2b6": lambda: any("already_linked" in u for u in row("MA-185").get("undrawn", []))
    or "Drawn: the claim refused: this Google account already holds another member (409 already_linked" in row("MA-185")["notes"],
    # R2-b7: MA-417 takes the local api's start-up refusal from MA-415.
    "r2b7": lambda: "Takes from MA-415" in row("MA-417")["notes"] and "6.2" in row("MA-417")["notes"],
    # R2-c1: no record calls root retired while the laptop still holds root's keys.
    "r2c1": lambda: not any(ROOT_RETIRED.search(unquoted(f)) for f in RECORDS + COMMENTS),
    # R2-c2 and R3-c1: the records give root's bootstrap applies one phrase and say who applies after; none says once.
    "r2c2": lambda: all(has(f, "Root applied bootstrap from the laptop on 13 Dec 2026") for f in ("ARCHITECTURE.md", "PLAN.md", "infra/README.md"))
    and not any(ROOT_ONCE.search(unquoted(f)) for f in RECORDS),
    # R2-c3: the reverted image-tag grant is no accepted risk any more; ci-image tags dev's image.
    "r2c3": lambda: not re.search(r"ci-dev-deploy[^.|]{0,80}(PutImage|may put|puts? (an|the) image)", text("docs/security/threat-model.md"))
    and has("docs/security/threat-model.md", "assumes `mypaisa-ci-image` only to tag dev's image"),
    # R2-c4: mypaisa-admin is assumable from the console too, in every copy.
    "r2c4": lambda: not any(has(f, "assumable by `mypaisa-owner` from the laptop") for f in ("ARCHITECTURE.md", "PLAN.md", "README.md", "TECH_STACK.md", "docs/backend/auth-design.md", "docs/security/threat-model.md", "docs/security/standards-map.md"))
    and all(has(f, "from its CLI sign-in on this laptop or its console session") for f in ("ARCHITECTURE.md", "PLAN.md", "docs/security/threat-model.md")),
    # R2-c5: what MA-415 and MA-347 built is marked built.
    "r2c5": lambda: not has("docs/security/threat-model.md", "Planned: `local_api_role.tf`") and has("docs/backend/auth-design.md", "local_api_role.tf"),
    # R2-c6: the decisions' Runtime row has no Lambda authorizer.
    "r2c6": lambda: has("ARCHITECTURE.md", "no Lambda authorizer (`CurrentMember`)"),
    # Round 3.
    # R3-c3: every record that says the dev job assumes ci-image only to tag also says what IAM enforces.
    "r3c3": lambda: all(
        len(ONLY_TO_TAG.findall(text(f))) <= text(f).count(WIDER) for f in RECORDS + COMMENTS
    ),
    # R3-b2: MA-109 leaves iOS sign-in to MA-168 and dev sign-in to PR 3.
    "r3b2": lambda: "iOS sign-in (MA-168)" in row("MA-109")["notes"] and "PR 3" in row("MA-109")["notes"]
    and not OLD_TESTS.search(row("MA-109")["notes"]),
    # R3-b3: MA-143 no longer claims prod's Google web client.
    "r3b3": lambda: "dev's Google web client" in row("MA-143")["summary"]
    and all(re.search(r"prod's (Google )?web client (comes )?with MA-418", t) and not re.search(r"(each|every|per) environment's Google (iOS and )?web client|prod's and dev's Google web clients|Google (iOS and )?web clients per environment", t, re.I)
            for t in (row("MA-143")["summary"], text("PLAN.md")[text("PLAN.md").index("Google's clients (MA-143)"):][:400])),
    # Round 4.
    # R4-b2: README and TECH_STACK give MA-143 only each environment's iOS client and dev's web client.
    "r4b2": lambda: not re.search(r"Each environment has its own Google iOS and web clients|Two Google clients per environment|A Services ID per environment\*\* \(MA-143|in that environment's SSM path; the token verified in Cognito's custom-auth trigger", text("README.md") + text("TECH_STACK.md"))
    and has("TECH_STACK.md", "in reviewed code and Terraform, not SSM (OQ-5)"),
}

def selftest() -> int:
    """Each case plants a fault in the text the check reads and expects the check to refuse it."""
    global text, row
    real_text, real_row = text, row
    cases = [
        ("r2c1", "README.md", "Root is retired as of 13 Dec 2026."),
        ("r2c1", "infra/README.md", "root was retired from the laptop."),
        ("r2c1", "PLAN.md", "Root has been retired, and its keys deleted."),
        ("r2c2", "README.md", "Bootstrap was applied once from the laptop, by root."),
        ("r2c2", "infra/README.md", "Apply bootstrap once as root, the last thing root does."),
        ("r2c2", "ARCHITECTURE.md", "Root applied bootstrap twice on 13 Dec 2026."),
        ("r2c1", "README.md", "Root is now retired."),
        ("r2c1", "README.md", "The root user is retired."),
        ("r2c1", "README.md", "MA-415 retired root."),
        ("r2c1", "infra/bootstrap/roles.tf", "# Root retired from daily use."),
        ("r2c2", "README.md", "Root applies it once."),
        ("r2c2", "README.md", "Root applied bootstrap three times."),
        ("r2c2", "README.md", "root applies bootstrap only once."),
        ("r3c3", "README.md", "The dev job assumes it just to tag the image."),
        ("r3c3", "README.md", "The dev job assumes it only for the keep step."),
        ("r3c3", "infra/bootstrap/prod_guard.tf", "# assumed for the tag alone"),
        ("a5", "README.md", "The page calls /auth/google with the token."),
        ("a5", "README.md", "then POST /auth/nonce for a nonce"),
        ("a5", "README.md", "the api's /auth/passkey routes"),
    ]
    bad = 0
    for name, path, planted in cases:
        text = lambda f, _p=path, _x=planted: real_text(f) + (" " + _x if f == _p else "")
        ok = CHECKS[name]()
        print(f"{'ok   ' if not ok else 'WRONG'} {name} refuses {planted!r} in {path}")
        bad += ok
    text = real_text
    m = dict(real_row("MA-144"))
    m["summary"] = "The iOS app and the web app reach each environment's /v1/* through api(-dev).mypaisapp.com, the api host"
    row = lambda k: m if k == "MA-144" else real_row(k)
    ok = CHECKS["r2b4"]()
    print(f"{'ok   ' if not ok else 'WRONG'} r2b4 refuses the web app on the api host")
    bad += ok
    rows_cases = [
        ("r3b2", "MA-109", "notes", " Sign-in tests in dev move to MA-185 and MA-168."),
        ("r3b3", "MA-143", "summary", "Prod's and dev's Google web clients, "),
        ("r3b3", "MA-143", "summary", "Each environment's Google iOS and web clients; "),
    ]
    for name, key, field, planted in rows_cases:
        m2 = dict(real_row(key))
        m2[field] = (m2[field] + planted) if field == "notes" else (planted + m2[field])
        row = lambda k, _k=key, _m=m2: _m if k == _k else real_row(k)
        ok = CHECKS[name]()
        print(f"{'ok   ' if not ok else 'WRONG'} {name} refuses {planted.strip()!r} in {key}'s {field}")
        bad += ok
    # Lesson 6's rebuilds (14 Dec 2026): each item's Drawn: note taken out, with the item not listed, is refused; and the
    # fragment named anywhere in MA-185's notes but its Drawn: note is refused.
    drops = [
        ("b3", "Drawn: the claim page (MA-416)."),
        ("r2b5", "Drawn: " + JOIN_FRAGMENT),
        ("r2b6", "Drawn: the claim refused: this Google account already holds another member (409 already_linked"),
    ]
    for name, note in drops:
        m3 = dict(real_row("MA-185"))
        m3["notes"] = m3["notes"].replace(note, "")
        m3["undrawn"] = []
        row = lambda k, _m=m3: _m if k == "MA-185" else real_row(k)
        ok = CHECKS[name]()
        print(f"{'ok   ' if not ok else 'WRONG'} {name} refuses MA-185 with its item neither listed nor drawn")
        bad += ok
    m4 = dict(real_row("MA-185"))
    m4["notes"] = m4["notes"] + " Invites now open at /join#t=."
    row = lambda k: m4 if k == "MA-185" else real_row(k)
    ok = CHECKS["r2b5"]()
    print(f"{'ok   ' if not ok else 'WRONG'} r2b5 refuses the fragment outside MA-185's Drawn: note")
    bad += ok
    row = real_row
    cases += [None] * (len(rows_cases) + len(drops) + 1)
    print(f"checks selftest: {len(cases) + 1} cases, {bad} wrong")
    return 1 if bad else 0


if __name__ == "__main__":
    if sys.argv[1:] == ["selftest"]:
        sys.exit(selftest())
    name = sys.argv[1] if len(sys.argv) > 1 else ""
    if name not in CHECKS:
        sys.exit(f"unknown check {name!r}; one of {', '.join(CHECKS)}")
    ok = CHECKS[name]()
    print(f"{name}: {'holds' if ok else 'BROKEN'}")
    sys.exit(0 if ok else 1)

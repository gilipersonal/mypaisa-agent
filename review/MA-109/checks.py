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


def has(path: str, needle: str) -> bool:
    return needle in text(path)


CHECKS = {
    # R1-a1: the image an environment runs is kept: a lifecycle rule keeps `live-` tags ahead of the count rules.
    "ecr_live": lambda: bool(re.search(r'tagPrefixList\s*=\s*\["live-"\]', (ROOT / "infra/bootstrap/ecr.tf").read_text())),
    # R1-b1: prod's pool has its own story, and MA-109 says what it leaves.
    "b1": lambda: row("MA-418")["epic"] == "MA-10" and "Left: prod's pool (MA-418)" in row("MA-109")["notes"],
    # R1-b2: MA-109's notes record the broker and the 13 Dec decisions.
    "b2": lambda: "Settled: The laptop's Cognito" in row("MA-109")["notes"]
    and "custom-auth triggers verify Google's ID token" not in row("MA-109")["notes"],
    # R1-b3: MA-185 owns real sign-in and lists the claim page and Apple's place to draw.
    "b3": lambda: "Not built here: real sign-in" not in row("MA-185")["notes"]
    and "the claim page (MA-416)" in row("MA-185").get("undrawn", []),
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
}

if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else ""
    if name not in CHECKS:
        sys.exit(f"unknown check {name!r}; one of {', '.join(CHECKS)}")
    ok = CHECKS[name]()
    print(f"{name}: {'holds' if ok else 'BROKEN'}")
    sys.exit(0 if ok else 1)

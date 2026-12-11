"""MA-27's fixed-list checks that read records, not code (review/MA-27/fixed.json). Each exits 0 while its fix holds.

python3 review/MA-27/checks.py <name>"""

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def flat(path: str) -> str:
    return " ".join((ROOT / path).read_text().split())


def status() -> bool:
    """r1-c2: every record status the web uses is one the backend has (ARCHITECTURE 4.1), and 'open' is one of them."""
    web = (ROOT / "web/src/lib/stub/household.ts").read_text()
    m = re.search(r"type RecordStatus\s*=\s*([^;]+);", web)
    if m is None:
        print("no RecordStatus type in the web stub")
        return False
    web_values = set(re.findall(r"'([a-z]+)'", m.group(1)))
    out = subprocess.run(
        ["uv", "run", "--directory", "backend", "python", "-c",
         "from mypaisa_agent.domain.records import RecordStatus as S; print(' '.join(s.value for s in S))"],
        capture_output=True, text=True, check=True, cwd=ROOT,
    )
    backend = set(out.stdout.split())
    print("web", sorted(web_values), "backend", sorted(backend))
    return bool(web_values) and "open" in backend and web_values <= backend and "active" not in backend


def notes() -> bool:
    """r1-b1, r1-b2: MA-27's and MA-33's rows say what was built and what is left, with each owner."""
    rows = {r["key"]: r for r in json.loads((ROOT / "docs/trace.json").read_text())["items"]}
    ma27, ma33 = rows["MA-27"]["notes"], rows["MA-33"]["notes"]
    need27 = ["Built", "Left", "MA-110", "MA-393", "MA-388", "MA-28", "MA-75"]
    need33 = ["Built", "Left", "Settled by the plan"]
    missing = [k for k in need27 if k not in ma27] + [k for k in need33 if k not in ma33]
    print("missing:", missing)
    return not missing


def serde_check() -> bool:
    """r1-d1: MA-270's r1-b3 check refuses every phrasing of the fault and passes on PLAN as it is."""
    entry = next(e for e in json.loads((ROOT / "review/MA-270/fixed.json").read_text()) if e["id"] == "r1-b3")
    first = entry["check"]["run"].split(" && ")[0]
    plan = (ROOT / "PLAN.md").read_text()
    faults = ['model_dump(mode="json")', "model_dump(mode='json')", "model_dump(mode = \"json\")", "model_dump_json()"]
    ok = True
    with tempfile.TemporaryDirectory() as d:
        def run(text: str) -> int:
            (Path(d) / "PLAN.md").write_text(text)
            return subprocess.run(first, shell=True, cwd=d, capture_output=True, check=False).returncode

        if run(plan) != 0:
            print("the check fails on PLAN as it is")
            ok = False
        for f in faults:
            if run(plan + "\nThe serde uses " + f + ".\n") == 0:
                print("passed a fault:", f)
                ok = False
        if run(plan.replace("each field read from the model", "each model dumped")) == 0:
            print("passed with the phrase gone")
            ok = False
    return ok


def threat() -> bool:
    """r1-d2: the threat model calls MA-27's work built in part, and no row still plans the write service."""
    t = flat("docs/security/threat-model.md")
    n = len(re.findall(r"Built in part \(MA-27[,)]", t))  # MA-27 itself, never MA-270
    bad = "write service planned" in t
    print("built in part (MA-27):", n, "write service planned:", bad)
    return n >= 4 and not bad


def wealth() -> bool:
    """r1-d5: the wealth rule reads the same in every record; nothing says MA-388 adds it."""
    phrase = ("`wealth` imports only `domain` (MA-27); `domain`, `repositories`, `registry` and `core` never import "
              "`wealth` (MA-27)")
    files = ["ARCHITECTURE.md", "docs/backend/home-slice-design.md", "backend/CLAUDE.md", "CLAUDE.md"]
    ok = True
    for f in files:
        t = flat(f)
        if phrase not in t:
            print("missing the phrase:", f)
            ok = False
        if "MA-388 adds that `wealth`" in t:
            print("still says MA-388 adds it:", f)
            ok = False
    return ok


if __name__ == "__main__":
    checks = {"status": status, "notes": notes, "serde_check": serde_check, "threat": threat, "wealth": wealth}
    sys.exit(0 if checks[sys.argv[1]]() else 1)

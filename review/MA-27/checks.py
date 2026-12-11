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


def _row(text: str, letter: str, title: str) -> str:
    """The threat model's row whose first two cells are `letter` and a title starting with `title`."""
    for line in text.splitlines():
        cells = [c.strip() for c in line.split("|")]
        if len(cells) > 3 and cells[1] == letter and cells[2].startswith(title):
            return line
    return ""


def threat() -> bool:
    """r1-d2: every place round 1 changed in the threat model says what MA-27 built, each by its own needle; row E says
    the viewer rule as 4.5 does (MA-27 round 2, R2-d1, R2-d5)."""
    raw = (ROOT / "docs/security/threat-model.md").read_text()
    intro = " ".join(raw.split("\n## ")[0].split())
    rows = {
        "A5": _row(raw, "A5", "The audit log"),
        "R write": _row(raw, "R", "A write with no audit row"),
        "T": _row(raw, "T", "A write crosses households"),
        "R edited": _row(raw, "R", "An audit row edited"),
        "E": _row(raw, "E", "One member reads another household"),
    }
    faults = [name + " row not found" for name, line in rows.items() if not line]
    if "built in part since MA-27" not in intro or "services/records.py" not in intro:
        faults.append("the opening does not list MA-27's records and services/records.py as built in part")
    for name in ("A5", "T", "R edited"):
        if not re.search(r"(?i)built in part \(MA-27[,)]", rows[name]):
            faults.append(name + " does not say built in part (MA-27)")
    if not re.search(r"(?i)built in part \(MA-27, MA-33\)", rows["E"]):
        faults.append("E does not say built in part (MA-27, MA-33)")
    if "MA-28" not in rows["R write"] or re.search(r"MA-27[^|]*written around", rows["R write"]):
        faults.append("R's gap gives the write-around test to MA-27, or not to MA-28")
    if "none in detail" in rows["E"] or "share" not in rows["E"]:
        faults.append("E does not say a viewer reads what members share")
    if re.search(r"(?i)planned[^|]*write service[^|]*\(MA-27", raw):
        faults.append("a cell still plans MA-27's write service")
    print("faults:", faults)
    return not faults


def wealth() -> bool:
    """r1-d5: the wealth rule reads the same in every record; no record gives wealth to MA-388, in any wording
    (MA-27 round 2, R2-d2)."""
    phrase = ("wealth imports only domain (MA-27); domain, repositories, registry and core never import "
              "wealth (MA-27)")
    files = ["ARCHITECTURE.md", "docs/backend/home-slice-design.md", "backend/CLAUDE.md", "CLAUDE.md"]
    wrong = re.compile(r"MA-388 adds[^.]*wealth|wealth/? \(from MA-388\)|wealth/? \(MA-388\)|will set wealth/?")
    ok = True
    for f in files:
        t = flat(f).replace(chr(96), "")
        if phrase not in t:
            print("missing the phrase:", f)
            ok = False
        hit = wrong.search(t)
        if hit:
            print("gives wealth to MA-388:", f, repr(hit.group(0)))
            ok = False
    return ok


def plan_card() -> bool:
    """r1-b2: MA-33's PLAN bullet no longer says the card names the owner; the card is MA-203's."""
    plan = (ROOT / "PLAN.md").read_text().split("\n")
    bullets: dict[str, str] = {}
    key = None
    for line in plan:
        m = re.match(r"- .*\((MA-\d+)\)", line)
        if line.startswith("- "):
            key = m.group(1) if m else None
            if key:
                bullets[key] = line
        elif key and line.startswith("  "):
            bullets[key] += " " + line.strip()
        else:
            key = None
    ma33, ma203 = bullets.get("MA-33", ""), bullets.get("MA-203", "")
    print("MA-33:", bool(ma33), "MA-203:", bool(ma203))
    return bool(ma33) and "card names the owner" not in ma33 and "card names the owner" in ma203


def _rows() -> dict[str, dict]:
    return {r["key"]: r for r in json.loads((ROOT / "docs/trace.json").read_text())["items"]}


def _missing(text: str, needles: list[str], name: str) -> list[str]:
    return [f"{name} lacks {n}" for n in needles if n not in text]


def reversal() -> bool:
    """r2-b1: the reversal event is MA-205's with its phase an open question; MA-27's row no longer says it has no
    story; MA-34 and MA-309 say their Undo waits on it."""
    rows = _rows()
    faults = []
    if "no story yet" in rows["MA-27"]["notes"] and "reversal" in rows["MA-27"]["notes"].split("no story yet")[0][-80:]:
        faults.append("MA-27 still says reversals have no story")
    faults += _missing(rows["MA-27"]["notes"], ["MA-205"], "MA-27")
    if not any(q.startswith("Reversal phase") for q in rows["MA-205"].get("open", [])):
        faults.append("MA-205 has no open question on the reversal's phase")
    for k in ("MA-34", "MA-309"):
        faults += _missing(rows[k]["notes"], ["MA-205"], k)
    print("faults:", faults)
    return not faults


def left_lists() -> bool:
    """r2-b2, r2-b4: MA-27's and MA-33's rows name every story they leave work to, MA-394 and the masking owners
    included; MA-388 takes the viewer's masked overview, and MA-396 owns the rest."""
    rows = _rows()
    faults = _missing(rows["MA-27"]["notes"], ["MA-110", "MA-393", "MA-394", "MA-388", "MA-396", "MA-75", "MA-28",
                                               "MA-397", "MA-197", "MA-205", "MA-94"], "MA-27")
    faults += _missing(rows["MA-33"]["notes"], ["MA-395", "MA-32", "MA-110", "MA-388", "MA-396", "MA-398", "MA-75",
                                                "MA-206", "MA-203"], "MA-33")
    faults += _missing(rows["MA-388"]["notes"].lower(), ["viewer", "mask"], "MA-388")
    if "4.5" not in rows["MA-388"]["arch"]:
        faults.append("MA-388 does not cite 4.5")
    for k in ("MA-396", "MA-397", "MA-398"):
        if k not in rows:
            faults.append(k + " has no row")
    print("faults:", faults)
    return not faults


def sharing() -> bool:
    """r2-b3: a member's opt-in to share their detail has its story, with UI and the joint-record question open, and
    the records name it."""
    rows = _rows()
    r = rows.get("MA-395")
    faults = ["MA-395 has no row"] if r is None else []
    if r is not None:
        if not r["ui"] or r["design"] != "todo":
            faults.append("MA-395 is not a UI story waiting on its boards")
        if not any(q.startswith("Joint record") for q in r.get("open", [])):
            faults.append("MA-395 lacks the joint-record question")
    faults += _missing(flat("ARCHITECTURE.md"), ["MA-395"], "ARCHITECTURE")
    print("faults:", faults)
    return not faults


def ma394() -> bool:
    """r2-b5: MA-394 carries the idempotency item's schema check in its row and PLAN, and 4.1 plans a replay told
    what it made."""
    rows = _rows()
    faults = _missing(rows["MA-394"]["notes"], ["schema_version"], "MA-394's row")
    plan = flat("PLAN.md")
    i = plan.find("(MA-394")
    if i < 0 or "schema_version" not in plan[i:i + 600]:
        faults.append("MA-394's PLAN bullet lacks the schema check")
    if "Planned (MA-394)" not in flat("ARCHITECTURE.md"):
        faults.append("ARCHITECTURE has no Planned (MA-394) line")
    print("faults:", faults)
    return not faults


def docstrings() -> bool:
    """r2-f3: the write service says an edited record or event disagrees with its audit row, found by MA-397, and
    never that such an edit breaks the hash chain."""
    t = " ".join((ROOT / "backend/src/mypaisa_agent/services/records.py").read_text().split())
    faults = []
    if "MA-397" not in t:
        faults.append("no MA-397")
    if re.search(r"(owners|date)[^.]*breaks the (hash )?chain", t):
        faults.append("still says an edit to a record or event breaks the chain")
    print("faults:", faults)
    return not faults


if __name__ == "__main__":
    checks = {"status": status, "notes": notes, "serde_check": serde_check, "threat": threat, "wealth": wealth, "plan_card": plan_card, "reversal": reversal, "left_lists": left_lists, "sharing": sharing, "ma394": ma394, "docstrings": docstrings}
    sys.exit(0 if checks[sys.argv[1]]() else 1)

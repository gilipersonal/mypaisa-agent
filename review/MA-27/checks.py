"""MA-27's fixed-list checks that read records, not code (review/MA-27/fixed.json). Each exits 0 while its fix holds.

python3 review/MA-27/checks.py <name>

MA27_CHECKS_ROOT points the record checks at a copy of the repo (`settled` plants its copies this way); unset, they
read the repo this file is in."""

import ast
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import tokenize
from pathlib import Path

ROOT = Path(os.environ.get("MA27_CHECKS_ROOT") or Path(__file__).resolve().parents[2])
HERE = Path(__file__).resolve()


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


def _cells(text: str, letter: str, title: str) -> list[str]:
    """The cells of the threat model's row whose first two cells are `letter` and a title starting with `title`."""
    for line in text.splitlines():
        cells = [c.strip() for c in line.split("|")]
        if len(cells) > 3 and cells[1] == letter and cells[2].startswith(title):
            return cells
    return []


def _row(text: str, letter: str, title: str) -> str:
    return " | ".join(_cells(text, letter, title))


BUILT = r"(?i)built( in part)? \(MA-27"


def _clauses(text: str) -> list[str]:
    """Text cut into sentences and clauses: at a blank line, at a full stop, a semicolon or a colon followed by a
    space, and at each table cell."""
    out = []
    for para in re.split(r"\n\s*\n", text):
        out += [c for c in re.split(r"(?<=[.;:])\s+|\s*\|\s*", " ".join(para.split())) if c]
    return out


def _prose(path: Path) -> str:
    """A Python file's words: every string in it (its docstrings and messages) and every comment, each its own
    paragraph, so no sentence runs on into code."""
    src = path.read_text()
    words = [n.value for n in ast.walk(ast.parse(src)) if isinstance(n, ast.Constant) and isinstance(n.value, str)]
    words += [t.string.lstrip("#") for t in tokenize.generate_tokens(io.StringIO(src).readline)
              if t.type == tokenize.COMMENT]
    return "\n\n".join(words)


BREAK_CHAIN = re.compile(r"(?i)\bbr(eak|oke)")


def _chain_faults(text: str, where: str) -> list[str]:
    """Each clause that says the chain breaks says it of an audit row (r2-f3, R3-a4): an edit to a record, an event,
    an owner or a date leaves its audit row as it was and breaks no chain."""
    return [f"{where} says the chain breaks with no audit row: {c[:160]!r}" for c in _clauses(text)
            if BREAK_CHAIN.search(c) and re.search(r"(?i)\bchain", c) and "audit row" not in c.lower()]


def threat() -> bool:
    """r1-d2: every place round 1 changed in the threat model says what MA-27 built, each by its own needle; row E says
    the viewer rule as 4.5 does (MA-27 round 2, R2-d1, R2-d5); row R's gap gives the write-around test to MA-28 alone,
    and the edited-row R row says the chain breaks only when an audit row is edited and that the rows after an edit can
    be re-chained (R3-a3). Built or built in part (MA-27 ...) both pass, so the row can move on (R3-a5)."""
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
    if not re.search(r"(?i)built( in part)? since MA-27", intro) or "services/records.py" not in intro:
        faults.append("the opening does not list MA-27's records and services/records.py as built")
    for name in ("A5", "T", "R edited"):
        if not re.search(BUILT + r"[,)]", rows[name]):
            faults.append(name + " does not say built (in part) (MA-27")
    if not re.search(BUILT + r", MA-33\)", rows["E"]):
        faults.append("E does not say built (in part) (MA-27, MA-33)")
    gap = (_cells(raw, "R", "A write with no audit row") + [""] * 6)[5]
    if "MA-28's" not in gap or "MA-27" in gap:
        faults.append(f"R's gap does not give the write-around test to MA-28 alone: {gap[:200]!r}")
    if "none in detail" in rows["E"] or "a viewer the records of members who share their detail" not in rows["E"]:
        faults.append("E does not say a viewer reads the records of members who share their detail")
    edited = " ".join(rows["R edited"].split())
    if "breaks only when an audit row is edited" not in edited:
        faults.append("the edited-row R row does not say the chain breaks only when an audit row is edited")
    if "re-chain" not in edited:
        faults.append("the edited-row R row does not say the rows after an edit can be re-chained")
    faults += _chain_faults(rows["R edited"], "the edited-row R row")
    if re.search(r"(?i)planned[^|]*write service[^|]*\(MA-27", raw):
        faults.append("a cell still plans MA-27's write service")
    print("faults:", faults)
    return not faults


def _naming_wealth(clause: str) -> bool:
    """The clause names the wealth package: `wealth`, not inside a path such as lib/wealth/ or a word such as
    whole-wealth."""
    return re.search(r"(?i)(?<![\w/-])wealth\b", clause) is not None


def wealth() -> bool:
    """r1-d5: the wealth rule reads the same in every record; no record gives wealth to MA-388, in any wording
    (MA-27 round 2, R2-d2): no clause names wealth with MA-388 and without MA-27 (R3-a6)."""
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
        for c in _clauses(t):
            if _naming_wealth(c) and "MA-388" in c and "MA-27" not in c:
                print("gives wealth to MA-388:", f, repr(c[:200]))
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


def _settled(row: dict, question: str) -> bool:
    """A question listed in the row's `open`, or settled: `Settled: <its words up to the first colon>` in its notes
    (plan-sync rule 6, lesson 6)."""
    return (any(q.startswith(question + ":") for q in row.get("open", []))
            or f"Settled: {question}" in row.get("notes", ""))


def reversal() -> bool:
    """r2-b1, R3-b2: the reversal event is MA-205's, its phase a question on MA-205, MA-201 and MA-309 alike (lesson
    18), each listing it or saying it is settled (R3-a5); MA-27's row no longer says it has no story; MA-34's Undo
    waits on MA-205's question, and its notes no longer give the reversal to MA-34 ("with this story")."""
    rows = _rows()
    faults = []
    if "no story yet" in rows["MA-27"]["notes"] and "reversal" in rows["MA-27"]["notes"].split("no story yet")[0][-80:]:
        faults.append("MA-27 still says reversals have no story")
    faults += _missing(rows["MA-27"]["notes"], ["MA-205"], "MA-27")
    asked = []
    for k in ("MA-205", "MA-201", "MA-309"):
        if not _settled(rows[k], "Reversal phase"):
            faults.append(f"{k} neither lists the Reversal phase question nor says it is settled")
        asked += [q for q in rows[k].get("open", []) if q.startswith("Reversal phase:")]
    if len(set(asked)) > 1:
        faults.append("the Reversal phase question is worded differently on different rows (lesson 18)")
    if asked and not all(k in asked[0] for k in ("MA-201", "MA-205")):
        faults.append("the Reversal phase question does not name MA-201 and MA-205")
    m309 = rows["MA-309"]["notes"] + " ".join(rows["MA-309"].get("open", []))
    faults += _missing(m309, ["MA-205"], "MA-309")
    m34 = rows["MA-34"]["notes"]
    faults += _missing(m34, ["MA-205"], "MA-34")
    if "waits on MA-205's open question" not in m34 and "Settled: Reversal phase" not in m34:
        faults.append("MA-34's Undo neither waits on MA-205's open question nor says it is settled")
    if "with this story" in m34:
        faults.append("MA-34's notes still give the reversal event to MA-34 (with this story)")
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
    """r2-b3: a member's opt-in to share their detail has its story, with UI, its boards to draw, drawn or picked, and
    the joint-record question open or settled (R3-a5), and the records name it."""
    rows = _rows()
    r = rows.get("MA-395")
    faults = ["MA-395 has no row"] if r is None else []
    if r is not None:
        if not r["ui"] or r["design"] not in ("todo", "planned", "picked"):
            faults.append("MA-395 is not a UI story with its boards to draw, drawn or picked")
        if not _settled(r, "Joint record"):
            faults.append("MA-395 neither lists the joint-record question nor says it is settled")
    faults += _missing(flat("ARCHITECTURE.md"), ["MA-395"], "ARCHITECTURE")
    print("faults:", faults)
    return not faults


def ma394() -> bool:
    """r2-b5: MA-394 carries the idempotency item's schema check in its row and PLAN, and 4.1 says a replay told what
    it made is Planned or Built (MA-394) (R3-a5)."""
    rows = _rows()
    faults = _missing(rows["MA-394"]["notes"], ["schema_version"], "MA-394's row")
    plan = flat("PLAN.md")
    i = plan.find("(MA-394")
    if i < 0 or "schema_version" not in plan[i:i + 600]:
        faults.append("MA-394's PLAN bullet lacks the schema check")
    if not re.search(r"(Planned|Built) \(MA-394\)", flat("ARCHITECTURE.md")):
        faults.append("ARCHITECTURE has no Planned (MA-394) or Built (MA-394) line")
    print("faults:", faults)
    return not faults


def _section(text: str, heading: str) -> str:
    """A markdown section, from its heading to the next heading of the same or a higher level."""
    m = re.search(rf"^(#+) {re.escape(heading)}.*$", text, re.M)
    if m is None:
        return ""
    rest = text[m.end():]
    nxt = re.search(rf"^#{{1,{len(m.group(1))}}} ", rest, re.M)
    return rest[:nxt.start()] if nxt else rest


def _bullet(text: str, needle: str) -> str:
    """The markdown bullet holding `needle`, with its continuation lines."""
    lines, out, on = text.splitlines(), [], False
    for line in lines:
        if line.startswith("- "):
            on = needle in line
        elif not line.startswith("  "):
            on = False
        if on:
            out.append(line)
    return "\n".join(out)


P2 = "The chain itself breaks only when an audit row is edited."


def docstrings() -> bool:
    """r2-f3, R3-a4: the write service says an edited record or event disagrees with its audit row, found by MA-397;
    and no sentence in services/records.py, registry/uow.py, ARCHITECTURE 4.6, the threat model's R rows or PLAN's
    MA-397 bullet says the chain breaks without saying it of an audit row (lessons 2, 17); 4.6 holds the sentence
    word for word: "The chain itself breaks only when an audit row is edited." """
    records = _prose(ROOT / "backend/src/mypaisa_agent/services/records.py")
    arch46 = _section((ROOT / "ARCHITECTURE.md").read_text(), "4.6 The audit log")
    threat_raw = (ROOT / "docs/security/threat-model.md").read_text()
    r_rows = "\n".join(line for line in threat_raw.splitlines() if re.match(r"\|\s*R\s*\|", line))
    plan397 = _bullet((ROOT / "PLAN.md").read_text(), "(MA-397")
    faults = []
    if "MA-397" not in " ".join(records.split()):
        faults.append("services/records.py names no MA-397")
    for where, text in (("services/records.py", records),
                        ("registry/uow.py", _prose(ROOT / "backend/src/mypaisa_agent/registry/uow.py")),
                        ("ARCHITECTURE 4.6", arch46), ("the threat model's R rows", r_rows),
                        ("PLAN's MA-397 bullet", plan397)):
        if not text.strip():
            faults.append(f"{where} not found")
        faults += _chain_faults(text, where)
    if P2 not in " ".join(arch46.split()):
        faults.append("ARCHITECTURE 4.6 lacks: " + P2)
    print("faults:", faults)
    return not faults


def hashchain() -> bool:
    """R3-c1: no record says events are hash-chained with the audit log; ARCHITECTURE says the chain covers the audit
    rows only (r2-f3's fault, in the docs)."""
    faults = []
    for f in ("ARCHITECTURE.md", "PLAN.md"):
        hit = re.search(r"(?i)hash[- ]?chained (with|to|into|in) the audit (log|trail)", flat(f))
        if hit:
            faults.append(f"{f} says {hit.group(0)!r}")
    if "the chain covers the audit rows only" not in flat("ARCHITECTURE.md"):
        faults.append("ARCHITECTURE.md lacks: the chain covers the audit rows only")
    print("faults:", faults)
    return not faults


def seed_order() -> bool:
    """R3-b1: MA-110's seed waits on neither MA-28's audit entities nor MA-32's member write (home-slice-design 9)."""
    notes = _rows()["MA-110"]["notes"]
    faults = []
    if "once a member write and its audit entity exist" in notes:
        faults.append("MA-110 still seeds the members only once a member write and its audit entity exist")
    if "neither needed first" not in notes:
        faults.append("MA-110 does not say MA-28's and MA-32's work is neither needed first")
    print("faults:", faults)
    return not faults


def _job(workflow: str, job: str) -> str:
    """One job's block of a workflow: from `  <job>:` to the next job at the same indent."""
    m = re.search(rf"^  {re.escape(job)}:\s*$", workflow, re.M)
    if m is None:
        return ""
    nxt = re.search(r"^  [A-Za-z0-9_-]+:\s*$", workflow[m.end():], re.M)
    return workflow[m.end():m.end() + nxt.start()] if nxt else workflow[m.end():]


def _ddb(block: str) -> tuple[str, bool]:
    """The ddb service's image and whether it publishes port 8000 on 8000, read from a job's `services:` block."""
    m = re.search(r"^    services:\s*\n((?:      .*\n|\s*\n)+)", block + "\n", re.M)
    if m is None:
        return "", False
    d = re.search(r"^      ddb:\s*\n((?:        .*\n|\s*\n)+)", m.group(1), re.M)
    if d is None:
        return "", False
    image = re.search(r"^        image:\s*(\S+)", d.group(1), re.M)
    port = re.search(r"^          - \"?8000:8000\"?", d.group(1), re.M)
    return (image.group(1) if image else ""), port is not None


def ci_ddb() -> bool:
    """R3-a1: CI's Review tooling job, which runs every ledger (MA-27's run the integration tests), starts the same
    DynamoDB Local as the Backend job: the same image digest, on port 8000."""
    wf = (ROOT / ".github/workflows/ci.yml").read_text()
    backend, tooling = _ddb(_job(wf, "backend")), _ddb(_job(wf, "review-tooling"))
    print("backend:", backend, "review-tooling:", tooling)
    ok = "@sha256:" in backend[0] and backend[1] and tooling == backend
    if not ok:
        print("Review tooling does not start the Backend job's DynamoDB Local (the same digest, port 8000)")
    if "review_regress.py --every" not in _job(wf, "review-tooling"):
        print("Review tooling no longer runs every ledger")
        ok = False
    return ok


SETTLED = {
    "MA-205": "Reversal phase", "MA-201": "Reversal phase", "MA-309": "Reversal phase", "MA-395": "Joint record",
}


def settled() -> bool:
    """R3-a5: the record checks pass once Arun settles their questions and the planned work lands (lessons 6, 40):
    on a copy where each open question is answered (`Settled: <its words up to the first colon>`), MA-34's Undo says
    so, MA-395 is planned, MA-394's line is Built and the threat rows say Built (MA-27), reversal, sharing, ma394 and
    threat pass; and on copies where a question is dropped with no Settled note, each fails."""
    names = ("docs/trace.json", "ARCHITECTURE.md", "PLAN.md", "docs/security/threat-model.md")
    ok = True
    with tempfile.TemporaryDirectory() as d:
        def plant(mutate) -> None:
            for n in names:
                (Path(d) / n).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / n, Path(d) / n)
            trace = json.loads((Path(d) / "docs/trace.json").read_text())
            mutate(trace)
            (Path(d) / "docs/trace.json").write_text(json.dumps(trace))

        def run(name: str) -> int:
            env = dict(os.environ, MA27_CHECKS_ROOT=d)
            return subprocess.run([sys.executable, str(HERE), name], env=env, capture_output=True, check=False).returncode

        def answered(trace: dict, drop_note: str | None = None) -> None:
            rows = {r["key"]: r for r in trace["items"]}
            for k, q in SETTLED.items():
                r = rows[k]
                r["open"] = [x for x in r.get("open", []) if not x.startswith(q + ":")]
                if not r["open"]:
                    r.pop("open")
                if k != drop_note:
                    r["notes"] = r.get("notes", "") + f" Settled: {q}. Arun, 12 Dec 2026: answered."
            m34 = rows["MA-34"]
            m34["notes"] = m34["notes"].replace("waits on MA-205's open question", "follows MA-205's answer") + (
                " Settled: Reversal phase. Arun, 12 Dec 2026: answered.")
            rows["MA-395"]["design"] = "planned"

        def built(text: str) -> str:
            return re.sub(r"Planned \(MA-394\)", "Built (MA-394)", re.sub(r"(?i)built in part \(MA-27", "Built (MA-27", text))

        plant(answered)
        for n in ("ARCHITECTURE.md", "docs/security/threat-model.md"):
            (Path(d) / n).write_text(built((Path(d) / n).read_text()))
        for name in ("reversal", "sharing", "ma394", "threat"):
            if run(name) != 0:
                print("fails on the settled and landed records:", name)
                ok = False
        for k, check in (("MA-205", "reversal"), ("MA-201", "reversal"), ("MA-309", "reversal"), ("MA-395", "sharing")):
            plant(lambda t, k=k: answered(t, drop_note=k))
            if run(check) == 0:
                print(f"{check} passes with {k}'s question dropped and no Settled note")
                ok = False
    print("ok" if ok else "faults above")
    return ok


if __name__ == "__main__":
    checks = {"status": status, "notes": notes, "serde_check": serde_check, "threat": threat, "wealth": wealth,
              "plan_card": plan_card, "reversal": reversal, "left_lists": left_lists, "sharing": sharing,
              "ma394": ma394, "docstrings": docstrings, "hashchain": hashchain, "seed_order": seed_order,
              "ci_ddb": ci_ddb, "settled": settled}
    sys.exit(0 if checks[sys.argv[1]]() else 1)

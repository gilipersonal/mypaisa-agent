"""MA-27's fixed-list checks that read records, not code (review/MA-27/fixed.json). Each exits 0 while its fix holds.

python3 review/MA-27/checks.py <name>
python3 review/MA-27/checks.py bites [<check name or finding id> ...]

MA27_CHECKS_ROOT points the record checks at a copy of the repo (`settled` and `bites` plant their copies this way);
unset, they read the repo this file is in. `bites` plants each fault the reviews found into a copy of the records and
expects the check that guards it to refuse it, for the reason it names, and a clean copy to pass (lessons 3, 12, 16;
MA-27 round 4, R4-a1). MA27_BITES_CHECKS names another checks file for `bites` to run its cases against (to show an
older version of these checks passing a fault); unset, it runs this file."""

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
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(os.environ.get("MA27_CHECKS_ROOT") or Path(__file__).resolve().parents[2])
HERE = Path(__file__).resolve()
KEY27 = re.compile(r"MA-27\b")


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


def _built_by(text: str, *keys: str) -> bool:
    """The text says Built or Built in part, followed by a key list holding every one of `keys`, in any order and
    beside any other key (R4-a9); MA-27 is MA-27 and never MA-270 (R4-a10)."""
    return any(set(keys) <= set(re.findall(r"MA-\d+", m.group(1)))
               for m in re.finditer(r"(?i)\bbuilt(?: in part)? \(([^)]*)\)", text))


def _clauses(text: str) -> list[str]:
    """Text cut into sentences and clauses: at a blank line, at a full stop, a semicolon or a colon followed by a
    space, and at each table cell."""
    out = []
    for para in re.split(r"\n\s*\n", text):
        out += [c for c in re.split(r"(?<=[.;:])\s+|\s*\|\s*", " ".join(para.split())) if c]
    return out


def _prose(path: Path) -> str:
    """A Python file's words: every string in it (its docstrings and messages), each its own paragraph, and its
    comments, each run of comments on adjacent lines one paragraph (R4-a3), so no sentence runs on into code and none
    is cut at a line's end."""
    src = path.read_text()
    words = [n.value for n in ast.walk(ast.parse(src)) if isinstance(n, ast.Constant) and isinstance(n.value, str)]
    runs: list[list[str]] = []
    last = -2
    for t in tokenize.generate_tokens(io.StringIO(src).readline):
        if t.type == tokenize.COMMENT:
            text = t.string.lstrip("#").strip()
            if runs and t.start[0] == last + 1:
                runs[-1].append(text)
            else:
                runs.append([text])
            last = t.start[0]
    return "\n\n".join(words + [" ".join(r) for r in runs])


CHAIN = re.compile(r"(?i)chain")
BREAKS = re.compile(r"(?i)\bbr(?:eak|eaks|eaking|oke|oken)\b|\binvalidat\w*|\bno\s+longer\s+verif\w*")
FAILS = re.compile(r"(?i)\bfail(?:s|ed|ing|ure)?\b")
NEGATED = re.compile(r"(?i)(?:\bnot|\bnever|n't)\s+$")
_CHANGE = r"(?:edit\w*|chang\w*|remov\w*|delet\w*|alter\w*|tamper\w*|rewrit\w*|modif\w*)"
_ENTITY = r"(?:records?|events?|owners?|shares?|dates?)"
ENTITY_CHANGE = re.compile(
    rf"(?i)\b{_CHANGE}(?:\W+\w+){{0,4}}?\W+{_ENTITY}\b"
    rf"|\b{_ENTITY}(?:'s)?(?:\W+\w+){{0,3}}?\W+(?:is|are|was|were|gets?|got|been)\s+{_CHANGE}")
AUDIT_SUBJECT = re.compile(
    r"(?i)\bwhen\s+(?:an?|the)\s+audit\s+rows?\s+(?:is|are)\s+(?:edited|removed|changed|altered|deleted)\b"
    r"|\b(?:an?|the)\s+(?:edited|removed|changed|altered|deleted|missing)"
    r"(?:\s+or\s+(?:edited|removed|changed|altered|deleted|missing))?\s+audit\s+rows?\b"
    r"|\ban?\s+edit\s+to\s+an?\s+audit\s+row\b")


def _live(pattern: re.Pattern[str], clause: str) -> bool:
    """The clause holds the verb unnegated: not 'does not break', 'never breaks' or 'breaks no chain'."""
    for m in pattern.finditer(clause):
        if NEGATED.search(clause[max(0, m.start() - 12):m.start()]) or re.match(r"\s+no\b", clause[m.end():]):
            continue
        return True
    return False


def _chain_faults(text: str, where: str) -> list[str]:
    """Each clause that says the chain breaks (breaks, broke, invalidates, no longer verifies, fails) says it of an
    audit row (r2-f3, R3-a4, R4-a2): a clause that names a change to a record, an event, an owner, a share or a date
    beside a chain verb is refused, whatever else it names, and a clause that says the chain breaks, is invalidated or
    no longer verifies is refused unless its breaking subject is an audit row ('only when an audit row is edited', 'an
    edited or removed audit row'). An edit to a record or event item leaves its audit row as it was and breaks no
    chain."""
    out = []
    for c in _clauses(text):
        if not CHAIN.search(c):
            continue
        brk, fail = _live(BREAKS, c), _live(FAILS, c)
        if not (brk or fail):
            continue
        if ENTITY_CHANGE.search(c):
            out.append(f"{where}: names a change to a record, event, owner, share or date with a chain verb: "
                       f"{c[:160]!r}")
        elif brk and not AUDIT_SUBJECT.search(c):
            out.append(f"{where}: says the chain breaks, and not of an audit row: {c[:160]!r}")
    return out


VIEWER_NOTHING = re.compile(r"(?i)\bviewers?\s+(?:\w+\s+){0,2}?(?:nothing|none|no\s+record)")


def threat() -> bool:
    """r1-d2: every place round 1 changed in the threat model says what MA-27 built, each by its own needle; row E says
    the viewer rule as 4.5 does (MA-27 round 2, R2-d1, R2-d5); row R's gap gives the write-around test to MA-28 alone,
    and no cell of row R gives it to MA-27 (round 2's whole-row needle, kept, R4-a4); the edited-row R row says the
    chain breaks only when an audit row is edited and that the rows after an edit can be re-chained (R3-a3). Built or
    built in part, followed by a key list holding MA-27 (and MA-33 for E) in any order, passes, so a row can move on
    (R3-a5, R4-a9); MA-27 never matches MA-270 (R4-a10)."""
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
    if not re.search(r"(?i)built( in part)? since MA-27\b", intro) or "services/records.py" not in intro:
        faults.append("the opening does not list MA-27's records and services/records.py as built")
    for name in ("A5", "T", "R edited"):
        if not _built_by(rows[name], "MA-27"):
            faults.append(name + " does not say built (in part) with MA-27 among its keys")
    if not _built_by(rows["E"], "MA-27", "MA-33"):
        faults.append("E does not say built (in part) with MA-27 and MA-33 among its keys")
    gap = (_cells(raw, "R", "A write with no audit row") + [""] * 6)[5]
    if "MA-28's" not in gap or KEY27.search(gap):
        faults.append(f"R's gap does not give the write-around test to MA-28 alone: {gap[:200]!r}")
    if re.search(r"MA-27\b[^|]*written around", rows["R write"]):
        faults.append("a cell of row R gives the write-around refusal to MA-27")
    if ("none in detail" in rows["E"] or VIEWER_NOTHING.search(rows["E"])
            or "a viewer the records of members who share their detail" not in rows["E"]):
        faults.append("E does not say a viewer reads the records of members who share their detail")
    edited = " ".join(rows["R edited"].split())
    if "breaks only when an audit row is edited" not in edited:
        faults.append("the edited-row R row does not say the chain breaks only when an audit row is edited")
    if "re-chain" not in edited:
        faults.append("the edited-row R row does not say the rows after an edit can be re-chained")
    faults += _chain_faults(rows["R edited"], "the edited-row R row")
    if re.search(r"(?i)planned[^|]*write service[^|]*\(MA-27\b", raw):
        faults.append("a cell still plans MA-27's write service")
    print("faults:", faults)
    return not faults


def _naming_wealth(clause: str) -> bool:
    """The clause names the wealth package: `wealth` as a word or in a path such as
    backend/src/mypaisa_agent/wealth/ (R4-a10); not the web's lib/wealth/, and not a word such as whole-wealth."""
    return re.search(r"(?i)(?<![\w-])(?<!lib/)wealth\b", clause) is not None


def wealth() -> bool:
    """r1-d5: the wealth rule reads the same in every record; no record gives wealth to MA-388, in any wording
    (MA-27 round 2, R2-d2): no clause names wealth, or the package's path, with MA-388 and without MA-27 (R3-a6,
    R4-a10)."""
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
            if _naming_wealth(c) and "MA-388" in c and not KEY27.search(c):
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


def _trace() -> dict:
    return json.loads((ROOT / "docs/trace.json").read_text())


def _rows() -> dict[str, dict]:
    return {r["key"]: r for r in _trace()["items"]}


def _all_notes() -> dict[str, str]:
    """Every trace row's notes, the phases' rows and the others alike."""
    t = _trace()
    return {r["key"]: r.get("notes", "") for r in t["items"] + t.get("others", []) if isinstance(r, dict)}


def _missing(text: str, needles: list[str], name: str) -> list[str]:
    return [f"{name} lacks {n}" for n in needles if n not in text]


def _state(row: dict, question: str) -> str:
    """A question's state on a row: open (listed in `open`), settled (`Settled: <its words up to the first colon>` in
    its notes, plan-sync rule 6, lesson 6), both, or none."""
    listed = any(q.startswith(question + ":") for q in row.get("open", []))
    said = f"Settled: {question}" in row.get("notes", "")
    return {(True, False): "open", (False, True): "settled", (True, True): "both"}.get((listed, said), "none")


def _settled(row: dict, question: str) -> bool:
    """A question listed in the row's `open`, or settled in its notes."""
    return _state(row, question) in ("open", "settled", "both")


MA34_TAKES = re.compile(
    r"(?i)\b(?:MA-34|this story|this card)\s+(?:\w+\s+){0,2}?(?:brings?|adds?|builds?|owns?|defines?|introduces?|"
    r"makes?|takes?|carries|ships?|writes?)\b[^.;]*revers"
    r"|revers[^.;]*\b(?:with|in|by|from|is|comes with|belongs to)\s+(?:this story|MA-34)\b")


def reversal() -> bool:
    """r2-b1, R3-b2: the reversal event is MA-205's, its phase a question on MA-205, MA-201 and MA-309 alike (lesson
    18), all three in one state: all listing it, worded the same, or all saying it is settled (R3-a5, R4-a8); MA-27's
    row no longer says it has no story; MA-34's Undo waits on MA-205's question, and no wording in its notes gives the
    reversal to MA-34 ("with this story", "MA-34 brings the reversal", R4-a8)."""
    rows = _rows()
    faults = []
    if "no story yet" in rows["MA-27"]["notes"] and "reversal" in rows["MA-27"]["notes"].split("no story yet")[0][-80:]:
        faults.append("MA-27 still says reversals have no story")
    faults += _missing(rows["MA-27"]["notes"], ["MA-205"], "MA-27")
    asked = []
    states = {}
    for k in ("MA-205", "MA-201", "MA-309"):
        states[k] = _state(rows[k], "Reversal phase")
        if states[k] == "none":
            faults.append(f"{k} neither lists the Reversal phase question nor says it is settled")
        asked += [q for q in rows[k].get("open", []) if q.startswith("Reversal phase:")]
    if len(set(states.values())) > 1 or "both" in states.values():
        faults.append(f"the Reversal phase question is not in one state on MA-205, MA-201 and MA-309: {states}")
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
    hit = MA34_TAKES.search(m34)
    if hit:
        faults.append(f"MA-34's notes give the reversal to MA-34: {hit.group(0)[:120]!r}")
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


def _line(text: str, prefix: str) -> str:
    """The first line of `text` starting with `prefix`, or nothing."""
    return next((line for line in text.splitlines() if line.startswith(prefix)), "")


P2 = "The chain itself breaks only when an audit row is edited."
SRC = "backend/src/mypaisa_agent"


def docstrings() -> bool:
    """r2-f3, R3-a4, R4-a7: the write service says an edited record or event disagrees with its audit row, found by
    MA-397; and no clause in the prose of backend/src (every string and comment of every module), in ARCHITECTURE, in
    the threat model's R rows, in PLAN's MA-397 bullet or in any trace row's notes says the chain breaks other than of
    an audit row (lessons 2, 17; `_chain_faults`); 4.6 holds the sentence word for word: "The chain itself breaks only
    when an audit row is edited." """
    records = _prose(ROOT / SRC / "services/records.py")
    arch = (ROOT / "ARCHITECTURE.md").read_text()
    arch46 = _section(arch, "4.6 The audit log")
    threat_raw = (ROOT / "docs/security/threat-model.md").read_text()
    r_rows = "\n".join(line for line in threat_raw.splitlines() if re.match(r"\|\s*R\s*\|", line))
    plan397 = _bullet((ROOT / "PLAN.md").read_text(), "(MA-397")
    faults = []
    if "MA-397" not in " ".join(records.split()):
        faults.append("services/records.py names no MA-397")
    places = [(f"{SRC}/{p.relative_to(ROOT / SRC)}", _prose(p)) for p in sorted((ROOT / SRC).rglob("*.py"))]
    for need in ("services/records.py", "registry/uow.py", "domain/audit.py"):
        if not any(w.endswith(need) for w, _ in places):
            faults.append(f"{SRC}/{need} not found")
    docs = [("ARCHITECTURE.md", arch), ("the threat model's R rows", r_rows), ("PLAN's MA-397 bullet", plan397)]
    faults += [f"{where} not found" for where, text in docs if not text.strip()]
    places += docs + [(f"{k}'s notes", n) for k, n in _all_notes().items()]
    for where, text in places:
        faults += _chain_faults(text, where)
    if not arch46.strip():
        faults.append("ARCHITECTURE 4.6 not found")
    if P2 not in " ".join(arch46.split()):
        faults.append("ARCHITECTURE 4.6 lacks: " + P2)
    print("faults:", faults)
    return not faults


CHAINED_IN = re.compile(
    r"(?i)chained\b(?!\s+audit\s+rows?\b)"
    r"|\b(?:links?|parts?|members?)\s+(?:in|of)\s+(?:the\s+)?[\w' -]{0,30}?chain\b"
    r"|\b(?:in|into|onto|on)\s+the\s+(?:audit|hash)[- ]?chain\b")


ROW_CHAINED = re.compile(r"(?i)\baudit\s+rows?,?\s+(?:which|that)\s+(?:is|are)\s+(?:hash-)?chained\b")
FINDING_ID = re.compile(r"\bR\d+-[a-f]\d+\b")


def hashchain() -> bool:
    """R3-c1, R4-a6: no record says events are hash-chained with the audit log, in any wording: no clause in
    ARCHITECTURE, PLAN or a trace row's notes names events and puts them in the chain ('hash-chained alongside the
    audit log', 'chained into the audit log', 'a link in the audit chain', 'hash-chained with the audit rows', 'part
    of the audit log's hash chain'), where an event is written with its hash-chained audit row, and no clause of
    ARCHITECTURE's Event row, whose subject is the event, does either (R4-a6); a clause that cites the
    review finding it reports (MA-400's "still puts the events themselves in the audit chain (R3-c1's agent-journey
    half)") is a record of the fault, not the claim, and an audit row "which is hash-chained" is the row's; and
    ARCHITECTURE says the chain covers the audit rows only (r2-f3's fault, in the docs)."""
    faults = []
    texts = [("ARCHITECTURE.md", (ROOT / "ARCHITECTURE.md").read_text()), ("PLAN.md", (ROOT / "PLAN.md").read_text())]
    texts += [(f"{k}'s notes", n) for k, n in _all_notes().items()]
    for where, text in texts:
        hit = re.search(r"(?i)hash[- ]?chained (with|to|into|in) the audit (log|trail)", " ".join(text.split()))
        if hit:
            faults.append(f"{where} says {hit.group(0)!r}")
        for c in _clauses(text):
            c = ROW_CHAINED.sub("", c)
            if re.search(r"(?i)\bevents?\b", c) and CHAINED_IN.search(c) and not FINDING_ID.search(c):
                faults.append(f"{where} puts events in the chain: {c[:160]!r}")
    for c in _clauses(_line((ROOT / "ARCHITECTURE.md").read_text(), "| **Event** |")):
        if CHAINED_IN.search(c):
            faults.append(f"ARCHITECTURE.md puts events in the chain, in the Event row: {c[:160]!r}")
    if "the chain covers the audit rows only" not in flat("ARCHITECTURE.md"):
        faults.append("ARCHITECTURE.md lacks: the chain covers the audit rows only")
    print("faults:", faults)
    return not faults


Q1 = ("MA-110 adds what the seed needs to the write service: the system actor (system:migration), a member write "
      "whose audit rows carry entity: member, and via: migration on the kinds and records it writes.")
NEW28 = "beyond what the seed adds (MA-110)"
OLD28 = ("beyond creating and updating records and kinds", "beyond records and kinds")
WAITS = re.compile(r"(?i)\bwait\w*|\bonce\b|\buntil\b|\bdepend\w*|\bblocked\b|\brequire\w*|\bneeds\b|\bbefore\b|"
                   r"\bafter\b|\bholds?\s+for\b")


def seed_order() -> bool:
    """R3-b1, R4-b1, R4-c4: MA-110's seed waits on neither MA-28's audit entities nor MA-32's member write
    (home-slice-design 9), in any wording: no clause of MA-110's notes names MA-28 or MA-32 with a word of waiting;
    MA-110's notes say what the seed adds to the write service (PHRASES Q1); and MA-28's share is the actions and
    entities beyond what the seed adds (MA-110), never beyond creating and updating records and kinds, in MA-28's and
    MA-27's notes, the threat model's A5 and both R rows, V16, ARCHITECTURE 4.8 and domain/audit.py."""
    rows = _rows()
    notes = rows["MA-110"]["notes"]
    faults = []
    if "once a member write and its audit entity exist" in notes:
        faults.append("MA-110 still seeds the members only once a member write and its audit entity exist")
    if "neither needed first" not in notes:
        faults.append("MA-110 does not say MA-28's and MA-32's work is neither needed first")
    if Q1 not in " ".join(notes.replace(chr(96), "").split()):
        faults.append("MA-110 lacks: " + Q1)
    for c in _clauses(notes):
        if re.search(r"MA-(28|32)\b", c) and WAITS.search(c):
            faults.append(f"MA-110 makes the seed wait on MA-28 or MA-32: {c[:160]!r}")
    threat = (ROOT / "docs/security/threat-model.md").read_text()
    places = {
        "MA-28's notes": rows["MA-28"]["notes"], "MA-27's notes": rows["MA-27"]["notes"],
        "the threat model's A5": _row(threat, "A5", "The audit log"),
        "the threat model's R write row": _row(threat, "R", "A write with no audit row"),
        "the threat model's R edited row": _row(threat, "R", "An audit row edited"),
        "V16": _line((ROOT / "docs/security/standards-map.md").read_text(), "| V16"),
        "ARCHITECTURE 4.8": _section((ROOT / "ARCHITECTURE.md").read_text(), "4.8 The dynamic structure"),
        "domain/audit.py": _prose(ROOT / SRC / "domain/audit.py"),
    }
    for where, text in places.items():
        t = " ".join(text.replace(chr(96), "").split())
        if not t:
            faults.append(f"{where} not found")
        if NEW28 not in t:
            faults.append(f"{where} does not give MA-28 the actions and entities {NEW28}")
        for old in OLD28:
            if old in t:
                faults.append(f"{where} still gives MA-28 the actions and entities {old}")
    print("faults:", faults)
    return not faults


Q2_28 = "MA-28 puts the kind's whole spec, or its hash, in the kind's audit row"
Q2_ROW = "a kind's row records its kind, version and valuation method"
Q2_ONCE = "(once MA-28 puts the kind's whole spec or its hash in its row)"


def kindspec() -> bool:
    """R4-b2, R4-c1: MA-28 puts the kind's whole spec, or its hash, in the kind's audit row (MA-28's notes and
    ARCHITECTURE 4.8, which also says what a kind's row records today); and every clause where MA-397's walk checks a
    kind's spec, in ARCHITECTURE 4.6, PLAN, MA-397's notes, the threat model and V16, says it waits for that (PHRASES
    Q2); each of 4.6, PLAN's MA-397 bullet, MA-397's notes, the threat model's A5 and edited-row R row and V16 holds one
    such clause."""
    arch = (ROOT / "ARCHITECTURE.md").read_text()
    threat = (ROOT / "docs/security/threat-model.md").read_text()
    plan = (ROOT / "PLAN.md").read_text()
    rows = _rows()
    s48 = " ".join(_section(arch, "4.8 The dynamic structure").replace(chr(96), "").split())
    faults = []
    if Q2_28 not in " ".join(rows["MA-28"]["notes"].split()):
        faults.append("MA-28's notes lack: " + Q2_28)
    for needle in (Q2_28, Q2_ROW):
        if needle not in s48:
            faults.append("ARCHITECTURE 4.8 lacks: " + needle)
    v16 = _line((ROOT / "docs/security/standards-map.md").read_text(), "| V16")
    places = {"ARCHITECTURE 4.6": _section(arch, "4.6 The audit log"), "PLAN.md": plan,
              "MA-397's notes": rows["MA-397"]["notes"], "the threat model": threat, "V16": v16}
    must = {"ARCHITECTURE 4.6": places["ARCHITECTURE 4.6"], "PLAN's MA-397 bullet": _bullet(plan, "(MA-397"),
            "MA-397's notes": places["MA-397's notes"], "the threat model's A5": _row(threat, "A5", "The audit log"),
            "the threat model's edited-row R row": _row(threat, "R", "An audit row edited"), "V16": v16}
    for where, text in places.items():
        for c in _clauses(text):
            if re.search(r"(?i)\bkind's spec\b", c) and Q2_ONCE not in c:
                faults.append(f"{where} checks a kind's spec with no {Q2_ONCE}: {c[:160]!r}")
    for where, text in must.items():
        if not any(re.search(r"(?i)\bkind's spec\b", c) and Q2_ONCE in c for c in _clauses(text)):
            faults.append(f"{where} has no clause checking each kind's spec {Q2_ONCE}")
    print("faults:", faults)
    return not faults


Q3 = ("Hash-chained, so a missing or edited row shows to the weekly walk (MA-397, Planned) unless the rows after it "
      "are re-chained; MA-397 anchors the chain (Planned). See §4.6.")
SHOWS = re.compile(r"(?i)\bshows?\b|\btamper\w*|\bdetect\w*|\breveal\w*|\bevident\b|\bcaught\b|\bnoticed\b|\bfound\b|"
                   r"\bexposes?\b|\bproves?\b")


def auditrow() -> bool:
    """R4-c2: ARCHITECTURE 4.1's AuditEvent row says a missing or edited row shows to MA-397's walk only unless the
    rows after it are re-chained, and that MA-397 anchors the chain, both Planned (PHRASES Q3); no clause of that row
    says a row shows, or the log is tamper-evident, without the re-chain or the anchor (lessons 17, 60)."""
    row = " ".join(_line((ROOT / "ARCHITECTURE.md").read_text(), "| **AuditEvent**").split())
    faults = [] if row else ["ARCHITECTURE 4.1 has no AuditEvent row"]
    if Q3 not in row:
        faults.append("the AuditEvent row lacks: " + Q3)
    for c in _clauses(row):
        if SHOWS.search(c) and not re.search(r"(?i)re-?chain|anchor", c):
            faults.append(f"the AuditEvent row says a row shows with no re-chain or anchor: {c[:160]!r}")
    print("faults:", faults)
    return not faults


def v11() -> bool:
    """R4-c3: standards-map V11 says the chain's algorithm is built (sha256, MA-270) and its anchor Planned (MA-397),
    never unstated (PHRASES Q4)."""
    row = _line((ROOT / "docs/security/standards-map.md").read_text(), "| V11")
    faults = [] if row else ["standards-map has no V11 row"]
    if "sha256" not in row:
        faults.append("V11 does not name sha256")
    if "Planned (MA-397)" not in row:
        faults.append("V11 does not say the anchor is Planned (MA-397)")
    if "unstated" in row.lower():
        faults.append("V11 still calls the algorithm unstated")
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


def _runs(block: str) -> str:
    """The shell a job's steps run: each `run:` value, a block scalar's lines included, each line's comment stripped
    (R4-a11), so a comment or a step's name never stands in for a command."""
    lines, out, i = block.splitlines(), [], 0
    while i < len(lines):
        m = re.match(r"^(\s*(?:-\s+)?)run:\s*(.*)$", lines[i])
        i += 1
        if m is None:
            continue
        col, value = len(m.group(1)), m.group(2).strip()
        if re.fullmatch(r"[|>][+-]?", value):
            while i < len(lines) and (not lines[i].strip() or len(lines[i]) - len(lines[i].lstrip()) > col):
                out.append(lines[i])
                i += 1
        else:
            out.append(value)
    return "\n".join(re.sub(r"(^|\s)#.*$", "", line) for line in out)


def ci_ddb() -> bool:
    """R3-a1: the job that runs every ledger (MA-27's run the integration tests), the nightly's since MA-472, starts
    the same DynamoDB Local as CI's Backend job: the same image digest, on port 8000; and one of its steps runs every
    ledger, read from its `run:` commands, never a comment (R4-a11)."""
    ledgers = _job((ROOT / ".github/workflows/review-nightly.yml").read_text(), "every-ledger")
    backend, nightly = _ddb(_job((ROOT / ".github/workflows/ci.yml").read_text(), "backend")), _ddb(ledgers)
    print("backend:", backend, "every-ledger:", nightly)
    ok = "@sha256:" in backend[0] and backend[1] and nightly == backend
    if not ok:
        print("the nightly run does not start the Backend job's DynamoDB Local (the same digest, port 8000)")
    if not re.search(r"review_regress\.py\s+--every\b", _runs(ledgers)):
        print("the nightly run no longer runs every ledger")
        ok = False
    return ok


SETTLED = {
    "MA-205": "Reversal phase", "MA-201": "Reversal phase", "MA-309": "Reversal phase", "MA-395": "Joint record",
}


def _strip_settled(notes: str, question: str) -> str:
    """The notes with every `Settled: <question>` sentence taken out."""
    return re.sub(rf"\s*Settled: {re.escape(question)}[^.]*\.?", "", notes)


def _answered(trace: dict, drop_note: str | None = None) -> None:
    """The trace with every open question answered (`Settled: <its words up to the first colon>`), MA-34's Undo
    following the answer, and MA-395 planned; `drop_note` names a row (or MA-34) whose question is dropped with no
    Settled note, any Settled note it already had taken out (R4-a5)."""
    rows = {r["key"]: r for r in trace["items"]}
    for k, q in SETTLED.items():
        r = rows[k]
        r["open"] = [x for x in r.get("open", []) if not x.startswith(q + ":")]
        if not r["open"]:
            r.pop("open")
        if k == drop_note:
            r["notes"] = _strip_settled(r.get("notes", ""), q)
        else:
            r["notes"] = r.get("notes", "") + f" Settled: {q}. Arun, 12 Dec 2026: answered."
    m34 = rows["MA-34"]
    m34["notes"] = m34["notes"].replace("waits on MA-205's open question", "follows MA-205's answer")
    if drop_note == "MA-34":
        m34["notes"] = _strip_settled(m34["notes"], "Reversal phase")
    else:
        m34["notes"] += " Settled: Reversal phase. Arun, 12 Dec 2026: answered."
    rows["MA-395"]["design"] = "planned"


def settled() -> bool:
    """R3-a5, R4-a5: the record checks pass once Arun settles their questions and the planned work lands (lessons 6,
    40): on a copy where each open question is answered (`Settled: <its words up to the first colon>`), MA-34's Undo
    says so, MA-395 is planned, MA-394's line is Built and the threat rows say Built (MA-27), reversal, sharing, ma394
    and threat pass; and on copies where a question is dropped with no Settled note, any it had taken out, each fails.
    It passes on records already settled."""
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

        def built(text: str) -> str:
            return re.sub(r"Planned \(MA-394\)", "Built (MA-394)",
                          re.sub(r"(?i)built in part \(MA-27\b", "Built (MA-27", text))

        plant(_answered)
        for n in ("ARCHITECTURE.md", "docs/security/threat-model.md"):
            (Path(d) / n).write_text(built((Path(d) / n).read_text()))
        for name in ("reversal", "sharing", "ma394", "threat"):
            if run(name) != 0:
                print("fails on the settled and landed records:", name)
                ok = False
        for k, check in (("MA-205", "reversal"), ("MA-201", "reversal"), ("MA-309", "reversal"),
                         ("MA-34", "reversal"), ("MA-395", "sharing")):
            plant(lambda t, k=k: _answered(t, drop_note=k))
            if run(check) == 0:
                print(f"{check} passes with {k}'s question dropped and no Settled note")
                ok = False
    print("ok" if ok else "faults above")
    return ok


# ---- bites: each fault the reviews found, planted in a copy, must be refused for its reason (R4-a1) ----

class PlantError(Exception):
    """A plant could not be made: its anchor is not in the records. The case fails; it never passes unplanted."""


COPIED = ("docs/trace.json", "ARCHITECTURE.md", "PLAN.md", "docs/security/threat-model.md",
          "docs/security/standards-map.md", "docs/backend/home-slice-design.md", "backend/CLAUDE.md", "CLAUDE.md",
          ".github/workflows/ci.yml", ".github/workflows/review-nightly.yml")


def _must(text: str, old: str, new: str) -> str:
    if old not in text:
        raise PlantError(f"{old[:70]!r} not found")
    return text.replace(old, new, 1)


def _edit(d: Path, path: str, fn: Callable[[str], str]) -> None:
    p = d / path
    new = fn(p.read_text())
    if new == p.read_text():
        raise PlantError(f"nothing changed in {path}")
    p.write_text(new)


def _flex(phrase: str) -> str:
    """A pattern for the phrase across any line break or run of spaces, as a record wraps it."""
    return r"\s+".join(map(re.escape, phrase.split()))


def _sub(path: str, old: str, new: str) -> Callable[[Path], None]:
    """Replace the first `old`, wrapped or not, with `new`."""
    def fn(t: str) -> str:
        out, n = re.subn(_flex(old), lambda _: new, t, count=1)
        if not n:
            raise PlantError(f"{old[:70]!r} not found in {path}")
        return out
    return lambda d: _edit(d, path, fn)


def _resub(path: str, pattern: str, new: str) -> Callable[[Path], None]:
    def go(d: Path) -> None:
        def fn(t: str) -> str:
            out, n = re.subn(pattern, new, t, count=1, flags=re.M)
            if not n:
                raise PlantError(f"{pattern!r} not found in {path}")
            return out
        _edit(d, path, fn)
    return go


def _append(path: str, text: str) -> Callable[[Path], None]:
    return lambda d: _edit(d, path, lambda t: t + text)


def _docstring(path: str, text: str) -> Callable[[Path], None]:
    """Put `text` at the start of a module's docstring."""
    return _sub(path, '"""', '"""' + text + " ")


def _on_line(path: str, prefix: str, fn: Callable[[str], str]) -> Callable[[Path], None]:
    """Change the first line starting with `prefix` (a table row)."""
    def go(d: Path) -> None:
        def whole(t: str) -> str:
            lines = t.split("\n")
            for i, line in enumerate(lines):
                if line.startswith(prefix):
                    lines[i] = fn(line)
                    return "\n".join(lines)
            raise PlantError(f"no line starting {prefix!r} in {path}")
        _edit(d, path, whole)
    return go


THREAT = "docs/security/threat-model.md"
R_WRITE, R_EDITED = "| R | A write with no audit row", "| R | An audit row edited"
E_ROW, A5_ROW = "| E | One member reads another household", "| A5 |"


def _cell(prefix: str, index: int, fn: Callable[[str], str]) -> Callable[[Path], None]:
    """Change one cell of a threat-model row (index as `_cells` counts: 4 the built cell, 5 the gap)."""
    def row(line: str) -> str:
        cells = line.split("|")
        cells[index] = " " + fn(cells[index].strip()) + " "
        return "|".join(cells)
    return _on_line(THREAT, prefix, row)


def _notes(key: str, fn: Callable[[dict], None]) -> Callable[[Path], None]:
    def go(d: Path) -> None:
        p = d / "docs/trace.json"
        t = json.loads(p.read_text())
        rows = {r["key"]: r for r in t["items"] + t.get("others", [])}
        if key not in rows:
            raise PlantError(f"no trace row {key}")
        before = json.dumps(rows[key], sort_keys=True)
        fn(rows[key])
        if json.dumps(rows[key], sort_keys=True) == before:
            raise PlantError(f"nothing changed on {key}")
        p.write_text(json.dumps(t))
    return go


def _note_add(key: str, text: str) -> Callable[[Path], None]:
    return _notes(key, lambda r: r.update(notes=r.get("notes", "") + " " + text))


def _note_sub(key: str, old: str, new: str) -> Callable[[Path], None]:
    return _notes(key, lambda r: r.update(notes=_must(r.get("notes", ""), old, new)))


def _whole_trace(fn: Callable[[dict], None]) -> Callable[[Path], None]:
    def go(d: Path) -> None:
        p = d / "docs/trace.json"
        t = json.loads(p.read_text())
        fn(t)
        p.write_text(json.dumps(t))
    return go


def _both(*plants: Callable[[Path], None]) -> Callable[[Path], None]:
    def go(d: Path) -> None:
        for p in plants:
            p(d)
    return go


def _settle_all(t: dict) -> None:
    """Every question this story's checks read settled, as Arun would (R4-a5): open cleared, `Settled:` notes on
    MA-205, MA-201, MA-309 and MA-34, and `Settled: Joint record` on MA-395."""
    rows = {r["key"]: r for r in t["items"]}
    for k, q in list(SETTLED.items()) + [("MA-34", "Reversal phase")]:
        r = rows[k]
        r["open"] = [x for x in r.get("open", []) if not x.startswith(q + ":")]
        if not r["open"]:
            r.pop("open")
        if f"Settled: {q}" not in r["notes"]:
            r["notes"] += f" Settled: {q}. Arun, 20 Dec 2026: the answer."


@dataclass(frozen=True)
class Case:
    name: str
    check: str
    tags: tuple[str, ...]
    plant: Callable[[Path], None]
    expect: str | None  # a regex the check's output must hold; None: the check must pass


EDIT = "An edited record or event item in the table breaks the hash chain."
SVC, UOW = f"{SRC}/services/records.py", f"{SRC}/registry/uow.py"
PLAN397 = r"^(- \*\*The weekly audit walk \(MA-397[^\n]*?:\*\* )"
R42 = (
    "An edit to a record's owners or an event's date breaks the hash chain that runs through its audit row.",
    "An edit to a record or event item breaks the chain and leaves its audit row as it was, so MA-397 finds it.",
    "An edit to a record or event item breaks the chain, as MA-397 finds against its audit row.",
    "So an edited record or event breaks the chain and disagrees with its audit row.",
    "An edited record or event item invalidates the hash chain.",
    "After an edited event the hash chain no longer verifies.",
    "An edited record breaks its hashchain.",
)
Q5 = "The chain itself breaks only when an audit row is edited. A removed row leaves the next one following nothing."


def _cases() -> list[Case]:
    c: list[Case] = []

    def add(name: str, check: str, tags: str, plant: Callable[[Path], None], expect: str | None) -> None:
        c.append(Case(name, check, tuple(tags.split()), plant, expect))

    # threat: r1-d2, r2-d1, r3-a3, and round 4's R4-a4, R4-a9, R4-a10
    t = "r1-d2 r2-d1 r3-a3 r4-a1"
    add("R's gap names MA-27", "threat", t, _cell(R_WRITE, 5, lambda s: "MA-27's, then " + s), "R's gap does not give")
    add("E: a viewer none in detail", "threat", t,
        _cell(E_ROW, 4, lambda s: _must(s, "a viewer the records of members who share their detail",
                                        "a viewer none in detail")), "E does not say a viewer reads")
    add("E: a viewer reads nothing, beside the rule", "threat", t,
        _cell(E_ROW, 4, lambda s: s + " (no: a viewer reads nothing)"), "E does not say a viewer reads")
    add("R edited: an edit to owners breaks the chain", "threat", t,
        _cell(R_EDITED, 4, lambda s: "An edit to a record's owners breaks the chain. " + s),
        "the edited-row R row: names a change")
    add("R edited: no re-chain", "threat", t, _on_line(THREAT, R_EDITED, lambda s: s.replace("re-chain", "rechain")),
        "can be re-chained")
    add("R edited: the chain breaks sentence gone", "threat", t,
        _on_line(THREAT, R_EDITED, lambda s: _must(s, "breaks only when an audit row is edited",
                                                   "breaks when an audit row is edited")),
        "breaks only when an audit row is edited")
    add("R write: MA-27's built cell claims the write-around refusal", "threat", t + " r4-a4",
        _cell(R_WRITE, 4, lambda s: _must(s, "Built in part (MA-27): ", "Built in part (MA-27): a change written "
                                          "around the write service is refused (`test_a_write_around_is_refused`); ")),
        "gives the write-around refusal to MA-27")
    add("A5 says MA-270 where MA-27 built", "threat", t + " r4-a10",
        _on_line(THREAT, A5_ROW, lambda s: _must(s, "built in part (MA-27)", "built in part (MA-270)")),
        "A5 does not say built")
    add("the opening says MA-270 where MA-27 built", "threat", t + " r4-a10",
        _sub(THREAT, "built in part since MA-27", "built in part since MA-270"), "the opening does not list")
    add("R's gap names MA-270: passes", "threat", t + " r4-a10",
        _cell(R_WRITE, 5, lambda s: "MA-270's refusal holds, then " + s), None)
    add("E built by two stories in another order: passes", "threat", t + " r4-a9",
        _cell(E_ROW, 4, lambda s: re.sub(r"(?i)^built in part \(MA-27, MA-33\)", "Built (MA-33, MA-27)", s)), None)
    add("E moves on to a third story: passes", "threat", t + " r4-a9",
        _cell(E_ROW, 4, lambda s: _must(s, "(MA-27, MA-33)", "(MA-27, MA-33, MA-395)")), None)
    add("the write service planned for MA-27", "threat", t,
        _cell(R_WRITE, 4, lambda s: s + " Planned: the write service (MA-27)."), "still plans MA-27's write service")

    # docstrings: r2-f3, r3-a4, R4-a2's wordings, R4-a3's two-line comments, R4-a7's places
    d = "r2-f3 r3-a4 r4-a1"
    for where, plant in (
            (SVC, _docstring(SVC, EDIT)), (UOW, _docstring(UOW, EDIT)),
            (f"{SRC}/domain/audit.py", _docstring(f"{SRC}/domain/audit.py", EDIT)),
            (f"{SRC}/registry/records.py", _docstring(f"{SRC}/registry/records.py", EDIT)),
            (f"{SRC}/repositories/records.py", _docstring(f"{SRC}/repositories/records.py", EDIT)),
            (UOW, _append(UOW, f"\n# {EDIT}\n")),
            ("ARCHITECTURE.md", _sub("ARCHITECTURE.md", P2, P2 + " " + EDIT)),
            ("ARCHITECTURE.md", _on_line("ARCHITECTURE.md", "| **Event** |",
                                         lambda s: _must(s, "A record's history, append-only,",
                                                         "A record's history, append-only; " + EDIT))),
            ("the threat model's R rows", _cell(R_EDITED, 4, lambda s: EDIT + " " + s)),
            ("PLAN's MA-397 bullet", _resub("PLAN.md", PLAN397, r"\g<1>" + EDIT + " ")),
            ("MA-397's notes", _note_add("MA-397", EDIT)), ("MA-27's notes", _note_add("MA-27", EDIT))):
        tags = d + (" r4-a7" if where not in (SVC, UOW, "the threat model's R rows", "PLAN's MA-397 bullet") else "")
        add(f"{EDIT} in {where}", "docstrings", tags, plant, re.escape(where) + ": (names a change|says the chain)")
    add("a two-line comment in uow.py", "docstrings", d + " r4-a3",
        _append(UOW, "\n# An edited record or event item in the table breaks\n# the hash chain.\n"),
        re.escape(UOW) + ": names a change")
    add("a two-line comment in uow.py, owners and date", "docstrings", d + " r4-a3",
        _append(UOW, "\n# An edit to a record's owners or an event's date in the table\n# breaks the hash chain.\n"),
        re.escape(UOW) + ": names a change")
    for i, s in enumerate(R42):
        add(f"R4-a2 wording {i + 1} in services/records.py", "docstrings", d + " r4-a2", _docstring(SVC, s),
            re.escape(SVC) + ": (names a change|says the chain)")
        add(f"R4-a2 wording {i + 1} in ARCHITECTURE 4.6", "docstrings", d + " r4-a2",
            _sub("ARCHITECTURE.md", P2, P2 + " " + s), r"ARCHITECTURE\.md: (names a change|says the chain)")
    add("the hash chain invalidated, no subject", "docstrings", d + " r4-a2",
        _docstring(SVC, "That invalidates the hash chain."), re.escape(SVC) + ": says the chain breaks")
    add("Q5's two sentences: pass", "docstrings", d + " r4-a2", _both(_docstring(SVC, Q5), _docstring(UOW, Q5)), None)
    add("an edited or removed audit row breaks the chain: passes", "docstrings", d + " r4-a2",
        _docstring(SVC, "An edited or removed audit row breaks the chain."), None)
    add("4.6 loses its sentence", "docstrings", d, _sub("ARCHITECTURE.md", P2, "The chain breaks."),
        "ARCHITECTURE 4.6 lacks")

    # wealth: r1-d5, r2-d2, R3-a6, R4-a10
    w = "r1-d5 r2-d2 r4-a1"
    for i, s in enumerate(("MA-388 sets wealth/ on the registry.", "The wealth package comes with MA-388.",
                           "The package backend/src/mypaisa_agent/wealth/ comes with MA-388.",
                           "The wealth package and its import rule come with MA-388, on MA-270's registry.",
                           "The registry and wealth/ (MA-388) come next.", "MA-388 adds the wealth package.")):
        add(f"wealth given to MA-388, wording {i + 1}", "wealth", w + (" r4-a10" if i in (2, 3) else ""),
            _append("docs/backend/home-slice-design.md", f"\n\n{s}\n"), "gives wealth to MA-388")
    add("the web's lib/wealth with MA-388: passes", "wealth", w + " r4-a10",
        _append("docs/backend/home-slice-design.md", "\n\nThe page web/src/lib/wealth/home.ts reads MA-388's api.\n"),
        None)
    add("backend/CLAUDE.md loses the rule", "wealth", w,
        _resub("backend/CLAUDE.md", r"never import `?wealth`? \(MA-27\)", "never import it"), "missing the phrase")

    # hashchain: r3-c1, R4-a6
    h = "r3-c1 r4-a1 r4-a6"
    for s in ("append-only and hash-chained with the audit log", "append-only and hash-chained alongside the audit log",
              "append-only and chained into the audit log", "append-only, each event a link in the audit chain",
              "append-only and hash-chained with the audit rows",
              "append-only, each event part of the audit log's hash chain"):
        add(f"Event row: {s}", "hashchain", h,
            _on_line("ARCHITECTURE.md", "| **Event** |", lambda x, s=s: _must(x, "append-only,", s + ";")),
            r"ARCHITECTURE\.md (says|puts events in the chain)")
    add("PLAN: events hash-chained alongside the audit log", "hashchain", h,
        _resub("PLAN.md", PLAN397, r"\g<1>Its events are hash-chained alongside the audit log. "),
        r"PLAN\.md (says|puts events)")
    add("MA-27's notes: each event a link in the audit chain", "hashchain", h,
        _note_add("MA-27", "Each event is a link in the audit chain."), "MA-27's notes puts events")
    add("ARCHITECTURE loses: the chain covers the audit rows only", "hashchain", h,
        lambda dd: _edit(dd, "ARCHITECTURE.md", lambda x: re.sub(_flex("the chain covers the audit rows only"), "", x)),
        "lacks: the chain covers")

    # reversal and sharing: r2-b1, r3-b2, r2-b3, R4-a8, and the settled records (R4-a5)
    r = "r2-b1 r3-b2 r4-a1 r4-a8"
    q = "Reversal phase:"
    # Each case plants its fault in whichever state the question is in: open on every row until Arun answered, then
    # settled on every row (Arun, 11 Dec 2026, MA-388: "MA-205 brings it"); lesson 22 keeps every refusal.
    settled = "Settled: Reversal phase"
    sq = "Reversal phase: phase 2's Undo comes before MA-205 (phase 4). Which story brings the reversal event type?"

    def _drift(x: dict) -> None:
        if any(o.startswith(q) for o in x.get("open", [])):
            x.update(open=[_must(o, "Does the reversal", "Should the reversal") if o.startswith(q) else o
                           for o in x["open"]])
        else:  # settled: the question reopened on one row, worded its own way
            x.update(open=[*x.get("open", []), sq])

    def _unsettle(x: dict) -> None:
        if any(o.startswith(q) for o in x.get("open", [])):
            x.update(open=[o for o in x.get("open", []) if not o.startswith(q)])
            x.update(notes=x["notes"] + " Settled: Reversal phase. Arun: with MA-201.")
        else:  # settled everywhere: open it again on this row alone
            x.update(open=[*x.get("open", []), sq], notes=x["notes"].replace(settled, "Asked: Reversal phase"))

    def _drop(x: dict) -> None:
        x.update(open=[o for o in x.get("open", []) if not o.startswith(q)],
                 notes=x["notes"].replace(settled, "Asked: Reversal phase"))

    def _no_wait(x: dict) -> None:
        n = x["notes"]
        if "waits on MA-205's open question" in n:
            x.update(notes=_must(n, "waits on MA-205's open question", "follows MA-205"))
        else:
            x.update(notes=_must(n, settled, "Asked: Reversal phase"))

    add("MA-201's wording drifts", "reversal", r, _notes("MA-201", _drift), "worded differently|not in one state")
    add("settled on MA-205, open on MA-201 and MA-309 (or the reverse)", "reversal", r, _notes("MA-205", _unsettle),
        "not in one state")
    add("MA-34 brings the reversal", "reversal", r, _note_add("MA-34", "MA-34 brings the reversal event itself."),
        "give the reversal to MA-34")
    add("MA-34: the reversal comes with this story", "reversal", r,
        _note_add("MA-34", "The reversal event comes with this story."), "give the reversal")
    add("MA-205 drops the question, no Settled note", "reversal", r, _notes("MA-205", _drop), "MA-205 neither lists")
    add("MA-34 no longer waits", "reversal", r, _notes("MA-34", _no_wait), "MA-34's Undo neither waits")
    add("MA-395 drops the joint-record question", "sharing", "r2-b3 r4-a1",
        _notes("MA-395", lambda x: x.update(open=[o for o in x.get("open", []) if not o.startswith("Joint record:")])),
        "MA-395 neither lists")
    for name in ("reversal", "sharing", "settled"):
        add(f"fully settled records: {name} passes", name, "r3-a5 r4-a1 r4-a5 r4-a8", _whole_trace(_settle_all), None)

    # seed_order: r3-b1, R4-a8, R4-b1
    s = "r3-b1 r4-a1 r4-a8 r4-b1"
    add("the seed waits for MA-28 and MA-32", "seed_order", s,
        _note_add("MA-110", "So it waits for MA-28's audit entities and MA-32's member write."),
        "makes the seed wait on MA-28 or MA-32")
    add("the seed runs once MA-32 lands", "seed_order", s,
        _note_add("MA-110", "The seed runs once MA-32's member write lands."), "makes the seed wait")
    add("the old sentence comes back", "seed_order", s,
        _note_add("MA-110", "It seeds the members once a member write and its audit entity exist."),
        "once a member write")
    add("MA-110 loses Q1", "seed_order", s, _notes("MA-110", lambda x: x.update(
        notes=_must(" ".join(x["notes"].replace(chr(96), "").split()), Q1, ""))), "MA-110 lacks")
    add("MA-28's share goes back to creating and updating", "seed_order", s,
        _note_add("MA-28", "MA-28 brings the actions and entities beyond creating and updating records and kinds."),
        "MA-28's notes still gives")
    add("V16 loses the seed's share", "seed_order", s,
        _on_line("docs/security/standards-map.md", "| V16", lambda x: _must(x, NEW28, "beyond records and kinds")),
        "V16 (does not give|still gives)")

    # kindspec: R4-b2
    k = "r4-a1 r4-b2"
    spec = "Its walk also checks each kind's spec against its audit row."
    for where, plant in (("ARCHITECTURE 4.6", _sub("ARCHITECTURE.md", P2, P2 + " " + spec)),
                         ("PLAN.md", _resub("PLAN.md", PLAN397, r"\g<1>" + spec + " ")),
                         ("MA-397's notes", _note_add("MA-397", spec)),
                         ("the threat model", _cell(R_EDITED, 4, lambda x: spec + " " + x)),
                         ("V16", _on_line("docs/security/standards-map.md", "| V16", lambda x: x[:-1] + spec + " |"))):
        add(f"a kind's spec with no MA-28 in {where}", "kindspec", k, plant, re.escape(where) + " checks a kind's")
    add("MA-28's notes lose the spec sentence", "kindspec", k, _note_sub("MA-28", Q2_28, "MA-28 does more"),
        "MA-28's notes lack")
    add("4.8 loses what a kind's row records", "kindspec", k, _sub("ARCHITECTURE.md", Q2_ROW, "a kind's row"),
        "ARCHITECTURE 4.8 lacks")

    # auditrow: R4-c2
    a = "r4-a1 r4-c2"
    for s in ("Hash-chained, so a missing or edited row shows.", "Tamper-evident."):
        add(f"AuditEvent row: {s}", "auditrow", a,
            _on_line("ARCHITECTURE.md", "| **AuditEvent** |", lambda x, s=s: x[:-1].rstrip() + " " + s + " |"),
            "a row shows with no re-chain")
    add("AuditEvent row loses Q3", "auditrow", a,
        _on_line("ARCHITECTURE.md", "| **AuditEvent** |", lambda x: _must(x, "unless the rows after it are re-chained",
                                                                         "")), "lacks")

    # v11: R4-c3
    v = "r4-a1 r4-c3"
    add("V11 unstated", "v11", v, _on_line("docs/security/standards-map.md", "| V11", lambda x: x[:-1] + "unstated |"),
        "unstated")
    add("V11 loses sha256", "v11", v,
        _on_line("docs/security/standards-map.md", "| V11", lambda x: _must(x, "sha256", "a hash")), "sha256")
    add("V11 loses Planned (MA-397)", "v11", v,
        _on_line("docs/security/standards-map.md", "| V11", lambda x: _must(x, "Planned (MA-397)", "Planned")),
        "Planned \\(MA-397\\)")

    # ci_ddb: r3-a1, R4-a11
    ci = "r3-a1 r4-a1 r4-a11"
    add("--every only in a comment", "ci_ddb", ci,
        _resub(".github/workflows/review-nightly.yml", r"python3 scripts/review_regress\.py --every[^\n]*",
               "python3 scripts/review_regress.py MA-1  # review_regress.py --every"), "no longer runs every ledger")
    add("another DynamoDB Local digest", "ci_ddb", ci,
        _resub(".github/workflows/review-nightly.yml", r"(?s)(  every-ledger:.*?image: amazon/dynamodb-local@sha256:)\w{4}",
               r"\g<1>0000"), "does not start the Backend job's")
    add("another port", "ci_ddb", ci, _resub(".github/workflows/review-nightly.yml",
                                             r'(?s)(  every-ledger:.*?- )"8000:8000"', r'\g<1>"8001:8000"'),
        "does not start the Backend job's")
    return c


def bites() -> bool:
    """R4-a1: plants each fault the rounds found into a copy of the records and expects the check that guards it to
    exit 1 with the fault it names; a case with no expected fault must pass; and every check must first pass on the
    clean copy, so a refusal is the plant's and never the harness's (lesson 16). Arguments narrow the cases to those
    of a check or a finding id (r3-a3, r4-a2); none runs them all."""
    want = {a.lower() for a in sys.argv[2:]}
    cases = [x for x in _cases() if not want or x.check in want or want & set(x.tags)]
    if not cases:
        print("no case matches", sorted(want))
        return False
    target = Path(os.environ.get("MA27_BITES_CHECKS") or HERE)
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp) / "clean"
        for n in COPIED:
            (base / n).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / n, base / n)
        shutil.copytree(ROOT / SRC, base / SRC, ignore=shutil.ignore_patterns("__pycache__"))

        def run(root: Path, check: str) -> tuple[int, str]:
            env = dict(os.environ, MA27_CHECKS_ROOT=str(root))
            p = subprocess.run([sys.executable, str(target), check], env=env, capture_output=True, text=True,
                               check=False, timeout=300)
            return p.returncode, (p.stdout + p.stderr).replace("\\'", "'")  # a fault's repr escapes its quotes

        checks = sorted({x.check for x in cases})
        with ThreadPoolExecutor(max_workers=8) as pool:
            clean = dict(zip(checks, pool.map(lambda ch: run(base, ch), checks), strict=True))
        bad = {ch for ch, (code, _) in clean.items() if code != 0}
        for ch in sorted(bad):
            print(f"FAIL clean copy: {ch} fails before any plant:\n{clean[ch][1][-600:]}")

        def one(i_case: tuple[int, Case]) -> tuple[bool, str]:
            i, case = i_case
            if case.check in bad:
                return False, f"SKIP {case.check}: {case.name} (its check fails on the clean copy)"
            d = Path(tmp) / f"case{i}"
            shutil.copytree(base, d)
            try:
                case.plant(d)
            except PlantError as e:
                return False, f"FAIL {case.check}: {case.name}: the plant could not be made: {e}"
            code, out = run(d, case.check)
            if case.expect is None:
                ok = code == 0
                why = "passes" if ok else f"refused a sound record (exit {code}): {out[-400:]}"
            else:
                ok = code == 1 and re.search(case.expect, out) is not None
                why = ("refused" if ok else f"exit {code}, expected exit 1 with /{case.expect}/: {out[-400:]}")
            shutil.rmtree(d, ignore_errors=True)
            return ok, f"{'ok  ' if ok else 'FAIL'} {case.check}: {case.name}: {why}"

        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(one, enumerate(cases)))
    for _, line in results:
        print(line)
    failed = sum(1 for ok, _ in results if not ok)
    print(f"bites: {len(cases)} cases, {len(cases) - failed} held, {failed} failed; clean copy: "
          f"{len(checks) - len(bad)} of {len(checks)} checks pass")
    return not failed and not bad


if __name__ == "__main__":
    checks = {"status": status, "notes": notes, "serde_check": serde_check, "threat": threat, "wealth": wealth,
              "plan_card": plan_card, "reversal": reversal, "left_lists": left_lists, "sharing": sharing,
              "ma394": ma394, "docstrings": docstrings, "hashchain": hashchain, "seed_order": seed_order,
              "ci_ddb": ci_ddb, "settled": settled, "kindspec": kindspec, "auditrow": auditrow, "v11": v11,
              "bites": bites}
    sys.exit(0 if checks[sys.argv[1]]() else 1)

"""MA-491: 2a's tags on the Assets page itself. The page is today's, lifted with made-up data (../MA-492/kit), and list.js
puts the tags on every record's row, the key over the kinds and the drawings on the dark card's three figures.

    python3 all/list-build.py      -> views/list-assets-desk.html, -phone.html, -iphone.html
    ONLY=assets node kit/check.cjs list all/steps/list.json

tag() is the server's part: each record's two tags, from its kind and what the page already holds. A PPF and a life policy
are locked in, on their own pages and here, so the dark card counts them under Locked and no longer under Fixed term: what
is owned stays, its split moves by those records and no other, and the build stops if it does not
(docs/backend/asset-page-design.md, 2; Arun decides)."""

import datetime
import importlib.util
import json
import re
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROUND = HERE.parent
KIT = ROUND.parent / "MA-492/kit"
spec = importlib.util.spec_from_file_location("assets_kit", KIT / "build.py")
kit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kit)


LOCKED_IN = re.compile(r"ppf|endowment|ulip|lic\b")  # in the build, the record's kind: ppf, endowment, ulip


def tag(kind, r):
    """(nature, liquidity, what stands after the word, the pop-up's own sentence)"""
    if kind == "property":
        return "immovable", "illiquid", "", ""
    if kind == "cash":
        return "movable", "liquid", "", ""
    if kind == "investments":
        return "movable", "marketable", "", ""
    if kind == "pensions":
        age = re.search(r"opens at (\d+)", r["note"])
        return "movable", "locked_in", f"until {age[1]}" if age else "no date", f"Opens at {age[1]}." if age else "No age is on record."
    if r.get("when"):  # a deposit or a policy with its last day on record
        day = datetime.date.fromisoformat(r["when"])
        if LOCKED_IN.match(r["id"]):
            return "movable", "locked_in", f"until {day:%b %Y}", f"Pays on {day:%a} {day.day} {day:%b %Y}, not before."
        return "movable", "fixed_term", re.search(r"matures (.+)$", r["note"])[1], f"Pays on {day:%a} {day.day} {day:%b %Y}."
    return "movable", "locked_in", "no date", "No date is on record, so the app counts it as locked."


def data():
    d = json.loads(kit.data("assets").replace("<\\/", "</"))
    sums, count = Counter(), Counter()
    for g in d["groups"]:
        for r in g["rows"]:
            n, k, after, says = tag(g["id"], r)
            r["tags"] = {"nature": n, "liquidity": k, "after": after, "says": says}
            r["who"] = re.sub(r" · (matures|opens at) .+$", "", r["note"])  # the tag carries the date now
            r["pounds"] = int((r.get("alt") or r["fig"])["amount"])
            count[k] += 1; count[n] += 1
            count[g["id"], k] += 1
        whole, ks = int(g["total"]["amount"]), sorted({r["tags"]["liquidity"] for r in g["rows"]})
        part = {k: sum(r["pounds"] for r in g["rows"] if r["tags"]["liquidity"] == k) for k in ks}
        # rows are whole pounds, so the largest part takes the odd pound and the kind's total stands
        part[max(part, key=part.get)] += whole - sum(part.values())
        g["split"] = part
        for k, v in part.items():
            sums[k] += v
        sums["immovable" if g["id"] == "property" else "movable"] += whole
    shown = {"liquid": sums["liquid"] + sums["marketable"], "fixed": sums["fixed_term"], "locked": sums["locked_in"] + sums["illiquid"]}
    page = re.findall(r'<span class="mp-hl nowrap">£([\d,]+)</span>', (KIT / "pages/assets-phone.html").read_text().split('class="hsp"')[1])[:3]
    today = [int(x.replace(",", "")) for x in page]
    moved = [r["pounds"] for g in d["groups"] for r in g["rows"] if r["tags"]["liquidity"] == "locked_in" and r.get("when")]
    assert list(shown.values()) == [today[0], today[1] - sum(moved), today[2] + sum(moved)], (page, shown, moved)
    d["card"] = {page[1]: f"{shown['fixed']:,}", page[2]: f"{shown['locked']:,}", "28 pay out at maturity": f"{count['fixed_term']} pay out at maturity",
        "4 homes, 5 pensions": f"{count['locked_in'] + count['illiquid']} records"}
    d["sums"] = dict(sums); d["counts"] = {k: v for k, v in count.items() if isinstance(k, str)}
    print("tags:", d["counts"], d["sums"], "three totals:", shown)
    return d


def build(d, device):
    size = "desk" if device == "desk" else "phone"
    body = (KIT / f"pages/assets-{size}.html").read_text()
    head, rest = body.split('class="hsp"', 1)
    for was, now in d["card"].items():
        assert rest.count(was) >= 1, was
        rest = rest.replace(was, now, 1)
    body = head + 'class="hsp"' + rest
    a = body.index('<section class="l5-card l5-kinds"')
    body = body[:a] + '<section id="rec" ' + body[a + len("<section "):]
    if device == "iphone":
        body = kit.ios("assets", body)
    words = json.loads((ROUND / "kit/tags.json").read_text())
    text = json.dumps({"assets": d, "words": {k: words[k] for k in ("nature", "liquidity")}}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    css = "".join(f'<link rel="stylesheet" href="../{f}">' for f in ("../MA-492/kit/pages/app.css", "kit/kit.css", "all/tags.css", "all/list.css"))
    js = "".join(f'<script src="../{f}"></script>' for f in ("kit/kit.js", "all/tags.js", "all/list.js"))
    out = ROUND / f"views/list-assets-{device}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="assets" data-device="{device}" data-option="list">\n<meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Assets, {device}</title>\n{css}\n'
        f'<body>{body}\n<script type="application/json" id="data">{text}</script>\n{js}\n</body></html>\n')
    return out


if __name__ == "__main__":
    d = data()
    for device in ("desk", "phone", "iphone"):
        print(build(d, device).relative_to(ROUND))

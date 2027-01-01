"""The round's page, ../options.html, for five stories (MA-501 to MA-505): options.tpl.html filled from options.json (the picks, their order, the names of the pages)
and from each design's own show.json. A design whose show.json is not there yet is left out, and said so.

    python3 kit/options.py [part ...]      -> all the parts, or only those named (pictures, home, record, search)"""

import json
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
REVIEWS = KIT.parents[1]
said = json.loads((KIT / "options.json").read_text())
parts = []
for part in said["parts"]:
    if sys.argv[1:] and part["id"] not in sys.argv[1:]:
        continue
    options = []
    for o in part["options"]:
        shows = [(r, c, REVIEWS / r / c / "show.json") for r, c in o["from"]]
        missing = [str(f.relative_to(REVIEWS)) for _, _, f in shows if not f.is_file()]
        if missing:
            print("left out", o["k"], "for want of", *missing)
            continue
        read = [(r, c, json.loads(f.read_text())) for r, c, f in shows]
        pages = [{"name": said["names"][r][p], "file": f"{r}/views/{c}-{p}", "try": v["try"]} for r, c, s in read for p, v in s["pages"].items()]
        for p in pages:
            assert all((REVIEWS / f"{p['file']}-{d}.html").is_file() for d in ("desk", "phone", "iphone")), p["file"]
        join = lambda key: list(dict.fromkeys(s[key] for _, _, s in read if s.get(key)))  # noqa: E731
        options.append({"k": o["k"], "rec": o.get("rec", False), "name": read[0][2]["name"], "lead": join("line"), "best": join("best"), "cost": join("gives"), "pages": pages})
    parts.append({"id": part["id"], "short": part["short"], "title": part["title"], "intro": part["intro"], "options": options})
page = (KIT / "options.tpl.html").read_text()
for mark, value in (("/*PARTS*/[]", json.dumps(parts, ensure_ascii=False).replace("</", "<\\/")), ("/*FOOT*/", said["foot"])):
    assert page.count(mark) == 1, mark
    page = page.replace(mark, value)
(KIT.parent / "options.html").write_text(page)
print(len(page), [(p["id"], [o["k"] for o in p["options"]]) for p in parts])

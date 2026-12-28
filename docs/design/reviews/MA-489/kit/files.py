"""python3 kit/files.py: every file all.html shows, each at its path under docs/design, by reading what each view loads. Fails on one
that is missing."""
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]  # docs/design
page = (ROOT / "reviews/MA-489/all.html").read_text()
opts = json.loads(re.search(r"/\*OPTIONS\*/(.*?)/\*END\*/", page, re.S)[1])
todo = [f"reviews/{o['folder']}/views/{o['k']}-{p}-{d}.html" for o in opts for p in o["press"] for d in ("desk", "phone", "iphone")]
seen = {}
while todo:
    f = todo.pop()
    if f in seen:
        continue
    path = ROOT / f
    assert path.is_file(), f"missing: {f}"
    text = path.read_text(errors="replace") if path.suffix in {".html", ".css", ".js"} else ""
    seen[f] = path.stat().st_size
    found = re.findall(r'<(?:link|script)[^>]*?(?:href|src)="([^"#:]+)"', text) if path.suffix == ".html" else re.findall(r"url\(['\"]?([^'\")#:]+)['\"]?\)", text) if path.suffix == ".css" else []
    todo += [os.path.normpath(os.path.join(os.path.dirname(f), x)) for x in found if not x.startswith("/")]
print(json.dumps(sorted(seen)))

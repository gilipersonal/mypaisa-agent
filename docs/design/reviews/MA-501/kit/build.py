"""MA-501: builds one option's live views, on the web app's own pages, with made-up figures only.

    python3 kit/build.py 1a                 -> views/1a-home-desk.html, -phone, -iphone, and the same for deposit, account, savings
    python3 kit/build.py 1a deposit         -> that page alone
    python3 kit/build.py 2a                 -> views/2a-assets-desk.html, -phone, -iphone, and the same for debts

The first pick (1x) is an asset's own page. The option owns 1x/<page>.html (what goes inside the record's card), 1x.css, 1x.js, and, where a page needs
its own, 1x/<page>.css and 1x/<page>.js, loaded after them; 1x/parts.json lists shared parts in load order (paths from this folder, so
"../MA-497/3a/land.js" works), and one that is not there yet is left out. A page whose html is not there yet is skipped.

The second pick (2x) is the search on Assets and on Debts. Its views are the picked pages as they stand (MA-497's 3a Assets, MA-496's 1d Debts) with the
option's 2x.css and 2x.js, and 2x/<page>.css and 2x/<page>.js, loaded last. They wear MA-503's new pictures.

A view reads its hash: #dark, #calm (Reduce Motion), #flat (no 3D), #play3 (play it again)."""

import importlib.util
import json
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROUND, REVIEWS = KIT.parent, KIT.parents[1]
RECORD = {"home": "home", "deposit": "fd3", "account": "account", "savings": "savings"}  # the page, and its record in records.json
MORE = {"flat": "flat", "plot": "plot", "mis": "mis", "policy": "policy", "ppf": "ppf", "matured": "matured", "shares": "shares", "fund": "fund", "bare": "bare", "pension": "pension"}
FOUND = {"assets": ("MA-497", "3a"), "debts": ("MA-496", "1d")}
SHELL = "Home, Reading"  # the name of the record the shell was lifted with


def kit_of(story):
    spec = importlib.util.spec_from_file_location(f"kit_{story[3:]}", REVIEWS / story / "kit/build.py")
    made = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(made)
    return made


def write(name, text):
    out = ROUND / "views" / name
    out.parent.mkdir(exist_ok=True)
    out.write_text(text)
    return out.relative_to(ROUND)


def record(option, page, device):
    size = "desk" if device == "desk" else "phone"
    data = json.loads((KIT / "records.json").read_text())
    data = {"note": data["note"], "today": data["today"], "debts": {"debts": []}} | {p: data[k] for p, k in (RECORD | MORE).items()}
    mine = (ROUND / option / f"{page}.html").read_text()
    own = {k: ROUND / option / f"{page}.{k}" for k in ("css", "js")}
    listed = ROUND / option / "parts.json"
    parts = [x for x in json.loads(listed.read_text()) if (ROUND / x).is_file()] if listed.is_file() else []
    code = "".join(f.read_text() for f in (ROUND / f"{option}.js", own["js"]) if f.is_file())
    assert "</" + "script" not in code + mine and "<script" not in mine
    title = data[page]["title"].replace("&", "&amp;")
    card = f'<article class="rec" id="rec" data-record="{page}" aria-label="{title}">{mine}</article>'
    if device == "iphone":
        body = kit_of("MA-496").ios(card)
    else:
        body = (KIT / f"pages/record-{size}.html").read_text().replace(SHELL, title)
        a = body.index('<article class="rec')
        body = body[:a] + card + body[body.index("</article>", a) + 10 :]
    css = "".join(f'<link rel="stylesheet" href="../{x}">' for x in [*(p for p in parts if p.endswith(".css")), f"{option}.css"])
    js = "".join(f'<script src="../{x}"></script>' for x in [*(p for p in parts if p.endswith(".js")), f"{option}.js"])
    if own["css"].is_file():
        css += f'<link rel="stylesheet" href="../{option}/{page}.css">'
    if own["js"].is_file():
        js += f'<script src="../{option}/{page}.js"></script>'
    text = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    return write(f"{option}-{page}-{device}.html", f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="{page}" data-device="{device}" data-option="{option}">\n<meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{option} {title}, {device}</title>\n'
        f'<link rel="stylesheet" href="../kit/pages/app.css"><link rel="stylesheet" href="../kit/kit.css">{css}\n'
        f'<body>{body}\n<script type="application/json" id="data">{text}</script>\n<script src="../kit/kit.js"></script>\n{js}\n</body></html>\n')


def search(option, page, device):
    story, picked = FOUND.get(page) or FOUND["debts"]
    was = kit_of(story).build(picked, page, device)
    text = was.read_text().replace('="../', f'="../../{story}/').replace(f'data-option="{picked}"', f'data-option="{option}"')
    new = kit_of("MA-503")  # the pages wear the new pictures (MA-503), as its own build puts them in: before the shared script, and after it
    new_tags = lambda part: new.tags(new.parts(part)).replace('="../', '="../../MA-503/')  # noqa: E731
    shared = f'<script src="../../{story}/{picked}.js"></script>'
    assert text.count(shared) == 1
    text = text.replace(shared, new_tags("before") + shared + new_tags("after")).replace("\n<body>", new_tags("css") + "\n<body>", 1)
    here = '<script src="../../MA-496/1d.js"></script>'  # a debt's page opens in this round's folder, and its way back leads to this option's Debts
    text = text.replace(here, f"{here}<script>(function () {{ var h = D.href; D.href = function (p, m) {{ return h(p, m).replace('1d-', '{option}-'); }}; }})();</script>")
    mine = [f"{option}.css", f"{option}.js", f"{option}/{page}.css", f"{option}/{page}.js"] if page in FOUND else []  # a debt's own page has no search on it
    css = "".join(f'<link rel="stylesheet" href="../{x}">' for x in mine if x.endswith(".css") and (ROUND / x).is_file())
    js = "".join(f'<script src="../{x}"></script>' for x in mine if x.endswith(".js") and (ROUND / x).is_file())
    assert text.count("\n<body>") == 1 and text.count("\n</body>") == 1
    return write(f"{option}-{page}-{device}.html", text.replace("\n<body>", f"{css}\n<body>", 1).replace("\n</body>", f"\n{js}</body>", 1))


if __name__ == "__main__":
    option, only = sys.argv[1], sys.argv[2:]
    for page in only or ([*FOUND, "mortgage", "homeloan", "card"] if option.startswith("2") else [*RECORD, *MORE]):
        if option.startswith("2") or (ROUND / option / f"{page}.html").is_file():
            for device in ("desk", "phone", "iphone"):
                print((search if option.startswith("2") else record)(option, page, device))

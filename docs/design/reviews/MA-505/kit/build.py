"""MA-505: builds one option's live views of a debt's own page, in the app's own page, with made-up debts only.

    python3 kit/build.py d1              -> views/d1-mortgage-desk.html, -phone, -iphone, and the same for open, card, clear
    python3 kit/build.py d1 open         -> that page alone

An option dN owns dN.css, dN.js and dN/*: dN/<page>.html (what goes inside the record's card), dN/<page>.css and .js (loaded last), dN/parts.json (shared parts in load
order, as paths from this folder; one that is not there yet is left out). A page whose html is not there yet is skipped. A view reads its hash: #dark, #calm, #flat (no 3D), #play3."""

import importlib.util
import json
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROUND, REVIEWS = KIT.parent, KIT.parents[1]
spec = importlib.util.spec_from_file_location("kit_496", REVIEWS / "MA-496/kit/build.py")
was = importlib.util.module_from_spec(spec)
spec.loader.exec_module(was)
PAGES = {"mortgage": "mortgage", "open": "homeloan", "card": "card", "clear": "homeloan"}  # the page, and the lifted page it stands in


def tags(files):
    return "".join(f'<link rel="stylesheet" href="../{x}">' if x.endswith(".css") else f'<script src="../{x}"></script>' for x in files if (ROUND / x).is_file())


def build(option, page, device):
    data = json.loads((KIT / "records.json").read_text())
    mine = (ROUND / option / f"{page}.html").read_text()
    parts = json.loads((ROUND / option / "parts.json").read_text()) + [f"{option}.css", f"{option}.js", f"{option}/{page}.css", f"{option}/{page}.js"]
    assert "<script" not in mine and not any("</" + "script" in (ROUND / x).read_text() for x in parts if x.endswith(".js") and (ROUND / x).is_file())
    title = data[page]["title"].replace("&", "&amp;")
    card = f'<article class="rec" id="rec" data-record="{page}" aria-label="{title}">{mine}</article>'
    if device == "iphone":
        body = was.ios(card)
    else:
        body = (REVIEWS / f"MA-496/kit/pages/{PAGES[page]}-{'desk' if device == 'desk' else 'phone'}.html").read_text()
        for old in ("homeloan", "mortgage", "card"):
            body = body.replace(json.loads((REVIEWS / "MA-496/kit/records.json").read_text())[old]["title"].replace("&", "&amp;"), title) if PAGES[page] == old else body
        a = body.index('<article class="rec')
        body = body[:a] + card + body[body.index("</article>", a) + 10 :]
    text = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    parts.insert(parts.index("../MA-496/1d.js") + 1, "../MA-503/kit/links.js")  # the way back opens this round's Debts
    out = ROUND / "views" / f"{option}-{page}-{device}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="{page}" data-device="{device}" data-option="{option}">\n<meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{option} {title}, {device}</title>\n'
        f'<link rel="stylesheet" href="../../MA-496/kit/pages/app.css"><link rel="stylesheet" href="../../MA-496/kit/kit.css">{tags(x for x in parts if x.endswith(".css"))}\n'
        f'<body>{body}\n<script type="application/json" id="data">{text}</script>\n<script src="../../MA-496/kit/kit.js"></script>\n{tags(x for x in parts if x.endswith(".js"))}\n</body></html>\n')
    print(out.relative_to(ROUND))


if __name__ == "__main__":
    option, only = sys.argv[1], sys.argv[2:] or PAGES
    for page in only:
        if (ROUND / option / f"{page}.html").is_file():
            for device in ("desk", "phone", "iphone"):
                build(option, page, device)

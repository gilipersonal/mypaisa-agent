"""MA-497: builds one option's live views. Each view is the web app's own Home or Assets (kit/capture.cjs lifted it, made-up figures only)
with the option's own markup in place of everything under the page's header, its css and its js.

    python3 kit/build.py 2a              -> views/2a-home-desk.html, -phone, -iphone, and the same for assets
    python3 kit/build.py 2a assets       -> that page alone

An option 2x owns 2x/home.html, 2x/assets.html, 2x.css and 2x.js, and, where a page needs its own, 2x/<page>.css and 2x/<page>.js, loaded
after them. A view reads its hash: #dark, #calm (Reduce Motion), #flat (no 3D), #play3 (play it again). K.all is {home, assets, debts}: the three
documents as the server sends them (kit/docs)."""

import json
import re
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROUND, DESIGN = KIT.parent, KIT.parents[2]
sys.path.insert(0, str(DESIGN / "reviews/MA-477/kit"))
import frame  # noqa: E402

IOS = "".join(re.findall(r"<style[^>]*>(.*?)</style>", (DESIGN / "ios-v1/iPhone v4 · Home charts.dc.html").read_text(), re.S))
PAGES = ("home", "assets")
TITLE = {"home": "Home", "assets": "Assets"}


def ios(page, inner):
    top = frame.IPH.replace('<div class="largetitle">Home</div>', f'<div class="largetitle">{TITLE[page]}</div>')
    return (f'<div id="device"><template shadowrootmode="open"><link rel="stylesheet" href="../../../ios-v1/tokens.css"><link rel="stylesheet" href="../../../ios-v1/ios.css"><style>{IOS}\n'
            f':host{{display:block}}.dev-iphone{{margin:0!important;box-shadow:none!important;height:874px!important}}.kit-slot{{margin:0 -16px}}</style><div class="dev dev-iphone mp t-light" id="dev">{top}<div class="kit-slot"><slot></slot></div></div></div>'
            f'{frame.IPT}</div></div></template>{inner}</div>')


def build(option, page, device):
    # an option may be made of parts: <option>/parts.json lists them in the order they load; one that is not there yet is left out
    listed = ROUND / option / "parts.json"
    parts = [x for x in json.loads(listed.read_text()) if (ROUND / x).is_file()] if listed.is_file() else []
    size = "desk" if device == "desk" else "phone"
    body = (KIT / f"pages/{page}-{size}.html").read_text()
    mine = (ROUND / option / f"{page}.html").read_text()
    js = (ROUND / f"{option}.js").read_text()
    own = {k: (ROUND / option / f"{page}.{k}") for k in ("css", "js")}
    assert "</" + "script" not in js + mine + (own["js"].read_text() if own["js"].is_file() else "") and "<script" not in mine
    card = f'<div class="rec-page" id="rec" data-record="{page}">{mine}</div>'
    a = body.index("</header>", body.index('<header class="mp-pagehead"')) + 9
    at, deep = body.index('<div class="mp-pagepad'), 0
    for m in re.finditer(r"<(/?)div\b", body[at:]):
        deep += -1 if m.group(1) else 1
        if deep == 0:
            z = at + m.start()
            break
    body = body[:a] + card + body[z:]
    if device == "iphone":
        body = ios(page, card)
    data = json.dumps({n: json.loads((KIT / f"docs/{n}.json").read_text()) for n in ("home", "assets", "debts")}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    out = ROUND / "views" / f"{option}-{page}-{device}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="{page}" data-device="{device}" data-option="{option}">\n<meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{option} {TITLE[page]}, {device}</title>\n'
        f'<link rel="stylesheet" href="../kit/pages/app.css"><link rel="stylesheet" href="../kit/kit.css"><link rel="stylesheet" href="../{option}.css">'
        + "".join(f'<link rel="stylesheet" href="../{x}">' for x in parts if x.endswith(".css"))
        + (f'<link rel="stylesheet" href="../{option}/{page}.css">' if own["css"].is_file() else "") + "\n"
        f'<body>{body}\n<script type="application/json" id="data">{data}</script>\n<script src="../kit/kit.js"></script>\n'
        + "".join(f'<script src="../{x}"></script>' for x in parts if x.endswith(".js")) + f'<script src="../{option}.js"></script>'
        + (f'<script src="../{option}/{page}.js"></script>' if own["js"].is_file() else "") + "\n</body></html>\n")
    return out


if __name__ == "__main__":
    option, only = sys.argv[1], sys.argv[2:] or PAGES
    for page in only:
        if (ROUND / option / f"{page}.html").is_file():
            for device in ("desk", "phone", "iphone"):
                print(build(option, page, device).relative_to(ROUND))

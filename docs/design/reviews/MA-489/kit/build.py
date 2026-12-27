"""MA-489: builds one option's live views. Each view is the web app's own page (kit/capture.cjs lifted it, made-up figures
only) with the option's own markup in place of the record, its css and its js.

    python3 kit/build.py 1a      -> views/1a-flat-desk.html, -phone, -iphone, and the same for savings and deposit
    python3 kit/build.py 2a      -> views/2a-tags-desk.html, -phone, -iphone

An option 1x owns 1x/flat.html, 1x/savings.html and 1x/deposit.html (what goes inside the record's card), 1x.css and 1x.js; an
option 2x owns 2x/tags.html, 2x.css and 2x.js. A view reads its hash: #dark, #calm (Reduce Motion), #play3 (play it again)."""

import json
import re
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROUND, DESIGN = KIT.parent, KIT.parents[2]
MIS = (DESIGN / "ios-v1/iPhone v4 · An MIS deposit.dc.html").read_text()
IOS = re.search(r"<style[^>]*>(.*?)</style>", MIS, re.S).group(1)
_i = MIS.index('<div class="dev dev-iphone')
TOP = MIS[MIS.index('<div class="island">', _i) : MIS.index('<main class="scroll">', _i)]
_e = MIS.index("</main>", _i)
_h = '<div class="homebar"></div>'
END = MIS[_e + 7 : MIS.index(_h, _e) + len(_h)]
TITLE = {"flat": "A flat being built", "savings": "A savings account", "deposit": "A term deposit", "tags": "Assets, tagged"}


def ios(inner):
    return (f'<div id="device"><template shadowrootmode="open"><link rel="stylesheet" href="../../../ios-v1/tokens.css"><link rel="stylesheet" href="../../../ios-v1/ios.css"><style>{IOS}\n'
            f':host{{display:block}}.dev-iphone{{margin:0!important;box-shadow:none!important;height:874px!important}}.kit-slot{{margin:0}}</style><div class="dev dev-iphone mp t-light" id="dev">{TOP}<main class="scroll"><div class="kit-slot"><slot></slot></div></main>'
            f'{END}</div></div></template>{inner}</div>')


def build(option, page, device):
    size = "desk" if device == "desk" else "phone"
    body = (KIT / f"pages/{'savings' if page == 'tags' else page}-{size}.html").read_text()
    if page == "tags":
        body = body.replace("Ask about Savings · Banyan Post, Park Road (…4417)", "Ask about your assets").replace("87 assets in the UK and India", "12 of 87 assets, one or more of each kind")
        body = re.sub(r"(<h1[^>]*>)\s*Savings · Banyan Post, Park Road \(…4417\)\s*(</h1>)", r"\1Assets\2", body)
    a = body.index('<article class="rec')
    a_end = body.index(">", a) + 1
    z = body.index("</article>", a)
    mine = (ROUND / option / f"{page}.html").read_text()
    js = (ROUND / f"{option}.js").read_text()
    assert "</" + "script" not in js + mine and "<script" not in mine
    card = f'<article class="rec" id="rec" data-record="{page}">{mine}</article>'
    body = body[:a] + card + body[z + len("</article>") :]
    if device == "iphone":
        body = ios(card)
    data = json.dumps(json.loads((KIT / "records.json").read_text()) | {"tags": json.loads((KIT / "tags.json").read_text())}, ensure_ascii=False).replace("</", "<\\/")
    out = ROUND / "views" / f"{option}-{page}-{device}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="{page}" data-device="{device}" data-option="{option}">\n<meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{option} {TITLE[page]}, {device}</title>\n'
        f'<link rel="stylesheet" href="../kit/pages/app.css"><link rel="stylesheet" href="../kit/kit.css"><link rel="stylesheet" href="../{option}.css">\n'
        f'<body>{body}\n<script type="application/json" id="data">{data}</script>\n<script src="../kit/kit.js"></script>\n<script src="../{option}.js"></script>\n</body></html>\n')
    return out


if __name__ == "__main__":
    for option in sys.argv[1:]:
        for page in ("tags",) if option.startswith("2") else ("flat", "savings", "deposit"):
            for device in ("desk", "phone", "iphone"):
                print(build(option, page, device).relative_to(ROUND))

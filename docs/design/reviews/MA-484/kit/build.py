"""MA-484 and MA-483: builds one option's live views. Each view is the real page (kit/capture.cjs lifted it, made-up
figures only) with the option's own css and js over it.

    python3 kit/build.py 2a                 every page the option covers, on a laptop, a phone browser and the iPhone
    -> views/2a-home-desk.html, views/2a-home-phone.html, views/2a-home-iphone.html, views/2a-assets-desk.html, ...

An option 2x covers home, assets and debts; an option 1x (a payout tapped) covers home alone. Its files are <option>.css
and <option>.js beside this folder. A view reads its hash: #dark, #calm (Reduce Motion), #play3 (play it again)."""

import json
import re
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROUND, DESIGN = KIT.parent, KIT.parents[2]
sys.path.insert(0, str(DESIGN / "reviews/MA-477/kit"))
import frame  # noqa: E402

TITLE = {"home": "Home", "assets": "Assets", "debts": "Debts"}
IOS = "".join(re.findall(r"<style[^>]*>(.*?)</style>", (DESIGN / "ios-v1/iPhone v4 · Home charts.dc.html").read_text(), re.S))


def names():
    """The sample data's names, by pattern, and the boards' names for them; capture.cjs uses the same file."""
    return json.loads((KIT / "names.json").read_text())


def data(page):
    """The document the page was drawn from, in the boards' names."""
    where = {"home": "home-page/board.json", "assets": "assets/assets.akash.household.GBP.json", "debts": "debts/debts.akash.household.GBP.json"}
    t = (DESIGN.parents[1] / "backend/tests/golden" / where[page]).read_text()
    for a, b in names():
        t = re.sub(a, b, t)
    return json.dumps(json.loads(t), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def ios(page, inner):
    top = frame.IPH.replace('<div class="largetitle">Home</div>', f'<div class="largetitle">{TITLE[page]}</div>')
    return (f'<div id="device"><template shadowrootmode="open"><link rel="stylesheet" href="../../../ios-v1/tokens.css"><link rel="stylesheet" href="../../../ios-v1/ios.css"><style>{IOS}\n'
            f':host{{display:block}}.dev-iphone{{margin:0!important;box-shadow:none!important}}.kit-slot{{margin:0 -16px}}</style><div class="dev dev-iphone mp t-light" id="dev">{top}<div class="kit-slot"><slot></slot></div></div></div>'
            f'{frame.IPT}</div></div></template>{inner}</div>')


def build(option, page, device):
    size = "desk" if device == "desk" else "phone"
    pages = KIT / "pages"
    lifted = "near" if option.startswith("1") else page
    body = (pages / f"{lifted}-{size}.html").read_text()
    states = "".join(f'<template data-state="{p.stem.split(f"{size}-", 1)[1]}">{p.read_text()}</template>' for p in sorted(pages.glob(f"{lifted}-{size}-*.html")))
    js = (ROUND / f"{option}.js").read_text()
    assert "</" + "script" not in js
    html = (f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="{page}" data-device="{device}" data-option="{option}">\n<meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{option} {TITLE[page]}, {device}</title>\n'
            f'<link rel="stylesheet" href="../kit/pages/app.css"><link rel="stylesheet" href="../kit/kit.css"><link rel="stylesheet" href="../{option}.css">\n'
            f'<body>{ios(page, body) if device == "iphone" else body}\n{states}<script type="application/json" id="data">{data(page)}</script>\n'
            f'<script type="application/json" id="payouts">{(KIT / "payouts.json").read_text()}</script>\n<script src="../kit/kit.js"></script>\n<script src="../{option}.js"></script>\n</body></html>\n')
    out = ROUND / "views" / f"{option}-{page}-{device}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html)
    return out


if __name__ == "__main__":
    css = KIT / "pages/app.css"
    css.write_text(css.read_text().replace('url("/fonts/', 'url("../../../../ds-v1/'))
    for option in sys.argv[1:]:
        (ROUND / f"{option}.css").touch()
        (ROUND / f"{option}.js").touch()
        for page in ("home",) if option.startswith("1") else ("home", "assets", "debts"):
            for device in ("desk", "phone", "iphone"):
                print(build(option, page, device).relative_to(ROUND))

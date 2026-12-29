"""MA-496: builds one option's live views. Each view is the web app's own Debts page (kit/capture.cjs lifted it, made-up
figures only) with the option's own markup in place of what it draws, its css and its js.

    python3 kit/build.py 1a               -> views/1a-debts-desk.html, -phone, -iphone, and the same for mortgage, homeloan, card
    python3 kit/build.py 1a homeloan      -> that page alone

An option 1x owns 1x/debts.html (the whole of the Debts page under its header), 1x/mortgage.html, 1x/homeloan.html and
1x/card.html (what goes inside the record's card), 1x.css and 1x.js, and, where a page needs its own, 1x/<page>.css and
1x/<page>.js, loaded after them. A page whose html is not there yet is skipped. A view reads its hash: #dark, #calm (Reduce
Motion), #play3 (play it again)."""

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
PAGES = ("debts", "mortgage", "homeloan", "card")
TITLE = {"debts": "Debts", "mortgage": "A mortgage", "homeloan": "A home loan", "card": "A credit card"}



LOOKS = ("1b", "1c")


def switched(page):
    """The page is not shown before it is whole (rel=expect), and a page that was turned to starts folded (look-in)."""
    link = '<link rel="stylesheet" href="../switch.css">'
    early = '<link rel="expect" href="#look-end" blocking="render"><script>if (/-from1[bc]/.test(location.hash)) document.documentElement.classList.add("look-in", "look-came");</script>'
    page = page.replace('<link rel="stylesheet" href="../../../ios-v1/ios.css">', '<link rel="stylesheet" href="../../../ios-v1/ios.css">' + link, 1)
    page = page.replace('<link rel="stylesheet" href="../kit/pages/app.css">', early + '<link rel="stylesheet" href="../kit/pages/app.css">', 1)
    page = page.replace('<link rel="stylesheet" href="../kit/kit.css">', '<link rel="stylesheet" href="../kit/kit.css">' + link, 1)
    page = page.replace('<script src="../kit/kit.js"></script>', '<script src="../kit/kit.js"></script>\n<script src="../switch.js"></script>', 1)
    return page.replace("\n</body>", '\n<i id="look-end" hidden></i></body>', 1)


def ios(inner):
    return (f'<div id="device"><template shadowrootmode="open"><link rel="stylesheet" href="../../../ios-v1/tokens.css"><link rel="stylesheet" href="../../../ios-v1/ios.css"><style>{IOS}\n'
            f':host{{display:block}}.dev-iphone{{margin:0!important;box-shadow:none!important;height:874px!important}}.kit-slot{{margin:0}}</style><div class="dev dev-iphone mp t-light" id="dev">{TOP}<main class="scroll"><div class="kit-slot"><slot></slot></div></main>'
            f'{END}</div></div></template>{inner}</div>')


def parts_of(option):
    """An option may be made of parts: <option>/parts.json lists them in the order they load; one that is not there yet is left out."""
    listed = ROUND / option / "parts.json"
    found = [x for x in json.loads(listed.read_text()) if (ROUND / x).is_file()] if listed.is_file() else []
    css = "".join(f'<link rel="stylesheet" href="../{x}">' for x in found if x.endswith(".css"))
    return css, "".join(f'<script src="../{x}"></script>' for x in found if x.endswith(".js"))


def build(option, page, device):
    size = "desk" if device == "desk" else "phone"
    body = (KIT / f"pages/{page}-{size}.html").read_text()
    mine = (ROUND / option / f"{page}.html").read_text()
    js = (ROUND / f"{option}.js").read_text()
    own = {k: (ROUND / option / f"{page}.{k}") for k in ("css", "js")}
    assert "</" + "script" not in js + mine + (own["js"].read_text() if own["js"].is_file() else "") and "<script" not in mine
    if page == "debts":  # everything under the page's header
        card = f'<div class="rec-page" id="rec" data-record="debts">{mine}</div>'
        a = body.index("</header>", body.index('<header class="mp-pagehead"')) + 9
        at, deep = body.index('<div class="mp-pagepad'), 0
        for m in re.finditer(r"<(/?)div\b", body[at:]):
            deep += -1 if m.group(1) else 1
            if deep == 0:
                z = at + m.start()
                break
        body = body[:a] + card + body[z:]
    else:
        card = f'<article class="rec" id="rec" data-record="{page}">{mine}</article>'
        a = body.index('<article class="rec')
        z = body.index("</article>", a) + len("</article>")
        body = body[:a] + card + body[z:]
    if device == "iphone":
        body = ios(card)
    data = json.dumps(json.loads((KIT / "records.json").read_text()), ensure_ascii=False).replace("</", "<\\/")
    out = ROUND / "views" / f"{option}-{page}-{device}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="{page}" data-device="{device}" data-option="{option}">\n<meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{option} {TITLE[page]}, {device}</title>\n'
        f'<link rel="stylesheet" href="../kit/pages/app.css"><link rel="stylesheet" href="../kit/kit.css">{parts_of(option)[0]}<link rel="stylesheet" href="../{option}.css">'
        + (f'<link rel="stylesheet" href="../{option}/{page}.css">' if own["css"].is_file() else "") + "\n"
        f'<body>{body}\n<script type="application/json" id="data">{data}</script>\n<script src="../kit/kit.js"></script>\n{parts_of(option)[1]}<script src="../{option}.js"></script>'
        + (f'<script src="../{option}/{page}.js"></script>' if own["js"].is_file() else "") + "\n</body></html>\n")
    if option in LOOKS:  # the switch between the two looks that were kept: switch.css and switch.js, in the page and in the iPhone's bar
        out.write_text(switched(out.read_text()))
    return out


if __name__ == "__main__":
    option, only = sys.argv[1], sys.argv[2:] or PAGES
    for page in only:
        if (ROUND / option / f"{page}.html").is_file():
            for device in ("desk", "phone", "iphone"):
                print(build(option, page, device).relative_to(ROUND))

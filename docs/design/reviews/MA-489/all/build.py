"""MA-489: the picked page, 1a, for every kind of asset, as live views in the app's own page (kit/build.py's shell).

    python3 all/build.py                every record in all/records.json
    python3 all/build.py home plot      only these
    -> views/all-<record>-desk.html, -phone.html, -iphone.html

A record's picture is P.PICS[record.pic], in all/pics/<file>.js with its css beside it; FILES says which file. Check one with
    ONLY=home,plot node kit/check.cjs all all/steps/homes.json"""

import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROUND = HERE.parent
sys.path.insert(0, str(ROUND / "kit"))
from build import KIT, ios  # noqa: E402

FILES = {"flat": "first", "savings": "first", "deposit": "first", "home": "homes", "mis": "payouts", "fd3": "payouts", "policy": "terms", "ppf": "terms", "matured": "terms",
         "shares": "holdings", "fund": "holdings", "bare": "holdings", "pension": "kept", "account": "kept"}
UP = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"></path></svg>'
BACK = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>'


def card(r):
    e = html.escape
    return f'''<div class="a-top">
<header class="a-head">
<a class="a-back" href="#">{BACK}All assets</a>
<div class="a-name"><span class="mp-over mp-ink2">{e(r["over"])}</span><h2 class="mp-t2 a-ttl">{e(r["title"])}</h2></div>
<div class="a-val"><span class="mp-num-l" data-money>{e(r["value"])}</span><span class="a-val2" data-host="beside"></span><p class="mp-sub mp-ink2 a-alt" data-host="alt"></p></div>
<div class="a-chips" data-host="chips"></div>
<button type="button" class="mp-btn mp-btn-tinted a-upd">{UP}Update<span class="sr-only"> {e(r["title"])}</span></button>
</header>
<section class="a-pic" aria-label="The record in one picture"><p class="a-say mp-sub" aria-live="polite" data-host="say"></p><div class="a-draw" data-host="draw"></div><div class="a-sum" data-host="sum"></div><div class="a-what" data-host="what" hidden></div></section>
</div>
<div class="a-mos a-strip" data-host="strip" role="group" aria-label="The figures"></div>
<section class="a-det" data-host="det" aria-label="Key details"></section>
<div class="a-mos a-foot" data-host="foot"></div>
<p class="sr-only" role="status" data-host="status"></p>'''


def build(name, r, today, device):
    size = "desk" if device == "desk" else "phone"
    body = (KIT / f"pages/flat-{size}.html").read_text()
    if name != "flat":
        title = html.escape(r["title"])
        body = body.replace("Flat, Lake View (Park Road)", title)
    a = body.index('<article class="rec'); z = body.index("</article>", a) + len("</article>")
    mine = f'<article class="rec" id="rec" data-record="{name}">{card(r)}</article>'
    body = ios(mine) if device == "iphone" else body[:a] + mine + body[z:]
    words = json.loads((KIT / "tags.json").read_text())
    data = json.dumps({"today": today, name: r, "words": {k: words[k] for k in ("nature", "liquidity")}}, ensure_ascii=False).replace("</", "<\\/")
    pic = FILES[r["pic"]]
    css = "".join(f'<link rel="stylesheet" href="../{f}">' for f in ("kit/pages/app.css", "kit/kit.css", "all/frame.css", "all/tags.css", f"all/pics/{pic}.css"))
    js = "".join(f'<script src="../{f}"></script>' for f in ("kit/kit.js", "all/frame.js", "all/tags.js", f"all/pics/{pic}.js"))
    out = ROUND / "views" / f"all-{name}-{device}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(f'<!DOCTYPE html>\n<html lang="en-GB" class="t-light" data-page="{name}" data-device="{device}" data-option="all">\n<meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>{html.escape(r["title"])}, {device}</title>\n{css}\n'
        f'<body>{body}\n<script type="application/json" id="data">{data}</script>\n{js}\n<script>P.start();</script>\n</body></html>\n')
    return out


if __name__ == "__main__":
    all_ = json.loads((HERE / "records.json").read_text())
    today = all_.pop("today"); all_.pop("note")
    for name in sys.argv[1:] or all_:
        if not (HERE / f"pics/{FILES[all_[name]['pic']]}.js").exists():
            print("no picture yet:", name); continue
        for device in ("desk", "phone", "iphone"):
            print(build(name, all_[name], today, device).relative_to(ROUND))

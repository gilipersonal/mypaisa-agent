"""MA-477: the frames and the canvas every option uses, lifted from the Home boards already picked, so the page's head, the
side bar, the tab bars and the iPhone are the app's own.

    from frame import web, iphone, col, row, section, write
    web("name", 1440 or 390, "light" or "dark", body, hide=False)      the page's head is drawn; `body` starts under it
    iphone("name", theme, body, hide=False)                             body starts under Home's large title and its pills
    write("app-v1" or "ios-v1", "File name", title, sections, css, js)  writes docs/design/<folder>/<File name>.dc.html
"""

import json
import re
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
DESIGN = KIT.parents[2]
sys.path.insert(0, str(KIT))
import figures  # noqa: E402

WEB = (DESIGN / "app-v1/Web v4 · Home charts.dc.html").read_text()
IOS = (DESIGN / "ios-v1/iPhone v4 · Home charts.dc.html").read_text()
END = "\n    </x-dc>\n  </body>\n</html>\n"
DAY = "Thu 24 Dec"


def cut(t, a, z, start=0):
    i = t.index(a, start)
    return t[i : t.index(z, i)]


_d = WEB.index('<div class="bf w1440 mp mp-ck-pulse t-light"')
DESK = cut(WEB, '<div class="bbar">', '<section class="mp-hero hero"', _d)
_p = WEB.index('<div class="bf w390 mp mp-ck-pulse t-light"')
PHONE = cut(WEB, '<div class="bbar">', '<section class="mp-hero hero"', _p)
_n = WEB.index('<nav class="mp-tabbar', _p)
NAV = WEB[_n : WEB.index("</nav>", _n) + 6]
_i = IOS.index('<div class="dev dev-iphone mp mp-ck-pulse t-light"')
IPH = cut(IOS, '<div class="island">', '<section class="mp-hero hero"', _i)
_t = IOS.index('<div class="edge-top">', _i)
IPT = IOS[_t : IOS.index('<div class="homebar"></div>', _t) + len('<div class="homebar"></div>')]


def _fit(h, theme, hide):
    h = h.replace("Mon 26 Oct", DAY)
    if theme == "dark":
        h = h.replace("Appearance: Light", "Appearance: Dark").replace("<span>Light</span>", "<span>Dark</span>")
    return h.replace('aria-pressed="false" aria-label="Hide amounts"', 'aria-pressed="true" aria-label="Hide amounts"') if hide else h


def web(name, w, theme, body, hide=False):
    top, end = (DESK, "</div></main></div></div></div>") if w >= 700 else (PHONE, f"</div></main></div>{NAV}</div></div>")
    return f'<div class="bf w{w} mp auto t-{theme}{" hide" if hide else ""}" data-mo-frame-root="1" data-screen-label="{name}">{_fit(top, theme, hide)}<div class="hm hm-w{w}">{body}</div>{end}'


def iphone(name, theme, body, hide=False):
    return f'<div class="dev dev-iphone mp t-{theme}{" hide" if hide else ""}" data-mo-frame-root="1" data-screen-label="{name}">{_fit(IPH, theme, hide)}<div class="hm hm-ios">{body}</div></div></div>{IPT}</div></div>'


def col(fid, cap, body):
    return f'<div class="dv-col" id="{fid}"><div class="dv-cap">{cap}</div>{body}</div>'


def row(*cols):
    return f'<div class="dv-row">{"".join(cols)}</div>'


def section(sid, oid, title, lead, body, tag="MA-477"):
    return (
        f'<section class="dv-turn" id="t-{sid}" data-screen-label="{title}"><div class="dv-opt" id="{sid}"><div class="dv-olabel"><a class="dv-oid" href="#{sid}">{oid}</a>'
        f'<span class="dv-oname">{title}</span><span class="dv-keys">{tag}</span></div><p class="dv-lead">{lead}</p>{body}</div></section>'
    )


def write(folder, name, title, sections, css, js):
    src = WEB if folder == "app-v1" else IOS
    old = re.search(r"<title>.*?</title>", src).group(0)
    head = src[: src.index("</style>")].replace(old, f"<title>{name}</title>")
    code = f"window.HM_DATA = {json.dumps(figures.DATA, ensure_ascii=False, separators=(',', ':'))};\n{(KIT / 'kit.js').read_text()}\n{js}"
    assert "</" + "script" not in code
    camel = re.findall(r"\s[a-z]+[A-Z]\w*\s*=[^=]", code)
    assert not camel, camel  # the canvas runtime renames a camel-case word before "=", even inside a script
    intro = (
        f'<section class="dv-turn" id="t0" data-screen-label="{name}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-477</a><span class="dv-tname">{title}</span></div>'
        '<p class="dv-intro">Arun, 24 Dec 2026: <b>“See how it shows the total wealth and then the debts in the one of the cards on the dashboard homepage. Can we do something like that? ... make the homepage ... more interactive.”</b></p>'
        "<div class=\"plan\"><span class=\"plan-s\">Try it: every chart here answers a finger, a mouse and the arrow keys.</span><span>Every name and figure is made up. Today is Thu 24 Dec 2026.</span></div></section>"
    )
    body = intro + "".join(sections)
    ids = re.findall(r' id="([^"]+)"', body)
    assert len(ids) == len(set(ids)), sorted({i for i in ids if ids.count(i) > 1})
    assert "{{" not in body and "}}" not in body
    out = DESIGN / folder / f"{name}.dc.html"
    out.write_text(f"{head}\n{(KIT / 'kit.css').read_text()}\n{css}</style>\n        <script>\n{code}\n</script>\n</helmet>\n{body}{END}")
    print(out.name, out.stat().st_size // 1024, "KB")

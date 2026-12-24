"""MA-473: draws the two ways an open asset can fill the page (Web v5 · An open asset 1a and 1b).

    python3 docs/design/reviews/MA-473/build_boards.py
The pension is MA-471's picked board (its pieces, graph and figures); the investment account is the picked "Web v4 ·
Investment account", 1a, its parts moved and nothing in them changed. Every name, number and figure is made up."""

import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
P471 = HERE.parent / "MA-471"
# MA-471's frames and pieces, without the part that writes its own boards
_code = (P471 / "build_boards.py").read_text()
NS: dict = {"__file__": str(P471 / "build_boards.py"), "__name__": "pieces"}
exec(compile(_code[: _code.index("def board_1a")], "MA-471 pieces", "exec"), NS)  # noqa: S102
SRC, END, APP, figures = NS["SRC"], NS["END"], NS["APP"], NS["figures"]
frame, col, row, head, details, files, pic, m, option, sect = (NS[k] for k in ("frame", "col", "row", "head", "details", "files", "pic", "m", "option", "sect"))
CAP, NOW = NS["CAP"], NS["NOW"]
BACK = NS["lc"]('<path d="m15 18-6-6 6-6"></path>')

HEAD = head().replace('<div class="pz-sec">', f'<div class="pz-sec"><a class="fw-back" href="#">{BACK}All assets</a>', 1)
WHATIF = (
    '<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">Try another figure</h2><div class="wi"><div class="wi-t"><span>If it grew each year by</span><b>5%</b></div>'
    f'<div class="wi-s" aria-hidden="true"><i></i><u></u></div><div class="wi-o"><span><small>In 10 years</small><b>{m("£34,298")}</b></span><span><small>Of it, growth</small><b>{m("£13,242")}</b></span></div></div></div>'
)


def graph():
    return f'<div class="pz-sec">{pic("grew", CAP)}</div>'


def account():
    """The picked account sheet's parts, in order: head, curve, returns, payments, inside, key details, files."""
    i = SRC.index('<article class="rec', SRC.index('data-screen-label="Browser · Investments 1a · Desktop"'))
    parts = re.split(r'(?=<div class="sec">)', SRC[i : SRC.index("</article>", i)])
    assert len(parts) == 8, len(parts)
    return parts[0], parts[1:]


def pension(opt):
    if opt == "1a":
        return f'<div class="fw"><div class="pz-card">{HEAD}<div class="fw-a"><div>{graph()}{WHATIF}</div><div>{details()}{files()}</div></div></div></div>'
    if opt == "1b":
        return f'<div class="fw fw-b"><div class="pz-card">{HEAD}{graph()}{details()}{files()}{WHATIF}</div></div>'
    if opt == "narrow":  # under 900 px of page the two sides are one column, in the order they always had
        return f'<div class="fw"><div class="pz-card">{HEAD}{graph()}{details()}{files()}{WHATIF}</div></div>'
    return f'<div class="fw"><div class="pz-card">{head()}{graph()}{details()}{files()}{WHATIF}</div></div>'  # a phone, as today


def invest(opt):
    art, (top, curve, returns, paid, inside, keys, kept) = account()
    if opt == "1a":
        return f'<div class="fw">{art}{top}<div class="fw-a"><div>{curve}{paid}</div><div>{returns}{inside}{keys}{kept}</div></div></article></div>'
    return f'<div class="fw fw-b">{art}{top}{curve}{returns}{paid}{inside}{keys}{kept}</article></div>'


def everything():
    """Every investment together, from the same picked file: the curve and the accounts left, the returns right."""
    i = SRC.index('<article class="rec', SRC.index('data-screen-label="Browser · Investments 1a, all accounts · Desktop"'))
    parts = re.split(r'(?=<div class="sec">)', SRC[i : SRC.index("</article>", i)])
    assert len(parts) == 5, len(parts)
    art, top, curve, returns, accounts = parts
    return f'<div class="fw">{art}{top}<div class="fw-a"><div>{curve}{accounts}</div><div>{returns}</div></div></article></div>'


def board(opt, what, theme="light", w=1440):
    word = {"pension": "A pension", "invest": "An investment account", "every": "Every investment"}[what]
    name = f"Browser · An open asset {opt} · {word} · " + {1440: "Desktop", 1024: "Window 1024", 390: "Phone 390"}[w] + (" · Dark" if theme == "dark" else "")
    body = pension(opt if w > 1100 else "narrow" if w > 700 else "phone") if what == "pension" else everything() if what == "every" else invest(opt)
    fid = f"f-{opt}-{what}" + {1440: "", 1024: "-1024", 390: "-phone"}[w] + ("-dark" if theme == "dark" else "")
    return col(fid, name, frame(name, w, theme, body).replace('style="height:', 'style="min-height:', 0))


ASK = "Not only assets … all other screens. The detail screen needs to hold the full screen, and then I can come back"


def intro(opt, title, say, links):
    idx = "".join(f'<a href="#{a}">{t}</a>' for a, t in links)
    return (
        f'<section class="dv-turn" id="t0" data-screen-label="Web v5 · An open asset {opt}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-473</a><span class="dv-tname">{title}</span></div>'
        f'<p class="dv-intro">Arun, 23 Dec 2026: <b>“{ASK}”</b>. {say}</p>'
        f'<div class="plan"><a class="plan-k" href="#">MA-473</a><span class="plan-s">{'Picked 23 Dec 2026' if opt == '1a' else 'Not picked: 1a was, on 23 Dec 2026'}</span>'
        "<span>A list is on its own page only. Opening something in it leaves the list behind; the way back at the top, and the browser’s Back, return to it with the same part open and at the same place.</span>"
        "<span>Every part of an asset’s page is as it was picked before. Only where it sits changes.</span>"
        "<span>Every detail screen does this: an asset, every investment together, a loan on Debts, a run on Activity, a change on Audit and a file on Files. A phone already does, and does not change.</span>"
        f'<span>Every name, number and figure is made up.</span></div><div class="dv-idx">{idx}</div></section>'
    )


def links(opt):
    more = [("every", "Every investment"), ("narrow", "A smaller window"), ("phone", "A phone")] if opt == "1a" else []
    return [(opt, "A pension"), (f"f-{opt}-invest", "An investment account"), (f"f-{opt}-pension-dark", "Dark"), *more]


def body_of(opt):
    if opt == "1a":
        title, lead = "Two sides: what it did, and what it is (recommended)", (
            "The value runs across the top. Under it, the graph and the payments take the wide left side; the details, the returns and the files stay on the right, where they can be read while the graph is dragged. "
            "<b>Best at:</b> seeing everything at once, with little scrolling. <b>Gives up:</b> the graph is about two thirds of the page wide, not all of it. Under 900 px of page (a window of about 1,150 px beside the sidebar) the two sides become one column."
        )
    else:
        title, lead = "One column: every part from edge to edge", (
            "The parts follow each other down the page, each as wide as the tab. <b>Best at:</b> the graph, which gets the whole width. "
            "<b>Gives up:</b> more scrolling, and rows of payments and details whose label and figure sit far apart on a big screen."
        )
    boards = row(board(opt, "pension"), board(opt, "pension", "dark")) + row(board(opt, "invest"), board(opt, "invest", "dark"))
    out = intro(opt, f"An open asset {opt}", "This is one of two ways to use the space.", links(opt)) + option(opt, title, lead, boards).replace('dv-keys">MA-471', 'dv-keys">MA-473')
    if opt == "1a":
        out += sect("every", "Every investment together", "The accounts keep their columns under the curve; what they returned together stands at the right.", row(board("1a", "every"), board("1a", "every", "dark")))
        out += sect("narrow", "A smaller window", "Under 900 px of page (a window of 1024 px has 776 beside the sidebar) the two sides become one column.", row(board("1a", "pension", w=1024), board("1a", "pension", "dark", w=1024)))
        out += sect("phone", "A phone does not change", "It already gives an open asset the whole screen.", row(board("1a", "pension", w=390)))
    return out


def page_head(opt):
    h = SRC[: SRC.index("</helmet>")].replace("<title>Web v4 · Investment account</title>", f"<title>Web v5 · An open asset {opt}</title>")
    assert f"An open asset {opt}</title>" in h
    css = (P471 / "boards.css").read_text() + (HERE / "boards.css").read_text()
    data = json.dumps(figures.DATA, ensure_ascii=False, separators=(",", ":"))
    return f"{h}<style>{css}</style>\n<script>\nwindow.PZ_DATA = {data};\n{(P471 / 'boards.js').read_text()}</script>\n</helmet>\n"


for opt in ("1a", "1b"):
    body = body_of(opt)
    ids = re.findall(r' id="([^"]+)"', body)
    n = 0
    seen: set[str] = set()
    # the account sheet is drawn twice (light and dark): its own ids are told apart
    def once(x):
        global n
        i = x[1]
        if i in seen:
            n += 1
            return f' id="{i}-{n}"'
        seen.add(i)
        return x[0]
    body = re.sub(r' id="([^"]+)"', once, body)
    missing = set(re.findall(r'<a href="#([^"]+)"', body)) - set(re.findall(r' id="([^"]+)"', body))
    assert not missing, missing
    assert "{{" not in body and "}}" not in body
    out = APP / f"Web v5 · An open asset {opt}.dc.html"
    out.write_text(page_head(opt) + body + END)
    print(out.name, out.stat().st_size // 1024, "KB", len(ids), "ids", n, "told apart")

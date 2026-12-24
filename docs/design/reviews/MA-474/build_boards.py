"""MA-474: draws the two ways a pension can show its start date, its last pay-in and what its provider forecasts
(Web v5 · A pension forecast 1a and 1b).

    python3 docs/design/reviews/MA-474/build_boards.py
The page is MA-473's picked "Two sides", its pension MA-471's; only the details and the forecast are new. Every name,
number and figure is made up."""

import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
P473 = HERE.parent / "MA-473"
_code = (P473 / "build_boards.py").read_text()
NS: dict = {"__file__": str(P473 / "build_boards.py"), "__name__": "pieces"}
exec(compile(_code[: _code.index('\nfor opt in ("1a", "1b"):')], "MA-473 pieces", "exec"), NS)  # noqa: S102
APP, SRC, END, P471, figures = (NS[k] for k in ("APP", "SRC", "END", "P471", "figures"))
frame, col, row, head, m, option, sect, graph = (NS[k] for k in ("frame", "col", "row", "head", "m", "option", "sect", "graph"))
fact, src, lc, COPY = (NS["NS"][k] for k in ("fact", "src", "lc", "COPY"))
HEAD, WHATIF = NS["HEAD"], NS["WHATIF"]
T = 'class="mp-hl ttl" style="margin:0"'


def details(opt):
    number = fact(
        "Pension number",
        m("NG 4410 2278", "NUM"),
        f'<button type="button" class="lk" aria-label="Copy the pension number">{COPY}Copy</button>{src("The pension number")}',
        wide=True,
    )
    rows = number + fact("Provider", "Northgate") + fact("Type", "Workplace") + fact("Belongs to", "Akash") + fact("Opens at", "57")
    rows += fact("Started", "16 May 2016") + fact("Last pay-in", m("£1,035"), note="No day given, so not counted in paid in")
    if opt == "1a":
        rows += fact("Forecast pot", m("£61,250"), note="At 67, Northgate’s estimate")
        rows += fact("Forecast income", f"<span>{m('£3,940')} a year</span>", note="From 67, Northgate’s estimate")
    return f'<div class="pz-sec"><h2 {T}>Pension details</h2><dl class="fc">{rows}</dl></div>'


def forecast():
    return (
        f'<div class="pz-sec"><div class="fch"><h2 {T}>What Northgate forecasts</h2><span class="mp-foot mp-ink2">At 67</span></div>'
        f'<dl class="fcst"><div><dt>Pot</dt><dd>{m("£61,250")}</dd></div><div><dt>Income</dt><dd>{m("£3,940")} <small>a year</small></dd></div></dl>'
        '<p class="pn">Northgate’s own estimate, not a promise. It is not in what we own, the graph or the yearly rate.</p></div>'
    )


def files():
    return NS["files"]().replace("Gave the value, the pension number, what was paid in,", "Gave the value, the pension number, the start date, the forecast at 67, what was paid in,")


def body(opt, wide):
    more = forecast() if opt == "1b" else ""
    if wide:
        return f'<div class="fw"><div class="pz-card">{HEAD}<div class="fw-a"><div>{graph()}{WHATIF}</div><div>{details(opt)}{more}{files()}</div></div></div></div>'
    return f'<div class="fw"><div class="pz-card">{head()}{graph()}{details(opt)}{more}{files()}{WHATIF}</div></div>'


def board(opt, theme="light", w=1440, hide=False):
    name = f"Browser · A pension forecast {opt} · {'Hide amounts · ' if hide else ''}{'Desktop' if w == 1440 else 'Phone 390'}{' · Dark' if theme == 'dark' else ''}"
    fid = f"f-{opt}{'' if w == 1440 else '-phone'}{'-hide' if hide else ''}{'-dark' if theme == 'dark' else ''}"
    return col(fid, name, frame(name, w, theme, body(opt, w == 1440), hide).replace('style="height:', 'style="min-height:', 0))


WORDS = {
    "1a": (
        "Rows in Pension details (recommended)",
        "The start date, the last pay-in and the forecast join the list the page already has, each only when it is on record. "
        "<b>Best at:</b> staying quiet. A forecast reads as one more fact, with its age and whose estimate it is under it. "
        "<b>Gives up:</b> the forecast does not stand out.",
    ),
    "1b": (
        "A card of its own for the forecast",
        "The start date and the last pay-in are rows. The forecast has its own part, with the pot and the income side by side. "
        "<b>Best at:</b> seeing at a glance what the pension may come to. "
        "<b>Gives up:</b> room, and a big figure on the page that is not money you have.",
    ),
}


def intro(opt):
    links = "".join(f'<a href="#{a}">{t}</a>' for a, t in ((opt, "Desktop and phone"), (f"hidden-{opt}", "Amounts hidden")))
    return (
        f'<section class="dv-turn" id="t0" data-screen-label="Web v5 · A pension forecast {opt}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-474</a><span class="dv-tname">A pension forecast {opt}</span></div>'
        "<p class=\"dv-intro\">Arun, 23 Dec 2026: <b>“If something deviates, then adjust accordingly.”</b> A UK workplace pension's app can give a start date, a last pay-in with no day, and a forecast at an age that is not the age the pension opens.</p>"
        '<div class="plan"><a class="plan-k" href="#">MA-474</a><span class="plan-s">' + ("Picked by Arun, 24 Dec 2026" if opt == "1a" else "Not picked: Arun picked 1a") + '</span>'
        "<span>A fact shows only when it is on record. A pension without them looks as it does today.</span>"
        "<span>The forecast is the provider’s, never MyPaisa’s. It names its own age, and is never added to a total, the graph or a rate.</span>"
        "<span>A last pay-in with no day is shown, and never counted as money paid in.</span>"
        f'<span>Every name, number and figure is made up.</span></div><div class="dv-idx">{links}</div></section>'
    )


def page(opt):
    title, lead = WORDS[opt]
    boards = row(board(opt), board(opt, w=390)) + row(board(opt, "dark"), board(opt, "dark", 390))
    out = intro(opt) + option(opt, title, lead, boards).replace('dv-keys">MA-471', 'dv-keys">MA-474')
    return out + sect(f"hidden-{opt}", "Amounts hidden", "Hide amounts covers the forecast and the last pay-in, as it does every amount. The start date and the ages stay.", row(board(opt, w=390, hide=True)))


def page_head(opt):
    h = SRC[: SRC.index("</helmet>")].replace("<title>Web v4 · Investment account</title>", f"<title>Web v5 · A pension forecast {opt}</title>")
    assert f"A pension forecast {opt}</title>" in h
    css = "".join((d / "boards.css").read_text() for d in (P471, P473, HERE))
    data = json.dumps(figures.DATA, ensure_ascii=False, separators=(",", ":"))
    return f"{h}<style>{css}</style>\n<script>\nwindow.PZ_DATA = {data};\n{(P471 / 'boards.js').read_text()}</script>\n</helmet>\n"


for opt in ("1a", "1b"):
    out = page(opt)
    ids = re.findall(r' id="([^"]+)"', out)
    assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
    missing = set(re.findall(r'<a href="#([^"]+)"', out)) - set(ids)
    assert not missing, missing
    assert "{{" not in out and "}}" not in out
    f = APP / f"Web v5 · A pension forecast {opt}.dc.html"
    f.write_text(page_head(opt) + out + END)
    print(f.name, f.stat().st_size // 1024, "KB", len(ids), "ids")

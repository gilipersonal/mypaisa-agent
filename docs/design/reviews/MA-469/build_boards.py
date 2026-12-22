"""MA-469: draws the three options for a visual, interactive Assets page (Web v5 · Visual assets 1a, 1b and 1c).

Run from backend/, so the yearly rate comes from the app's own solver:
    uv run python ../docs/design/reviews/MA-469/build_boards.py
The frames and the canvas styles come from "Web v4 · Investment account"; the pictures are boards.js over figures.py;
boards.css holds their styles. Every name, account and figure is made up."""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import figures  # noqa: E402

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1] / "app-v1"
SRC = (APP / "Web v4 · Investment account.dc.html").read_text()
END = "\n    </x-dc>\n  </body>\n</html>\n"

LONG = dict(next(r for r in figures.DATA["recs"] if r["id"] == "isa"), id="long",
            name="Self-invested Stocks and Shares ISA with Harbour Invest, transferred in 2023")
DATA = dict(figures.DATA, extra=[LONG])


def lc(d, cls="lc"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true">{d}</svg>'


CHAT = lc('<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path>', "lc lc-s")


# ---------- the frames ----------
def between(a, z, start=0):
    i = SRC.index(a, start)
    return SRC[i : SRC.index(z, i)]


def shells():
    d = between('<div class="bf w1440 mp t-light"', '<div class="two">')
    d = d[d.index('<div class="bbar">') :]
    p = SRC.index('<div class="bf w390 mp t-dark tall"')
    top = SRC[SRC.index('<div class="bbar">', p) : SRC.index('<div class="mp-pagepad">', p) + len('<div class="mp-pagepad">')]
    n = SRC.index('<nav class="mp-tabbar', p)
    return d, top, SRC[n : SRC.index("</nav>", n) + 6]


DESK, PHONE, NAV = shells()
HEAD = DESK[DESK.index('<header class="mp-pagehead">') :]


def frame(name, w, theme, body, hide=False):
    if w >= 700:
        top = DESK if theme == "light" else DESK.replace("Appearance: Light", "Appearance: Dark").replace("<span>Light</span>", "<span>Dark</span>")
        end = "</div></main></div></div></div>"
    else:
        hd = HEAD if theme == "light" else HEAD.replace("Appearance: Light", "Appearance: Dark").replace("<span>Light</span>", "<span>Dark</span>")
        top, end = PHONE + hd, f"</div></main>{NAV}</div></div></div>"
    if hide:
        top = top.replace('class="vpill tog" aria-pressed="false"', 'class="vpill tog" aria-pressed="true"')
    cls = f"bf w{w} mp t-{theme}" + (" tall" if w < 700 else "") + (" hide" if hide else "")
    return f'<div class="{cls}" data-mo-frame-root="1" data-screen-label="{name}">{top}<div class="va">{body}</div>{end}'


def app(opt, **kw):
    return f'<div data-va="{opt}"' + "".join(f' data-{k}="{v}"' for k, v in kw.items()) + "></div>"


def sheet(opt, rid, w, theme, name):
    return f'<div class="va va-s w{w} mp t-{theme}" data-screen-label="{name}"><div data-va="sheet" data-opt="{opt}" data-id="{rid}"></div></div>'


def col(fid, name, body):
    return f'<div class="dv-col" id="{fid}"><div class="dv-cap">{name}</div>{body}</div>'


def row(*cols):
    return '<div class="dv-row">' + "".join(cols) + "</div>"


def four(opt, slug, title, rid):
    """One record, at both widths, in light and in dark."""
    out = []
    for w, theme in ((752, "light"), (390, "light"), (752, "dark"), (390, "dark")):
        fid = f"f-{opt}-{slug}-" + ("desktop" if w > 700 else "phone") + ("-dark" if theme == "dark" else "")
        name = f"Browser · Visual assets {opt} · {title} · " + ("Desktop" if w > 700 else "Phone 390") + (" · Dark" if theme == "dark" else "")
        out.append(col(fid, name, sheet(opt, rid, w, theme, name)))
    return f'<div class="dv-opt" id="{opt}-{slug}"><div class="dv-olabel"><span class="dv-oname">{title}</span><span class="dv-keys">{opt}</span></div>{row(*out)}</div>'


def over(opt, slug, title, theme, w, hide=False, **kw):
    name = f"Browser · Visual assets {opt}" + (f" · {title}" if title else "") + " · " + ("Phone 390" if w < 700 else "Desktop" if w == 1440 else f"Desktop {w}") + (" · Dark" if theme == "dark" else "")
    return col(f"f-{opt}{slug}", name, frame(name, w, theme, app(opt, **kw), hide))


def option(opt, title, lead, body):
    return (f'<section class="dv-turn" id="t{opt}" data-screen-label="Visual assets {opt}"><div class="dv-opt" id="{opt}"><div class="dv-olabel"><a class="dv-oid" href="#{opt}">{opt}</a>'
            f'<span class="dv-oname">{title}</span><span class="dv-keys">MA-469</span></div><p class="dv-lead">{lead}</p>{body}</div></section>')


def sect(sid, title, lead, body):
    return (f'<section class="dv-turn" id="{sid}" data-screen-label="{title}"><div class="dv-thd"><span class="dv-tname">{title}</span></div>'
            f'<p class="dv-intro">{lead}</p>{body}</section>')


def intro(opt, title, say, links):
    idx = "".join(f'<a href="#{a}">{t}</a>' for a, t in links)
    return (f'<section class="dv-turn" id="t0" data-screen-label="Web v5 · Visual assets {opt}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-469</a><span class="dv-tname">{title}</span></div>'
            f'<p class="dv-intro">Arun, 22 Dec 2026: <b>“Make this assets page, extremely illustrative and interactive for all different assets that I’m going to add.”</b> {say}</p>'
            '<div class="plan"><a class="plan-k" href="#">MA-469</a><span class="plan-s">Waiting for Arun’s pick</span>'
            "<span>Colour says what money did: blue is put in, amber withdrawn, purple a fee, green a rise with an up arrow, red a fall with a down arrow and stripes. Shape says what a thing is.</span>"
            "<span>Point, tap or drag to read any part of a picture. With the keyboard: Tab to it, arrow keys to read, Escape to go back. Hide amounts works on every whole page.</span>"
            "<span>Every name, account and figure is made up; £1 = ₹110.18 is an invented rate; today is Mon 21 Dec 2026.</span></div>"
            f'<div class="dv-idx">{idx}</div></section>')


# ---------- 1a's states ----------
def state(fid, name, theme, body, w=390):
    full = f"Browser · Visual assets 1a · {name}"
    return col(fid, full, f'<div class="va va-st mp t-{theme}" data-screen-label="{full}" style="width:{w}px">{body}</div>')


def sk(h, w="100%"):
    return f'<span class="va-sk" style="height:{h}px;width:{w}"></span>'


LOADING = (f'<div role="status" aria-label="Loading what we own" style="display:flex;flex-direction:column;gap:14px">{sk(96)}<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">{sk(60) * 6}</div>'
           f'<div style="display:grid;grid-template-columns:1.6fr 1fr;grid-template-rows:180px 120px;gap:4px">{sk(180)}{sk(180)}{sk(120)}{sk(120)}</div></div>')
ERROR = ('<div class="mp-card cpad2" role="alert"><h2 class="mp-hl ttl">The assets did not load</h2><p class="pn" style="margin:6px 0 12px">The figures are safe. This page could not reach them just now.</p>'
         '<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" style="align-self:flex-start;margin-bottom:8px">Try again</button></div>')
EMPTY = ('<div class="mp-card cpad2"><h2 class="mp-hl ttl">Nothing on record yet</h2><p class="pn" style="margin:6px 0 12px">Tell the chat about the first one: a home, an account, a deposit, some gold. Its picture is drawn as soon as it is saved.</p>'
         f'<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" style="align-self:flex-start;margin-bottom:8px" title="Opens the chat">{CHAT}Open the chat</button></div>')
PICERR = ('<div class="mp-card cpad2" role="alert"><h2 class="mp-hl ttl">What it has been worth</h2><p class="pn" style="margin:6px 0 12px">The older valuations did not load, so the picture is left out. The value above is up to date.</p>'
          '<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" style="align-self:flex-start;margin-bottom:8px">Try again</button></div>')

FAMILIES = [
    ("property", "A property", "home"), ("building", "A flat being built", "build"), ("deposit", "A deposit that matures", "fd"),
    ("mis", "A deposit that pays monthly", "mis"), ("account", "An investment account", "isa"), ("priced", "A priced holding", "gold"),
    ("pension", "A pension", "work"), ("policy", "Insurance that is also savings", "policy"), ("cash", "Cash and savings", "rainy"),
    ("one", "The fallback: one balance only", "old"),
]
MORE = [("ppf", "A PPF", "ppf"), ("loss-account", "An investment account at a loss", "gia"), ("loss-priced", "A share at a loss", "orbit")]

KINDS = [
    ("home", "A house for each valuation", "Property", "Bought price and day, each valuation, the mortgage"),
    ("build", "Ten floors for the loan, and the time to handover", "Property under construction", "The loan sanctioned and drawn, the price at completion, the handover month"),
    ("fd", "Steps, one each time interest is added", "Fixed deposit, KVP, fixed saver", "What went in, the rate, the dates"),
    ("mis", "A tile for each monthly payout", "MIS", "What went in, the payout, the dates"),
    ("isa", "Two equal bars, then day by day", "Investment account, PPF, NPS with its payments", "Balances and dated payments, withdrawals and fees"),
    ("gold", "What is held by its price", "Share, mutual fund, OEIC, ETF, gold or silver (ETC)", "Units, the average paid, the price at the close"),
    ("work", "Dated valuations and the age it opens", "Workplace pension, SIPP, NPS", "Each valuation, what went in, the age"),
    ("policy", "Premiums under their cover, and the payout", "Endowment, ULIP", "The premium, the cover, the maturity day and sum"),
    ("rainy", "A level for each balance", "Cash, savings account, rent deposit", "Two balances or more; the rate if it pays one"),
    ("old", "One solid figure and two gaps", "Any kind on its first day, and any kind added later", "One balance"),
]


def kinds():
    rows = "".join(f'<tr><td style="width:64px"><div data-va="mini" data-id="{i}"></div></td><td><b>{pic}</b></td><td>{k}</td><td>{need}</td></tr>' for i, pic, k, need in KINDS)
    return ('<div class="dv-col" id="f-1a-kinds"><div class="dv-cap">Visual assets 1a · Which picture a kind gets</div><div class="va mp t-light" style="background:none;max-width:1240px"><table class="va-kt">'
            f'<thead><tr><th scope="col"></th><th scope="col">Picture</th><th scope="col">Kinds</th><th scope="col">What it needs on record</th></tr></thead><tbody>{rows}</tbody></table></div></div>')


def board_1a():
    fams = "".join(four("1a", *f) for f in FAMILIES)
    return "".join([
        intro("1a", "Visual assets 1a: the map", "This option draws everything the household owns as one map, then opens each thing as a picture of what it is.",
              [("1a", "The map"), ("f-1a-kind", "Zoomed into a kind"), ("f-1a-open-desktop", "One asset open"), ("families", "Every family"), ("states", "States"), ("f-1a-hide-desktop", "Hide amounts"), ("f-1a-kinds", "Which picture a kind gets")]),
        option("1a", "The map: every asset drawn as what it is (recommended)",
               "Everything owned is one map: the bigger the part, the more it is worth, with a green band for what it grew by and a striped red one for what it lost. Tap a kind to go in, tap a record to open it, and it becomes a picture of what it is: houses for a home, steps for a fixed deposit, tiles for monthly payouts, a gate for a pension. The six buttons on top light up the map by what the money did. "
               "<b>Best at:</b> seeing at a glance where the wealth sits and what each thing really is. <b>Gives up:</b> it has the most pictures to build (ten), and small records are thin on the map, so the lists under it carry them.",
               row(over("1a", "-desktop", "", "light", 1440), over("1a", "-phone", "", "light", 390), over("1a", "-desktop-dark", "", "dark", 1440), over("1a", "-phone-dark", "", "dark", 390))
               + row(over("1a", "-kind", "Zoomed into Investments", "light", 1440, kind0="investments"), over("1a", "-kind-phone", "Zoomed into Investments", "dark", 390, kind0="investments"),
                     over("1a", "-lit", "Lit by what fell", "light", 1440, lit0="down"), over("1a", "-lit-phone", "Lit by what was put in", "light", 390, lit0="in"))
               + row(over("1a", "-open-desktop", "One asset open", "light", 1440, rec0="home"), over("1a", "-open-phone", "One asset open", "dark", 390, rec0="home"))),
        sect("families", "One asset opened, for every family", "Each kind has its own picture, drawn from what is on record for it. Where one figure can sensibly be tried at another value there is a What if, which redraws the picture and never saves.", fams),
        sect("more", "Three more", "A PPF by its yearly balances, and what a loss looks like: striped, red and with a down arrow, never colour alone.", "".join(four("1a", *f) for f in MORE)),
        sect("states", "States", "Loading, nothing on record, a failed load, Hide amounts, the narrowest phone, a long name and the widest window.",
             row(state("f-1a-loading", "Loading · Phone 390", "light", LOADING), state("f-1a-empty", "Nothing on record · Phone 390", "light", EMPTY), state("f-1a-error", "Did not load · Phone 390 · Dark", "dark", ERROR),
                 state("f-1a-pic-error", "One picture did not load · Phone 390", "light", PICERR))
             + row(over("1a", "-hide-desktop", "Hide amounts", "light", 1440, True), over("1a", "-hide-phone", "Hide amounts, an account", "dark", 390, True, rec0="isa"),
                   col("f-1a-long", "Browser · Visual assets 1a · Long name · Phone 320", sheet("1a", "long", 320, "light", "Browser · Visual assets 1a · Long name · Phone 320")))
             + row(over("1a", "-wide", "The widest window", "light", 1920))),
        sect("kinds", "Which picture a kind gets", "Every kind the app has today, and what each picture needs. A kind added later starts with the last one, and says what would fill it in.", row(kinds())),
    ])


FOUR = [("property", "A property", "home"), ("deposit", "A deposit that matures", "fd"), ("account", "An investment account", "isa"), ("priced", "A priced holding", "gold"), ("one", "The fallback: one balance only", "old")]


def board_1b():
    return "".join([
        intro("1b", "Visual assets 1b: the timeline", "This option puts one date at the top and lets the whole page follow it.", [("1b", "The timeline"), ("f-1b-open-desktop", "A row opened in place"), ("families", "One asset opened")]),
        option("1b", "The timeline: one date, and the page follows",
               "Drag the date, step a month at a time or press Play, and every figure on the page shows what it was on that day. Under it, one lane for each record marks each payment, withdrawal, fee, rise and fall on its day, with the same date line running through them. After today it shows only what is already agreed: interest, payouts, premiums and maturity days. "
               "<b>Best at:</b> how it all got here, and what is due next. <b>Gives up:</b> the app keeps no daily prices, so shares, funds and gold are flat between the day bought and today, and anything with one balance has almost nothing to show.",
               row(over("1b", "-desktop", "", "light", 1440), over("1b", "-phone", "", "light", 390), over("1b", "-desktop-dark", "", "dark", 1440), over("1b", "-phone-dark", "", "dark", 390))
               + row(over("1b", "-open-desktop", "A row opened in place", "light", 1440, exp0="isa"), over("1b", "-open-phone", "A row opened in place", "dark", 390, exp0="isa"))),
        sect("families", "One asset opened", "The same picture for every kind: its value as a line, what went in as a blue step, and the gap between them as gain or loss.", "".join(four("1b", *f) for f in FOUR)),
    ])


def board_1c():
    return "".join([
        intro("1c", "Visual assets 1c: the money trail", "This option keeps today’s list and sheet, and gives every record the same picture: how the money got from what went in to what it is now.", [("1c", "The money trail"), ("f-1c-open-desktop", "One asset open"), ("families", "One asset opened")]),
        option("1c", "The money trail: one picture for everything, on today’s page",
               "Put in, less what was withdrawn, less fees, plus what it rose, less what it fell, is what it is now. The same steps are drawn for everything we own, for one kind and for one record, and tapping a step shows the payments or records behind it. The list on the left is today’s. "
               "<b>Best at:</b> where the gain or loss came from, learned once and read everywhere; the smallest change from today, and any new kind works on its first day. <b>Gives up:</b> it is the least illustrative: a home, a deposit and a fund look alike, and it says how much but not when.",
               row(over("1c", "-desktop", "", "light", 1440, kind0="investments"), over("1c", "-phone", "", "light", 390), over("1c", "-desktop-dark", "", "dark", 1440), over("1c", "-phone-dark", "", "dark", 390))
               + row(over("1c", "-open-desktop", "One asset open", "light", 1440, rec0="isa", kind0="investments"), over("1c", "-open-phone", "One asset open", "dark", 390, rec0="isa", kind0="investments"))),
        sect("families", "One asset opened", "The same steps for every kind. A record with one balance says what is missing instead.", "".join(four("1c", *f) for f in FOUR)),
    ])


def head(opt):
    h = SRC[: SRC.index("</style>")].replace("<title>Web v4 · Investment account</title>", f"<title>Web v5 · Visual assets {opt}</title>")
    assert f"Visual assets {opt}</title>" in h
    js = (HERE / "boards.js").read_text()
    data = json.dumps(DATA, ensure_ascii=False, separators=(",", ":"))
    assert "</" + "script" not in js + data
    camel = re.findall(r"\s[a-z]+[A-Z]\w*\s*=[^=]", js)
    assert not camel, camel  # the canvas runtime renames a camel-case word before "=", even in a script
    return f"{h}{(HERE / 'boards.css').read_text()}</style>\n        <script>\nwindow.VA_DATA = {data};\n{js}</script>\n</helmet>\n"


for opt, make in (("1a", board_1a), ("1b", board_1b), ("1c", board_1c)):
    body = make()
    ids = re.findall(r' id="([^"]+)"', body)
    assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
    assert "{{" not in body and "}}" not in body
    links = set(re.findall(r'<a href="#([^"]+)"', body))
    assert links <= set(ids), links - set(ids)
    out = APP / f"Web v5 · Visual assets {opt}.dc.html"
    out.write_text(head(opt) + body + END)
    print(out.name, out.stat().st_size // 1024, "KB")

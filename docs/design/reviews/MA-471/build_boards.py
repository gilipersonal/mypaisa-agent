"""MA-471: draws the three options for a pension's own page (Web v5 · A pension 1a, 1b and 1c).

    python3 docs/design/reviews/MA-471/build_boards.py
The frames and the canvas styles come from "Web v4 · Investment account"; the graphs are boards.js over figures.py;
boards.css holds their styles. Every name, number and figure is made up."""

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
N = figures.DATA["north"]
RATE = N["rate"]
ASK = "Arun, 23 Dec 2026"


def lc(d):
    return f'<svg class="lc" viewBox="0 0 24 24" aria-hidden="true">{d}</svg>'


LOCK = lc('<rect width="18" height="11" x="3" y="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>')
PIC = lc('<rect width="18" height="18" x="3" y="3" rx="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"></path>')
COPY = lc('<rect width="14" height="14" x="8" y="8" rx="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>')
INFO = lc('<circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path>')
GO = lc('<path d="m9 18 6-6-6-6"></path>')
DOWN = lc('<path d="m6 9 6 6 6-6"></path>')
CHAT = lc('<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path>')
PEN = lc('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"></path>')


# ---------- the frames, as MA-469's ----------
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


def dark(h, theme):
    return h if theme == "light" else h.replace("Appearance: Light", "Appearance: Dark").replace("<span>Light</span>", "<span>Dark</span>")


def frame(name, w, theme, body, hide=False):
    wide = w >= 700
    top = dark(DESK, theme) if wide else PHONE + dark(HEAD, theme)
    end = "</div></main></div></div></div>" if wide else f"</div></main>{NAV}</div></div></div>"
    if hide:
        top = top.replace('class="vpill tog" aria-pressed="false"', 'class="vpill tog" aria-pressed="true"')
    cls = f"bf w{w} mp t-{theme}" + ("" if wide else " tall") + (" hide" if hide else "")
    return f'<div class="{cls}" data-mo-frame-root="1" data-screen-label="{name}">{top}<div class="pz">{body}</div>{end}'


def col(fid, name, body):
    return f'<div class="dv-col" id="{fid}"><div class="dv-cap">{name}</div>{body}</div>'


def row(*cols):
    return f'<div class="dv-row">{"".join(cols)}</div>'


# ---------- the pieces ----------
def m(t, ccy="GBP"):
    return f'<span class="m m-{ccy}">{t}</span>'


def src(what):
    return f'<button type="button" class="src" aria-label="{what}: open picture 1"><i>{PIC}</i>1</button>'


def spark(vs):
    lo, hi = min(vs), max(vs)
    pts = [(3 + 50 * i / (len(vs) - 1), 26 - 22 * (v - lo) / (hi - lo)) for i, v in enumerate(vs)]
    d = "".join(("L" if i else "M") + f"{x:.1f} {y:.1f}" for i, (x, y) in enumerate(pts))
    return f'<svg class="spk" viewBox="0 0 56 30" aria-hidden="true"><path d="{d}"></path><circle cx="{pts[-1][0]:.1f}" cy="{pts[-1][1]:.1f}" r="3"></circle></svg>'


FLAT = '<svg class="spk" viewBox="0 0 56 30" aria-hidden="true"><path class="dash" d="M3 22H24"></path><path d="M28 10H53"></path></svg>'
NOW = f"£{N['v'][-1]:,.0f}"


def listed():
    def kr(name, v, op=False):
        return f'<div class="kr{" op" if op else ""}"><span>{name}</span><b>{m(v)}</b>{DOWN if op else GO}</div>'

    return (
        '<div class="pz-card kl"><h2 class="mp-hl">By kind</h2>' + kr("Property · 3", "£553,864") + kr("Pensions · 3", "£28,639", True)
        + f'<div class="kp here">{spark(N["v"][::4])}<span><b>Northgate</b><small>Akash · opens at 57</small></span><span><b>{m(NOW)}</b><small class="c-up">▲ {m("£4,016")}</small></span></div>'
        + f'<div class="kp">{spark(figures.DATA["nps"]["v"][::4])}<span><b>NPS</b><small>Mashu · opens at 60</small></span><span><b>{m("₹8,35,512", "INR")}</b><small>{m("£7,583")}</small></span></div>'
        + f'<div class="kp">{FLAT}<span><b>Riverside Council</b><small>Mashu · from 65</small></span><span><b>{m("£6,480")}</b><small>a year</small></span></div>'
        + kr("Investments · 6", "£77,431") + kr("Deposits and policies · 6", "£38,816") + kr("Cash · 3", "£19,998") + "</div>"
    )


def head(est=True):
    return (
        '<div class="pz-sec"><div class="ph"><div><small>Akash’s pension · UK</small><h1>Northgate workplace pension</h1>'
        f'<div class="ph-v"><b>{m(NOW)}</b>{src("The value")}<span class="sub">on Wed 23 Dec 2026</span></div></div>'
        f'<div class="ph-a"><button type="button" class="mp-btn mp-btn-tinted mp-btn-small">{CHAT}Ask</button><button type="button" class="mp-btn mp-btn-tinted mp-btn-small">{PEN}Update</button></div></div>'
        f'<div class="cs"><span>{LOCK}Opens at 57</span>' + (f'<button type="button" class="est" title="How it is worked out">{INFO}Grew about {RATE}% a year · Estimate</button>' if est else "") + "</div></div>"
    )


def fact(label, val, extra="", note="", wide=False):
    return f'<div{" class=wide" if wide else ""}><dt>{label}</dt><dd>{val}{extra}{f"<small>{note}</small>" if note else ""}</dd></div>'


def details():
    return (
        '<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">Pension details</h2><dl class="fc">'
        + fact("Pension number", m("NG 4410 2278", "NUM"), f'<button type="button" class="lk" aria-label="Copy the pension number">{COPY}Copy</button>{src("The pension number")}', wide=True)
        + fact("Provider", "Northgate") + fact("Type", "Workplace") + fact("Belongs to", "Akash") + fact("Opens at", "57")
        + '</dl><p class="pn">Only what this pension says is listed. If a statement names the employer, the funds, the charges or what it may pay later, those lines appear here.</p></div>'
    )


def files():
    return (
        '<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">Where the figures came from</h2><div class="fl"><span class="fl-p" aria-hidden="true"><svg viewBox="0 0 44 40"><path d="M4 34C12 30 15 26 19 20S28 16 32 10 38 8 41 7" fill="none" stroke="#FFD84D" stroke-width="2.5" stroke-linecap="round"></path></svg></span>'
        '<span class="fl-t"><b>Picture of the Northgate app</b><small>Sent Wed 23 Dec 2026. Gave the value, the pension number, what was paid in, and the graph, read off its line each month.</small></span>'
        '<button type="button" class="lk">Open</button></div></div>'
    )


CAP = "Drag along the graph to read any month."
CAP5 = "Drag along the graph to read each value on record. What was paid in is on record only as a total over 5 years, so the graph does not show when."


def pic(kind, cap="", **kw):
    at = "".join(f' data-{k}="{v}"' for k, v in kw.items())
    return f'<div data-pz="{kind}"{f' data-cap="{cap}"' if cap else ""}{at}></div>'


def sheet(kind, first="", **kw):
    return f'<div class="pz-card">{head()}{first}<div class="pz-sec">{pic(kind, CAP if kind == "grew" else "", **kw)}</div>{details()}{files()}</div>'


def total_only():
    chip = f'<div class="cs"><span>{LOCK}Opens at 57</span><button type="button" class="est" title="Why there is no rate">{INFO}Yearly growth not worked out</button></div></div>'
    return head(False).replace(f'<div class="cs"><span>{LOCK}Opens at 57</span></div></div>', chip) + f'<div class="pz-sec">{pic("grew", CAP5, p="total")}</div>' + details()


def page(kind, w, **kw):
    s = sheet(kind, **kw)
    return f'<div class="pz-two">{listed()}{s}</div>' if w >= 700 else s


def board(opt, kind, slug, title, w, theme, hide=False, **kw):
    name = f"Browser · A pension {opt}" + (f" · {title}" if title else "") + " · " + ("Desktop" if w > 700 else "Phone 390") + (" · Dark" if theme == "dark" else "")
    return col(f"f-{opt}{slug}", name, frame(name, w, theme, page(kind, w, **kw), hide))


# ---------- other shapes ----------
def small(fid, title, theme, body):
    name = f"Browser · A pension 1a · {title} · Phone 390" + (" · Dark" if theme == "dark" else "")
    return col(fid, name, f'<div class="pz n mp t-{theme}" data-screen-label="{name}" style="width:390px;padding:16px;background:var(--mp-bg)"><div class="pz-card">{body}</div></div>')


def top(over, title, value, sub, chips):
    return f'<div class="pz-sec"><div class="ph"><div><small>{over}</small><h1>{title}</h1><div class="ph-v"><b>{value}</b><span class="sub">{sub}</span></div></div></div><div class="cs">{chips}</div></div>'


ONLY = (
    top("Mashu’s pension · UK", "Harbour pension", m("£48,200"), "on Wed 23 Dec 2026", f"<span>{LOCK}Opens at 57</span>")
    + '<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">How it grew</h2><div class="one"><span class="dr"></span><span class="pt"></span><span class="tx">One value so far<small>so there is no line yet</small></span></div>'
    + f'<p class="pn">Send a picture of the provider’s own graph, or an older statement. The line, what was paid in and the growth are drawn from it.</p><button type="button" class="mp-btn mp-btn-tinted mp-btn-small" style="align-self:flex-start">{CHAT}Send a picture</button></div>'
    + '<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">Pension details</h2><dl class="fc">' + fact("Pension number", m("HB-77120-4", "NUM"), wide=True) + fact("Provider", "Harbour") + fact("Belongs to", "Mashu") + fact("Opens at", "57") + "</dl></div>"
)
SALARY = (
    top("Mashu’s pension · UK", "Riverside Council pension", f'{m("£6,480")} a year', "from 65, for life", "<span>Pays an income, not a pot</span>")
    + f'<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">What it will pay</h2><div class="inc"><div class="inc-r"><i class="wait"></i><i class="pay"></i><span class="t1">Now</span><span class="t2">From 65</span><span class="t3">{m("£540")} a month</span></div></div>'
    + '<p class="pn">There is no pot, so there is no growth graph and it is not added to what we own. It is listed with the pensions, and counts as income later.</p></div>'
    + '<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">Pension details</h2><dl class="fc">' + fact("Member number", m("RC 208 114", "NUM"), wide=True) + fact("Provider", "Riverside Council") + fact("Type", "Final salary") + fact("Belongs to", "Mashu") + fact("Pays from", "65") + fact("Lump sum", m("£19,440"), note="at 65, if taken") + "</dl></div>"
)
MIX = [("Shares", 50, "var(--mp-ink)"), ("Company bonds", 30, "var(--pz-base)"), ("Government bonds", 20, "var(--mp-track)")]
NPS = (
    top("Mashu’s pension · India", "NPS, Tier I", m("₹8,35,512", "INR"), "on Wed 23 Dec 2026", f"<span>{LOCK}Opens at 60</span>")
    + f'<div class="pz-sec">{pic("grew", CAP, p="nps")}</div>'
    + '<div class="pz-sec"><h2 class="mp-hl ttl" style="margin:0">Pension details</h2><dl class="fc">' + fact("PRAN", m("1100 2200 3300", "NUM"), wide=True) + fact("Provider", "Lotus Pension Fund") + fact("Belongs to", "Mashu") + fact("Opens at", "60") + "</dl>"
    + '<div class="mix" aria-hidden="true">' + "".join(f'<i style="width:{p}%;background:{c}"></i>' for _, p, c in MIX) + '</div><div class="mixk">' + "".join(f'<span><i style="background:{c}"></i>{n} {p}%</span>' for n, p, c in MIX) + "</div></div>"
)


# ---------- the canvases ----------
PICK = {"1a": "Picked by Arun, 23 Dec 2026", "1b": "Not picked: Arun picked 1a", "1c": "Not picked: Arun picked 1a"}


def intro(opt, title, say, links):
    idx = "".join(f'<a href="#{a}">{t}</a>' for a, t in links)
    return (
        f'<section class="dv-turn" id="t0" data-screen-label="Web v5 · A pension {opt}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-471</a><span class="dv-tname">{title}</span></div>'
        f'<p class="dv-intro">{ASK}: <b>“The UX needs to be really good. The graphs that you show for the pension increasing over the years and all, that needs to be properly done.”</b> {say}</p>'
        f'<div class="plan"><a class="plan-k" href="#">MA-471</a><span class="plan-s">{PICK[opt]}</span>'
        "<span>Grey is what was there at the start, blue is paid in, green is growth, red stripes are a loss. The black line is what the pension was worth.</span>"
        "<span>Money paid in is never called growth. What was paid in is known only on the days the provider gives it; between them it is drawn straight.</span>"
        "<span>A pension lists its own details and nothing else: no scheme, opening date, maturity or nominee.</span>"
        f'<span>Every name, number and figure is made up. Today is Wed 23 Dec 2026.</span></div><div class="dv-idx">{idx}</div></section>'
    )


def option(opt, title, lead, body):
    return (
        f'<section class="dv-turn" id="t{opt}" data-screen-label="A pension {opt}"><div class="dv-opt" id="{opt}"><div class="dv-olabel"><a class="dv-oid" href="#{opt}">{opt}</a>'
        f'<span class="dv-oname">{title}</span><span class="dv-keys">MA-471</span></div><p class="dv-lead">{lead}</p>{body}</div></section>'
    )


def sect(sid, title, lead, body):
    return f'<section class="dv-turn" id="{sid}" data-screen-label="{title}"><div class="dv-thd"><span class="dv-tname">{title}</span></div><p class="dv-intro">{lead}</p>{body}</section>'


def four(opt, kind):
    return row(board(opt, kind, "-desktop", "", 1440, "light"), board(opt, kind, "-phone", "", 390, "light"), board(opt, kind, "-desktop-dark", "", 1440, "dark"), board(opt, kind, "-phone-dark", "", 390, "dark"))


def board_1a():
    return "".join([
        intro("1a", "A pension 1a: how it grew", "This option gives the page to one graph: what it was worth each month, and what that was made of.", [("1a", "The page"), ("f-1a-read", "Reading a past month"), ("shapes", "Other shapes of pension"), ("f-1a-hide", "Hide amounts")]),
        option("1a", "How it grew: one graph, and what it is made of (recommended)",
               "The black line is the pension’s worth. Under it the picture is filled with what was there at the start, what was paid in and what investing added or lost, and the same three figures always add up below. Drag to read any month; 3M, 1Y, 3Y and 5Y match the buttons in the provider’s app. <b>Best at:</b> how it grew, and how much of that was your own money. <b>Gives up:</b> it says nothing about later; that stays in the page’s existing “Try another figure”.",
               four("1a", "grew") + row(board("1a", "grew", "-read", "Reading a past month", 1440, "light", at=10), board("1a", "grew", "-read-phone", "Reading a past month", 390, "dark", at=10))),
        sect("shapes", "Other shapes of pension", "The same page keeps the parts a pension has and leaves out the rest. When a provider gives what was paid in only as one total over 5 years, the total is shown and the graph is left as a line, because nobody can say when the money went in.", row(small("f-1a-total", "Paid in known as a total", "light", total_only()), small("f-1a-one", "Only a value", "light", ONLY), small("f-1a-income", "Pays an income", "light", SALARY), small("f-1a-nps", "NPS, India", "light", NPS), small("f-1a-income-dark", "Pays an income", "dark", SALARY))),
        sect("states", "Hide amounts", "Every amount is covered; the shape stays.", row(board("1a", "grew", "-hide", "Hide amounts", 390, "light", hide=True))),
    ])


def board_1b():
    return "".join([
        intro("1b", "A pension 1b: the road to 57", "This option draws the past and then carries on to the age the pension opens.", [("1b", "The page")]),
        option("1b", "The road to 57: what happened, then where it could go",
               "The five years so far, then a dotted line to 57 with a band around it, and two sliders to try. <b>Best at:</b> what the pension is for. <b>Gives up:</b> the past, which is what you asked to see properly, is squeezed into a quarter of the graph, and the rest is a sum, not a record. It also needs your year of birth, which is not on record.",
               four("1b", "road")),
    ])


def board_1c():
    return "".join([
        intro("1c", "A pension 1c: year by year", "This option draws one block for each year, as a yearly statement does.", [("1c", "The page")]),
        option("1c", "Year by year: a block for each year",
               "Each block starts where the last ended, then adds what was paid in and what it grew by, or shows the loss in red stripes. <b>Best at:</b> comparing one year with another, and matching a paper statement. <b>Gives up:</b> the ups and downs inside a year, and it needs what was paid in for every year. A provider’s app gives it for 3 months, 1, 3 and 5 years, so some years would be joined into one block.",
               four("1c", "years")),
    ])


def page_head(opt):
    h = SRC[: SRC.index("</style>")].replace("<title>Web v4 · Investment account</title>", f"<title>Web v5 · A pension {opt}</title>")
    assert f"A pension {opt}</title>" in h
    js = (HERE / "boards.js").read_text()
    data = json.dumps(figures.DATA, ensure_ascii=False, separators=(",", ":"))
    assert "</" + "script" not in js + data
    camel = re.findall(r"\s[a-z]+[A-Z]\w*\s*=[^=]", js)
    assert not camel, camel  # the canvas runtime renames a camel-case word before "=", even in a script
    return f"{h}{(HERE / 'boards.css').read_text()}</style>\n        <script>\nwindow.PZ_DATA = {data};\n{js}</script>\n</helmet>\n"


for opt, make in (("1a", board_1a), ("1b", board_1b), ("1c", board_1c)):
    body = make()
    ids = re.findall(r' id="([^"]+)"', body)
    assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
    assert "{{" not in body and "}}" not in body
    links = set(re.findall(r'<a href="#([^"]+)"', body))
    assert links <= set(ids), links - set(ids)
    out = APP / f"Web v5 · A pension {opt}.dc.html"
    out.write_text(page_head(opt) + body + END)
    print(out.name, out.stat().st_size // 1024, "KB")

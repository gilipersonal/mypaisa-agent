"""MA-462: draws the XIRR working's three options from the investment account boards (MA-459, picked 1a), and since
Arun's pick of 1a (22 Dec 2026) iPad and All investments, with 1a's words as the build says them.

Run from backend/, so the figures come from the app's own solver:
    uv run python ../docs/design/reviews/MA-462/build_boards.py
Every name, account and figure is made up. The ISA is MA-459's own; the young account is this round's."""

import re
from datetime import date
from decimal import Decimal as D
from html import escape
from pathlib import Path

from mypaisa_agent.wealth.returns import Flow, xirr

DESIGN = Path(__file__).resolve().parents[2]
WEB = DESIGN / "app-v1" / "Web v4 · Investment account.dc.html"
IOS = DESIGN / "ios-v1" / "iPhone v4 · Investment account.dc.html"
PAD = DESIGN / "ios-v1" / "iPad v4 · Investment account.dc.html"
TODAY = date(2026, 12, 21)
M = "\u2212"

ISA = dict(name="Stocks and Shares ISA", bal=D("27060"), est=set(), flows=[(date.fromisoformat(d), D(a)) for d, a in (
    x.split(":") for x in (
        "2023-07-03:3500 2023-08-01:500 2023-09-01:500 2023-10-02:500 2023-11-01:500 2023-12-01:500 2024-01-02:500 "
        "2024-02-01:500 2024-03-01:500 2024-04-01:500 2024-05-01:500 2024-06-03:500 2024-07-01:500 2024-08-01:500 "
        "2024-09-02:500 2024-10-01:500 2024-11-01:500 2024-12-02:500 2025-01-02:500 2025-02-03:500 2025-03-03:500 "
        "2025-04-01:500 2025-05-01:500 2025-06-02:500 2025-06-17:-1500 2025-07-01:500 2025-08-01:500 2025-09-01:500 "
        "2025-10-01:500 2025-11-03:500 2025-12-01:500 2026-01-02:500 2026-02-02:500 2026-03-02:500 2026-04-01:500 "
        "2026-05-01:500 2026-06-01:500 2026-07-01:500 2026-08-03:500 2026-09-01:500 2026-10-01:500 2026-11-02:500 "
        "2026-12-01:500").split())])
YOUNG = dict(name="General investment account", bal=D("6100"), est={date(2026, 6, 4)}, flows=[(date.fromisoformat(d), D(a)) for d, a in (
    x.split(":") for x in (
        "2026-01-08:1200 2026-02-10:800 2026-03-09:650 2026-04-14:900 2026-05-20:400 2026-06-04:500 2026-07-15:750 "
        "2026-08-18:-250 2026-09-08:600 2026-10-12:450.50 2026-11-10:300").split())])


def svg(d, cls="lc"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true">{d}</svg>'


INFO = svg('<path d="M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0"></path><path d="M12 16v-4"></path><path d="M12 8h.01"></path>')
X = svg('<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>')
CHEV = svg('<path d="m6 9 6 6 6-6"></path>', "lc xchev")
CHECK = svg('<path d="M20 6 9 17l-5-5"></path>', "lc xok")
CHAT = svg('<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path>')


def years(d):
    return D((TODAY - d).days) / D("365.25")


def gbp(a, pence=True):
    a = abs(a)
    return f"£{a:,.2f}" if pence else f"£{a:,.0f}"


def day(d, yr=True):
    return f"{d:%a} {d.day} {d:%b}" + (f" {d.year}" if yr else "")


def span(y):
    months = int((y * 12).to_integral_value())
    a, b = divmod(months, 12)
    if months == 0:
        n = int((y * D("365.25")).to_integral_value())
        return f"{n} day" + ("s" if n != 1 else "")
    out = ([f"{a} yr"] if a else []) + ([f"{b} mo"] if b else [])
    return " ".join(out)


def pct(r, places=1):
    t = f"{abs(r) * 100:.{places}f}%"
    return (M if r < 0 else "") + t


def solve(acc):
    fl = acc["flows"]
    r = xirr([Flow(d, -a, "in" if a > 0 else "out") for d, a in fl] + [Flow(TODAY, acc["bal"], "value")]).rate
    acc["r"] = r = D(r)
    acc["rows"] = [(d, a, years(d), (1 + r) ** years(d), a * (1 + r) ** years(d)) for d, a in fl]
    acc["in"] = sum(a for _, a in fl if a > 0)
    acc["out"] = -sum(a for _, a in fl if a < 0)
    acc["gain"] = acc["bal"] + acc["out"] - acc["in"]
    acc["avg"] = sum(a * years(d) for d, a in fl) / acc["in"]
    acc["at"] = lambda q: sum(a * (1 + q) ** years(d) for d, a in fl)
    total = sum(round(w, 2) for *_, w in acc["rows"])
    assert abs(sum(w for *_, w in acc["rows"]) - acc["bal"]) < D("0.005"), acc["name"]
    acc["cents"] = total - acc["bal"]
    return acc


ISA, YOUNG = solve(ISA), solve(YOUNG)
WHO = {**{d: "Akash’s Stocks and Shares ISA" for d, _ in ISA["flows"]}, **{d: "Akash’s General investment account" for d, _ in YOUNG["flows"]}}
assert len(WHO) == len(ISA["flows"]) + len(YOUNG["flows"])  # no two share a day, so a day names its account
BOTH = solve(dict(name="Both accounts", bal=ISA["bal"] + YOUNG["bal"], est=set(), who=WHO, flows=sorted(ISA["flows"] + YOUNG["flows"])))
MASK = '<span class="xmask" role="img" aria-label="Hidden"></span>'


def money(a, hide=False, pence=True):
    return MASK if hide else f'<span class="nowrap">{gbp(a, pence)}</span>'


def said(a, hide=False):
    """An amount in a sentence: pence only when it has some."""
    return money(a, hide, a != a.to_integral_value())


def signed(a, hide=False):
    if hide:
        return MASK
    return f'<span class="nowrap">{gbp(a)}</span>' if a > 0 else f'<span class="nowrap">{M}{gbp(a)}</span>'


# ---------- the parts ----------
def head(title, rnd="Close"):
    return f'<div class="pop-h"><h2 class="mp-hl ttl">{title}</h2><button type="button" class="iconbtn rnd" data-x-shut="1" aria-label="{rnd}">{X}</button></div>'


def table(acc, hide=False, factor=False, by_year=False):
    """Every payment: what it was, how long it has been in, and what it comes to today at the rate."""
    cls = "xt" + (" f" if factor else "")
    out = [f'<table class="{cls}"><caption class="xsr">Every payment, and what it comes to at {pct(acc["r"])} a year</caption><thead><tr><th scope="col">Date</th><th scope="col" class="r">Paid</th>'
           f'<th scope="col" class="r t">Time in</th>' + ('<th scope="col" class="r g">Grows by</th>' if factor else "") + '<th scope="col" class="r">Worth today</th></tr></thead><tbody>']
    yr = None
    for d, a, y, g, w in acc["rows"]:
        if by_year and d.year != yr:
            yr = d.year
            ys = [x for x in acc["rows"] if x[0].year == yr]
            out.append(f'<tr class="yr"><th scope="rowgroup">{yr}</th><td class="r">{signed(sum(x[1] for x in ys), hide)}</td><td class="t"></td>' + ("<td class='g'></td>" if factor else "") + f'<td class="r">{signed(sum(x[4] for x in ys), hide)}</td></tr>')
        tag = '<span class="mp-chip chip-s mp-pause xest">Estimate</span>' if d in acc["est"] else ""
        whose = acc["who"].get(d) if "who" in acc else None
        word = " · ".join(t for t in (whose, "" if a > 0 else "taken out") if t)
        word = f'<span class="xs">{word}</span>' if word else ""
        out.append(f'<tr><td><span class="nowrap">{day(d)}</span>{word}{tag}<span class="xs tm">in for {span(y)}</span></td><td class="r">{signed(a, hide)}</td><td class="r t s">{span(y)}</td>'
                   + (f'<td class="r g s">×{g:.3f}</td>' if factor else "") + f'<td class="r">{signed(w, hide)}</td></tr>')
    net = acc["in"] - acc["out"]
    out.append(f'</tbody><tfoot><tr><td>Together</td><td class="r">{money(net, hide)}</td><td class="t"></td>' + ('<td class="g"></td>' if factor else "") + f'<td class="r">{money(acc["bal"], hide)}</td></tr></tfoot></table>')
    return "".join(out)


def cents(acc):
    c = acc["cents"]
    return " Each line is rounded to the penny, so adding them by hand can differ by a few pence." if c else ""


FOOT = "Worked out by MyPaisa’s engine, not by the AI. A year is 365.25 days."


def meaning(acc, hide):
    r = acc["r"]
    word = "paying" if r >= 0 else "losing"
    return (f'<p class="xlead">Put the same payments, on the same days, into an account {word} <b>{pct(abs(r))} a year</b> and you would have <b>{money(acc["bal"], hide, False)}</b> today. That is what {"these accounts hold" if "who" in acc else "this one holds"}.</p>')


def why(acc):
    total, avg = acc["gain"] / acc["in"], acc["avg"]
    word = "gain" if total >= 0 else "loss"
    whole = f"{pct(abs(total))} is the whole {word} so far."
    if avg >= 1:
        return f"{whole} The average pound has been in for <b>{span(avg)}</b>, so one year’s share of it is smaller."
    return f"{whole} The average pound has been in for only <b>{span(avg)}</b>, so the {word} for a full year is bigger."


def tries(acc, hide):
    """Three rates tried: one too low, the one that fits, one too high."""
    r = acc["r"]
    near = lambda n, way: (n / 5).to_integral_value(rounding=way) * 5 / 100  # round rates, at least 2.5% off the answer
    lo, hi = near(r * 100 - D("2.5"), "ROUND_FLOOR"), near(r * 100 + D("2.5"), "ROUND_CEILING")
    vals = [(lo, acc["at"](lo)), (r, acc["bal"]), (hi, acc["at"](hi))]
    top = max(v for _, v in vals)  # the bars start at nothing, so their lengths compare truly
    out = ['<div class="xtry">']
    for q, v in vals:
        fit = q == r
        w = float(v / top * 100)
        note = "matches" if fit else (f"{gbp(acc['bal'] - v, False)} short" if v < acc["bal"] else f"{gbp(v - acc['bal'], False)} over")
        if hide and not fit:
            note = "too low" if v < acc["bal"] else "too high"
        out.append(f'<div class="xr{" fit" if fit else ""}"><span class="q">{pct(q, 1 if fit else 0)}</span><span class="bar"><i style="width:{w:.1f}%"></i></span><span class="v">{money(v, hide, False)}</span><span class="n">{CHECK if fit else ""}{note}</span></div>')
    return "".join(out) + "</div>"


def steps(acc, hide=False, opened=False):
    ins, outs = sum(a > 0 for _, a in acc["flows"]), sum(a < 0 for _, a in acc["flows"])
    n = len(acc["flows"])
    est = ""
    if acc["est"]:
        e = next(x for x in acc["flows"] if x[0] in acc["est"])
        est = f'<p class="xnote"><span class="mp-chip chip-s mp-pause">Estimate</span><span>{said(e[1], hide)} on {day(e[0])} is an estimate. Correct it on the page and the rate follows.</span></p>'
    return (head(f'XIRR: how {pct(acc["r"])} a year is worked out') + meaning(acc, hide)
            + f'<ol class="xsteps"><li><h3>What went in and came out</h3><p><b>{said(acc["in"], hide)}</b> in, over {ins} payments. <b>{said(acc["out"], hide)}</b> out, {"once" if outs == 1 else "twice" if outs == 2 else f"{outs} times"}.</p>{est}</li>'
            + f'<li><h3>How long each pound was in</h3><p>{why(acc)}</p></li>'
            + f'<li><h3>The one rate that fits</h3><p>Every payment is grown from its own day. The engine tries rates until they come to today’s balance.</p>{tries(acc, hide)}</li></ol>'
            + f'<details class="xall"{' open="open" data-x-open="1"' if opened else ""}><summary>{CHEV}<span>Check it: all {n} payments</span></summary><div class="xscroll">{table(acc, hide)}</div></details>'
            + f'<p class="mp-foot mp-ink2 pp">{FOOT}{cents(acc)}</p>')


def ledger(acc, hide=False):
    d, a, y, g, w = acc["rows"][0]
    base = 1 + acc["r"]
    return (head(f'XIRR: {pct(acc["r"])} a year, payment by payment')
            + f'<p class="xlead">Each payment grows at <b>{pct(acc["r"])} a year</b> from the day it went in. Together they come to today’s balance, and only this rate does that.</p>'
            + f'<div class="xeq" role="note" aria-label="The first payment, worked through"><span class="xeq-c"><span class="k">Paid {day(d)}</span><b>{money(a, hide)}</b></span><span class="op">×</span><span class="xeq-c"><span class="k">{base:.4f} a year, {y:.2f} years</span><b>{g:.3f}</b></span><span class="op">=</span><span class="xeq-c"><span class="k">Worth today</span><b>{money(w, hide)}</b></span></div>'
            + f'<div class="xscroll big" tabindex="0" role="region" aria-label="Every payment">{table(acc, hide, factor=True, by_year=True)}</div>'
            + f'<p class="xtie">{CHECK}<span>Balance on {day(TODAY)}: <b>{money(acc["bal"], hide)}</b>. The two agree.</span></p>'
            + f'<p class="mp-foot mp-ink2 pp">{FOOT}{cents(acc)}</p>')


def fit(acc, uid):
    r, bal = acc["r"], acc["bal"]
    stops = sorted({D(i) / 100 for i in range(0, 21)} | {r})
    vals = [acc["at"](q) for q in stops]
    lo, hi = min(vals), max(vals)
    lo, hi = lo - (hi - lo) * D("0.08"), hi + (hi - lo) * D("0.08")
    px = lambda q: float(q / D("0.20") * 100)
    py = lambda v: float((hi - v) / (hi - lo) * 100)
    pts = " ".join(f"{px(q):.2f},{py(v):.2f}" for q, v in zip(stops, vals, strict=True))
    data = "|".join(f"{pct(q, 1 if q == r else 0)};{gbp(v, False)};{'' if q == r else gbp(abs(v - bal), False) + (' short of' if v < bal else ' over')};{px(q):.2f};{py(v):.2f}" for q, v in zip(stops, vals, strict=True))
    i = stops.index(r)
    n = len(acc["flows"])
    return (head(f'XIRR: {pct(r)} a year is the rate that fits')
            + f'<p class="xlead">Slide the rate. The line shows what the same payments would come to today. Where it crosses your balance is the XIRR.</p>'
            + f'<div class="xfit" data-x-fit="{escape(data)}" data-x-at="{i}"><div class="xread" aria-live="polite"><span><span class="k">At this rate</span><b data-r>{pct(r)}</b></span><span><span class="k">They come to</span><b data-v>{gbp(bal, False)}</b></span><span><span class="k">Your balance</span><b>{gbp(bal, False)}</b></span></div>'
            + f'<div class="xplot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="100" y1="{py(bal):.2f}" y2="{py(bal):.2f}" class="b"></line><polyline points="{pts}" class="l"></polyline></svg><i class="xg" data-g style="left:{px(r):.2f}%"></i><i class="xd fit" data-d style="left:{px(r):.2f}%;top:{py(bal):.2f}%"></i><span class="xlab" style="top:{py(bal):.2f}%">Balance {gbp(bal, False)}</span></div>'
            + f'<div class="xaxis" aria-hidden="true"><span>0%</span><span>5%</span><span>10%</span><span>15%</span><span>20%</span></div>'
            + f'<label class="xsl"><span class="xsr">The yearly rate</span><input type="range" min="0" max="{len(stops) - 1}" step="1" value="{i}" aria-valuetext="{pct(r)}"></label>'
            + f'<p class="xsay" data-s>{CHECK}<span>It matches. This is the XIRR.</span></p></div>'
            + f'<details class="xall"><summary>{CHEV}<span>Check it: all {n} payments</span></summary><div class="xscroll" tabindex="0" role="region" aria-label="Every payment">{table(acc)}</div></details>'
            + f'<p class="mp-foot mp-ink2 pp">{FOOT}{cents(acc)}</p>')


def default(admin=True):
    end = (f'<div class="xoffer"><button type="button" class="mp-btn mp-btn-tinted mp-btn-small" title="Opens the chat">{CHAT}Give MyPaisa the past payments</button><p class="mp-foot mp-ink2 pp">Opens the chat: a statement, screenshots, or the payments with their dates. Each comes back as a card to confirm.</p></div>'
           if admin else '<p class="xnote"><span>Only an admin adds payments. Ask one of them in the chat.</span></p>')
    return (head("XIRR: 6% is assumed, not worked out")
            + '<p class="xlead">Nothing on record says <b>when</b> the money went in, so there is no rate to find. MyPaisa uses the household’s default of <b>6% a year</b> until it does.</p>'
            + '<ol class="xsteps"><li class="ok"><h3>What went in</h3><p><b>£9,000</b>, given as one total.</p></li><li class="no"><h3>How long each pound was in</h3><p>Not on record. This is what is missing.</p></li><li class="ok"><h3>What it is worth</h3><p><b>£8,640</b> on Fri 18 Dec 2026.</p></li></ol>' + end)


CSS = """
/* ---------- MA-462: how an XIRR is worked out ---------- */
.xi{position:relative;width:26px;height:26px;margin-left:4px;display:inline-grid;place-items:center;color:var(--mp-accent);border-radius:50%;vertical-align:-6px;flex:none}
.xi::after{content:"";position:absolute;inset:-9px}
.xi .lc{width:20px;height:20px}
.xi[aria-expanded="true"]{box-shadow:0 0 0 2px var(--mp-focus)}
.xi:focus-visible,.xall summary:focus-visible,.xscroll:focus-visible,.iconbtn:focus-visible{outline:3px solid var(--mp-focus);outline-offset:2px}
.xw{color:var(--mp-ink);font:15px/21px var(--mp-font);display:flex;flex-direction:column;gap:14px;min-width:0}
.xw .pop-h{gap:12px}.xw .pop-h .iconbtn{flex:none}
.xw p{margin:0;text-wrap:pretty}
.xw b{font-weight:650}
.xw .xlead{font-size:16px;line-height:23px}
.xw table,.xw .xtry,.xw .xread,.xw .xeq{font-variant-numeric:tabular-nums}
.xmask{display:inline-block;width:58px;height:.8em;border-radius:5px;background:var(--mp-mask);vertical-align:-1px}
.xsr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.xsteps{list-style:none;counter-reset:x;margin:0;padding:0;display:flex;flex-direction:column;gap:16px}
.xsteps>li{counter-increment:x;position:relative;padding-left:38px;display:flex;flex-direction:column;gap:4px;min-width:0}
.xsteps>li::before{content:counter(x);position:absolute;left:0;top:-1px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--mp-surface-2);color:var(--mp-ink);font:700 13px/1 var(--mp-font)}
.xsteps>li:not(:last-child)::after{content:"";position:absolute;left:12.5px;top:30px;bottom:-12px;width:1px;background:var(--mp-line)}
.xsteps>li.no::before{background:var(--mp-pause-bg);color:var(--mp-pause)}
.xsteps h3{margin:0;font:650 15px/24px var(--mp-font);color:var(--mp-ink)}
.xsteps p{color:var(--mp-ink-2)}.xsteps p b,.xsteps p .nowrap{color:var(--mp-ink)}
.xtry{display:flex;flex-direction:column;gap:2px;margin-top:6px}
.xr{display:grid;grid-template-columns:46px minmax(40px,1fr) 66px 116px;align-items:center;gap:10px;min-height:32px;font-size:14px;line-height:18px;color:var(--mp-ink-2);padding:0 8px;margin:0 -8px;border-radius:9px}
.xr .v,.xr .n{text-align:right;white-space:nowrap}.xr .q{font-weight:600}
.xr .bar{height:8px;border-radius:4px;background:var(--mp-surface-2);overflow:hidden}.xr .bar i{display:block;height:100%;border-radius:4px;background:var(--mp-ink-3)}
.xr.fit{background:var(--mp-surface-2);color:var(--mp-ink);font-weight:650}.xr.fit .bar{background:transparent}.xr.fit .bar i{background:var(--mp-chart-2)}
.xok{width:16px;height:16px;color:var(--mp-chart-2);vertical-align:-3px;margin-right:4px;stroke-width:3}
.xnote{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:var(--mp-surface-2);font-size:14px;line-height:19px}.xnote .mp-chip{flex:none}
.xall{border-top:1px solid var(--mp-line);border-bottom:1px solid var(--mp-line)}
.xall summary{list-style:none;cursor:pointer;min-height:48px;display:flex;align-items:center;gap:8px;font-weight:600;color:var(--mp-accent)}
.xall summary::-webkit-details-marker{display:none}
.xchev{width:20px;height:20px;transform:rotate(-90deg)}.xall[open] .xchev{transform:none}
@media (prefers-reduced-motion:no-preference){.xchev{transition:transform .2s cubic-bezier(.2,.8,.2,1)}}
.xscroll{margin-bottom:8px}
.xt{width:100%;border-collapse:separate;border-spacing:0;font-size:14px;line-height:19px}
.xt th,.xt td{padding:8px 0 8px 12px;text-align:left;border-bottom:1px solid var(--mp-line);font-weight:400;vertical-align:top}
.xt th:first-child,.xt td:first-child{padding-left:0}.xt .r{text-align:right;white-space:nowrap}
.xt thead th{position:sticky;top:0;z-index:1;background:var(--xbg,var(--mp-surface));font:600 12px/16px var(--mp-font);color:var(--mp-ink-2);white-space:nowrap}
.xt tfoot td{position:sticky;bottom:0;background:var(--xbg,var(--mp-surface));font-weight:650;border-top:1px solid var(--mp-ink-3);border-bottom:0}
.xt .s,.xs{color:var(--mp-ink-2)}.xs{display:block;font-size:13px;line-height:17px}.xest{margin-left:6px}
.xt .tm{display:none}
.xt .yr>*{background:var(--mp-surface-2);font-weight:650;padding-top:7px;padding-bottom:7px;border-bottom:0}.xt .yr>*:first-child{padding-left:10px;border-radius:8px 0 0 8px}.xt .yr>*:last-child{padding-right:10px;border-radius:0 8px 8px 0}
.xt.f td:last-child,.xt.f th:last-child{padding-right:10px}.xt.f td:first-child,.xt.f thead th:first-child{padding-left:10px}
.xeq{display:flex;align-items:flex-end;gap:14px;padding:12px 14px;border-radius:12px;background:var(--mp-surface-2);flex-wrap:wrap}.xeq-c{display:flex;flex-direction:column;gap:2px}.xeq .k,.xread .k{font-size:13px;line-height:17px;color:var(--mp-ink-2)}.xeq b{font-size:17px;line-height:22px}.xeq .op{font-size:17px;line-height:22px;color:var(--mp-ink-2)}
.xtie{display:flex;gap:4px;align-items:flex-start}.xtie .xok{margin-top:3px;flex:none}
.xread{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:12px 14px;border-radius:12px;background:var(--mp-surface-2)}.xread>span{display:flex;flex-direction:column;gap:1px}.xread b{font-size:18px;line-height:24px}
.xfit{display:flex;flex-direction:column;gap:10px}
.xplot{position:relative;height:210px;margin:6px 11px 0;border-bottom:1px solid var(--mp-line)}.xplot svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.xplot .l{fill:none;stroke:var(--mp-chart-2);stroke-width:3;vector-effect:non-scaling-stroke;stroke-linejoin:round;stroke-linecap:round}.xplot .b{stroke:var(--mp-chart-line);stroke-width:2;stroke-dasharray:6 5;vector-effect:non-scaling-stroke}
.xg{position:absolute;top:0;bottom:0;width:1px;background:var(--mp-ink-3)}
.xd{position:absolute;width:14px;height:14px;margin:-8px 0 0 -8px;border-radius:50%;background:var(--mp-chart-2);border:2px solid var(--xbg,var(--mp-surface));box-sizing:content-box;margin:-9px 0 0 -9px}.xd.fit{background:var(--mp-chart-line)}
.xlab{position:absolute;left:0;transform:translateY(-22px);font:600 13px/18px var(--mp-font);color:var(--mp-accent)}
.xaxis{display:flex;justify-content:space-between;margin:-4px 0 0;font-size:12px;line-height:16px;color:var(--mp-ink-2)}.xaxis span{width:32px;text-align:center}.xaxis span:first-child{margin-left:-5px}.xaxis span:last-child{margin-right:-5px}
.xsl{display:block}.xsl input{width:100%;height:44px;margin:0;accent-color:var(--mp-accent);cursor:pointer}
.xsay{display:flex;gap:4px;font-weight:600}.xsay .xok{margin-top:3px;flex:none}
.xoffer{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
/* where it opens */
.xpop{position:absolute;z-index:20;box-sizing:border-box;padding:12px 20px 20px;background:var(--mp-surface);border-radius:var(--mp-r-card);box-shadow:0 0 0 1px var(--mp-line),0 18px 48px rgba(20,23,31,.26)}
.xpop[hidden],.xpanel[hidden],.xscrim[hidden]{display:none}
.iv-xh .xpop{top:66px;right:0;width:520px}.iv-xh .xpop.ipad{top:52px}
.xscrim{position:absolute;inset:0;z-index:38;background:var(--mp-scrim)}
.xpanel{position:absolute;z-index:40;top:12px;right:12px;bottom:12px;width:760px;box-sizing:border-box;padding:14px 24px 20px;background:var(--mp-surface);border-radius:24px;box-shadow:0 0 0 1px var(--mp-line),0 18px 60px rgba(20,23,31,.34)}
.xpanel .xscroll.big{flex:1;min-height:0;max-height:none;margin:0}
.bf.crop{height:940px}
.bf.down .mp-pagepad{margin-top:-740px}
.xsheet{position:absolute;z-index:40;left:0;right:0;bottom:0;max-height:calc(100% - 52px);box-sizing:border-box;overflow:auto;background:var(--mp-bg);--xbg:var(--mp-bg);border-radius:28px 28px 0 0;padding:8px 20px 28px;box-shadow:0 -10px 40px rgba(20,23,31,.24)}
.xsheet.full{top:52px;overflow:hidden}.xsheet.full .xscroll.big{flex:1;min-height:0;max-height:none;margin:0 -4px}
.dev .xsheet{max-height:calc(100% - 64px);border-radius:40px 40px 0 0;padding:10px 20px 34px}.dev .xsheet.full{top:64px}
.xsheet .mp-grabber{margin:0 auto;background:var(--mp-ink-3);opacity:.5;flex:none}.xsheet .pop-h{margin-top:-8px}
.xsheet .xt .t,.xsheet .xt .g{display:none}.xsheet .xt .tm{display:block}
.xsheet .xr{grid-template-columns:42px minmax(24px,1fr) 58px 108px;gap:8px}
.xsheet .xscroll{max-height:none}.xsheet:not(.full) .xscroll{overflow:visible}
.xsheet:not(.full) .xt thead th{top:-8px}.dev .xsheet:not(.full) .xt thead th{top:-10px}.xsheet:not(.full) .xt tfoot td{position:static}
.xsheet .xeq{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto minmax(0,1fr);gap:6px;padding:10px 12px}.xsheet .xeq b,.xsheet .xeq .op{font-size:15px;line-height:20px}
.xsheet .xeq .k{font-size:12px;line-height:16px}
.xst{width:480px;box-sizing:border-box;padding:12px 20px 20px;border-radius:var(--mp-r-card);background:var(--mp-surface);box-shadow:0 0 0 1px var(--mp-line),0 18px 48px rgba(20,23,31,.18)}
.dv-row.states{gap:32px}
"""

JS = """
(function () {
  if (window.xwReady) return; window.xwReady = true;  // the canvas runs a helmet script twice
  function show(root, on) { root.querySelectorAll('[data-x-box]').forEach(function (b) { b.hidden = !on; }); root.querySelectorAll('.xi').forEach(function (b) { b.setAttribute('aria-expanded', String(on)); if (!on) b.focus(); }); }
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest) return;
    var open = ev.target.closest('.xi'), shut = ev.target.closest('[data-x-shut],.xscrim'), t = open || shut; if (!t) return;
    var root = t.closest('[data-x-root]'); if (root) show(root, open ? open.getAttribute('aria-expanded') !== 'true' : false);
  });
  document.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape' || !ev.target.closest) return; var root = ev.target.closest('[data-x-root]'); if (root) show(root, false); });
  function openAll() { var l = document.querySelectorAll('details[data-x-open]:not([open])'); l.forEach(function (d) { d.open = true; d.removeAttribute('data-x-open'); });
    l.forEach(function (d) { var b = d.closest('.xsheet'); if (b) b.scrollTop = d.offsetTop - 8; }); return l.length; }
  var tries = 0, wait = setInterval(function () { if (openAll() || ++tries > 40) clearInterval(wait); }, 100);
  document.addEventListener('input', function (ev) {
    var box = ev.target.closest && ev.target.closest('[data-x-fit]'); if (!box) return;
    var i = +ev.target.value, s = box.getAttribute('data-x-fit').split('|')[i].split(';'), fits = s[2] === '';
    box.querySelector('[data-r]').textContent = s[0]; box.querySelector('[data-v]').textContent = s[1];
    box.querySelector('[data-g]').style.left = s[3] + '%';
    var d = box.querySelector('[data-d]'); d.style.left = s[3] + '%'; d.style.top = s[4] + '%'; d.classList.toggle('fit', fits);
    var say = box.querySelector('[data-s]'); say.querySelector('span').textContent = fits ? 'It matches. This is the XIRR.' : 'At ' + s[0] + ' they come to ' + s[2] + ' your balance.'; say.querySelector('.xok').style.display = fits ? '' : 'none';
    ev.target.setAttribute('aria-valuetext', s[0] + ', ' + s[1]);
  });
})();
"""


def between(s, a, b):
    i = s.index(a)
    return s[i:s.index(b, i)]


def shell(src, title):
    h = src[: src.index("</helmet>")]
    h = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", h, count=1)
    i = h.rindex("</style>")
    return h[:i] + CSS + h[i:] + "<script>" + JS + "</script>\n      </helmet>\n"


def icon(html):
    """The info icon beside the figure; the method stays under it as plain words."""
    pat = re.compile(r'(<span class="mp-hl kvv"><span>9\.4%</span>)(</span>)<button type="button" class="mp-chip chip-s mchip mp-neutral" data-iv-chip="1".*?</button>', re.S)
    new, n = pat.subn(rf'\1<button type="button" class="xi" aria-haspopup="dialog" aria-expanded="true" aria-label="How this XIRR of 9.4% is worked out">{INFO}</button>\2', html)
    assert n == 1, n
    assert "a year, over 44 dated flows" in new
    return new.replace("a year, over 44 dated flows", "a year, from 43 payments", 1)


def frame(src, fid, nxt):
    f = between(src, f'<div class="dv-col" id="{fid}">', f'<div class="dv-col" id="{nxt}">')
    f = f[f.index('</div>') + 6:]  # past the caption
    return f[: f.rindex("</div>")]


def strip_pop(f):
    i = f.index('<div class="pop" role="dialog"')
    j = f.index('<div class="kvg c2 iv-fl">', i)
    return f[:i] + "</div>" + f[j:]


def col(fid, name, body):
    return f'<div class="dv-col" id="{fid}"><div class="dv-cap">{name}</div>{body}</div>'


web, ios, pad = WEB.read_text(), IOS.read_text(), PAD.read_text()
DESK = icon(strip_pop(frame(web, "f-1a-desktop", "f-1a-all-desktop")))
PHONE = frame(web, "f-1a-phone", "f-1a-all-phone")
IPH = frame(ios, "f-1a", "f-1a-all")
RET = icon(strip_pop(PHONE))
RET = RET[RET.index('<div class="iv-xh">'): RET.index('<h3 class="mp-hl ttl">Payments and balances')]
RET = RET[: RET.rindex('</div><div class="sec">')]
BIG = between(PHONE, '<div class="sec"><a class="backl"', '<div class="sec"><div class="iv"')
BBAR = between(PHONE, '<div class="bbar">', '<div class="bfin')
ITOP = between(IPH, '<div class="island">', '<main class="scroll">')
IHEAD = between(IPH, '<div class="fb-ihead iv-rec">', '<div class="iv-rec">')
DIALOG = 'role="dialog" aria-label="How this XIRR is worked out" data-x-box="1"'


def named(f, name):
    return re.sub(r'data-screen-label="[^"]*"', f'data-screen-label="{name}"', f, count=1).replace('data-mo-frame-root="1"', 'data-mo-frame-root="1" data-x-root="1"', 1)


def desktop(name, body, width=None):
    w = f' style="width:{width}px"' if width else ""
    i = DESK.index('<div class="kvg c2 iv-fl">')
    j = DESK.rindex("</div>", 0, i)
    f = named(DESK[:j] + f'<div class="xpop xw"{w} {DIALOG}>{body}</div>' + DESK[j:], name)
    return f.replace("bf w1440", "bf w1440 crop down", 1)  # the page scrolled down to its returns


def chip_to_icon(f, figure, mark=""):
    """The chip under a figure becomes the icon beside it; an assumed rate keeps an amber mark under it."""
    pat = re.compile(rf'(<span class="mp-hl kvv"><span>{re.escape(figure)}</span>)(</span>)<button type="button" class="mp-chip chip-s mchip [a-z-]*" data-iv-chip="1".*?</button>', re.S)
    amber = f'<span class="mp-chip chip-s mp-pause" style="align-self:flex-start">{mark}</span>' if mark else ""
    f, n = pat.subn(rf'\1<button type="button" class="xi" aria-haspopup="dialog" aria-expanded="true" aria-label="How this XIRR of {figure} is worked out">{INFO}</button>\2{amber}', f)
    assert n == 1, (figure, n)
    return f


def div_end(f, i):
    """Where the div that opens at `i` closes."""
    depth = 0
    for m in re.compile(r"<div\b|</div>").finditer(f, i):
        depth += 1 if m.group() != "</div>" else -1
        if depth == 0:
            return m.end()
    raise AssertionError("an open div")


def mixed(f):
    """What is before a figure's own working, the working's inside, and what is after (MA-459's words, unchanged)."""
    i = f.index('<div class="pop" role="dialog"')
    end = div_end(f, i)
    inner = f[f.index(">", i) + 1 : end - len("</div>")].replace('data-iv-shut="1"', 'data-x-shut="1"')
    return f[:i], inner, f[end:]


def all_desktop(name):
    f = chip_to_icon(frame(web, "f-1a-all-desktop", "f-1a-phone"), "7.0%", "2 of 6 default")
    a, inner, b = mixed(f)
    return named(f'{a}<div class="xpop xw" {DIALOG}>{inner}</div>{b}', name).replace("bf w1440", "bf w1440 crop down", 1)


def ipad(name, body):
    i = pad.index('<div class="dv-col" id="f-ipad-1a">')
    f = pad[i : div_end(pad, i)]
    f = f[f.index("</div>") + 6 : f.rindex("</div>")]  # past the caption, without the column
    f = chip_to_icon(chip_to_icon(f, "7.0%", "2 of 6 default"), "9.4%").replace("a year, over 44 dated flows", "a year, from 43 payments", 1)
    f = f.replace('aria-expanded="true" aria-label="How this XIRR of 7.0%', 'aria-expanded="false" aria-label="How this XIRR of 7.0%', 1)
    i = f.rindex('<div class="pop" role="dialog"')
    a, _, b = mixed(f[i:])
    return named(f'{f[:i]}{a}<div class="xpop xw ipad" {DIALOG}>{body}</div>{b}', name)


def desktop_panel(name, body):
    f = named(DESK, name).replace("bf w1440", "bf w1440 crop", 1)
    k = f.rindex("</div>")
    k = f.rindex("</div>", 0, k)
    return f[:k] + f'<div class="xscrim" data-x-box="1"></div><aside class="xpanel xw" {DIALOG}>{body}</aside>' + f[k:]


def phone(name, body, theme="t-dark", full=False):
    return (f'<div class="bf w390 mp {theme}" data-x-root="1" data-screen-label="{name}">{BBAR}<div class="bfin mp-app"><div class="mp-pagepad"><div class="rp iv-rec"><article class="rec">{BIG}<div class="sec">{RET}</div></article></div></div>'
            f'<div class="xscrim" data-x-box="1"></div><div class="xsheet xw{" full" if full else ""}" {DIALOG}><div class="mp-grabber" aria-hidden="true"></div>{body}</div></div></div>')


def iphone(name, body, theme="t-light", full=False):
    return (f'<div class="dev dev-iphone mp {theme}" data-x-root="1" data-screen-label="{name}">{ITOP}<main class="scroll"><div class="ipg">{IHEAD}<div class="iv-rec"><div class="mp-group"><div class="iv-in">{RET}</div></div></div></div></main></div>'
            f'<div class="xscrim" data-x-box="1"></div><div class="xsheet xw{" full" if full else ""}" {DIALOG}><div class="mp-grabber" aria-hidden="true"></div>{body}</div></div>')


def state(theme, name, body):
    return f'<div class="mp {theme}" style="background:none"><div class="xst xw" data-screen-label="{name}">{body}</div></div>'


def intro(kind):
    links = "".join(f'<a href="#{k}">{t}</a>' for k, t in (("1a", "1a, in steps (picked)"), ("1b", "1b, payment by payment"), ("1c", "1c, slide the rate")))
    links += '<a href="#states">1a’s states</a>' if kind == "Web" else ""
    return (f'<section class="dv-turn" id="t0" data-screen-label="{kind} v4 · XIRR working: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-462</a><span class="dv-tname">How an XIRR is worked out</span></div>'
            '<p class="dv-intro">Arun, Tue 22 Dec 2026: <b>“For investments, I need to see how XIR is being calculated. When I click on a pop-up or some info icon, a pop-up should come up and it should show the calculations both for Android app or mobile app or for desktop app.”</b></p>'
            '<div class="plan"><a class="plan-k" href="#">MA-462</a><span>ARCHITECTURE.md §6, §8.3, §8.4</span><span class="plan-s">1a picked by Arun, 22 Dec 2026. 1b and 1c were not picked and stay as the record.</span><span>The info icon opens and closes each one; Escape and a tap outside close it too.</span>'
            f'<span>Every name, account and figure is made up. The ISA is MA-459’s: 43 payments, solved by the app’s own code at {pct(ISA["r"], 3)}.</span></div><div class="dv-idx">{links}</div></section>')


def option(k, name, lead, cols, notes=""):
    return (f'<section class="dv-turn" id="t{k}"><div class="dv-opt" id="{k}"><div class="dv-olabel"><a class="dv-oid" href="#{k}">{k}</a><span class="dv-oname">{name}</span><span class="dv-keys">MA-462</span></div><p class="dv-lead">{lead}</p><div class="dv-row">'
            + "".join(cols) + f"</div>{notes}</div></section>")


LEAD = {
    "1a": "Says what the rate means in one sentence, then three steps: what went in, how long it was in, the rate that fits. Every payment is one tap below. <b>Best at:</b> an answer at a glance that you can still check. <b>Gives up:</b> the full list is not on show at first.",
    "1b": "Opens straight on the sum: every payment, how much it has grown by, and what it is worth today, by year, down to a total that equals your balance. <b>Best at:</b> checking the figure line by line. <b>Gives up:</b> it covers most of the page, and it is a lot of figures if you only want to know what the rate means.",
    "1c": "A chart you can move. Slide the rate and see what your payments would have come to; where the line meets your balance is the XIRR. <b>Best at:</b> showing why it is this rate and no other. <b>Gives up:</b> it takes some playing with, and it says little about any one payment.",
}
NAMES = {"1a": "In steps, then every payment (picked)", "1b": "Payment by payment", "1c": "Slide the rate"}

wb = [intro("Web")]
wb.append(option("1a", NAMES["1a"], LEAD["1a"], [
    col("f-1a-desktop", "Browser · XIRR working 1a · Desktop", desktop("Browser · XIRR working 1a · Desktop", steps(ISA))),
    col("f-1a-phone", "Browser · XIRR working 1a · Phone 390 · Dark", phone("Browser · XIRR working 1a · Phone 390 · Dark", steps(ISA))),
    col("f-1a-phone-all", "Browser · XIRR working 1a, every payment · Phone 390 · Light", phone("Browser · XIRR working 1a, every payment · Phone 390 · Light", steps(ISA, opened=True), "t-light")),
    col("f-1a-all-desktop", "Browser · XIRR working 1a, all investments · Desktop", all_desktop("Browser · XIRR working 1a, all investments · Desktop"))]))
wb.append(option("1b", NAMES["1b"], LEAD["1b"], [
    col("f-1b-desktop", "Browser · XIRR working 1b · Desktop", desktop_panel("Browser · XIRR working 1b · Desktop", ledger(ISA))),
    col("f-1b-phone", "Browser · XIRR working 1b · Phone 390 · Dark", phone("Browser · XIRR working 1b · Phone 390 · Dark", ledger(ISA), full=True))]))
wb.append(option("1c", NAMES["1c"], LEAD["1c"], [
    col("f-1c-desktop", "Browser · XIRR working 1c · Desktop", desktop("Browser · XIRR working 1c · Desktop", fit(ISA, "d"), 560)),
    col("f-1c-phone", "Browser · XIRR working 1c · Phone 390 · Dark", phone("Browser · XIRR working 1c · Phone 390 · Dark", fit(ISA, "p")))]))
NOTES = ('<div class="bnotes"><p><b>At a loss, under a year.</b> The yearly rate is a bigger loss than the loss itself, and step 2 says why. An estimated payment is named.</p>'
         '<p><b>No dates.</b> The 6% is the household’s default, and it says so; the button opens the chat, for an admin only.</p>'
         '<p><b>Hide amounts</b> covers every pound. Rates, dates, counts and lengths of time stay.</p>'
         '<p><b>All investments.</b> With every account solved and read on one day it is the same three steps over all their payments, each saying whose account it is in. Read on different days there is no one total to check, so it says how they join and sends you to an account. With part of it assumed it shows the two parts and their sum.</p>'
         '<p><b>One scroll.</b> A pop-up taller than the window scrolls as one; the list has no box of its own, and its headings and total stay in view on a desktop.</p>'
         '<p><b>Android</b> opens the web app, so it gets the phone sheet drawn at 390.</p></div>')
wb.append('<section class="dv-turn" id="states"><div class="dv-opt"><div class="dv-olabel"><span class="dv-oid">1a</span><span class="dv-oname">1a’s other states</span></div><div class="dv-row states">' + "".join([
    col("f-loss", "Browser · XIRR working 1a, at a loss, with an estimate · Light", state("t-light", "Browser · XIRR working 1a, at a loss, with an estimate · Light", steps(YOUNG, opened=True))),
    col("f-hide", "Browser · XIRR working 1a, Hide amounts · Dark", state("t-dark", "Browser · XIRR working 1a, Hide amounts · Dark", steps(ISA, hide=True))),
    col("f-default", "Browser · XIRR working 1a, the 6% default · Light", state("t-light", "Browser · XIRR working 1a, the 6% default · Light", default())),
    col("f-all", "Browser · XIRR working 1a, all investments, two accounts on one day · Light", state("t-light", "Browser · XIRR working 1a, all investments, two accounts on one day · Light", steps(BOTH))),
    col("f-member", "Browser · XIRR working 1a, the 6% default, not an admin · Dark", state("t-dark", "Browser · XIRR working 1a, the 6% default, not an admin · Dark", default(False)))]) + f"</div>{NOTES}</div></section>")
END = "\n    </x-dc>\n  </body>\n</html>\n"
(DESIGN / "app-v1" / "Web v4 · XIRR working.dc.html").write_text(shell(web, "Web v4 · XIRR working") + "".join(wb) + END)

ib = [intro("iPhone")]
for k, body, full in (("1a", steps(ISA), False), ("1b", ledger(ISA), True), ("1c", fit(ISA, "i"), False)):
    cols = [col(f"f-{k}", f"iPhone · XIRR working {k} · Light", iphone(f"iPhone · XIRR working {k} · Light", body, full=full))]
    if k == "1a":
        cols.append(col("f-1a-all", "iPhone · XIRR working 1a, every payment · Dark", iphone("iPhone · XIRR working 1a, every payment · Dark", steps(ISA, opened=True), "t-dark")))
    ib.append(option(k, NAMES[k], LEAD[k], cols))
(DESIGN / "ios-v1" / "iPhone v4 · XIRR working.dc.html").write_text(shell(ios, "iPhone v4 · XIRR working") + "".join(ib) + END)

pb = [intro("iPad"), option("1a", NAMES["1a"], "On iPad the pop-up opens beside the figure, as it does in a browser, with the group still in view on the left.", [
    col("f-ipad", "iPad · XIRR working 1a · Light", ipad("iPad · XIRR working 1a · Light", steps(ISA)))])]
(DESIGN / "ios-v1" / "iPad v4 · XIRR working.dc.html").write_text(shell(pad, "iPad v4 · XIRR working") + "".join(pb) + END)

for a in (ISA, YOUNG, BOTH):
    print(a["name"], "rate", pct(a["r"], 3), "in", a["in"], "out", a["out"], "gain", a["gain"], pct(a["gain"] / a["in"]), "avg", span(a["avg"]), "cents", a["cents"], "at 5%", round(a["at"](D("0.05")), 2), "at 15%", round(a["at"](D("0.15")), 2), "at -15%", round(a["at"](D("-0.15")), 2))

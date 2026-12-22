"""MA-463 and MA-464: a record's full history opens over the page it is on, and every figure leads to its file.

Three options on MA-462's frames (the made-up ISA) and MA-450's (the made-up MIS deposit). Run from backend/:
    uv run python ../docs/design/reviews/MA-463/build_boards.py
Every name, account, figure and picture is made up."""

import re
from datetime import date
from decimal import Decimal as D
from itertools import groupby
from pathlib import Path

HERE = Path(__file__).resolve()
B = {"__file__": str(HERE.parents[1] / "MA-462" / "build_boards.py"), "__name__": "ma462"}
exec(Path(B["__file__"]).read_text().split('\nwb = [intro("Web")]')[0], B)  # its frames and helpers; it writes nothing before this line
DESIGN, ISA, svg, X, CHECK, MASK = B["DESIGN"], B["ISA"], B["svg"], B["X"], B["CHECK"], B["MASK"]
gbp, col, option_, steps, div_end, M = B["gbp"], B["col"], B["option"], B["steps"], B["div_end"], B["M"]

BACK = svg('<path d="m15 18-6-6 6-6"></path>')
PIC = svg('<path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2Z"></path><path d="M7 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"></path><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path>')
FULL = svg('<path d="M15 3h6v6"></path><path d="m21 3-7 7"></path><path d="m3 21 7-7"></path><path d="M9 21H3v-6"></path>')
ROWS = [(d, a) for d, a in reversed(ISA["flows"])]
TYPED, EST = date(2026, 12, 1), date(2024, 8, 1)
SENT = "Mon 21 Dec 2026"
HID = ' hidden="hidden"'  # the board runtime drops an attribute with no value
real = [r for r in ROWS if r[0] not in (TYPED, EST)]
SIZES = [9, 8, 8, 8, 8]
assert sum(SIZES) == len(real) == 41
SHOTS, at = [], 0
for n in SIZES:
    SHOTS.append(real[at : at + n])
    at += n
FILE = {d: i for i, s in enumerate(SHOTS) for d, _ in s}
PAID = [date(2025 + (m // 12), m % 12 + 1, 2) for m in range(4, 24)][::-1]
assert len(PAID) == 20 and PAID[0] == date(2026, 12, 2) and PAID[-1] == date(2025, 5, 2)


def short(d):
    return f"{d:%a} {d.day} {d:%b}"


def full(d):
    return f"{short(d)} {d.year}"


def amt(a, hide=False):
    return MASK if hide else f'<span class="nowrap">{gbp(a) if a > 0 else M + gbp(a)}</span>'


# ---------- a file, drawn ----------
def shot(i, lit=None, small=False):
    """A made-up provider's list of payments, as a phone screenshot; `lit` is the payment it was opened from."""
    rows = "".join(f'<div class="ph-r{" on" if d == lit else ""}" data-h-line="{d}"><span class="ph-d">{short(d)}</span><span class="ph-n">{"Payment in" if a > 0 else "Withdrawal"}</span><span class="ph-a">{gbp(a)}</span></div>' for d, a in SHOTS[i])
    return f'<div class="shot" role="img" aria-label="Screenshot {i + 1} of 5: a list of {len(SHOTS[i])} payments"><div class="ph-t"><span>9:4{i + 1}</span><span>Payments</span><span></span></div>{rows}</div>'


def slip(lit=True):
    c = " on" if lit else ""
    line = lambda k, v, on=True: f'<div class="sl-r{c if on else ""}"><span>{k}</span><b>{v}</b></div>'
    return ('<div class="shot slip" role="img" aria-label="The deposit slip"><div class="sl-h">Monthly Income Scheme<small>Certificate of deposit</small></div>'
            + line("Name", "A Example and M Example", False) + line("Amount deposited", "₹3,00,000") + line("Rate of interest", "7.4% a year") + line("Date of opening", "2 Apr 2025") + line("Date of maturity", "2 Apr 2030", False) + "</div>")


def thumb(i):
    return f'<span class="th" aria-hidden="true">{PIC}</span>'


def mark(d):
    if d == TYPED:
        return '<span class="src txt">Typed in</span>'
    if d == EST:
        return '<span class="mp-chip chip-s mp-pause src">Estimate</span>'
    i = FILE[d]
    return f'<button type="button" class="src" data-h-file="{i}" data-h-day="{d}" aria-label="{full(d)}: open screenshot {i + 1} of 5">{thumb(i)}<span class="src-n">{i + 1}</span></button>'


def rows(items, hide=False, marks=True, lit=None):
    out = []
    for d, a in items:
        i = FILE.get(d, "")
        cls = "" if lit is None or i != FILE[lit] else " of on" if d == lit else " of"
        out.append(f'<li class="hr{cls}" data-h-row="{i}" data-h-day="{d}"><span class="hd">{short(d)}</span><span class="hw">{"Paid in" if a > 0 else "Taken out"}</span><span class="ha">{amt(a, hide)}</span>{mark(d) if marks else ""}</li>')
    return "".join(out)


def jump(years):
    return '<div class="yrs" role="group" aria-label="Jump to a year">' + "".join(f'<button type="button" data-h-year="{y}" aria-pressed="{"true" if k == 0 else "false"}">{y}</button>' for k, y in enumerate(years)) + "</div>"


def top(title, sub, extra=""):
    return f'<header class="hh"><div class="hh-t"><h2 class="mp-hl ttl">{title}</h2><p class="mp-foot mp-ink2">{sub}</p></div><button type="button" class="iconbtn rnd" data-x-shut="1" aria-label="Close">{X}</button>{extra}</header>'


SUB = "43 payments · £24,000 in, £1,500 out"
assert sum(a for _, a in ROWS if a > 0) == D(24000), sum(a for _, a in ROWS if a > 0)


def by_year(hide=False, lit=None):
    out = []
    for y, g in groupby(ROWS, lambda r: r[0].year):
        g = list(g)
        ins, outs = sum(a for _, a in g if a > 0), -sum(a for _, a in g if a < 0)
        net = MASK if hide else f"£{ins:,.0f} in" + (f", £{outs:,.0f} out" if outs else "")
        out.append(f'<section data-h-sec="{y}"><h3 class="yh"><span>{y}</span><span class="mp-ink2">{len(g)} payments · {net}</span></h3><ul>{rows(g, hide, lit=lit)}</ul></section>')
    return "".join(out)


# ---------- 1a: one list, the file beside it ----------
def in_out(s):
    """What a picture's payments came to, as the build words it: the money in, then the money out."""
    ins, outs = sum(a for _, a in s if a > 0), -sum(a for _, a in s if a < 0)
    return " and ".join(([f"£{ins:,.0f} in"] if ins else []) + ([f"£{outs:,.0f} out"] if outs else []))


def pane(i, lit, hide=False):
    s = SHOTS[i]
    body = f'<div class="cover">{PIC}<p><b>Amounts are hidden</b></p><p>Turn Hide amounts off to see this picture.</p></div>' if hide else shot(i, lit)
    total = MASK if hide else in_out(s)
    return (f'<div class="fp" data-h-pane="{i}"{"" if lit else HID}><div class="fp-h"><button type="button" class="iconbtn fp-b" data-h-back="1" aria-label="Back to every payment">{BACK}</button><div><h3 class="mp-sub mp-w6">Picture {i + 1} of 5</h3><p class="mp-foot mp-ink2">Sent {SENT}</p></div><button type="button" class="iconbtn" aria-label="Open the screenshot full size">{FULL}</button></div>'
            f'{body}<p class="gave">{CHECK}<span><b>Gave {len(s)} payments,</b> {total}: {short(s[-1][0])} {s[-1][0].year} to {full(s[0][0])}.</span></p></div>')


def list_a(lit=None, hide=False):
    i = FILE[lit] if lit else None
    panes = "".join(pane(k, lit if k == i else None, hide) for k in range(5))
    return (f'<div class="ha-w{" open" if lit else ""}" data-h-list="1"{f" data-h-now={chr(34)}{i}{chr(34)}" if lit else ""}><div class="hl">{top("Every payment", SUB if not hide else "43 payments", jump([2026, 2025, 2024, 2023]))}<div class="hs" tabindex="0" role="region" aria-label="Every payment">{by_year(hide, lit)}</div>'
            f'<p class="hf mp-foot">41 from 5 pictures · 1 typed in · 1 estimate, with no file</p></div><div class="fps">{panes}</div></div>')


def payouts(opened=False):
    secs = []
    for y, g in groupby(PAID, lambda d: d.year):
        g = list(g)
        lis = "".join(f'<li class="hr p"><span class="hd">{short(d)}</span><span class="hw">{"First payout" if d == PAID[-1] else "Payout"}</span><span class="ha"><span class="nowrap">+₹1,850</span></span></li>' for d in g)
        secs.append(f'<section data-h-sec="{y}"><h3 class="yh"><span>{y}</span><span class="mp-ink2">{len(g)} payouts · ₹{1850 * len(g):,}</span></h3><ul>{lis}</ul></section>')
    strip = f'<button type="button" class="from" data-h-file="s">{thumb(0)}<span><b>Worked out from the deposit slip</b><span class="mp-ink2">₹3,00,000 at 7.4% a year, opened Wed 2 Apr 2025</span></span>{svg(chr(60) + "path d=" + chr(34) + "m9 18 6-6-6-6" + chr(34) + "></path>")}</button>'
    p = (f'<div class="fp" data-h-pane="s"{"" if opened else HID}><div class="fp-h"><button type="button" class="iconbtn fp-b" data-h-back="1" aria-label="Back to every payout">{BACK}</button><div><h3 class="mp-sub mp-w6">Deposit slip</h3><p class="mp-foot mp-ink2">Photo · sent Sun 20 Dec 2026</p></div><button type="button" class="iconbtn" aria-label="Open the slip full size">{FULL}</button></div>{slip()}'
         f'<p class="gave">{CHECK}<span><b>Gave the amount, the rate and the opening date.</b> ₹3,00,000 × 7.4% ÷ 12 is ₹1,850 a month.</span></p></div>')
    return (f'<div class="ha-w{" open" if opened else ""}" data-h-list="1"><div class="hl">{top("Every payout", "20 so far · ₹37,000 paid out", jump([2026, 2025]))}{strip}<div class="hs" tabindex="0" role="region" aria-label="Every payout">{"".join(secs)}</div>'
            f'<p class="hf mp-foot">Next payout: Sat 2 Jan 2027</p></div><div class="fps">{p}</div></div>')


# ---------- 1b: the file scrolls with you ----------
def scrolled():
    secs = "".join(f'<section data-h-shot="{i}"><h3 class="yh"><span>Screenshot {i + 1} of 5</span><span class="mp-ink2">{len(s)} payments · £{sum(a for _, a in s):,.0f}</span></h3><ul>{rows(s, marks=False)}</ul></section>' for i, s in enumerate(SHOTS))
    no = [(d, a) for d, a in ROWS if d in (TYPED, EST)]
    secs += f'<section data-h-shot="n"><h3 class="yh"><span>No file</span><span class="mp-ink2">2 payments</span></h3><ul>{rows(no)}</ul></section>'
    pics = "".join(f'<div class="fp" data-h-pane="{i}"{"" if i == 0 else HID}>{shot(i, SHOTS[0][0][0] if i == 0 else None)}</div>' for i in range(5))
    pics += f'<div class="fp" data-h-pane="n" hidden="hidden"><div class="cover">{PIC}<p><b>No file for these two</b></p><p>One was typed in, one is an estimate.</p></div></div>'
    return (f'<div class="hb" data-h-scrolly="1">{top("Every payment", SUB)}<div class="hb-g"><div class="fps">{pics}</div><div class="hs" tabindex="0" role="region" aria-label="Every payment, by file">{secs}</div></div></div>')


# ---------- 1c: the trail ----------
def trail():
    files = "".join(f'<li><button type="button" class="tn"><span class="th" aria-hidden="true">{PIC}</span><span><b>Screenshot {i + 1}</b><span class="mp-ink2">gave {len(s)} payments</span></span></button></li>' for i, s in enumerate(SHOTS))
    return (top("Where this came from", "Stocks and Shares ISA · XIRR")
            + '<ol class="tr"><li class="tc"><h3 class="tk">The figure</h3><div class="tb big"><span class="mp-ink2">XIRR</span><b>9.4% a year</b><span class="mp-ink2">Worked out by MyPaisa from the payments and the balance</span></div></li>'
            + '<li class="tc"><h3 class="tk">Made from</h3><div class="tb on"><b>43 payments</b><span class="mp-ink2">£24,000 in, £1,500 out</span><button type="button" class="mp-link">See every payment</button></div><div class="tb"><b>1 balance</b><span class="mp-ink2">£27,060 on Mon 21 Dec 2026</span></div></li>'
            + f'<li class="tc"><h3 class="tk">Read from</h3><ul class="tf">{files}<li class="tn no"><span class="src txt">Typed in</span><span class="mp-ink2">1 payment, on Tue 1 Dec 2026</span></li><li class="tn no"><span class="mp-chip chip-s mp-pause">Estimate</span><span class="mp-ink2">1 payment, on Thu 1 Aug 2024</span></li></ul></li></ol>')


CSS = """
/* ---------- MA-463, MA-464: a record's history in place, and the file behind each figure ---------- */
.hm{position:absolute;z-index:40;left:50%;transform:translateX(-50%);top:36px;bottom:36px;width:560px;box-sizing:border-box;padding:0;background:var(--mp-surface);--xbg:var(--mp-surface);border-radius:24px;overflow:hidden;box-shadow:0 0 0 1px var(--mp-line),0 18px 60px rgba(20,23,31,.34)}
.hm[hidden]{display:none}.w1440.crop>.bfin{position:relative}.hm.fit{bottom:auto;max-height:calc(100% - 72px)}.hm.wide{width:960px}
.hm:has(.ha-w.open){width:960px}
@media (prefers-reduced-motion:no-preference){.hm{transition:width .32s cubic-bezier(.2,.8,.2,1)}.fp:not([hidden]){animation:fpin .28s cubic-bezier(.2,.8,.2,1)}@keyframes fpin{from{opacity:0;transform:translateX(16px)}}}
.hx{color:var(--mp-ink);font:15px/21px var(--mp-font);font-variant-numeric:tabular-nums;--xbg:var(--mp-surface)}
.hx p,.hx h2,.hx h3,.hx ul,.hx ol{margin:0;padding:0}.hx ul,.hx ol{list-style:none}.hx b{font-weight:650}
.hx button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.hx button:focus-visible,.hx .hs:focus-visible{outline:3px solid var(--mp-focus);outline-offset:2px}.hx .hs:focus-visible{outline-offset:-3px}
.hx .iconbtn{width:44px;height:44px;display:grid;place-items:center;flex:none;border-radius:50%}
.hh{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:4px 12px;padding:16px 14px 12px 24px}.hh .yrs{grid-column:1/-1}
.hh h2{font-size:20px;line-height:26px}.hh-t{padding-top:4px}
.yrs{display:flex;gap:6px;flex-wrap:wrap}.hx .yrs button{min-height:36px;padding:0 13px;border-radius:999px;background:var(--mp-surface-2);font-weight:600;font-size:14px;position:relative}.yrs button::after{content:"";position:absolute;inset:-4px -3px}
.hx .yrs button[aria-pressed="true"]{background:var(--mp-ink);color:var(--xbg)}
.ha-w,.hl{display:flex;min-height:0;min-width:0;height:100%}.hl{flex:1;flex-direction:column}.ha-w .fps{display:none}
.ha-w.open .hl{flex:0 0 520px;border-right:1px solid var(--mp-line)}.ha-w.open .fps{display:block;flex:1;min-width:0;overflow:auto}
.hs{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scroll-behavior:smooth;border-top:1px solid var(--mp-line);-webkit-mask:linear-gradient(#000 calc(100% - 36px),transparent);mask:linear-gradient(#000 calc(100% - 36px),transparent);padding-bottom:28px;position:relative}
@media (prefers-reduced-motion:reduce){.hs{scroll-behavior:auto}}
.hx .yh{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;gap:12px;padding:9px 24px;background:var(--xbg);font:650 14px/20px var(--mp-font);box-shadow:0 1px 0 var(--mp-line)}.yh .mp-ink2{font-weight:400}
.hr{display:grid;grid-template-columns:96px minmax(0,1fr) auto 78px;align-items:center;gap:12px;min-height:48px;padding:0 24px;position:relative}.hr.p{grid-template-columns:96px minmax(0,1fr) auto}
.hr+.hr::before{content:"";position:absolute;left:24px;right:24px;top:0;height:1px;background:var(--mp-line)}
.hw{color:var(--mp-ink-2)}.ha{text-align:right;font-weight:600}
.src{justify-self:end}.hx button.src{display:inline-flex;align-items:center;gap:6px;min-height:44px;min-width:44px;justify-content:flex-end;color:var(--mp-accent);font-weight:600;font-size:14px}
.src.txt{color:var(--mp-ink-2);font-size:13px;white-space:nowrap}
.th{width:26px;height:32px;border-radius:6px;background:var(--mp-surface-2);box-shadow:inset 0 0 0 1px var(--mp-line);display:grid;place-items:center;color:var(--mp-accent);flex:none}.th svg{width:16px;height:16px}
.hr.of{background:var(--mp-surface-2)}.hr.on{background:var(--mp-surface-2);box-shadow:inset 4px 0 0 var(--mp-accent)}
.hx .hf{padding:12px 24px 16px;color:var(--mp-ink-2);border-top:1px solid var(--mp-line)}
.fp{padding:14px 20px 20px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box}.fp[hidden]{display:none}
.fp-h{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px}.fp-b{display:none!important}
.shot{border-radius:16px;overflow:hidden;background:#fff;color:#1b1f27;box-shadow:0 0 0 1px var(--mp-line);font:14px/19px var(--mp-font)}
.ph-t{display:grid;grid-template-columns:1fr auto 1fr;padding:10px 16px;font-weight:650;font-size:13px;background:#f1f2f4}
.ph-r,.sl-r{display:grid;grid-template-columns:86px minmax(0,1fr) auto;gap:8px;padding:11px 16px;border-top:1px solid #e6e8ec;position:relative}.ph-d{color:#5a6070}.ph-a{font-weight:600}
.sl-r{grid-template-columns:minmax(0,1fr) auto}.sl-h{padding:16px;background:#7a1f1f;color:#fff;font-weight:700;font-size:16px}.sl-h small{display:block;font-weight:400;font-size:13px}
.ph-r.on,.sl-r.on{background:#fff3c4;box-shadow:inset 0 0 0 2px #b7791f}
.gave{display:flex;gap:4px;font-size:14px;line-height:20px}.gave .xok{margin-top:2px;flex:none}
.cover{min-height:300px;border-radius:16px;background:var(--mp-surface-2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:20px;color:var(--mp-ink-2)}.cover b{color:var(--mp-ink)}.cover svg{width:28px;height:28px}
.hx button.from{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;margin:0 24px 14px;padding:10px 12px;border-radius:14px;background:var(--mp-surface-2)}.from>span:nth-child(2){display:flex;flex-direction:column}.from .mp-ink2{font-size:14px;line-height:19px}.from .th{background:var(--xbg)}
.hb{display:flex;flex-direction:column;height:100%}.hb-g{flex:1;min-height:0;display:grid;grid-template-columns:400px minmax(0,1fr);border-top:1px solid var(--mp-line)}.hb-g .fps{border-right:1px solid var(--mp-line);background:var(--mp-surface-2);overflow:auto}.hb .hs{border-top:0}.hb .hr{grid-template-columns:96px minmax(0,1fr) auto}.hb [data-h-shot="n"] .hr{grid-template-columns:96px minmax(0,1fr) auto 78px}
.hb .hs{padding-bottom:420px}
.hx .tr{text-align:left;display:grid;grid-template-columns:240px 280px minmax(0,1fr);gap:44px;padding:20px 24px 28px;border-top:1px solid var(--mp-line)}
.tc{text-align:left;position:relative;display:flex;flex-direction:column;gap:12px;min-width:0}.tc+.tc::before{content:"";position:absolute;left:-36px;top:66px;width:28px;height:2px;background:var(--mp-accent)}.tc+.tc::after{content:"";position:absolute;left:-15px;top:62px;border:5px solid transparent;border-left:7px solid var(--mp-accent)}
.hx .tk{font:600 13px/18px var(--mp-font);color:var(--mp-ink-2)}
.tb{text-align:left;align-items:flex-start;display:flex;flex-direction:column;gap:3px;padding:14px;border-radius:16px;background:var(--mp-surface-2);font-size:14px;line-height:19px}.tb b{font-size:17px;line-height:23px}.tb.big b{font-size:26px;line-height:32px}.tb.on{box-shadow:inset 0 0 0 2px var(--mp-accent)}.hx .tb .mp-link{min-height:44px;color:var(--mp-accent);font-weight:600}
.tf{display:flex;flex-direction:column;gap:8px}.hx .tn{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;box-sizing:border-box;padding:8px 12px;border-radius:14px;background:var(--mp-surface-2)}.tn>span:nth-child(2){display:flex;flex-direction:column}.tn .th{background:var(--xbg)}.hx .tn.no{background:none;box-shadow:inset 0 0 0 1px var(--mp-line)}.tn.no .mp-ink2{font-size:14px}
.hx .from.no{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center;margin:0 24px 14px;padding:10px 12px;border-radius:14px;background:var(--mp-surface-2)}.hx .from.no>span:nth-child(2){display:flex;flex-direction:column}
.hm.pad{top:24px;bottom:auto;height:760px}.hm.pad:has(.ha-w.open){width:min(960px,calc(100% - 48px))}.hm.pad .ha-w.open .hl{flex:1 1 0}
.hx .fv{display:grid;grid-template-columns:minmax(0,1fr) 340px;height:100%}.fv-p{background:var(--mp-surface-2);display:grid;place-items:center;padding:24px;overflow:auto}.fv-p .shot{width:360px}.fv-a{padding:16px 20px;display:flex;flex-direction:column;gap:16px;border-left:1px solid var(--mp-line)}.fv-h{display:flex;justify-content:space-between;align-items:center}.gave.bx{padding:12px;border-radius:14px;background:var(--mp-surface-2)}.hx .fv dl{margin:0;display:flex;flex-direction:column;gap:12px}.hx .fv dd{margin:0}
/* on a phone it is a sheet from the bottom, and the file slides over the list */
.xsheet.hx{padding:8px 0 0;display:flex;flex-direction:column;overflow:hidden;--xbg:var(--mp-bg)}.dev .xsheet.hx{padding-top:10px}
.xsheet.hx>.ha-w,.xsheet.hx>.hb,.xsheet.hx>.tr{flex:1;min-height:0;height:auto}
.xsheet .hh{padding:4px 10px 10px 20px}.xsheet .hx .yh,.xsheet.hx .yh{padding:9px 20px}.xsheet .hr{padding:0 20px;grid-template-columns:84px minmax(0,1fr) auto 62px;gap:8px}.xsheet .hr.p,.xsheet .hb .hr{grid-template-columns:84px minmax(0,1fr) auto}.xsheet .hb [data-h-shot="n"] .hr{grid-template-columns:84px minmax(0,1fr) auto 66px}.xsheet .hr+.hr::before{left:20px;right:20px}
.xsheet.hx .hf{padding:10px 20px 24px}.xsheet.hx button.from{margin:0 20px 12px}
.xsheet .ha-w.open .hl{display:none}.xsheet .ha-w.open .fps{overflow:auto}.xsheet .fp-b{display:grid!important}.xsheet .fp-h{grid-template-columns:auto minmax(0,1fr) auto}.xsheet .fp{padding:2px 16px 24px}.xsheet .fp-b{margin-left:-8px}
.xsheet .hb-g{grid-template-columns:minmax(0,1fr);grid-template-rows:300px minmax(0,1fr)}.xsheet .hb-g .fps{border-right:0;border-bottom:1px solid var(--mp-line);overflow:hidden}.xsheet .hb .fp{padding:12px 16px}.xsheet .hb .ph-r{padding:4px 14px;font-size:13px}.xsheet .hb .ph-t{padding:5px 14px}
.xsheet.hx .tr{grid-template-columns:minmax(0,1fr);gap:26px;padding:14px 20px 28px;overflow:auto;align-content:start}.xsheet .tc{gap:8px}.xsheet .tc+.tc::before{left:22px;top:-22px;width:2px;height:14px}.xsheet .tc+.tc::after{left:18px;top:-9px;border:5px solid transparent;border-top:7px solid var(--mp-accent)}
.hst{width:480px;height:640px;border-radius:24px;overflow:hidden;background:var(--mp-surface);box-shadow:0 0 0 1px var(--mp-line),0 18px 48px rgba(20,23,31,.18)}.hst.hst-w{width:960px}
.xt .srcx{display:inline-flex;align-items:center;gap:4px;margin-left:8px;color:var(--mp-accent);font-weight:600;font-size:13px;vertical-align:-6px;background:none;border:0;padding:0;cursor:pointer}.xt .srcx .th{width:20px;height:24px}
"""

JS = """
(function () {
  if (window.hhReady) return; window.hhReady = true;
  function pick(w, k, day) {
    w.classList.toggle('open', k !== null);
    w.querySelectorAll('[data-h-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-h-pane') !== k; });
    w.querySelectorAll('.hr[data-h-row]').forEach(function (r) { var of = k !== null && r.getAttribute('data-h-row') === k; r.classList.toggle('of', of); r.classList.toggle('on', of && r.getAttribute('data-h-day') === day); });
    w.querySelectorAll('[data-h-line]').forEach(function (l) { l.classList.toggle('on', l.getAttribute('data-h-line') === day); });
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t.closest) return;
    var o = t.closest('[data-h-open]'); if (o) { ev.preventDefault(); o.closest('[data-x-root]').querySelectorAll('[data-x-box]').forEach(function (b) { b.hidden = false; }); return; }
    var f = t.closest('[data-h-file]'), b = t.closest('[data-h-back]'), y = t.closest('[data-h-year]'), w = t.closest('[data-h-list]');
    if (f && w) pick(w, f.getAttribute('data-h-file'), f.getAttribute('data-h-day'));
    if (b && w) pick(w, null, null);
    if (y && w) { var s = w.querySelector('[data-h-sec="' + y.getAttribute('data-h-year') + '"]'); w.querySelector('.hs').scrollTop = s.offsetTop; }
  });
  document.addEventListener('scroll', function (ev) {
    var h = ev.target; if (!h.classList || !h.classList.contains('hs')) return;
    var w = h.closest('[data-h-list]'), q = h.closest('[data-h-scrolly]'), now;
    if (w) { h.querySelectorAll('[data-h-sec]').forEach(function (s) { if (s.offsetTop <= h.scrollTop + 20) now = s.getAttribute('data-h-sec'); }); w.querySelectorAll('[data-h-year]').forEach(function (y) { y.setAttribute('aria-pressed', String(y.getAttribute('data-h-year') === now)); }); }
    if (q) { var line = h.scrollTop + 44, row; h.querySelectorAll('.hr').forEach(function (r) { if (!row && r.offsetTop + r.offsetHeight / 2 > line) row = r; }); if (!row) return;
      var k = row.closest('[data-h-shot]').getAttribute('data-h-shot'), d = row.getAttribute('data-h-day');
      q.querySelectorAll('[data-h-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-h-pane') !== k; });
      q.querySelectorAll('[data-h-line],.hr').forEach(function (l) { l.classList.toggle('on', (l.getAttribute('data-h-line') || l.getAttribute('data-h-day')) === d); }); }
  }, true);
  // the board's runtime may draw a frame again, so the scroll to the opened payment is tried until it holds
  var n = 0, wait = setInterval(function () { document.querySelectorAll('[data-h-now] .hr.on').forEach(function (r) { var h = r.closest('.hs'); if (!h.dataset.hSet && h.clientHeight && h.scrollHeight > h.clientHeight) { h.scrollTo({ top: Math.max(0, r.offsetTop - 170), behavior: 'instant' }); if (h.scrollTop > 0) h.dataset.hSet = '1'; } }); if (++n > 60) clearInterval(wait); }, 150);
})();
"""

# ---------- the frames ----------
mis_w = (DESIGN / "app-v1" / "Web v4 · An MIS deposit.dc.html").read_text()
mis_i = (DESIGN / "ios-v1" / "iPhone v4 · An MIS deposit.dc.html").read_text()


def cut(src, fid):
    i = src.index(f'<div class="dv-col" id="{fid}">')
    f = src[i : div_end(src, i)]
    f = f[f.index("</div>") + 6 : -len("</div>")]
    f, n = re.subn(r'(<a class="[^"]*") href="#">((?:<span[^>]*>)?)All 20 payouts in Activity', r'\1 href="#" data-h-open="1">\2All 20 payouts', f)
    assert n == 1, (fid, n)
    return f


def box(body, cls, label):
    grab = '<div class="mp-grabber" aria-hidden="true"></div>' if "xsheet" in cls else ""
    return f'<div class="xscrim" data-x-box="1"></div><div class="{cls} hx" role="dialog" aria-modal="true" aria-label="{label}" data-x-box="1">{grab}{body}</div>'


def over(f, name, body, cls, label, depth):
    """`body` over the page in frame `f`: inside its last `depth` closing divs."""
    f = re.sub(r'data-screen-label="[^"]*"', f'data-x-root="1" data-screen-label="{name}"', f, count=1)
    k = len(f)
    for _ in range(depth):
        k = f.rindex("</div>", 0, k)
    return f[:k] + box(body, cls, label) + f[k:]


def desk(name, body, wide=False, fit=False):
    return over(B["DESK"].replace("bf w1440", "bf w1440 crop", 1), name, body, "hm" + (" wide" if wide else "") + (" fit" if fit else ""), "Every payment", 2)


def mis_desk(name, body):
    return over(cut(mis_w, "f-browser-light").replace("bf w1440", "bf w1440 crop", 1), name, body, "hm", "Every payout", 2)


def phone(name, body, theme="t-dark"):
    f = B["phone"](name, "", theme, True)
    i = f.index('<div class="xscrim"')
    return f[:i] + box(body, "xsheet full", "Every payment") + "</div></div>"


def iphone(name, body, theme="t-light"):
    f = B["iphone"](name, "", theme, True)
    i = f.index('<div class="xscrim"')
    return f[:i] + box(body, "xsheet full", "Every payment") + "</div>"


def mis_iphone(name, body):
    return over(cut(mis_i, "f-iphone-light").replace(" fb-tall", "", 1), name, body, "xsheet full", "Every payout", 1)


def ipad(name, body):
    f = B["ipad"](name, "")
    i = f.index('<div class="xpop xw ipad"')
    return over(f[:i] + f[div_end(f, i):], name, body, "hm pad", "Every payment", 1)


def emis():
    """A loan's instalments: worked out from its terms, so no row has a file of its own."""
    days = [date(2025 + m // 12, m % 12 + 1, 5) for m in range(0, 23)][::-1]
    secs = []
    for y, g in groupby(days, lambda d: d.year):
        g = list(g)
        lis = "".join(f'<li class="hr p"><span class="hd">{short(d)}</span><span class="hw">EMI</span><span class="ha"><span class="nowrap">₹39,390</span></span></li>' for d in g)
        secs.append(f'<section data-h-sec="{y}"><h3 class="yh"><span>{y}</span><span class="mp-ink2">{"₹4,33,290" if len(g) == 11 else "₹4,72,680"} paid</span></h3><ul>{lis}</ul></section>')
    strip = f'<div class="from no"><span class="th" aria-hidden="true">{PIC}</span><span><b>Worked out from the loan’s terms</b><span class="mp-ink2">₹40,00,000 at 8.5% over 15 years</span></span></div>'
    return (f'<div class="ha-w" data-h-list="1"><div class="hl">{top("Every EMI", "136 EMIs: ₹53,57,040", jump([2026, 2025, 2024, 2023, 2022]))}{strip}<div class="hs" tabindex="0" role="region" aria-label="Every EMI">{"".join(secs)}</div></div></div>')


def opened(i=2):
    """The viewer (MA-148's A) opened from Files: the whole picture, and what it gave the record."""
    s = SHOTS[i]
    fact = lambda k, v: f'<div><dt class="mp-foot mp-ink2">{k}</dt><dd>{v}</dd></div>'
    return (f'<div class="fv"><div class="fv-p">{shot(i)}</div><div class="fv-a"><div class="fv-h"><h2 class="mp-hl">About this photo</h2><button type="button" class="iconbtn rnd" aria-label="Close">{X}</button></div>'
            f'<div class="gave bx">{CHECK}<span><b>Gave {len(s)} payments,</b> {in_out(s)}: {full(s[-1][0])} to {full(s[0][0])}</span></div>'
            f'<dl>{fact("Sent by", "Akash")}{fact("Kept", SENT)}{fact("With", "Stocks and Shares ISA")}</dl></div></div>')


def xirr_marks():
    """The XIRR pop-up MA-462 built, with the same mark on each payment."""
    s = steps(ISA, opened=True)
    for d, i in FILE.items():
        s = s.replace(f'<span class="nowrap">{B["day"](d)}</span>', f'<span class="nowrap">{B["day"](d)}</span><button type="button" class="srcx" aria-label="Open screenshot {i + 1} of 5">{thumb(i)}{i + 1}</button>', 1)
    return s


ASK = [
    "I need a way for you to tag that calculation or the amount with the screenshot that I have shared. So there is kind of a lineage, data lineage.",
    "Showing this in activities is not working good. I need this to be shown inside the context of that particular area … on a pop-up like thing with proper scroll effects.",
]
NAMES = {"1a": "One list, the file beside it (recommended)", "1b": "The file scrolls with you", "1c": "The trail"}
LEAD = {
    "1a": "Opens over the page. One list, newest first, with its year held at the top as you scroll and a jump to any year. A payment read from a picture carries a small numbered mark; tap it and the picture opens beside the list with that line lit, and every payment the picture gave is tinted. <b>Best at:</b> an ordinary look back that turns into a check in one tap. <b>Gives up:</b> the picture is not on show until you ask.",
    "1b": "The list is grouped by the file it came from, and the picture stays put while you scroll: the line you have reached lights up on it. <b>Best at:</b> checking everything against its picture. <b>Gives up:</b> it takes twice the room, half of a phone’s screen, and does little for payouts worked out from one slip.",
    "1c": "Starts from a figure and goes back: the figure, what it was made from, and the files those were read from. <b>Best at:</b> explaining a calculation such as an XIRR or a total. <b>Gives up:</b> the list you asked for is a tap further in.",
}


def opt(k, cols, notes=""):
    return option_(k, NAMES[k], LEAD[k], cols, notes).replace("MA-462", "MA-463, MA-464")


def intro(kind):
    links = "".join(f'<a href="#{k}">{k}</a>' for k in (NAMES if kind != "iPad" else ["1a"])) + ('<a href="#states">1a’s states</a>' if kind == "Web" else "")
    return (f'<section class="dv-turn" id="t0" data-screen-label="{kind} v4 · History and files: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-463, MA-464</a><span class="dv-tname">A record’s history in place, and the file behind each figure</span></div>'
            f'<p class="dv-intro">Arun, Tue 22 Dec 2026: <b>“{ASK[0]}”</b> And: <b>“{ASK[1]}”</b></p><div class="plan"><a class="plan-k" href="#">MA-463</a><span>ARCHITECTURE.md §4.6, §8.3, §8.4</span><span class="plan-s">Picked: 1a, One list (Arun, 22 Dec 2026).</span><span>Every name, account, figure and picture is made up. Scroll the lists, tap a mark, close and open again.</span></div><div class="dv-idx">{links}</div></section>')


END = "\n    </x-dc>\n  </body>\n</html>\n"


def shell(src, title):
    h = B["shell"](src, title)
    i = h.rindex("</style>")
    h = h[:i] + CSS + h[i:]
    j = h.rindex("</script>")
    return h[:j] + JS + h[j:]


L = "Browser · History and files"
LIT = date(2025, 9, 1)
hst = lambda theme, name, body, cls="": f'<div class="mp {theme}" style="background:none"><div class="hst hx {cls}" data-screen-label="{name}">{body}</div></div>'
web = [intro("Web"),
       opt("1a", [col("f-1a-desktop", f"{L} 1a · Desktop", desk(f"{L} 1a · Desktop", list_a(LIT))),
                  col("f-1a-deposit", f"{L} 1a, a deposit’s payouts · Desktop", mis_desk(f"{L} 1a, a deposit’s payouts · Desktop", payouts())),
                  col("f-1a-phone", f"{L} 1a · Phone 390 · Dark", phone(f"{L} 1a · Phone 390 · Dark", list_a())),
                  col("f-1a-phone-file", f"{L} 1a, the file · Phone 390 · Light", phone(f"{L} 1a, the file · Phone 390 · Light", list_a(LIT), "t-light"))]),
       opt("1b", [col("f-1b-desktop", f"{L} 1b · Desktop", desk(f"{L} 1b · Desktop", scrolled(), True)),
                  col("f-1b-phone", f"{L} 1b · Phone 390 · Dark", phone(f"{L} 1b · Phone 390 · Dark", scrolled()))]),
       opt("1c", [col("f-1c-desktop", f"{L} 1c · Desktop", desk(f"{L} 1c · Desktop", trail(), True, True)),
                  col("f-1c-phone", f"{L} 1c · Phone 390 · Dark", phone(f"{L} 1c · Phone 390 · Dark", trail()))]),
       '<section class="dv-turn" id="states"><div class="dv-opt"><div class="dv-olabel"><span class="dv-oid">1a</span><span class="dv-oname">1a’s other states</span></div><div class="dv-row states">'
       + col("f-xirr", f"{L} 1a, inside the XIRR pop-up · Light", B["state"]("t-light", f"{L} 1a, inside the XIRR pop-up · Light", xirr_marks()))
       + col("f-hide", f"{L} 1a, Hide amounts · Dark", hst("t-dark", f"{L} 1a, Hide amounts · Dark", list_a(LIT, True), "hst-w"))
       + col("f-emis", f"{L} 1a, a loan’s instalments · Light", hst("t-light", f"{L} 1a, a loan’s instalments · Light", emis()))
       + col("f-opened", f"{L} 1a, a file opened from Files · Light", hst("t-light", f"{L} 1a, a file opened from Files · Light", opened(), "hst-w"))
       + '</div><div class="bnotes"><p><b>A calculation</b> such as an XIRR leads to its payments, each with the same mark, so it can be followed down to the pictures.</p><p><b>Worked out:</b> payouts that come from a deposit’s terms name the slip the terms were read from.</p><p><b>No file:</b> a typed figure and an estimate say so.</p><p><b>Hide amounts</b> covers the amounts and the picture.</p></div></div></section>']
(DESIGN / "app-v1" / "Web v4 · History and files.dc.html").write_text(shell(B["web"], "Web v4 · History and files") + "".join(web) + END)
P = "iPhone · History and files"
ios = [intro("iPhone"),
       opt("1a", [col("f-1a", f"{P} 1a · Light", iphone(f"{P} 1a · Light", list_a())),
                  col("f-1a-file", f"{P} 1a, the file · Dark", iphone(f"{P} 1a, the file · Dark", list_a(LIT), "t-dark")),
                  col("f-1a-deposit", f"{P} 1a, a deposit’s payouts · Light", mis_iphone(f"{P} 1a, a deposit’s payouts · Light", payouts()))]),
       opt("1b", [col("f-1b", f"{P} 1b · Light", iphone(f"{P} 1b · Light", scrolled()))]),
       opt("1c", [col("f-1c", f"{P} 1c · Light", iphone(f"{P} 1c · Light", trail()))])]
(DESIGN / "ios-v1" / "iPhone v4 · History and files.dc.html").write_text(shell(B["ios"], "iPhone v4 · History and files") + "".join(ios) + END)
Q = "iPad · History and files"
pad = [intro("iPad"),
       opt("1a", [col("f-1a", f"{Q} 1a · Light", ipad(f"{Q} 1a · Light", list_a())),
                  col("f-1a-file", f"{Q} 1a, the file · Light", ipad(f"{Q} 1a, the file · Light", list_a(LIT)))])]
(DESIGN / "ios-v1" / "iPad v4 · History and files.dc.html").write_text(shell(B["pad"], "iPad v4 · History and files") + "".join(pad) + END)

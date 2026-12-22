"""MA-467: draws three ways the XIRR pop-up can show its formula with an example worked out, and the pop-up standing clear
of the page (built with MA-468). It starts from MA-462's boards and its made-up accounts, solved by the app's own code.

Run from backend/:
    uv run python ../docs/design/reviews/MA-467/build_boards.py
Every name, account and figure is made up."""

from pathlib import Path

HERE = Path(__file__).resolve()
SOURCE = HERE.parents[1] / "MA-462" / "build_boards.py"
text = SOURCE.read_text()
g = {"__file__": str(SOURCE), "__name__": "ma462"}
exec(compile(text[: text.index('wb = [intro("Web")]')], str(SOURCE), "exec"), g)  # its parts and accounts, not its files
D, M, TODAY, ISA, YOUNG = g["D"], g["M"], g["TODAY"], g["ISA"], g["YOUNG"]
CHECK, CHEV, MASK, FOOT = g["CHECK"], g["CHEV"], g["MASK"], g["FOOT"]
day, span, pct, gbp, money, said = g["day"], g["span"], g["pct"], g["gbp"], g["money"], g["said"]
head, meaning, why, tries, table, cents, col, state = (g[n] for n in "head meaning why tries table cents col state".split())
desktop, phone, iphone, shell, DESIGN = g["desktop"], g["phone"], g["iphone"], g["shell"], g["DESIGN"]
IN = g["svg"]('<path d="M12 17V3"></path><path d="m6 11 6 6 6-6"></path><path d="M19 21H5"></path>')
OUT = g["svg"]('<path d="m18 9-6-6-6 6"></path><path d="M12 3v14"></path><path d="M5 21h14"></path>')


def shown(acc, row):
    """The fewest digits at which each line of the example, worked on a calculator from the line before, comes to the
    next as it is written: the rate, the years and the growth. So nobody checking it is a pound out."""
    d, a, y, f, w = row
    for p in range(2, 7):
        base, yrs = round(1 + acc["r"], p + 2), round(y, p)
        for q in range(3, 7):
            grow = round(base ** yrs, q)
            if grow == round(f, q) and round(a * grow) == round(w):
                return tuple(D(f"{n.normalize():f}") for n in (base, yrs, grow))
    raise AssertionError(row)


def picks(acc):
    """The payments the example can be worked on: the first, the largest, one withdrawn, the newest."""
    rows = acc["rows"]
    found = [("First", rows[0]), ("Withdrawn", next((r for r in rows if r[1] < 0), None)), ("Newest", rows[-1])]
    return [(n, r) for n, r in found if r]


FORMULA = '<p class="fx" role="math" aria-label="Worth today equals the payment times one plus the rate, to the power of the years it was in"><span>Worth today</span><i>=</i><span class="fa">payment</span><i>×</i><span>(1 + <b class="fr">rate</b>)<sup class="fy">years in</sup></span></p>'


def one(acc, row, hide=False):
    d, a, y, f, w = row
    base, yrs, grow = shown(acc, row)
    days = (TODAY - d).days
    size, up = abs(a), abs(w) >= abs(a)
    diff = abs(abs(w) - size)
    top = max(size, abs(w))
    kept = float(min(size, abs(w)) / top * 100)
    way = "in" if a > 0 else "out"
    tail = "" if hide else (f'<div class="gw" aria-hidden="true"><i class="way-{way}" style="width:{kept:.1f}%"></i><i class="{"up" if up else "dn"}" style="width:{100 - kept:.1f}%"></i></div>'
                           f'<p class="gwl"><span class="way-{way}">{"Paid in" if a > 0 else "Withdrawn"} {gbp(size, False)}</span><span class="{"mp-up" if up else "mp-dn"}">{"▲" if up else "▼"} {gbp(diff, False)} {"of growth" if up else "lost"}</span></p>')
    return (f'<dl class="ex"><div><dt><span class="wm way-{way}">{IN if a > 0 else OUT}</span>{"Payment" if a > 0 else "Withdrawn"}</dt><dd><b>{money(size, hide, False)}</b><span>on {day(d)}</span></dd></div>'
            f'<div><dt>Years in</dt><dd><b class="fy">{yrs}</b><span>{days:,} days ÷ 365.25</span></dd></div>'
            f'<div><dt>Growth</dt><dd><b>× {grow}</b><span>(1 {"+" if acc["r"] >= 0 else M} <em class="fr">{abs(base - 1)}</em>)<sup class="fy">{yrs}</sup></span></dd></div>'
            f'<div class="ans"><dt>Worth today</dt><dd><b>{money(abs(w), hide, False)}</b><span>{money(size, hide, False)} × {grow}</span></dd></div></dl>{tail}'
            + ("" if a > 0 else '<p class="mp-foot mp-ink2">Money withdrawn grows the same way, then comes off the total.</p>'))


def example(acc, uid, hide=False):
    ps = picks(acc)
    tabs = "".join(f'<button type="button" class="mp-seg-i{" on" if i == 0 else ""}" data-ex-tab="{i}" aria-pressed="{"true" if i == 0 else "false"}">{n}</button>' for i, (n, _) in enumerate(ps))
    boxes = "".join(f'<div data-ex-box="{i}"{"" if i == 0 else ' class="off"'}>{one(acc, r, hide)}</div>' for i, (_, r) in enumerate(ps))
    return f'<div class="exw" data-ex="{uid}"><div class="mp-seg exs" role="group" aria-label="Which payment">{tabs}</div>{boxes}</div>'


def tail(acc, hide, opened=False):
    n = len(acc["flows"])
    return (f'<details class="xall"{" open" if opened else ""}><summary>{CHEV}<span>Check it: all {n} payments</span></summary><div class="xscroll">{table(acc, hide)}</div></details>'
            f'<p class="mp-foot mp-ink2 pp">{FOOT}{cents(acc)}</p>')


def went(acc, hide):
    ins, outs = sum(a > 0 for _, a in acc["flows"]), sum(a < 0 for _, a in acc["flows"])
    times = "" if not outs else f' <b>{said(acc["out"], hide)}</b> withdrawn, {"once" if outs == 1 else "twice" if outs == 2 else f"{outs} times"}.'
    return f'<b>{said(acc["in"], hide)}</b> in, over {ins} payments.{times}'


def a(acc, uid, hide=False):
    n = len(acc["flows"])
    return (f'<div class="xin{"" if acc["r"] >= 0 else " loss"}">' + head(f'XIRR: how {pct(acc["r"])} a year is worked out') + meaning(acc, hide)
            + f'<ol class="xsteps"><li><h3>The formula</h3><p>Each payment grows by the rate for every year it was in.</p>{FORMULA}</li>'
            + f'<li><h3>Worked out on one of yours</h3>{example(acc, uid, hide)}</li>'
            + f'<li><h3>The same for all {n}, added up</h3><p>{went(acc, hide)} The XIRR is the one rate at which they come to your balance. The engine tries rates until they do.</p>{tries(acc, hide)}</li>'
            + f'<li><h3>Why it is not the plain {"gain" if acc["gain"] >= 0 else "loss"}</h3><p>{why(acc)}</p></li></ol>' + tail(acc, hide) + "</div>")


def b(acc, uid, hide=False):
    n = len(acc["flows"])
    small = (("£1,000", "a year ago", "1", "1.10", "£1,100", 100), ("£1,000", "6 months ago", "0.5", "1.0488", "£1,049", 95.4))
    rows = "".join(f'<div class="sm"><div class="sm-t"><b>{p}</b><span>{w}</span></div><div class="gw"><i class="way-in" style="width:{100 / float(m) * k / 100:.1f}%"></i><i class="up" style="width:{k - 100 / float(m) * k / 100:.1f}%"></i></div><div class="sm-t e"><b>{v}</b><span>× {m}</span></div></div>' for p, w, _, m, v, k in small)
    return (head(f'XIRR: how {pct(acc["r"])} a year is worked out') + meaning(acc, hide)
            + f'<section class="mk"><div class="mk-h"><h3>A small example first</h3><span class="mp-chip chip-s mp-neutral">Made-up figures</span></div><p>You put in £1,000 a year ago and £1,000 six months ago. Today you hold <b>£2,149</b>. What yearly rate does that?</p>{FORMULA}<p>Try <b class="fr">10%</b>:</p>{rows}'
              f'<p class="sum"><span>£1,100 + £1,049</span><b>= £2,149</b>{CHECK}</p><p>It matches, so the XIRR is <b>10%</b>. The plain gain is only 7.4%, because half the money was in for half the time.</p></section>'
            + f'<ol class="xsteps"><li><h3>Yours is the same, with {n} payments</h3><p>{went(acc, hide)}</p></li><li><h3>The one rate that fits</h3><p>The engine tries rates until they all come to today’s balance.</p>{tries(acc, hide)}</li>'
            + f'<li><h3>Why it is not the plain {"gain" if acc["gain"] >= 0 else "loss"}</h3><p>{why(acc)}</p></li></ol>' + tail(acc, hide))


def c(acc, uid, hide=False):
    rows = []
    for i, r in enumerate(acc["rows"]):
        d, amt, y, f, w = r
        base, yrs, grow = shown(acc, r)
        way = "in" if amt > 0 else "out"
        sign = "" if amt > 0 else M
        vals = "|".join((gbp(amt, False), f"{yrs}", f"{abs(base - 1)}", f"{grow}", gbp(w, False), day(d), way))
        rows.append(f'<li><button type="button" class="tr{" on" if i == 0 else ""}" data-fill="{vals}" aria-pressed="{"true" if i == 0 else "false"}"><span class="wm way-{way}">{IN if amt > 0 else OUT}</span><span class="d">{day(d)}<small>in for {span(y)}</small></span><span class="p way-{way}">{sign}{gbp(amt, False)}</span><span class="w">{sign}{gbp(w, False)}</span></button></li>')
    d, amt, y, f, w = acc["rows"][0]
    base, yrs, grow = shown(acc, acc["rows"][0])
    op = "+" if acc["r"] >= 0 else M
    return (head(f'XIRR: how {pct(acc["r"])} a year is worked out') + meaning(acc, hide)
            + f'<div class="fill" data-fillbox="1" aria-live="polite"><p class="fill-d" data-f="day">{day(d)}</p><p class="fx big"><span class="fa" data-f="paid">{gbp(amt, False)}</span><i>×</i><span>(1 {op} <b class="fr" data-f="rate">{abs(base - 1)}</b>)<sup class="fy" data-f="yrs">{yrs}</sup></span><i>=</i><b data-f="worth">{gbp(w, False)}</b></p>'
              f'<p class="fill-k"><span><i class="k fa"></i>payment</span><span><i class="k fr"></i>yearly rate</span><span><i class="k fy"></i>years in</span></p></div>'
            + f'<p class="mp-foot mp-ink2">Tap any payment to see its own sum. Together they come to your balance, and only {pct(acc["r"])} does that.</p>'
            + f'<ul class="trs"><li class="trh"><span></span><span>Date</span><span class="p">Paid</span><span class="w">Worth today</span></li>{"".join(rows)}</ul>'
            + f'<p class="sum t"><span>Together</span><b>{money(acc["bal"], hide, False)}</b>{CHECK}</p><p class="mp-foot mp-ink2 pp">{FOOT}{cents(acc)}</p>')


CSS = """
/* ---------- MA-467: the formula, worked out ---------- */
.xpop,.xst{--xbg:var(--mp-raised);background:var(--mp-raised);box-shadow:0 0 0 1px var(--mp-raised-line),var(--mp-shadow-raised)}
.xpop{max-height:660px;overflow:auto;overscroll-behavior:contain}.xst{width:520px}
.xw{--way-in:var(--mp-chart-2);--way-out:var(--mp-chart-4);--down:#B5123F}.t-dark .xw,.t-dark.xw{--down:#FF9AAE}
.xsteps>li::before,.xnote,.xr .bar,.xr.fit,.xeq{background:var(--mp-bg);box-shadow:inset 0 0 0 1px var(--mp-sunk-line)}.xr.fit .bar{background:none;box-shadow:none}
.xsheet .xsteps>li::before,.xsheet .xr .bar,.xsheet .xr.fit{background:var(--mp-surface)}.xsheet .xr.fit .bar{background:none}
.xin{display:flex;flex-direction:column;gap:14px;min-width:0}
.way-in{color:var(--way-in)}.way-out{color:var(--way-out)}.mp-dn{color:var(--down)}
.xw .fa,.xw p .fa{color:var(--mp-chart-2)}.xw .fr,.xw p .fr{color:var(--mp-up)}.xw .loss .fr,.xw .loss p .fr{color:var(--down)}.xw .fy{color:var(--mp-ink)}
.fx{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 9px;padding:13px 14px;border-radius:12px;background:var(--mp-bg);box-shadow:inset 0 0 0 1px var(--mp-sunk-line);font:600 17px/26px var(--mp-font);color:var(--mp-ink)!important;margin-top:6px!important;font-variant-numeric:tabular-nums}
.xsheet .fx,.xsheet .ex,.xsheet .mk .fx{background:var(--mp-surface);box-shadow:inset 0 0 0 1px var(--mp-line)}
.fx i{font-style:normal;color:var(--mp-ink-2)}.fx sup,.ex sup{font-size:.74em;line-height:0;vertical-align:.55em;margin-left:2px;font-weight:650}
.fx.big{font-size:21px;line-height:32px;padding:0;background:none;box-shadow:none;margin:0!important}.xsheet .fx.big{background:none;box-shadow:none}
.exw{display:flex;flex-direction:column;gap:10px;margin-top:6px}.exs{align-self:stretch}.exs .mp-seg-i{min-height:40px}
.exw [data-ex-box]{display:flex;flex-direction:column;gap:10px}.exw .off{display:none}
.ex{margin:0;border-radius:12px;background:var(--mp-bg);box-shadow:inset 0 0 0 1px var(--mp-sunk-line);padding:4px 14px;font-variant-numeric:tabular-nums}
.ex>div{display:grid;grid-template-columns:118px minmax(0,1fr);align-items:center;min-height:44px;gap:10px}.ex>div+div{border-top:1px solid var(--mp-line)}
.ex dt{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--mp-ink-2)}.ex dd{margin:0;display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:0 12px;color:var(--mp-ink)}.ex dd b{font-size:16px}.ex dd>span{font-size:14px;color:var(--mp-ink-2)}.ex em{font-style:normal;font-weight:650}
.ex .ans dt,.ex .ans b{color:var(--mp-ink);font-weight:700}
.wm{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:7px;background:color-mix(in srgb,currentColor 14%,transparent);flex:none}.wm .lc{width:14px;height:14px}
.gw{display:flex;height:14px;gap:2px}.gw i{display:block;height:100%;border-radius:4px;min-width:3px}.gw .way-in{background:var(--way-in)}.gw .way-out{background:var(--way-out)}.gw .up{background:var(--mp-up)}.gw .dn{background:var(--down)}
.gwl{display:flex;justify-content:space-between;gap:12px;font-size:13px;line-height:18px;font-weight:600}.xsteps .gwl{font-size:13px}
@media (prefers-reduced-motion:no-preference){.gw i{animation:gwx .5s cubic-bezier(.2,.8,.2,1) both;transform-origin:0 50%}@keyframes gwx{from{transform:scaleX(0)}}}
.mk{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:16px;background:var(--mp-bg);box-shadow:inset 0 0 0 1px var(--mp-sunk-line)}.mk h3{margin:0;font:650 15px/22px var(--mp-font)}.mk-h{display:flex;justify-content:space-between;align-items:center;gap:8px}.mk .fx{background:var(--mp-raised);margin:0!important}.xsheet .mk{background:var(--mp-surface)}.xsheet .mk .fx{background:var(--mp-bg)}
.sm{display:grid;grid-template-columns:104px minmax(0,1fr) 74px;align-items:center;gap:12px}.sm-t{display:flex;flex-direction:column;font-size:14px;line-height:18px}.sm-t span{color:var(--mp-ink-2);font-size:13px}.sm-t.e{text-align:right}
.sum{display:flex;align-items:center;justify-content:flex-end;gap:8px;font-variant-numeric:tabular-nums;border-top:1px solid var(--mp-line);padding-top:8px}.sum.t{justify-content:flex-start;font-weight:650;border-top-color:var(--mp-ink-3)}.sum.t span{flex:1}
.fill{position:sticky;top:-12px;z-index:3;display:flex;flex-direction:column;gap:4px;padding:12px 16px;border-radius:14px;background:var(--mp-bg);box-shadow:inset 0 0 0 1px var(--mp-sunk-line),0 8px 12px -8px var(--xbg)}.xsheet .fill{background:var(--mp-surface);top:-8px}
.fill-d{font-size:13px;color:var(--mp-ink-2)}.fill-k{display:flex;gap:6px 16px;flex-wrap:wrap;font-size:13px;color:var(--mp-ink-2)}.fill-k .k{display:inline-block;width:9px;height:9px;border-radius:3px;background:currentColor;margin-right:6px}
.trs{list-style:none;margin:0;padding:0}.trh,.tr{display:grid;grid-template-columns:24px minmax(0,1fr) 74px 92px;gap:10px;align-items:center;text-align:left}.trh{font:600 12px/16px var(--mp-font);color:var(--mp-ink-2);padding:0 10px 6px}
.tr{box-sizing:border-box;width:100%;min-height:50px;padding:4px 10px;border:0;border-radius:10px;background:none;color:var(--mp-ink);font:15px/20px var(--mp-font);font-variant-numeric:tabular-nums;cursor:pointer}.tr small{display:block;font-size:13px;line-height:17px;color:var(--mp-ink-2)}.trs .p,.trs .w{text-align:right}.tr .p,.tr .w{font-weight:600}
.trs li+li .tr{box-shadow:0 -1px 0 var(--mp-line)}.trs .tr.on{background:var(--mp-bg);box-shadow:inset 0 0 0 2px var(--mp-accent)}.xsheet .trs .tr.on{background:var(--mp-surface)}
.tr:hover{background:var(--mp-bg)}.tr:focus-visible{outline:3px solid var(--mp-focus);outline-offset:-3px}
.xsheet .ex>div{grid-template-columns:104px minmax(0,1fr)}.xsheet .sm{grid-template-columns:92px minmax(0,1fr) 66px}
.tr .d{white-space:nowrap}.xsheet .trh,.xsheet .tr{grid-template-columns:22px minmax(0,1fr) 56px 76px;gap:8px;padding-left:8px;padding-right:8px}
.xsheet .xsteps>li{padding-left:34px}
"""

JS = """
(function () {
  if (window.fxReady) return; window.fxReady = true;
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest) return;
    var tab = ev.target.closest('[data-ex-tab]'), row = ev.target.closest('[data-fill]');
    if (tab) {
      var box = tab.closest('[data-ex]'), i = tab.getAttribute('data-ex-tab');
      box.querySelectorAll('[data-ex-tab]').forEach(function (t) { var on = t === tab; t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); });
      box.querySelectorAll('[data-ex-box]').forEach(function (b) { b.classList.toggle('off', b.getAttribute('data-ex-box') !== i); });
    }
    if (row) {
      var root = row.closest('.xw'), v = row.getAttribute('data-fill').split('|');
      root.querySelectorAll('[data-fill]').forEach(function (t) { var on = t === row; t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); });
      ['paid', 'yrs', 'rate', 'grow', 'worth', 'day'].forEach(function (k, n) { var e = root.querySelector('[data-f="' + k + '"]'); if (e) e.textContent = (k === 'day' && v[6] === 'out' ? 'Withdrawn ' : '') + v[n]; });
    }
  });
})();
"""


def page(src, title):
    h = shell(src, title)
    i = h.rindex("</style>")
    h = h[:i] + CSS + h[i:]
    j = h.rindex("</helmet>")
    h = h[:j] + "<script>" + JS + "</script>" + h[j:]
    return h


NAMES = {"1a": "On one of your own payments (recommended)", "1b": "A small made-up example first", "1c": "Tap any payment to see its sum"}
LEAD = {
    "1a": "The formula, then one of your own payments put through it line by line, then the same for every payment until they come to your balance. Switch between your first payment, one you withdrew and your newest. <b>Best at:</b> the example is your money, so it explains the figure and proves it. <b>Gives up:</b> the numbers are not round.",
    "1b": "Two round payments and a round rate, worked through before yours. <b>Best at:</b> the easiest to follow the first time. <b>Gives up:</b> it is not your money, and once you know it you scroll past it every time.",
    "1c": "The formula stays at the top and fills in with whichever payment you tap. <b>Best at:</b> checking any payment you like. <b>Gives up:</b> it does nothing until you tap, and says less about why the rate is what it is.",
}


def intro(kind):
    links = "".join(f'<a href="#{k}">{k}, {NAMES[k][0].lower() + NAMES[k][1:]}</a>' for k in NAMES)
    return (f'<section class="dv-turn" id="t0" data-screen-label="{kind} v5 · XIRR formula: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-467</a><span class="dv-tname">The XIRR formula, with an example worked out</span></div>'
            '<p class="dv-intro">Arun, Tue 22 Dec 2026: <b>“I need the formula to be shown with an example worked out somehow so that the users are aware what is happening.”</b></p>'
            '<div class="plan"><a class="plan-k" href="#">MA-467</a><span>ARCHITECTURE.md §6, §8.3, §8.4</span><span class="plan-s">Waiting for Arun’s pick.</span>'
            f'<span>Every name, account and figure is made up; the rates are solved by the app’s own code.</span></div><div class="dv-idx">{links}</div></section>')


def option(k, cols):
    return (f'<section class="dv-turn" id="t{k}"><div class="dv-opt" id="{k}"><div class="dv-olabel"><a class="dv-oid" href="#{k}">{k}</a><span class="dv-oname">{NAMES[k]}</span><span class="dv-keys">MA-467</span></div><p class="dv-lead">{LEAD[k]}</p><div class="dv-row">' + "".join(cols) + "</div></div></section>")


def now(html):
    """The page behind says what it says since MA-468."""
    return html.replace("Taken out", "Withdrawn").replace("taken out", "withdrawn").replace("Paid in</span>", "Invested</span>")


END = "\n    </x-dc>\n  </body>\n</html>\n"
web, ios = [intro("Web")], [intro("iPhone")]
for k, draw in (("1a", a), ("1b", b), ("1c", c)):
    n = f"Browser · XIRR formula {k} · Desktop", f"Browser · XIRR formula {k} · Phone 390 · Dark", f"iPhone · XIRR formula {k} · Light"
    cols = [col(f"f-{k}-desktop", n[0], desktop(n[0], draw(ISA, "d"))), col(f"f-{k}-phone", n[1], phone(n[1], draw(ISA, "p")))]
    if k == "1a":
        for fid, theme, name, body in (("f-loss", "t-light", "Browser · XIRR formula 1a, at a loss · Light", a(YOUNG, "l")), ("f-hide", "t-dark", "Browser · XIRR formula 1a, Hide amounts · Dark", a(ISA, "h", hide=True))):
            cols.append(col(fid, name, state(theme, name, body)))
    web.append(option(k, cols))
    ios.append(option(k, [col(f"f-{k}", n[2], iphone(n[2], draw(ISA, "i")))]))
(DESIGN / "app-v1" / "Web v5 · XIRR formula.dc.html").write_text(page(g["web"], "Web v5 · XIRR formula") + now("".join(web)) + END)
(DESIGN / "ios-v1" / "iPhone v5 · XIRR formula.dc.html").write_text(page(g["ios"], "iPhone v5 · XIRR formula") + now("".join(ios)) + END)
for acc in (ISA, YOUNG):
    for n, r in picks(acc):
        print(acc["name"], n, day(r[0]), r[1], shown(acc, r), round(r[4], 2))
assert round(D(1000) * D("1.1") + D(1000) * D("1.1") ** D("0.5")) == 2149

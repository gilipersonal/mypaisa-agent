"""MA-465: a long list shows a few rows and opens the rest in the pop-up picked in MA-463 and MA-464.

Three options for what stays on the page; the pop-up is the same in all three. Run from backend/:
    uv run python ../docs/design/reviews/MA-465/build_boards.py
Every name, account, figure and file is made up."""

from datetime import date, timedelta
from itertools import groupby
from pathlib import Path

HERE = Path(__file__).resolve()
H = {"__file__": str(HERE.parents[1] / "MA-463" / "build_boards.py"), "__name__": "ma463"}
exec(Path(H["__file__"]).read_text().split("\nweb = [intro(")[0], H)  # its frames and helpers; it writes nothing before this line
B, DESIGN, svg, X, CHEV, PIC = H["B"], H["DESIGN"], H["svg"], H["X"], H["B"]["CHEV"], H["PIC"]
col, option_, full, short = B["col"], B["option"], H["full"], H["short"]

RIGHT = svg('<path d="m9 18 6-6-6-6"></path>')
GROW = H["FULL"]
BANK = svg('<path d="M3 21h18"></path><path d="M3 10h18"></path><path d="m5 6 7-3 7 3"></path><path d="M4 10v11"></path><path d="M20 10v11"></path><path d="M8 14v3"></path><path d="M12 14v3"></path><path d="M16 14v3"></path>')
CAL = svg('<path d="M8 2v4"></path><path d="M16 2v4"></path><path d="M3 10h18"></path><path d="M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2Z"></path>')
UP = svg('<path d="m22 7-8.5 8.5-5-5L2 17"></path><path d="M16 7h6v6"></path>')


def mon(d):
    return f"{d:%B} {d.year}"


def inr(n):
    s = str(n)
    head, tail = s[:-3], s[-3:]
    parts = []
    while head:
        parts.insert(0, head[-2:])
        head = head[:-2]
    return "₹" + ",".join([*parts, tail])


# ---------- the made-up lists: (title, what it holds, value, group) ----------
sent = [date(2026, 12, 21)] * 5 + [date(2026, 11, 9)] * 4 + [date(2026, 9, 2)] * 3 + [date(2026, 6, 14)] * 2
FILES = [(f"payments-{14 - i:02}.png", f"Photo · gave {(9, 8, 8, 6, 4)[i % 5]} payments", "Open", mon(d)) for i, d in enumerate(sent)]
FILES[-1] = ("statement-2026.pdf", "PDF · 1.2 MB", "Open", mon(sent[-1]))
BANKS = ["Example Bank", "River Bank", "Post Office", "Hill Bank", "Lake Co-op"]
due = [date(2027, 1, 9) + timedelta(days=41 * i) for i in range(34)]
DEPS = [(f"{BANKS[i % 5]} deposit", f"{(7.1, 7.4, 6.9, 7.75)[i % 4]}% · matures {full(d)}", inr(100000 + 25000 * ((i * 7) % 13)), str(d.year)) for i, d in enumerate(due)]
when = [date(2027, 1, 1) + timedelta(days=k) for k in (0, 4, 4, 9, 14, 19, 27, 31, 35, 35, 40, 45)]
LOANS = ["Home mortgage", "Flat loan", "Car loan", "Card", "Study loan"]
COMING = [(LOANS[i % 5], f"{full(d)} · autopay", ("£1,284", "₹39,390", "£347", "£212", "£95")[i % 5], mon(d)) for i, d in enumerate(when)]
MOVED = [(n, "the balance rose" if i % 6 != 5 else "the balance fell", f'{"▲" if i % 6 != 5 else "▼"} £{1210 - 41 * i:,}', "Added" if i % 6 != 5 else "Took off") for i, n in enumerate(["Stocks and Shares ISA", "Workplace pension", "Index fund", "General account", "Work savings", "Old pension", "Junior ISA"] * 4)]
MOVED.sort(key=lambda r: r[3] != "Added")
LISTS = {
    "files": ("Files", "files", FILES, PIC, "On a record", "13 gave payments · newest Mon 21 Dec"),
    "coming": ("What’s coming up", "payments", COMING, CAL, "Debts", "Next: Home mortgage, £1,284 on Fri 1 Jan"),
    "deposits": ("Deposits", "deposits", DEPS, BANK, "Assets", "Next to mature: Sat 9 Jan"),
    "moved": ("What moved, Investments", "records", MOVED, UP, "Home", "Most: Stocks and Shares ISA, ▲ £1,210"),
}
assert [len(v[2]) for v in LISTS.values()] == [14, 12, 34, 28]


def row(r, icon, pop=False):
    t, n, v, _ = r
    val = f'<span class="ll-v{" op" if v == "Open" else ""}">{v}</span>'
    return f'<li class="ll-r"><span class="ll-i" aria-hidden="true">{icon}</span><span class="ll-t"><b>{t}</b><span class="mp-ink2">{n}</span></span>{val}</li>'


def card(k, kind):
    title, noun, items, icon, where, line = LISTS[k]
    n = len(items)
    head = f'<div class="ll-h"><h3>{title}</h3><span class="mp-ink2">{n} {noun}</span></div>'
    if kind == "a":
        body = f'{head}<ul>{"".join(row(r, icon) for r in items[:3])}</ul><button type="button" class="ll-all" data-l-open="{k}">Show all {n} {noun}{RIGHT}</button>'
    elif kind == "b":
        tiles = "".join(f'<span class="ll-i" aria-hidden="true">{icon}</span>' for _ in range(3))
        body = f'<button type="button" class="ll-one" data-l-open="{k}"><span class="ll-st">{tiles}</span><span class="ll-t"><b>{title}</b><span class="mp-ink2">{line}</span></span><span class="ll-n">{n}</span>{RIGHT}</button>'
    else:
        body = f'<div class="ll-h"><h3>{title}</h3><button type="button" class="ll-gr" data-l-open="{k}" aria-label="Open all {n} {noun}">{n} {noun}{GROW}</button></div><div class="ll-w" tabindex="0" role="region" aria-label="{title}"><ul>{"".join(row(r, icon) for r in items)}</ul></div>'
    return f'<section class="ll-c" aria-label="{title}"><p class="ll-k">{where}</p>{body}</section>'


def pop(k, shown=None, jumps=None):
    """The picked pop-up, holding a list; past `shown` rows the rest arrive as the reader nears the end."""
    title, noun, items, icon, _, _ = LISTS[k]
    n, shown = len(items), shown or len(items)
    secs, at = [], 0
    for g, rs in groupby(items, lambda r: r[3]):
        rs = list(rs)
        lis = "".join(row(r, icon).replace('class="ll-r"', f'class="ll-r"{"" if at + j < shown else H["HID"] + " data-l-later=" + chr(34) + "1" + chr(34)}', 1) for j, r in enumerate(rs))
        secs.append(f'<section data-h-sec="{g}"{"" if at < shown else H["HID"] + " data-l-later=" + chr(34) + "1" + chr(34)}><h3 class="yh"><span>{g}</span><span class="mp-ink2">{len(rs)}</span></h3><ul>{lis}</ul></section>')
        at += len(rs)
    more = "" if shown == n else '<div class="ll-more" data-l-more="1" role="status"><span class="ll-i"></span><span class="ll-t"><i></i><i></i></span><span class="sr">Loading more</span></div>'
    names = list(dict.fromkeys(r[3] for r in items))
    j = H["jump"](names) if len(names) > 1 else ""
    foot = f'<p class="hf mp-foot" data-l-foot="{n}">{"All " + str(n) if shown == n else f"{shown} of {n}, more as you scroll"}</p>'
    return f'<div class="ha-w" data-h-list="1"><div class="hl">{H["top"](title, f"{n} {noun}", j)}<div class="hs" data-l-scroll="1" tabindex="0" role="region" aria-label="{title}">{"".join(secs)}{more}</div>{foot}</div></div>'


CSS = """
/* ---------- MA-465: a long list on the page, and the pop-up it opens ---------- */
.ll-p{box-sizing:border-box;width:1080px;padding:28px;background:var(--mp-bg);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start;color:var(--mp-ink);font:15px/21px var(--mp-font);font-variant-numeric:tabular-nums}
.ll-p.ph{width:390px;padding:16px;grid-template-columns:minmax(0,1fr);gap:14px}
.ll-c{min-width:0;background:var(--mp-surface);border-radius:20px;padding:16px 18px;box-shadow:0 0 0 1px var(--mp-line)}
.ll-c p,.ll-c h3,.ll-c ul{margin:0;padding:0}.ll-c ul,.hx .hl ul{list-style:none}.ll-c b{font-weight:600}
.ll-c .ll-k{font-size:13px;line-height:18px;color:var(--mp-ink-2);margin-bottom:2px}
.ll-h{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:32px}.ll-h h3{font:650 18px/24px var(--mp-font)}
.ll-r{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;min-height:64px;position:relative}.ll-r[hidden]{display:none}
.ll-r+.ll-r::before{content:"";position:absolute;left:52px;right:0;top:0;height:1px;background:var(--mp-line)}
.ll-i{width:40px;height:40px;border-radius:12px;background:var(--mp-surface-2);display:grid;place-items:center;color:var(--mp-ink-2);flex:none}.ll-i svg{width:18px;height:18px}
.ll-t{display:flex;flex-direction:column;min-width:0;text-align:left}.ll-r{padding-block:6px;box-sizing:border-box}.ll-t{overflow-wrap:anywhere}.ll-t .mp-ink2{font-size:14px;line-height:19px}
.ll-v{font-weight:600;white-space:nowrap}.ll-v.op{color:var(--mp-accent)}
.ll-c button{font:inherit;color:inherit;border:0;cursor:pointer;background:none;padding:0}.ll-c button:focus-visible,.ll-w:focus-visible{outline:3px solid var(--mp-focus);outline-offset:2px}
.ll-c .ll-all{width:100%;min-height:44px;margin-top:8px;border-radius:12px;background:var(--mp-surface-2);color:var(--mp-accent);font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px}.ll-all svg{width:18px;height:18px}
.ll-c .ll-one{width:100%;min-height:56px;display:grid;grid-template-columns:auto minmax(0,1fr) auto 20px;align-items:center;gap:14px}
.ll-st{display:flex;padding-right:2px}.ll-st .ll-i{width:36px;height:36px;box-shadow:0 0 0 2px var(--mp-surface)}.ll-st .ll-i+.ll-i{margin-left:-24px}
.ll-n{font:650 20px/26px var(--mp-font)}
.ll-c .ll-gr{display:inline-flex;align-items:center;gap:8px;min-height:44px;color:var(--mp-accent);font-weight:600}.ll-gr svg{width:18px;height:18px}
.ll-w{height:232px;overflow:auto;overscroll-behavior:contain;-webkit-mask:linear-gradient(#000 calc(100% - 44px),transparent);mask:linear-gradient(#000 calc(100% - 44px),transparent)}
.hx .hs .ll-r{padding:6px 24px}.hx .hs .ll-r+.ll-r::before{left:76px;right:24px}.xsheet.hx .hs .ll-r{padding:6px 20px}.xsheet .hs .ll-r+.ll-r::before{left:72px;right:20px}
.hs section[hidden]{display:none}
.ll-more{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;align-items:center;min-height:64px;padding:0 24px;position:relative}.ll-more[hidden]{display:none}.ll-more .ll-t{gap:8px}.ll-more i{height:10px;border-radius:5px;background:var(--mp-surface-2);width:46%}.ll-more i+i{width:64%}
.ll-p{position:relative;overflow:hidden;min-height:640px;align-content:start}.ll-p .hm[hidden],.ll-p .xsheet[hidden],.ll-p .xscrim[hidden]{display:none}.ll-p.ph .xsheet{top:64px;bottom:auto;height:760px;max-height:none}.ll-p .hx ul{padding:0}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.hx .yrs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:4px 0;margin:-4px 0}.yrs button{flex:none;white-space:nowrap}
"""
JS = """
(function () {
  if (window.llReady) return; window.llReady = true;
  function more(h) {
    var later = [].slice.call(h.querySelectorAll('.ll-r[data-l-later]')).filter(function (r) { return r.hidden; });
    later.slice(0, 12).forEach(function (r) { r.hidden = false; var s = r.closest('section'); if (s) s.hidden = false; });
    var left = Math.max(0, later.length - 12), f = h.parentNode.querySelector('[data-l-foot]'), n = +f.getAttribute('data-l-foot'), m = h.querySelector('[data-l-more]');
    if (m) m.hidden = left === 0;
    f.textContent = left ? (n - left) + ' of ' + n + ', more as you scroll' : 'All ' + n;
  }
  document.addEventListener('click', function (ev) {
    var o = ev.target.closest && ev.target.closest('[data-l-open]');
    if (o) { var root = o.closest('[data-x-root]'); root.querySelector('[data-l-scrim]').hidden = false; var x = root.querySelector('[data-l-box="' + o.getAttribute('data-l-open') + '"]'); x.hidden = false; root.scrollIntoView({ block: 'start' }); return; }
    var y = ev.target.closest && ev.target.closest('[data-h-year]'), w = y && y.closest('[data-h-list]'); if (!w) return;
    var h = w.querySelector('[data-l-scroll]'), s = h && h.querySelector('[data-h-sec="' + y.getAttribute('data-h-year') + '"]');
    while (s && s.querySelector('.ll-r[hidden]')) more(h);
  }, true);
  document.addEventListener('scroll', function (ev) {
    var h = ev.target; if (!h.getAttribute || !h.getAttribute('data-l-scroll') || h.dataset.busy) return;
    if (h.scrollTop + h.clientHeight > h.scrollHeight - 90 && h.querySelector('.ll-r[data-l-later][hidden]')) { h.dataset.busy = '1'; setTimeout(function () { more(h); delete h.dataset.busy; }, 350); }
  }, true);
})();
"""

ASK = "Showing it all on one screen like this doesn’t make sense … I think infinite scroll is a better option … I need better design for all these things where the scroll effect or the list is getting long."
NAMES = {"1a": "The first three, then Show all (recommended)", "1b": "One line that opens", "1c": "A window you scroll in place"}
LEAD = {
    "1a": "The three rows you most likely want, then one button that says how many there are. It opens the pop-up you picked for payments. <b>Best at:</b> an answer without a tap, on a page that stays short. <b>Gives up:</b> about 250 px for each list.",
    "1b": "Each list is one line: what it is, the one thing worth knowing, and how many. <b>Best at:</b> the shortest page. <b>Gives up:</b> every row is a tap away, even the next payment.",
    "1c": "Four rows show and the list scrolls where it is; the button opens it full size. <b>Best at:</b> a quick look without leaving the page. <b>Gives up:</b> on a phone your thumb catches the list when you meant to scroll the page.",
}


def page(kind, ph=False, theme="t-light", name=""):
    order = ("files", "coming", "deposits", "moved")
    cls = "xsheet full" if ph else "hm"
    grab = '<div class="mp-grabber" aria-hidden="true"></div>' if ph else ""
    boxes = "".join(f'<div class="{cls} hx" role="dialog" aria-modal="true" aria-label="{LISTS[k][0]}" data-x-box="1" data-l-box="{k}"{H["HID"]}>{grab}{pop(k, 12)}</div>' for k in order)
    return f'<div class="mp {theme}" style="background:none"><div class="ll-p{" ph" if ph else ""}" data-x-root="1" data-screen-label="{name}">{"".join(card(k, kind) for k in order)}<div class="xscrim" data-x-box="1" data-l-scrim="1"{H["HID"]}></div>{boxes}</div></div>'


def intro(kind):
    links = "".join(f'<a href="#{k}">{k}</a>' for k in (NAMES if kind != "iPad" else ["1a"])) + ('<a href="#pop">The pop-up</a>' if kind != "iPad" else "")
    return (f'<section class="dv-turn" id="t0" data-screen-label="{kind} v4 · Long lists: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-465</a><span class="dv-tname">Long lists: a few rows on the page, the rest in a scrolling pop-up</span></div>'
            f'<p class="dv-intro">Arun, Tue 22 Dec 2026: <b>“{ASK}”</b></p><div class="plan"><a class="plan-k" href="#">MA-465</a><span>ARCHITECTURE.md §8.3, §8.4</span><span class="plan-s">Picked: 1a, First three rows (Arun, 22 Dec 2026).</span><span>The same four lists in each option: a record’s files, Debts’ coming up, Assets’ deposits and Home’s What moved. Every name and figure is made up.</span></div><div class="dv-idx">{links}</div></section>')


def opt(k, cols):
    return option_(k, NAMES[k], LEAD[k], cols, "").replace("MA-462", "MA-465")


def shell(src, title):
    h = H["shell"](src, title)
    i = h.rindex("</style>")
    h = h[:i] + CSS + h[i:]
    j = h.rindex("</script>")
    return h[:j] + JS + h[j:]


def the_pop(cols):
    return ('<section class="dv-turn" id="pop"><div class="dv-opt"><div class="dv-olabel"><span class="dv-oid">All</span><span class="dv-oname">What each one opens: the pop-up you picked for payments</span></div><div class="dv-row states">'
            + cols + '</div><div class="bnotes"><p><b>More as you scroll:</b> rows arrive a dozen at a time, and the foot counts them. No page numbers.</p><p><b>Headings stay:</b> the month or year holds at the top, with a jump to each.</p><p><b>Phone, iPhone and Android:</b> a sheet from the bottom, swiped down to close.</p><p><b>A short list</b> of five or fewer stays whole, with no button.</p></div></div></section>')


W = "Browser · Long lists"
web = [intro("Web")]
for k, kind in (("1a", "a"), ("1b", "b"), ("1c", "c")):
    web.append(opt(k, [col(f"f-{k}-desktop", f"{W} {k} · Desktop", page(kind, name=f"{W} {k} · Desktop")), col(f"f-{k}-phone", f"{W} {k} · Phone 390 · Dark", page(kind, True, "t-dark", f"{W} {k} · Phone 390 · Dark"))]))
web.append(the_pop(col("f-pop-desktop", f"{W}, the pop-up · Desktop", H["desk"](f"{W}, the pop-up · Desktop", pop("files")).replace("Every payment", "Files")) + col("f-pop-phone", f"{W}, the sheet · Phone 390 · Light", H["phone"](f"{W}, the sheet · Phone 390 · Light", pop("deposits", 12), "t-light").replace("Every payment", "Deposits"))))
(DESIGN / "app-v1" / "Web v4 · Long lists.dc.html").write_text(shell(B["web"], "Web v4 · Long lists") + "".join(web) + H["END"])

P = "iPhone · Long lists"
ios = [intro("iPhone")]
for k, kind in (("1a", "a"), ("1b", "b"), ("1c", "c")):
    ios.append(opt(k, [col(f"f-{k}", f"{P} {k} · Light", page(kind, True, name=f"{P} {k} · Light"))]))
ios.append(the_pop(col("f-pop", f"{P}, the sheet · Light", H["iphone"](f"{P}, the sheet · Light", pop("deposits", 12)).replace("Every payment", "Deposits")) + col("f-pop-files", f"{P}, the sheet, files · Dark", H["iphone"](f"{P}, the sheet, files · Dark", pop("files"), "t-dark").replace("Every payment", "Files"))))
(DESIGN / "ios-v1" / "iPhone v4 · Long lists.dc.html").write_text(shell(B["ios"], "iPhone v4 · Long lists") + "".join(ios) + H["END"])

Q = "iPad · Long lists"
pad = [intro("iPad"),
       opt("1a", [col("f-1a", f"{Q} 1a · Light", page("a", name=f"{Q} 1a · Light")),
                  col("f-1a-pop", f"{Q} 1a, the pop-up · Light", H["ipad"](f"{Q} 1a, the pop-up · Light", pop("deposits", 12)).replace("Every payment", "Deposits"))])]
(DESIGN / "ios-v1" / "iPad v4 · Long lists.dc.html").write_text(shell(B["pad"], "iPad v4 · Long lists") + "".join(pad) + H["END"])

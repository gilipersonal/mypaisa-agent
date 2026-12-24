"""MA-473: the other detail pages in the picked arrangement, 1a Two sides, drawn after Arun's pick.

    python3 docs/design/reviews/MA-473/build_rest.py
A loan and a deposit come from the picked "Web v4 · Assets and debts 1a", a run, a change and a file from the picked
"Web v4 · Audit, activity and files 1a". Each board keeps its frame, its words and its figures (all made up): the list
beside the detail goes, and the detail's parts are set in two sides. Nothing inside a part changes."""

import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1] / "app-v1"
CSS = (HERE / "boards.css").read_text()
CHEVRON = '<svg class="lc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>'


def end(s, i):
    """Where the element that starts at i ends."""
    tag = re.match(r"<([a-z0-9]+)", s[i:])[1]
    depth = 0
    for t in re.finditer(rf"<(/?){tag}\b[^>]*?(/?)>", s[i:]):
        depth += -1 if t[1] else (0 if t[2] else 1)
        if depth == 0:
            return i + t.end()
    raise ValueError(tag)


def kids(s):
    out, i = [], 0
    while t := re.search(r"<[a-z]", s[i:]):
        a = i + t.start()
        i = end(s, a)
        out.append(s[a:i])
    return out


def element(s, needle, start=0):
    a = s.rindex("<", 0, s.index(needle, start) + 1) if needle[0] != "<" else s.index(needle, start)
    return a, end(s, a)


def inside(el):
    return el[: el.index(">") + 1], el[el.index(">") + 1 : el.rindex("</")], el[el.rindex("</") :]


def board_of(s, label):
    a = s.rindex("<", 0, s.index(f'data-screen-label="{label}"'))
    b = s[a : end(s, a)]
    if b.startswith('<div class="dv-col"'):  # Audit's boards wear their caption
        a = b.index('<div class="bf ')
        b = b[a : end(b, a)]
    return b


def pill(b):
    """The head's Light or Dark button."""
    i = next(x.start() for x in re.finditer(r'<button[^>]*class="vpill"', b) if re.search(r">(Light|Dark)<", b[x.start() : end(b, x.start())]))
    return b[i : end(b, i)]


def themed(b, theme, pills):
    b = b.replace(pill(b), pills[theme], 1)
    return re.sub(r"\bt-(light|dark)\b", f"t-{theme}", b, count=1)


def named(b, name, fid):
    b = re.sub(r' data-screen-label="[^"]*"', "", b, count=1)
    b = b.replace("<div ", f'<div data-screen-label="{name}" ', 1).replace('style="height:', 'style="min-height:')
    return f'<div class="dv-col" id="{fid}"><div class="dv-cap">{name}</div>{b}</div>'


def two(left, right):
    return f'<div class="fw-a"><div>{"".join(left)}</div><div>{"".join(right)}</div></div>'


def record(s, label, left):
    """A loan or a deposit: its chart leaves its head for the left side."""
    b = board_of(s, label)
    a, z = element(b, '<article class="rec')
    top, inner, foot = inside(b[a:z])
    head, *parts = kids(inner)
    c, d = element(head, '<div class="chart4 ch-l')
    chart = head[c:d]
    head = head[:c] + head[d:]
    cut = [i for i in range(len(parts)) if i in left]
    body = two([f'<div class="sec">{chart}</div>', *(parts[i] for i in cut)], [p for i, p in enumerate(parts) if i not in left])
    w0, w1 = element(b, '<div class="two"')
    return b[:w0] + f'<div class="fw">{top}{head}{body}{foot}</div>' + b[w1:]


def story(s, label, back, left):
    """A run, a change or a file: its filters and its list go with the list."""
    b = board_of(s, label)
    a, z = element(b, "mp-card insp")
    top, inner, foot = inside(b[a:z])
    head, *parts = kids(inner)
    head = head.replace("<section>", f'<section><a class="fw-back" href="#">{CHEVRON}{back}</a>', 1)
    body = two([parts[i] for i in left], [p for i, p in enumerate(parts) if i not in left])
    f0, f1 = element(b, '<div class="abar')
    w0, w1 = element(b, '<div class="mp-cols"') if '<div class="mp-cols"' in b else element(b, "mp-cols")
    assert f1 <= w0
    return b[:f0] + f'<div class="fw">{top}{head}{body}{foot}</div>' + b[w1:]


def page(source, title, say, boards, css):
    h = source[: source.index("</helmet>")]
    h = re.sub(r"<title>[^<]*</title>", f"<title>{title}</title>", h, count=1)
    tail = source[source.rindex("</x-dc>") :]
    index = "".join(f'<a href="#{fid}">{word}</a>' for _, fid, word in boards)
    rows = "".join(f'<div class="dv-row">{b}</div>' for b, _, _ in boards)
    intro = (
        f'<section class="dv-turn" id="t0" data-screen-label="{title}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-473</a><span class="dv-tname">{title.split(" · ", 1)[1]}</span></div>'
        f'<p class="dv-intro">{say} Arun picked <b>1a, Two sides</b>, on 23 Dec 2026. What it did runs down the wide left side; what it is stands at the right. Under 900 px of page the parts follow each other in one column, as they always did.</p>'
        f'<div class="dv-idx">{index}</div></section>'
    )
    # a caption names its board's file, not the old one's rounds
    body = f'{intro}<section class="dv-turn" id="t1a">{rows}</section>'
    seen, n = set(), 0

    def once(x):
        nonlocal n
        if x[1] in seen:
            n += 1
            return f' id="{x[1]}-{n}"'
        seen.add(x[1])
        return x[0]

    body = re.sub(r' id="([^"]+)"', once, body)
    assert "{{" not in body
    out = APP / f"{title}.dc.html"
    out.write_text(f"{h}<style>{css}</style>\n</helmet>\n{body}\n{tail}")
    print(out.name, out.stat().st_size // 1024, "KB")


def pair(make, pills, what, fid, word):
    return [(named(themed(make, t, pills), f"Browser · An open asset 1a · {what} · Desktop" + (" · Dark" if t == "dark" else ""), fid + ("-dark" if t == "dark" else "")), fid + ("-dark" if t == "dark" else ""), word + (", dark" if t == "dark" else "")) for t in ("light", "dark")]


money = (APP / "Web v4 · Assets and debts 1a.dc.html").read_text()
MONEY = {"light": pill(board_of(money, "Browser · A loan · Light")), "dark": pill(board_of(money, "Browser · A loan · Dark"))}
page(
    money,
    "Web v5 · An open loan or deposit 1a",
    "A loan on Debts and a deposit on Assets, each over the whole page.",
    # the loan's parts: the loan, by year, prepay, events, files; the deposit's: at maturity, terms, when it matures, events
    pair(record(money, "Browser · A loan · Light", (1, 2, 3)), MONEY, "A loan", "f-loan", "A loan")
    + pair(record(money, "Browser · A deposit · Light", (2, 3)), MONEY, "A deposit", "f-deposit", "A deposit"),
    CSS,
)
audit = (APP / "Web v4 · Audit, activity and files 1a.dc.html").read_text()
AUDIT = {"light": pill(board_of(audit, "Browser · Files, a file chosen · Light")), "dark": pill(board_of(audit, "Browser · Activity, a run chosen · Dark"))}
EXTRA = """
/* Audit's own card in two sides: its parts keep their hairlines, and a file's first page has room to be read */
.fw .insp{width:100%;max-width:none;max-height:none;overflow:visible}
.fw-a section{padding:16px 20px;display:flex;flex-direction:column;gap:10px}.fw-a section+section{border-top:1px solid var(--mp-line)}
.fw .insp>section:first-child{border-bottom:0}
"""
page(
    audit,
    "Web v5 · An open run, change or file 1a",
    "A run on Activity, a change on Audit and a file on Files, each over the whole page.",
    # the run's parts: where the time went, steps, model calls, proposed, changed; the change's: before and after, facts,
    # the run, the file; the file's: its first page, facts, what it fed, the openings
    pair(story(audit, "Browser · Activity, a run chosen · Dark", "All runs", (1, 3)), AUDIT, "A run", "f-run", "A run")
    + pair(story(audit, "Browser · Audit, a change and its file · Light", "All changes", (0, 3)), AUDIT, "A change", "f-change", "A change")
    + pair(story(audit, "Browser · Files, a file chosen · Light", "All files", (0,)), AUDIT, "A file", "f-file", "A file"),
    CSS + EXTRA,
)

"""MA-483, 1a "Turn the leaf over": builds its two boards. `python3 open_a.py`

Arun's pick of 25 Dec 2026 (../MA-484/decision.md), carried from the round's prototype (../MA-484/1a.js, 1a.css) onto
MA-481's boards: the page and its frames are MA-477's kit, the leaves are MA-481's pay_a, both by import and untouched.
The payouts are MA-481's and ../MA-484/kit/payouts.json's. No name or figure is anyone's."""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
KIT, PAY = HERE.parent / "MA-477", HERE.parent / "MA-481"
sys.path[:0] = [str(PAY), str(KIT / "kit")]
import figures  # noqa: E402
import payouts as P  # noqa: E402
from frame import DESIGN, col, iphone, row, section, web, write  # noqa: E402

KEEP = ("put", "earned", "rate", "opened", "gone", "term")
STORY = {p["id"]: {k: p[k] for k in KEEP} for p in json.loads((HERE.parent / "MA-484/kit/payouts.json").read_text())}
STORY |= {
    "s1": dict(put=5000, earned=230, rate="4.6%", opened="14 Feb 2026", gone=313, term=365),
    "s2": dict(says="What was put in is not on record.", opened="3 Jun 2024", gone=934, term=1095),
    "s3": dict(put=7000, earned=880, rate="6.1%", opened="21 Sep 2025", gone=459, term=730),
    "s4": dict(says="A policy, paid for by its premiums, so no one sum became this.", opened="9 Jan 2018", gone=3271, term=3652),
    "s5": dict(put=10000, earned=640, rate="3.15%", opened="30 May 2026", gone=208, term=731),
    "l3": dict(put=1123, earned=237, rate="6.6%", opened="18 Mar 2024", gone=1011, term=1095),
    "l5": dict(put=1780, earned=670, rate="6.6%", opened="19 Mar 2022", gone=1741, term=1826),
    "w1": dict(put=2000, earned=132, rate="6.6%", opened="12 Dec 2025", gone=365, term=365),
}
LONG = {"d3": ("l3", "3 yr cumulative reinvestment deposit · Willow and Harbour Cooperative Bank, Lake View and Park Road (…7310)"),
        "d5": ("l5", "5 yr tax-saving deposit · Lotus Bank and Trust Company, Lake View Extension (…7312)")}
DUE = P.Payout("w1", "1 yr deposit · Willow and Harbour (…5120)", "Akash and Mashu", "12 Dec 2026", 2132, 2132, 0, -12)


def pay(items, more):
    out, so_far = [], 0
    for p in items:
        so_far += p.gets
        s = STORY[p.id]
        assert "says" in s or s["put"] + s["earned"] == p.gets, p.id
        assert s["gone"] == min(s["term"], s["term"] - p.days), p.id
        out.append({**p._asdict(), "so_far": so_far, **s})
    return {"items": out, "total": so_far, "more": more}


SETS = {
    "close": pay(P.CLOSE, P.CLOSE_MORE),
    "spread": pay(P.SPREAD, P.SPREAD_MORE),
    "one": pay(P.SPREAD[:1], 0),
    "long": pay([p._replace(id=LONG[p.id][0], name=LONG[p.id][1]) if p.id in LONG else p for p in P.CLOSE], P.CLOSE_MORE),
    "due": pay([DUE, *P.CLOSE[:4]], P.CLOSE_MORE + 1),
}
assert SETS["close"]["total"] == P.CLOSE_TOTAL and SETS["spread"]["total"] == P.SPREAD_TOTAL
figures.SETS["today"]["maturing"] = [
    {"day": f"2027-03-{p.day[:2]}", "name": p.name, "gets": p.gets, "who": p.whose} for p in P.CLOSE
]
CSS = "\n".join((d / f).read_text() for d, f in ((KIT, "home_a.css"), (PAY, "pay_a.css"), (HERE, "open_a.css")))
JS = "\n".join(((KIT / "home_a.js").read_text(), f"window.PA_SETS = {json.dumps(SETS, ensure_ascii=False)};",
                (PAY / "pay_a.js").read_text(), (HERE / "open_a.js").read_text()))
AGAIN = '<button type="button" data-again>Open it again</button>'


def page(show, down=0):
    more = f' data-down="{down}"' if down else ""
    return f'<div class="pa-page" data-pay="close" data-show="{show}"><div class="ha" data-set="today" data-at="0"{more}></div></div>'


def board(fid, cap, frame):
    return col(fid, cap, f'<div class="pa-try">{AGAIN}<span>Or press any payout, or a leaf.</span></div>{frame}')


def b(fid, name, w=1440, theme="light", show="d3", **kw):
    cap = f"Browser · A payout opened 1a · {name} · {theme.capitalize()}"
    return board(fid, cap, web(cap, w, theme, page(show), **kw))


def i(fid, name, theme="light", show="d3", down=0, **kw):
    cap = f"iPhone · A payout opened 1a · {name} · {theme.capitalize()}"
    return board(fid, cap, iphone(cap, theme, page(show, down), **kw))


def c(fid, name, data, show, theme="light", cls="phone", hide=False, door=""):
    cap = f"{door}A payout opened 1a · {name} · {theme.capitalize()}"
    last = 17 if data in ("spread",) else 5
    tools = f'<div class="pa-try">{AGAIN}<label><input type="range" min="0" max="{last}" step="1" value="0" data-at="0" aria-label="Month on Home’s line"><output>Today</output></label></div>'
    return col(fid, cap, f'{tools}<div class="mp hm t-{theme} pa-lone {cls}{" hide" if hide else ""}" data-screen-label="{cap}"><div class="ha pa-mount" data-pay="{data}" data-show="{show}"></div></div>')


def states(pre, cls, door=""):
    return row(
        c(f"{pre}-hide", "Amounts hidden", "close", "d3", "dark", cls, True, door),
        c(f"{pre}-norec", "Put in and rate not on record", "spread", "s2", "light", cls, door=door),
        c(f"{pre}-policy", "A policy", "spread", "s4", "dark", cls, door=door),
        c(f"{pre}-one", "One payout only", "one", "s1", "light", cls, door=door),
        c(f"{pre}-long", "A long name", "long", "l3", "light", cls, door=door),
        c(f"{pre}-due", "One that was due", "due", "w1", "light", cls, door=door),
        *(() if door else (c(f"{pre}-320", "Phone 320, one payout", "close", "d3", "light", "w320"),)),
    )


def notes(*ps):
    return '<div class="bnotes">' + "".join(f"<p>{x}</p>" for x in ps) + "</div>"


PICK = "<b>MA-483, option 1a, picked by Arun on 25 Dec 2026.</b> It changes what a press does on the Paying out card (MA-481, 1a). The leaves, the strip and the total stay as picked."
OPEN = "<b>Press a payout</b> and only that one opens, where it stands. Press it again, or Escape, and it closes. Press another and the first closes as the second opens."
LEAF = "<b>Its leaf turns over:</b> the date on the front, the days left on the back. The strip under the total lights up its part."
SUM = "<b>The sum.</b> What was put in, plus what it earns by then, is what it pays out. The three always add up."
LINE = "<b>The line</b> runs from the day it opened to the day it pays, with Today marked in words and by a dark tick."
SHARED = "<b>A day two payouts share.</b> The leaf opens the two together, with one sum; a row opens only its own."
ACTS = "<b>Two ways on.</b> Open this deposit goes to its record. See Home in Mar 2027 takes the whole page to that month, which is what a pressed leaf did before."
TOUCH = "<b>Touch.</b> Rows and both actions are at least 44 high, and what was pressed stays under the finger."
CALM = "<b>Reduce Motion.</b> It is simply open, its leaf already turned."
GAPS = (
    "<b>Amounts hidden</b> covers every figure in the sum, and the strip lights nothing up, because a length gives an amount away. Dates, days and the rate stay.",
    "<b>What is not on record is said, never guessed.</b> With no sum, a sentence stands in its place; with no rate, the row already says what it is. With no opening day there is no line.",
    "<b>A policy</b> has no one sum, so it says why. Its first action reads Open this record.",
    "<b>One that was due</b> says so in its row, on its leaf as days ago, and under the line. It has no month ahead, so See Home is not there.",
    "<b>A long name</b> runs to two lines in the row; what kind of deposit it is wraps in full once it is open.",
)

web_sections = [
    section("p1", "1a", "Turn the leaf over", "Press one payout and it opens where it stands: the days left, what was put in, what it earned, and what it pays.", row(
        b("po-desk", "Laptop 1440, one payout"),
        b("po-phone", "Phone 390, one payout", 390),
        b("po-desk-dark", "Laptop 1440, one payout", 1440, "dark"),
        b("po-phone-dark", "Phone 390, one payout", 390, "dark"),
    ) + notes(PICK, OPEN, LEAF, SUM, LINE, ACTS, TOUCH, CALM), "MA-483"),
    section("p2", "1a", "A day two payouts share", "The leaf of 19 March opens both together.", row(
        c("po-two-desk", "Laptop, two together", "close", "day-d4", "light", "wide"),
        c("po-two-phone", "Phone 390, two together", "close", "day-d4", "light"),
        c("po-two-desk-dark", "Laptop, two together", "close", "day-d4", "dark", "wide"),
        c("po-two-phone-dark", "Phone 390, two together", "close", "day-d4", "dark"),
    ) + notes(SHARED), "MA-483"),
    section("p3", "1a", "Every state", "The card on its own. The slider stands in for Home’s line.", states("po", "phone") + notes(*GAPS), "MA-483"),
]
ios_sections = [
    section("p1", "1a", "Turn the leaf over", "The same card inside the iPhone, scrolled to where it stands on Home.", row(
        i("po-ios", "One payout", down=1130),
        i("po-ios-dark", "One payout", "dark", down=1130),
        i("po-ios-two", "Two together", show="day-d4", down=1345),
        i("po-ios-two-dark", "Two together", "dark", "day-d4", 1345),
    ) + notes(PICK, OPEN, LEAF, SUM, LINE, SHARED, ACTS, TOUCH, CALM,
              "<b>Haptics, in the iPhone app only.</b> A light tick as the leaf turns over.",
              "<b>Boards only.</b> Home on the iPhone is not built until Arun says."), "MA-483"),
    section("p2", "1a", "Every state", "The card on its own, as wide as it is on the iPhone.", states("po-ios", "ios", "iPhone · ") + notes(*GAPS), "MA-483"),
]
ASK = ("Arun, 25 Dec 2026: <b>“payout on a home screen. It’s okay, but when I click on them, it shows all the payouts at once. "
       "Not that sensible and contextual. Better it”</b>")


def out(folder, name, title, sections):
    write(folder, name, title, sections, CSS, JS, ("today",), lead="Try it: press a payout, a leaf, or See Home in Mar 2027.",
          note="Only what a press opens on the card called Paying out next is new here. The rest is Home 1a (MA-477) and the calendar leaves (MA-481), as picked, without the three cards under this row.")
    f = DESIGN / folder / f"{name}.dc.html"  # the kit writes MA-477's own request into every intro; this board has its own
    t = f.read_text()
    a = t.index('<p class="dv-intro">Arun, 24 Dec 2026')
    t = t[:a] + f'<p class="dv-intro">{ASK}</p>' + t[t.index("</p>", a) + 4:]
    t = t.replace('<a class="dv-tid" href="#t0">MA-477</a>', '<a class="dv-tid" href="#t0">MA-483</a>')
    assert chr(0x2014) not in "".join(sections) and ".replace(/<!--/" not in t
    f.write_text(t)


if __name__ == "__main__":
    out("app-v1", "Web v6 · A payout opened 1a", "A payout opened 1a: Turn the leaf over", web_sections)
    out("ios-v1", "iPhone v6 · A payout opened 1a", "A payout opened 1a on the iPhone: Turn the leaf over", ios_sections)

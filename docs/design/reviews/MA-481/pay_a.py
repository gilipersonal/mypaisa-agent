"""MA-481, 1a "Calendar leaves": builds its two boards. `python3 pay_a.py`

The page, its frames and the way a chart is read are MA-477's (../MA-477/kit and home_a), by import and untouched; the payouts
are payouts.py's, the same in every option of the round."""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
KIT = HERE.parent / "MA-477"
sys.path[:0] = [str(HERE), str(KIT / "kit")]
import figures  # noqa: E402
import payouts as P  # noqa: E402
from frame import DESIGN, col, iphone, row, section, web, write  # noqa: E402

LONG = {"d3": "3 yr cumulative reinvestment deposit · Willow and Harbour Cooperative Bank, Lake View and Park Road (…7310)",
        "d5": "5 yr tax-saving deposit · Lotus Bank and Trust Company, Lake View Extension (…7312)"}


def pay(items, total, more):
    assert sum(p.gets for p in items) == total == items[-1].so_far
    return {"items": [p._asdict() for p in items], "total": total, "more": more}


SETS = {
    "close": pay(P.CLOSE, P.CLOSE_TOTAL, P.CLOSE_MORE),
    "spread": pay(P.SPREAD, P.SPREAD_TOTAL, P.SPREAD_MORE),
    "one": pay(P.SPREAD[:1], P.SPREAD[0].gets, 0),
    "long": pay([p._replace(name=LONG.get(p.id, p.name)) for p in P.CLOSE], P.CLOSE_TOTAL, P.CLOSE_MORE),
}
# Home's own card stays in the page, hidden, so its script runs as picked; it holds the same five
figures.SETS["today"]["maturing"] = [
    {"day": f"2027-03-{p.day[:2]}", "name": p.name, "gets": p.gets, "who": p.whose} for p in P.CLOSE
]
CSS = (KIT / "home_a.css").read_text() + "\n" + (HERE / "pay_a.css").read_text()
JS = (KIT / "home_a.js").read_text() + f"\nwindow.PA_SETS = {json.dumps(SETS, ensure_ascii=False)};\n" + (HERE / "pay_a.js").read_text()

REPLAY = '<button type="button" data-replay>Play again</button>'


def page(at=0, down=0):
    more = f' data-down="{down}"' if down else ""
    return f'<div class="pa-page" data-pay="close"><div class="ha" data-set="today" data-at="{at}"{more}></div></div>'


def board(fid, cap, frame, words="Then slide the line, or tap a leaf."):
    return col(fid, cap, f'<div class="pa-try">{REPLAY}<span>{words}</span></div>{frame}')


def b(fid, name, w=1440, theme="light", at=0, **kw):
    cap = f"Browser · Paying out 1a · {name} · {theme.capitalize()}"
    return board(fid, cap, web(cap, w, theme, page(at), **kw))


def i(fid, name, theme="light", at=0, down=0, **kw):
    cap = f"iPhone · Paying out 1a · {name} · {theme.capitalize()}"
    return board(fid, cap, iphone(cap, theme, page(at, down), **kw))


def c(fid, name, data="close", at=0, theme="light", cls="", hide=False):
    cap = f"Paying out 1a · {name} · {theme.capitalize()}"
    last = 19 if data in ("spread",) else 5
    tools = f'<div class="pa-try">{REPLAY}<label><input type="range" min="0" max="{last}" step="1" value="{at}" data-at="{at}" aria-label="Month on Home’s line"><output>Today</output></label></div>'
    return col(fid, cap, f'{tools}<div class="mp hm t-{theme} pa-lone{" " + cls if cls else ""}{" hide" if hide else ""}" data-screen-label="{cap}"><div class="ha pa-mount" data-pay="{data}"></div></div>')


def notes(*ps):
    return '<div class="bnotes">' + "".join(f"<p>{x}</p>" for x in ps) + "</div>"


OPTION = "<b>MA-481, option 1a.</b> One of three drawn for the round; nothing is built until Arun picks. It changes one card on Home 1a (MA-477), and every other card stays as picked."
LEAF = "<b>One leaf a day.</b> Payouts of the same day share it, so the date, and a line they have in common, are said once. A day with more than one payout has a thicker pad. The next one is a size up, in full coral, with its wait in coral words."
LAND = "<b>When the month passes a day,</b> its leaf tears off to a tick and Paid, each amount rises and drops onto the total in the head, its part of the strip fills, and the total rolls up. Slide back and the leaf flips down again."
SIZE = "<b>Size.</b> An amount is set larger the more it is, and the strip under the total gives each payout its share of the five. A few pounds stays small and quiet."
ARRIVE = "<b>Arriving.</b> Every pad starts at today and flips to its own day, one pad after another; the further the day, the more leaves. The amounts count up beside them. It plays once, when the card is first seen."
TOUCH = "<b>Touch.</b> A leaf is a button to its month on the line, at least 56 by 64. The rest of the row opens the payout's record, 44 high or more."
CALM = "<b>Reduce Motion.</b> Leaves are already at their day, a paid day shows its tick, and the total changes at once."
WORDS = "<b>Never by colour alone.</b> A paid day says Paid with a tick, the next one is larger, and the head says how many have paid."
SPLIT = "<b>Names.</b> The part of a name after its first dot leads, and the part before it goes on the quiet line with whose it is. A name with no dot stays whole."

web_sections = [
    section("p1", "1a", "Calendar leaves", "Each day money arrives is a tear-off leaf. Slide the line at the top past a day and the leaf comes away, and its money lands in the total.", row(
        b("pa-desk", "Laptop 1440"),
        b("pa-phone", "Phone 390", 390),
        b("pa-desk-dark", "Laptop 1440", 1440, "dark"),
        b("pa-phone-dark", "Phone 390", 390, "dark"),
    ) + notes(OPTION, LEAF, LAND, SIZE, ARRIVE, TOUCH, SPLIT, CALM, WORDS), "MA-481"),
    section("p2", "1a", "Every state", "The card on its own. The slider stands in for Home’s line; Play again replays the arrival, then goes back to the month the state shows.", row(
        c("pa-rest", "At rest"),
        c("pa-none", "Two months ahead, nothing paid", at=2),
        c("pa-all", "All paid, three more in Assets", at=3, theme="dark"),
        c("pa-spread", "Across 17 months, one of them a policy", "spread"),
        c("pa-some", "Three of five paid", "spread", 9),
        c("pa-end", "All five paid, no more to come", "spread", 17, "dark"),
        c("pa-one", "One payout only", "one"),
        c("pa-hide", "Amounts hidden, three of five paid", "spread", 9, "dark", hide=True),
        c("pa-long", "Long names", "long"),
        c("pa-320", "Phone 320", cls="w320"),
    ) + notes("<b>Hide amounts</b> covers every figure, the ones in flight too. Sizes and the strip stay, as shapes and percentages do elsewhere on Home.",
              "<b>Long names</b> run to two lines, then an ellipsis; the amount never wraps.",
              "<b>A payout that is not a deposit</b> makes the head say payouts, as today."), "MA-481"),
]
ios_sections = [
    section("p1", "1a", "Calendar leaves", "The same card inside the iPhone, scrolled to where it stands on Home.", row(
        i("pa-ios", "At rest", down=1060),
        i("pa-ios-dark", "At rest", "dark", down=1060),
        i("pa-ios-paid", "Mar 2027 picked, all paid", at=3, down=1060),
        i("pa-ios-hide", "Amounts hidden", "dark", down=1060, hide=True),
    ) + notes(OPTION, LEAF, LAND, SIZE, ARRIVE, TOUCH, CALM, WORDS,
              "<b>Haptics, in the iPhone app only.</b> A light tick as a leaf comes away and a soft success when the last amount lands.",
              "<b>Boards only.</b> Home on the iPhone is not built until Arun says."), "MA-481"),
]
ASK = ("Arun, 25 Dec 2026: <b>“On home page, I need the animation. I mean the UI UX of this particular section of paying out to be bettered. "
       "It doesn’t look good with this circle thing. Doesn’t give me the vibe. Better it.”</b>")


def out(folder, name, title, sections):
    write(folder, name, title, sections, CSS, JS, ("today",), lead="Try it: slide the line, tap a leaf, or press Play again.",
          note="Only the card called Paying out next is new here. The rest is Home 1a as picked, without the three cards under this row.")
    f = DESIGN / folder / f"{name}.dc.html"  # the kit writes MA-477's own request into every intro; this round has its own
    t = f.read_text()
    a = t.index('<p class="dv-intro">Arun, 24 Dec 2026')
    t = t[:a] + f'<p class="dv-intro">{ASK}</p>' + t[t.index("</p>", a) + 4:]
    t = t.replace('<a class="dv-tid" href="#t0">MA-477</a>', '<a class="dv-tid" href="#t0">MA-481</a>')
    assert chr(0x2014) not in "".join(sections)
    f.write_text(t)


out("app-v1", "Web v6 · Paying out 1a", "Paying out next 1a: Calendar leaves", web_sections)
out("ios-v1", "iPhone v6 · Paying out 1a", "Paying out next 1a on the iPhone: Calendar leaves", ios_sections)

"""MA-481, option 1c "Ticket stack": builds its two boards on MA-477's kit. `python3 pay_c.py`"""

import json
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
KIT = HERE.parent / "MA-477"
sys.path[:0] = [str(HERE), str(KIT / "kit")]
import figures  # noqa: E402
import frame  # noqa: E402
from frame import iphone, row, web  # noqa: E402
from payouts import CLOSE, CLOSE_MORE, CLOSE_TOTAL, SPREAD, SPREAD_MORE, SPREAD_TOTAL  # noqa: E402

CSS = (KIT / "home_a.css").read_text() + (HERE / "pay_c.css").read_text()
LONG_WHO = figures.WHO["Mashu"]
LONG = tuple(
    p._replace(name=n, whose=w)
    for p, n, w in zip(
        CLOSE,
        ("Five-year reinvestment deposit, interest at the end · Lotus Bank, Park Road and Riverside Gardens (…2041)", "1 yr deposit · Lotus Bank, Park Road (…2042)",
         "Senior citizens' deposit, paid at the end · Willow and Harbour Building Society, Caversham Park Heights (…7310)", "1 yr deposit · Lotus Bank, Lake View (…7311)", "Post Office term deposit, opened at the head office"),
        (f"{LONG_WHO} and Mani", "Akash and Mani", LONG_WHO, "Akash and Mani", f"Akash and {LONG_WHO}"),
    )
)


def pay(items, total, more):
    assert items[-1].so_far == total == sum(p.gets for p in items)
    return {"items": [p._asdict() for p in items], "total": total, "more": more}


PAYS = {"close": pay(CLOSE, CLOSE_TOTAL, CLOSE_MORE), "spread": pay(SPREAD, SPREAD_TOTAL, SPREAD_MORE), "one": pay(SPREAD[:1], SPREAD[0].gets, 0), "long": pay(LONG, CLOSE_TOTAL, CLOSE_MORE)}
JS = f"window.PC_SETS = {json.dumps(PAYS, ensure_ascii=False, separators=(',', ':'))};\n" + (KIT / "home_a.js").read_text() + "\n" + (HERE / "pay_c.js").read_text()


# the rest of Home is MA-477's own page: the same household, with these payouts in it
def _maturing(items):
    return [(datetime.strptime(p.day, "%d %b %Y").date().isoformat(), p.name, p.gets, p.gets, p.whose) for p in items]


for _k, _v in (("close", CLOSE), ("spread", SPREAD)):
    figures.SETS[_k] = figures.state(maturing=_maturing(_v))


def page(which="close", at=0, down=0):
    more = f' data-down="{down}"' if down else ""
    return f'<div class="pc-host" data-pay="{which}" data-at="{at}"{more}><div class="ha" data-set="{which}" data-at="{at}"></div></div>'


def col(fid, cap, body):
    return f'<div class="dv-col" id="{fid}"><div class="dv-cap">{cap}</div><div class="pc-ctl"></div>{body}</div>'


def b(fid, name, w=1440, theme="light", which="close", at=0, **kw):
    cap = f"Browser · Paying out 1c · {name} · {theme.capitalize()}"
    return col(fid, cap, web(cap, w, theme, page(which, at), **kw))


def i(fid, name, theme="light", which="close", at=0, down=0, **kw):
    cap = f"iPhone · Paying out 1c · {name} · {theme.capitalize()}"
    return col(fid, cap, iphone(cap, theme, page(which, at, down), **kw))


def s(fid, name, theme="light", which="close", at=0, size="", hide=False, top=0):
    """One state: the card alone, at a phone's width or at the laptop's."""
    cap = f"Paying out 1c · {name} · {theme.capitalize()}"
    more = f' data-top="{top}"' if top else ""
    return col(fid, cap, f'<div class="bf auto pc-sa {size} mp t-{theme}{" hide" if hide else ""}" data-screen-label="{cap}"><div class="hm"><div class="pc-host" data-pay="{which}" data-at="{at}"{more}></div></div></div>')


def notes(*ps):
    return '<div class="bnotes">' + "".join(f"<p>{x}</p>" for x in ps) + "</div>"


ROUND = "<b>MA-481, option 1c of three.</b> A proposal: nothing is built until Arun picks. It changes one card, Paying out next; the rest of Home is MA-477's page, and its last three cards are left off the board."
LEAD = "Each payout is a ticket. The soonest is on top at full size; the others show their day, whose they are and their amount below it. When Home's month reaches a payout's month, its stub tears off, it is stamped Paid, and it slides to the bottom of the pile."
TOUCH = "<b>Turn the pile.</b> Flick the top ticket either way and it goes to the back. A tap on any ticket behind brings it up; so do the two arrows and the arrow keys, and Home goes back to the soonest. Up and down is always the page's."
OPEN = "<b>Open and go.</b> The face of the top ticket opens its record. A stub is the day, and pressing it takes the page to that month, as the date did before. On a laptop each ticket behind also has its own arrow that opens it at once."
READ = "<b>Read without touching.</b> All five days and amounts are on show at every width. The pile is only a way to look at one closely."
WEIGHT = "<b>A big payout looks big.</b> Its amount is set larger and its engraving is finer and wider, as on a bank note. A second ticket on the same day says Same day in place of the date again."
PAID = "<b>Paid.</b> The torn edge, the missing stub, the stamp and the word all say it, so colour never has to. A paid ticket still opens its record, and moving the month back puts its stub on again."
HIDE = "<b>Hide amounts.</b> Every amount is covered, and every ticket is printed with the same engraving and the same size of figure, so nothing gives the size away."
CALM = "<b>Reduce Motion.</b> Nothing is dealt, torn or thrown: the pile is there, and a paid ticket is simply already torn and stamped."
TRY = "<b>On the board.</b> The slider above each frame is Home's month line, from today to eighteen months on; the line in the page does the same. Play again deals the tickets again."
SWIFT = "<b>On the iPhone.</b> The pile is SwiftUI: a drag gesture on the top ticket, a light tap as it goes to the back and a firmer one as a stamp lands. The page's back swipe starts at the screen's edge, clear of the tickets."

web_sections = [
    frame.section("c1", "1c", "Ticket stack", LEAD, row(
        b("1c-desk", "Laptop 1440"), b("1c-phone", "Phone 390", 390), b("1c-desk-dark", "Laptop 1440", 1440, "dark"), b("1c-phone-dark", "Phone 390", 390, "dark"),
    ) + notes(ROUND, TOUCH, OPEN, READ, WEIGHT, PAID, TRY), tag="MA-481"),
    frame.section("c2", "1c", "Every state", "The card alone, at a phone's width and at the laptop's. Each one is live.", row(
        s("1c-rest", "At rest"),
        s("1c-none", "Two months ahead, nothing paid", at=2),
        s("1c-some", "Nine months ahead, three paid", "dark", "spread", 9),
        s("1c-all", "Four months ahead, all paid", at=4),
        s("1c-spread", "Spread over 17 months", which="spread"),
        s("1c-one", "One payout only", which="one"),
        s("1c-hide", "Amounts hidden", hide=True),
        s("1c-long", "Long names", which="long"),
    ) + row(
        s("1c-lap-spread", "Spread over 17 months, laptop", "dark", "spread", size="pc-lap"),
        s("1c-lap-some", "Nine months ahead, three paid, laptop", which="spread", at=9, size="pc-lap"),
        s("1c-lap-long", "Long names, laptop", which="long", size="pc-lap", top=2),
        s("1c-lap-one", "One payout only, laptop", "dark", "one", size="pc-lap"),
        s("1c-320", "Phone 320", size="pc-320"),
        s("1c-320-paid", "Phone 320, three paid", "dark", "spread", 9, "pc-320"),
    ) + notes(HIDE, CALM, "<b>One payout.</b> No arrows and no count: a single ticket, a little taller.", "<b>Long names.</b> Two lines on the top ticket and one on those behind; the amount never wraps or shrinks. Press a long one to bring it up and read it."), tag="MA-481"),
]
ios_sections = [
    frame.section("c1", "1c", "Ticket stack", LEAD, row(
        i("1c-ios", "At rest", down=1030), i("1c-ios-dark", "At rest", "dark", down=1030), i("1c-ios-spread", "Nine months ahead, three paid", which="spread", at=9, down=1030),
        i("1c-ios-paid", "Four months ahead, all paid", "dark", at=4, down=1030), i("1c-ios-hide", "Amounts hidden", down=1030, hide=True),
    ) + notes(ROUND, TOUCH, OPEN, READ, WEIGHT, PAID, SWIFT, TRY), tag="MA-481"),
]

QUOTE = ("“See how it shows the total wealth and then the debts in the one of the cards on the dashboard homepage. Can we do something like that? ... make the homepage ... more interactive.”",
         "“On home page, I need the animation. I mean the UI UX of this particular section of paying out to be bettered. It doesn't look good with this circle thing. Doesn't give me the vibe. Better it.”")


def write(folder, name, title, sections, sets):
    """MA-477's own writer, with this round's key and Arun's words of 25 Dec 2026 in the head."""
    frame.write(folder, name, title, sections, CSS, JS, sets, lead="Try it: flick a ticket, press one behind, or slide the month above a frame.")
    out = frame.DESIGN / folder / f"{name}.dc.html"
    page_ = out.read_text()
    for old, new in ((QUOTE[0], QUOTE[1]), ("Arun, 24 Dec 2026: <b>", "Arun, 25 Dec 2026: <b>"), ('<a class="dv-tid" href="#t0">MA-477</a>', '<a class="dv-tid" href="#t0">MA-481</a>')):
        assert page_.count(old) == 1, old
        page_ = page_.replace(old, new)
    out.write_text(page_)


write("app-v1", "Web v6 · Paying out 1c", "Paying out 1c: Ticket stack", web_sections, ("close", "spread"))
write("ios-v1", "iPhone v6 · Paying out 1c", "Paying out 1c on the iPhone: Ticket stack", ios_sections, ("close", "spread"))

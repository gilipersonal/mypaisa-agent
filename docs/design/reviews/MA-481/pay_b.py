"""MA-481, 1b "Rising steps": builds its two boards. `python3 pay_b.py`

The page around the card is MA-477's picked Home (home_a.css and home_a.js, by import, unchanged); pay_b.js draws the card in it.
Every payout is payouts.py's; the loans and the rest of the page are kit/figures.py's."""

import json
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
OLD = HERE.parent / "MA-477"
sys.path[:0] = [str(HERE), str(OLD / "kit")]
import figures  # noqa: E402
import frame  # noqa: E402
from frame import DESIGN, col, iphone, row, section, web, write  # noqa: E402
from payouts import CLOSE, CLOSE_MORE, CLOSE_TOTAL, SPREAD, SPREAD_MORE, SPREAD_TOTAL  # noqa: E402

ASK = ("“On home page, I need the animation. I mean the UI UX of this particular section of paying out to be bettered. "
       "It doesn't look good with this circle thing. Doesn't give me the vibe. Better it.”")


def soon(days, months):
    """How far off a payout is, in words: days for a fortnight, weeks for three months, then months and years."""
    def n(x, w):
        return f"{x} {w}{'' if x == 1 else 's'}"
    if days < 14:
        return n(days, "day")
    if days < 98:
        return n(days // 7, "week")
    whole = months - 1 if days < months * 30.4 - 8 else months
    if whole < 12:
        return n(whole, "month")
    return n(whole // 12, "year") + (f" {n(whole % 12, 'month')}" if whole % 12 else "")


def pays(items, total, more):
    assert items[-1].so_far == total == sum(p.gets for p in items)
    return {"total": total, "more": more, "items": [
        {"name": p.name, "whose": p.whose, "day": p.day, "gets": p.gets, "sofar": p.so_far, "month": p.month, "note": p.note,
         "soon": soon(p.days, p.month)} for p in items]}


LONG = ("Fixed deposit, five-year, interest paid at the end · Lotus Bank, Park Road (…2041)", "Venkatalakshmi Ramanathan and Akash")
SETS = {
    "close": pays(CLOSE, CLOSE_TOTAL, CLOSE_MORE),
    "spread": pays(SPREAD, SPREAD_TOTAL, SPREAD_MORE),
    "one": pays(SPREAD[:1], SPREAD[0].so_far, 0),
    "long": pays([p._replace(name=LONG[0].replace("2041", p.name[-5:-1]), whose=LONG[1]) for p in CLOSE], CLOSE_TOTAL, CLOSE_MORE),
}
for key, items in (("close", CLOSE), ("spread", SPREAD)):  # the page's own script reads the days too
    figures.SETS[key] = figures.state(maturing=[(datetime.strptime(p.day, "%d %b %Y").date().isoformat(), p.name, p.gets, p.gets, p.whose) for p in items])

CSS = (OLD / "home_a.css").read_text() + (HERE / "pay_b.css").read_text()
JS = (OLD / "home_a.js").read_text() + f"\nwindow.PB_SETS = {json.dumps(SETS, ensure_ascii=False, separators=(',', ':'))};\n" + (HERE / "pay_b.js").read_text()


def ctl(at=0):
    return f'<div class="pb-ctl"><button type="button">Play again</button><label>Month <input type="range" min="0" max="18" step="1" value="{at}" aria-label="The month Home shows"><output>Today</output></label></div>'


def page(pay="close", at=0, show=False):
    return f'<div class="ha" data-set="{pay}" data-pay="{pay}" data-at="{at}"{" data-show" if show else ""}></div>'


def b(fid, name, w=1440, theme="light", pay="close", at=0, **kw):
    cap = f"Browser · Paying out 1b · {name} · {theme.capitalize()}"
    return col(fid, cap, ctl(at) + web(cap, w, theme, page(pay, at), **kw))


def i(fid, name, theme="light", pay="close", at=0, **kw):
    cap = f"iPhone · Paying out 1b · {name} · {theme.capitalize()}"
    return col(fid, cap, ctl(at) + iphone(cap, theme, page(pay, at, True), **kw))


def one(fid, name, pay="close", at=0, theme="light", w=390, hide=False):
    """The card alone, at the width it has on that screen."""
    cap = f"Card · Paying out 1b · {name} · {theme.capitalize()}"
    wide = " wide" if w == 453 else ""
    return col(fid, cap, ctl(at) + f'<div class="bf-none pf p{w} mp t-{theme}{" hide" if hide else ""}" data-mo-frame-root="1" data-screen-label="{cap}"><div class="hm"><div class="ha" data-pay="{pay}" data-at="{at}"><section class="mp-card ha-c ha-pay{wide}"></section></div></div></div>')


def notes(*ps):
    return '<div class="bnotes">' + "".join(f"<p>{x}</p>" for x in (OPTION, *ps)) + "</div>"


OPTION = "<b>MA-481, option 1b of three, 25 Dec 2026.</b> Waiting for Arun's pick. It replaces the card Paying out next that MA-477 drew; nothing else on Home changes."
LEAD = "What is coming is a pile of money that grows from left to right. Each payout is a step up; the ball is the month Home shows, and it climbs as you move that month."
PILE = "<b>The pile.</b> Each payout is a slab as thick as its money. It starts at its own step and stays in the pile under every later one, so the top of the stairs is all of it. £18 is a sliver and £6,240 is more than half the pile: big money looks big. The steps are as wide as each other, whatever the days between them, so five in a week read as well as five in 17 months."
READ = "<b>Touch it.</b> Slide along the steps, or hover: the pile opens at the one under the finger, the figure rolls to what will be in by that day, and its card below comes to the front. Swipe the cards and the steps answer. Each card opens its record; with a mouse, so does a click on the step. Arrow keys step; Escape lets go."
CLIMB = "<b>Move Home's month.</b> The ball walks and hops up to that month, and each slab it lands on fills from outline to solid. Slide back and it climbs down. The day under it changes its year for a tick and the word Paid, so colour is never the only sign."
ARRIVE = "<b>Arriving.</b> The steps rise out of one another, each amount lands on its step 45 ms behind it, and the figure rolls up with them: about a second, once. Only the last payout landing gives the ball a small bounce. Under Reduce Motion everything is simply there."
DAYS = "<b>The days.</b> One for each day, however many pay out on it, and each goes to its month on Home's line. The violet is Deposits' own, as in What we own; the coral stays with what is owed."
SMALL = "<b>A sliver has a least thickness.</b> An £18 step is drawn 5 px thick, or it could not be seen; every amount is written on its step."

web_sections = [
    section("b1", "1b", "Rising steps, on Home", LEAD, row(
        b("1b-desk", "Laptop 1440"),
        b("1b-phone", "Phone 390", 390),
        b("1b-desk-dark", "Laptop 1440", 1440, "dark"),
        b("1b-phone-dark", "Phone 390", 390, "dark"),
    ) + notes(PILE, READ, CLIMB, ARRIVE, DAYS, SMALL), tag="MA-481"),
    section("b2", "1b", "Its states", "The card alone, at the width it has on a phone unless its name says otherwise. Each one works: move its month, slide along it, play it again.", row(
        one("1b-rest", "At rest"),
        one("1b-none", "Feb 2027, nothing paid yet", at=2),
        one("1b-some", "Sep 2027, some paid", "spread", 9),
        one("1b-all", "Apr 2027, all paid", at=4),
        one("1b-spread", "Payouts across 17 months", "spread", theme="dark"),
        one("1b-one", "One payout only", "one"),
        one("1b-hide", "Amounts hidden", "spread", 6, hide=True),
        one("1b-long", "Long names", "long", theme="dark"),
        one("1b-320", "Phone 320", "spread", 6, w=320),
        one("1b-320-close", "Phone 320, five in a week", w=320, theme="dark"),
        one("1b-wide", "Laptop's card, across 17 months", "spread", w=453),
        one("1b-wide-some", "Laptop's card, Jan 2028", "spread", 13, "dark", 453),
    ) + notes(
        "<b>Nothing paid yet.</b> The ball has walked towards the first step and the words under it say the month it stands in.",
        "<b>All paid.</b> The whole pile is solid. The words say where the rest are: 3 more in Assets, or that no others are listed yet.",
        "<b>One payout.</b> One step up from today's ground, and its card takes the full width.",
        "<b>Amounts hidden.</b> Every figure is the mask, on the steps, in the corner and in what a screen reader says. The shapes and the days stay, as on the rest of Home.",
        "<b>Long names</b> take two lines, then an ellipsis. On the narrowest phone an amount over five figures shortens on its step; its card keeps it whole."), tag="MA-481"),
]
ios_sections = [
    section("b1", "1b", "Rising steps, on the iPhone", LEAD, row(
        i("1b-ios", "At rest"),
        i("1b-ios-dark", "At rest", "dark"),
        i("1b-ios-some", "Sep 2027, some paid", "light", "spread", 9),
        i("1b-ios-all", "Apr 2027, all paid", "dark", at=4),
    ) + notes(PILE, READ, CLIMB, ARRIVE, DAYS, SMALL,
              "<b>In the iPhone app.</b> A light tick as the finger crosses each step, and one success tap when the last payout lands. The cards are a paging scroll view; the ball and the slabs move with .smooth, the last landing with .bouncy. Boards only: no iOS code until Arun says."), tag="MA-481"),
]


def ours(folder, name):
    """The kit's canvas opens with MA-477's own request: this round has its own."""
    f = DESIGN / folder / f"{name}.dc.html"
    t = f.read_text()
    a = t.index('<a class="dv-tid" href="#t0">MA-477</a>')
    t = t[:a] + t[a:].replace("MA-477</a>", "MA-481</a>", 1)
    a = t.index('<p class="dv-intro">Arun, 24 Dec 2026')
    f.write_text(t[:a] + f'<p class="dv-intro">Arun, 25 Dec 2026: <b>{ASK}</b></p>' + t[t.index("</p>", a) + 4:])


TRY = "Try it: slide along the steps, swipe the cards, tap a day, or move the month above each frame. Play again shows the arrival."
write("app-v1", "Web v6 · Paying out 1b", "Paying out 1b: Rising steps", web_sections, CSS, JS, ("close", "spread"), lead=TRY)
write("ios-v1", "iPhone v6 · Paying out 1b", "Paying out 1b on the iPhone: Rising steps", ios_sections, CSS, JS, ("close", "spread"), lead=TRY)
ours("app-v1", "Web v6 · Paying out 1b")
ours("ios-v1", "iPhone v6 · Paying out 1b")

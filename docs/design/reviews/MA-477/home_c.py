"""MA-477, option 1c: three figures, one chart. python3 -B home_c.py writes both boards."""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "kit"))
from frame import col, iphone, row, section, web, write  # noqa: E402

CSS, JS = (HERE / "home_c.css").read_text(), (HERE / "home_c.js").read_text()


def hd(**state):
    return '<div class="hd"' + "".join(f' data-{k}="{v}"' for k, v in state.items()) + "></div>"


def notes(*points):
    return '<div class="bnotes">' + "".join(f"<p>{p}</p>" for p in points) + "</div>"


LEAD = "Total wealth, Owed and Net worth stand at the top together, and each is a tab: pick one and the picture beside or under it becomes that figure’s own. Small tiles below open where they are, one at a time."
FINGER = "<b>Finger on the Owed line.</b> Sideways reads the line, month by month, and never turns the page; up or down scrolls. A tap leaves the marker there. To turn the page: tap a figure, tap a dot, or swipe anywhere else on the white card, the read-out, the dots and the list included."

NOT_PICKED = "<b>Not picked.</b> MA-477: Arun picked 1a, Pick a month, on 24 Dec 2026. This option stays as the record of the round; nothing is built from it."

web_sections = [
    section("1c", "1c", "Three figures, one chart", LEAD, row(
        col("1c-desk", "Laptop, 1440, light. Total wealth is picked first", web("Home 1c, 1440", 1440, "light", hd())),
        col("1c-phone", "Phone web, 390, light", web("Home 1c, 390", 390, "light", hd())),
    ) + row(
        col("1c-desk-dark", "Laptop, 1440, dark", web("Home 1c, 1440 dark", 1440, "dark", hd())),
        col("1c-phone-dark", "Phone web, 390, dark", web("Home 1c, 390 dark", 390, "dark", hd())),
    )),
    section("1c-use", "1c", "In use", "Already set, so a still picture shows each. All of them are live.", row(
        col("1c-read-phone", "Owed, read at Aug 2032, 390", web("Home 1c, Owed read, 390", 390, "light", hd(tab=1, at=68))),
        col("1c-read-desk", "Owed, read at Aug 2032, 1440", web("Home 1c, Owed read, 1440", 1440, "light", hd(tab=1, at=68))),
    ) + row(
        col("1c-tile", "A tile open, 390", web("Home 1c, a tile open, 390", 390, "light", hd(open=2))),
        col("1c-net", "Net worth picked, 390", web("Home 1c, Net worth, 390", 390, "light", hd(tab=2))),
        col("1c-hide", "Hide amounts, 390", web("Home 1c, amounts hidden, 390", 390, "light", hd(), hide=True)),
        col("1c-none", "Nothing owed, 390", web("Home 1c, nothing owed, 390", 390, "light", hd(tab=1, none=1))),
    ) + row(
        col("1c-net-desk", "Net worth picked and a tile open, 1440", web("Home 1c, Net worth, 1440", 1440, "light", hd(tab=2, open=2))),
    ) + notes(
        NOT_PICKED,
        "<b>A touch.</b> A figure or a dot turns the page; a slice or its row picks it and lists its records; a loan lights its own part of the line; a step says what is left after it; a tile opens in place and shuts from its cross, its Close button or Escape.",
        FINGER,
        "<b>Laptop.</b> The three pictures cross-fade in one place, so the page never jumps. The pointer reads the line; arrow keys move by a month, Page Up and Page Down by a year; the Year buttons do it without dragging.",
        "<b>From the records.</b> Each loan’s rate, payment and end date. Years ahead hold what is owned at today’s value. The loan with no end date stays as a flat, dashed part.",
        "<b>Gives up.</b> One picture at a time: the falling line and the donut are never seen together. Open buttons on this board only say where they go.",
    )),
]
ios_sections = [
    section("1c", "1c", "Three figures, one chart", LEAD, row(
        col("1c-ios", "iPhone, light", iphone("Home 1c, iPhone", "light", hd())),
        col("1c-ios-dark", "iPhone, dark", iphone("Home 1c, iPhone dark", "dark", hd())),
        col("1c-ios-read", "Owed, read at Aug 2032", iphone("Home 1c, iPhone, Owed read", "light", hd(tab=1, at=68))),
        col("1c-ios-hide", "Hide amounts", iphone("Home 1c, iPhone, amounts hidden", "light", hd(), hide=True)),
    ) + notes(
        NOT_PICKED,
        "<b>A touch.</b> The white card pages sideways between the three pictures, with dots under it. A tap on a figure goes straight there. Tiles open where they are.",
        FINGER,
        "<b>Haptics, in the iPhone app only</b> (a browser on an iPhone has none). A light tick on each year crossed while reading the line; a firmer one when a slice, a loan or a step is picked, and when the page settles. Nothing depends on them.",
        "<b>From the system.</b> Content is solid; glass is only the bars. The line starts 36 pt from the edge, so the back swipe is safe. Under Reduce Motion the pages and figures change with no slide or roll.",
        "<b>Gives up.</b> One picture at a time, and two swipes to reach Net worth without the tabs.",
    )),
]
write("app-v1", "Web v5 · Home 1c", "Home, more interactive: 1c", web_sections, CSS, JS)
write("ios-v1", "iPhone v5 · Home 1c", "Home, more interactive: 1c, on the iPhone", ios_sections, CSS, JS)

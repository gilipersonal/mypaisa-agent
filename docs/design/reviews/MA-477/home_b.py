"""MA-477, option 1b "Touch any piece": python3 docs/design/reviews/MA-477/home_b.py writes both boards."""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "kit"))
from frame import col, iphone, row, section, web, write  # noqa: E402

CSS, JS = (HERE / "home_b.css").read_text(), (HERE / "home_b.js").read_text()


def page(set=""):
    card = lambda c, n: f'<section class="mp-card hb-card {c}" aria-label="{n}"></section>'  # noqa: E731
    return (
        f'<div class="hb"{" " + set if set else ""}><section class="mp-hero hb-hero" aria-label="Total wealth"></section>'
        f'<div class="hb-cols"><div class="hb-col">{card("hb-story", "The piece picked")}{card("hb-big", "Largest")}</div>'
        f'<div class="hb-col">{card("hb-years", "What we owe over the years")}{card("hb-next", "Paying out next")}</div></div></div>'
    )


NOT_PICKED = "<p><b>Not picked.</b> MA-477: Arun picked 1a, Pick a month, on 24 Dec 2026. This option stays as the record of the round; nothing is built from it.</p>"
NEEDS = (
    "<p><b>Needs from the records:</b> which loan was taken for which home. Today that link is only in the names, and “Without it” and “Owed on it” stand on it. A payout also needs its deposit's record.</p>"
    "<p><b>Honest drawing:</b> the striped part is the loan with no end date; it is flat on the chart and never in “clear by”. A loan too small to see is drawn 2 px wide, so it is a little larger than its share.</p>"
    "<p><b>Gives up:</b> the falling line leaves the headline for the card under it, there is no donut, and one person or one country is chosen at a time, not both.</p>"
)
WEB_NOTES = (
    '<div class="bnotes">' + NOT_PICKED + '<p><b>A touch:</b> tap a piece, its row or its chip and both bars light it with its own loan or home; the panel under the bars tells its story. Slide along a bar to walk through the pieces. Tap it again, Close, or Show all to go back.</p>'
    "<p><b>Without it:</b> the piece lifts out with its own loan, the bars close up and every figure rolls. Tap the dashed gap to put it back.</p>" + NEEDS + "</div>"
)
IOS_NOTES = (
    '<div class="bnotes">' + NOT_PICKED + '<p><b>A touch:</b> tap a piece or slide along a bar; the panel under the bars, always in the same place, becomes that piece\'s story. A pick from a card lower down brings the bars back into view.</p>'
    "<p><b>Haptics, in the iPhone app only</b> (a browser on an iPhone has none): a firm tick on picking or lifting out, a light one on each year crossed on a line. Nothing depends on them.</p>" + NEEDS + "</div>"
)
LEAD = "The headline is the balance itself: two bars on one scale, what we own over what we owe, and the gap at the end is the net worth. Touch any piece and the page is about that piece."

write("app-v1", "Web v5 · Home 1b", "Home 1b: touch any piece", [
    section("b1", "1b", "The page", LEAD, row(col("1b-desk", "Laptop, 1440 · light", web("Home 1b, laptop, light", 1440, "light", page())), col("1b-phone", "Phone, 390 · light", web("Home 1b, phone, light", 390, "light", page())))
            + row(col("1b-desk-dark", "Laptop, 1440 · dark", web("Home 1b, laptop, dark", 1440, "dark", page())), col("1b-phone-dark", "Phone, 390 · dark", web("Home 1b, phone, dark", 390, "dark", page()))) + WEB_NOTES),
    section("b2", "1b", "In use", "The same page part way through. Every frame is still live.", row(
        col("1b-use-desk", "Property picked · 1440", web("Home 1b, Property picked, laptop", 1440, "light", page('data-pick="Property"'))),
        col("1b-use-phone", "Property picked · 390", web("Home 1b, Property picked, phone", 390, "light", page('data-pick="Property"'))))
        + row(col("1b-without", "Without it: the mortgaged home lifted out · 390", web("Home 1b, without the home, phone", 390, "light", page('data-pick="Home, Reading" data-out="1"'))),
              col("1b-read", "Akash, the mortgage picked, read at Aug 2038 · 390", web("Home 1b, a loan read, phone", 390, "light", page('data-who="Akash" data-pick="Mortgage, Reading" data-read="140"'))),
              col("1b-hide", "Hide amounts · 390", web("Home 1b, amounts hidden, phone", 390, "light", page(), hide=True)),
              col("1b-none", "Nothing owed · 390", web("Home 1b, nothing owed, phone", 390, "light", page('data-clear="1"'))))),
], CSS, JS)

write("ios-v1", "iPhone v5 · Home 1b", "Home 1b: touch any piece, on the iPhone", [
    section("b1", "1b", "The page", LEAD, row(col("1b-ios", "iPhone · light", iphone("Home 1b, iPhone, light", "light", page())), col("1b-ios-dark", "iPhone · dark", iphone("Home 1b, iPhone, dark", "dark", page())),
                                              col("1b-ios-use", "iPhone · Property picked", iphone("Home 1b, iPhone, Property picked", "light", page('data-pick="Property"'))),
                                              col("1b-ios-without", "iPhone · without the home and its mortgage", iphone("Home 1b, iPhone, without the home", "dark", page('data-pick="Home, Reading" data-out="1"'))),
                                              col("1b-ios-hide", "iPhone · Hide amounts", iphone("Home 1b, iPhone, amounts hidden", "light", page(), hide=True))) + IOS_NOTES),
], CSS, JS)

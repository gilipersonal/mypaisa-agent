"""MA-477 option 1a, "Pick a month": builds both boards. `python3 home_a.py`"""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "kit"))
from frame import col, iphone, row, section, web, write  # noqa: E402

CSS, JS = (HERE / "home_a.css").read_text(), (HERE / "home_a.js").read_text()
AUG32 = (2032 - 2026) * 12 + 8 - 12  # Aug 2032, counted from Dec 2026


def body(at=0, owe=True):
    return f'<div class="ha" data-at="{at}" data-owe="{"some" if owe else "none"}"></div>'


def notes(*ps):
    return '<div class="bnotes">' + "".join(f"<p>{p}</p>" for p in ps) + "</div>"


LEAD = "The line of what is owed is the page's one control. Slide along it, tap a loan's end or step a year, and the whole page goes to that month and stays there until Back to today."
NEEDS = "<b>Needs from the records.</b> Each loan's rate, payment and last payment, and each deposit's date and amount: all on record. The loan with no end date stays flat and is named. A month ahead assumes every payment is made and keeps total wealth at today's value; the page says both."
GIVES = "<b>Gives up.</b> What we own does not grow with the month, so net worth ahead rises only as loans are paid. The older app's growth card is left out: it needs growth rates. The three cards about what we own show today's values at any month."

web_sections = [
    section("a1", "1a", "Pick a month", LEAD, row(
        col("1a-desk", "Laptop · 1440 · light", web("Home 1a laptop light", 1440, "light", body())),
        col("1a-phone", "Phone web and PWA · 390 · light", web("Home 1a phone light", 390, "light", body())),
        col("1a-desk-dark", "Laptop · 1440 · dark", web("Home 1a laptop dark", 1440, "dark", body())),
        col("1a-phone-dark", "Phone web and PWA · 390 · dark", web("Home 1a phone dark", 390, "dark", body())),
    ) + notes(
        "<b>A finger.</b> Sideways on the line reads it; letting go keeps the month; up or down scrolls the page and changes nothing. A loan's end, a deposit's date and the year arrows go to a month without sliding.",
        "<b>A mouse and keys.</b> Hover previews, a click keeps, leaving goes back. Arrow keys step a month, Page Up and Page Down a year, Escape goes back to today.",
        "<b>One pick, three cards.</b> Tap a kind, a member or a country, and What we own, Whose it is and Largest all show that part. Tap it again, or Show all, to let go. Each card's link opens its page; the board only says which.",
        NEEDS, GIVES)),
    section("a2", "1a", "In use", "The same page, already part-way through.", row(
        col("1a-desk-month", "Laptop · Aug 2032 picked", web("Home 1a laptop, Aug 2032", 1440, "light", body(AUG32))),
        col("1a-phone-month", "Phone · Aug 2032 picked", web("Home 1a phone, Aug 2032", 390, "light", body(AUG32))),
        col("1a-phone-hide", "Phone · Hide amounts", web("Home 1a phone, amounts hidden", 390, "light", body(), hide=True)),
        col("1a-phone-none", "Phone · nothing owed", web("Home 1a phone, nothing owed", 390, "light", body(owe=False))),
    ) + notes(
        "<b>Hide amounts</b> covers every figure, on the page and in what a screen reader says. Shapes, dates and percentages stay.",
        "<b>Nothing owed.</b> There is no line to slide, so the panel says so and the dates of deposits are plain text.")),
]
ios_sections = [
    section("a1", "1a", "Pick a month", LEAD, row(
        col("1a-ios", "iPhone · light", iphone("Home 1a iPhone light", "light", body())),
        col("1a-ios-dark", "iPhone · dark", iphone("Home 1a iPhone dark", "dark", body())),
        col("1a-ios-month", "iPhone · Aug 2032 picked", iphone("Home 1a iPhone, Aug 2032", "light", body(AUG32))),
        col("1a-ios-hide", "iPhone · Hide amounts", iphone("Home 1a iPhone, amounts hidden", "light", body(), hide=True)),
    ) + notes(
        "<b>A finger.</b> Sideways on the line reads it and letting go keeps the month; up or down scrolls. The line starts well clear of the edge, so the back swipe works.",
        "<b>The month stays in reach.</b> Once the panel has scrolled away, a small solid bar at the top keeps the month, the year arrows and Back to today.",
        "<b>Haptics, in the iPhone app only.</b> A light tick on each year crossed, a firmer one when a month is kept. A browser on an iPhone has none, and nothing depends on them.",
        NEEDS, GIVES)),
]

write("app-v1", "Web v5 · Home 1a", "Home, option 1a: Pick a month", web_sections, CSS, JS)
write("ios-v1", "iPhone v5 · Home 1a", "Home on the iPhone, option 1a: Pick a month", ios_sections, CSS, JS)

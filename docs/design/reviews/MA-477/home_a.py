"""MA-477, 1a "Pick a month", picked by Arun on 24 Dec 2026: builds its three boards. `python3 home_a.py`"""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "kit"))
from frame import col, ipad, iphone, row, section, web, write  # noqa: E402

CSS, JS = (HERE / "home_a.css").read_text(), (HERE / "home_a.js").read_text()
AUG32 = (2032 - 2026) * 12 + 8 - 12  # Aug 2032, counted from Dec 2026
JUL30 = (2030 - 2026) * 12 + 7 - 12


def body(at=0, state="today", down=0, pick=""):
    """A live page: home_a.js draws the household kit/figures.py calls `state`, with the kind `pick` already picked."""
    more = (f' data-down="{down}"' if down else "") + (f' data-pick="{pick}"' if pick else "")
    return f'<div class="ha" data-set="{state}" data-at="{at}"{more}></div>'


# ---- the three pages that hold no figures: drawn whole here, with no script ----
def sk(w, h, more="", cls=""):
    return f'<i class="ha-sk{" " + cls if cls else ""}" style="width:{w};height:{h}px;{more}"></i>'


def _shape(title, cls, rows):
    return (f'<section class="mp-card ha-c {cls}"><div class="ha-h"><h2 class="mp-hl ttl">{title}</h2></div>'
            f'<div class="ha-sub">{sk("150px", 12)}</div>{rows}</section>')


def reading():
    loan = f'<div class="ha-loan"><span class="ha-n">{sk("70%", 14)}</span><span class="ha-v">{sk("72px", 14)}</span><span class="ha-bar" style="background:none">{sk("100%", 10)}</span><span class="ha-s">{sk("84px", 12)}</span><span class="ha-e">{sk("104px", 28, "border-radius:14px;margin-left:auto")}</span></div>'
    pay = f'<div class="ha-p">{sk("24px", 24, "border-radius:50%;grid-row:1 / span 2")}<span class="ha-n">{sk("64%", 14)}</span><span class="ha-v">{sk("60px", 14, "margin-left:auto")}</span><span class="ha-s">{sk("48px", 12)}</span><span class="ha-e">{sk("92px", 28, "border-radius:14px")}</span></div>'
    kind = f'<div class="ha-kr">{sk("12px", 12, "border-radius:4px")}<span class="ha-n">{sk("60%", 14)}</span><span class="ha-v">{sk("64px", 14)}</span><span class="ha-pc">{sk("26px", 12, "margin-left:auto")}</span></div>'
    bar = f'<div class="ha-wr"><span class="ha-n">{sk("40%", 14)}</span><span class="ha-v">{sk("70px", 14, "margin-left:auto")}</span><span class="ha-bar" style="background:none">{sk("100%", 10)}</span><span class="ha-pc">{sk("26px", 12, "margin-left:auto")}</span></div>'
    rec = f'<div class="ha-rec">{sk("12px", 12, "border-radius:4px")}<span class="ha-n">{sk("62%", 14, "margin:3px 0 7px")}{sk("44%", 12)}</span><span class="ha-v">{sk("64px", 14)}</span></div>'
    stats = "".join(f'<div><dt>{n}<small>{s}</small></dt><dd>{sk("78px", 18, "margin:2px 0")}</dd></div>'
                    for n, s in (("Ready to spend", "cash and investments"), ("At maturity", "once every deposit pays out"), ("Still to come", "from deposits")))
    panel = (f'<div class="ha-l"><div class="ha-tot"><div class="ha-tl"><span class="mp-sub mp-w6">Total wealth</span></div><div class="ha-big">{sk("min(72%, 300px)", 38, "margin:6px 0;display:inline-block;vertical-align:top")}</div>'
             f'<div class="ha-ccy">{sk("100%", 44) * 3}</div></div><dl class="ha-stats">{stats}</dl></div>'
             f'<div class="ha-r"><div class="ha-ctl" style="padding-left:8px">{sk("180px", 32, "border-radius:16px")}</div><dl class="ha-figs"><div><dt>Owed</dt><dd>{sk("110px", 22, "margin:3px 0")}</dd></div><div><dt>Net worth</dt><dd>{sk("110px", 22, "margin:3px 0")}</dd></div></dl>'
             f'<div class="ha-plot">{sk("100%", 0, "height:100%", "ha-skp")}</div><div class="ha-ax">{sk("100%", 12)}</div><div class="ha-ends">{sk("100%", 44) * 4}</div><div class="ha-foot">{sk("60%", 12, "margin:12px 0")}</div></div>')
    return (f'<div class="ha ha-wait" aria-hidden="true"><section class="mp-hero ha-top-panel">{panel}</section><div class="ha-grid">'
            + _shape("What is left on each loan", "ha-loans", f'<div class="ha-rows">{loan * 5}</div>')
            + _shape("Paying out next", "ha-pay", f'<div class="ha-rows">{pay * 5}</div>')
            + _shape("What we own", "ha-own", f'<div class="ha-dn"><div class="ha-ring"></div></div><div class="ha-list">{kind * 5}</div>')
            + _shape("Whose it is", "ha-who", f'<div class="ha-list">{bar * 5}</div>')
            + _shape("Largest", "ha-top", f'<div class="ha-list">{rec * 7}</div>')
            + '</div></div><p class="ha-live" role="status">Reading the household’s figures…</p>')


UNREAD = ('<div class="ha"><div class="mp-card ha-say" role="alert"><h2 class="mp-hl">Home could not be read</h2>'
          '<p class="mp-foot mp-ink2">Nothing is lost: the records are as they were. Try again in a moment.</p>'
          '<button type="button" class="mp-btn mp-btn-tinted mp-btn-small">Try again</button></div></div>')
ICONS = {
    "piggy": "M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z M16 10h.01 M2 8v1a2 2 0 0 0 2 2h1",
    "house": "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8 M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    "bank": "M10 18v-7 M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z M14 18v-7 M18 18v-7 M3 22h18 M6 18v-7",
    "file": "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z M14 2v5a1 1 0 0 0 1 1h5 M10 9H8 M16 13H8 M16 17H8",
    "chat": "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719",
}


def tile(i):
    return f'<span class="mp-icontile mp-neutral"><svg class="lc lc-s" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICONS[i]}"></path></svg></span>'


def empty():
    """Today's Home for a household with no records, its words the app's own; nothing of 1a shows until there is a record."""
    ways = (("piggy", "A savings account or cash", "Which bank, and roughly how much"), ("house", "A property, in the UK or India", "Where, whose, and what it is worth to you"),
            ("bank", "A loan, a mortgage or a card", "Who lends, the payment, and when it ends"), ("file", "A statement or a screenshot", "A PDF, CSV or picture; the agent reads it and asks"))
    ring = ('<div class="hc-ringw"><div class="hc-ring" style="width:188px;height:188px"><svg width="188" height="188" viewBox="0 0 188 188" aria-hidden="true"><circle class="hc-trk" cx="94" cy="94" r="80" stroke-width="18"></circle>'
            '<circle class="hc-trk" cx="94" cy="94" r="61" stroke-width="8"></circle></svg><div class="hc-ringc"><span class="mp-sub mp-w6">No records</span><span class="mp-foot mp-ink2">yet</span></div></div></div>')
    return ('<div class="ha ha-stack"><section class="mp-hero"><span class="mp-over mp-hero-2">Net worth · Thu 24 Dec</span><p class="mp-sub">Tell MyPaisa about one thing you own or owe, in your own words. The engine does the sums.</p>'
            '<p class="mp-foot mp-hero-2">£1 = ₹110.18 · ECB reference rate, Wed 23 Dec · prices at the Wed 23 Dec close</p></section>'
            f'<section class="mp-card cpad hc-band"><div class="ctl"><span class="mp-hl">What we own and owe</span><span class="mp-foot mp-ink2">No records yet</span></div><div class="hc-a hc-a2">{ring}<div class="hc-msg">{tile("chat")}<div class="hc-msgt"><span class="mp-sub mp-w6">Nothing here yet</span><span class="mp-foot mp-ink2">Tell MyPaisa about one thing you own or owe, in your own words. The ring fills as records arrive; nothing is added on this screen.</span></div><button type="button" class="mp-btn mp-btn-tinted mp-btn-small">Open the chat</button></div></div></section>'
            '<section class="mp-card cpad"><div class="ctl"><span class="mp-hl">Say it the way you would to a friend</span><span class="mp-foot mp-ink2">in the chat</span></div>'
            '<p class="mp-foot mp-ink2 pp">"£5,000 in savings, instant access." "Our flat in Pune, bought for 65 lakh in 2015." "The mortgage, £1,456 a month." The agent asks only what is missing, one thing at a time, and nothing is saved until you Confirm.</p>'
            '<p class="mp-foot mp-ink2 pp">Your net worth, each country, each member, what is liquid and what is due will build here as records arrive, in pounds or rupees.</p></section>'
            '<section class="mp-card cpad"><div class="ctl"><span class="mp-hl">Or start from one of these</span><span class="mp-foot mp-ink2">each opens the chat</span></div><div class="ha-start">'
            + "".join(f'<button type="button">{tile(i)}<span><b>{a}</b><small>{b}</small></span><em>Open in chat</em></button>' for i, a, b in ways)
            + '</div><p class="mp-foot mp-ink2 pp">No form here creates a record: each of these starts a conversation, and only Confirm saves.</p></section></div>')


# ---- the boards: a caption is the board's name in the plan, and its frame's label ----
def b(fid, name, w=1440, theme="light", inside=None, **kw):
    cap = f"Browser · Home 1a · {name} · {theme.capitalize()}"
    return col(fid, cap, web(cap, w, theme, inside or body(), **kw))


def i(fid, name, theme="light", inside=None, **kw):
    cap = f"iPhone · Home 1a · {name} · {theme.capitalize()}"
    return col(fid, cap, iphone(cap, theme, inside or body(), **kw))


def p(fid, name, way="l", theme="light", inside=None, **kw):
    cap = f"iPad · Home 1a · {name} · {theme.capitalize()}"
    return col(fid, cap, ipad(cap, way, theme, inside or body(), **kw))


def notes(*ps):
    return '<div class="bnotes">' + "".join(f"<p>{x}</p>" for x in (PICKED, *ps)) + "</div>"


PICKED = "<b>MA-477. Picked 24 Dec 2026</b> by Arun: “1a: Pick a month”. This board is the spec the page is built to; docs/backend/home-month-design.md says where each figure comes from."
LEAD = "The line of what is owed is the page's one control. Slide along it, tap a loan's end or step a year, and the whole page goes to that month and stays there until Back to today."
NEEDS = "<b>From the records.</b> Each loan's rate, payment and last payment, and each deposit's date and amount. The loan with no end date stays flat and is named. A month ahead assumes every payment is made and keeps total wealth at today's value; the page says both."
GIVES = "<b>Gives up.</b> What we own does not grow with the month, so net worth ahead rises only as loans are paid. The three cards about what we own show today's values at any month."
NAMES = "<b>A name opens its record.</b> A loan's, a deposit's and each name under Largest. In the round's boards a loan's and a deposit's name did nothing; the build makes them links, so these do too. The date beside the name still goes to its month. On the board a link only says where it goes."
BARS = "<b>A loan's bar</b> is what is left against what is owed on it today. Today every one would be full, so it is a thin quiet line and the card says once that a bar empties as its loan is paid. With a month picked it grows, and the paid part is empty track. A loan that stays as it is has a dashed line, then stripes."
FIT = "<b>Head on a narrow phone.</b> At 360 the currency and appearance pills drop their arrows; at 320 the name drops its own and the currency is its coin alone. All four stay on one row, 44 px high, and each keeps its full spoken name."

LONG = "<b>More than five loans.</b> The long-list rule (MA-465): five or fewer stay whole; past five, What is left on each loan keeps its first three and “Show all 8 loans” opens them all in a sheet over the page, as Web v4 · Long lists draws it. The line, the buttons under it and the card's total still count every loan."

OWES = "<b>More owed than owned.</b> Net worth has a minus sign, the bar is all owed, what is ours reads 0% and what is owed keeps its true figure, here 136%. Slide along the line and net worth comes back above zero as the loans are paid."
KIND = "<b>Pensions picked.</b> What we own keeps its whole ring and total, with Pensions lit and the card's link now Pensions. Whose it is and Largest show only the pensions. Show all, on each of the three cards, lets go. The panel does not change."
TITLE = "<b>Total wealth opens Assets</b>, as Debts opens Debts. The words are the link, with the same chevron; the underline comes on hover and focus only. Spoken as “Total wealth, open Assets”."
INSTEAD = "In the browser this board supersedes Web v4 · Dashboard and Web v4 · Home charts, but for the empty Home and Invested against owed (MA-359), which stand; Invested against owed is hidden until its backend lands."

web_sections = [
    section("a1", "1a", "Pick a month", LEAD, row(
        b("1a-desk", "Laptop 1440"),
        b("1a-phone", "Phone 390", 390),
        b("1a-desk-dark", "Laptop 1440", 1440, "dark"),
        b("1a-phone-dark", "Phone 390", 390, "dark"),
    ) + notes(
        "<b>A finger.</b> Sideways on the line reads it; letting go keeps the month; up or down scrolls the page and changes nothing. A loan's end, a deposit's date and the year arrows go to a month without sliding.",
        "<b>A mouse and keys.</b> Hover previews, a click keeps, leaving goes back. Arrow keys step a month, Page Up and Page Down a year, Escape goes back to today.",
        "<b>One pick, three cards.</b> Tap a kind, a member or a country, and What we own, Whose it is and Largest all show that part. Tap it again, or Show all, to let go.",
        TITLE, NAMES, BARS, NEEDS, GIVES)),
    section("a2", "1a", "In use", "The same page, already part-way through.", row(
        b("1a-desk-month", "Aug 2032 picked, laptop", inside=body(AUG32)),
        b("1a-phone-month", "Aug 2032 picked, phone", 390, inside=body(AUG32)),
        b("1a-phone-hide", "Hide amounts, phone", 390, hide=True),
        b("1a-phone-320", "Phone 320", 320),
        b("1a-phone-360", "Phone 360", 360, "dark"),
        b("1a-desk-kind", "Pensions picked, laptop", inside=body(pick="Pensions")),
        b("1a-phone-kind", "Pensions picked, phone", 390, "dark", body(pick="Pensions")),
    ) + notes(KIND, "<b>Hide amounts</b> covers every figure, on the page and in what a screen reader says. Shapes, dates and percentages stay.", FIT)),
    section("a3", "1a", "Before the figures, and without them", "While the page is read, when it cannot be, and before there is any record.", row(
        b("1a-desk-read", "Reading, laptop", inside=reading(), day=False),
        b("1a-phone-read", "Reading, phone", 390, "dark", reading(), day=False),
        b("1a-phone-unread", "Could not be read, phone", 390, inside=UNREAD, day=False),
        b("1a-desk-empty", "No records, laptop", inside=empty()),
        b("1a-phone-empty", "No records, phone", 390, inside=empty()),
    ) + notes(
        "<b>Reading.</b> The words that never change are there at once; only figures, names and rows are shapes, each where its card will put it, so nothing jumps. They breathe three times at most, and stand still under Reduce Motion.",
        "<b>Could not be read.</b> The app's own words and one button. The head's pills still answer.",
        "<b>No records.</b> Today's empty Home, unchanged. Pick a month begins with the first record.")),
    section("a4", "1a", "When the loans are different", "What the panel and the loans card do when there is no line, or less of one.", row(
        b("1a-desk-none", "Nothing owed, laptop", inside=body(state="clear")),
        b("1a-phone-none", "Nothing owed, phone", 390, inside=body(state="clear")),
        b("1a-desk-stays", "No loan has an end date, laptop", inside=body(state="stays")),
        b("1a-phone-stays", "No loan has an end date, phone", 390, "dark", body(state="stays")),
        b("1a-phone-stuck", "A card, and a loan no payment clears, phone", 390, inside=body(state="stuck")),
        b("1a-phone-many", "Seven loans that end, phone", 390, inside=body(JUL30, "many")),
        b("1a-desk-owes", "Owes more than it owns, laptop", inside=body(state="owes")),
        b("1a-phone-owes", "Owes more than it owns, phone", 390, "dark", body(state="owes")),
    ) + notes(
        "<b>Nothing owed, or nothing that ends.</b> There is no month to pick, so words stand in place of the line, there are no arrows, and the dates of deposits are plain text.",
        "<b>A card with a balance, and a loan its payment does not clear.</b> Both stay as they are every month, so both are in the flat part. The loan still says the end date on its record, but as plain text: there is no month it is clear in. The flat part is thin here, so its words stand just over its line.",
        "<b>More than four loans that end.</b> Their buttons wrap, three to a row, two at 320. They do not slide sideways: that would fight the line above them.", LONG, OWES)),
    section("a5", "1a", "Whose, which money, and long names", "The same page for one member, in rupees, and with names that need room.", row(
        b("1a-desk-me", "One member, laptop", inside=body(state="me"), view="Me"),
        b("1a-phone-me", "One member, phone", 390, "dark", body(state="me"), view="Me"),
        b("1a-desk-inr", "In rupees, laptop", 1440, "dark", body(state="rupees"), ccy="INR"),
        b("1a-phone-inr", "In rupees, phone", 390, inside=body(state="rupees"), ccy="INR"),
        b("1a-desk-long", "Long names, laptop", inside=body(state="long")),
        b("1a-phone-long", "Long names, phone", 390, inside=body(state="long")),
    ) + notes(
        "<b>One member.</b> Everything is that member's own part: Akash's half of the home and of its mortgage. By member goes, so the card is called Where it is.",
        "<b>In rupees.</b> The other three totals are pounds, dollars and euros, and the panel's figures step down a size on a phone, so all twelve places show.",
        "<b>Long names.</b> Two lines at most, then an ellipsis; the figure beside a name never wraps or shrinks.")),
]
ios_sections = [
    section("a1", "1a", "Pick a month", LEAD, row(
        i("1a-ios", "At rest"),
        i("1a-ios-dark", "At rest", "dark"),
        i("1a-ios-month", "Aug 2032 picked", inside=body(AUG32)),
        i("1a-ios-dock", "Aug 2032 picked, scrolled to the loans", "dark", body(AUG32, down=600)),
        i("1a-ios-hide", "Hide amounts", hide=True),
    ) + notes(
        "<b>A finger.</b> Sideways on the line reads it and letting go keeps the month; up or down scrolls. The line starts well clear of the edge, so the back swipe works.",
        "<b>The panel fits above the tab bar.</b> The whole panel, its last line and Debts with it, is clear of the glass bar before anything is scrolled.",
        "<b>The month stays in reach.</b> Once the panel has scrolled away, a small solid bar at the top keeps the month, the year arrows and Back to today.",
        "<b>Haptics, in the iPhone app only.</b> A light tick on each year crossed, a firmer one when a month is kept. A browser on an iPhone has none, and nothing depends on them.",
        TITLE, NAMES, BARS, NEEDS, GIVES)),
    section("a2", "1a", "Its other states", "The same words and shapes as the browser's boards, inside the iPhone.", row(
        i("1a-ios-read", "Reading", inside=reading(), day=False),
        i("1a-ios-unread", "Could not be read", "dark", UNREAD, day=False),
        i("1a-ios-empty", "No records", inside=empty()),
        i("1a-ios-none", "Nothing owed", inside=body(state="clear")),
        i("1a-ios-stays", "No loan has an end date", inside=body(state="stays")),
        i("1a-ios-many", "Seven loans that end", "dark", body(JUL30, "many")),
        i("1a-ios-inr", "In rupees", inside=body(state="rupees"), ccy="INR"),
        i("1a-ios-me", "One member", "dark", body(state="me"), view="Me"),
        i("1a-ios-long", "Long names", inside=body(state="long")),
        i("1a-ios-stuck", "A card, and a loan no payment clears", inside=body(state="stuck")),
        i("1a-ios-loans", "Seven loans that end, scrolled to the loans", inside=body(JUL30, "many", down=640)),
        i("1a-ios-owes", "Owes more than it owns", inside=body(state="owes")),
        i("1a-ios-kind", "Pensions picked", "dark", body(pick="Pensions", down=1880)),
    ) + notes(
        "<b>More than four loans that end.</b> Their buttons wrap, three to a row, so this panel is taller than the screen and its foot is a short scroll away.",
        LONG, OWES, KIND,
        "<b>One member.</b> Everything is that member's own part, and By member goes, so the card is called Where it is.",
        "<b>A card with a balance, and a loan its payment does not clear</b> stay as they are every month, in the flat part of the line.")),
]
ipad_sections = [
    section("a1", "1a", "Landscape, 11 inch", LEAD, row(
        p("1a-pad", "Landscape, the whole page", whole=True),
        p("1a-pad-dark", "Landscape at rest", theme="dark"),
        p("1a-pad-month", "Landscape, Aug 2032 picked, scrolled to the loans", inside=body(AUG32, down=560)),
    ) + notes(
        "<b>The same page, in the iPad's shell.</b> The panel's two halves sit side by side from 820 pt of page, as on a laptop. The page beside the sidebar is 854 pt, so the loans take the full width and the other four cards go two by two.",
        "<b>A finger, a pointer and keys.</b> A finger reads by sliding and keeps the month it is lifted at; a trackpad previews on hover and a click keeps; arrow keys step a month.",
        "<b>Boards only.</b> No iOS code is built from these until Arun says.", TITLE, NAMES, BARS, NEEDS, GIVES)),
    section("a2", "1a", "Portrait, 11 inch", "The top tabs, as today's iPad boards have in portrait, and the panel's halves one above the other.", row(
        p("1a-pad-tall", "Portrait at rest", "p"),
        p("1a-pad-tall-month", "Portrait, Aug 2032 picked", "p", "dark", body(AUG32)),
        p("1a-pad-tall-read", "Portrait, reading", "p", inside=reading(), day=False),
    ) + notes("<b>Narrow.</b> The page is 784 pt here, so the total and the line stack, the line keeps the full width, and the cards stay two by two.")),
]

ALL = ("today", "clear", "stays", "stuck", "many", "me", "rupees", "long", "owes")
write("app-v1", "Web v5 · Home 1a", "Home 1a: Pick a month", web_sections, CSS, JS, ALL, note=INSTEAD)
write("ios-v1", "iPhone v5 · Home 1a", "Home 1a on the iPhone: Pick a month", ios_sections, CSS, JS, ALL)
write("ios-v1", "iPad v5 · Home 1a", "Home 1a on the iPad: Pick a month", ipad_sections, CSS, JS, ("today",))

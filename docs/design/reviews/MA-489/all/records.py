"""MA-489, the picked option on every kind of asset: the made-up records its pages draw. Every figure is invented here or worked
out here from one that is; `python3 all/records.py` writes records.json. Today is Sun 27 Dec 2026 and 121 rupees are a pound."""

import json
from datetime import date
from decimal import ROUND_HALF_UP, Decimal as D
from pathlib import Path

HERE = Path(__file__).resolve().parent
TODAY, RATE = date(2026, 12, 27), D(121)
ALL_EIGHT = ["Account number", "Held with", "Scheme or type", "In the names of", "Opened", "Matures or ends", "Nominee", "Read from"]


def whole(n): return D(n).quantize(D(1), ROUND_HALF_UP)


def group(n, indian):
    s = str(abs(whole(n)))
    if len(s) <= 3: return s
    head, tail, step = s[:-3], s[-3:], 2 if indian else 3
    parts = []
    while head: parts.insert(0, head[-step:]); head = head[:-step]
    return ",".join([*parts, tail])


def inr(n): return "₹" + group(n, True)
def gbp(n): return "£" + group(n, False)
def alt(n): return gbp(D(n) / RATE)
def day(iso, year=True): d = date.fromisoformat(iso); return f"{d:%a} {d.day} {d:%b}" + (f" {d.year}" if year else "")
def ev(title, iso, by, fig="", f=""): return {"title": title, "day": day(iso) if iso else "", "by": by, "fig": fig, "f": f}
def tags(n, l, when=""): return {"nature": n, "liquidity": l, "when": when}
def off(*on): return [x for x in ALL_EIGHT if x not in on]


def month_on(iso, k):
    d = date.fromisoformat(iso); m = d.year * 12 + d.month - 1 + k
    return date(m // 12, m % 12 + 1, d.day).isoformat()


def around(own, by, at): return {"at": 10, "stops": [at(own + by * (i - 10)) for i in range(21)]}


def grown(p, rate, n): return D(p) * (1 + D(str(rate)) / 400) ** n


def rate_stops(p, rate, n):
    def at(r):
        end = grown(p, r, n)
        return {"say": f"{r}%", "n": float(r), "end_n": int(whole(end)), "outs": [["At maturity", inr(end), ""], ["Interest in all", inr(whole(end) - p), ""]]}
    return {"label": "If the rate were", "real": True, **around(D(str(rate)), D("0.2"), at)}


def quarters(p, rate, opened, n):
    out, was = [], D(p)
    for i in range(1, n + 1):
        now, iso = grown(p, rate, i), month_on(opened, 3 * i)
        out.append({"day": day(iso), "iso": iso, "added": inr(whole(now) - whole(was)), "added_n": int(whole(now) - whole(was)), "value": inr(now), "n": int(whole(now)), "done": iso <= TODAY.isoformat()}); was = now
    return out


def rises(now, then): g = D(now) - D(then); return ("▲ " if g >= 0 else "▼ ") + f"{(100 * abs(g) / D(then)).quantize(D('0.1'), ROUND_HALF_UP)}%"


def xirr(flows):
    lo, hi = -0.9, 3.0
    t0 = flows[0][0]
    f = lambda r: sum(float(a) / (1 + r) ** ((d - t0).days / 365.25) for d, a in flows)
    for _ in range(200):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if f(mid) * f(lo) > 0 else (lo, mid)
    return f"{100 * lo:.1f}%"


first = json.loads((HERE.parent / "kit/records.json").read_text())
R = {k: first[k] for k in ("flat", "savings", "deposit")}
R["flat"] |= {"pic": "flat", "tags": tags("immovable", "illiquid"), "chips": [["Being built", "build"], ["Handover May 2029", "key"]],
    "what_if": {"label": "If it were valued at", "real": True, **around(D(8400000), D(210000), lambda v: {"say": inr(v), "n": int(v), "outs": [["Owned", inr(v - 1890000), ""], ["Loan on it", "₹18,90,000", ""]]})}}
R["savings"] |= {"pic": "savings", "tags": tags("movable", "liquid"), "chips": []}
R["deposit"] |= {"pic": "deposit", "tags": tags("movable", "fixed_term", "Wed 14 Apr 2027"), "chips": [], "what_if": rate_stops(400000, "6.9", 4)}

R["home"] = {
    "pic": "home", "over": "Property · UK · Akash and Mashu, half each", "title": "Home, Northgate", "value": gbp(412000), "alt": "", "valued": day("2026-04-30"),
    "chips": [["Valuation due Sun 3 Jan", "clock"]], "tags": tags("immovable", "illiquid"), "owners": ["Akash", "Mashu"], "each": gbp(206000), "each_word": "Each half",
    "loan": {"left": gbp(221400), "whose": "Fernlea Building Society, joint", "name": "Mortgage on it"},
    "equity": {"value": gbp(190600), "pct_of_value": "46.3%", "loan_pct_of_value": "53.7%"},
    "bought": {"value": gbp(328000), "n": 328000, "day": day("2021-06-18"), "iso": "2021-06-18", "edit": True}, "gain": {"value": gbp(84000), "pct": rises(412000, 328000), "note": "on the price paid"},
    "values": [{"iso": i, "day": day(i), "value": gbp(v), "n": v, "what": w} for i, v, w in (("2021-06-18", 328000, "Bought"), ("2024-03-14", 371000, "Valuation"), ("2026-04-30", 412000, "Valuation"))],
    "events": [ev("Check-in", "2027-01-03", "MyPaisa asks: is £412,000 still about right?", "", "val"), ev("Valuation", "2026-04-30", "Akash, in the chat", gbp(412000), "val"), ev("Valuation", "2024-03-14", "Akash, in the chat", gbp(371000), "v1"), ev("Bought", "2021-06-18", "Akash and Mashu, half each", gbp(328000), "bought")],
    "details_on_record": [["Opened", day("2021-06-18"), "edit"]], "details_not_on_record": off("Opened"), "files": [], "files_empty": "No files yet. A valuation letter sent in the chat is kept with this record, and opens from here.",
    "what_if": {"label": "If it were valued at", "real": True, **around(D(412000), D(10000), lambda v: {"say": gbp(v), "n": int(v), "outs": [["Equity", gbp(v - 221400), ""], ["Gain" if v >= 328000 else "Loss", gbp(abs(v - 328000)), "up" if v >= 328000 else "down"]]})},
}
R["plot"] = {
    "pic": "home", "over": "Property · India · Akash’s", "title": "Flat, Hill View", "value": inr(3150000), "alt": alt(3150000), "valued": day("2026-11-25"), "chips": [], "tags": tags("immovable", "illiquid"),
    "owners": ["Akash"], "each": "", "loan": None, "equity": {"value": inr(3150000), "pct_of_value": "100%", "loan_pct_of_value": "0%"}, "bought": None, "gain": None,
    "values": [{"iso": "2026-11-25", "day": day("2026-11-25"), "value": inr(3150000), "n": 3150000, "what": "Valuation"}], "events": [ev("Valuation", "2026-11-25", "Akash, in the chat", inr(3150000), "val")],
    "details_on_record": [], "details_not_on_record": list(ALL_EIGHT), "files": [], "files_empty": "No files yet. A valuation letter sent in the chat is kept with this record, and opens from here.",
    "asks": [["Say what was paid for it, and when", "Then it shows its gain or its loss."]],
}
pays = [month_on("2025-04-02", k) for k in range(1, 61)]
R["mis"] = {
    "pic": "mis", "over": "Monthly income scheme · India · Mani’s", "title": "MIS 5 yrs · Banyan Post", "value": inr(300000), "alt": alt(300000), "alt_note": "the principal", "chips": [["Pays every month", "coins"]], "tags": tags("movable", "fixed_term", day("2030-04-02")),
    "put_in": inr(300000), "opened": day("2025-04-02"), "matures": day("2030-04-02"), "rate": "7.4%", "a_month": inr(1850), "a_year": inr(22200), "on_the": "2nd",
    "payouts": [{"iso": i, "day": day(i), "done": i <= TODAY.isoformat()} for i in pays], "paid_n": sum(i <= TODAY.isoformat() for i in pays), "of": 60, "paid": inr(1850 * 20), "to_come_n": 40, "to_come": inr(1850 * 40), "in_all": inr(1850 * 60),
    "last": day("2026-12-02"), "next": day("2027-01-02"), "next_n": 21, "whose": "Mani’s, all of it",
    "events": [ev("Payout", i, "paid out", inr(1850), "paid") for i in reversed(pays[:20])] + [ev("Put in", "2025-04-02", "for five years", inr(300000), "in")],
    "details_on_record": [["Rate", "7.4%", "edit"], ["Opened", day("2025-04-02"), "edit"], ["Matures or ends", day("2030-04-02"), "edit"]], "details_not_on_record": off("Opened", "Matures or ends"),
    "files": [], "files_empty": "No files yet. A deposit receipt sent in the chat is kept with this record, and opens from here.",
}
fd = quarters(250000, "7.2", "2026-02-05", 12)
R["fd3"] = {
    "pic": "fd3", "over": "Fixed deposit · India · Akash’s", "title": "Fixed deposit · Lotus Bank", "value": fd[2]["value"], "alt": alt(fd[2]["n"]), "alt_note": "with interest to 5 Nov 2026", "chips": [], "tags": tags("movable", "fixed_term", day("2029-02-05")),
    "put_in": inr(250000), "put_in_n": 250000, "opened": day("2026-02-05"), "matures": day("2029-02-05"), "term": "3 years", "rate": "7.2%", "rate_note": "a year, compounded quarterly", "quarters": fd, "at_maturity": fd[-1]["value"], "at_maturity_n": fd[-1]["n"], "at_maturity_alt": alt(fd[-1]["n"]),
    "earns_in_all": inr(fd[-1]["n"] - 250000), "interest_so_far": inr(fd[2]["n"] - 250000), "days_in_all": (date(2029, 2, 5) - date(2026, 2, 5)).days, "days_gone": (TODAY - date(2026, 2, 5)).days, "days_left": (date(2029, 2, 5) - TODAY).days, "whose": "Akash’s, all of it",
    "notes": [["When it matures", "Nothing is decided yet", "Renew it, renew it with the interest, or pay it out. MyPaisa asks Akash on the day, " + day("2029-02-05") + "."]],
    "events": [ev("Interest added", q["iso"], ("first", "second", "third")[i] + " quarter", q["added"], f"q{i}") for i, q in reversed(list(enumerate(fd[:3])))] + [ev("Opened", "2026-02-05", "for 3 years at 7.2%", inr(250000), "in")],
    "details_on_record": [["Put in", inr(250000), "edit"], ["Rate", "7.2%", "edit"], ["Opened", day("2026-02-05"), "edit"], ["Matures or ends", day("2029-02-05"), "edit"]], "details_not_on_record": off("Opened", "Matures or ends"),
    "files": [], "files_empty": "No files yet. A deposit receipt sent in the chat is kept with this record, and opens from here.", "what_if": rate_stops(250000, "7.2", 12),
}
R["policy"] = {
    "pic": "policy", "over": "Endowment policy · India · Akash’s", "title": "Banyan Life Labh", "value": inr(210000), "alt": alt(210000), "alt_note": "the surrender value on the last statement", "chips": [], "tags": tags("movable", "locked_in", day("2034-04-29")),
    "value_n": 210000, "opened": "", "matures": day("2034-04-29"), "matures_iso": "2034-04-29", "at_maturity": inr(520000), "at_maturity_n": 520000, "at_maturity_alt": alt(520000), "sum_assured": inr(350000), "sum_assured_n": 350000,
    "premium": inr(24000), "premium_note": "each year", "premium_next": day("2027-04-29"), "premiums_left": 7, "years_left": "about 7 years", "whose": "Akash’s, all of it",
    "events": [], "details_on_record": [["Matures or ends", day("2034-04-29"), "edit"]], "details_not_on_record": off("Matures or ends"), "files": [], "files_empty": "No files yet. A statement sent in the chat is kept with this record, and opens from here.",
}
R["ppf"] = {
    "pic": "ppf", "over": "PPF · India · Akash’s", "title": "PPF · Lotus Bank", "value": inr(640000), "alt": alt(640000), "alt_note": "", "chips": [], "tags": tags("movable", "locked_in", day("2031-03-31")),
    "value_n": 640000, "matures": day("2031-03-31"), "matures_iso": "2031-03-31", "rate": "7.1%", "rate_note": "a year, credited each 31 Mar", "credits_left": [day(f"{y}-03-31") for y in range(2027, 2032)], "years_left": "about 4 years", "whose": "Akash’s, all of it",
    "events": [], "details_on_record": [["Matures or ends", day("2031-03-31"), "edit"]], "details_not_on_record": off("Matures or ends"), "files": [], "files_empty": "No files yet. A statement sent in the chat is kept with this record, and opens from here.",
    "asks": [["Say what was put in, and when", "Then it shows what the interest added."]], "xirr": ["7.1% a year", "The scheme’s own rate stands in until what was put in is on record."],
}
R["matured"] = {
    "pic": "matured", "over": "Kisan Vikas Patra · India · Mani’s", "title": "KVP · Banyan Post", "value": inr(220000), "alt": alt(220000), "alt_note": "at maturity", "chips": [], "tags": tags("movable", "liquid", "matured"),
    "value_n": 220000, "matures": day("2025-06-11"), "matures_iso": "2025-06-11", "months_since": 18, "kept_out": "It matured before today, so it is kept out of the totals.", "whose": "Mani’s, all of it",
    "events": [ev("Matured", "2025-06-11", "nobody has said where it went", inr(220000), "end")], "details_on_record": [["Matures or ends", day("2025-06-11"), "edit"]], "details_not_on_record": off("Matures or ends"), "files": [], "files_empty": "No files yet. A certificate sent in the chat is kept with this record, and opens from here.",
    "asks": [["Say where the money went", "Then this record can close."]],
}
R["shares"] = {
    "pic": "shares", "over": "Share · India · Akash’s", "title": "Infosys", "value": inr(312400), "alt": alt(312400), "alt_note": "at the Wed 23 Dec close", "chips": [], "tags": tags("movable", "marketable"),
    "units": "220", "units_n": 220, "unit": "shares", "price": "₹1,420.00", "price_n": 1420, "price_word": "Price", "close": "the Wed 23 Dec close", "account": "in the Demat · Kestrel", "whose": "Akash’s, all of it",
    "put_in": inr(241000), "put_in_n": 241000, "put_in_price": "₹1,095.45", "put_in_price_n": 1095.45, "bought": day("2024-08-19"), "gain": {"value": inr(71400), "pct": rises(312400, 241000), "note": "on what went in"},
    "xirr": [xirr([(date(2024, 8, 19), -241000), (date(2026, 12, 23), 312400)]) + " a year", "What a year has earned, counting the days the money was in."],
    "events": [ev("Priced", "2026-12-23", "220 shares × ₹1,420.00", inr(312400), "val"), ev("Bought", "2024-08-19", "220 shares, ₹1,095.45 each on average", inr(241000), "in")],
    "details_on_record": [["Shares", "220", "edit"], ["Held with", "Kestrel, the Demat account", "edit"]], "details_not_on_record": off("Held with"), "files": [], "files_empty": "No files yet. A statement sent in the chat is kept with this record, and opens from here.",
    "what_if": {"label": "If the price were", "real": True, **around(D(1420), D(40), lambda p: {"say": "₹" + group(p, True), "n": int(p), "outs": [["Worth", inr(p * 220), ""], ["Gain" if p * 220 >= 241000 else "Loss", inr(abs(p * 220 - 241000)), "up" if p * 220 >= 241000 else "down"]]})},
}
sips = [month_on("2021-01-10", k) for k in range(72)]
WAVE = [0, 1.2, 2.6, 3.1, 1.4, -0.6, -1.8, -0.4, 1.9, 3.8, 4.6, 2.2, -1.1, -3.2, -4.0, -2.1, 0.3, 2.4]
line = []
for i, iso in enumerate(sips):
    f = 1 + 0.2153 * (i / 71) + (WAVE[i % 18] / 100 * min(1, i / 12) if i < 71 else 0)
    line.append({"iso": iso, "in_n": 10000 * (i + 1), "n": 875000 if i == 71 else int(round(10000 * (i + 1) * f, -1))})
R["fund"] = {
    "pic": "fund", "over": "Mutual fund · India · Mashu’s", "title": "Flexi Cap fund", "value": inr(875000), "alt": alt(875000), "alt_note": "at the Wed 23 Dec close", "chips": [["SIP ₹10,000 on the 10th", "calendar"]], "tags": tags("movable", "marketable"),
    "units": "10,000.000", "units_n": 10000, "unit": "units", "price": "₹87.50", "price_n": 87.5, "price_word": "NAV", "close": "the Wed 23 Dec close", "whose": "Mashu’s, all of it",
    "put_in": inr(720000), "put_in_n": 720000, "put_in_note": "72 SIPs since Jan 2021", "gain": {"value": inr(155000), "pct": rises(875000, 720000), "note": "on what went in"}, "line": line,
    "xirr": [xirr([(date.fromisoformat(i), -10000) for i in sips] + [(date(2026, 12, 23), 875000)]) + " a year", "What a year has earned, counting the days each payment was in."],
    "events": [ev("Next SIP", "2027-01-10", "MyPaisa asks an admin whether it went through", inr(10000), "in")] + [ev("SIP", i, "went through", inr(10000), "in") for i in reversed(sips)],
    "details_on_record": [["Units", "10,000.000", "edit"]], "details_not_on_record": list(ALL_EIGHT), "files": [], "files_empty": "No files yet. A statement sent in the chat is kept with this record, and opens from here.",
    "what_if": {"label": "If the NAV were", "real": True, **around(D("87.5"), D("2.5"), lambda p: {"say": f"₹{p:.2f}", "n": float(p), "outs": [["Worth", inr(p * 10000), ""], ["Gain" if p >= 72 else "Loss", inr(abs(p * 10000 - 720000)), "up" if p >= 72 else "down"]]})},
}
R["bare"] = {
    "pic": "bare", "over": "Mutual fund · India · Mashu’s", "title": "Mutual funds · Mashu", "value": inr(196000), "alt": alt(196000), "alt_note": "the newest consolidated statement", "chips": [], "tags": tags("movable", "marketable"),
    "whose": "Mashu’s, all of it", "context": {"what": "everything in Investments", "value": gbp(13373), "accounts": 4, "this_pct": "12%", "this": alt(196000), "rest": gbp(13373 - 1620)},
    "events": [], "details_on_record": [], "details_not_on_record": list(ALL_EIGHT), "files": [], "files_empty": "No files yet. A statement sent in the chat is kept with this record, and opens from here.",
    "asks": [["Say what was put in, and when", "Then it shows its gain or its loss."], ["Send the consolidated statement", "Then each fund gets its own units and price."]],
}
pen = json.loads((HERE.parents[4] / "backend/tests/golden/pensions/line.json").read_text())
isa = json.loads((HERE.parents[4] / "backend/tests/golden/investments/sheet.isa.GBP.json").read_text())
R["pension"] = {
    "pic": "pension", "over": pen["over"], "title": pen["title"], "value": gbp(21056), "alt": "", "alt_note": "on Wed 23 Dec 2026", "chips": [], "tags": tags("movable", "locked_in", "57"), "app": pen,
    "events": [], "details_on_record": [[r["label"], r["value"], "edit" + (", copy" if r.get("private") else "")] for s in pen["sections"] if s["kind"] == "details" for r in s["rows"]], "details_not_on_record": [], "files": [], "files_empty": "No files yet. A pension statement sent in the chat is kept with this record, and opens from here.",
}
R["account"] = {
    "pic": "account", "over": isa["over"], "title": isa["title"], "value": gbp(27060), "alt": "", "alt_note": "on Mon 21 Dec 2026", "chips": [], "tags": tags("movable", "marketable"), "app": isa,
    "events": [], "details_on_record": [[r["label"], r["value"], "edit" + (", copy" if r.get("private") else "")] for s in isa["sections"] if s["kind"] == "details" for r in s["rows"] if r.get("value") and r["value"] != "Not applicable"],
    "details_not_on_record": [r["label"] for s in isa["sections"] if s["kind"] == "details" for r in s["rows"] if not r.get("value") or r["value"] == "Not applicable"], "files": [], "files_empty": "No files yet. A statement sent in the chat is kept with this record, and opens from here.",
}

if __name__ == "__main__":
    (HERE / "records.json").write_text(json.dumps({"note": "Made up. Written by records.py.", "today": TODAY.isoformat()} | R, ensure_ascii=False, indent=1) + "\n")
    for k, r in R.items(): print(k, "|", r["title"], "|", r["value"], r["alt"], "|", r.get("at_maturity", ""), r.get("xirr", [""])[0], "|", len(r["events"]), "events", len(r["details_on_record"]), "on record")

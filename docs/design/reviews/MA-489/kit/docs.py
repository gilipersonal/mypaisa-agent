"""MA-489: the three made-up records the round is drawn with, as the api sends them (docs/<record>.json, for the picture of
today's page) and as plain facts (records.json, for the options). Every name and figure is made up; the deposit's quarters are
worked out the way backend/src/mypaisa_agent/wealth/deposits.py does it, so what is drawn adds up.

    python3 kit/docs.py"""

import json
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

KIT = Path(__file__).resolve().parent
GOLDEN = KIT.parents[4] / "backend/tests/golden/assets"
RATE = Decimal("121")  # rupees to the pound, made up
TODAY = date(2026, 12, 27)
whole = lambda n: int(Decimal(n).quantize(Decimal(1), ROUND_HALF_UP))


def inr(n):
    s = str(whole(n))
    head, tail = s[:-3], s[-3:]
    parts = []
    while head:
        parts.insert(0, head[-2:])
        head = head[:-2]
    return "₹" + ",".join([*parts, tail])


gbp = lambda n: f"£{whole(Decimal(n) / RATE):,}"
say = lambda d, dow=True: (f"{d:%a} " if dow else "") + f"{d.day} {d:%b %Y}"

FLAT = {"value": 8400000, "loan": 1890000, "sanctioned": 6300000, "price": 7200000}
SAVINGS = {"value": 64250, "all_cash": 214250, "accounts": 4}
opened, matures = date(2026, 4, 14), date(2027, 4, 14)
steps, v = [], Decimal(400000)
for q, d in enumerate([date(2026, 7, 14), date(2026, 10, 14), date(2027, 1, 14), matures], 1):
    added = v * Decimal("0.069") / 4
    v += added
    steps.append({"day": say(d), "iso": d.isoformat(), "added": inr(added), "value": inr(v), "n": whole(v), "added_n": whole(added), "done": d <= TODAY})
so_far = [s for s in steps if s["done"]][-1]["n"] - 400000

NA = ["Account number", "Held with", "Scheme or type", "In the names of", "Opened", "Matures or ends", "Nominee", "Read from"]
records = {
    "note": "Made up. today is Sun 27 Dec 2026; 121 rupees to the pound.",
    "flat": {
        "over": "Flat being built · India · Akash, Mashu and Mani, a third each", "title": "Flat, Lake View (Park Road)",
        "value": inr(FLAT["value"]), "alt": gbp(FLAT["value"]), "valued": "Wed 25 Nov 2026", "line": "Akash’s valuation, 25 Nov 2026.",
        "chips": ["Being built", "Handover May 2029"],
        "loan": {"left": inr(FLAT["loan"]), "whose": "Lotus Bank, Akash’s", "sanctioned": inr(FLAT["sanctioned"]), "drawn_pct": "30%", "not_drawn": inr(FLAT["sanctioned"] - FLAT["loan"]), "opens": "the loan’s own page"},
        "equity": {"value": inr(FLAT["value"] - FLAT["loan"]), "pct_of_value": "77.5%", "loan_pct_of_value": "22.5%"},
        "each_third": inr(FLAT["value"] / 3), "handover": "May 2029", "handover_in": "about 2½ years", "months_to_handover": 29,
        "at_completion": {"value": inr(FLAT["price"]), "note": "the price with its charges; not its value"},
        "events": [{"title": "Valuation", "day": "Wed 25 Nov 2026", "by": "Akash, in the chat", "fig": inr(FLAT["value"])}],
        "details_on_record": [], "details_not_on_record": NA, "files": [],
        "files_empty": "No files yet. A demand letter sent in the chat is kept with this record, and opens from here.",
        "editable": "nothing on it is corrected in place but its key details",
    },
    "savings": {
        "over": "Savings account · India · Mani and Akash, half each", "title": "Savings · Banyan Post, Park Road (…4417)",
        "value": inr(SAVINGS["value"]), "alt": gbp(SAVINGS["value"]), "value_editable": True, "as_of": "Thu 16 Apr 2026", "as_of_age": "8 months ago",
        "chips": ["Liquid"], "access": "Instant", "whose": "Mani and Akash, half each", "each_half": inr(SAVINGS["value"] / 2),
        "events": [{"title": "Balance on record", "day": "Thu 16 Apr 2026", "by": "the passbook’s balance", "fig": inr(SAVINGS["value"])}],
        "context": {"what": "all the cash the household can use now", "value": inr(SAVINGS["all_cash"]), "accounts": SAVINGS["accounts"], "this_pct": "30%", "rest": inr(SAVINGS["all_cash"] - SAVINGS["value"])},
        "details_on_record": [["Account number", "0100 2746 4417", "copy, edit"], ["Held with", "Banyan Post, Park Road", "edit"], ["Scheme or type", "Everyday savings, with a card", "edit"], ["In the names of", "Mani Rao and Akash Rao", "edit"], ["Nominee", "Registered; no name given", "edit"]],
        "details_not_on_record": ["Opened", "Matures or ends", "Read from"], "files": [],
        "files_empty": "No files yet. A statement sent in the chat is kept with this record, and opens from here.",
    },
    "deposit": {
        "over": "Fixed deposit · India · Mani and Akash, half each", "title": "TD 1 yr · Banyan Post, Park Road (…5820)",
        "value": inr(400000), "alt": gbp(400000), "chips": ["Locked until Wed 14 Apr 2027"], "file_marks": "the amount, the opening day and the maturity day each came from the kept slip",
        "put_in": inr(400000), "opened": say(opened), "matures": say(matures), "at_maturity": inr(v), "at_maturity_alt": gbp(v), "at_maturity_n": whole(v), "rate": "6.9%", "rate_note": "a year, compounded quarterly",
        "earns_in_all": inr(v - 400000), "interest_so_far": inr(so_far), "interest_so_far_note": "added on 14 Jul and 14 Oct; it is paid with the rest at maturity, and the record’s value stays the principal until then",
        "days_in_all": (matures - opened).days, "days_gone": (TODAY - opened).days, "days_left": (matures - TODAY).days, "quarters": steps,
        "each_half": inr(200000), "whose": "Mani and Akash, half each",
        "events": [{"title": "Put in", "day": say(opened), "by": "from the deposit slip", "fig": inr(400000)}],
        "details_on_record": [["Account number", "0202 3318 5820", "copy, edit"], ["Held with", "Banyan Post, Park Road", "edit"], ["Scheme or type", "One year term deposit", "edit"], ["In the names of", "Mani Rao and Akash Rao", "edit"], ["Opened", say(opened), "edit, 1 file"], ["Matures or ends", say(matures), "edit, 1 file"], ["Nominee", "Registered; no name on the slip", "edit"], ["Read from", "deposit-slip.jpg, sent Mon 14 Dec 2026", "opens the kept file"]],
        "details_not_on_record": [], "files": [{"name": "deposit-slip.jpg", "note": "Photo · the deposit slip", "gave": "Gave the amount, the opening date and the maturity date."}],
    },
}
(KIT / "records.json").write_text(json.dumps(records, ensure_ascii=False, indent=1) + "\n")

F = lambda n: {"amount": str(whole(n)), "currency": "INR"}


def sheet(golden, r, value, sections, chips):
    d = json.loads((GOLDEN / f"asset.akash.{golden}.INR.json").read_text())
    for k in ("line", "valueNote", "alt", "valueEdit"):
        d.pop(k, None)
    d.update(title=r["title"], over=r["over"], ask=f"Ask about {r['title']}", update=f"Update {r['title']}", sub="", value=F(value), alt={"amount": str(whole(Decimal(value) / RATE)), "currency": "GBP"}, chips=chips)
    rows = next(s for s in d["sections"] if s["kind"] == "details")["rows"]
    have = {n: v for n, v, _ in r["details_on_record"]}
    for row in rows:
        if row["label"] in have:
            row.pop("blank", None)
            row["value"] = have[row["label"]]
        else:
            row["blank"], row["value"] = True, "Not applicable"
    keep = {s["kind"]: s for s in d["sections"]}
    d["sections"] = [*sections(keep), keep["details"], keep["files"]]
    return d


f, s, t = records["flat"], records["savings"], records["deposit"]
stat = lambda i, label, note, **k: {"id": i, "label": label, "note": note, **k}
docs = {
    "flat": sheet("property_under_construction_1", f, FLAT["value"], lambda k: [k["single"], {"kind": "stats", "title": "The flat", "aside": "as recorded", "cols": 3, "stats": [
        stat("loan", "Loan on it", "Lotus Bank, Akash’s · drawn of ₹63,00,000 sanctioned", fig=F(FLAT["loan"])), stat("equity", "Equity", "the valuation less the loan", fig=F(FLAT["value"] - FLAT["loan"])),
        stat("half", "Each third", "of the valuation: Akash’s, Mashu’s and Mani’s", fig=F(FLAT["value"] / 3)), stat("valued", "Last valued", "the one valuation on record", text="Wed 25 Nov"),
        stat("handover", "Handover", "expected, in about 2½ years", text="May 2029"), stat("price", "At completion", "the price with its charges; not its value", fig=F(FLAT["price"]))]},
        {**k["events"], "rows": [{"id": "valued", "icon": "house", "title": "Valuation · Wed 25 Nov 2026", "note": "Akash, in the chat", "fig": F(FLAT["value"])}]}],
        [{"icon": "construction", "text": "Being built", "tone": "neutral"}, {"icon": "key-round", "text": "Handover May 2029", "tone": "neutral"}]) | {"line": f["line"], "valueNote": "valued Wed 25 Nov 2026"},
    "savings": sheet("savings_account_1", s, SAVINGS["value"], lambda k: [k["single"], {**k["stats"], "stats": [stat("access", "Access", "liquid now", text="Instant"), stat("whose", "Whose", "shared", text=s["whose"])]},
        {**k["events"], "rows": [{"id": "balance", "icon": "wallet", "title": "Balance on record", "note": "the figure the records hold", "fig": F(SAVINGS["value"])}]}],
        [{"icon": "droplet", "text": "Liquid", "tone": "liquid"}]) | {"valueNote": "as recorded"},
    "deposit": sheet("fixed_deposit_3", t, 400000, lambda k: [k["single"], {**k["stats"], "stats": [stat("at", "At maturity", f"{t['at_maturity_alt']} at today’s rate", fig=F(v)), stat("rate", "Rate", "a year", text="6.9%"),
        stat("matures", "Matures", "within the year", text=t["matures"]), stat("value", "Value", "the deposit slip, 14 Apr 2026", fig=F(400000)), stat("whose", "Whose", "shared", text=t["whose"])]}],
        [{"icon": "lock", "text": t["chips"][0], "tone": "neutral"}]),
}
trail = json.loads((GOLDEN.parent / "trails/sheet.sbi_fd.json").read_text())
trail["steps"] = [s for s in trail["steps"] if s["way"] in ("in", "now")]  # the principal is the value until it matures
for st in trail["steps"]:
    st["fig"] = F(400000)
    st["rows"] = [{**st["rows"][0], "fig": F(400000), "note": f"on {say(opened)}"}] if st["way"] == "in" else []
    if st["way"] == "in":
        st["note"] = [{"text": f"on {say(opened)}"}]
docs["deposit"]["trail"] = trail
docs["deposit"]["sections"] = [x for x in docs["deposit"]["sections"]]
for n, d in docs.items():
    d["id"] = n
    (KIT / f"docs/{n}.json").write_text(json.dumps(d, ensure_ascii=False))
print(records["deposit"]["quarters"], records["deposit"]["interest_so_far"], records["deposit"]["at_maturity"], records["deposit"]["days_left"], records["deposit"]["days_gone"])

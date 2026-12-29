"""MA-496: records.json, the one source of figures for the round's designers, from the made-up household's own api
answers (docs/*.json, names invented). Figures as the app writes them, with the plain number beside each (`n`)."""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path

DOCS = Path(__file__).resolve().parent / "docs"


def lakh(n):
    s, tail = str(n), ""
    if len(s) > 3:
        s, tail = s[:-3], "," + s[-3:]
        while len(s) > 2:
            s, tail = s[:-2], "," + s[-2:] + tail
    return s + tail


def say(f):
    if f is None:
        return None
    n = round(float(f["amount"]))
    return f.get("pre", "") + ("₹" + lakh(n) if f["currency"] == "INR" else f"£{n:,}")


def money(f):
    return None if f is None else {"say": say(f), "n": float(f["amount"]), "in": f["currency"]}


def line(bits):
    return "".join(b.get("text") or say(b["fig"]) for b in bits)


def debts():
    d = json.loads((DOCS / "debts.json").read_text())
    s = d["summary"]
    parts = {p["id"]: p for p in s["chart"]["switches"][0]["parts"]}
    run = s["runoff"]["months"]
    ends = {}
    for m in run:
        for x in m["loans"]:
            ends[x["id"]] = m
    kinds = {"mortgage": "Mortgage", "home_loan_1": "Home loan", "home_loan_2": "Home loan", "hdfc": "Home loan", "car_loan_1": "Car loan",
             "car": "Car loan", "personal_loan_1": "Personal loan", "personal_loan_2": "Personal loan", "bnpl_1": "Buy now, pay later", "card": "Card"}
    rows = []
    for g in d["groups"]:
        for r in g["rows"]:
            p = parts.get(r["id"], {})
            pounds = p.get("fig") or r["fig"]
            rows.append({"id": r["id"], "name": r["name"], "kind": kinds[r["id"]], "tone": p.get("tone"), "country": p.get("head", "UK · card").split(" · ")[0],
                         "owes": money(r["fig"]), "in_pounds": money(pounds), "in_rupees": money(p.get("alt")), "note": r["note"], "repaid": r.get("repaid"),
                         "share": p.get("shareText"), "share_n": p.get("share"), "last_month_owed": ends[r["id"]]["month"] if r["id"] in ends else None})
    series = [{"month": m["month"], "say": m["label"], "left": round(float(m["left"]["amount"])), "loans": {x["id"]: round(float(x["fig"]["amount"])) for x in m["loans"]},
               **({"note": m["note"]} if m.get("note") else {})} for m in run]
    h = s["hero"]
    return {"title": "Debts", "head": d["head"], "today": "Wed 2 Dec 2026", "total": money(h["total"]), "total_alt": money(h["alt"]), "line": h["line"],
            "facts": [{"label": p["label"], "say": p.get("text") or say(p["fig"]), "note": p["note"]} for p in h["parts"]], "debts": rows,
            "coming_up": [{"id": c["id"], "title": c["title"], "say": say(c.get("fig")), "note": c["note"], "under": c["under"]} for c in d["comingUp"]],
            "by_member": [{"who": r["label"], "owes": money(r["owes"]), "month": money(r["month"]), "interest_left": money(r["interest"]), "total": r.get("total", False)} for r in s["byMember"]["rows"]],
            "member_debts": {p["label"]: [{"label": x["label"], "say": say(x["fig"]), "note": x.get("note")} for x in p["lists"][0]["lines"]] for p in s["chart"]["switches"][1]["parts"]},
            "by_member_note": s["byMember"]["note"], "card": {"title": s["card"]["title"], "aside": s["card"]["aside"], "lead": s["card"]["lead"], "text": s["card"]["text"], "foot": s["card"]["foot"],
            "rows": [{"title": r["title"], "say": say(r.get("fig")) or r.get("text"), "note": r["note"]} for r in s["card"]["rows"]]},
            "schedule_note": "What is left after each month's payments, from each loan's own schedule: the server sends this today. A loan with only a planned payoff stays level, then is cleared whole in that month.", "schedule": series}


def record(name):
    d = json.loads((DOCS / f"{name}.json").read_text())
    out = {k: d.get(k) for k in ("title", "over", "sub", "line", "valueNote", "update", "ask")}
    out |= {"value": money(d["value"]), "alt": money(d.get("alt")), "chips": [{"text": c["text"], "tone": c["tone"]} for c in d["chips"]]}
    for s in d["sections"]:
        k = s["kind"]
        if k == "stats":
            out["stats"] = {"title": s["title"], "note": s.get("note"), "rows": [{"id": r["id"], "label": r["label"], "say": r.get("text") or say(r["fig"]), "note": r["note"], "edit": "edit" in r} for r in s["stats"]]}
        elif k == "events":
            out["events"] = {"aside": s["aside"], "rows": [{"id": r["id"], "title": r["title"], "say": say(r.get("fig")) or r.get("text"), "note": r["note"], "next": bool(r.get("chip"))} for r in s["rows"]]}
            if s.get("history"):
                hist = s["history"]
                out["payments"] = {"open": hist["open"], "said": line(hist["sub"]), "worked_from": line(hist["worked"]["text"]),
                                   "years": [{"year": y["label"], "said": line(y["said"]), "rows": [{"on": r["on"], "what": r["what"], "say": say(r["fig"])} for r in y["rows"]]} for y in hist["years"]]}
        elif k == "details":
            out["details_on_record"] = [{"label": r["label"], "say": r["value"], "edit": "edit" in r} for r in s["rows"] if not r.get("blank")]
            out["details_not_on_record"] = [{"label": r["label"], "edit": "edit" in r} for r in s["rows"] if r.get("blank")]
            out["details_note"] = s.get("foot")
        elif k == "files":
            out["files"] = {"rows": s["rows"], "empty": s["empty"]}
        elif k == "single":
            out["one_balance"] = {"title": s["title"], "text": s["text"]}
    return out


def as_paid(top, rate, months, paid_extra):
    """What is left, paid and gone in interest after each payment: worked to the penny and rounded only when it is said, so the
    totals are the exact payments added up (docs/backend/debts-page-design.md, section 11)."""
    i, left, paid, interest, out = Decimal(rate) / 1200, Decimal(top), Decimal(0), Decimal(0), []
    each = left * i / (1 - (1 + i) ** -months)
    for n in range(1, 67):
        extra = paid_extra.get(n, 0)
        interest, left, paid = interest + left * i, left * (1 + i) - each - extra, paid + each + extra
        out.append({"left": round(left), "paid": round(paid), "interest": round(interest), "exact": interest})
    return out


def mortgage():
    out, d = record("mortgage"), json.loads((DOCS / "mortgage.json").read_text())
    c, top = d["sections"][0]["chart"], 265000

    def month(i):
        return date(2021 + (6 + i) // 12, (6 + i) % 12 + 1, 1).strftime("%Y-%m")

    drawn, plan = [round(y * top) for _, y in c["value"][1:]], [round(y * top) for _, y in c["dashed"][1:]]
    paid = as_paid(top, "4.39", 300, {33: 5000})  # the overpayment of 1 Mar 2024, with the 33rd payment
    assert all(abs(p["left"] - n) < 2 for p, n in zip(paid, drawn)), "the terms do not lead to the record's own balances"  # the chart's points are rounded
    out["balance_as_paid"] = [{"month": month(i), **p} for i, p in enumerate(paid)]
    out["original_plan"] = [{"month": month(i), "left": n} for i, n in enumerate(plan)]
    ahead = [{"month": m["month"], "left": m["mortgage"]} for m in ({"month": s["month"], "mortgage": s["loans"].get("mortgage", 0)} for s in debts()["schedule"])]
    out["ahead_from_the_schedule"] = ahead
    # a year's interest is rounded once and what came off is from the balances said, as the server has it: the years add up to the totals
    ends, years, was = {}, [], {"left": top, "exact": Decimal(0)}
    for p in out["balance_as_paid"]:
        ends[p["month"][:4]] = p
    for y, p in ends.items():
        off, interest = was["left"] - p["left"], round(p["exact"] - was["exact"])
        years.append({"year": int(y), "paid": off + interest, "interest": interest, "off_the_loan": off})
        was = p
    for p in out["balance_as_paid"]:
        del p["exact"]
    repaid, interest = top - was["left"], was["interest"]
    assert (was["left"], was["paid"], repaid + interest) == (223080, 101126, was["paid"]), was
    assert (sum(y["paid"] for y in years), sum(y["interest"] for y in years)) == (was["paid"], interest), years
    said = {str(y["year"]): f"£{y['paid']:,}" for y in years}
    for y in out["payments"]["years"]:
        y["said"] = f"{said[y['year']]} paid"
    out["payments"]["said"] = f"66 payments: £{was['paid']:,} paid"
    out["worked_out_here"] = {"note": "Not sent by the server today, but it can work these out from the loan's terms (it already does for the Banyan Bank home loan). Say so in your report if you use one.",
        "borrowed": "£265,000", "repaid_so_far": f"£{repaid:,}", "repaid_n": repaid, "repaid_share": "16% repaid", "paid_in_all": f"£{was['paid']:,}", "of_it_interest": f"£{interest:,}", "interest_n": interest,
        "by_year": years}
    return out


if __name__ == "__main__":
    all_ = {"note": "Every name and figure is made up.", "debts": debts(), "mortgage": mortgage(), "homeloan": record("homeloan"), "card": record("card")}
    (DOCS.parent / "records.json").write_text(json.dumps(all_, ensure_ascii=False, indent=1) + "\n")
    print({k: len(json.dumps(v)) for k, v in all_.items()})
    print(json.dumps(all_["mortgage"]["worked_out_here"], ensure_ascii=False))
    print([(r["id"], r["last_month_owed"], r["tone"], r["country"]) for r in all_["debts"]["debts"]])

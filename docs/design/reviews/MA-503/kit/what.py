"""MA-503: what each made-up record is. The app's records know their own type (the server's kind); the lifted documents do not carry it, so it is told here.
A home's form (house, flat, villa, plot) is not in any record yet: it is this round's question to Arun. Writes kit/types.js."""

import json
from pathlib import Path

KIT = Path(__file__).resolve().parent
DOCS = KIT.parents[1] / "MA-497/kit/docs"
HOMES = {"home": ("house", "UK"), "pune": ("flat", "IN"), "property_1": ("flat", "IN"), "property_2": ("villa", "IN"), "property_under_construction_1": ("building", "IN")}
DEBTS = {"mortgage": "mortgage", "home_loan_1": "home_loan", "home_loan_2": "home_loan_building", "hdfc": "home_loan", "car_loan_1": "car_loan", "car": "car_loan", "personal_loan_1": "personal_loan", "personal_loan_2": "personal_loan", "bnpl_1": "bnpl", "card": "credit_card"}
STARTS = (("share_1", None), ("ppfas", "mutual_fund"), ("ppf", "ppf"), ("mis_", "mis"), ("endowment_", "life_policy"), ("lic", "life_policy"), ("ulip_", "ulip"), ("saver", "fixed_saver"), ("rent_deposit", "rent_deposit"), ("fixed_deposit", "fixed_deposit"), ("sbi_fd", "fixed_deposit"),
    ("pot", "cash"), ("savings_account", "savings_account"), ("nre", "savings_account"), ("cash_", "savings_account"), ("sipp", "sipp"), ("nps", "nps"), ("workplace", "workplace_pension"), ("pension", "workplace_pension"),
    ("nasdaq", "etf"), ("robotics", "etf"), ("silver", "commodity"), ("balanced", "oeic"), ("mutual_fund", "mutual_fund"), ("share_", "share"), ("infosys", "share"))


def type_of(row):
    i = row["id"]
    if i == "share_1":
        return "investment_account"
    return next(t for s, t in STARTS if t and i.startswith(s))


out = {}
for g in json.loads((DOCS / "assets.json").read_text())["groups"]:
    for r in g["rows"]:
        note = r.get("note")
        words = " ".join(p.get("text", "") for p in note if isinstance(p, dict)) if isinstance(note, list) else str(note or "")
        if r["id"] in HOMES:
            form, country = HOMES[r["id"]]
            out[r["id"]] = {"type": form, "country": country}
        else:
            out[r["id"]] = {"type": type_of(r), "country": "IN" if "India" in words else "UK"}
for i, t in DEBTS.items():
    out[i] = {"type": t, "country": "UK" if i in ("mortgage", "personal_loan_2", "bnpl_1", "card", "car", "car_loan_1") else "IN"}
(KIT / "types.js").write_text("/* made by kit/what.py: the type of each made-up record */\nwindow.TYPES = new Map(Object.entries(" + json.dumps(out) + "));\n")
print(len(out), sorted({v["type"] for v in out.values()}))

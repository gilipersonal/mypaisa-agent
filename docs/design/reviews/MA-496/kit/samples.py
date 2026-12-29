"""MA-496: the five sample documents the web's two looks are built and tested on: a document the api sends today plus the
field `drawn` that contract.md adds. Every figure is the made-up household's, or worked out here as the contract says.

python3 docs/design/reviews/MA-496/kit/samples.py    writes web/src/lib/components/debts/samples/*.json
(then prettier writes them its own way: corepack pnpm@12.16.1 --dir web exec prettier --write src/lib/components/debts/samples)"""

import json
import re
from decimal import Decimal, getcontext
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROOT = KIT.parents[4]
OUT = ROOT / "web/src/lib/components/debts/samples"
CONTRACT = (KIT.parent / "contract.md").read_text()
getcontext().prec = 40


def example(n):
    """The example's `drawn` in the contract, with its fill marks and notes taken out."""
    part = re.split(r"^## \d\. ", CONTRACT, flags=re.M)[n]
    text = re.search(r"```jsonc?\n(.*?)\n```", part, re.S)[1]
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return json.loads("{" + text + "}")["drawn"]


def base(name):
    return json.loads((KIT / f"docs/{name}.json").read_text())


def y(n, top):
    return float(round(Decimal(n) / Decimal(top), 4))


def pounds(n):
    return {"amount": str(n), "currency": "GBP"}


def debts():
    doc, drawn = base("debts"), example(1)
    months = [{x["id"]: x["fig"]["amount"] for x in m["loans"]} for m in doc["summary"]["runoff"]["months"]]
    for d in drawn["debts"]:
        if "at" not in d:
            continue
        told, full = d["lefts"], [y(months[i].get(d["id"], 0), 265000) for i in range(d["at"] + 1)]
        assert full[: len(told) - 1] == told[:-1] and full[-1] == 0, (d["id"], told, full[:4], full[-1])
        assert all(v > 0 for v in full[:-1]), d["id"]
        d["lefts"] = full
    assert sorted(i for e in drawn["ends"] for i in e["ids"]) == sorted(d["id"] for d in drawn["debts"] if "at" in d)
    return {**doc, "drawn": drawn}


def mortgage():
    doc, drawn = base("mortgage"), example(2)
    rows = {}
    for r in re.findall(r"\| (20\d\d) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|", CONTRACT):
        rows[int(r[0])] = [int(x) for x in r[1:]]
    for r in re.findall(r"\| \| (20\d\d) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|", CONTRACT):
        rows[int(r[0])] = [int(x) for x in r[1:]]
    assert sorted(rows) == list(range(2021, 2046)), sorted(rows)
    told, years = {e["year"]: e for e in drawn["draw"]["years"]}, []
    for year, (n, paid, interest, off, left) in sorted(rows.items()):
        e = {"year": year, "payments": n, "made": n if year <= 2026 else 0, "paid": pounds(paid), "off": pounds(off), "left": pounds(left)}
        e |= {"offY": y(off, 265000), "leftY": y(left, 265000), "interest": pounds(interest), "interestY": y(interest, 265000)}
        if year == 2024:
            e["over"] = pounds(5000)
        assert year not in told or told[year] == e, (told.get(year), e)
        years.append(e)
    left = plan = Decimal(265000)
    rate, pay, months = Decimal("0.0439") / 12, Decimal("1456.46"), []
    for i in range(292):
        year, month = 2021 + (6 + i) // 12, (6 + i) % 12 + 1
        if (year, month) == (2027, 1):
            left = Decimal("223079.75")
        left = left * (1 + rate) - pay - (5000 if (year, month) == (2024, 3) else 0)
        left, plan = left if left >= 1 else Decimal(0), plan * (1 + rate) - pay
        name = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()[month - 1]
        months.append({"month": f"{year}-{month:02}", "label": f"{name} {year}", "left": pounds(round(left)), "leftY": y(left, 265000), "planY": y(plan, 265000), "below": pounds(round(plan - left))})
    at = {m["month"]: m for m in months}
    for m in drawn["draw"]["months"]:
        assert at[m["month"]] == m, (m, at[m["month"]])
    drawn["draw"] |= {"years": years, "months": months}
    return {**doc, "drawn": drawn}


def balance():
    text = (ROOT / "backend/tests/golden/debts/debt.akash.personal_loan_2.GBP.json").read_text()
    for was, now in json.loads((KIT / "names.json").read_text()):
        text = re.sub(was, now, text)
    doc = json.loads(text)
    doc["chips"] = [c for c in doc["chips"] if not c["text"].startswith("Ends")]
    doc["sub"] = "No end date on record"
    for s in doc["sections"]:
        if s["kind"] == "stats":
            s["stats"] = [x for x in s["stats"] if x["id"] != "ends"]
        if s["kind"] == "events":
            s["rows"] = [x for x in s["rows"] if x["id"] != "payoff"]
    doc["sections"] = [s for s in doc["sections"] if s["kind"] not in ("stats", "events") or s.get("stats") or s.get("rows")]
    return {**doc, "drawn": example(4)}


OUT.mkdir(parents=True, exist_ok=True)
for name, doc in {"debts": debts(), "mortgage": mortgage(), "homeloan": {**base("homeloan"), "drawn": example(3)}, "balance": balance(), "card": {**base("card"), "drawn": example(5)}}.items():
    (OUT / f"{name}.json").write_text(json.dumps(doc, ensure_ascii=False, indent="\t") + "\n")
    print(name, (OUT / f"{name}.json").stat().st_size)

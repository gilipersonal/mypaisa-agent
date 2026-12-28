"""MA-497: the two documents the pages are drawn from, as the server sends them (backend/tests/golden, the made-up household), in the boards' names.
Assets carries the gains and the losses of the engine's trail, as in MA-492. Nothing here is typed or worked out."""
import json, re
from pathlib import Path
KIT = Path(__file__).resolve().parent
GOLD = KIT.parents[4] / "backend/tests/golden"
NAMES = json.loads((KIT / "names.json").read_text())
def neat(d):
    t = json.dumps(d, ensure_ascii=False)
    for a, b in NAMES:
        t = re.sub(a, b, t)
    return json.loads(t)
read = lambda f: json.loads((GOLD / f).read_text())
home, assets, debts, t = read("home-page/v5.akash.household.GBP.json"), read("assets/assets.akash.household.GBP.json"), read("debts/debts.akash.household.GBP.json"), read("trails/page.json")
of = {g["id"]: g for g in t["groups"]}
assets["trail"] = t["trail"]
for g in assets["groups"]:
    more = of.get(g["id"], {}); rows = {r["id"]: r for r in more.get("rows", [])}
    g |= {k: v for k, v in more.items() if k != "rows"} | {"rows": [r | rows.get(r["id"], {}) for r in g["rows"]]}
for n, d in (("home", home), ("assets", assets), ("debts", debts)):
    (KIT / f"docs/{n}.json").write_text(json.dumps(neat(d), ensure_ascii=False, separators=(",", ":")))
own = float(home["page"]["total"]["figs"][0]["fig"]["amount"])
kinds = sum(float(g["total"]["amount"]) for g in assets["groups"])
print("own", own, "assets' kinds", kinds, "owed", home["page"]["months"][0]["owed"], debts["summary"]["hero"].get("fig"))

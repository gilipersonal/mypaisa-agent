"""MA-469: the made-up household the three options are drawn from, worked out by the app's own code.

Every name, account and figure here is invented for these boards. XIRRs come from `wealth/returns.py` and a deposit's
steps from `wealth/deposits.py`; the rest is sums over the payments and balances below."""

from datetime import date
from decimal import Decimal as D

from mypaisa_agent.wealth.deposits import quarters
from mypaisa_agent.wealth.returns import Flow, xirr

TODAY = date(2026, 12, 21)
RATE = D("110.18")  # rupees to the pound
M = "\u2212"
SYM = {"GBP": "£", "INR": "₹"}


def iso(d):
    return d if isinstance(d, str) else d.isoformat()


def day(d):
    d = date.fromisoformat(iso(d))
    return f"{d:%a} {d.day} {d:%b} {d.year}"


def rupees(n):
    s = str(n)
    head, tail = s[:-3], s[-3:]
    parts = []
    while head:
        parts.insert(0, head[-2:])
        head = head[:-2]
    return ",".join([*parts, tail]) if parts else tail


def words(n, ccy="GBP", pence=False):
    """An amount as the app writes it, in the span that Hide amounts masks."""
    n = abs(D(n))
    whole = n.quantize(D("0.01") if pence else D(1))
    if ccy == "INR":
        out = rupees(int(whole)) + (f".{str(whole).split('.')[1]}" if pence else "")
    else:
        out = f"{whole:,}"
    return f'<span class="m m-{ccy}">{SYM[ccy]}{out}</span>'


def pay(text, way="in"):
    return [[d, float(a), way] for d, a in (x.split(":") for x in text.split())]


def rec(id, fam, cls, kind, name, owner, country, ccy, v, bal, pays=(), **x):
    return dict(id=id, fam=fam, cls=cls, kind=kind, name=name, owner=owner, country=country, ccy=ccy, v=float(v),
                bal=[[iso(d), float(a)] for d, a in bal], pays=sorted(pays), facts=[], **x)


def solve(r):
    fl = [Flow(date.fromisoformat(d), D(str(-a if w == "in" else a)), "in" if w == "in" else "out") for d, a, w in r["pays"]]
    return D(xirr([*fl, Flow(TODAY, D(str(r["v"])), "value")]).rate)


def month_ends(first, last):
    y, m = first
    out = []
    while (y, m) <= last:
        out.append((y, m))
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


# ---------- property ----------
home = rec("home", "house", "property", "Property", "Home, Reading", "Joint", "UK", "GBP", 415000,
           [("2015-06-12", 330000), ("2019-08-20", 362000), ("2022-09-14", 421000), ("2024-03-08", 402000), ("2026-09-15", 415000)],
           opened="2015-06-12", put=330000, loan=212400, loan_name="Mortgage")
nashik = rec("nashik", "house", "property", "Property", "Flat, Nashik", "Mani", "India", "INR", 6100000,
             [("2012-11-05", 2800000), ("2021-04-15", 5200000), ("2026-04-10", 6100000)], opened="2012-11-05", put=2800000, loan=0)
build = rec("build", "build", "property", "Property being built", "Flat being built, Pune", "Joint", "India", "INR", 9200000,
            [("2025-02-10", 8400000), ("2026-11-01", 9200000)], opened="2025-02-10", put=None, loan=4140000, loan_name="Loan drawn",
            sanctioned=6200000, price=9650000, handover="2029-06-30", estimate=True)
# ---------- pensions ----------
work = rec("work", "pension", "pensions", "Workplace pension", "Workplace pension, Harbour", "Akash", "UK", "GBP", 86400,
           [("2023-04-05", 52100), ("2024-04-05", 61380), ("2025-04-04", 60240), ("2026-04-03", 78900), ("2026-11-30", 86400)],
           opened="2023-04-05", put=61500, unlocks=57)
sipp = rec("sipp", "pension", "pensions", "SIPP", "SIPP, River Bank", "Mashu", "UK", "GBP", 31250,
           [("2024-12-20", 21900), ("2025-12-19", 26900), ("2026-12-18", 31250)], opened="2024-12-20", put=28000, unlocks=57)
nps = rec("nps", "pension", "pensions", "NPS", "NPS", "Mani", "India", "INR", 461000,
          [("2025-03-31", 410000), ("2026-03-31", 461000)], opened="2025-03-31", put=385000, unlocks=60)
old = rec("old", "one", "pensions", "Workplace pension", "Old pension, Mill Co", "Mashu", "UK", "GBP", 18400,
          [("2026-04-05", 18400)], opened="2026-04-05", put=None, unlocks=57)
# ---------- investments ----------
_isa = [("2023-09-29", 4960), ("2023-12-29", 6840), ("2024-03-28", 8660), ("2024-06-28", 10420), ("2024-09-30", 11950), ("2024-12-31", 13920),
        ("2025-03-31", 12880), ("2025-06-30", 14310), ("2025-09-30", 17340), ("2025-12-31", 19280), ("2026-03-31", 20310), ("2026-06-30", 23050),
        ("2026-09-30", 25460), ("2026-10-30", 25980), ("2026-11-30", 26560), ("2026-12-21", 27060)]
_monthly = ("2023-07-03:3500 2023-08-01:500 2023-09-01:500 2023-10-02:500 2023-11-01:500 2023-12-01:500 2024-01-02:500 2024-02-01:500 2024-03-01:500 "
            "2024-04-01:500 2024-05-01:500 2024-06-03:500 2024-07-01:500 2024-08-01:500 2024-09-02:500 2024-10-01:500 2024-11-01:500 2024-12-02:500 "
            "2025-01-02:500 2025-02-03:500 2025-03-03:500 2025-04-01:500 2025-05-01:500 2025-06-02:500 2025-07-01:500 2025-08-01:500 2025-09-01:500 "
            "2025-10-01:500 2025-11-03:500 2025-12-01:500 2026-01-02:500 2026-02-02:500 2026-03-02:500 2026-04-01:500 2026-05-01:500 2026-06-01:500 "
            "2026-07-01:500 2026-08-03:500 2026-09-01:500 2026-10-01:500 2026-11-02:500 2026-12-01:500")
_fees = [[d, float((D(a) * D("0.000875")).quantize(D("0.01"))), "fee"] for d, a in _isa if d[5:7] in ("03", "06", "09") or d[5:] in ("12-29", "12-31")]
isa = rec("isa", "account", "investments", "Investment account", "Stocks and Shares ISA", "Akash", "UK", "GBP", 27060, _isa,
          pay(_monthly) + pay("2025-06-17:1500", "out") + _fees, opened="2023-07-03")
gia = rec("gia", "account", "investments", "Investment account", "General investment account", "Akash", "UK", "GBP", 6100,
          [("2026-03-31", 2590), ("2026-06-30", 4310), ("2026-09-30", 5480), ("2026-12-21", 6100)],
          pay("2026-01-08:1200 2026-02-10:800 2026-03-09:650 2026-04-14:900 2026-05-20:400 2026-06-04:500 2026-07-15:750 2026-09-08:600 2026-10-12:450 2026-11-10:300")
          + pay("2026-08-18:250", "out") + pay("2026-09-30:12 2026-12-15:12", "fee"), opened="2026-01-08")


def priced(id, kind, name, owner, country, ccy, units, cost, price, opened, word):
    v = D(str(units)) * D(str(price))
    return rec(id, "block", "investments", kind, name, owner, country, ccy, v, [(opened, D(str(units)) * D(str(cost))), (TODAY, v)],
               opened=opened, units=units, cost=cost, price=price, word=word, put=float(D(str(units)) * D(str(cost))))


gold = priced("gold", "Gold ETC", "Physical Gold ETC", "Akash", "UK", "GBP", 64, 148.20, 212.50, "2023-05-22", "units")
world = priced("world", "ETF", "World Equity ETF", "Mashu", "UK", "GBP", 210, 81.40, 98.60, "2024-02-19", "units")
orbit = priced("orbit", "Share", "Orbit Motors", "Akash", "UK", "GBP", 180, 36.90, 31.40, "2025-05-06", "shares")
fund = priced("fund", "Mutual fund", "Flexi Cap Fund", "Mashu", "India", "INR", 3168, 125, 150, "2022-08-08", "units")


# ---------- deposits ----------
def stairs(id, kind, name, owner, country, ccy, put, pct, opened, matures, per=4):
    if per == 4:
        qs = [(q.day, q.value) for q in quarters(D(put), D(str(pct)) / 100, opened, matures)]
    else:  # interest once a year, the last part-year by the day
        qs, v, k = [], D(put), 1
        a, b = date.fromisoformat(opened), date.fromisoformat(matures)
        while a.replace(year=a.year + k) <= b:
            v *= 1 + D(str(pct)) / 100
            qs.append((iso(a.replace(year=a.year + k)), v))
            k += 1
        last = D((b - a.replace(year=a.year + k - 1)).days) / D("365.25")
        qs.append((matures, v * D((1 + pct / 100) ** float(last))))
    steps = [(opened, D(put)), *qs]
    now = [v for d, v in steps if d <= iso(TODAY)][-1]
    return rec(id, "stairs", "deposits", kind, name, owner, country, ccy, now.quantize(D(1)), steps, opened=opened, put=put, pct=pct, per=per,
               matures=matures, at=float(steps[-1][1].quantize(D(1))))


fd = stairs("fd", "Fixed deposit", "Example Bank deposit", "Akash", "India", "INR", 400000, 7.1, "2024-03-15", "2029-03-15")
kvp = stairs("kvp", "KVP", "Kisan Vikas Patra", "Mani", "India", "INR", 250000, 7.5, "2023-05-05", "2032-12-05", per=1)
kvp["bal"][-1][1], kvp["at"] = 500000.0, 500000.0  # a KVP pays exactly twice what went in
saver = stairs("saver", "Fixed saver", "One-year fixed saver", "Mashu", "UK", "GBP", 12000, 4.35, "2026-01-09", "2027-01-09")
_paid = []
for k in range(1, 61):
    n = 2024 * 12 + 7 + k
    _paid.append(f"{n // 12}-{n % 12 + 1:02d}-10")
mis = rec("mis", "months", "deposits", "Monthly income scheme", "Post Office MIS", "Mani", "India", "INR", 900000, [("2024-08-10", 900000)],
          opened="2024-08-10", put=900000, pct=7.4, matures="2029-08-10", each=5550, days=_paid, at=900000)
ppf = rec("ppf", "account", "deposits", "PPF", "PPF", "Mashu", "India", "INR", 702900,
          [("2022-03-31", 105500), ("2023-03-31", 229000), ("2024-03-31", 366500), ("2025-03-31", 511300), ("2026-03-31", 702900)],
          pay("2021-06-14:100000 2022-06-13:110000 2023-06-12:115000 2024-06-10:112000 2025-06-09:145000"), opened="2021-06-14", matures="2037-03-31", steps=True)
policy = rec("policy", "policy", "deposits", "Endowment policy", "Endowment policy", "Akash", "India", "INR", 512000,
             [("2023-08-14", 351000), ("2024-08-14", 402000), ("2025-08-14", 455000), ("2026-08-14", 512000)],
             [[f"{y}-08-14", 48500.0, "in"] for y in range(2017, 2027)], opened="2017-08-14", matures="2037-08-14", at=1780000, assured=1000000,
             premium=48500, years=20)
# ---------- cash ----------
rainy = rec("rainy", "cash", "cash", "Savings account", "Emergency savings", "Joint", "UK", "GBP", 14000,
            [("2025-03-31", 9100), ("2025-09-30", 11600), ("2026-03-31", 10050), ("2026-06-30", 12480), ("2026-12-21", 14000)],
            pay("2025-01-06:9000 2025-07-07:2300 2026-05-05:2250 2026-10-06:1200") + pay("2026-02-12:1800", "out"), opened="2025-01-06", pct=4.1)
bills = rec("bills", "cash", "cash", "Current account", "Bills account", "Joint", "UK", "GBP", 3420,
            [("2026-09-30", 2910), ("2026-10-30", 4180), ("2026-11-30", 2760), ("2026-12-21", 3420)], opened="2026-09-30", put=None)
nro = rec("nro", "one", "cash", "Savings account", "NRO savings", "Akash", "India", "INR", 284000, [("2026-11-15", 284000)], opened="2026-11-15", put=None)

RECS = [home, build, nashik, work, sipp, old, nps, isa, world, gold, gia, orbit, fund, saver, mis, ppf, policy, fd, kvp, rainy, bills, nro]
CLS = [["property", "Property"], ["pensions", "Pensions"], ["investments", "Investments"], ["deposits", "Deposits and policies"], ["cash", "Cash"]]


def pct(a, places=1):
    a = D(str(a))
    return f"{abs(a):.{places}f}%"


def gbp(r, n):
    return int((D(str(n)) / (RATE if r["ccy"] == "INR" else 1)).quantize(D(1)))


def total(r, way):
    return float(sum(D(str(a)) for _, a, w in r["pays"] if w == way))


for r in RECS:
    c = r["ccy"]
    if r["pays"]:
        r["put"], r["out"], r["fee"] = total(r, "in"), total(r, "out"), total(r, "fee")
    else:
        r["out"], r["fee"] = 0.0, 0.0
    if r["id"] == "mis":
        paid = [d for d in r["days"] if d <= iso(TODAY)]
        r["npaid"], r["out"] = len(paid), float(len(paid) * r["each"])
        r["pays"] = [[d, float(r["each"]), "got"] for d in paid]
    r["gain"] = None if r["put"] is None else round(r["v"] + r["out"] + r["fee"] - r["put"], 2)
    r["g"] = dict(v=gbp(r, r["v"]))
    if r["gain"] is not None:
        g = r["g"]
        g["put"], g["out"], g["fee"] = gbp(r, r["put"]), gbp(r, r["out"]), gbp(r, r["fee"])
        g["gain"] = g["v"] + g["out"] + g["fee"] - g["put"]
    r["xirr"] = float(solve(r)) if r["fam"] == "account" else None
    f = r["facts"]
    amt = lambda n, p=False: words(n, c, p)
    gain = None
    if r["gain"] is not None:
        up = r["gain"] >= 0
        gain = ["Gain" if up else "Loss", amt(r["gain"]), f"{'▲' if up else '▼'} {pct(D(str(abs(r['gain']))) / D(str(r['put'])) * 100)} of what went in", "up" if up else "down"]
    if r["fam"] == "house":
        f += [["Bought for", amt(r["put"]), day(r["opened"]), "in"], gain]
        f += [[r["loan_name"] + " on it", amt(r["loan"]), "River Bank, joint", ""], ["Equity", amt(r["v"] - r["loan"]), "value less the mortgage", ""]] if r["loan"] else [["Loan on it", "None", "on record", ""]]
    elif r["fam"] == "build":
        f += [["Loan drawn", amt(r["loan"]), f"of {amt(r['sanctioned'])} sanctioned", ""], ["Equity", amt(r["v"] - r["loan"]), "the valuation less the loan", ""],
              ["At completion", amt(r["price"]), "the price with its charges; not its value", ""], ["Handover", "Jun 2029", "expected, in about 2½ years", ""]]
    elif r["fam"] == "pension":
        f += [["Put in", amt(r["put"]), "one total, with no dates", "in"], gain, ["Last valued", day(r["bal"][-1][0]), f"the newest of {len(r['bal'])}", ""], ["Unlocks", f"At {r['unlocks']}", "the age the scheme sets", ""]]
    elif r["fam"] == "account":
        n = sum(w == "in" for *_, w in r["pays"])
        out = r["out"] + r["fee"]
        f += [["Put in", amt(r["put"]), f"{n} payments", "in"]]
        if out:
            f += [["Withdrawn", amt(out, out != int(out)), (f"{amt(r['fee'], True)} of it fees" if r["fee"] else ""), "out"]]
        f += [gain, ["XIRR", (M if r["xirr"] < 0 else "") + pct(r["xirr"] * 100), "a year, from its payments", ""]]
        if r["id"] == "ppf":
            f += [["Matures", day(r["matures"]), "MyPaisa asks on the day", ""]]
    elif r["fam"] == "block":
        f += [["Put in", amt(r["put"]), f"{r['units']:,} {r['word']} at {amt(r['cost'], True)}", "in"], gain, [r["word"].capitalize(), f"{r['units']:,}", "correct them in place", ""],
              ["Price", amt(r["price"], True), "the Mon 21 Dec close", ""]]
    elif r["fam"] == "stairs":
        f += [["Put in", amt(r["put"]), day(r["opened"]), "in"], ["Interest so far", amt(r["gain"]), f"▲ {pct(D(str(r['gain'])) / D(str(r['put'])) * 100)} of what went in", "up"],
              ["Rate", f"{r['pct']}%", "a year, added each quarter" if r["per"] == 4 else "a year, added yearly", ""], ["At maturity", amt(r["at"]), day(r["matures"]), ""]]
    elif r["fam"] == "months":
        f += [["Put in", amt(r["put"]), day(r["opened"]), "in"], ["Paid to Mani so far", amt(r["out"]), f"{r['npaid']} payouts", "up"], ["Each month", amt(r["each"]), f"{r['pct']}% a year", ""],
              ["Comes back", amt(r["put"]), day(r["matures"]), ""]]
    elif r["fam"] == "policy":
        f += [["Premiums paid", amt(r["put"]), "10 of 20", "in"], gain, ["Sum assured", amt(r["assured"]), "the life cover", ""], ["At maturity", amt(r["at"]), day(r["matures"]), ""]]
    elif r["fam"] == "cash":
        if r["put"] is not None:
            f += [["Put in", amt(r["put"]), "4 payments", "in"], ["Withdrawn", amt(r["out"]), "once, Thu 12 Feb 2026", "out"], ["Interest", amt(r["gain"]), "worked out from the balances", "up"], ["Rate", f"{r['pct']}%", "a year", ""]]
        else:
            f += [["Access", "Instant", "liquid now", ""], ["Whose", r["owner"], "Akash and Mashu", ""]]
    else:
        f += [["Whose", r["owner"], "all of it", ""], ["On record since", day(r["bal"][0][0]), "the one figure", ""]]
        if r.get("unlocks"):
            f += [["Unlocks", f"At {r['unlocks']}", "the age the scheme sets", ""]]

SUM = dict(v=sum(r["g"]["v"] for r in RECS), known=sum(r["g"]["v"] for r in RECS if r["gain"] is not None))
for k in ("put", "out", "fee"):
    SUM[k] = sum(r["g"].get(k, 0) for r in RECS)
SUM["up"] = sum(max(0, r["g"].get("gain", 0)) for r in RECS)
SUM["down"] = sum(max(0, -r["g"].get("gain", 0)) for r in RECS)
SUM["rest"] = SUM["v"] - SUM["known"]
assert SUM["put"] - SUM["out"] - SUM["fee"] + SUM["up"] - SUM["down"] + SUM["rest"] == SUM["v"]
DATA = dict(today=iso(TODAY), rate=float(RATE), recs=RECS, cls=CLS, sum=SUM, months=[f"{y}-{m:02d}" for y, m in month_ends((2024, 1), (2027, 12))])

if __name__ == "__main__":
    for r in RECS:
        print(f"{r['id']:7} {r['g']}", "xirr" if r["xirr"] is not None else "", r["xirr"] or "", r.get("at", ""))
    print(SUM)

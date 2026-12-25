"""MA-477: the one made-up household every option draws. No figure, name or number here is anyone's real one.

`python3 kit/figures.py` prints the totals, so a board can be checked by eye. Every total is a sum of RECORDS or DEBTS:
nothing is typed twice."""

from datetime import date

TODAY = date(2026, 12, 24)
RATES = {"GBP": 1, "INR": 110.18, "USD": 1.33, "EUR": 1.15}  # one pound buys
HORIZON = 226  # months, to Oct 2045, when the last loan with an end date is paid off

# name, kind, country, whose (share of each), worth today in pounds, worth at maturity (or None), ready to spend?, note
RECORDS = [
    ("Home, Reading", "Property", "UK", {"Akash": 0.5, "Mashu": 0.5}, 412000, None, False, "your estimate, Oct 2026"),
    ("Flat, Pune", "Property", "India", {"Akash": 0.5, "Mashu": 0.5}, 168400, None, False, "your estimate, Aug 2026"),
    ("Flat, Jaipur", "Property", "India", {"Akash": 1}, 112000, None, False, "being built, ready 2028"),
    ("Family house, Nashik", "Property", "India", {"Mani": 1}, 60000, None, False, "your estimate, Jan 2026"),
    ("Northgate pension", "Pensions", "UK", {"Akash": 1}, 64200, None, False, "opens at 57"),
    ("Harbour pension", "Pensions", "UK", {"Mashu": 1}, 38900, None, False, "opens at 57"),
    ("NPS, Tier I", "Pensions", "India", {"Mashu": 1}, 7583, None, False, "opens at 60"),
    ("Stocks and shares ISA", "Investments", "UK", {"Akash": 1}, 71450, None, True, "at last night's price"),
    ("Index funds", "Investments", "UK", {"Mashu": 1}, 38260, None, True, "at last night's price"),
    ("Mutual funds", "Investments", "India", {"Akash": 1}, 32600, None, True, "at last night's price"),
    ("Fixed-rate saver", "Deposits", "UK", {"Mashu": 1}, 10000, 10460, False, "matures 12 Jan 2027"),
    ("Post Office term deposits", "Deposits", "India", {"Mani": 1}, 46314, 58120, False, "next matures 25 May 2027"),
    ("Bank fixed deposits", "Deposits", "India", {"Akash": 1}, 61364, 74900, False, "next matures 2 Mar 2027"),
    ("Joint current account", "Cash", "UK", {"Akash": 0.5, "Mashu": 0.5}, 8240, None, True, "today"),
    ("Easy-access savings", "Cash", "UK", {"Akash": 1}, 41000, None, True, "4.1%"),
    ("Savings accounts", "Cash", "India", {"Mani": 1}, 6216, None, True, "today"),
]
KINDS = ["Property", "Pensions", "Investments", "Deposits", "Cash"]  # colours --mp-chart-line, -2, -4, -5, -3 in this order

# name, country, whose, owed today, yearly rate %, monthly payment, last payment (None: no end date on record), note
DEBTS = [
    ("Mortgage, Reading", "UK", {"Akash": 0.5, "Mashu": 0.5}, 223080, 4.39, 1456, date(2045, 10, 1), "fixed to 30 Jun 2028"),
    ("Home loan, Pune flat", "India", {"Akash": 1}, 13474, 8.4, 358, date(2030, 7, 5), ""),
    ("Car loan", "UK", {"Akash": 1}, 8644, 5.9, 347, date(2029, 2, 20), ""),
    ("Phone plan", "UK", {"Mashu": 1}, 375, 0.0, 75, date(2027, 5, 1), ""),
    ("Family loan, Jaipur flat", "India", {"Akash": 1}, 73730, None, None, None, "no rate, payment or end date on record"),
]

# what pays out next: day, name, gets, held now, whose
MATURING = [
    ("2027-01-12", "Fixed-rate saver", 10460, 10000, "Mashu"),
    ("2027-03-02", "Bank fixed deposit 2", 9870, 9100, "Akash"),
    ("2027-05-25", "Post Office term deposit", 12400, 10700, "Mani"),
    ("2027-09-18", "Bank fixed deposit 3", 14150, 12600, "Akash"),
    ("2028-01-25", "Bank fixed deposit 4", 11020, 9300, "Akash"),
]
MONTH = {"in": 6850, "loans": 2236, "spend": 2940}  # money in, loan payments, everything else, in December 2026
# net worth on the last day of each month since records began in the app; the last one is today's
PAST = [812400, 815900, 818300, 822700, 829100, 831600, 836900, 841200, 846800, 850300, 855100, None]


def left(owed, rate, pay, end, months):
    """What is owed each month from now: this month first, nought from the last payment on."""
    if end is None:
        return [owed] * (months + 1)
    n = (end.year - TODAY.year) * 12 + end.month - TODAY.month
    r = (rate or 0) / 1200
    f = [((1 + r) ** n - (1 + r) ** k) / ((1 + r) ** n - 1) if r else (n - k) / n for k in range(n)]
    return [round(owed * x) for x in f] + [0] * (months + 1 - n)


def invested(start, monthly, yearly, months):
    out, v = [start], start
    for _ in range(months):
        v = v * (1 + yearly / 1200) + monthly
        out.append(round(v))
    return out


OWN = sum(r[4] for r in RECORDS)
OWE = sum(d[3] for d in DEBTS)
NET = OWN - OWE
PAST[-1] = NET
GROWING = sum(r[4] for r in RECORDS if r[1] in ("Investments", "Pensions"))
DATA = {
    "today": TODAY.isoformat(),
    "rates": RATES,
    "own": OWN, "owe": OWE, "net": NET,
    "liquid": sum(r[4] for r in RECORDS if r[6]),
    "at_maturity": sum(r[5] or r[4] for r in RECORDS),
    "kinds": [{"k": k, "v": sum(r[4] for r in RECORDS if r[1] == k), "n": sum(r[1] == k for r in RECORDS)} for k in KINDS],
    "records": [dict(zip(("name", "kind", "country", "who", "v", "at", "liquid", "note"), r)) for r in RECORDS],
    "debts": [{"name": d[0], "country": d[1], "who": d[2], "v": d[3], "rate": d[4], "pay": d[5], "end": d[6].isoformat() if d[6] else None, "note": d[7], "left": left(d[3], d[4], d[5], d[6], HORIZON)} for d in DEBTS],
    "invested": invested(GROWING, 900, 5.0, HORIZON),
    "maturing": [dict(zip(("day", "name", "gets", "now", "who"), x)) for x in MATURING],
    "month": MONTH, "past": PAST,
}
DATA["crosses"] = next((i for i in range(HORIZON + 1) if DATA["invested"][i] >= sum(d["left"][i] for d in DATA["debts"])), None)


# ---- the picked option's other states (1a): the same household, changed in one way each. Every sum is worked out here. ----
def _last(end):
    return (end.year - TODAY.year) * 12 + end.month - TODAY.month


def state(records=RECORDS, debts=DEBTS, maturing=MATURING, stuck=(), top=340000, ticks=(300000, 150000), **more):
    """One state's document. `stuck` names the loans that have an end date but no payment that clears them; `top` and
    `ticks` are the line's scale, in pounds; `more` holds the words that change (ccy, me, people)."""
    clears = [d for d in debts if d[6] and d[0] not in stuck]
    months = max((_last(d[6]) for d in clears), default=0)
    kinds = [k for k in KINDS if any(r[1] == k for r in records)]
    return {
        "today": TODAY.isoformat(), "rates": RATES, "people": ["Akash", "Mashu", "Mani"], "top": top, "ticks": list(ticks),
        "own": sum(r[4] for r in records), "owe": sum(d[3] for d in debts),
        "liquid": sum(r[4] for r in records if r[6]), "at_maturity": sum(r[5] or r[4] for r in records),
        "kinds": [{"k": k, "v": sum(r[4] for r in records if r[1] == k)} for k in kinds],
        "records": [dict(zip(("name", "kind", "country", "who", "v", "at", "liquid", "note"), r)) for r in records],
        "debts": [{"name": d[0], "v": d[3], "pay": d[5], "end": d[6].isoformat() if d[6] else None, "stays": d not in clears,
                   "left": left(d[3], d[4], d[5], d[6] if d in clears else None, months)} for d in debts],
        "maturing": [dict(zip(("day", "name", "gets", "now", "who"), x)) for x in maturing],
        **more,
    }


def one(member, **more):
    """One member's own part of everything: the view the pill's "Me" gives."""
    recs = [(*r[:3], {member: 1}, round(r[4] * r[3][member]), r[5] and round(r[5] * r[3][member]), r[6],
             r[7] if r[3][member] == 1 else "your half") for r in RECORDS if member in r[3]]
    owes = [(*d[:3], round(d[3] * d[2][member]), d[4], d[5] and round(d[5] * d[2][member]), d[6], d[7]) for d in DEBTS if member in d[2]]
    return state(recs, owes, [x for x in MATURING if x[4] == member], me=member, people=[], **more)


FAMILY = DEBTS[4]
LONG = {
    "Home, Reading": "Home, 14 Caversham Park Heights, Reading", "Flat, Pune": "Flat 1204, Tower B, Riverside Gardens, Pune",
    "Family house, Nashik": "Family house near the old railway station, Nashik",
    "Stocks and shares ISA": "Stocks and shares ISA, moved from the old provider",
    "Bank fixed deposits": "Bank fixed deposits, five-year, interest at the end",
    "Mortgage, Reading": "Mortgage on the home at 14 Caversham Park Heights, Reading, joint",
    "Home loan, Pune flat": "Home loan on the flat at Riverside Gardens, Pune, second part",
    "Family loan, Jaipur flat": "Family loan towards the flat being built in Jaipur, no papers",
    "Post Office term deposit": "Post Office term deposit, five-year, opened at the head office",
    "Bank fixed deposit 2": "Bank fixed deposit 2, interest paid at the end of the term",
}
WHO = {"Mashu": "Venkatalakshmi Ramanathan"}


def long(x, at):
    y = list(x)
    y[at] = LONG.get(y[at], y[at])
    return tuple({WHO.get(k, k): v for k, v in i.items()} if isinstance(i, dict) else WHO.get(i, i) if isinstance(i, str) else i for i in y)


# the household of backend/tests/golden/home-page/owes-more.json: four records, one flat of its own, and the same five loans
FEW = [("Flat, Leeds", "Property", "UK", {"Akash": 0.5, "Mashu": 0.5}, 176000, None, False, "valued 5 Oct"),
       *({r[0]: r for r in RECORDS}[n] for n in ("Easy-access savings", "Fixed-rate saver", "Joint current account"))]

SETS = {
    "today": state(),
    "clear": state(debts=[]),
    "stays": state(debts=[FAMILY, ("Loan from a cousin", "India", {"Mani": 1}, 4200, None, None, None, "")]),
    "me": one("Akash", top=225000, ticks=(200000, 100000)),
    "rupees": state(ccy="INR", ticks=(3e7 / RATES["INR"], 1.5e7 / RATES["INR"])),
    "stuck": state(debts=[*DEBTS[:3], ("Credit card", "UK", {"Akash": 1}, 1840, None, None, None, ""),
                          ("Personal loan", "UK", {"Mashu": 1}, 6200, 14.9, 60, date(2031, 6, 1), "")],
                   stuck=("Personal loan",), top=270000, ticks=(200000, 100000)),
    "many": state(debts=[*DEBTS[:2], ("Study loan", "UK", {"Mashu": 1}, 7200, 6.2, 114, date(2033, 4, 1), ""), DEBTS[2],
                         ("Boiler plan", "UK", {"Akash": 1}, 1890, 0.0, 90, date(2028, 9, 1), ""),
                         ("Sofa plan", "UK", {"Mashu": 1}, 605, 0.0, 55, date(2027, 11, 1), ""), DEBTS[3], FAMILY], top=350000),
    "long": state([long(r, 0) for r in RECORDS], [long(d, 0) for d in DEBTS], [long(x, 1) for x in MATURING],
                  people=["Akash", WHO["Mashu"], "Mani"]),
    "owes": state(FEW, maturing=MATURING[:1], people=["Akash", "Mashu"]),
}

if __name__ == "__main__":
    print({k: DATA[k] for k in ("own", "owe", "net", "liquid", "at_maturity", "kinds", "crosses")})
    print([(d["name"], d["left"][0], d["left"][24], d["left"][-1]) for d in DATA["debts"]])

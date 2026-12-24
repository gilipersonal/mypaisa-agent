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

if __name__ == "__main__":
    print({k: DATA[k] for k in ("own", "owe", "net", "liquid", "at_maturity", "kinds", "crosses")})
    print([(d["name"], d["left"][0], d["left"][24], d["left"][-1]) for d in DATA["debts"]])

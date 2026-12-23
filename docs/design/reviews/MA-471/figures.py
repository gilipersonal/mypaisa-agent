"""MA-471: the made-up pensions the boards draw. No figure, name or number here is anyone's real one.

A pension's value is read each month for five years. What was paid in is known only on the days a provider's app gives it
(5 years, 3 years, 1 year and 3 months back, and now), so between those days it is drawn straight."""

import random
from datetime import date

TODAY = date(2026, 12, 23)
KNOWN = (0, 24, 48, 57, 60)  # the months whose paid-in total the app's own tabs give


def months(count: int) -> list[str]:
    out = []
    for back in range(count - 1, -1, -1):
        m = TODAY.year * 12 + TODAY.month - 1 - back
        out.append(date(m // 12, m % 12 + 1, 23).isoformat())
    return out


def grow(start: float, paid: list[float], quarterly: list[float], seed: int, wobble: float) -> tuple[list[float], list[float]]:
    rnd = random.Random(seed)
    value, total, vs, ps = start, 0.0, [start], [0.0]
    for m, p in enumerate(paid):
        r = quarterly[m // 3] / 300 + rnd.uniform(-wobble, wobble)
        value = value * (1 + r) + p
        total += p
        vs.append(round(value, 2))
        ps.append(round(total, 2))
    return vs, ps


def straight(ps: list[float]) -> list[float]:
    out = []
    for i in range(len(ps)):
        a = max(k for k in KNOWN if k <= i)
        b = min(k for k in KNOWN if k >= i)
        out.append(round(ps[a] if a == b else ps[a] + (ps[b] - ps[a]) * (i - a) / (b - a), 2))
    return out


def yearly(vs: list[float], ps: list[float]) -> float:
    """The yearly rate that turns the start and each month's payment into today's value."""
    lo, hi = -0.9, 1.0
    for _ in range(200):
        r = (lo + hi) / 2
        got = vs[0] * (1 + r) ** 5 + sum((ps[i] - ps[i - 1]) * (1 + r) ** ((60 - i) / 12) for i in range(1, 61))
        lo, hi = (r, hi) if got < vs[-1] else (lo, r)
    return round((lo + hi) / 2 * 100, 1)


RISE = [1.4, -6.8, -7.4, -2.2, 3.4, 2.6, 1.9, -0.8, 6.1, 4.4, 1.6, 2.9, 3.6, -6.9, 5.2, 5.3, 3.8, 2.2, 5.1, 0.6]
NV, NP = grow(3240.0, [200] * 12 + [215] * 12 + [230] * 12 + [245] * 12 + [260] * 12, RISE, 7, 0.006)
NP = straight(NP)
IV, IP = grow(212000.0, [6000] * 12 + [6500] * 12 + [7000] * 12 + [7500] * 12 + [8000] * 12, [x * 0.9 + 0.5 for x in RISE], 11, 0.005)
IP = straight(IP)

DATA = {
    "today": TODAY.isoformat(),
    "days": months(61),
    "known": KNOWN,
    "north": {"v": NV, "p": NP, "rate": yearly(NV, NP), "ccy": "GBP", "from": "Northgate"},
    "total": {"v": NV, "p": NP, "rate": 0, "ccy": "GBP", "from": "Northgate", "known5": 4},
    "nps": {"v": IV, "p": IP, "rate": yearly(IV, IP), "ccy": "INR", "from": "NPS"},
}

if __name__ == "__main__":
    for k in ("north", "nps"):
        d = DATA[k]
        print(k, d["v"][0], d["v"][-1], "paid", d["p"][-1], "growth", round(d["v"][-1] - d["v"][0] - d["p"][-1], 2), "rate", d["rate"], "low", min(v - d["v"][0] - p for v, p in zip(d["v"], d["p"])))

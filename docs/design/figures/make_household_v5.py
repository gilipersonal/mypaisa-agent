"""The made-up household behind household-v5 (MA-378): the real household's shape, none of its figures.

v5 has the records the owner's real household has, by kind and by owner pattern, with every figure made up from
random.Random(378), never derived, scaled or perturbed from a real one. The bank, insurer, asset and share names are the
ones the owner said to keep; every person is a test name (Akash, Mashu, Mani and Rishi); every id is new, keyed by kind
and number. v4's records are kept as made-up extras, with their v4 ids and figures, owners remapped arun -> akash and
asha -> mashu, so the pages built on v4 still find them. A design aid, not the product's engine.

Run: python3 -I make_household_v5.py > household-v5.json   (check: python3 -I household_v5.py check household-v5.json)
"""
from __future__ import annotations

import calendar
import json
import random
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
rng = random.Random(378)

TODAY = date(2026, 12, 2)
CLOSE = date(2026, 12, 1)
GBPINR = round(rng.uniform(110.0, 118.0), 2)
USDINR = round(rng.uniform(84.0, 90.0), 2)
GBPUSD = round(GBPINR / USDINR, 4)
USDPLN = round(rng.uniform(3.85, 4.20), 4)
GBPEUR = 1.17  # MA-388 (Arun's answer D1): the scenes' euro, a constant, never drawn, so no other figure moves


# --- Helpers ---------------------------------------------------------------------------------------------------------

def amount(lo: float, hi: float, step: float = 1) -> float:
    """A made-up amount between lo and hi, on a round step."""
    n = rng.randint(int(lo // step), int(hi // step))
    return float(n * step)


def rate(lo: float, hi: float) -> float:
    return round(rng.uniform(lo, hi) / 0.05) * 0.05 / 100  # a bank's rate, on a 0.05% step


def day(lo: date, hi: date) -> date:
    return date.fromordinal(rng.randint(lo.toordinal(), hi.toordinal()))


def add_months(d: date, n: int) -> date:
    y, m = divmod(d.month - 1 + n, 12)
    year, month = d.year + y, m + 1
    return date(year, month, min(d.day, calendar.monthrange(year, month)[1]))


def ym(d: date) -> str:
    return f'{d.year}-{d.month:02d}'


def long_day(d: date) -> str:
    return f'{d.day} {d.strftime("%b")} {d.year}'


def inr(x: float) -> str:
    s = f'{round(x):d}'
    head, tail = s[:-3], s[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return '₹' + ','.join(groups + [tail]) if groups else '₹' + tail


def gbp(x: float) -> str:
    return f'£{round(x):,}'


def money(x: float, ccy: str) -> str:
    return gbp(x) if ccy == 'GBP' else inr(x)


def xirr(flows: list[tuple[date, float]]) -> float:
    t0 = flows[0][0]
    npv = lambda r: sum(v / (1 + r) ** ((d - t0).days / 365.25) for d, v in flows)
    lo, hi = -0.99, 10.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if npv(mid) > 0:
            lo = mid
        else:
            hi = mid
    return round(mid, 4)


def compound(p: float, r: float, years: float, per_year: int = 4) -> float:
    return round(p * (1 + r / per_year) ** (years * per_year), 2)


A, M, N = 'akash', 'mashu', 'mani'
counters: dict[str, int] = {}


def new_id(kind: str) -> str:
    counters[kind] = counters.get(kind, 0) + 1
    return f'{kind}_{counters[kind]}'


def flows_note(cfs) -> list:
    return [[d.isoformat(), round(v, 2)] for d, v in cfs]


# --- Members ---------------------------------------------------------------------------------------------------------

SALARY = {A: amount(3800, 5600, 50), M: amount(2600, 3800, 50)}
members = [
    {'id': A, 'name': 'Akash', 'role': 'owner', 'admin': True, 'access': 'admin',
     'salary_net_month_gbp': {'2026': SALARY[A]}},
    {'id': M, 'name': 'Mashu', 'role': 'member', 'admin': False, 'access': 'standard',
     'salary_net_month_gbp': {'2026': SALARY[M]}},
    {'id': N, 'name': 'Mani', 'role': 'member', 'admin': False, 'access': 'standard', 'called': 'Ma'},
]

# --- Assets: the real household's shape ------------------------------------------------------------------------------

assets: list[dict] = []


# where a record is held (a bank, an insurer, a broker): the record's JSON key, named apart from the data it holds
HELD_KEY = 'account'


def asset(kind: str, name: str, ccy: str, owners: list, value: float, liquidity: str, growth: dict, **more) -> dict:
    a = {'id': new_id(kind), 'kind': kind, 'name': name, 'country': 'UK' if ccy == 'GBP' else 'IN', 'ccy': ccy,
         'owners': owners, 'value': round(value, 2), 'liquidity': liquidity, **more, 'growth': growth}
    assets.append(a)
    return a


def no_growth() -> dict:
    return {'method': 'none', 'rate': None, 'from': None, 'to': TODAY.isoformat(), 'flows': [],
            'note': 'cash, savings or a deposit: no growth'}


def fixed(principal: float, at_maturity: float | None, opened: date, matures: date | None, contract: float | None,
          ccy: str = 'INR') -> dict:
    if matures and at_maturity is not None:
        until = f'until {long_day(matures)}, then {money(at_maturity, ccy)}'
    else:
        until = f'until {long_day(matures)}' if matures else 'until it matures'
    return {'method': 'fixed_maturity', 'rate': None, 'from': opened.isoformat(),
            'to': matures.isoformat() if matures else None, 'flows': [],
            'note': f'fixed at maturity: worth {money(principal, ccy)} {until}; no growth in between',
            'value_until_maturity': round(principal, 2), 'at_maturity': at_maturity, 'contract_rate': contract}


def deposit(kind: str, name: str, held_at: str, owner: str, *, years: float, joint: bool = False, matured: bool = False,
            with_rate: bool = True, opened_shown: bool = True, implied: bool = False, quarterly_payout: bool = False,
            matures: date | None = None, lo: float = 50000, hi: float = 500000) -> dict:
    principal = amount(lo, hi, 1000)
    r = rate(6.5, 7.8)
    if matured:
        matures = day(date(2025, 3, 1), date(2026, 10, 31))
    matures = matures or day(date(2027, 1, 15), date(2030, 12, 31))
    opened = add_months(matures, -round(years * 12))
    if kind == 'kvp':
        at_mat = principal * 2
    elif kind == 'mis' or quarterly_payout:
        at_mat = principal
    else:
        at_mat = compound(principal, r, years)
    name = name.format(rate=f'{r * 100:.2f}'.rstrip('0').rstrip('.'), years=f'{years:g}')
    more: dict = {HELD_KEY: held_at}
    if joint:
        more['joint_holders'] = [A]
    more['principal'] = principal
    more['at_maturity'] = at_mat
    more['matures'] = matures.isoformat()
    if with_rate:
        more['rate'] = r
    if opened_shown:
        more['opened'] = opened.isoformat()
    if kind == 'mis':
        more['monthly_payout'] = round(principal * r / 12, 2)
    if quarterly_payout:
        more['payout_text'] = f'{inr(principal * r / 4)} a quarter'
    if implied:
        more['rate_implied_by_maturity'] = round((at_mat / principal) ** (1 / years) - 1, 4)
    if matured:
        more.update(stale=True, value_note='matured before today; kept out of the totals')
    elif kind != 'mis':
        more['value_note'] = 'fixed at maturity: the principal until the maturity day, then the maturity value'
    value = at_mat if matured else principal
    liquidity = 'matured' if matured else f'locked until {long_day(matures)}'
    g = fixed(principal, at_mat, opened, matures, r if with_rate else None)
    return asset(kind, name, 'INR', [[owner, 100]], value, liquidity, g, **more)


def savings(name: str, held_at: str | None, owners: list, lo: float, hi: float, ccy: str = 'INR', joint: bool = False,
            kind: str = 'savings_account') -> dict:
    more: dict = {HELD_KEY: held_at} if held_at else {}
    if joint:
        more['joint_holders'] = [A]
    return asset(kind, name, ccy, owners, amount(lo, hi, 1 if ccy == 'GBP' else 10), 'liquid', no_growth(), **more)


# LIC endowments, Akash's.
for name in ['LIC Jeevan Labh', 'LIC Jeevan Anand', 'LIC New Money Back Policy', 'LIC Jeevan Anand, second policy',
             'LIC New Endowment Plan']:
    value = amount(150000, 700000, 1000)
    premium = amount(18000, 60000, 500)
    premiums_until = day(date(2027, 6, 1), date(2033, 12, 31))
    matures = day(date(2031, 1, 1), date(2045, 12, 31))
    sum_assured = amount(300000, 1500000, 25000)
    at_mat = round(sum_assured * rng.uniform(1.3, 1.9), -3)
    cfs = [(TODAY, -value)]
    d = add_months(TODAY, 12)
    while d <= premiums_until:
        cfs.append((d, -premium))
        d = add_months(d, 12)
    cfs.append((matures, at_mat))
    g = fixed(value, at_mat, TODAY, matures, None)
    g['maturity_irr'] = {'rate': xirr(cfs), 'cashflows': flows_note(cfs),
                         'note': 'information only, drives nothing: today\'s value and each premium still due paid '
                                 'in, the maturity value paid out'}
    asset('endowment', name, 'INR', [[A, 100]], value, f'locked until {long_day(matures)}', g, **{HELD_KEY: 'LIC policy'},
          value_note='the surrender value on the last statement', premium_year=premium,
          premium_frequency=rng.choice(['monthly', 'quarterly', 'yearly']), premiums_until=premiums_until.isoformat(),
          matures=matures.isoformat(), at_maturity=at_mat, sum_assured=sum_assured)

deposit('fixed_deposit', 'Fixed deposit · SBI', 'SBI FD', A, years=3, matured=True, with_rate=False,
        opened_shown=False)

# The ULIP, Akash's.
_value = amount(300000, 900000, 1000)
_matures = day(date(2035, 1, 1), date(2040, 12, 31))
_at = round(_value * rng.uniform(1.6, 2.4), -3)
_g = fixed(_value, _at, TODAY, _matures, None)
_cfs = [(TODAY, -_value), (_matures, _at)]
_g['maturity_irr'] = {'rate': xirr(_cfs), 'cashflows': flows_note(_cfs),
                      'note': 'information only, drives nothing: today\'s value against the maturity value'}
asset('ulip', 'HDFC Life Combo Sanchay (ULIP)', 'INR', [[A, 100]], _value, f'locked until {long_day(_matures)}', _g,
      **{HELD_KEY: 'HDFC Life policy'}, value_note='the fund value on the last statement',
      premium_year=amount(50000, 150000, 1000), premium_years=float(rng.randint(5, 10)),
      matures=_matures.isoformat(), at_maturity=_at)

# Post Office, Mani's.
_po_soon = day(date(2026, 12, 10), date(2026, 12, 31))
_po_batch = day(date(2027, 3, 1), date(2027, 6, 30))
deposit('fixed_deposit', 'TD {years} yr · Post Office', 'Post Office deposit', N, years=5, with_rate=False,
        matures=_po_batch)
savings('Savings Bank · Post Office', 'Post Office account', [[N, 100]], 2000, 60000)
savings('Savings Bank · Post Office', 'Post Office account', [[N, 100]], 2000, 60000)
deposit('kvp', 'Kisan Vikas · Post Office', 'Post Office deposit', N, years=9.5, matured=True, with_rate=False,
        opened_shown=False)
deposit('fixed_deposit', 'Term Deposit {years} yr ({rate}%) · Post Office', 'Post Office deposit', N, years=2,
        implied=True, matures=_po_soon)
for _ in range(5):
    deposit('fixed_deposit', 'Term Deposit {years} yr ({rate}%) · Post Office', 'Post Office deposit', N, years=5,
            implied=True, matures=_po_batch)
_mis_matures = day(date(2029, 6, 1), date(2030, 6, 30))
mis = [deposit('mis', 'MIS {years} yrs · Post Office', 'Post Office deposit', N, years=5, matures=_mis_matures,
               lo=300000, hi=900000) for _ in range(3)]

# Bank of India, Mani's.
for _ in range(3):
    savings('Savings · BOI', 'BOI account', [[N, 100]], 5000, 150000, joint=True)
for _ in range(2):
    deposit('fixed_deposit', 'Fixed Deposit 444 days @{rate}% · BOI', 'BOI deposit', N, years=1.2, matured=True,
            opened_shown=False)
_boi_mid = day(date(2027, 4, 1), date(2027, 8, 31))
for when in (_boi_mid, day(date(2027, 10, 1), date(2028, 3, 31)), _boi_mid):
    deposit('fixed_deposit', 'Fixed Deposit @{rate}% · BOI', 'BOI deposit', N, years=1, opened_shown=False,
            matures=when)
for _ in range(2):
    deposit('fixed_deposit', 'Fixed Deposit @{rate}% for {years} year · BOI', 'BOI deposit', N, years=1, matured=True,
            opened_shown=False)
deposit('fixed_deposit', 'Fixed Deposit @{rate}% for {years} year · BOI', 'BOI deposit', N, years=1, implied=True,
        matures=_boi_mid)

# SBI, Mani's.
savings('Savings · SBI', 'SBI account', [[N, 100]], 5000, 150000, joint=True)
savings('Savings [Debit card] · SBI', 'SBI account', [[N, 100]], 5000, 80000)
savings('Savings · SBI', 'SBI account', [[N, 100]], 5000, 80000)
savings('Pension Savings · SBI', 'SBI account', [[N, 100]], 5000, 80000)
sbi_quarterly = deposit('fixed_deposit', 'Fixed Deposit {years}yrs (Quarterly) @{rate}% · SBI', 'SBI deposit', N,
                        years=5, joint=True, quarterly_payout=True, lo=500000, hi=1500000)
for yrs in (5, 4, 2.5):
    deposit('fixed_deposit', 'Fixed Deposit {years}yrs @{rate}% · SBI', 'SBI deposit', N, years=yrs, joint=True,
            implied=True)
savings('Savings · Allahabad Bank', 'Allahabad Bank account', [[N, 100]], 2000, 40000, joint=True)

# UK pensions, the ISA, cash.
_valued = day(date(2026, 9, 1), date(2026, 11, 30))
_earlier_day = day(date(2024, 3, 1), date(2025, 3, 31))
_pension = amount(42000, 88000, 1)
_earlier = round(_pension * rng.uniform(0.70, 0.85))
_cfs = [(_earlier_day, -_earlier), (_valued, _pension)]
asset('workplace_pension', 'Workplace pension · Aviva', 'GBP', [[A, 100]], _pension, 'locked until 57',
      # Arun, 2 Dec 2026 (MA-380): the made-up XIRR over its two valuations compounded to millions, so its rate is
      # null and it grows at the default 6%, as a pension with no reliable history does; its valuations stay.
      {'method': 'valuation_xirr', 'rate': None, 'from': _earlier_day.isoformat(), 'to': _valued.isoformat(),
       'flows': [], 'note': 'two dated valuations, but no reliable history: their XIRR is not used, and it grows at '
                            'the default 6% a year (the owner, 2 Dec 2026)', 'cashflows': flows_note(_cfs),
       'valuations': 2},
      value_note='the newest statement', unlocks_at=57,
      # MA-217 (Arun's Q1 b, 11 Dec 2026): the undated one's `what` is the words the sheet shows beside it
      earlier_values=[{'what': 'an earlier statement', 'value': float(_earlier), 'as_of': _earlier_day.isoformat()},
                      {'what': 'a figure from an old sheet', 'value': float(round(_earlier * 0.8)),
                       'as_of': None}],
      valued=_valued.isoformat())
_valued_b = day(date(2026, 6, 1), date(2026, 11, 30))
asset('workplace_pension', 'Workplace pension', 'GBP', [[M, 100]], amount(12000, 35000, 1), 'locked until 57',
      {'method': 'valuation_xirr', 'rate': None, 'from': _valued_b.isoformat(), 'to': _valued_b.isoformat(),
       'flows': [], 'note': 'one dated valuation only, so no rate yet', 'valuations': 1},
      unlocks_at=57, valued=_valued_b.isoformat())
_isa = amount(15000, 40000, 1)
_isa_paid = round(_isa * rng.uniform(0.72, 0.9))
_isa_from = day(date(2021, 1, 1), date(2022, 12, 31))
_isa_cagr = round((_isa / _isa_paid) ** (365.25 / (TODAY - _isa_from).days) - 1, 4)
asset('share', 'Stocks and shares ISA', 'GBP', [[A, 100]], _isa, 'liquid',
      {'method': 'default', 'rate': 0.06, 'from': None, 'to': TODAY.isoformat(), 'flows': [],
       'note': 'XIRR needs dated flows; the pay-ins are undated, so the default 6% a year',
       'observed_cagr': {'rate': _isa_cagr, 'from': _isa_from.isoformat(), 'to': TODAY.isoformat(),
                         'start_value': float(_isa_paid), 'alternative_rate': round(_isa_cagr + 0.012, 4),
                         'note': 'information only: what was paid in against today\'s value, on dates not recorded'}},
      **{HELD_KEY: 'ISA'}, invested=float(_isa_paid), value_note='the newest statement; it holds both ISAs',
      earlier_values=[{'what': 'eToro ISA', 'value': float(round(_isa * 0.55)), 'as_of': '2024-04-05'},
                      {'what': 'BlackRock ISA', 'value': float(round(_isa * 0.3)), 'as_of': None}],
      xirr=None, xirr_note='no dated flows, so the default 6%')
asset('rent_deposit', 'Tenancy deposit · Scotland safe deposit scheme', 'GBP', [[A, 100]], amount(1200, 2400, 25),
      'locked', no_growth(), valued=day(date(2024, 6, 1), date(2025, 12, 31)).isoformat(),
      value_note='as lodged with the scheme; the tenancy has changed since, so it may have too')
savings('UK savings · Mashu', None, [[M, 100]], 800, 6000, ccy='GBP', kind='cash')
savings('UK savings · Akash', None, [[A, 100]], 1500, 9000, ccy='GBP', kind='cash')
_valued_n = day(date(2026, 3, 1), date(2026, 11, 30))
asset('nps', 'NPS · Mashu', 'INR', [[M, 100]], amount(200000, 700000, 1), 'locked until 60',
      {'method': 'valuation_xirr', 'rate': None, 'from': _valued_n.isoformat(), 'to': _valued_n.isoformat(),
       'flows': [], 'note': 'one dated valuation only, so no rate yet', 'valuations': 1},
      unlocks_at=60, valued=_valued_n.isoformat())


def default_growth(why: str) -> dict:
    return {'method': 'default', 'rate': 0.06, 'from': None, 'to': TODAY.isoformat(), 'flows': [],
            'note': f'XIRR needs dated flows; none, so the default 6% a year: {why}'}


for who, label, lo, hi in ((A, 'Akash', 300000, 1200000), (M, 'Mashu', 100000, 500000)):
    asset('mutual_fund', f'Mutual funds · {label}', 'INR', [[who, 100]], amount(lo, hi, 1), 'liquid',
          default_growth('the SIPs are dated but the lump sums are not'), **{HELD_KEY: 'MF folios'},
          value_note='the newest consolidated statement', xirr=None,
          xirr_note='no dated flows for the lump sums, so the default 6%')
_hdfc_fd = amount(200000, 600000, 1000)
asset('fixed_deposit', 'Fixed deposits · HDFC', 'INR', [[A, 100]], _hdfc_fd, 'locked',
      fixed(_hdfc_fd, None, TODAY, None, None), **{HELD_KEY: 'HDFC FD'},
      value_note='with interest to date; no maturity day recorded',
      earlier_values=[{'what': 'the deposits listed one by one', 'value': float(round(_hdfc_fd * 0.93, -2)),
                       'as_of': None}])
savings('Savings · SBI', 'SBI savings', [[A, 100]], 10000, 200000)
savings('Other Indian bank balances', None, [[A, 50], [M, 50]], 10000, 150000)

# The two Indian flats and the third property. Their schedules come first, so the values agree with them.
THIRDS = [[A, 33.34], [M, 33.33], [N, 33.33]]
ROUND_TAX = lambda x: round(x * 0.01, 2)


def schedule(names: list[str], price: float, years: list[int]) -> list[dict]:
    """Stages whose percentages sum to 100, each with its amount and the 1% TDS on it."""
    weights = [rng.randint(3, 12) for _ in names]
    weights[0] = 10  # the booking amount
    pcts = [round(w * 100 / sum(weights), 2) for w in weights]
    pcts[-1] = round(100 - sum(pcts[:-1]), 2)
    stages = []
    for name, pct, year in zip(names, pcts, years):
        amt = round(price * pct / 100, 2)
        stages.append({'stage': name, 'pct': pct, 'amount': amt, 'year': year, 'tds': ROUND_TAX(amt)})
    return stages


_t_price = amount(5500000, 8500000, 10000)
_t_names = ['Booking', 'Agreement and stamp', 'Piling', '1st floor', '3rd floor', '5th floor', '7th floor',
            '9th floor', '11th floor', '13th floor', '15th floor', 'Roof casting', 'Brick work',
            'Flooring and external plaster', 'Possession and registration']
_t_stages = schedule(_t_names, _t_price, [2019, 2019, 2019, 2020, 2020, 2020, 2021, 2021, 2021, 2022, 2022, 2022,
                                          2023, 2023, 2024])
_t_stages[1]['stamp_duty'] = round(_t_price * 0.06, 2)
_t_stages[-1]['registration'] = round(_t_price * 0.01, 2)
_t_stages[1]['reg_fees'] = amount(8000, 15000, 100)
_t_stages[-1]['reg_fees'] = amount(8000, 15000, 100)
_t_fig = {'price': _t_price, 'gst': round(_t_price * 0.05, 2), 'parking': amount(250000, 450000, 10000),
          'deposits': amount(60000, 150000, 1000), 'others_charges': amount(80000, 200000, 1000),
          'ev_point': amount(40000, 90000, 1000)}
_t_fig['total_instalments'] = round(sum(s['amount'] for s in _t_stages), 2)
_t_fig['total_with_charges'] = round(_t_fig['total_instalments'] + sum(
    _t_fig[k] for k in ('gst', 'parking', 'deposits', 'others_charges', 'ev_point')), 2)
_t_value = round(_t_fig['total_with_charges'] * rng.uniform(1.15, 1.45), -4)
_t_cfs = [(date(s['year'], 7, 1), -s['amount']) for s in _t_stages]
_t_cfs.append((TODAY, _t_value))
_t_cfs_merged: dict[date, float] = {}
for d_, v_ in _t_cfs:
    _t_cfs_merged[d_] = _t_cfs_merged.get(d_, 0) + v_
_t_cfs = sorted(_t_cfs_merged.items())
_area = lambda: {'rera_carpet': float(rng.randint(900, 1300)), 'super_built_up': float(rng.randint(1350, 1800))}
tattvam = asset('property', 'Flat, Tattvam', 'INR', THIRDS, _t_value, 'locked',
                {'method': 'valuation_cagr', 'rate': 0.06, 'from': TODAY.isoformat(), 'to': None, 'flows': [],
                 'note': 'valued forward at a 6% a year CAGR from today\'s valuation',
                 'payments_xirr': {'rate': xirr(_t_cfs), 'from': _t_cfs[0][0].isoformat(), 'to': TODAY.isoformat(),
                                   'cashflows': flows_note(_t_cfs),
                                   'note': 'information only: each stage paid (dated 1 Jul of its year) against '
                                           'today\'s valuation'}},
                value_note='the owner\'s valuation, undated', cost_total=_t_fig['total_with_charges'], area_sqft=_area())

_m_price = amount(7000000, 11000000, 10000)
_m_names = ['Booking', 'Agreement and stamp', 'Piling', '1st floor completion', '4th floor completion',
            '8th floor completion', '12th floor completion', 'Roof casting completion',
            'Flooring and external painting', 'Possession and registration']
_m_years = [2024, 2025, 2025, 2026, 2026, 2027, 2027, 2028, 2028, 2029]
_m_stages = schedule(_m_names, _m_price, _m_years)
LOAN_RATE = rate(7.9, 8.9)
_sanctioned = round(_m_price * 0.8, -4)
_drawn = 0.0
for s in _m_stages[1:]:
    _drawn += min(s['amount'], _sanctioned - _drawn)
    s['pre_emi'] = round(_drawn * LOAN_RATE / 12, 2)
_m_stages[1]['stamp_duty'] = round(_m_price * 0.06, 2)
_m_stages[-1]['registration'] = round(_m_price * 0.01, 2)
_m_stages[1]['reg_fees_others'] = amount(10000, 20000, 100)
_m_stages[-1]['reg_fees_others'] = amount(10000, 20000, 100)
_m_fig = {'price': _m_price, 'gst': round(_m_price * 0.05, 2), 'parking': amount(300000, 500000, 10000),
          'builder_pays': amount(50000, 150000, 1000), 'buyer_stamp_rate': 0.06, 'stamp_duty_rate': 0.06,
          'registration_rate': 0.01, 'interior_budget': amount(800000, 1500000, 10000), 'loan_sanctioned': _sanctioned,
          'others_maintenance': amount(100000, 250000, 1000)}
_m_fig['total'] = round(_m_price + _m_fig['gst'] + _m_fig['parking'] + _m_fig['others_maintenance']
                        - _m_fig['builder_pays'], 2)
_paid = round(sum(s['amount'] for s in _m_stages if s['year'] <= 2026), 2)
merlin = asset('property_under_construction', 'Flat, Merlin Ivy (under construction)', 'INR', THIRDS, _paid, 'locked',
               {'method': 'valuation_cagr', 'rate': 0.06, 'from': TODAY.isoformat(), 'to': None, 'flows': [],
                'note': 'valued forward at a 6% a year CAGR; under construction, it applies from possession'},
               valued=TODAY.isoformat(), estimate=True,
               estimate_basis="Akash's own estimate of what the flat is worth",
               value_note="Akash's valuation of the flat, an estimate. The money paid towards it is followed on the SBI loan.",
               at_completion=_m_fig['total'], owner_estimate=round(_m_fig['total'] * rng.uniform(1.05, 1.25), -4),
               expected_possession='2029', area_sqft=_area())
asset('property', 'Property, India (third)', 'INR', [[A, 100]], amount(2500000, 5000000, 10000), 'locked',
      {'method': 'valuation_cagr', 'rate': 0.06, 'from': TODAY.isoformat(), 'to': None, 'flows': [],
       'note': 'valued forward at a 6% a year CAGR from the owner\'s valuation'},
      value_note='the owner\'s valuation, undated')
savings('Savings · Monzo', None, [[A, 100]], 500, 5000, ccy='GBP')

# Shares, held through HDFC Securities; six are split between Akash and Mashu.
SHARES = ['Aurobindo Pharma', 'Axis Bank', 'Biocon', 'Cipla', 'HDFC Bank', 'Infosys', 'IRCTC', 'Reliance', 'Suzlon',
          'TCS', 'UJAAS', 'URJA Global', 'Websol', 'Larsen & Toubro', 'Lupin', 'Tata Steel', 'Adani Ports & SEZ',
          'Vodafone Idea', 'UTI AMC', 'ICICI Bank', 'Laurus Labs']
SPLIT = {'Aurobindo Pharma', 'HDFC Bank', 'Infosys', 'Reliance', 'TCS', 'Tata Steel'}
for name in SHARES:
    units = float(rng.randint(5, 400))
    cost = round(rng.uniform(40, 3200), 2)
    owners = [[A, 100]]
    if name in SPLIT:
        mine = round(rng.uniform(70, 95), 2)
        owners = [[A, mine], [M, round(100 - mine, 2)]]
    more = {HELD_KEY: 'Demat · HDFC Securities', 'units': units, 'avg_cost': cost, 'invested': round(units * cost, 2)}
    if name == 'UJAAS':
        value = 0.0
        more['value_note'] = 'no price today: valued at nil'
    else:
        more['price'] = round(cost * rng.uniform(0.4, 2.8), 2)
        value = round(units * more['price'], 2)
    asset('share', name, 'INR', owners, value, 'liquid', default_growth('no buy dates'), **more, xirr=None,
          xirr_note='no dated flows (no buy dates), so the default 6%')

# --- Assets and debts: v4's records, kept as made-up extras ----------------------------------------------------------

v4 = json.loads((HERE / 'household-v4.json').read_text(encoding='utf-8'))
REMAP = {'arun': A, 'asha': M}
V4_GROWTH = {
    'balanced': 'default', 'nasdaq': 'default', 'robotics': 'default', 'silver': 'default', 'sipp_asha': 'default',
    'ppf': 'default', 'infosys': 'default', 'pot': 'none', 'nre': 'none', 'home': 'valuation_cagr',
    'pune': 'valuation_cagr', 'saver': 'fixed_maturity', 'sbi_fd': 'fixed_maturity', 'lic': 'fixed_maturity',
    'pension_arun': 'valuation_xirr', 'ppfas': 'xirr',
}
V4_DEBT_KEYS_DROPPED = ('balance_after', 'balance_after_nov_emi', 'balance_note')  # not keys the v5 schema names


def v4_growth(a: dict) -> dict:
    method = V4_GROWTH[a['id']]
    v4_note = 'a v4 record kept in v5: '
    if method == 'default':
        return {'method': 'default', 'rate': 0.06, 'from': None, 'to': TODAY.isoformat(), 'flows': [],
                'note': v4_note + 'its class grows at the default 6% a year'}
    if method == 'none':
        return {**no_growth(), 'note': v4_note + 'cash: no growth'}
    if method == 'valuation_cagr':
        return {'method': 'valuation_cagr', 'rate': 0.06, 'from': TODAY.isoformat(), 'to': None, 'flows': [],
                'note': v4_note + 'valued forward at a 6% a year CAGR'}
    if method == 'valuation_xirr':
        return {'method': 'valuation_xirr', 'rate': None, 'from': a['valued'], 'to': a['valued'], 'flows': [],
                'note': v4_note + 'one dated valuation only, so no rate yet', 'valuations': 1}
    if method == 'xirr':
        return {'method': 'xirr', 'rate': a['xirr'], 'from': '2023-01-10', 'to': '2026-10-23',
                'flows': sip_flows(a, '2023-01-10', '2026-10-23'), 'note': v4_note + 'XIRR over the dated monthly SIPs'}
    g = fixed(a['value'], a.get('at_maturity'), date.fromisoformat(a.get('opened', TODAY.isoformat())),
              date.fromisoformat(a['matures']), a.get('rate'), a['ccy'])
    g['note'] = v4_note + g['note']
    return g


V4_TODAY = date.fromisoformat(v4['clock']['today'])


def sip_flows(a: dict, start: str, end: str) -> list:
    """The record's monthly SIP as dated pay-ins (MA-110, Arun's answer of 11 Dec 2026: derive them, for this made-up
    set only): its `sip` amount on its `sip` day (a short month's last day) in every month from `start` to `end`, both
    included, each [date, amount] with the amount positive, money put in. They must add up to what it says was
    invested, and their XIRR, with the record's value at `end`, must be its rate, or the generator stops."""
    amount_each, day_of_month = a['sip']
    first, last = date.fromisoformat(start), date.fromisoformat(end)
    days, d = [], date(first.year, first.month, 1)
    while d <= last:
        paid = date(d.year, d.month, min(int(day_of_month), calendar.monthrange(d.year, d.month)[1]))
        if first <= paid <= last:
            days.append(paid)
        d = add_months(d, 1)
    if amount_each * len(days) != a['invested']:
        raise SystemExit(f'{a["id"]}: {len(days)} SIPs do not add up to what was invested')
    if xirr([(paid, -amount_each) for paid in days] + [(last, a['value'])]) != a['xirr']:
        raise SystemExit(f'{a["id"]}: the XIRR over its SIPs is not its rate')
    return [[paid.isoformat(), amount_each] for paid in days]


def rolled_valuation_due(a: dict) -> str:
    """Home's valuation (MA-380, Arun's Q1): due after v5's today, the same days after it as v4's was after v4's today
    (30 Oct after Mon 26 Oct, so Sun 6 Dec after Wed 2 Dec). An overdue one (the Pune flat's) stays overdue."""
    return (TODAY + (date.fromisoformat(a['valuation_due']) - V4_TODAY)).isoformat()


# MA-217 (Arun's Q1 a, 11 Dec 2026): the four priced holdings carry their units and price from prices-v5.json, the
# figures the stub's HOLDINGS table read, so the seed stores them (`units_held`, `price`) and the api can say them.
PRICED = json.loads((HERE / 'prices-v5.json').read_text(encoding='utf-8'))['instruments']


def priced(a: dict) -> dict:
    """`a` with its units and price beside its value, in that order; they must make its value to the pound."""
    held = PRICED[a['id']]
    if round(held['units'] * held['price']) != a['value']:
        raise SystemExit(f'{a["id"]}: its units at its price do not make its value')
    out = {}
    for k, v in a.items():
        out[k] = v
        if k == 'value':
            out['units'], out['price'] = held['units'], held['price']
    return out


for a in v4['assets']:
    a = json.loads(json.dumps(a))
    a['owners'] = [[REMAP[o], p] for o, p in a['owners']]
    a['growth'] = v4_growth(a)
    if a['id'] in PRICED:
        a = priced(a)
    if a['id'] == 'home':
        a['valuation_due'] = rolled_valuation_due(a)
    assets.append(a)

# --- Debts -----------------------------------------------------------------------------------------------------------

debts: list[dict] = []


def debt(kind: str, name: str, ccy: str, owners: list, balance: float, **more) -> dict:
    d = {'id': new_id(kind), 'kind': kind, 'name': name, 'country': 'UK' if ccy == 'GBP' else 'IN', 'ccy': ccy,
         'owners': owners, 'balance': round(balance, 2), 'autopay': more.pop('autopay', True), **more}
    debts.append(d)
    return d


_t_loan = amount(2500000, 4500000, 1000)
tattvam_loan = debt('home_loan', 'Home loan · SBI (Tattvam)', 'INR', [[A, 100]], _t_loan, paid_from=A,
                    linked=tattvam['id'], estimate=True,
                    estimate_basis='the last statement, less the EMIs paid since',
                    planned_payoff='2030-01', rate_note='floating, linked to the bank\'s lending rate',
                    sanction_after_top_up=round(_t_loan * 1.25, -4))
_drawn_now = 0.0
for s in _m_stages[1:]:
    if s['year'] <= 2026:
        _drawn_now += s['amount']
_drawn_now = min(_drawn_now, _sanctioned)
merlin_loan = debt('home_loan', 'Home loan · SBI (Merlin Ivy, pre-EMI)', 'INR', [[A, 100]], _drawn_now, paid_from=A,
                   linked=merlin['id'], payment=round(_drawn_now * LOAN_RATE / 12, 2), rate=LOAN_RATE,
                   rate_note='pre-EMI: interest only on what is drawn, until possession',
                   sanctioned=_sanctioned, planned_payoff='2030-01', estimate=True,
                   estimate_basis='drawn so far: the stages due by the end of 2026',
                   pre_emi_schedule=[{'stage': s['stage'], 'year': s['year'], 'payment': s['pre_emi']}
                                     for s in _m_stages[1:]])
_car_pay = amount(290, 460, 1)
car_loan = debt('car_loan', 'Car finance', 'GBP', [[A, 100]], amount(8000, 16000, 1), payment=_car_pay,
                payment_change={'from': '2026-12', 'amount': round(_car_pay * 1.08, 2)}, estimate=True,
                estimate_basis='the lender\'s last statement, less the payments since')
_flex_pay = amount(60, 140, 1)
bnpl = debt('bnpl', 'Monzo Flex', 'GBP', [[M, 100]], _flex_pay * rng.randint(3, 6), payment=_flex_pay,
            ends=ym(add_months(TODAY, 5)))
loan_b = debt('personal_loan', 'Personal loan · HSBC', 'GBP', [[M, 100]], amount(4000, 12000, 1), autopay=True,
              planned_payoff='2027-09', value_note='the balance on the app at the start of the month')
loan_a = debt('personal_loan', 'Personal loan · Monzo', 'GBP', [[A, 100]], amount(3000, 9000, 1), estimate=True,
              estimate_basis='the app\'s balance, rounded', planned_payoff='2027-09')

V4_EMI_DEBTS = ('mortgage', 'car', 'hdfc')  # rolled forward to v5's clock (MA-380, Arun's Q1)


def payments_due(d: dict) -> list[date]:
    """Each payment day after v4's balance date (`balance_after`) up to and including v5's today (the lead, 2 Dec
    2026): the mortgage's 1 Nov and 1 Dec, the car's 20 Nov, HDFC's 5 Nov (its 5 Dec EMI is the scenes' pending one)."""
    days, d_ = [], add_months(date.fromisoformat(d['balance_after']), 1)
    while d_ <= TODAY:
        days.append(d_)
        d_ = add_months(d_, 1)
    return days


def emis_to_today(d: dict) -> None:
    """Every EMI due on a v4 loan up to today, by v4's own method: a month's interest on the balance, less the payment,
    to the penny. HDFC's comes out at v4's own `balance_after_nov_emi`, which the generator holds it to."""
    for _ in payments_due(d):
        interest = round(d['balance'] * d['rate'] / 12, 2)
        d['balance'] = round(d['balance'] + interest - d['payment'], 2)
        d['payments_made'] += 1


def card_statement_paid(d: dict) -> None:
    """The card's Sun 1 Nov statement (v4's `statements_oct`, £1,458) shown paid in full on its due day; the next
    statement is Tue 1 Dec's, which the scenes confirm (`scenes-v5.json`, `card_bill`)."""
    bill = v4['statements_oct']['barclaycard_nov']
    d['statement'] = {'date': bill['statement'], 'balance': float(bill['balance']), 'minimum': float(bill['minimum']),
                      'due': bill['due'], 'paid': 'in full'}
    nxt = date.fromisoformat(d['next_statement']['date'])
    d['next_statement'] = {'date': add_months(nxt, 1).isoformat(),
                           'due': add_months(date.fromisoformat(d['next_statement']['due']), 1).isoformat()}
    d['balance'] = 0.0


for d in v4['debts']:
    d = json.loads(json.dumps(d))
    d['owners'] = [[REMAP[o], p] for o, p in d['owners']]
    if d['id'] in V4_EMI_DEBTS:
        emis_to_today(d)
        if 'balance_after_nov_emi' in d and d['balance'] != d['balance_after_nov_emi']:
            raise SystemExit(f'{d["id"]}: the EMIs due to today do not give v4\'s own balance after November')
    if d['id'] == 'card':
        card_statement_paid(d)
    for k in V4_DEBT_KEYS_DROPPED:
        d.pop(k, None)
    debts.append(d)

# --- Income ----------------------------------------------------------------------------------------------------------

income = [
    {'id': 'income_1', 'what': 'Akash\'s salary, net', 'member_id': A, 'ccy': 'GBP', 'amount': SALARY[A],
     'every': 'month'},
    {'id': 'income_2', 'what': 'Mashu\'s salary, net', 'member_id': M, 'ccy': 'GBP', 'amount': SALARY[M],
     'every': 'month'},
]
for m_ in mis:
    income.append({'id': f'income_{len(income) + 1}', 'what': 'Post Office MIS payout', 'member_id': N, 'ccy': 'INR',
                   'amount': m_['monthly_payout'], 'every': 'month', 'until': m_['matures'], 'linked': m_['id']})
income.append({'id': f'income_{len(income) + 1}', 'what': 'SBI FD interest, paid quarterly', 'member_id': N,
               'ccy': 'INR', 'amount': round(sbi_quarterly['principal'] * sbi_quarterly['rate'] / 4, 2),
               'every': 'quarter', 'until': sbi_quarterly['matures'], 'linked': sbi_quarterly['id'],
               'joint_holders': [A]})

# --- Plans -----------------------------------------------------------------------------------------------------------

plans: list[dict] = []


def plan(type_: str, what: str, ccy: str, amt: float | None, when: str | None, member: str = A, repeat=None,
         said: str | None = None, **more) -> dict:
    p = {'id': new_id(f'plan_{type_}'), 'what': what, 'member_id': member, 'type': type_, 'ccy': ccy,
         'amount': amt, 'when': when, 'repeat': repeat, **more}
    if said:
        p['source_text'] = said
    plans.append(p)
    return p


def said(what: str, amt: float | None, ccy: str, when: str | None) -> str:
    figure = money(amt, ccy) if amt is not None else 'an amount still to be settled'
    return f'{what}: {figure}' + (f' in {when}' if when else '')


def one_off(type_, what, ccy, lo, hi, step, when, member=A, **more):
    amt = amount(lo, hi, step)
    return plan(type_, what, ccy, amt, when, member, said=said(what, amt, ccy, when), **more)


one_off('loan_draw', 'Draw the rest of the Tattvam loan', 'INR', 300000, 800000, 10000, '2027-02',
        linked=tattvam_loan['id'])
one_off('income', 'Car refund', 'INR', 40000, 120000, 1000, '2027-01')
plan('spend', 'Mashu\'s parents\' travel', 'INR', None, '2027-03', M, amount_known=False,
     said=said('Mashu\'s parents\' travel', None, 'INR', '2027-03'))
one_off('income', 'Year-end bonus for unused leave', 'GBP', 900, 2500, 10, '2027-03')
one_off('income', 'Leave pay-out into the UK pot', 'GBP', 600, 1800, 10, '2027-04')
one_off('spend', 'Tattvam civil work (interior contractor)', 'INR', 300000, 700000, 5000, '2027-01')
one_off('spend', 'Highlands trip', 'GBP', 400, 1200, 10, '2027-02')
plan('event', 'Wrap up Monzo Flex', 'GBP', None, bnpl['ends'], M, amount_known=False, linked=bnpl['id'],
     said=said('Wrap up Monzo Flex', None, 'GBP', bnpl['ends']))
one_off('spend', 'Car purchase in India, and the last interior payment', 'INR', 600000, 1200000, 10000, '2027-04')
one_off('loan_draw', 'Tattvam loan top-up for interior and appliances', 'INR', 300000, 800000, 10000, '2027-03',
        linked=tattvam_loan['id'])
one_off('spend', 'India trip in June', 'GBP', 2500, 5000, 50, '2027-06')
one_off('spend', 'Appliances for Tattvam', 'INR', 150000, 400000, 5000, '2027-03')
plan('income', 'Withdraw from stocks and shares', 'INR', None, '2027-05', amount_known=False,
     said=said('Withdraw from stocks and shares', None, 'INR', '2027-05'))
one_off('spend', 'Tax on the bonus pay-outs', 'GBP', 300, 900, 10, '2027-04')
_visa = amount(3000, 6000, 50)
plan('spend', 'Visa fees for the family', 'GBP', _visa, '2028-02', amount_if_applied=round(_visa * 1.6, -1),
     said=said('Visa fees for the family', _visa, 'GBP', '2028-02'))
one_off('spend', 'Merlin Ivy final payment and registration', 'INR', 1500000, 2500000, 10000, '2029-03')
one_off('loan_draw', 'Merlin Ivy interior loan', 'INR', 800000, 1500000, 10000, '2029-04')
one_off('spend', 'Pay off the HSBC and Monzo loans', 'GBP', loan_a['balance'] + loan_b['balance'],
        loan_a['balance'] + loan_b['balance'], 1, '2027-09', linked=f'{loan_b["id"]}, {loan_a["id"]}')
one_off('spend', 'Pay off the SBI loans (Tattvam and Merlin Ivy)', 'INR', 5000000, 8000000, 10000, '2030-01',
        linked=f'{tattvam_loan["id"]}, {merlin_loan["id"]}')
plan('spend', 'Tax on sole-trade income, each January', 'GBP', amount(1500, 4000, 50), '2028-01', repeat='yearly',
     until='2040-01')
one_off('spend', 'Europe trips through the year', 'GBP', 2000, 5000, 50, '2030-06')
for trip in ('French Riviera', 'Italy: Florence, Pisa and Venice'):
    parts = {k: amount(200, 1500, 10) for k in ('Flights', 'Hotels', 'Car hire', 'Food', 'Activities', 'Insurance')}
    total = sum(parts.values())
    plan('spend', trip, 'GBP', total, None, undated=True, breakdown=parts, breakdown_sum=total)

school = []
for what, first, terms_n, lo, hi, says in (('School fees: pre-prep, a term', date(2027, 1, 1), 8, 3800, 5000, True),
                                           ('School fees: prep and junior, a term', date(2029, 9, 1), 15, 5200, 6800,
                                            True),
                                           ('School fees: senior, a term', date(2034, 9, 1), 9, 6900, 8800, False)):
    base = amount(lo, hi, 10)
    growth = rng.choice([0.03, 0.035, 0.04])
    terms, d, steps = [], first, 0
    while len(terms) < terms_n:
        if d.month in (1, 4, 9):
            if d.month == 9 and d != first:
                steps += 1
            terms.append({'when': ym(d), 'amount': round(base * (1 + growth) ** steps, 2), 'growth_steps': steps})
        d = add_months(d, 1)
    p = plan('spend', what, 'GBP', terms[0]['amount'], terms[0]['when'], repeat='termly', until=terms[-1]['when'],
             terms=terms, dependant='rishi', alternative_per_term=round(base * rng.uniform(1.1, 1.3), -1),
             growth_note=f'fees rise {growth * 100:g}% each September',
             said=said(what, base, 'GBP', terms[0]['when']) if says else None)
    school.append(p['id'])

change_flows = []
for what_tpl, lo, hi, when, until in (('Add {f} a month for subscriptions, the Mac and car insurance', 80, 250,
                                       '2027-01', '2040-12'),
                                      ('Start sole trading: the UK pot takes {f} a month', 1500, 3500, '2028-01',
                                       '2040-12'),
                                      ('SBI loans closed: the UK pot takes {f} a month', 800, 2000, '2030-02',
                                       '2040-12'),
                                      ('HSBC and Monzo credit paid off: the UK pot takes {f} a month', 300, 900,
                                       '2027-10', '2040-12')):
    amt = amount(lo, hi, 10)
    what = what_tpl.format(f=gbp(amt))
    change_flows.append(plan('change_flow', what, 'GBP', amt, when, repeat='monthly', until=until,
                             said=said(what, amt, 'GBP', when)))

# v4's three plan items, carried with their v4 ids and figures as the records were (MA-380, Arun's Q2): a spend or an
# income with a positive amount, as v5's plans are. The bonus was Asha's, so it is Mashu's. No random draw here, so
# every figure above stays as it was.
V4_PLAN = {'extension': ('spend', A), 'bonus': ('income', M), 'car2': ('spend', A)}
for item in v4['projection']['plan_items']:
    type_, member = V4_PLAN[item['id']]
    p = {'id': item['id'], 'what': item['what'].replace('Asha', 'Mashu'), 'member_id': member, 'type': type_,
         'ccy': item['ccy'], 'amount': float(abs(item['amount'])), 'when': item['when'], 'repeat': item['repeat']}
    if item.get('until'):
        p['until'] = item['until']
    if item['id'] == 'bonus':
        p['growth_note'] = 'the bonus grows 3.5% a year'
    plans.append(p)

# The chat's schooling (Arun's Q3): a fourth plan for Rishi, beside his three school-fee
# plans, with v4's evening's answers (from Jan 2029 to Jul 2041, fees growing 4.5% a year).
# Arun, 2 Dec 2026: £1,500 a month, not v4's £4,000, which drove the UK pot below zero with no way to cover it.
schooling = plan('spend', 'Schooling, a month', 'GBP', 1500.0, '2029-01', repeat='monthly', until='2041-07',
                 dependant='rishi', growth_note='fees rise 4.5% a year',
                 said='Add £1,500 a month for my kid\'s schooling')

dependants = [{'id': 'rishi', 'name': 'Rishi', 'relation': 'son', 'of': [A, M], 'school_year': 'P1 (Spring term)',
               'plans': school + [schooling['id']]}]

# --- Budget: seven months from December ------------------------------------------------------------------------------

LINES = [  # member, label, category, flow, linked, in December too
    (A, 'Car finance', 'Debt payments', 'debt', car_loan['id'], True),
    (A, 'Future pot', 'Savings', 'saving', None, True),
    (A, 'Energy · Ovo', 'Bills and council tax', 'spend', None, True),
    (A, 'Claude and the Mac', 'Subscriptions', 'spend', None, True),
    (A, 'Phone and internet', 'Subscriptions', 'spend', None, True),
    (A, 'Monzo Max', 'Subscriptions', 'spend', None, True),
    (M, 'Credit card', 'Debt payments', 'debt', f'{loan_b["id"]}, {loan_a["id"]}', True),
    (M, 'Future pot', 'Savings', 'saving', None, True),
    (A, 'Council tax', 'Bills and council tax', 'spend', None, False),
    (A, 'Car insurance', 'Insurance', 'spend', None, False),
    (A, 'Rent', 'Rent', 'spend', None, False),
    (M, 'Monzo Flex', 'Debt payments', 'debt', bnpl['id'], False),
    (M, 'Money sent to India', 'Family support, India', 'spend', None, False),
]
LINE_AMOUNT = {
    'Car finance': _car_pay, 'Future pot': None, 'Energy · Ovo': amount(90, 180, 1), 'Claude and the Mac': 0,
    'Phone and internet': amount(40, 90, 1), 'Monzo Max': 17.0, 'Credit card': amount(250, 600, 5),
    'Council tax': amount(150, 260, 1), 'Car insurance': amount(45, 110, 1), 'Rent': amount(1100, 1700, 25),
    'Monzo Flex': _flex_pay, 'Money sent to India': amount(150, 450, 10),
}
LINE_AMOUNT['Claude and the Mac'] = change_flows[0]['amount']
POT = {A: amount(600, 1400, 25), M: amount(250, 700, 25)}
budget_months = []
for i in range(7):
    first = add_months(date(2026, 12, 1), i)
    month = ym(first)
    lines = []
    for member, label, category, flow, linked, in_dec in LINES:
        if i == 0 and not in_dec:
            continue
        amt = POT[member] if label == 'Future pot' else LINE_AMOUNT[label]
        if label == 'Car finance' and i > 0:
            amt = car_loan['payment_change']['amount']
        if label == 'Energy · Ovo':
            amt = round(amt * (1.25 if first.month in (12, 1, 2) else 0.9), 2)
        line = {'id': f'line_{month}_{len(lines) + 1}', 'month': month, 'member_id': member, 'label': label,
                'category': category, 'flow': flow, 'ccy': 'GBP', 'amount': float(amt)}
        if linked:
            line['linked'] = linked
        lines.append(line)
    inc = {A: SALARY[A], M: SALARY[M]}
    totals = {}
    for mid in (A, M):
        t = {'income': inc[mid], 'spend': 0.0, 'debt': 0.0, 'saving': 0.0}
        for line in lines:
            if line['member_id'] == mid:
                t[line['flow']] += line['amount']
        t = {k: round(v, 2) for k, v in t.items()}
        t['left'] = round(t['income'] - t['spend'] - t['debt'] - t['saving'], 2)
        totals[mid] = t
    last = calendar.monthrange(first.year, first.month)[1]
    budget_months.append({'month': month, 'label': f'{first.strftime("%b")} 1-{last}', 'income': inc, 'lines': lines,
                          'household_left': round(sum(t['left'] for t in totals.values()), 2), 'totals': totals})
_items = {k: amount(lo, hi, 5) for k, lo, hi in (('Food', 350, 650), ('Contents insurance', 10, 30),
                                                 ('Travel', 80, 200), ('Fuel', 90, 180), ('Mobile', 20, 50),
                                                 ('Misc, house and insurance', 100, 250), ('Eating out', 80, 220))}
budget = {
    'ccy': 'GBP', 'what': 'the household\'s month by month plan in pounds, from this month to June',
    'steady_month': '2027-04',
    'steady_why': 'from April every recurring line is running and no one-off lands in the month',
    'months': budget_months,
    'living_costs': {'items': _items, 'stated_total': round(sum(_items.values()) + amount(-60, 60, 5), 2),
                     'sum_of_items': round(sum(_items.values()), 2),
                     'note': 'the stated total is the owner\'s round figure; the items do not quite sum to it'},
    'months_before_today_skipped': [f'2026-{m:02d}' for m in range(1, 12)],
}

# --- Payment schedules -----------------------------------------------------------------------------------------------

payment_schedules = {
    tattvam['id']: {'property': tattvam['id'], 'ccy': 'INR', 'stages': _t_stages, 'figures': _t_fig},
    merlin['id']: {'property': merlin['id'], 'ccy': 'INR', 'stages': _m_stages, 'figures': _m_fig,
                   'notes': {'parking_and_gst': 'parking is charged with GST on top',
                             'stamp_reading_to_confirm': 'the stamp duty rate is read from the agreement draft; '
                                                         'to confirm at signing',
                             'total_working': 'price, GST, parking and maintenance, less what the builder pays'}},
}

# --- The UK pot projection: 3% a year simple interest, credited monthly on principal -------------------------------

ANNUAL = 0.03
start_gbp = amount(3000, 8000, 1)
windows = [('2027-01', '2027-06'), ('2027-07', '2028-03'), ('2028-04', '2029-03'), ('2029-04', '2030-03'),
           ('2030-04', '2031-06'), ('2031-07', '2031-12')] + [(f'{y}-01', f'{y}-12') for y in range(2032, 2041)]
additions = []
gbp_a = amount(800, 1400, 10)
for i, (f, t) in enumerate(windows):
    gbp_a = round(gbp_a + amount(0, 600, 10), 2) if i else gbp_a
    row = {'from': f, 'to': t, 'gbp': gbp_a}
    if i == 1:
        row['note'] = 'the monthly additions step up when the subscriptions line starts'
        row['ref'] = change_flows[0]['id']
    elif i == 3:
        row['note'] = 'sole trading adds to the pot'
        row['ref'] = change_flows[1]['id']
    elif i == 4:
        row['note'] = 'the SBI loans are closed'
        row['ref'] = change_flows[2]['id']
    additions.append(row)


def addition(month: str) -> float:
    for a_ in additions:
        if a_['from'] <= month <= a_['to']:
            return a_['gbp']
    return 0.0


pot_months = []
principal = round(start_gbp * GBPINR, 2)
interest = 0.0
cur = date(2026, 11, 1)
while cur <= date(2040, 12, 1):
    if pot_months:
        interest = round(interest + max(principal, 0) * ANNUAL / 12, 2)
        principal = round(principal + addition(ym(cur)) * GBPINR, 2)
    pot_months.append({'month': ym(cur), 'principal_inr': principal, 'interest_to_date_inr': interest,
                       'pot_inr': round(principal + interest, 2)})
    cur = add_months(cur, 1)
pot_years = []
for y in range(2026, 2041):
    dec = next(m for m in pot_months if m['month'] == f'{y}-12')
    pot_years.append({'year': y, 'principal_inr': dec['principal_inr'], 'interest_inr': dec['interest_to_date_inr'],
                      'pot_inr': dec['pot_inr'], 'pot_gbp': round(dec['pot_inr'] / GBPINR, 2)})
pot_projection = {
    'what': 'the UK future pot by year end, at 3% a year simple interest on the money paid in',
    'start': {'month': '2026-11', 'pot_inr': pot_months[0]['pot_inr'], 'pot_gbp': start_gbp},
    'growth': {'method': 'simple_interest', 'annual': ANNUAL,
               'crediting': 'monthly, pro rata: each month earns 3% / 12 on the principal at the end of the month '
                            'before (money paid in, never interest); the interest is kept apart and never earns '
                            'interest'},
    'monthly_additions': additions, 'months': pot_months, 'years': pot_years,
}

growth_policy = {
    'default_rate': 0.06, 'property_cagr': 0.06, 'pot_simple_rate': ANNUAL,
    'classes': {
        'fixed_maturity': ['endowment', 'fixed_deposit', 'kvp', 'mis', 'ulip', 'fixed_saver'],
        'xirr_or_default': ['share', 'mutual_fund', 'oeic', 'etf', 'commodity_etc', 'sipp', 'ppf'],
        'valuation_xirr': ['workplace_pension', 'nps'],
        'valuation_cagr': ['property', 'property_under_construction'],
        'none': ['cash', 'rent_deposit', 'savings_account'],
    },
    'note': 'the owner\'s growth methods: fixed at maturity for policies and deposits, XIRR where flows are dated or '
            'else the default 6%, XIRR over dated valuations for pensions, a 6% CAGR for property, none for cash',
}

# --- Totals: every non-stale record, v4's extras included, in each record's own currency ---------------------------


def compute_totals() -> dict:
    zero = lambda: {'GBP': [0.0, 0.0], 'INR': [0.0, 0.0]}
    per = {m['id']: zero() for m in members}
    whole = zero()
    for rows, field, side in ((assets, 'value', 0), (debts, 'balance', 1)):
        for r in rows:
            if r.get('stale'):
                continue
            whole[r['ccy']][side] += r[field]
            for who, pct in r['owners']:
                per[who][r['ccy']][side] += r[field] * pct / 100
    shape = lambda t: {c: {'own': round(o, 2), 'owe': round(w, 2), 'net': round(o - w, 2)} for c, (o, w) in t.items()}
    return {'by_member': {m: shape(t) for m, t in per.items()}, 'by_ccy': shape(whole),
            'counted_ids': [a['id'] for a in assets if not a.get('stale')] + [d['id'] for d in debts],
            'stale_ids': [a['id'] for a in assets if a.get('stale')]}


out = {
    'schema': 'household-v5',
    'about': 'Made-up household for MA-378: the shape of a real household, every figure made up from a seeded random '
             'generator; every person is a test name. v4\'s records are kept as made-up extras with their v4 ids.',
    'clock': {'today': TODAY.isoformat(), 'today_label': 'Wed 2 Dec', 'prices_as_of': CLOSE.isoformat(),
              'prices_label': 'Tue 1 Dec close'},
    'fx': {'as_of': CLOSE.isoformat(), 'source': 'made-up rates for the figure set',
           'rates': {'GBPINR': GBPINR, 'USDINR': USDINR, 'GBPUSD': GBPUSD, 'USDPLN': USDPLN, 'GBPEUR': GBPEUR}},
    'members': members, 'dependants': dependants, 'assets': assets, 'debts': debts, 'income': income,
    'budget': budget, 'payment_schedules': payment_schedules, 'plans': plans, 'pot_projection': pot_projection,
    'growth_policy': growth_policy, 'totals': compute_totals(),
}

if __name__ == '__main__':
    # the made-up set goes to stdout as bytes, the file the generator makes (MA-378); nothing here is logged
    sys.stdout.buffer.write((json.dumps(out, indent=1, ensure_ascii=False) + '\n').encode('utf-8'))

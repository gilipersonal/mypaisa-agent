"""The future plans on household-v5 (MA-380): the household run forward month by month by v5's growth rules, with every
block the web stub reads from `future-plans.json` and `plan-figures.json`, in the shape of the MA-380 contract.

A design aid, not the product's engine (MA-219 is). It reads `household-v5.json` (MA-378's made-up household, rolled
to Wed 2 Dec 2026 by MA-380) from this script's own folder and never changes it. Every figure and every person is
made up; the fan's shocks come from `random.Random(380)`, never from a figure.

Run: python3 -I make_future_plans_v5.py > future-plans-v5.json

The ledger starts in the clock's month (Dec 2026) and runs to Dec 2056, 30 years on. Each record follows its own
`growth.method` (`growth_policy` in the household):

- fixed_maturity: flat at `value_until_maturity` until its maturity month; in that month it pays `at_maturity` (its
  value when that is not known) into the UK pot, and holds nothing after. One with no maturity day stays flat.
- xirr and default: compound at `growth.rate`, or the policy's `default_rate` (6%) when the rate is null.
- valuation_xirr: the same; a pension or NPS with one valuation has a null rate, so it grows at the 6% default.
- valuation_cagr: compound at the policy's `property_cagr` (6%).
- none: flat. Cash stays flat.
- The UK pot: its planned path is `pot_projection.months` to Dec 2040, then 3% a year simple interest on its principal
  with no planned additions. Each month's surplus goes into the pot too: what the month leaves beyond the pot's
  planned addition is paid in (or, when it leaves less, taken out) as principal at the same 3% simple, credited
  monthly on the principal at the end of the month before, never on interest.
- Debts run off by payment and rate (a debt with no rate at 0%; the budget's debt lines pay the debts they name, split
  by balance; a loan with an end month clears its residue then), by planned payoff (held, with any loan drawn on it,
  then cleared in full at its balance in its payoff month, so the plan that pays it off is not counted again), or by
  their pre-EMI schedule (each stage's pre-EMI paid from its month, a year's stages spread evenly through it, the
  balance held, then cleared at the planned payoff).
- The fan: seeded shocks on each market class's year (UK and India shares and pensions, UK and India property), around
  each record's own rate; deposits, policies, cash, the PPF and the pot are never shocked.

The ledger. Income is each member's take-home (rising 3.5% each April, a prior; stopping at the made-up retirement
months, when a pension pays 4% of its pot a year), the household's other income lines and any rent on a record.
Spending is the budget's months as planned, then its steady month, growing 2.5% each January after the budget's year,
and the living costs. The budget's saving lines are the pot's planned additions and its debt lines the debts' payments,
so neither is spending. The SIP and the dated premiums go out too. A dated plan with an amount counts: a recurring one
in the month's surplus, a one-off (a loan drawn included) paid into or out of the pot directly. A change to a flow,
a plan with no date or no amount, and the plan the evening adds in the chat do not; `settings.plans_left_out` says why.
The UK pot's opening balance is taken as already in the household's cash records, so net worth counts what the pot
gains after the clock and the path starts at today's net worth with no jump.

Each month the ledger keeps one identity, checked below: the pot at the month's start + the month's flows = the pot at
its end.
"""
from __future__ import annotations

import json
import math
import random
import re
import sys
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE / 'household-v5.json'

MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
# Made-up priors, each listed in `assumptions` with its source (MA-380, Q8: the retirement months and the floor are
# made up). v5 holds one year of each member's pay, so their growth is the UK pay prior, not a history.
INFL = {'UK': 0.025, 'India': 0.05, 'UK school fees': 0.045}
SALARY_GROWTH = 0.035
RETIRE = {'akash': (2051, 1), 'mashu': (2053, 1)}
FLOOR = 500
PENSION_DRAW = 0.04
RENT_GROWTH = INFL['India']
PENSION_KINDS = ('workplace_pension', 'sipp', 'nps')
PROPERTY_KINDS = ('property', 'property_under_construction')
VOL = {'equity_uk': 0.16, 'equity_in': 0.20, 'property_uk': 0.08, 'property_in': 0.10}
PATHS = 300
SEED = 380
HORIZON_YEARS = 30
EVENING = ('20:41', '21:22')


# --- money in words ----------------------------------------------------------------------------------------------
def gbp(x: float, sign: bool = False) -> str:
    r = round(x)
    if r < 0:
        return f'−£{-r:,}'
    return f'+£{r:,}' if sign and r > 0 else f'£{r:,}'


def inr(x: float) -> str:
    neg = x < 0
    s = f'{int(round(abs(x))):d}'
    head, tail = s[:-3], s[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    out = '₹' + (','.join(groups + [tail]) if groups else tail)
    return ('−' if neg else '') + out


def pct(x: float) -> str:
    return f'{x * 100:g}%'


def lr_round(parts: dict, total: float) -> dict:
    """Round each part so the parts sum to the rounded total (largest remainder; signs kept)."""
    t = round(total)
    fl = {k: math.floor(v) for k, v in parts.items()}
    left = t - sum(fl.values())
    for k in sorted(parts, key=lambda k: parts[k] - fl[k], reverse=True)[:max(left, 0)]:
        fl[k] += 1
    return fl


def growth_of(note: str | None) -> float | None:
    """The yearly growth a plan's note gives ("fees rise 4.5% a year"), or None."""
    m = re.search(r'(\d+(?:\.\d+)?)% a year', note or '')
    return float(m.group(1)) / 100 if m else None


def linked_ids(linked: str | None) -> list[str]:
    return [x.strip() for x in (linked or '').split(',') if x.strip()]


# --- the household, worked out once ------------------------------------------------------------------------------
class Model:
    """Everything that does not depend on a scenario, month by month: the records' values, the maturities, the income
    that no plan changes, the budget's spending, the premiums, the debts' schedules and the pot's planned path."""

    def __init__(self, h: dict):
        self.h = h
        y, m, d = (int(x) for x in h['clock']['today'].split('-'))
        self.today = date(y, m, d)
        self.start = (y, m)
        self.first_year = y
        self.last_year = y + HORIZON_YEARS
        self.n = self.idx(self.last_year, 12) + 1
        self.fx0 = float(h['fx']['rates']['GBPINR'])
        self.fx = [self.fx0 * ((1 + INFL['India']) / (1 + INFL['UK'])) ** (i / 12) for i in range(self.n)]
        self.members = {mm['id']: mm for mm in h['members']}
        self.name = {mm['id']: mm['name'] for mm in h['members']}
        self.admin = next(mm['id'] for mm in h['members'] if mm.get('admin'))
        self.retire = {mid: self.idx(*ym) for mid, ym in RETIRE.items() if mid in self.members}
        self.last_salary = max(self.retire.values())
        policy = h['growth_policy']
        self.default_rate = float(policy['default_rate'])
        self.property_cagr = float(policy['property_cagr'])
        self.pot_rate = float(policy['pot_simple_rate'])
        self.assets = [a for a in h['assets'] if not a.get('stale')]
        self.debts = [x for x in h['debts'] if not x.get('stale')]
        self.asset = {a['id']: a for a in h['assets']}
        self.debt = {x['id']: x for x in h['debts']}
        self.budget_months = {bm['month']: bm for bm in h['budget']['months']}
        self.steady = self.budget_months[h['budget']['steady_month']]
        self.budget_year = int(h['budget']['steady_month'][:4])
        self._pot()
        self._debts()
        self._assets()
        self._income()
        self._spending()
        self._premiums()

    # months ------------------------------------------------------------------------------------------------------
    def idx(self, y: int, m: int) -> int:
        return (y * 12 + m - 1) - (self.start[0] * 12 + self.start[1] - 1)

    def ym(self, i: int) -> tuple[int, int]:
        k = (self.start[0] * 12 + self.start[1] - 1) + i
        return k // 12, k % 12 + 1

    def at(self, s: str) -> int:
        """The month index of 'YYYY-MM' or 'YYYY-MM-DD'."""
        return self.idx(int(s[:4]), int(s[5:7]))

    def label(self, i: int) -> str:
        y, m = self.ym(i)
        return f'{MONTHS[m - 1]} {y}'

    def key(self, i: int) -> str:
        y, m = self.ym(i)
        return f'{y}-{m:02d}'

    def gbp_of(self, amount: float, ccy: str, i: int) -> float:
        return amount if ccy == 'GBP' else amount / (self.fx[i] if i >= 0 else self.fx0)

    def aprils(self, i: int) -> int:
        """Pay and rents rise each April: the Aprils from the clock's month to month i."""
        y, m = self.ym(i)
        y0, m0 = self.start
        return sum(1 for yy in range(y0, y + 1) if (y0, m0) < (yy, 4) <= (y, m))

    def factor(self, key: str, i: int) -> float:
        """The budget's prices step up each January after its own year."""
        return (1 + INFL[key]) ** max(0, self.ym(i)[0] - self.budget_year)

    # the UK pot's planned path ------------------------------------------------------------------------------------
    def _pot(self):
        pp = self.h['pot_projection']
        rows = {r['month']: r for r in pp['months']}
        first = pp['start']['month']
        self.pot_open_p = rows[first]['principal_inr'] / self.fx0
        self.pot_open_i = rows[first]['interest_to_date_inr'] / self.fx0
        self.pot_open = self.pot_open_p + self.pot_open_i
        self.pot_until = max(rows)
        p, it = self.pot_open_p, self.pot_open_i
        self.pot_p, self.pot_i, self.pot_add = [], [], []
        for i in range(self.n):
            k = self.key(i)
            if k in rows:
                np_, ni = rows[k]['principal_inr'] / self.fx0, rows[k]['interest_to_date_inr'] / self.fx0
            else:
                ni, np_ = it + max(p, 0.0) * self.pot_rate / 12, p
            self.pot_add.append(np_ - p)
            p, it = np_, ni
            self.pot_p.append(p)
            self.pot_i.append(it)

    # debts ------------------------------------------------------------------------------------------------------------
    def _debts(self):
        """Each debt's rule, payments by month (own currency) and draws, before any plan acts on it."""
        self.debt_spec = []
        for x in self.debts:
            spec = {'id': x['id'], 'name': x['name'], 'ccy': x['ccy'], 'bal': float(x['balance']),
                    'rate': float(x.get('rate') or 0.0), 'payoff': self.at(x['planned_payoff']) if x.get('planned_payoff') else None,
                    'draws': {}, 'pay': [0.0] * self.n, 'rule': 'hold', 'linked': x.get('linked'),
                    'ends': self.at(x['ends']) if x.get('ends') else None}
            lines = self._debt_lines(x['id'])
            if x.get('pre_emi_schedule'):
                # pre-EMI: it pays its schedule's pre-EMI from each stage's month (a year's stages spread evenly
                # through it), holds its balance, and is cleared at its planned payoff
                spec['rule'] = 'pre_emi'
                pay = float(x.get('payment') or 0.0)
                steps = {}
                by_year: dict[int, list] = {}
                for st in x['pre_emi_schedule']:
                    by_year.setdefault(st['year'], []).append(float(st['payment']))
                for yr, pays in sorted(by_year.items()):
                    for j, amt in enumerate(pays):
                        mi = self.idx(yr, round(12 * (j + 1) / (len(pays) + 1)))
                        if mi > 0 and amt > pay:
                            steps[mi] = amt
                for i in range(self.n):
                    pay = steps.get(i, pay)
                    spec['pay'][i] = pay
            elif x.get('payment') or lines:
                spec['rule'] = 'amortise'
                for i in range(self.n):
                    spec['pay'][i] = self._scheduled_payment(x, i, lines)
                if x.get('payment_day') and x['payment_day'] < self.today.day:
                    spec['pay'][0] = 0.0          # this month's payment is in the balance already
            self.debt_spec.append(spec)
        self.debt_index = {s['id']: s for s in self.debt_spec}

    def _debt_lines(self, did: str) -> dict:
        """The budget's debt lines that pay this debt, by month, as its share of each (lines naming several debts are
        split by the debts' balances today)."""
        out = {}
        for month, bm in list(self.budget_months.items()) + [('steady', self.steady)]:
            amt = 0.0
            for line in bm['lines']:
                ids = linked_ids(line.get('linked'))
                if line['flow'] == 'debt' and did in ids:
                    bals = {k: float(self.debt[k]['balance']) for k in ids if k in self.debt}
                    total = sum(bals.values())
                    amt += line['amount'] * (bals[did] / total if total else 1 / len(ids))
            if amt:
                out[month] = amt
        return out

    def _scheduled_payment(self, x: dict, i: int, lines: dict) -> float:
        """A debt the budget pays is paid as its lines say in the budget's months; otherwise by its own payment (from
        its payment change on), or the budget's steady month when it has none."""
        k = self.key(i)
        if k in self.budget_months and lines:
            return lines.get(k, 0.0)
        if x.get('payment'):
            ch = x.get('payment_change')
            return float(ch['amount']) if ch and self.at(ch['from']) <= i else float(x['payment'])
        return lines.get('steady', 0.0)

    # assets -----------------------------------------------------------------------------------------------------------
    def rate_of(self, a: dict) -> float:
        g = a['growth']
        if g['method'] in ('xirr', 'default', 'valuation_xirr'):
            return float(g['rate']) if g.get('rate') is not None else self.default_rate
        if g['method'] == 'valuation_cagr':
            return self.property_cagr
        return 0.0

    def market_class(self, a: dict) -> str | None:
        m = a['growth']['method']
        uk = a['country'] == 'UK'
        if m == 'valuation_cagr':
            return 'property_uk' if uk else 'property_in'
        if m in ('xirr', 'default', 'valuation_xirr') and a['kind'] != 'ppf':
            return 'equity_uk' if uk else 'equity_in'
        return None

    def sip_flows(self, a: dict, paused=None) -> list[float]:
        out = [0.0] * self.n
        if not a.get('sip'):
            return out
        owner = a['owners'][0][0]
        stop = self.retire.get(owner, self.n)
        for i in range(min(stop, self.n)):
            if paused and paused[0] <= i <= paused[1]:
                continue
            out[i] = float(a['sip'][0])
        return out

    def _assets(self):
        """Each record's month-end value in its own currency, the maturities into the pot and the pension draws."""
        n = self.n
        self.values: dict[str, list[float]] = {}
        self.maturity: dict[str, tuple[int, float]] = {}
        self.drawn: dict[str, list[float]] = {}
        self.flows: dict[str, list[float]] = {}
        self.dd_from: dict[str, int] = {}
        for a in self.assets:
            g = a['growth']
            method = g['method']
            if method == 'fixed_maturity':
                v = float(g.get('value_until_maturity', a['value']))
                to = g.get('to') or a.get('matures')
                mi = max(0, self.at(to)) if to else None
                vals = [v if mi is None or i < mi else 0.0 for i in range(n)]
                if mi is not None and mi < n:
                    paid = g.get('at_maturity')
                    self.maturity[a['id']] = (mi, float(paid if paid is not None else v))
                self.values[a['id']] = vals
                continue
            if method == 'none':
                self.values[a['id']] = [float(a['value'])] * n
                continue
            r = (1 + self.rate_of(a)) ** (1 / 12)
            flows = self.sip_flows(a)
            dd = self.retire.get(a['owners'][0][0], n) if a['kind'] in PENSION_KINDS else n
            v, vals, drawn = float(a['value']), [], []
            for i in range(n):
                v *= r
                d = v * PENSION_DRAW / 12 if i >= dd else 0.0
                v += flows[i] - d
                vals.append(v)
                drawn.append(d)
            self.values[a['id']] = vals
            self.drawn[a['id']] = drawn
            self.flows[a['id']] = flows
            self.dd_from[a['id']] = dd
        self.pension_income = [dict() for _ in range(n)]
        for aid, drawn in self.drawn.items():
            a = self.asset[aid]
            who = f"{self.name[a['owners'][0][0]]}'s pensions"
            for i, d in enumerate(drawn):
                if d:
                    self.pension_income[i][who] = self.pension_income[i].get(who, 0.0) + self.gbp_of(d, a['ccy'], i)
        self.maturities = [dict() for _ in range(n)]
        for aid, (mi, amt) in self.maturity.items():
            a = self.asset[aid]
            self.maturities[mi][a['name']] = self.maturities[mi].get(a['name'], 0.0) + self.gbp_of(amt, a['ccy'], mi)

    def own_static(self, skip: set[str]) -> list[float]:
        """What the records own each month in pounds, leaving out the ones a run works out itself."""
        out = [0.0] * self.n
        for a in self.assets:
            if a['id'] in skip:
                continue
            vals = self.values[a['id']]
            for i in range(self.n):
                out[i] += self.gbp_of(vals[i], a['ccy'], i)
        return out

    def property_gbp(self) -> list[float]:
        out = [0.0] * self.n
        for a in self.assets:
            if a['kind'] in PROPERTY_KINDS:
                for i in range(self.n):
                    out[i] += self.gbp_of(self.values[a['id']][i], a['ccy'], i)
        return out

    # income no plan changes --------------------------------------------------------------------------------------------
    def salaried(self) -> dict[str, float]:
        out = {}
        for mid, mm in self.members.items():
            pay = mm.get('salary_net_month_gbp')
            if pay:
                out[mid] = float(pay[max(pay)])
        return out

    def _income(self):
        n = self.n
        self.other_income = [dict() for _ in range(n)]
        pay = self.salaried()
        for line in self.h['income']:
            if line['member_id'] in pay and line['ccy'] == 'GBP' and line['every'] == 'month' and not line.get('until') \
                    and not line.get('linked'):
                continue                          # a salary: worked out by the run, rising each April
            name = f"{line['what']} · {self.name[line['member_id']]}"
            until = self.at(line['until']) if line.get('until') else n - 1
            step = {'month': 1, 'quarter': 3, 'year': 12}[line['every']]
            anchor = self.asset.get(line.get('linked') or '', {}).get('opened') or line.get('until') or self.h['clock']['today']
            phase = self.at(anchor) % step
            for i in range(0, min(until, n - 1) + 1):
                if i % step == phase:
                    row = self.other_income[i]
                    row[name] = row.get(name, 0.0) + self.gbp_of(float(line['amount']), line['ccy'], i)
        for a in self.assets:
            if a.get('rent_month'):
                name = f"Rent · {a['name']}"
                for i in range(n):
                    amt = float(a['rent_month']) * (1 + RENT_GROWTH) ** self.aprils(i)
                    self.other_income[i][name] = self.gbp_of(amt, a['ccy'], i)

    # spending ----------------------------------------------------------------------------------------------------------
    def _spending(self):
        """The budget's spending per category: each of its months as planned, then its steady month, every line growing
        by its key each January after the budget's year; the living costs every month. Its debt lines are the debts'
        payments, and its saving lines the pot's planned additions, so neither is spending."""
        n = self.n
        self.categories: list[dict] = []
        seen = {}

        def lines_of(bm):
            out = {}
            for line in bm['lines']:
                if line['flow'] == 'spend':
                    out[line['category']] = out.get(line['category'], 0.0) + self.gbp_of(line['amount'], line['ccy'], 0)
            return out

        steady = lines_of(self.steady)
        living = {k: float(v) for k, v in self.h['budget']['living_costs']['items'].items()}
        for cat, amt in list(steady.items()) + list(living.items()):
            if cat not in seen:
                seen[cat] = len(self.categories)
                self.categories.append({'category': cat, 'inflation_key': 'UK', 'plan_today': round(amt, 2), 'ccy': 'GBP'})
        for bm in self.budget_months.values():
            for cat in lines_of(bm):
                if cat not in seen:
                    seen[cat] = len(self.categories)
                    self.categories.append({'category': cat, 'inflation_key': 'UK', 'plan_today': 0.0, 'ccy': 'GBP'})
        self.spend_base = []
        for i in range(n):
            k = self.key(i)
            lines = lines_of(self.budget_months[k]) if k in self.budget_months else steady
            row = {c['category']: 0.0 for c in self.categories}
            for cat, amt in list(lines.items()) + list(living.items()):
                row[cat] += amt * self.factor('UK', i)
            self.spend_base.append(row)

    # premiums ----------------------------------------------------------------------------------------------------------
    def _premiums(self):
        """A policy's premiums, where its records date them; its value follows its fixed-maturity rule."""
        n = self.n
        self.premium = [0.0] * n
        for a in self.assets:
            yearly = a.get('premium_year')
            if not yearly:
                continue
            freq = a.get('premium_frequency')
            if freq and a.get('premiums_until'):
                until = self.at(a['premiums_until'])
                step = {'monthly': 1, 'quarterly': 3, 'yearly': 12}[freq]
                for i in range(0, min(until, n - 1) + 1):
                    if (until - i) % step == 0:
                        self.premium[i] += self.gbp_of(float(yearly) * step / 12, a['ccy'], i)
            elif a.get('premium_due'):
                first = self.at(a['premium_due'])
                end = self.at(a['growth'].get('to') or a.get('matures') or f'{self.last_year}-12')
                for i in range(max(first, 0), min(end, n)):
                    if (i - first) % 12 == 0:
                        self.premium[i] += self.gbp_of(float(yearly), a['ccy'], i)

    # today -------------------------------------------------------------------------------------------------------------
    def start_net(self) -> int:
        """Net worth at the clock as Home's hero works it out (sums.ts): what is owned and owed, each in pounds at the
        day's rate and rounded once, every record that is not stale."""
        own = sum(self.gbp_of(float(a['value']), a['ccy'], -1) for a in self.assets)
        owe = sum(self.gbp_of(float(x['balance']), x['ccy'], -1) for x in self.debts)
        return round(own) - round(owe)

    def start_parts(self) -> tuple[float, float, float]:
        own = sum(self.gbp_of(float(a['value']), a['ccy'], -1) for a in self.assets)
        prop = sum(self.gbp_of(float(a['value']), a['ccy'], -1) for a in self.assets if a['kind'] in PROPERTY_KINDS)
        owe = sum(self.gbp_of(float(x['balance']), x['ccy'], -1) for x in self.debts)
        return own, prop, owe


# --- plans --------------------------------------------------------------------------------------------------------
KIND = {None: 'one_off', 'yearly': 'yearly', 'monthly': 'monthly', 'termly': 'termly'}


def plan_from(p: dict) -> dict:
    """A household-v5 plan record as the run reads it."""
    kind = KIND[p['repeat']]
    return {'id': p['id'], 'what': p['what'], 'type': p['type'], 'kind': kind, 'member_id': p['member_id'],
            'start': p['when'], 'end': p.get('until'), 'amount': float(p['amount']), 'ccy': p['ccy'],
            'growth': growth_of(p.get('growth_note')) if kind in ('monthly', 'yearly') else None,
            'terms': {t['when']: float(t['amount']) for t in p.get('terms', [])} or None,
            'linked': p.get('linked'), 'status': 'active'}


class Run:
    """One run of the ledger: the months, each with its lines, the pot and the net worth, and what a fan replays."""

    def __init__(self, months: list[dict], nw: list[float], dyn: list[dict]):
        self.months = months
        self.nw = nw
        self.dyn = dyn


class Ledger(Model):
    POOL = 'balanced'

    def __init__(self, h: dict):
        super().__init__(h)
        if self.POOL not in self.asset:
            raise SystemExit(f'household-v5 has no {self.POOL} record, the pool the scenes draw on')
        self.april_count = [self.aprils(i) for i in range(self.n)]
        self.dynamic = {a['id'] for a in self.assets if a.get('sip')} | {self.POOL}
        self.static_own = self.own_static(self.dynamic)
        self.prop = self.property_gbp()
        self._plans()
        self._groups()

    # the plans the household holds ---------------------------------------------------------------------------------
    def _plans(self):
        """Every plan record the run counts, the scenes' own plans by their ids, and the ones it leaves out, with why."""
        recs = self.h['plans']
        by_id = {p['id']: p for p in recs}
        for pid in ('extension', 'bonus', 'car2'):
            if pid not in by_id:
                raise SystemExit(f'household-v5 has no plan {pid}, a host of the Plans scenes')
        school = [p for p in recs if p.get('dependant') and p.get('repeat') == 'monthly']
        if len(school) != 1:
            raise SystemExit('household-v5 needs exactly one monthly plan for a dependant: the chat\'s school fees')
        self.school_record = school[0]
        self.base_plans, self.left_out = [], []
        for p in recs:
            why = self._left_out(p)
            if why:
                self.left_out.append({'id': p['id'], 'what': p['what'], 'why': why})
            else:
                self.base_plans.append(plan_from(p))

    def _left_out(self, p: dict) -> str | None:
        if p is self.school_record:
            return 'the plan the evening adds in the chat (run R1)'
        if p['type'] == 'change_flow':
            return 'a change to a flow the budget and the pot\'s planned additions already carry'
        if p['type'] == 'event' or p.get('amount') is None:
            return 'no amount yet'
        if p.get('when') is None:
            return 'no date yet'
        ids = linked_ids(p.get('linked'))
        if p['type'] == 'spend' and p['repeat'] is None and ids and all(
                self.debt.get(d, {}).get('planned_payoff') == p['when'] for d in ids):
            return 'it pays off debts at their planned payoff, which the run clears at their balance then'
        return None

    def plan_amount(self, p: dict, i: int) -> float:
        """What a plan moves in month i, in its own currency: + money in, − money out; 0 outside its dates."""
        if p.get('status') in ('paused', 'done'):
            return 0.0
        s = self.at(p['start'])
        if i < s or (p.get('end') and i > self.at(p['end'])):
            return 0.0
        kind = p['kind']
        if kind == 'one_off':
            if i != s:
                return 0.0
            amt = p['amount']
        elif kind == 'yearly':
            if (i - s) % 12:
                return 0.0
            amt = p['amount']
        elif kind == 'termly':
            amt = (p['terms'] or {}).get(self.key(i), 0.0)
        else:
            amt = p['amount']
        if p.get('growth'):
            amt *= (1 + p['growth']) ** ((i - s) // 12)
        return -amt if p['type'] == 'spend' else amt

    # the market groups a fan shocks ---------------------------------------------------------------------------------
    def _groups(self):
        """The records a fan shocks, grouped where they move alike: same class, rate, currency and drawdown month,
        and no flows of their own."""
        groups: dict[tuple, dict] = {}
        for a in self.assets:
            cls = self.market_class(a)
            if cls is None or a['id'] in self.dynamic:
                continue
            flows = self.flows.get(a['id'], [0.0] * self.n)
            own = any(flows)
            key = (cls, self.rate_of(a), a['ccy'], self.dd_from.get(a['id'], self.n), a['id'] if own else '')
            g = groups.setdefault(key, {'cls': cls, 'rate': key[1], 'ccy': a['ccy'], 'dd': key[3], 'v0': 0.0,
                                        'flows': [0.0] * self.n, 'det': [0.0] * self.n, 'drawn': [0.0] * self.n})
            g['v0'] += float(a['value'])
            vals, drawn = self.values[a['id']], self.drawn[a['id']]
            for i in range(self.n):
                g['flows'][i] += flows[i]
                g['det'][i] += vals[i]
                g['drawn'][i] += drawn[i]
        self.static_groups = list(groups.values())

    # one run --------------------------------------------------------------------------------------------------------
    def run(self, plans: list[dict], changes: list[dict] | None = None) -> Run:
        """The month-by-month ledger and the net-worth path. `changes` are what a scene changes: a salary set, a
        category trimmed, the SIP paused, a plan moved, a named pot saved and drawn, a pool drawn, a loan closed."""
        changes = changes or []
        n, at = self.n, self.at
        pay = self.salaried()
        debts = [dict(s, draws=dict(s['draws'])) for s in self.debt_spec]
        by_id = {d['id']: d for d in debts}
        moved = {c['plan']: c for c in changes if c['kind'] == 'move'}
        live = []
        for p in plans:
            q = dict(p, start=moved[p['id']]['to'], end=moved[p['id']].get('end', p.get('end'))) if p['id'] in moved else p
            live.append(q)
            if q['type'] == 'loan_draw' and q.get('status', 'active') == 'active':
                ids = linked_ids(q.get('linked'))
                d = by_id.get(ids[0]) if ids else None
                if d is None:
                    d = {'id': q['id'], 'name': q['what'], 'ccy': q['ccy'], 'bal': 0.0, 'rate': 0.0, 'payoff': None,
                         'draws': {}, 'pay': [0.0] * n, 'rule': 'hold', 'linked': None, 'ends': None}
                    debts.append(d)
                    by_id[d['id']] = d
                s = at(q['start'])
                d['draws'][s] = d['draws'].get(s, 0.0) + q['amount']
        sip_pause = next(((at(c['from']), at(c['until'])) for c in changes if c['kind'] == 'pause_sip'), None)
        dyn = []
        for aid in sorted(self.dynamic):
            a = self.asset[aid]
            dyn.append({'id': aid, 'cls': self.market_class(a), 'rate': self.rate_of(a), 'ccy': a['ccy'],
                        'v': float(a['value']), 'r': (1 + self.rate_of(a)) ** (1 / 12), 'v0': float(a['value']),
                        'flows': self.sip_flows(a, sip_pause), 'det': [0.0] * n, 'dd': n, 'drawn': [0.0] * n})
        dv = {d['id']: d for d in dyn}
        pots: dict[str, list[float]] = {}            # a named pot's principal and interest
        kp = ki = 0.0                                 # the UK pot beyond its planned path: principal and interest
        rate = self.pot_rate / 12
        months, nw = [], []
        cash = self.pot_open
        for i in range(n):
            y, m = self.ym(i)
            f = self.fx[i]
            row = {'i': i, 'label': self.label(i), 'y': y, 'm': m, 'fx': round(f, 4), 'opening_cash': cash}
            inc = {}
            for mid, base in pay.items():
                sal = base * (1 + SALARY_GROWTH) ** self.april_count[i]
                for c in changes:
                    if c['kind'] == 'salary' and c['member'] == mid and i >= at(c['from']):
                        sal = c['to'] * (1 + SALARY_GROWTH) ** (self.april_count[i] - self.april_count[at(c['from'])])
                if i >= self.retire.get(mid, n):
                    sal = 0.0
                inc[self.name[mid]] = sal
            inc.update(self.other_income[i])
            inc.update(self.pension_income[i])
            spend = dict(self.spend_base[i])
            for c in changes:
                if c['kind'] == 'trim' and at(c['from']) <= i <= at(c.get('until', f'{self.last_year}-12')):
                    spend[c['category']] = c['to'] * self.factor('UK', i)
            emis, closed = {}, {}
            for d in debts:
                d['bal'] += d['draws'].get(i, 0.0)
                if d['bal'] <= 0.005:
                    d['bal'] = 0.0
                    continue
                if d['rule'] == 'amortise':
                    interest = d['bal'] * d['rate'] / 12
                    p = min(d['pay'][i], d['bal'] + interest)
                    if i == d['ends'] and p:
                        p = d['bal'] + interest           # the last payment, in its end month, clears what is left
                    d['bal'] += interest - p
                elif d['rule'] == 'pre_emi':
                    p = d['pay'][i]
                else:
                    p = 0.0
                if p:
                    emis[d['name']] = self.gbp_of(p, d['ccy'], i)
                for c in changes:
                    if c['kind'] == 'close_loan' and c['loan'] == d['id'] and i == at(c['when']):
                        paid = min(d['bal'], c['amount'])
                        d['bal'] -= paid
                        closed[d['name']] = closed.get(d['name'], 0.0) - self.gbp_of(paid, d['ccy'], i)
                if d['payoff'] == i and d['bal'] > 0.005:
                    closed[d['name']] = closed.get(d['name'], 0.0) - self.gbp_of(d['bal'], d['ccy'], i)
                    d['bal'] = 0.0
                if d['bal'] < 0.005:
                    d['bal'] = 0.0
            sip = sum(self.gbp_of(x['flows'][i], x['ccy'], i) for x in dyn)
            premium = self.premium[i]
            rec, one = {}, {}
            for p in live:
                a = self.plan_amount(p, i)
                if a:
                    target = one if p['kind'] == 'one_off' else rec
                    target[p['id']] = target.get(p['id'], 0.0) + self.gbp_of(a, p['ccy'], i)
            income = sum(inc.values()) + sum(a for a in rec.values() if a > 0)
            outgo = sum(spend.values()) + sum(emis.values()) + sip + premium - sum(a for a in rec.values() if a < 0)
            surplus = income - outgo
            # named pots: a pot saved from the budget, drawn to keep the surplus at the floor; or a pool drawn so
            pot_in = pot_draw = 0.0
            saving = {c['id']: sum(a for f0, u0, a in c['steps'] if at(f0) <= i <= at(u0))
                      for c in changes if c['kind'] == 'save_pot'}
            pot_in = sum(saving.values())
            for c in changes:
                # a way tops up only the months it answers for (`months`: those the base keeps at the floor)
                if c['kind'] in ('save_pot', 'draw_pool') and at(c['draw_from']) <= i < self.last_salary \
                        and (c.get('months') is None or i in c['months']):
                    need = max(0.0, FLOOR - (surplus - pot_in + pot_draw))
                    if c['kind'] == 'draw_pool':
                        x = dv[c['pool']]
                        take = min(need, self.gbp_of(x['v'], x['ccy'], i))
                        x['v'] -= take if x['ccy'] == 'GBP' else take * f
                        x['drawn'][i] += take if x['ccy'] == 'GBP' else take * f
                    else:
                        pp = pots.setdefault(c['id'], [0.0, 0.0])
                        take = min(need, pp[0] + pp[1])
                        pp[0] -= take
                    pot_draw += take
            for c in changes:
                if c['kind'] == 'save_pot':
                    pp = pots.setdefault(c['id'], [0.0, 0.0])
                    pp[1] += max(pp[0], 0.0) * rate
                    pp[0] += saving[c['id']]
            surplus_after = surplus - pot_in + pot_draw
            mat = self.maturities[i]
            one_total = sum(one.values())
            # the UK pot: the planned path, and every flow beyond its planned addition, at 3% simple on principal
            pp_prev = self.pot_p[i - 1] if i else self.pot_open_p
            pi_prev = self.pot_i[i - 1] if i else self.pot_open_i
            gain = rate * (max(pp_prev + kp, 0.0) - max(pp_prev, 0.0))
            ki += gain
            interest = (self.pot_i[i] - pi_prev) + gain
            kp += surplus_after + one_total + sum(mat.values()) + sum(closed.values()) - self.pot_add[i]
            cash = self.pot_p[i] + self.pot_i[i] + kp + ki
            pool_cash = 0.0
            for c in changes:
                if c['kind'] == 'cash_draw' and cash < 0 and at(c['from']) <= i <= at(c.get('until', f'{self.last_year}-12')):
                    x = dv[c['pool']]
                    take = min(-cash, self.gbp_of(x['v'], x['ccy'], i))
                    x['v'] -= take if x['ccy'] == 'GBP' else take * f
                    x['drawn'][i] += take if x['ccy'] == 'GBP' else take * f
                    pool_cash += take
                    kp += take
                    cash += take
            for x in dyn:                             # the month's draws came out above; now its growth and SIP
                x['v'] = x['v'] * x['r'] + x['flows'][i]
                x['det'][i] = x['v']
            own = (self.static_own[i] + sum(self.gbp_of(x['v'], x['ccy'], i) for x in dyn)
                   + (cash - self.pot_open) + sum(a + b for a, b in pots.values()))
            owe = sum(self.gbp_of(d['bal'], d['ccy'], i) for d in debts)
            net = own - owe
            flows = surplus_after + one_total + sum(mat.values()) + sum(closed.values()) + pool_cash + interest
            assert abs(row['opening_cash'] + flows - cash) < 1e-6, (i, row['opening_cash'] + flows - cash)
            row.update({'income': inc, 'plans_income': {k: a for k, a in rec.items() if a > 0}, 'spend': spend,
                        'emis': emis, 'sip': sip, 'premium': premium,
                        'plans_spend': {k: a for k, a in rec.items() if a < 0}, 'surplus_before_pool': surplus,
                        'pot_in': pot_in, 'pot_draw': pot_draw, 'retired_draw': 0.0, 'surplus': surplus_after,
                        'one_offs': one, 'maturities': mat, 'closed': closed, 'pool_cash': pool_cash, 'settle': 0.0,
                        'interest': interest, 'closing_cash': cash, 'pot_planned': self.pot_p[i] + self.pot_i[i],
                        'pots': {k: a + b for k, (a, b) in pots.items()}, 'net_worth': net, 'income_total': income,
                        'invested': own - self.prop[i], 'owed': owe,
                        'balances': {d['id']: d['bal'] for d in debts}, 'held': {x['id']: x['v'] for x in dyn}})
            months.append(row)
            nw.append(net)
        return Run(months, nw, dyn)

    # the fan ----------------------------------------------------------------------------------------------------------
    def shocks(self, paths: int = PATHS, seed: int = SEED) -> list[dict]:
        """Each path's shock to each market class's year, around each record's own rate."""
        rnd = random.Random(seed)
        return [{c: [rnd.gauss(0.0, VOL[c]) for _ in range(HORIZON_YEARS + 1)] for c in VOL} for _ in range(paths)]

    def fan(self, r: Run, shocks: list[dict]) -> list[dict]:
        """p10, p50 and p90 of December's net worth each year across the paths, and the plan path's own figure. A path
        replays the run's flows with the market records shocked; a pension's drawdown follows its own value, and what
        it draws beyond the plan path's goes into the pot."""
        n, y0 = self.n, self.first_year
        decs = [(k, self.idx(y0 + k, 12)) for k in range(HORIZON_YEARS + 1)]
        year = [self.ym(i)[0] - y0 for i in range(n)]
        groups = [(g, False) for g in self.static_groups] + [(d, True) for d in r.dyn if d['cls']]
        cols = [[] for _ in decs]
        for sh in shocks:
            delta = [0.0] * n
            pot_delta = [0.0] * n
            for g, dynamic in groups:
                monthly = [max(1 + g['rate'] + e, 0.01) ** (1 / 12) for e in sh[g['cls']]]
                fx = self.fx if g['ccy'] != 'GBP' else None
                v = g['v0']
                flows, det, drawn, dd = g['flows'], g['det'], g['drawn'], g['dd']
                for i in range(n):
                    if dynamic:                       # a pool's draws come out before the month's growth
                        v = (v - drawn[i]) * monthly[year[i]] + flows[i]
                    else:                             # a pension's drawdown follows its own value
                        v *= monthly[year[i]]
                        if i >= dd:
                            d = v * PENSION_DRAW / 12
                            v -= d
                            pot_delta[i] += (d - drawn[i]) / fx[i] if fx else d - drawn[i]
                        v += flows[i]
                    delta[i] += (v - det[i]) / fx[i] if fx else v - det[i]
            dp = di = 0.0
            for i in range(n):
                di += dp * self.pot_rate / 12
                dp += pot_delta[i]
                delta[i] += dp + di
            for j, (_k, i) in enumerate(decs):
                cols[j].append(r.nw[i] + delta[i])
        rows = []
        def q(col, fr):
            return int(round(col[int(fr * (len(col) - 1))] / 1000) * 1000)
        for j, (k, i) in enumerate(decs):
            c = sorted(cols[j])
            rows.append({'year': y0 + k, 'p10': q(c, 0.10), 'p50': q(c, 0.50), 'p90': q(c, 0.90),
                         'deterministic': int(round(r.nw[i] / 1000) * 1000)})
        return rows


# --- the evening's scenes ------------------------------------------------------------------------------------------
YEARS_SHOWN = (5, 10, 20)                  # the impact card's middle path, 5, 10 and 20 years on


class Evening:
    """The evening on the clock's day, 20:41 to 21:22, as MA-264's boards draw it, on household-v5's figures: the school
    fees said in the chat (the household's own plan for its dependant), the ways around the gap they open, the salary
    step and the HDFC loan closed, the Plans tab's steps and the wedding."""

    def __init__(self, L: Ledger, paths: int = PATHS):
        self.L = L
        self.shocks = L.shocks(paths)
        self.admin = L.admin
        self.who = L.name[L.admin]
        self.day = L.h['clock'].get('today_label') or L.h['clock']['today']
        self.yrs = tuple(L.first_year + k for k in YEARS_SHOWN)
        self.school = plan_from(L.school_record)
        self.fees_from = L.at(self.school['start'])
        self.fees_to = L.at(self.school['end'])
        self.names = {p['id']: p['what'] for p in L.h['plans']}
        self.names.update({'school_pot': 'School fees pot', 'wedding': "Sister's wedding"})
        fd = L.asset['sbi_fd']
        self.fd_inr = float(fd['growth'].get('at_maturity') or fd['at_maturity'])
        self.fd_when = (fd['growth'].get('to') or fd['matures'])[:7]
        self.hdfc = L.debt['hdfc']

    # helpers ----------------------------------------------------------------------------------------------------------
    def fan(self, r: Run) -> list[dict]:
        return self.L.fan(r, self.shocks)

    def both(self, plans, changes=None):
        r = self.L.run(plans, changes)
        return r, self.fan(r)

    @staticmethod
    def at(fan_rows, y, key='p50'):
        return next(r[key] for r in fan_rows if r['year'] == y)

    def middle(self, fn) -> dict:
        return {y: self.at(fn, y) for y in self.yrs}

    def caused_gap(self, base: Run, r: Run) -> list[tuple[int, float]]:
        """The months a plan pushes below the floor (and the base did not), while anyone earns a salary."""
        last = self.L.last_salary
        return [(a['i'], FLOOR - a['surplus']) for a, b in zip(r.months, base.months, strict=True)
                if a['i'] < last and a['surplus'] < FLOOR - 0.5 and b['surplus'] >= FLOOR - 0.5]

    @staticmethod
    def cash_short(r: Run, upto: int | None = None):
        neg = [m for m in r.months[:upto] if m['closing_cash'] < -0.5]
        return (neg[0]['label'], round(min(m['closing_cash'] for m in neg))) if neg else None

    def pot_change(self, amount: float, paused_until: str | None = None) -> list[dict]:
        """A School fees pot: `amount` a month from this month to the month before the fees start, drawn from their
        start to top the surplus up to the floor."""
        L = self.L
        before = L.key(self.fees_from - 1)
        steps = [(L.key(0), before, amount)]
        if paused_until:
            steps = [(L.key(0), paused_until, 0.0), (L.key(L.at(paused_until) + 1), before, amount)]
        return [{'kind': 'save_pot', 'id': 'school_pot', 'draw_from': L.key(self.fees_from), 'steps': steps,
                 'months': self.floor_kept}]

    # the school fees and the ways around them --------------------------------------------------------------------------
    def build(self):
        L = self.L
        S0 = L.base_plans
        S1 = S0 + [self.school]
        r0, fan0 = self.both(S0)
        # the months the household keeps at the floor without the fees: a way tops up only those, the gap the fees
        # open, never a month the base was already under (a term's fees, January's tax)
        self.floor_kept = frozenset(m['i'] for m in r0.months if m['surplus'] >= FLOOR - 0.5)
        r1, fan1 = self.both(S1)
        gap = self.caused_gap(r0, r1)
        gap_by_year = {}
        for i, g in gap:
            gap_by_year[L.ym(i)[0]] = gap_by_year.get(L.ym(i)[0], 0.0) + g

        # way 1: a School fees pot from this month. The most it can take without pushing a month below the floor
        # before the fees start; the least of that which covers the gap, or all of it when nothing does.
        def new_gap_before(a):
            r = L.run(S1, self.pot_change(a))
            return any(i < self.fees_from for i, _ in self.caused_gap(r0, r))

        def covers(a):
            return not self.caused_gap(r0, L.run(S1, self.pot_change(a)))
        cap = self._seek(lambda a: not new_gap_before(a), 0, 5000, last_true=True)
        least = self._seek(covers, 10, cap, last_true=False) if cap >= 10 and covers(cap) else None
        pot = least if least is not None else cap
        o_pot = self.pot_change(pot)
        trims = self.trims()
        o_trim = trims + [{'kind': 'draw_pool', 'id': 'isa_gap', 'pool': L.POOL, 'draw_from': self.school['start'],
                           'months': self.floor_kept}]
        o_isa = [{'kind': 'draw_pool', 'id': 'isa_gap', 'pool': L.POOL, 'draw_from': self.school['start'],
                  'months': self.floor_kept}]
        options = []
        for oid, ch in (('pot', o_pot), ('trim', o_trim), ('isa', o_isa)):
            r, fn = self.both(S1, ch)
            left = self.caused_gap(r0, r)
            options.append({'id': oid, 'r': r, 'fan': fn, 'changes': ch, 'left': left,
                            'drawn': round(sum(m['pot_draw'] for m in r.months if m['i'] < L.last_salary))})
        # more ways: the earliest January the fees could start with no month below the floor; the SIP paused
        move_to = None
        for y in range(L.ym(self.fees_from)[0], L.ym(self.fees_to)[0] + 1):
            r = L.run(S1, [{'kind': 'move', 'plan': self.school['id'], 'to': f'{y}-01', 'end': self.school['end']}])
            if not self.caused_gap(r0, r):
                move_to = y
                break
        sip_r = L.run(S1, [{'kind': 'pause_sip', 'from': self.school['start'], 'until': self.school['end']}])
        sip_gap = round(sum(g for _, g in self.caused_gap(r0, sip_r)))
        # the way picked (the first), then the later plans
        S3c = o_pot + [{'kind': 'salary', 'member': self.admin, 'from': '2028-09', 'to': 5500}]
        r3, fan3 = self.both(S1, S3c)
        S4c = S3c + [{'kind': 'close_loan', 'loan': 'hdfc', 'when': self.fd_when, 'amount': self.fd_inr}]
        r4, fan4 = self.both(S1, S4c)
        return {'S0': S0, 'S1': S1, 'r0': r0, 'fan0': fan0, 'r1': r1, 'fan1': fan1, 'gap': gap,
                'gap_total': round(sum(g for _, g in gap)), 'gap_by_year': gap_by_year, 'pot': pot, 'pot_cap': cap,
                'pot_covers': least is not None, 'options': options, 'trims': trims, 'move_to': move_to,
                'sip_gap': sip_gap, 'S3c': S3c, 'r3': r3, 'fan3': fan3, 'S4c': S4c, 'r4': r4, 'fan4': fan4}

    @staticmethod
    def _seek(ok, lo: int, hi: int, last_true: bool) -> int:
        """Bisection over £10 steps: the last amount `ok` holds for (it holds from `lo` up, then fails), or the first
        it holds for (it fails, then holds up to `hi`)."""
        lo, hi = lo // 10, hi // 10
        if last_true:
            if not ok(lo * 10):
                return lo * 10
            while lo < hi:
                mid = (lo + hi + 1) // 2
                lo, hi = (mid, hi) if ok(mid * 10) else (lo, mid - 1)
            return lo * 10
        while lo < hi:
            mid = (lo + hi) // 2
            lo, hi = (lo, mid) if ok(mid * 10) else (mid + 1, hi)
        return lo * 10

    def trims(self) -> list[dict]:
        """Way 2's trims: eating out, travel and subscriptions to about half, in today's money, while the fees run."""
        out = []
        cats = {c['category']: c['plan_today'] for c in self.L.categories}
        for cat in ('Eating out', 'Travel', 'Subscriptions'):
            if cat not in cats:
                raise SystemExit(f'household-v5\'s budget has no {cat}, a category way 2 trims')
            out.append({'kind': 'trim', 'category': cat, 'to': round(cats[cat] / 2 / 5) * 5, 'was': cats[cat],
                        'from': self.school['start'], 'until': self.school['end']})
        return out

    # the rest of the evening: the Plans tab and the wedding -------------------------------------------------------------
    def build2(self, B: dict) -> dict:
        L = self.L
        S1, ch4 = B['S1'], B['S4c']
        end_was = self.school['end']
        end_now = f'{int(end_was[:4]) - 1}{end_was[4:]}'
        p5 = [dict(p, status='paused') if p['id'] == 'car2' else p for p in S1]
        p6 = [dict(p, end=end_now) if p['id'] == self.school['id'] else p for p in S1]
        p7 = [dict(p, status='done') if p['id'] == 'car2' else p for p in p6]
        runs = {}
        for key, when, what, plans in (
                ('R5', '21:08', 'Replace the car paused', p5),
                ('R5b', '21:09', 'Replace the car resumed', S1),
                ('R6', '21:11', f"{self.names[self.school['id']]}'s end corrected in place, "
                                f"{self.month_words(end_was)} → {self.month_words(end_now)}", p6),
                ('R7', '21:13', 'Replace the car ended (keeping the car)', p7)):
            r, fn = self.both(plans, ch4)
            runs[key] = {'when': f'{self.day} {when}', 'after': what, 'middle_path': self.middle(fn), 'fan': fn,
                         'cash_short': self.cash_short(r), 'below_floor': len(self.caused_gap(B['r0'], r)), 'r': r}
        r7 = runs['R7']['r']
        # the wedding: a one-off with no source, paid from the surplus and then the pot. Its ways are judged before the
        # month the pot first runs short without it, so a way answers the wedding, not what the run already lacks.
        wedding = {'id': 'wedding', 'what': "Sister's wedding", 'type': 'spend', 'kind': 'one_off',
                   'member_id': self.admin, 'start': f'{L.first_year + 1}-03', 'end': None, 'amount': 20000.0,
                   'ccy': 'GBP', 'growth': None, 'terms': None, 'linked': None, 'status': 'active'}
        window = next((m['i'] for m in r7.months if m['closing_cash'] < -0.5), L.n)
        pw = p7 + [wedding]
        rw, fnw = self.both(pw, ch4)
        short = self.cash_short(rw, window)
        floor7 = len(self.caused_gap(B['r0'], r7))
        until = L.key(window - 1)

        def ok(r):
            return self.cash_short(r, window) is None and len(self.caused_gap(B['r0'], r)) <= floor7
        w1 = ch4 + [{'kind': 'cash_draw', 'pool': L.POOL, 'from': L.key(0), 'until': until}]
        r1w, fn1 = self.both(pw, w1)
        drawn1 = [(m['label'], round(m['pool_cash'])) for m in r1w.months if m['pool_cash'] > 0.5]
        ext = next(p for p in S1 if p['id'] == 'extension')
        move_to = None
        for k in range(L.at(ext['start']) + 1, window):
            c = ch4 + [{'kind': 'move', 'plan': 'extension', 'to': L.key(k)}]
            if ok(L.run(pw, c)):
                move_to = (k, c)
                break
        r2w, fn2 = self.both(pw, move_to[1]) if move_to else (None, None)
        paused = [c for c in ch4 if c['kind'] != 'save_pot'] + self.pot_change(B['pot'], paused_until=L.key(L.at(ext['start'])))
        w3 = paused + [{'kind': 'cash_draw', 'pool': L.POOL, 'from': L.key(0), 'until': until}]
        r3w, fn3 = self.both(pw, w3)
        drawn3 = [(m['label'], round(m['pool_cash'])) for m in r3w.months if m['pool_cash'] > 0.5]
        return {'runs': runs, 'wedding': wedding, 'rw': rw, 'fnw': fnw, 'short': short, 'window': window,
                'ok': {'isa': ok(r1w), 'move': move_to is not None, 'pot': ok(r3w)},
                'w1': (r1w, fn1, drawn1), 'w2': (r2w, fn2, move_to), 'w3': (r3w, fn3, drawn3), 'end_now': end_now}

    def month_words(self, key: str) -> str:
        return month_words(key)

    # a ledger's rows as the boards show them ----------------------------------------------------------------------------
    def ledger_rows(self, rows_of: list[dict]) -> dict:
        """Sum months into one row, every list rounded so it sums to the total shown; the surplus is the sum of its
        lines."""
        L = self.L
        name = lambda k: self.names.get(k, k)

        def tot(key):
            acc = {}
            for r in rows_of:
                for k, v in r[key].items():
                    acc[name(k)] = acc.get(name(k), 0.0) + v
            return acc
        inc = tot('income')
        inc.update(tot('plans_income'))
        spend, emis, plans = tot('spend'), tot('emis'), tot('plans_spend')
        sip = sum(r['sip'] for r in rows_of)
        prem = sum(r['premium'] for r in rows_of)
        pot_in = sum(r['pot_in'] for r in rows_of)
        pot_draw = sum(r['pot_draw'] for r in rows_of)
        inc_r = lr_round({k: v for k, v in inc.items() if abs(v) > 0.004}, sum(inc.values()))
        sp_r = lr_round(spend, sum(spend.values()))
        em_r = lr_round(emis, sum(emis.values())) if emis else {}
        pl_r = {k: round(v) for k, v in plans.items()}
        lines = {'income': sum(inc_r.values()), 'spend': -sum(sp_r.values()), 'emis': -sum(em_r.values()),
                 'sip': -round(sip), 'premium': -round(prem), 'plans': sum(pl_r.values()), 'to_pot': -round(pot_in),
                 'from_pot': round(pot_draw), 'from_investments': 0}
        surplus = sum(lines.values())
        below = [r for r in rows_of if r['surplus'] < FLOOR - 0.5 and r['i'] < L.last_salary]
        if len(rows_of) == 1:
            low_label, low_shown = rows_of[0]['label'], surplus
        else:
            low_label, low_shown = min(((r['label'], self.ledger_rows([r])['surplus']) for r in rows_of), key=lambda x: x[1])
        fxs = [r['fx'] for r in rows_of]
        return {
            'income': inc_r, 'income_total': sum(inc_r.values()),
            'spend': sp_r, 'spend_total': sum(sp_r.values()),
            'emis': em_r, 'emis_total': sum(em_r.values()), 'sip': round(sip), 'premium': round(prem),
            'plans': pl_r, 'to_pot': round(pot_in), 'from_pot': round(pot_draw), 'from_investments': 0,
            'surplus': surplus,
            'savings_rate': round(surplus / sum(inc_r.values()), 3) if sum(inc_r.values()) else None,
            'one_offs': {k: round(v) for k, v in tot('one_offs').items()},
            'maturities': {k: round(v) for k, v in tot('maturities').items()},
            'loans_closed': {k: round(v) for k, v in tot('closed').items()},
            'from_a_pool_to_cash': round(sum(r['pool_cash'] for r in rows_of)),
            'opening_cash': round(rows_of[0]['opening_cash']),
            'closing_cash': round(rows_of[-1]['closing_cash']),
            'below_floor': len(below), 'below_floor_months': [r['label'] for r in below],
            'lowest_month': low_label, 'lowest_surplus': low_shown,
            'cash_negative': next((r['label'] for r in rows_of if r['closing_cash'] < -0.5), None),
            'fx_avg': round(sum(fxs) / len(fxs), 2),
            'deflator': round(1 / (1 + INFL['UK']) ** (rows_of[-1]['y'] - L.first_year), 4),
        }

    def forecast(self, r: Run) -> list[dict]:
        years = []
        for y in range(self.L.first_year, self.L.last_year + 1):
            rows = [m for m in r.months if m['y'] == y]
            row = self.ledger_rows(rows)
            row['year'] = y
            row['span'] = f"{MONTHS[rows[0]['m'] - 1]}–{MONTHS[rows[-1]['m'] - 1]}"
            years.append(row)
        for row in years:
            lines = (row['income_total'] - row['spend_total'] - row['emis_total'] - row['sip'] - row['premium']
                     + sum(row['plans'].values()) - row['to_pot'] + row['from_pot'] + row['from_investments'])
            assert lines == row['surplus'], row['year']
        return years

    def month_rows(self, r: Run, y: int) -> list[dict]:
        out = []
        for m in [m for m in r.months if m['y'] == y]:
            row = self.ledger_rows([m])
            row['month'] = m['label']
            out.append(row)
        return out


# --- the blocks the stub reads ---------------------------------------------------------------------------------------
def whole(x):
    """A figure as JSON writes it: a whole number when it is one."""
    return int(x) if isinstance(x, float) and x.is_integer() else x


def js_round(x: float) -> int:
    """JavaScript's Math.round: half up, as the stub rounds."""
    return math.floor(x + 0.5)


def budget_surplus(L: Ledger, key: str) -> int:
    """A month's planned surplus as household-v5's own budget and the Budget page have it (scenes-v5's budget_close):
    each member's take-home from the budget's income, less each category's plan (its spend lines and the living
    costs, rounded), the EMIs (the budget's debt lines and each loan with a payment day no budget line pays) and the
    SIP. The ways' words about this month's budget use it; the projection's ledger counts every flow instead."""
    h, fx = L.h, L.fx0
    month = L.budget_months[key]
    cats: dict[str, float] = {}
    for line in month['lines']:
        if line['flow'] == 'spend':
            cats[line['category']] = cats.get(line['category'], 0.0) + line['amount']
    for item, amt in h['budget']['living_costs']['items'].items():
        cats[item] = cats.get(item, 0.0) + amt
    debt_lines = [x for x in month['lines'] if x['flow'] == 'debt']
    paid = {d for x in debt_lines for d in linked_ids(x.get('linked'))}
    loans = [d for d in L.debts if d.get('payment_day') and d.get('payment') and d['id'] not in paid]
    emis = js_round(sum(x['amount'] for x in debt_lines)
                    + sum(d['payment'] if d['ccy'] == 'GBP' else d['payment'] / fx for d in loans))
    sip = js_round(sum(a['sip'][0] / (fx if a['ccy'] == 'INR' else 1) for a in L.assets if a.get('sip')))
    return js_round(sum(month['income'].values())) - sum(js_round(v) for v in cats.values()) - emis - sip


def month_words(key: str) -> str:
    """'2041-07' as 'Jul 2041'."""
    return f'{MONTHS[int(key[5:7]) - 1]} {key[:4]}'


def home_charts(L: Ledger, r: Run, run_id: str, when: str) -> dict:
    """Home's two chart cards (MA-355): "Invested against owed" and "Where the growth comes from", on the base run's
    plan path (no market swings, future pounds)."""
    own0, prop0, owe0 = L.start_parts()
    inv0 = own0 - prop0
    ms = r.months
    months = [{'month': m['label'], 'invested': round(m['invested']), 'owed': round(m['owed'])} for m in ms]
    if inv0 >= owe0:
        crossing = None                       # invested is above owed already today, so there is nothing to cross
    else:
        k = next(i for i, m in enumerate(ms) if m['invested'] >= m['owed'])
        before = ms[k - 1] if k else None
        crossing = {'month': ms[k]['label'], 'invested': round(ms[k]['invested']), 'owed': round(ms[k]['owed']),
                    'month_before': {'month': before['label'] if before else 'Today',
                                     'invested': round(before['invested'] if before else inv0),
                                     'owed': round(before['owed'] if before else owe0)}}

    def saved(m):
        # what the month put in: the surplus into the pot and the named pots, the SIP and the premiums, with the plans
        # paid or received and the loans cleared; pension drawdown only moves money already counted, so it is left out
        pension = sum(a for key, a in m['income'].items() if key.endswith("'s pensions"))
        return (m['surplus'] - pension + m['pot_in'] - m['pot_draw'] + sum(m['one_offs'].values())
                + sum(m['closed'].values()) + m['sip'] + m['premium'])

    horizons = {}
    for h in (5, 10, 20, 30):
        e = L.idx(L.first_year + h, 12)
        total = ms[e]['invested']
        s = sum(saved(m) for m in ms[:e + 1])
        parts = lr_round({'held_today': inv0, 'saved_from_income': s, 'growth_and_interest': total - inv0 - s}, total)
        assert sum(parts.values()) == round(total), (h, parts)
        horizons[str(h)] = {'to': ms[e]['label'], 'invested': round(total), 'owed': round(ms[e]['owed']), **parts,
                            'growth_share': round((total - inv0 - s) / total, 3)}
    return {
        'about': "Home's two chart cards (MA-355): Invested against owed, and Where the growth comes from, on household-v5 (MA-380)",
        'invested_is': 'Everything owned except property: cash, deposits, policies, investments, pensions and what the UK pot has gained since today. Property is the homes and the flats, the one under construction included.',
        'owed_is': 'Every loan, each run off by its own rule: by its payment and rate, its planned payoff, or its pre-EMI schedule.',
        'run': run_id, 'when': when,
        'path': "the plan's path: the run with no market swings, in future pounds, every month's surplus into the UK pot",
        'today': {'label': L.h['clock'].get('today_label') or L.h['clock']['today'], 'invested': round(inv0), 'owed': round(owe0)},
        'months': months,
        'crossing': crossing,
        'horizons': horizons,
        'parts': {'held_today': 'what is invested today',
                  'saved_from_income': "each month's surplus into the UK pot, the SIP and the premiums, with the plans paid and received and the loans cleared from the pot",
                  'growth_and_interest': "markets, deposit, policy and pot interest, less the rupee's drift: what is left once the other two are taken from the total"},
    }


def milestones(L: Ledger, base: Run) -> list[dict]:
    """The records' own milestones, by day: deposits and policies maturing (a day's together), loans ending, the
    mortgage's fixed rate ending, and each member retiring (made up)."""
    out = {}
    for aid, (_mi, amt) in L.maturity.items():
        a = L.asset[aid]
        day = (a['growth'].get('to') or a.get('matures'))
        if day < L.h['clock']['today']:
            continue
        e = out.setdefault((day, 'mat'), {'when': day, 'names': [], 'ccy': set(), 'amount': 0.0})
        e['names'].append(a['name'])
        e['ccy'].add(a['ccy'])
        e['amount'] += amt
    rows = []
    for (day, _), e in sorted(out.items()):
        what = f"{e['names'][0]} matures" if len(e['names']) == 1 else f"{len(e['names'])} deposits and policies mature"
        row = {'when': day, 'what': what}
        if len(e['ccy']) == 1:
            ccy = e['ccy'].pop()
            row['amount'] = gbp(e['amount']) if ccy == 'GBP' else inr(e['amount'])
        rows.append(row)
    for x in L.debts:
        note = x.get('rate_note') or ''
        m = re.search(r'fixed to (\d{1,2}) ([A-Z][a-z]{2}) (\d{4})', note)
        if m:
            rows.append({'when': f'{m.group(3)}-{MONTHS.index(m.group(2)) + 1:02d}-{int(m.group(1)):02d}',
                         'what': f"{x['name'].split(' · ')[0]} fixed rate ends"})
    # a loan ends in the month its balance clears on the base run, freeing the payment it made the month before
    for spec in L.debt_spec:
        x = L.debt[spec['id']]
        name = spec['name']
        paid = [m['i'] for m in base.months if name in m['emis'] or name in m['closed']]
        if not float(x['balance']) or not paid or paid[-1] >= L.n - 1:
            continue
        last = base.months[paid[-1]]
        row = {'when': f"{last['y']}-{last['m']:02d}-{int(x.get('payment_day') or 1):02d}", 'what': f'{name} paid off'}
        before = spec['pay'][last['i'] - 1] if last['i'] else 0.0
        if before:
            row['frees'] = (gbp(before) if x['ccy'] == 'GBP' else inr(before)) + ' a month'
        rows.append(row)
    for mid, (y, mo) in RETIRE.items():
        if mid in L.members:
            rows.append({'when': f'{y}-{mo:02d}-01', 'what': f"{L.name[mid]} retires (made up)"})
    return sorted(rows, key=lambda r: (r['when'], r['what']))


def assumptions(L: Ledger) -> list[dict]:
    """The rates the run uses, one per growth class and the UK pot (MA-380, Q5 to Q9)."""
    pol = L.h['growth_policy']
    xirr = sorted({(L.rate_of(a), a['name']) for a in L.assets if a['growth']['method'] == 'xirr'}, reverse=True)
    val = sorted({(a['growth']['rate'], a['name']) for a in L.assets
                  if a['growth']['method'] == 'valuation_xirr' and a['growth'].get('rate') is not None}, reverse=True)
    named = lambda rows: ' (' + '; '.join(f'{n} at {pct(round(r, 4))}' for r, n in rows) + ')' if rows else ''
    xirr_words, val_words = named(xirr), named(val)
    return [
        {'id': 'fixed_maturity', 'name': 'Deposits and policies', 'rate': None, 'source': 'Contract',
         'why': 'Each is worth its value until it matures, then its maturity value (its value, when that is not known), which goes into the UK pot. Nothing grows in between.'},
        {'id': 'xirr_or_default', 'name': 'Shares and funds', 'rate': pol['default_rate'], 'source': 'History, else the default',
         'why': f"XIRR where the flows are dated{xirr_words}; every other share and fund grows at the default {pct(pol['default_rate'])} a year."},
        {'id': 'valuation_xirr', 'name': 'Pensions and NPS', 'rate': pol['default_rate'], 'source': 'Valuations, else the default',
         'why': f"XIRR over dated valuations where a record holds one{val_words}; a pension or NPS with no rate grows at the default {pct(pol['default_rate'])} a year."},
        {'id': 'valuation_cagr', 'name': 'Property', 'rate': pol['property_cagr'], 'source': 'Prior',
         'why': f"Every home and flat grows at {pct(pol['property_cagr'])} a year from today's value, the one under construction too."},
        {'id': 'none', 'name': 'Cash and savings', 'rate': 0.0, 'source': 'None',
         'why': "Cash, savings and deposits held stay as they are; each month's surplus goes into the UK pot instead."},
        {'id': 'pot', 'name': 'The UK pot', 'rate': pol['pot_simple_rate'], 'source': 'Its own projection',
         'why': f"{pct(pol['pot_simple_rate'])} a year simple interest, credited monthly on the principal at the end of the month before, never on interest. Its planned additions run to {month_words(L.pot_until)}; it keeps earning with no planned additions after, and every month's surplus goes in."},
    ]


def build_output(h: dict, paths: int = PATHS) -> dict:
    L = Ledger(h)
    E = Evening(L, paths)
    B = E.build()
    W = E.build2(B)
    who, day, yrs = E.who, E.day, E.yrs
    at, middle = E.at, E.middle
    fan0, fan1 = B['fan0'], B['fan1']
    school, sp = E.school, L.school_record
    opt = {o['id']: o for o in B['options']}
    first_label = L.label(0)
    fees_from, fees_to = month_words(school['start']), month_words(school['end'])
    fees_year = int(school['start'][:4])
    gap_months = [L.label(i) for i, _ in B['gap']]
    s0 = {r['year']: r for r in E.forecast(B['r0'])}
    s1 = {r['year']: r for r in E.forecast(B['r1'])}
    span = range(L.first_year + 1, L.first_year + 21)
    plan_now = budget_surplus(L, L.key(0))          # this month's planned surplus as its budget has it
    pot = B['pot']
    pot_months = E.fees_from
    pot_total = pot * pot_months
    before_fees = L.label(E.fees_from - 1)
    growth_pct = school['growth'] or 0.0
    school_words = f"{gbp(school['amount'])} a month from {fees_from} to {fees_to}" + (f", {pct(growth_pct)} a year" if growth_pct else '')
    stamp = lambda t: f'{who} · {day} {t} · in the chat'

    def effect(o):
        f = {r['year']: r for r in E.forecast(o['r'])}
        return {'surplus_by_year': {y: f[y]['surplus'] for y in span},
                'below_floor_months': sum(f[y]['below_floor'] for y in range(L.first_year, L.first_year + 21)),
                'middle_path': middle(o['fan']),
                'vs_plan_saved': {y: at(o['fan'], y) - at(fan1, y) for y in yrs}}

    def covered(o):
        return B['gap_total'] - round(sum(g for _, g in o['left']))

    # the household's plans as the stub reads them --------------------------------------------------------------
    recs = {p['id']: p for p in h['plans']}
    existing = [
        {'id': 'extension', 'what': recs['extension']['what'], 'effect': 'new_flow', 'type': 'spend',
         'member_id': recs['extension']['member_id'], 'category': 'Home', 'one_off': True,
         'start': recs['extension']['when'], 'amount': whole(float(recs['extension']['amount'])), 'ccy': recs['extension']['ccy'],
         'growth': None, 'funded_from': None, 'source_text': f"A {gbp(recs['extension']['amount'])} extension next June",
         'status': 'active', 'version': 1, 'created': 'Sun 29 Nov 20:09'},
        {'id': 'bonus', 'what': recs['bonus']['what'], 'effect': 'new_flow', 'type': 'income',
         'member_id': recs['bonus']['member_id'], 'category': 'Income', 'recurring': 'yearly',
         'start': recs['bonus']['when'], 'end': recs['bonus']['until'], 'amount': whole(float(recs['bonus']['amount'])),
         'ccy': recs['bonus']['ccy'], 'growth': {'kind': 'fixed', 'pct': growth_of(recs['bonus'].get('growth_note'))},
         'source_text': f"Add {L.name[recs['bonus']['member_id']]}'s bonus to the plan: {gbp(recs['bonus']['amount'])} every March from {recs['bonus']['when'][:4]} to {recs['bonus']['until'][:4]}",
         'status': 'active', 'version': 2, 'created': 'Sun 29 Nov 20:15',
         'corrected': f"Mon 30 Nov 10:44, growth none → {pct(growth_of(recs['bonus'].get('growth_note')) or 0)} a year"},
        {'id': 'car2', 'what': recs['car2']['what'], 'effect': 'new_flow', 'type': 'spend',
         'member_id': recs['car2']['member_id'], 'category': 'Transport', 'one_off': True, 'start': recs['car2']['when'],
         'amount': whole(float(recs['car2']['amount'])), 'ccy': recs['car2']['ccy'], 'growth': None, 'funded_from': None,
         'source_text': f"New car around {month_words(recs['car2']['when'])}, {gbp(recs['car2']['amount'])}",
         'status': 'active', 'version': 1, 'created': 'Sun 29 Nov 20:12'},
    ]
    schooling = {'id': sp['id'], 'what': sp['what'], 'effect': 'new_flow', 'type': 'spend', 'member_id': sp['member_id'],
                 'for_member': None, 'dependant': sp.get('dependant'),
                 'for_note': f"{next(d['name'] for d in h['dependants'] if d['id'] == sp.get('dependant'))} (a dependant, not a member)",
                 'category': 'Education', 'recurring': 'monthly', 'start': sp['when'], 'end': sp['until'],
                 'amount': whole(float(sp['amount'])), 'ccy': sp['ccy'],
                 'growth': {'kind': 'prior', 'key': 'UK school fees', 'pct': growth_pct} if growth_pct else None,
                 'funded_from': None, 'source_text': sp.get('source_text'), 'status': 'active', 'version': 1}
    salary_step = {'id': 'salary_step', 'what': f"{who}'s salary steps up", 'effect': 'change_flow', 'type': 'income',
                   'member_id': E.admin, 'category': 'Income', 'start': '2028-09', 'amount': 5500, 'ccy': 'GBP',
                   'target_ref': {'commitment': f'Salary · {who}', 'how': 'set to'},
                   'growth': {'kind': 'member', 'pct': SALARY_GROWTH, 'note': 'their own growth, from the next April'},
                   'source_text': 'my salary goes to £5,500 a month from Sep 2028', 'status': 'active', 'version': 1}
    hdfc_close = {'id': 'hdfc_close', 'what': 'Close the HDFC home loan', 'effect': 'record_event', 'type': 'spend',
                  'member_id': E.admin, 'category': 'Debt', 'start': E.fd_when, 'one_off_event': True, 'ccy': 'INR',
                  'target_ref': {'record': E.hdfc['name'], 'how': 'prepay the balance'},
                  'funded_from': f"{L.asset['sbi_fd']['name']}, at maturity",
                  'source_text': 'close my HDFC loan with the SBI FD when it matures', 'status': 'active', 'version': 1}
    plan_items = []
    for pid in ('extension', 'bonus', 'car2'):
        p = recs[pid]
        item = {'id': pid, 'what': p['what'], 'ccy': p['ccy'],
                'amount': whole(float(p['amount']) * (-1 if p['type'] == 'spend' else 1)), 'when': p['when'],
                'repeat': p['repeat']}
        if p.get('until'):
            item['until'] = p['until']
        plan_items.append(item)

    # the floor's ways ---------------------------------------------------------------------------------------------------
    trims = B['trims']
    trim_words = [f"{t['category']} {gbp(t['was'])} → {gbp(t['to'])} a month, {fees_from} to {fees_to} (today's money)"
                  for t in trims]
    trim_years = sorted({m['y'] for m in opt['trim']['r'].months if m['pot_draw'] > 0.5})
    isa_years = sorted({m['y'] for m in opt['isa']['r'].months if m['pot_draw'] > 0.5})
    years_words = lambda ys: f'{ys[0]} to {ys[-1]}' if len(ys) > 1 else (str(ys[0]) if ys else 'no year')
    left_words = lambda o: ('It covers the whole gap.' if not o['left'] else
                            f"It covers {gbp(covered(o))} of the {gbp(B['gap_total'])} gap; {len(o['left'])} months stay under the floor.")
    rearrange = {
        'gap_total': B['gap_total'], 'gap_by_year': {y: round(v) for y, v in B['gap_by_year'].items()},
        'first': gap_months[0] if gap_months else None, 'last': gap_months[-1] if gap_months else None,
        'months': len(gap_months),
        'options': [
            {'id': 'pot', 'rank': 1, 'title': 'Start a school fees pot this month', 'levers': ['draw from a named pool'],
             'touches_this_month': True,
             'changes': [f"{first_label} to {before_fees}: £{pot:,} a month into a School fees pot, this month's budget included (planned surplus {gbp(plan_now)} → {gbp(plan_now - pot)}); {gbp(pot_total)} in all",
                         f"From {fees_from}: the pot tops the surplus up to your {gbp(FLOOR)} floor when the fees push it below"
                         + ('' if not opt['pot']['left'] else ', until it runs out')],
             'why': (("It saves the least that covers the gap from today's budget, before the fees start, without taking a month under the floor. "
                      if B['pot_covers'] else
                      "It saves the most today's budget can spare before the fees start without taking a month under the floor. ")
                     + left_words(opt['pot'])),
             'effect': effect(opt['pot']), 'drawn': opt['pot']['drawn'], 'covers': not opt['pot']['left']},
            {'id': 'trim', 'rank': 2, 'title': f'Spend less on eating out, travel and subscriptions from {fees_from}',
             'levers': ['trim a category from a date', 'draw from a named pool'], 'touches_this_month': False,
             'changes': trim_words + [f"Balanced (ISA) covers what the trims do not: {gbp(opt['trim']['drawn'])}, {years_words(trim_years)}"
                                      + ('' if not opt['trim']['left'] else ', until it runs out')],
             'why': (f"{gbp(sum(t['was'] - t['to'] for t in trims))} a month less to spend, in today's money, while the fees run, and Balanced for the rest. "
                     + left_words(opt['trim'])),
             'effect': effect(opt['trim']), 'drawn': opt['trim']['drawn'], 'covers': not opt['trim']['left']},
            {'id': 'isa', 'rank': 3, 'title': 'Take the gap from Balanced (ISA)', 'levers': ['draw from a named pool'],
             'touches_this_month': False,
             'changes': [f"Balanced (ISA) pays {gbp(opt['isa']['drawn'])} over {years_words(isa_years)}"
                         + ('' if not opt['isa']['left'] else ', until it runs out')],
             'why': "Nothing you spend changes; the investments you would have kept pay for it. " + left_words(opt['isa']),
             'effect': effect(opt['isa']), 'drawn': opt['isa']['drawn'], 'covers': not opt['isa']['left']},
        ],
        'more': [
            {'title': f"Start the fees in Jan {B['move_to']} instead" if B['move_to'] else 'Start the fees later',
             'lever': 'move a plan\'s start',
             'note': ("Covers it, but only if the start date can move; school dates usually can't." if B['move_to']
                      else 'No later January keeps every month at the floor.')},
            {'title': f"Pause the Parag Parikh SIP ({inr(L.asset['ppfas']['sip'][0])} a month) from {fees_from}",
             'lever': 'pause or reduce a SIP',
             'note': f"Covers {gbp(B['gap_total'] - B['sip_gap'])} of {gbp(B['gap_total'])}; not enough on its own."},
        ],
        'applied': 'pot',
    }

    # the wedding --------------------------------------------------------------------------------------------------------
    wed = W['wedding']
    rw, fnw, short, window = W['rw'], W['fnw'], W['short'], W['window']
    r1w, fn1, drawn1 = W['w1']
    r2w, fn2, move_to = W['w2']
    r3w, fn3, drawn3 = W['w3']
    r7 = W['runs']['R7']
    paid = lambda drawn: ', '.join(f'{gbp(a)} in {l}' for l, a in drawn)
    ways = []
    if W['ok']['isa']:
        ways.append({'id': 'isa', 'title': 'Take it from Balanced (ISA) when the pot runs short',
                     'changes': [f'Balanced (ISA) pays {gbp(a)} in {l}' for l, a in drawn1],
                     'why': 'Nothing you spend or plan moves; the investments you would have kept pay for the wedding.',
                     'middle_path': middle(fn1), 'drawn': sum(a for _, a in drawn1)})
    if W['ok']['move'] and move_to:
        k = move_to[0]
        ways.append({'id': 'move', 'title': f'Move the home extension to {L.label(k)}',
                     'changes': [f"Home extension: {month_words(recs['extension']['when'])} → {L.label(k)}, still {gbp(recs['extension']['amount'])}"],
                     'why': 'Only if the extension can wait; the pot then covers both from the budget.',
                     'middle_path': middle(fn2)})
    if W['ok']['pot']:
        ways.append({'id': 'pot', 'title': f"Pause the School fees pot until {month_words(recs['extension']['when'])}, and take the rest from Balanced",
                     'changes': [f"School fees pot: £0 a month {first_label} to {month_words(recs['extension']['when'])} (this month's budget included), then £{pot:,} to {before_fees}",
                                 'Balanced (ISA) pays ' + paid(drawn3)],
                     'why': 'The pot lends the wedding its first months.', 'middle_path': middle(fn3),
                     'drawn': sum(a for _, a in drawn3)})
    for rank, w in enumerate(ways, 1):
        w['rank'] = rank
    negative = [(m['label'], round(m['closing_cash'])) for m in rw.months[:window] if m['closing_cash'] < -0.5]
    back = None
    if short:
        k = next(m['i'] for m in rw.months if m['label'] == short[0])
        back = next((m['label'] for m in rw.months[k:window] if m['closing_cash'] >= -0.5), None)
    first_way = ways[0] if ways else None
    wedding = {
        'when': f'{day} 21:15',
        'plan': {'id': wed['id'], 'what': wed['what'], 'effect': 'new_flow', 'type': 'spend', 'member_id': E.admin,
                 'category': 'Family', 'one_off': True, 'start': wed['start'], 'amount': 20000, 'ccy': 'GBP',
                 'growth': None, 'funded_from': None,
                 'source_text': f"£20,000 for my sister's wedding in {month_words(wed['start'])}", 'status': 'active',
                 'version': 1},
        'saved': '21:16', 'middle_path_before': r7['middle_path'], 'middle_path_after': middle(fnw), 'fan': fnw,
        'cash_short': list(short) if short else None, 'cash_back_above_zero': back, 'negative_months': negative,
        'judged_before': L.label(window) if window < L.n else None,
        'options': ways,
        'applied': {'when': '21:17', 'option': first_way['id'] if first_way else None,
                    'audit': (f"Plan item added · Balanced (ISA) pays the wedding's shortfall, {paid(drawn1)} · {stamp('21:17')} · Undo"
                              if first_way and first_way['id'] == 'isa' else None)},
        'undone': {'when': '21:18', 'audit': f"Undone · Balanced (ISA) paying the wedding's shortfall · {stamp('21:18')}",
                   'state': 'the wedding stays saved; the pot is flagged again'},
    }

    # the later plans ----------------------------------------------------------------------------------------------------
    r4 = B['r4']
    k_close = L.at(E.fd_when)
    paid_inr = -r4.months[k_close]['closed'][E.hdfc['name']] * r4.months[k_close]['fx']
    hdfc_after = [m for m in B['r3'].months[k_close + 1:] if E.hdfc['name'] in m['emis']]
    later = {
        'salary_step': {'middle_path_before': middle(opt['pot']['fan']), 'middle_path_after': middle(B['fan3']),
                        'member_id': E.admin, 'take_home_aug_2028': round(B['r1'].months[L.idx(2028, 8)]['income'][who]),
                        'set_to': 5500},
        'hdfc_close': {'balance_mar_2029_inr': round(paid_inr), 'fd_inr': whole(E.fd_inr),
                       'middle_path_before': middle(B['fan3']), 'middle_path_after': middle(B['fan4']),
                       'left_over_inr': round(E.fd_inr - paid_inr), 'frees_inr_a_month': round(float(E.hdfc['payment'])),
                       'emis_saved': len(hdfc_after)},
    }

    low = min(B['r1'].months[:240], key=lambda m: m['surplus'])
    end_amount = -L.plan_amount(school, E.fees_to)
    out = {
        'schema': 'future-plans-v5',
        'about': ("The Projection's and the Plans scenes' figures on household-v5 (MA-380): the made-up household run forward month "
                  f"by month from {first_label} by make_future_plans_v5.py, each record by its own growth method. A design aid, "
                  'not the product\'s engine (MA-219). Every figure and every person is made up.'),
        'settings': {
            'floor_gbp_month': FLOOR, 'floor_note': f"{who}'s floor: the monthly surplus {who} keeps (made up)",
            'surplus_rule': "Into the UK pot: cash stays flat, and each month's surplus goes into the UK pot at 3% a year simple interest (MA-380)",
            'inflation_keys': dict(INFL),
            'categories': [dict(c, plan_today=whole(c['plan_today'])) for c in L.categories],
            'horizon_default_years': 20, 'horizon_choices': [5, 10, 20, 30], 'cash_rate': L.pot_rate,
            'salary_growth': SALARY_GROWTH, 'rent_growth': RENT_GROWTH, 'pension_draw': PENSION_DRAW,
            'retire': {mid: f'{y}-{mo:02d}' for mid, (y, mo) in RETIRE.items() if mid in L.members},
            'retirement': ' and '.join(f'{L.name[mid]} retires in {MONTHS[mo - 1]} {y}' for mid, (y, mo) in RETIRE.items() if mid in L.members)
                          + ' (made up); a pension pays 4% of its pot a year from then; in retirement the UK pot pays any gap',
            'floor_while': f'anyone in the household earns a salary (to {L.label(L.last_salary - 1)}); in retirement only the pot running out is flagged',
            'fx_drift': "₹ per £ drifts each year by the gap between India's and the UK's inflation",
            'plans_counted': [p['id'] for p in L.base_plans],
            'plans_left_out': L.left_out,
        },
        'clock': {'day': L.h['clock']['today'], 'day_label': day, 'evening': f'{EVENING[0]} to {EVENING[1]}',
                  'why': f"the evening of {day}, after the day's records and check-ins; one evening, so every frame shares one clock",
                  'net_worth_today': L.start_net(), 'fx': L.fx0,
                  'base_run': f'base, {day} 09:00: the records as household-v5 holds them at the clock, with the household\'s plans'},
        'base': {'when': f'{day} 09:00', 'after': 'the records as household-v5 holds them at the clock, before the first record (09:41)',
                 'start': L.start_net(), 'fan': fan0},
        'assumptions': assumptions(L),
        'plan_items': plan_items,
        'milestones': milestones(L, B['r0']),
        'plans': {'existing': existing, 'schooling': schooling, 'salary_step': salary_step, 'hdfc_close': hdfc_close},
        'conversation': [
            {'t': '20:41', 'who': who, 'says': sp.get('source_text')},
            {'t': '20:41', 'who': 'MyPaisa', 'asks': [
                {'slot': 'until when', 'q': 'Until when?', 'chips': [fees_to, 'For 10 years', 'No end date'], 'answer': fees_to},
                {'slot': 'how it grows', 'q': 'How do the fees grow?',
                 'chips': [f'{pct(growth_pct)} a year, UK school fees', 'No growth', 'Another rate'], 'answer': f'{pct(growth_pct)} a year, UK school fees'},
                {'slot': 'paid from where', 'q': 'Paid from where?', 'chips': ['The monthly budget', 'A pool you name'], 'answer': 'The monthly budget'},
            ], 'known': {'amount': f"{gbp(school['amount'])} a month", 'from': fees_from,
                         'whose': f"the household's, paid by {who}'s budget", 'for': schooling['for_note'], 'category': 'Education, new'}},
            {'t': '20:42', 'who': 'MyPaisa', 'card': 'impact'},
            {'t': '20:43', 'who': who, 'taps': 'Confirm',
             'audit': f"Plan item added · {sp['what']}, {school_words} · {stamp('20:43')} · {yrs[-1]} middle path {gbp(at(fan1, yrs[-1]) - at(fan0, yrs[-1]))}"},
            {'t': '20:43', 'who': 'MyPaisa', 'card': 'rearrange'},
            {'t': '20:46', 'who': who, 'taps': 'Confirm option 1', 'audit': [
                f"Plan item added · School fees pot, £{pot:,} a month from {first_label} to {before_fees}, drawn from {fees_from} · {stamp('20:46')} · Undo",
                f"{MONTH_NAMES[L.start[1] - 1]}'s budget changed · School fees pot £{pot:,} added; planned surplus {gbp(plan_now)} → {gbp(plan_now - pot)} · {stamp('20:46')} · Undo"]},
            {'t': '20:52', 'who': who, 'says': salary_step['source_text']},
            {'t': '20:58', 'who': who, 'says': hdfc_close['source_text']},
        ],
        'runs': {
            'R1': {'when': f'{day} 20:43', 'after': f"{sp['what']} saved", 'plans': [p['id'] for p in B['S1']], 'fan': fan1},
            'R2': {'when': f'{day} 20:46', 'after': 'the school fees pot applied'},
        },
        'impact': {
            'plan': sp['id'], 'middle_path_before': middle(fan0), 'middle_path_after': middle(fan1),
            'change': {y: at(fan1, y) - at(fan0, y) for y in yrs},
            'surplus_by_year_before': {y: s0[y]['surplus'] for y in span},
            'surplus_by_year_after': {y: s1[y]['surplus'] for y in span},
            'below_floor_months': len(gap_months), 'first_below_floor': gap_months[0] if gap_months else None,
            'last_below_floor': gap_months[-1] if gap_months else None,
            'lowest_month': low['label'], 'lowest_surplus': E.ledger_rows([low])['surplus'],
            'cash_negative': next((m['label'] for m in B['r1'].months if m['closing_cash'] < -0.5), None),
            'cash_lowest': round(min(m['closing_cash'] for m in B['r1'].months)),
            'new_milestones': [{'when': school['start'], 'what': f"{sp['what']} starts", 'amount': f"{gbp(school['amount'])} a month"},
                               {'when': school['end'], 'what': f"{sp['what']} ends", 'frees': f'{gbp(end_amount)} a month'}],
        },
        'rearrange': rearrange,
        'forecast': {
            'R1': {'years': E.forecast(B['r1']), f'months_{fees_year}': E.month_rows(B['r1'], fees_year)},
            'R2': {'years': E.forecast(opt['pot']['r']), f'months_{fees_year}': E.month_rows(opt['pot']['r'], fees_year),
                   f'months_{L.first_year}': E.month_rows(opt['pot']['r'], L.first_year)},
            'W': {'years': E.forecast(rw), f'months_{L.first_year + 1}': E.month_rows(rw, L.first_year + 1)},
        },
        'later': later,
        'evening2': {'wedding': wedding},
        'home_charts': home_charts(L, B['r0'], 'base', f'{day} 09:00'),
    }
    return out


MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
               'November', 'December']
MAX_BYTES = 250 * 1024


def render(out: dict) -> bytes:
    """The file as written: compact JSON (so it fits its 250 KB), one final newline. It fails closed on a string or
    key with five or more digits in a row, a run of nine digits anywhere, or a file over 250 KB."""
    text = json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n'
    bad = []

    def walk(x, path):
        if isinstance(x, dict):
            for k, v in x.items():
                if re.search(r'\d{5}', str(k)):
                    bad.append(f'key {path}.{k}')
                walk(v, f'{path}.{k}')
        elif isinstance(x, list):
            for j, v in enumerate(x):
                walk(v, f'{path}[{j}]')
        elif isinstance(x, str) and re.search(r'\d{5}', x):
            bad.append(f'string at {path}')
        elif isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
            bad.append(f'not a number at {path}')
    walk(json.loads(text), '$')
    if re.search(r'\d{9}', text):
        bad.append('a run of nine digits')
    data = text.encode('utf-8')
    if len(data) > MAX_BYTES:
        bad.append(f'{len(data)} bytes, over {MAX_BYTES}')
    if bad:
        raise SystemExit('future-plans-v5 refused: ' + '; '.join(bad[:10]))
    return data


def main(argv: list[str]) -> int:
    h = json.loads(SOURCE.read_text(encoding='utf-8'))
    sys.stdout.buffer.write(render(build_output(h)))
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))

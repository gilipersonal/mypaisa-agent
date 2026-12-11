"""The household-v5 figure set's schema check and the owner's local overlay adapter (MA-378).

Commands (stdlib only, run with python3 -I):
  check <file>          the schema check: every block and key the HouseholdV5 type names, and nothing else; the totals
                        recomputed from the records; every owners list sums to 100; every owner, member_id, paid_from
                        and joint holder a member; every linked, dependant, plan and schedule id a record that exists;
                        and each record's own dated flows (MA-110), as the seed reads them
                        (backend/src/mypaisa_agent/seed/plan.py): [date, amount], [date, amount, units] or
                        {date, amount, units}, where units may be left out or null in either form and null means not
                        given (a contribution or a withdrawal, not a buy or a sell); the date a day, YYYY-MM-DD, never
                        after the record's figure date (valued; else matures, once past; else growth.to for an xirr
                        record; else the clock's today); the amount a number other than zero with at most two decimal
                        places; units, when given, more than zero. clock.today must itself be a day, or every dated
                        check would be skipped: it is a fault. NaN and Infinity are not JSON numbers and are refused.
                        Exit 0 when it holds, 1 with each fault listed, 2 when the file cannot be read or parsed (NaN
                        or Infinity included).
  overlay <real> <out>  turns the owner's real household file into the local overlay: renames and drops the keys the
                        MA-378 contract names, refuses any other key the schema does not name (exit 1, the key paths
                        printed to this terminal only), and writes only to a path `git check-ignore` passes (exit 2
                        otherwise, before anything is read or written).

A design aid, not the product's engine. The schema mirrors the HouseholdV5 type in MA-378's contract; a change to one is a
change to the other.
"""
from __future__ import annotations

import json
import math
import re
import subprocess
import sys
from datetime import date
from decimal import Decimal
from pathlib import Path

# --- The schema ------------------------------------------------------------------------------------------------------
# A spec is: 'str' | 'num' | 'bool' | ('null', spec) | ('list', spec) | ('map', spec) | ('tuple', [spec, ...])
#          | ('enum', [values]) | ('obj', {key: (spec, required)}) | ('flow',)

GROWTH_METHODS = ['fixed_maturity', 'xirr', 'default', 'valuation_xirr', 'valuation_cagr', 'none']
ASSET_KINDS_V5 = ['cash', 'savings_account', 'share', 'fixed_deposit', 'endowment', 'mutual_fund', 'property',
                  'workplace_pension', 'mis', 'kvp', 'nps', 'ulip', 'property_under_construction', 'rent_deposit',
                  'oeic', 'etf', 'commodity_etc', 'fixed_saver', 'sipp', 'ppf']
DEBT_KINDS_V5 = ['home_loan', 'car_loan', 'personal_loan', 'bnpl', 'mortgage', 'credit_card']
CURRENCIES = ['GBP', 'INR']
POLICY_CLASSES = ['fixed_maturity', 'xirr_or_default', 'valuation_xirr', 'valuation_cagr', 'none']


def obj(required: dict | None = None, optional: dict | None = None) -> tuple:
    fields = {k: (v, True) for k, v in (required or {}).items()}
    fields.update({k: (v, False) for k, v in (optional or {}).items()})
    return ('obj', fields)


NUM, STR, BOOL = 'num', 'str', 'bool'
NSTR, NNUM = ('null', STR), ('null', NUM)
STRS = ('list', STR)
FLOWS = ('list', ('tuple', [STR, NUM]))
# One dated flow of a record's own (MA-110, Arun's answer of 11 Dec 2026: "mainly I will give date and amount.. units
# are not mandatory"): [date, amount], [date, amount, units] or {"date", "amount", "units"?}; units null, in either form,
# is units not given. The date is YYYY-MM-DD, not after the record's figure date, and the amount is in the record's
# currency with at most two decimal places, positive for money put in (a pay-in: a contribution, or a buy with units)
# and negative for money taken out (a pay-out: a withdrawal, or a sell with units); never zero. Units, when given, are
# more than zero. The seed (backend/src/mypaisa_agent/seed/plan.py) reads the same shape and refuses the same.
FLOW = ('flow',)
FLOW_KEYS = {'date', 'amount', 'units'}
ISO_DAY = re.compile(r'^\d{4}-\d{2}-\d{2}$')
SHARE = ('tuple', [STR, NUM])
OWN = obj({'own': NUM, 'owe': NUM, 'net': NUM})

GROWTH = obj({'method': ('enum', GROWTH_METHODS), 'rate': NNUM}, {
    'from': NSTR, 'to': NSTR, 'note': STR, 'flows': ('list', FLOW),
    'value_until_maturity': NUM, 'at_maturity': NNUM, 'contract_rate': NNUM,
    'maturity_irr': obj({'rate': NUM, 'cashflows': FLOWS}, {'flows': STRS, 'note': STR}),
    'valuations': NUM, 'cashflows': FLOWS,
    'observed_cagr': obj({'rate': NUM, 'from': STR, 'to': STR, 'start_value': NUM},
                         {'alternative_rate': NUM, 'flows': STRS, 'note': STR}),
    'payments_xirr': obj({'rate': NUM, 'from': STR, 'to': STR, 'cashflows': FLOWS}, {'flows': STRS, 'note': STR}),
})

ASSET = obj({'id': STR, 'kind': ('enum', ASSET_KINDS_V5), 'name': STR, 'country': ('enum', ['UK', 'IN']),
             'ccy': ('enum', CURRENCIES), 'owners': ('list', SHARE), 'value': NUM, 'liquidity': STR}, {
    # StubAsset as household.ts has it
    'bought': ('tuple', [STR, NUM]), 'opened': STR, 'principal': NUM, 'units': NUM, 'nav': NUM, 'price': NUM,
    'sip': ('tuple', [NUM, NUM]), 'invested': NUM, 'xirr': NNUM, 'xirr_note': STR, 'premium_year': NUM,
    'premium_due': STR, 'credited': STR, 'rent_month': NUM, 'value_note': STR, 'on_maturity': STR, 'compounding': STR,
    'account': STR, 'valued': STR, 'valued_was': STR, 'valuation_due': STR, 'rate': NUM, 'matures': STR,
    'at_maturity': NUM, 'sum_assured': NUM, 'unlocks_at': NUM,
    # what household-v5 adds
    'joint_holders': STRS, 'stale': BOOL, 'estimate': BOOL, 'estimate_basis': STR, 'growth': GROWTH,
    'earlier_values': ('list', obj({'value': NUM, 'as_of': NSTR}, {'what': STR})),
    'avg_cost': NUM, 'cost_total': NUM, 'owner_estimate': NUM, 'premium_years': NUM, 'monthly_payout': NUM,
    'rate_implied_by_maturity': NUM, 'at_completion': NUM, 'premium_frequency': STR, 'premiums_until': STR,
    'payout_text': STR, 'expected_possession': STR,
    'area_sqft': obj({}, {'rera_carpet': NUM, 'super_built_up': NUM}),
})

DEBT = obj({'id': STR, 'kind': ('enum', DEBT_KINDS_V5), 'name': STR, 'country': ('enum', ['UK', 'IN']),
            'ccy': ('enum', CURRENCIES), 'owners': ('list', SHARE), 'balance': NUM, 'autopay': BOOL}, {
    'principal': NUM, 'term_months': NUM, 'first_payment': STR, 'payment_day': NUM, 'payments_made': NUM,
    'overpaid': ('list', ('tuple', [STR, NUM, STR])), 'linked': STR, 'payment': NUM, 'rate': NUM, 'rate_note': STR,
    'ends': STR,
    'statement': obj({'balance': NUM, 'due': STR, 'paid': STR}, {'date': STR, 'minimum': NUM}),
    'next_statement': obj({'date': STR, 'due': STR}),
    'paid_from': STR, 'estimate': BOOL, 'estimate_basis': STR, 'planned_payoff': STR, 'sanctioned': NUM,
    'sanction_after_top_up': NUM,
    'pre_emi_schedule': ('list', obj({'stage': STR, 'year': NUM, 'payment': NUM})),
    'payment_change': obj({'from': STR, 'amount': NUM}), 'value_note': STR,
})

MEMBER = obj({'id': STR, 'name': STR, 'role': STR, 'admin': BOOL},
             {'access': ('enum', ['admin', 'standard']), 'called': STR, 'salary_net_month_gbp': ('map', NUM)})
DEPENDANT = obj({'id': STR, 'name': STR, 'relation': STR, 'of': STRS, 'plans': STRS}, {'school_year': STR})
INCOME = obj({'id': STR, 'what': STR, 'member_id': STR, 'ccy': ('enum', CURRENCIES), 'amount': NUM,
              'every': ('enum', ['month', 'quarter', 'year'])},
             {'until': STR, 'linked': STR, 'joint_holders': STRS})
PLAN = obj({'id': STR, 'what': STR, 'member_id': STR,
            'type': ('enum', ['spend', 'income', 'change_flow', 'loan_draw', 'event']),
            'ccy': ('enum', CURRENCIES), 'amount': NNUM, 'when': NSTR,
            'repeat': ('null', ('enum', ['monthly', 'termly', 'yearly']))}, {
    'amount_known': BOOL, 'undated': BOOL, 'until': STR,
    'terms': ('list', obj({'when': STR, 'amount': NUM}, {'growth_steps': NUM})),
    'breakdown': ('map', NUM), 'breakdown_sum': NUM, 'dependant': STR, 'linked': STR, 'amount_if_applied': NUM,
    'alternative_per_term': NUM, 'growth_note': STR, 'source_text': STR,
})
BUDGET_LINE = obj({'id': STR, 'month': STR, 'member_id': STR, 'label': STR, 'category': STR,
                   'flow': ('enum', ['spend', 'debt', 'saving']), 'ccy': ('enum', CURRENCIES), 'amount': NUM},
                  {'linked': STR})
MEMBER_MONTH = obj({'income': NUM, 'spend': NUM, 'debt': NUM, 'saving': NUM, 'left': NUM})
BUDGET = obj({'ccy': ('enum', CURRENCIES), 'what': STR, 'steady_month': STR,
              'months': ('list', obj({'month': STR, 'label': STR, 'income': ('map', NUM),
                                      'lines': ('list', BUDGET_LINE), 'household_left': NUM,
                                      'totals': ('map', MEMBER_MONTH)})),
              'living_costs': obj({'items': ('map', NUM), 'stated_total': NUM, 'sum_of_items': NUM}, {'note': STR})},
             {'steady_why': STR, 'months_before_today_skipped': STRS})
PAYMENT_SCHEDULE = obj({'property': STR, 'ccy': ('enum', CURRENCIES),
                        'stages': ('list', obj({'stage': STR, 'pct': NUM, 'amount': NUM, 'year': NUM}, {
                            'tds': NUM, 'stamp_duty': NUM, 'registration': NUM, 'reg_fees': NUM,
                            'reg_fees_others': NUM, 'pre_emi': NUM})),
                        'figures': ('map', NUM)}, {'notes': ('map', STR)})
POT_PROJECTION = obj({
    'what': STR,
    'start': obj({'month': STR, 'pot_inr': NUM, 'pot_gbp': NUM}),
    'growth': obj({'method': ('enum', ['simple_interest']), 'annual': NUM, 'crediting': STR}),
    'monthly_additions': ('list', obj({'from': STR, 'to': STR, 'gbp': NUM}, {'note': STR, 'ref': STR})),
    'months': ('list', obj({'month': STR, 'principal_inr': NUM, 'interest_to_date_inr': NUM, 'pot_inr': NUM})),
    'years': ('list', obj({'year': NUM, 'principal_inr': NUM, 'interest_inr': NUM, 'pot_inr': NUM, 'pot_gbp': NUM})),
})
GROWTH_POLICY = obj({'default_rate': NUM, 'property_cagr': NUM, 'pot_simple_rate': NUM,
                     'classes': obj({c: STRS for c in POLICY_CLASSES})}, {'note': STR})
TOTALS = obj({'by_member': ('map', obj({'GBP': OWN, 'INR': OWN})), 'by_ccy': obj({'GBP': OWN, 'INR': OWN}),
              'counted_ids': STRS, 'stale_ids': STRS})
HOUSEHOLD_V5 = obj({
    'schema': ('enum', ['household-v5']), 'about': STR,
    'clock': obj({'today': STR}, {'today_label': STR, 'prices_as_of': STR, 'prices_label': STR}),
    'fx': obj({'as_of': STR, 'source': STR,
               'rates': obj({'GBPINR': NUM}, {'USDINR': NUM, 'GBPUSD': NUM, 'USDPLN': NUM, 'GBPEUR': NUM})}),
    'members': ('list', MEMBER), 'dependants': ('list', DEPENDANT), 'assets': ('list', ASSET),
    'debts': ('list', DEBT), 'income': ('list', INCOME), 'budget': BUDGET,
    'payment_schedules': ('map', PAYMENT_SCHEDULE), 'plans': ('list', PLAN), 'pot_projection': POT_PROJECTION,
    'growth_policy': GROWTH_POLICY, 'totals': TOTALS,
})

# --- The schema check ------------------------------------------------------------------------------------------------


def _is_num(v) -> bool:
    """A finite number, never a bool: a NaN or an infinity is no figure (MA-110 R1-a3)."""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return False
    return not isinstance(v, float) or math.isfinite(v)


def _cents(v) -> bool:
    """A number with at most two decimal places, as written: a float's shortest text is what the file held, so 1.005
    is refused and 1.10 (read as 1.1) is not. The seed refuses money with more, never rounds it."""
    return _is_num(v) and Decimal(str(v)).as_tuple().exponent >= -2


def flow_parts(value):
    """A flow's (date, amount, units), units None when not given; None when it is neither form."""
    if isinstance(value, list) and len(value) in (2, 3):
        return value[0], value[1], value[2] if len(value) == 3 else None
    if isinstance(value, dict) and {'date', 'amount'} <= set(value) <= FLOW_KEYS:
        return value['date'], value['amount'], value.get('units')
    return None


def is_day(text) -> bool:
    """A calendar day written YYYY-MM-DD."""
    if not isinstance(text, str) or not ISO_DAY.match(text):
        return False
    try:
        date.fromisoformat(text)
    except ValueError:
        return False
    return True


def figure_day(asset: dict, today: str) -> tuple[str, str]:
    """The day of the record's figure and the key it comes from, as the seed works it out (plan.py's F): `valued`;
    else `matures`, once it is past (a matured deposit or policy); else `growth.to` of an xirr record; else the clock's
    today. A day that is not YYYY-MM-DD comes back as it is, for the caller to refuse."""
    growth = asset.get('growth') or {}
    if 'valued' in asset:
        return asset['valued'], 'valued'
    matures = asset.get('matures')
    if matures is not None and (not is_day(matures) or matures <= today):
        return matures, 'matures'
    if growth.get('method') == 'xirr' and growth.get('to') is not None:
        return growth['to'], 'growth.to'
    return today, 'clock.today'


def flow_faults(value, path: str) -> list[str]:
    """Each fault in one flow, by its path; never its value."""
    parts = flow_parts(value)
    if parts is None:
        return [f'{path}: expected [date, amount], [date, amount, units] or {{date, amount, units}}']
    day, amt, units = parts
    errors = []
    if not is_day(day):
        errors.append(f'{path}: its date is not a day, YYYY-MM-DD')
    if not _is_num(amt) or amt == 0:
        errors.append(f'{path}: its amount is a number other than zero (positive put in, negative taken out)')
    elif not _cents(amt):
        errors.append(f'{path}: its amount has at most two decimal places (money is never rounded)')
    if units is not None and (not _is_num(units) or units <= 0):
        errors.append(f'{path}: its units are a number more than zero')
    return errors


def validate(value, spec, path: str, errors: list[str]) -> None:
    """Type-check `value` against `spec`; every fault is appended to `errors` with its key path."""
    if spec == STR:
        if not isinstance(value, str):
            errors.append(f'{path}: expected a string')
    elif spec == NUM:
        if not _is_num(value):
            errors.append(f'{path}: expected a number')
    elif spec == BOOL:
        if not isinstance(value, bool):
            errors.append(f'{path}: expected true or false')
    elif spec[0] == 'null':
        if value is not None:
            validate(value, spec[1], path, errors)
    elif spec[0] == 'flow':
        errors.extend(flow_faults(value, path))
    elif spec[0] == 'enum':
        if value not in spec[1]:
            errors.append(f'{path}: {value!r} is not one of {spec[1]}')
    elif spec[0] == 'list':
        if not isinstance(value, list):
            errors.append(f'{path}: expected a list')
            return
        for i, v in enumerate(value):
            validate(v, spec[1], f'{path}[{i}]', errors)
    elif spec[0] == 'tuple':
        if not isinstance(value, list) or len(value) != len(spec[1]):
            errors.append(f'{path}: expected a list of {len(spec[1])}')
            return
        for i, (v, s) in enumerate(zip(value, spec[1])):
            validate(v, s, f'{path}[{i}]', errors)
    elif spec[0] == 'map':
        if not isinstance(value, dict):
            errors.append(f'{path}: expected an object')
            return
        for k, v in value.items():
            validate(v, spec[1], f'{path}.{k}', errors)
    elif spec[0] == 'obj':
        if not isinstance(value, dict):
            errors.append(f'{path}: expected an object')
            return
        fields = spec[1]
        for k, v in value.items():
            if k not in fields:
                errors.append(f'{path}.{k}: a key the schema does not name')
            else:
                validate(v, fields[k][0], f'{path}.{k}', errors)
        for k, (_, required) in fields.items():
            if required and k not in value:
                errors.append(f'{path}.{k}: missing')
    else:  # pragma: no cover - a spec typo is a fault in this file
        raise ValueError(f'unknown spec at {path}: {spec!r}')


def ids_of(field: str | None) -> list[str]:
    """`linked` may name several records, comma-separated."""
    return [x.strip() for x in (field or '').split(',') if x.strip()]


def own_owe(data: dict) -> dict:
    """Each member's and each currency's own, owe and net, from every non-stale record, rounded to the paisa/penny."""
    zero = lambda: {c: {'own': 0.0, 'owe': 0.0} for c in CURRENCIES}
    by_member = {m['id']: zero() for m in data['members']}
    by_ccy = zero()
    for side, rows, field in (('own', data['assets'], 'value'), ('owe', data['debts'], 'balance')):
        for r in rows:
            if r.get('stale'):
                continue
            by_ccy[r['ccy']][side] += r[field]
            for member, pct in r['owners']:
                if member in by_member:
                    by_member[member][r['ccy']][side] += r[field] * pct / 100
    done = lambda t: {c: {'own': round(v['own'], 2), 'owe': round(v['owe'], 2), 'net': round(v['own'] - v['owe'], 2)}
                      for c, v in t.items()}
    return {'by_member': {m: done(t) for m, t in by_member.items()}, 'by_ccy': done(by_ccy)}


def _close(a, b, tol: float = 0.011) -> bool:
    return _is_num(a) and _is_num(b) and abs(a - b) <= tol


def check(data) -> list[str]:
    """Every fault in a household-v5 figure set; an empty list means it holds."""
    errors: list[str] = []
    validate(data, HOUSEHOLD_V5, '$', errors)
    if errors:  # the cross-record checks below assume the shape
        return errors

    members = {m['id'] for m in data['members']}
    dependants = {d['id'] for d in data['dependants']}
    plans = {p['id'] for p in data['plans']}
    assets = {a['id']: a for a in data['assets']}
    seen: set[str] = set()
    for block in ('members', 'dependants', 'assets', 'debts', 'income', 'plans'):
        for r in data[block]:
            if r['id'] in seen:
                errors.append(f'$.{block}: id {r["id"]!r} is used twice')
            seen.add(r['id'])
    records = seen - members - dependants
    line_ids = [line['id'] for m in data['budget']['months'] for line in m['lines']]
    if len(line_ids) != len(set(line_ids)):
        errors.append('$.budget: a line id is used twice')

    def need_member(mid, where):
        if mid not in members:
            errors.append(f'{where}: {mid!r} is not a member')

    def need_record(field, where):
        for rid in ids_of(field):
            if rid not in records:
                errors.append(f'{where}: linked id {rid!r} does not exist')

    for block in ('assets', 'debts'):
        for i, r in enumerate(data[block]):
            where = f'$.{block}[{i}] ({r["id"]})'
            share = sum(p for _, p in r['owners'])
            if not r['owners'] or abs(share - 100) > 1e-6:
                errors.append(f'{where}: owners sum to {share}, not 100')
            for mid, pct in r['owners']:
                need_member(mid, f'{where}.owners')
                if pct <= 0:
                    errors.append(f'{where}.owners: {mid!r} owns {pct}%')
            for mid in r.get('joint_holders', []):
                need_member(mid, f'{where}.joint_holders')
                if mid in (o for o, _ in r['owners']):
                    errors.append(f'{where}.joint_holders: {mid!r} is an owner, not a 0% joint holder')
            if 'paid_from' in r:
                need_member(r['paid_from'], f'{where}.paid_from')
            need_record(r.get('linked'), f'{where}.linked')

    today = data['clock']['today']
    if not is_day(today):  # fail closed: with no today, no dated check below could run (MA-110 R1-a3)
        errors.append('$.clock.today: not a day, YYYY-MM-DD')
    else:
        for i, a in enumerate(data['assets']):
            flows = a.get('growth', {}).get('flows', [])
            if not flows:
                continue
            where = f'$.assets[{i}] ({a["id"]})'
            figure_on, figure_key = figure_day(a, today)
            if not is_day(figure_on):  # fail closed: a flow cannot be placed against a figure date that is no day
                errors.append(f'{where}.{figure_key}: not a day, YYYY-MM-DD, so its flows cannot be dated against it')
                continue
            for j, flow in enumerate(flows):
                day = flow_parts(flow)[0]
                if day > today:
                    errors.append(f'{where}.growth.flows[{j}]: dated after the clock\'s today')
                elif day > figure_on:
                    errors.append(f'{where}.growth.flows[{j}]: dated after the record\'s figure ({figure_key})')

    policy = data['growth_policy']['classes']
    method_class = {'fixed_maturity': 'fixed_maturity', 'xirr': 'xirr_or_default', 'default': 'xirr_or_default',
                    'valuation_xirr': 'valuation_xirr', 'valuation_cagr': 'valuation_cagr', 'none': 'none'}
    for i, a in enumerate(data['assets']):
        g = a.get('growth')
        if g and a['kind'] not in policy[method_class[g['method']]] and a['id'] not in policy[method_class[g['method']]]:
            errors.append(f'$.assets[{i}] ({a["id"]}): growth {g["method"]} is not its class in growth_policy')
    # MA-217 (Arun's Q1 b): a valuation record's one undated earlier value is stored (kinds version 3's
    # `undated_value` and `undated_note`), and each earlier value's `what` as its valuation's note, text of 1 to 500
    # characters; the seed refuses a second undated one and any other `what`, so the file does too.
    for i, a in enumerate(data['assets']):
        earlier = a.get('earlier_values', [])
        for j, e in enumerate(earlier):
            if 'what' in e and not (e['what'].strip() and len(e['what']) <= 500):
                errors.append(f'$.assets[{i}] ({a["id"]}).earlier_values[{j}].what: not text of 1 to 500 characters')
        undated = [j for j, e in enumerate(earlier) if e['as_of'] is None]
        method = (a.get('growth') or {}).get('method')
        if method in ('valuation_xirr', 'valuation_cagr') and len(undated) > 1:
            errors.append(f'$.assets[{i}] ({a["id"]}).earlier_values[{undated[1]}]: a second undated value; a '
                          f'valuation record keeps one')

    for i, r in enumerate(data['income']):
        need_member(r['member_id'], f'$.income[{i}].member_id')
        need_record(r.get('linked'), f'$.income[{i}].linked')
        for mid in r.get('joint_holders', []):
            need_member(mid, f'$.income[{i}].joint_holders')
    for i, p in enumerate(data['plans']):
        need_member(p['member_id'], f'$.plans[{i}].member_id')
        need_record(p.get('linked'), f'$.plans[{i}].linked')
        if 'dependant' in p and p['dependant'] not in dependants:
            errors.append(f'$.plans[{i}].dependant: {p["dependant"]!r} does not exist')
        if 'breakdown' in p and not _close(sum(p['breakdown'].values()), p.get('breakdown_sum')):
            errors.append(f'$.plans[{i}].breakdown_sum: not the sum of its breakdown')
    for i, d in enumerate(data['dependants']):
        for mid in d['of']:
            need_member(mid, f'$.dependants[{i}].of')
        for pid in d['plans']:
            if pid not in plans:
                errors.append(f'$.dependants[{i}].plans: {pid!r} does not exist')

    for key, s in data['payment_schedules'].items():
        if s['property'] != key:
            errors.append(f'$.payment_schedules.{key}: its property is {s["property"]!r}, not its key')
        if s['property'] not in assets:
            errors.append(f'$.payment_schedules.{key}: property {s["property"]!r} is not an asset')

    # The budget's totals, recomputed from its lines.
    b = data['budget']
    for i, m in enumerate(b['months']):
        where = f'$.budget.months[{i}] ({m["month"]})'
        sums: dict[str, dict] = {}
        for mid in set(m['income']) | set(m['totals']):
            need_member(mid, f'{where}.totals')
            sums[mid] = {'income': m['income'].get(mid, 0), 'spend': 0, 'debt': 0, 'saving': 0}
        for j, line in enumerate(m['lines']):
            need_member(line['member_id'], f'{where}.lines[{j}].member_id')
            need_record(line.get('linked'), f'{where}.lines[{j}].linked')
            if line['month'] != m['month']:
                errors.append(f'{where}.lines[{j}]: month {line["month"]!r} is not its month')
            sums.setdefault(line['member_id'], {'income': 0, 'spend': 0, 'debt': 0, 'saving': 0})
            sums[line['member_id']][line['flow']] += line['amount']
        left_total = 0.0
        for mid, s in sums.items():
            s['left'] = s['income'] - s['spend'] - s['debt'] - s['saving']
            left_total += s['left']
            shown = m['totals'].get(mid)
            if shown is None:
                errors.append(f'{where}.totals.{mid}: missing')
                continue
            for k, v in s.items():
                if not _close(shown[k], v):
                    errors.append(f'{where}.totals.{mid}.{k}: {shown[k]} recomputes to {round(v, 2)}')
        if not _close(m['household_left'], left_total):
            errors.append(f'{where}.household_left: {m["household_left"]} recomputes to {round(left_total, 2)}')
    lc = b['living_costs']
    if not _close(sum(lc['items'].values()), lc['sum_of_items']):
        errors.append('$.budget.living_costs.sum_of_items: not the sum of its items')

    # The pot projection: each month's pot is its principal and its interest to date; each year is its last month.
    pp = data['pot_projection']
    by_month = {m['month']: m for m in pp['months']}
    for i, m in enumerate(pp['months']):
        if not _close(m['pot_inr'], m['principal_inr'] + m['interest_to_date_inr'], 1.0):
            errors.append(f'$.pot_projection.months[{i}]: pot is not principal plus interest to date')
    for i, y in enumerate(pp['years']):
        last = by_month.get(f'{int(y["year"])}-12')
        if last and not (_close(y['pot_inr'], last['pot_inr'], 1.0)
                         and _close(y['principal_inr'], last['principal_inr'], 1.0)):
            errors.append(f'$.pot_projection.years[{i}]: not its December month')

    # The totals, recomputed.
    t = data['totals']
    want = own_owe(data)
    counted = [a['id'] for a in data['assets'] if not a.get('stale')] + [d['id'] for d in data['debts']]
    stale = [a['id'] for a in data['assets'] if a.get('stale')]
    if sorted(t['counted_ids']) != sorted(counted):
        errors.append('$.totals.counted_ids: not every non-stale record, or one that is not')
    if sorted(t['stale_ids']) != sorted(stale):
        errors.append('$.totals.stale_ids: not the stale records')
    if set(t['by_member']) != members:
        errors.append('$.totals.by_member: its keys are not the members')
    for mid, per in t['by_member'].items():
        for ccy in CURRENCIES:
            for k in ('own', 'owe', 'net'):
                got, exp = per[ccy][k], want['by_member'].get(mid, {}).get(ccy, {}).get(k)
                if exp is None or not _close(got, exp):
                    errors.append(f'$.totals.by_member.{mid}.{ccy}.{k}: {got} recomputes to {exp}')
    for ccy in CURRENCIES:
        for k in ('own', 'owe', 'net'):
            got, exp = t['by_ccy'][ccy][k], want['by_ccy'][ccy][k]
            if not _close(got, exp):
                errors.append(f'$.totals.by_ccy.{ccy}.{k}: {got} recomputes to {exp}')
    return errors


# --- The overlay adapter ---------------------------------------------------------------------------------------------

# Dropped wherever they appear: the real file's provenance (cell references, sheet names) and its working notes.
DROP_ANYWHERE = {'src', 'also_src', 'ext', 'cell', 'gbp_cell', 'settled'}
# Dropped at one place only, by the path of the object that holds them.
DROP_AT = {
    '$': {'reconciliations', 'extensions', 'projection_sheet', 'settled'},
    '$.fx': {'cells', 'fallbacks_in_formulas', 'note'},
    '$.totals': {'excluding_synthetic_balances', 'note'},
    # audit-only keys of the real projection (the lead's decision, 2 Dec 2026)
    '$.pot_projection': {'clock', 'sheet_2040'},
    '$.pot_projection.growth': {'why_monthly'},
}
RENAME_TOP = {'projection': 'pot_projection'}
MONTHS = {m: i + 1 for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct',
                                         'nov', 'dec'])}
PAYMENT_KEY = re.compile(r'^payment_([a-z]{3})_(\d{4})$')


class Refused(Exception):
    """The real file holds a key the schema does not name; its paths are local-terminal only."""

    def __init__(self, paths: list[str]):
        super().__init__(f'{len(paths)} key(s) the schema does not name')
        self.paths = paths


def _rename(key: str, value):
    """The contract's key patterns: returns (new key, new value), or None to keep the key as it is."""
    if key.endswith('_alternative_per_term'):
        return 'alternative_per_term', value
    if key.startswith('alternative_from_'):
        return 'alternative_rate', value
    if key.startswith('school_year_'):
        return 'school_year', value
    m = PAYMENT_KEY.match(key)
    if m and m.group(1) in MONTHS:
        return 'payment_change', {'from': f'{m.group(2)}-{MONTHS[m.group(1)]:02d}', 'amount': value}
    return None


def _nullable(spec) -> bool:
    return isinstance(spec, tuple) and spec[0] == 'null'


def adapt(value, spec, path: str, unknown: list[str]):
    """Map one value of the real file onto `spec`, collecting the paths of keys the schema does not name."""
    if isinstance(spec, tuple) and spec[0] == 'null':
        return None if value is None else adapt(value, spec[1], path, unknown)
    if isinstance(spec, tuple) and spec[0] in ('list', 'tuple') and isinstance(value, list):
        inner = (lambda i: spec[1]) if spec[0] == 'list' else (lambda i: spec[1][i] if i < len(spec[1]) else NUM)
        return [adapt(v, inner(i), f'{path}[{i}]', unknown) for i, v in enumerate(value)]
    if isinstance(spec, tuple) and spec[0] == 'map' and isinstance(value, dict):
        return {k: adapt(v, spec[1], f'{path}.{k}', unknown) for k, v in value.items()}
    if not (isinstance(spec, tuple) and spec[0] == 'obj' and isinstance(value, dict)):
        return value  # a scalar, or a shape the final validation refuses
    fields = spec[1]
    out = {}
    for key, v in value.items():
        if key in DROP_ANYWHERE or key in DROP_AT.get(path, ()) or key.endswith('_sheet'):
            continue
        if path == '$' and key in RENAME_TOP:
            key = RENAME_TOP[key]
        renamed = None if key in fields else _rename(key, v)
        if renamed:
            key, v = renamed
        if key not in fields:
            unknown.append(f'{path}.{key}')
            continue
        sub, required = fields[key]
        if v is None and not required and not _nullable(sub):
            continue  # an optional field the type does not let be null
        out[key] = adapt(v, sub, f'{path}.{key}', unknown)
    return out


def _pack_schedule(s: dict) -> dict:
    """A payment schedule's own figures and notes: the real file keeps them as flat keys beside its stages."""
    named = PAYMENT_SCHEDULE[1]
    out, figures, notes = {}, dict(s.get('figures', {})), dict(s.get('notes', {}))
    for k, v in s.items():
        if k in named or k in DROP_ANYWHERE or k.endswith('_sheet'):
            out[k] = v
        elif _is_num(v):
            figures[k] = v
        elif isinstance(v, str):
            notes[k] = v
        else:
            out[k] = v  # refused below as a key the schema does not name
    out['figures'] = figures
    if notes:
        out['notes'] = notes
    return out


def overlay_records(real: dict) -> dict:
    """The local overlay from the owner's real file: a household-v5 set, or Refused with the unknown key paths."""
    if not isinstance(real, dict):
        raise Refused(['$: not an object'])
    real = dict(real)
    if isinstance(real.get('payment_schedules'), dict):
        real['payment_schedules'] = {k: _pack_schedule(v) if isinstance(v, dict) else v
                                     for k, v in real['payment_schedules'].items()}
    real.pop('schema', None)
    unknown: list[str] = []
    out = adapt(real, HOUSEHOLD_V5, '$', unknown)
    if unknown:
        raise Refused(unknown)
    # A member who holds nothing in one currency: that currency's totals are nil, as the type has both.
    for per in (out.get('totals', {}).get('by_member') or {}).values():
        if isinstance(per, dict):
            for ccy in CURRENCIES:
                per.setdefault(ccy, {'own': 0, 'owe': 0, 'net': 0})
    return {'schema': 'household-v5', **out}


def is_git_ignored(path: Path) -> bool:
    """True only when git, run in the output's own folder, says the path is ignored; anything else is refusal."""
    parent = path.parent
    if not parent.is_dir():
        return False
    try:
        r = subprocess.run(['git', '-C', str(parent), 'check-ignore', '-q', '--', str(path)],
                           check=False, capture_output=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return False
    return r.returncode == 0


# --- The commands ----------------------------------------------------------------------------------------------------


def _no_constant(name: str):
    """NaN, Infinity and -Infinity are not JSON numbers (RFC 8259); the seed refuses them, and so does this."""
    raise ValueError(f'{name} is not a JSON number')


def _load(path: str):
    with open(path, encoding='utf-8') as f:
        return json.load(f, parse_constant=_no_constant)


def cmd_check(path: str) -> int:
    try:
        data = _load(path)
    except (OSError, ValueError) as e:
        print(f'household_v5 check: cannot read {path}: {e}', file=sys.stderr)
        return 2
    errors = check(data)
    if errors:
        print(f'household_v5 check: {path} REFUSED, {len(errors)} fault(s):', file=sys.stderr)
        for e in errors:
            print(f'  {e}', file=sys.stderr)
        return 1
    print(f'household_v5 check: OK, {len(data["assets"])} assets, {len(data["debts"])} debts, '
          f'{len(data["income"])} income lines, {len(data["plans"])} plans, {len(data["budget"]["months"])} budget '
          f'months, {len(data["members"])} members; totals recompute')
    return 0


def cmd_overlay(real_path: str, out_path: str) -> int:
    out = Path(out_path).resolve()
    if not is_git_ignored(out):
        print(f'household_v5 overlay: REFUSED, {out_path} is not git-ignored; the overlay is written only where git '
              f'never sees it', file=sys.stderr)
        return 2
    try:
        real = _load(real_path)
    except (OSError, ValueError) as e:
        print(f'household_v5 overlay: cannot read {real_path}: {e}', file=sys.stderr)
        return 1
    try:
        local = overlay_records(real)
    except Refused as r:
        print('household_v5 overlay: REFUSED, keys the schema does not name (nothing written):', file=sys.stderr)
        for p in r.paths:
            print(f'  {p}', file=sys.stderr)
        return 1
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(local, f, indent=1, ensure_ascii=False)
        f.write('\n')
    faults = check(local)
    note = 'it passes check' if not faults else f'check lists {len(faults)} fault(s); run check on it to see them'
    print(f'household_v5 overlay: wrote {out_path}; {note}')
    return 0


def main(argv: list[str]) -> int:
    if len(argv) == 2 and argv[0] == 'check':
        return cmd_check(argv[1])
    if len(argv) == 3 and argv[0] == 'overlay':
        return cmd_overlay(argv[1], argv[2])
    print(__doc__, file=sys.stderr)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

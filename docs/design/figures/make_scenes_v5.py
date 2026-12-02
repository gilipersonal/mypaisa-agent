"""The prototype's scenes on household-v5 (MA-380): v4's scene blocks rebuilt on v5's records and clock.

household-v4 held the scenes the pages play (the first record, the correction in place, the check-ins, the EMI, the card
bill, the budget's close) beside the totals after each. v5 holds records only, so this script rebuilds each scene from its
host record, found by id in household-v5.json, at v5's clock (Wed 2 Dec 2026, prices at the Tue 1 Dec close, the set's
own £1 = ₹110.18). A figure is the host's, and v4's extras keep v4's figures; members are v5's (arun -> akash,
asha -> mashu). November's budget close is made up here from v5's December lines and living costs, with seeded actuals
and two statements that sum to them (Arun's Q4). `expect` is the tests' oracle: the totals after each scene, worked out
as web/src/lib/stub/sums.ts works them (own and owe each rounded once, net their difference, every split by largest
remainder). Every figure and person is made up. A design aid, not the product's engine.

Run: python3 -I make_scenes_v5.py > scenes-v5.json   (from any folder: household-v5.json is read beside this file)
"""
from __future__ import annotations

import calendar
import copy
import json
import math
import random
import sys
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOUSEHOLD = HERE / 'household-v5.json'

SEED = 380  # the budget close's actuals and statement lines; never derived from a figure
EUR_PER_GBP = 1.17  # kept from the boards (Arun's Q9); v5 holds no euro rate
VALUATION_LEAD = timedelta(days=7)  # a valuation is asked from the week before it is due (v4: due Fri 30 Oct, asked Mon 26)
CHECK_IN_TIME = '09:00'
FIRST_RECORD_AT = '09:41'
CORRECTION_AT = '09:52'

# v4's scenes, kept as v4 had them: the record the chat adds and the correction in place (extras keep v4 figures).
FIRST_RECORD = {'id': 'monzo_savings', 'kind': 'savings_account', 'name': 'Instant access savings · Monzo',
                'country': 'UK', 'ccy': 'GBP', 'owners': [['akash', 100]], 'value': 5000, 'liquidity': 'liquid'}
CORRECTION = {'record': 'home', 'field': 'value', 'to': 428000, 'via': 'inline_edit', 'label': 'your estimate'}
V4_EMI_LOANS = ('mortgage', 'car', 'hdfc')

# November's close (Arun's Q4): where each category's spending is paid, and the made-up merchants it is paid to.
FIXED = {'Subscriptions', 'Contents insurance', 'Mobile'}  # a fixed amount: the actual is the plan
FIXED_LINES = {  # a December budget line or a living-cost item: the merchant on the statement, and which statement
    'Energy · Ovo': ('Ovo Energy', 'monzo'), 'Claude and the Mac': ('Claude and the Mac', 'card'),
    'Phone and internet': ('Phone and internet', 'monzo'), 'Monzo Max': ('Monzo Max', 'monzo'),
    'Contents insurance': ('Home contents insurance', 'monzo'), 'Mobile': ('Mobile phone plan', 'monzo'),
}
MERCHANTS = {  # a variable category: its card merchants
    'Food': ['Tesco', "Sainsbury's", 'Lidl', 'Waitrose', 'Aldi'],
    'Travel': ['Trainline', 'ScotRail', 'Uber', 'Lothian Buses'],
    'Fuel': ['Shell', 'BP', 'Esso'],
    'Misc, house and insurance': ['John Lewis', 'IKEA', 'AMZN Mktp', 'Boots', 'PAYPAL *EBAY'],
    'Eating out': ['Pret', 'Dishoom', 'Pizza Express', 'Wagamama', "Nando's"],
}
UNSURE = {'AMZN Mktp', 'PAYPAL *EBAY'}  # a merchant whose category the agent is not sure of
SOURCE_ORDER = ('card', 'monzo')


# --- Rounding as the web stub rounds ---------------------------------------------------------------------------------

def js_round(x: float) -> int:
    """JavaScript's Math.round: half up, towards +infinity."""
    return math.floor(x + 0.5)


def cents(x: float) -> float:
    """checkins.ts's cents(): Math.round(n * 100) / 100."""
    return math.floor(x * 100 + 0.5) / 100


def largest_remainder(parts: list[float], total: int) -> list[int]:
    """sums.ts's largestRemainder: each part floored, then the largest remainders take what is left (ties by order)."""
    floors = [math.floor(p) for p in parts]
    left = total - sum(floors)
    for i in sorted(range(len(parts)), key=lambda i: -(parts[i] - math.floor(parts[i]))):
        if left <= 0:
            break
        floors[i] += 1
        left -= 1
    return floors


def to_inr(gbp: int, gbp_inr: float) -> int:
    """fx.ts's convert(): an exact fraction, rounded once, half away from zero."""
    return int((Decimal(gbp) * Decimal(str(gbp_inr))).quantize(Decimal(1), rounding=ROUND_HALF_UP))


# --- The oracle: sums.ts's totals for the household view -------------------------------------------------------------

def weight(owners: list, member: str) -> float:
    return next((p for m, p in owners if m == member), 0) / 100


def liquidity_of(a: dict) -> str:
    if a['liquidity'] in ('liquid', 'matured'):
        return 'liquid'
    return 'fixed' if a.get('matures') else 'locked'


def totals(assets: list[dict], debts: list[dict], members: list[str], gbp_inr: float) -> dict:
    """What the stub's sums show for the household: own, owe and net in pounds, net in rupees, by country and by member
    (largest remainder to the net), and the liquid assets. Stale records are left out, as the stub leaves them."""
    assets = [a for a in assets if not a.get('stale')]
    debts = [d for d in debts if not d.get('stale')]
    gbp = lambda amount, ccy: amount if ccy == 'GBP' else amount / gbp_inr
    a_gbp = [gbp(a['value'], a['ccy']) for a in assets]
    d_gbp = [gbp(d['balance'], d['ccy']) for d in debts]
    own = js_round(sum(a_gbp))
    owe = js_round(sum(d_gbp))
    net = own - owe
    raw = [sum(v * weight(a['owners'], m) for v, a in zip(a_gbp, assets))
           - sum(v * weight(d['owners'], m) for v, d in zip(d_gbp, debts)) for m in members]
    split = largest_remainder(raw, net)
    net_in = lambda country: (sum(v for v, a in zip(a_gbp, assets) if a['country'] == country)
                              - sum(v for v, d in zip(d_gbp, debts) if d['country'] == country))
    uk, ind = largest_remainder([net_in('UK'), net_in('IN')], net)
    liquid = js_round(sum(v for v, a in zip(a_gbp, assets) if liquidity_of(a) == 'liquid'))
    return {'own_gbp': own, 'owe_gbp': owe, 'net_gbp': net, 'net_inr': to_inr(net, gbp_inr),
            'by_country_gbp': {'UK': uk, 'IN': ind}, 'by_member_gbp': dict(zip(members, split)), 'liquid_gbp': liquid}


# --- Words as the boards write them ----------------------------------------------------------------------------------

def inr(x: float) -> str:
    s = str(js_round(x))
    head, tail = s[:-3], s[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return '₹' + ','.join(groups + [tail])


def money(x: float, ccy: str) -> str:
    return f'£{js_round(x):,}' if ccy == 'GBP' else inr(x)


def short_day(d: date) -> str:
    return f'{d.day} {d.strftime("%b")}'


def month_name(d: date) -> str:
    return calendar.month_name[d.month]


def add_months(d: date, n: int) -> date:
    y, m = divmod(d.month - 1 + n, 12)
    return date(d.year + y, m + 1, min(d.day, calendar.monthrange(d.year + y, m + 1)[1]))


def next_day_of_month(today: date, day: int) -> date:
    """The first day `day` of a month on or after today."""
    d = date(today.year, today.month, min(day, calendar.monthrange(today.year, today.month)[1]))
    return d if d >= today else add_months(d, 1)


# --- The scenes ------------------------------------------------------------------------------------------------------

def build(h: dict) -> dict:
    """Every scene block from a household-v5 set. A pure function of the set: the tests run it on mutated copies."""
    rng = random.Random(SEED)
    today = date.fromisoformat(h['clock']['today'])
    rates = h['fx']['rates']
    gbp_inr = rates['GBPINR']
    members = [m['id'] for m in h['members']]
    names = {m['id']: m['name'] for m in h['members']}
    record = {r['id']: r for r in h['assets'] + h['debts']}

    def host(rid: str) -> dict:
        if rid not in record:
            raise SystemExit(f'household-v5 has no record {rid!r} to host its scene')
        return record[rid]

    at = lambda d, t: f'{d.isoformat()}T{t}'

    clock = {'today': h['clock']['today'], 'today_label': h['clock']['today_label'],
             'prices_as_of': h['clock']['prices_as_of'], 'prices_label': h['clock']['prices_label'],
             'rate_day': h['fx']['as_of'], 'gbp_inr': gbp_inr, 'usd_per_gbp': rates['GBPUSD'],
             'eur_per_gbp': EUR_PER_GBP}

    first_record = {'record': dict(FIRST_RECORD), 'registered': at(today, FIRST_RECORD_AT)}
    home = host(CORRECTION['record'])
    correction = {'record': CORRECTION['record'], 'field': CORRECTION['field'], 'from': home['value'],
                  'to': CORRECTION['to'], 'at': at(today, CORRECTION_AT), 'via': CORRECTION['via'],
                  'label': CORRECTION['label']}

    # The HDFC EMI: due on its payment day after today; the interest is a month's on the balance (checkins.ts).
    hdfc = host('hdfc')
    emi_due = next_day_of_month(today, int(hdfc['payment_day']))
    interest = cents(hdfc['balance'] * hdfc['rate'] / 12)
    emi = {'record': 'hdfc', 'due': emi_due.isoformat(), 'next': add_months(emi_due, 1).isoformat(),
           'payment': hdfc['payment'], 'before': hdfc['balance'], 'interest': interest,
           'after': cents(hdfc['balance'] + interest - hdfc['payment']), 'payoff': cents(hdfc['balance'] + interest)}

    # November's close: plans per category from December's spend lines and the living costs.
    card = host('card')
    month_start = date(today.year, today.month, 1)
    closed = add_months(month_start, -1)  # the month that closes: November
    dec = next(m for m in h['budget']['months'] if m['month'] == f'{month_start.year}-{month_start.month:02d}')
    categories: dict[str, float] = {}
    fixed_of: dict[str, list[tuple[str, float]]] = {}
    for line in dec['lines']:
        if line['flow'] == 'spend':
            categories[line['category']] = categories.get(line['category'], 0) + line['amount']
            fixed_of.setdefault(line['category'], []).append((line['label'], line['amount']))
    for item, amt in h['budget']['living_costs']['items'].items():
        categories[item] = categories.get(item, 0) + amt
        fixed_of.setdefault(item, []).append((item, amt))
    days_in = calendar.monthrange(closed.year, closed.month)[1]
    nov_day = lambda: date(closed.year, closed.month, rng.randint(1, days_in)).isoformat()
    plan, lines = [], []
    for cat, amt in categories.items():
        planned = js_round(amt)
        variable = cat in MERCHANTS
        actual = planned if cat in FIXED else js_round(planned * rng.uniform(0.7, 1.2))
        if variable:
            n = rng.randint(2, min(4, len(MERCHANTS[cat])))
            weights = [rng.uniform(0.5, 1.5) for _ in range(n)]
            parts = largest_remainder([actual * w / sum(weights) for w in weights], actual)
            for merchant, part in zip(rng.sample(MERCHANTS[cat], n), parts):
                lines.append({'date': nov_day(), 'merchant': merchant, 'amount_gbp': part, 'category': cat,
                              'source': 'card', 'sure': merchant not in UNSURE})
        else:  # the category's own budget lines, each at its plan rounded, the parts summing to the actual
            fixed = fixed_of[cat]
            parts = largest_remainder([actual * a / amt for _, a in fixed], actual)
            for (label, _), part in zip(fixed, parts):
                merchant, source = FIXED_LINES[label]
                lines.append({'date': nov_day(), 'merchant': merchant, 'amount_gbp': part, 'category': cat,
                              'source': source, 'sure': True})
        plan.append({'category': cat, 'plan': planned, 'actual': actual})
    lines.sort(key=lambda x: (x['date'], SOURCE_ORDER.index(x['source']), x['merchant']))
    card_lines = [x for x in lines if x['source'] == 'card']
    spend_lines = [x for x in lines if x['source'] == 'monzo']
    card_bill = {'record': 'card', 'statement': card['next_statement']['date'], 'due': card['next_statement']['due'],
                 'balance': sum(x['amount_gbp'] for x in card_lines), 'minimum': card['statement']['minimum'],
                 'lines': card_lines}

    income = js_round(sum(dec['income'].values()))
    debt_lines = [x for x in dec['lines'] if x['flow'] == 'debt']
    loans = [host(rid) for rid in V4_EMI_LOANS]
    emis = js_round(sum(x['amount'] for x in debt_lines)
                    + sum(d['payment'] if d['ccy'] == 'GBP' else d['payment'] / gbp_inr for d in loans))
    sip_inr, sip_day = host('ppfas')['sip']
    sip = js_round(sip_inr / gbp_inr)
    spend_plan = sum(p['plan'] for p in plan)
    spend_actual = sum(p['actual'] for p in plan)
    paid = card['statement']
    recognised = [{'date': date(closed.year, closed.month, int(d['payment_day'])).isoformat(), 'what': d['name'],
                   'amount_gbp': d['payment'], 'as': 'EMI, matched to its commitment'}
                  for d in loans if d['ccy'] == 'GBP']
    recognised += [{'date': date(closed.year, closed.month, 1).isoformat(), 'what': x['label'],
                    'amount_gbp': x['amount'], 'as': 'EMI, matched to its commitment'} for x in debt_lines]
    recognised.append({'date': paid['due'], 'what': f'{card["name"]} payment', 'amount_gbp': paid['balance'],
                       'as': 'card payment: a transfer, not spending'})
    pay_day = date(closed.year, closed.month, 28).isoformat()
    recognised += [{'date': pay_day, 'what': f'Salary · {names[m]}', 'amount_gbp': amt, 'as': 'income'}
                   for m, amt in dec['income'].items()]
    recognised += [{'date': pay_day, 'what': f'{x["label"]} · {names[x["member_id"]]}', 'amount_gbp': x['amount'],
                    'as': 'a move between your own accounts'} for x in dec['lines'] if x['flow'] == 'saving']
    recognised.sort(key=lambda x: x['date'])
    surplus_plan = income - spend_plan - emis - sip
    surplus_actual = income - spend_actual - emis - sip
    budget_close = {
        'month': f'{closed.year}-{closed.month:02d}', 'closes': month_start.isoformat(),
        'income_gbp': income, 'emis_gbp': emis, 'sip_gbp': sip, 'plan': plan,
        'spend_plan': spend_plan, 'spend_actual': spend_actual, 'surplus_plan': surplus_plan,
        'surplus_actual': surplus_actual, 'savings_rate_actual': round(surplus_actual / income, 3),
        'current_statement': {'recognised': recognised, 'spend_lines': spend_lines},
    }

    # The check-ins, each re-dated from its host's own day fields, in v4's order where two share a time.
    def valuation(rid: str) -> dict:
        a = host(rid)
        due = date.fromisoformat(a['valuation_due'])
        when = max(today, due - VALUATION_LEAD)
        what = (f'Valuation overdue since {short_day(due)}: {a["name"]}' if due < today
                else f'Valuation due: {a["name"]}')
        return {'when': when, 'what': what, 'record': rid, 'asks': f'Is {money(a["value"], a["ccy"])} still about right?'}

    saver = host('saver')
    sip_when = next_day_of_month(today, int(sip_day))
    raw = [
        valuation('home'),
        valuation('pune'),
        {'when': month_start, 'what': f'Close {month_name(closed)}\'s budget', 'record': None,
         'asks': 'Anything not on a statement?', 'id': f'budget:{closed.year}-{closed.month:02d}'},
        {'when': emi_due, 'what': 'HDFC home loan EMI', 'record': 'hdfc', 'amount': inr(hdfc['payment']),
         'asks': f'Was {month_name(emi_due)}\'s EMI paid?'},
        {'when': sip_when, 'what': 'Parag Parikh SIP', 'record': 'ppfas',
         'amount': inr(sip_inr), 'asks': f'Did {month_name(sip_when)}\'s SIP go through?'},
        {'when': date.fromisoformat(card['next_statement']['due']), 'what': f'{card["name"]} bill', 'record': 'card',
         'asks': 'Paid in full, the minimum, or part?'},
        {'when': date.fromisoformat(saver['matures']), 'what': saver['name'].split(' · ')[0] + ' matures',
         'record': 'saver', 'amount': money(saver['at_maturity'], saver['ccy']), 'asks': 'Renewed, paid out or moved?'},
    ]
    check_ins = []
    for c in sorted(raw, key=lambda c: c['when']):
        row = {'id': c.get('id') or f'{c["record"]}:{c["when"].year}-{c["when"].month:02d}',
               'when': at(c['when'], CHECK_IN_TIME), 'what': c['what']}
        if c['record']:
            row['record'] = c['record']
        if 'amount' in c:
            row['amount'] = c['amount']
        row['asks'] = c['asks']
        check_ins.append(row)

    # The oracle: the totals after each scene, each scene on top of the ones before it.
    assets, debts = copy.deepcopy(h['assets']), copy.deepcopy(h['debts'])
    find = lambda rows, rid: next(r for r in rows if r['id'] == rid)
    expect = {'start': totals(assets, debts, members, gbp_inr)}
    assets.append(dict(FIRST_RECORD))
    expect['after_first_record'] = totals(assets, debts, members, gbp_inr)
    find(assets, 'home')['value'] = correction['to']
    expect['after_correction'] = totals(assets, debts, members, gbp_inr)
    find(debts, 'hdfc')['balance'] = emi['after']
    expect['after_emi'] = totals(assets, debts, members, gbp_inr)
    find(debts, 'card')['balance'] = card_bill['balance']
    expect['after_card_statement'] = totals(assets, debts, members, gbp_inr)

    return {
        'schema': 'scenes-v5',
        'about': 'The prototype\'s scenes on household-v5 (MA-380): each rebuilt from its host record at v5\'s clock; '
                 'November\'s close made up from a seeded generator. Every figure and person is made up.',
        'clock': clock, 'first_record': first_record, 'correction': correction, 'check_ins': check_ins, 'emi': emi,
        'card_bill': card_bill, 'budget_close': budget_close, 'expect': expect,
    }


def main() -> int:
    household = json.loads(HOUSEHOLD.read_text(encoding='utf-8'))
    sys.stdout.buffer.write((json.dumps(build(household), indent=1, ensure_ascii=False) + '\n').encode('utf-8'))
    return 0


if __name__ == '__main__':
    sys.exit(main())

"""Tests for future-plans-v5 (MA-380): the household-v5 projection by v5's growth rules (AC5) and its start (AC4).
Stdlib only.

Run: python3 -I docs/design/figures/test_future_plans_v5.py

Each rule has a hand-worked case. A case that changes a figure mutates a copy of household-v5 and runs the generator on
it, and the unmutated copy is first shown to give the committed figure, so a case fails on its own fault and never on
the harness's (lessons 3 and 16).
"""
from __future__ import annotations

import copy
import importlib.util
import json
import re
import subprocess
import sys
import time
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent
V5 = HERE / 'household-v5.json'
SCENES = HERE / 'scenes-v5.json'
PLANS = HERE / 'future-plans-v5.json'
GENERATOR = HERE / 'make_future_plans_v5.py'
WEB = ROOT / 'web' / 'src' / 'lib' / 'stub'

_spec = importlib.util.spec_from_file_location('make_future_plans_v5', GENERATOR)
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)

BLOCKS = ['schema', 'about', 'settings', 'clock', 'base', 'assumptions', 'plan_items', 'milestones', 'plans',
          'conversation', 'runs', 'impact', 'rearrange', 'forecast', 'later', 'evening2', 'home_charts']
FAN_ROW = {'year', 'p10', 'p50', 'p90', 'deterministic'}
CLASSES = ['fixed_maturity', 'xirr_or_default', 'valuation_xirr', 'valuation_cagr', 'none', 'pot']


def load(path: Path) -> dict:
    return json.loads(path.read_text(encoding='utf-8'))


def find(rows: list, rid: str) -> dict:
    return next(r for r in rows if r['id'] == rid)


def ledger(h: dict) -> 'gen.Ledger':
    return gen.Ledger(h)


class FuturePlans(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.h = load(V5)
        cls.out = load(PLANS)
        cls.L = ledger(cls.h)
        cls.base = cls.L.run(cls.L.base_plans)

    # --- AC5: each record by its growth method ------------------------------------------------------------------
    def test_ac5_1_fixed_maturity(self):
        """MA-380 AC5-1: a deposit stays at value_until_maturity to its month, pays at_maturity into the pot then and
        holds nothing after; one with no maturity day stays flat; one whose maturity value is unknown pays its value."""
        L, i = self.L, self.L.idx(2029, 3)
        fd = L.asset['sbi_fd']
        self.assertEqual(fd['growth']['value_until_maturity'], 517908)
        self.assertEqual(L.values['sbi_fd'][0], 517908)
        self.assertEqual(L.values['sbi_fd'][i - 1], 517908)
        self.assertEqual(L.values['sbi_fd'][i], 0.0)
        self.assertAlmostEqual(L.maturities[i][fd['name']], 617538 / L.fx[i], places=6)
        self.assertAlmostEqual(self.base.months[i]['maturities'][fd['name']], 617538 / L.fx[i], places=6)
        self.assertEqual(set(L.values['fixed_deposit_21']), {348000.0})          # no maturity day: flat throughout
        k = L.idx(2031, 3)                                                     # LIC: at_maturity unknown
        self.assertIsNone(L.asset['lic']['growth']['at_maturity'])
        self.assertAlmostEqual(L.maturities[k]['LIC Jeevan Anand'], 340000 / L.fx[k], places=6)
        h = copy.deepcopy(self.h)
        find(h['assets'], 'sbi_fd')['growth']['at_maturity'] = 700000
        self.assertAlmostEqual(ledger(h).maturities[i][fd['name']], 700000 / L.fx[i], places=6)

    def test_ac5_2_xirr_and_default_compound(self):
        """MA-380 AC5-2: xirr and default compound at growth.rate, or the policy's default_rate when it is null:
        £37,065 at 6% is £39,288.90 a year on; at 10% £40,771.50; a null rate with a 5% default, £38,918.25."""
        self.assertEqual(self.L.values['share_1'][0], 37065 * 1.06 ** (1 / 12))
        self.assertAlmostEqual(self.L.values['share_1'][11], 39288.90, places=6)
        h = copy.deepcopy(self.h)
        find(h['assets'], 'share_1')['growth'].update(method='xirr', rate=0.10)
        self.assertAlmostEqual(ledger(h).values['share_1'][11], 40771.50, places=6)
        h = copy.deepcopy(self.h)
        find(h['assets'], 'share_1')['growth']['rate'] = None
        h['growth_policy']['default_rate'] = 0.05
        self.assertAlmostEqual(ledger(h).values['share_1'][11], 38918.25, places=6)

    def test_ac5_3_valuation_xirr_and_one_valuation(self):
        """MA-380 AC5-3: a pension grows at its valuations' XIRR; one with no rate (one valuation, or Arun's 2 Dec 2026
        call for the Aviva pension) at the 6% default (Q5): £64,396 at 6% is £68,259.76 a year on, at 18.79%
        £76,496.01; £16,535 at 6% is £17,527.10; ₹4,82,679 at 6% ₹5,11,639.74."""
        L = self.L
        self.assertIsNone(L.asset['workplace_pension_1']['growth']['rate'])
        self.assertAlmostEqual(L.values['workplace_pension_1'][11], 68259.76, places=6)
        h = copy.deepcopy(self.h)
        find(h['assets'], 'workplace_pension_1')['growth']['rate'] = 0.1879
        self.assertAlmostEqual(ledger(h).values['workplace_pension_1'][11], 76496.0084, places=3)
        self.assertIsNone(L.asset['workplace_pension_2']['growth']['rate'])
        self.assertAlmostEqual(L.values['workplace_pension_2'][11], 17527.10, places=6)
        self.assertIsNone(L.asset['nps_1']['growth']['rate'])
        self.assertAlmostEqual(L.values['nps_1'][11], 511639.74, places=6)

    def test_ac5_4_valuation_cagr_at_property_cagr(self):
        """MA-380 AC5-4: property compounds at the policy's property_cagr whatever its own rate says: £415,000 is
        £439,900 a year on at 6%, still at 6% when the record says 10%, and £431,600 at a 4% policy."""
        self.assertAlmostEqual(self.L.values['home'][11], 439900, places=6)
        h = copy.deepcopy(self.h)
        find(h['assets'], 'home')['growth']['rate'] = 0.10
        self.assertAlmostEqual(ledger(h).values['home'][11], 439900, places=6)
        h['growth_policy']['property_cagr'] = 0.04
        self.assertAlmostEqual(ledger(h).values['home'][11], 431600, places=6)

    def test_ac5_5_cash_stays_flat(self):
        """MA-380 AC5-5: every record whose method is none (cash, savings, the rent deposit) holds its value every
        month, and none is shocked in the fan."""
        flat = [a for a in self.L.assets if a['growth']['method'] == 'none']
        self.assertGreater(len(flat), 10)
        for a in flat:
            self.assertEqual(set(self.L.values[a['id']]), {float(a['value'])}, a['id'])
            self.assertIsNone(self.L.market_class(a), a['id'])

    def test_ac5_6_the_pot_follows_its_projection_then_simple_interest(self):
        """MA-380 AC5-6: the UK pot's planned path is pot_projection.months to Dec 2040, then 3% a year simple on
        its principal with no planned additions: each month after adds principal × 0.03 / 12 of interest and nothing
        to the principal."""
        L = self.L
        rows = self.h['pot_projection']['months']
        for r in rows[1:]:
            i = L.at(r['month'])
            self.assertAlmostEqual(L.pot_p[i] + L.pot_i[i], r['pot_inr'] / L.fx0, places=6, msg=r['month'])
            self.assertAlmostEqual(self.base.months[i]['pot_planned'], r['pot_inr'] / L.fx0, places=6)
        last = L.at(rows[-1]['month'])
        p, it = rows[-1]['principal_inr'] / L.fx0, rows[-1]['interest_to_date_inr'] / L.fx0
        for i in range(last + 1, L.n):
            it += p * 0.03 / 12
            self.assertAlmostEqual(L.pot_p[i], p, places=6)
            self.assertAlmostEqual(L.pot_i[i], it, places=6)
            self.assertEqual(L.pot_add[i], 0.0)
        self.assertAlmostEqual(L.pot_i[L.n - 1] - L.pot_i[last], p * 0.03 / 12 * (L.n - 1 - last), places=6)

    def test_ac5_7_each_months_surplus_goes_into_the_pot_at_simple_interest(self):
        """MA-380 AC5-7: money that comes in goes into the pot and earns 3% simple, never on interest: £1,200 in Jan
        2027 is £1,200 more in the pot that month and £1,236.00 a year on (compound would be £1,236.50); net worth
        moves by the same."""
        L = self.L
        k = L.idx(2027, 1)
        gift = {'id': 'gift', 'what': 'A gift', 'type': 'income', 'kind': 'one_off', 'member_id': 'akash',
                'start': '2027-01', 'end': None, 'amount': 1200.0, 'ccy': 'GBP', 'growth': None, 'terms': None,
                'linked': None, 'status': 'active'}
        r = L.run(L.base_plans + [gift])
        d = lambda key, i: r.months[i][key] - self.base.months[i][key]
        self.assertAlmostEqual(d('closing_cash', k - 1), 0.0, places=6)
        self.assertAlmostEqual(d('closing_cash', k), 1200.0, places=6)
        self.assertAlmostEqual(d('closing_cash', k + 12), 1236.0, places=6)
        self.assertAlmostEqual(d('net_worth', k + 12), 1236.0, places=6)
        # a month's surplus itself: a smaller salary in one month is that much less in the pot
        cut = [{'kind': 'salary', 'member': 'akash', 'from': '2027-02', 'to': 0.0}]
        r2 = L.run(L.base_plans, cut)
        lost = self.base.months[k + 1]['surplus'] - r2.months[k + 1]['surplus']
        self.assertGreater(lost, 4000)
        self.assertAlmostEqual(self.base.months[k + 1]['closing_cash'] - r2.months[k + 1]['closing_cash'], lost, places=6)

    def test_ac5_8_the_ledger_closes_every_month(self):
        """MA-380 AC5-8: each month the pot at the start plus the month's flows is the pot at its end, and every
        year's rounded lines add up to its surplus in the file."""
        for m in self.base.months:
            flows = (m['surplus'] + sum(m['one_offs'].values()) + sum(m['maturities'].values())
                     + sum(m['closed'].values()) + m['pool_cash'] + m['interest'])
            self.assertAlmostEqual(m['opening_cash'] + flows, m['closing_cash'], places=6)
        for run, block in self.out['forecast'].items():
            for r in block['years']:
                for group in ('income', 'spend', 'emis'):
                    self.assertEqual(sum(r[group].values()), r[f'{group}_total'], (run, r['year'], group))
                lines = (r['income_total'] - r['spend_total'] - r['emis_total'] - r['sip'] - r['premium']
                         + sum(r['plans'].values()) - r['to_pot'] + r['from_pot'] + r['from_investments'])
                self.assertEqual(lines, r['surplus'], (run, r['year']))

    def test_ac5_9_debts_run_off_by_payment_and_rate(self):
        """MA-380 AC5-9: a loan with a payment runs off at its rate: £1,000 at 12% paying £100 is £910 after a month
        and £819.10 after two, and its last payment is what is left; one with no rate runs off at 0% (Monzo Flex,
        £375 at £125: three payments); a loan with an end month clears its residue then (HDFC, Jul 2030)."""
        h = copy.deepcopy(self.h)
        car = find(h['debts'], 'car')
        car.update(balance=1000.0, rate=0.12, payment=100.0)
        del car['ends']
        L = ledger(h)
        r = L.run(L.base_plans)
        self.assertAlmostEqual(r.months[0]['balances']['car'], 910.0, places=9)
        self.assertAlmostEqual(r.months[1]['balances']['car'], 819.1, places=9)
        self.assertEqual(r.months[0]['emis']['Car loan · Close Brothers'], 100.0)
        last = max(m['i'] for m in r.months if 'Car loan · Close Brothers' in m['emis'])
        before = r.months[last - 1]['balances']['car']
        self.assertAlmostEqual(r.months[last]['emis']['Car loan · Close Brothers'], before * 1.01, places=9)
        self.assertEqual(r.months[last]['balances']['car'], 0.0)
        flex = [m['emis'].get('Monzo Flex', 0.0) for m in self.base.months[:6]]
        self.assertEqual(flex, [0.0, 125.0, 125.0, 125.0, 0.0, 0.0])
        end = self.L.at('2030-07')
        self.assertIn('Home loan · HDFC (Pune flat)', self.base.months[end]['emis'])
        self.assertEqual(self.base.months[end]['balances']['hdfc'], 0.0)
        self.assertNotIn('Home loan · HDFC (Pune flat)', self.base.months[end + 1]['emis'])
        self.assertAlmostEqual(self.base.months[0]['emis']['Home loan · HDFC (Pune flat)'], 39389.58 / self.L.fx0, places=9)
        self.assertNotIn('Mortgage · Nationwide', self.base.months[0]['emis'])   # its 1 Dec payment is in the balance

    def test_ac5_10_debts_run_off_by_planned_payoff(self):
        """MA-380 AC5-10: a loan with no payment is held, with its draws, and cleared in full at its planned payoff:
        the Tattvam loan, ₹25,88,000 with ₹3,20,000 and ₹6,30,000 drawn, is cleared at ₹35,38,000 in Jan 2030; the
        plan that pays it off is not counted twice."""
        L, base = self.L, self.base
        self.assertEqual(base.months[L.idx(2027, 1)]['balances']['home_loan_1'], 2588000.0)
        self.assertEqual(base.months[L.idx(2027, 3)]['balances']['home_loan_1'], 3538000.0)
        k = L.idx(2030, 1)
        self.assertAlmostEqual(base.months[k]['closed']['Home loan · SBI (Tattvam)'], -3538000.0 / L.fx[k], places=6)
        self.assertEqual(base.months[k]['balances']['home_loan_1'], 0.0)
        self.assertNotIn('plan_spend_11', [p['id'] for p in L.base_plans])
        self.assertIn('plan_spend_11', [p['id'] for p in L.left_out])

    def test_ac5_11_debts_run_off_by_their_pre_emi_schedule(self):
        """MA-380 AC5-11: the pre-EMI loan pays its schedule's pre-EMI (₹16,473.46 now, ₹25,885.95 from Apr 2027
        and ₹33,734.99 from Aug 2027, a year's stages spread through it), holds its balance and is cleared at its
        planned payoff."""
        L, base, name = self.L, self.base, 'Home loan · SBI (Merlin Ivy, pre-EMI)'
        pay = lambda i: base.months[i]['emis'][name] * L.fx[i]
        self.assertAlmostEqual(pay(0), 16473.46, places=6)
        self.assertAlmostEqual(pay(L.idx(2027, 3)), 16473.46, places=6)
        self.assertAlmostEqual(pay(L.idx(2027, 4)), 25885.95, places=6)
        self.assertAlmostEqual(pay(L.idx(2027, 8)), 33734.99, places=6)
        k = L.idx(2030, 1)
        self.assertEqual(base.months[k - 1]['balances']['home_loan_2'], 2312064.0)
        self.assertAlmostEqual(base.months[k]['closed'][name], -2312064.0 / L.fx[k], places=6)
        self.assertNotIn(name, base.months[k + 1]['emis'])

    def test_ac5_12_the_fan_shocks_market_classes_only(self):
        """MA-380 AC5-12: the fan's shocks move only market records: with no shock every path is the plan path; with
        every market record made flat, the seeded fan has no spread; deposits, policies, cash and the PPF are never in
        a shocked group."""
        L = self.L
        still = [{c: [0.0] * (gen.HORIZON_YEARS + 1) for c in gen.VOL} for _ in range(5)]
        for row in L.fan(self.base, still):
            self.assertEqual(row['p10'], row['deterministic'])
            self.assertEqual(row['p90'], row['deterministic'])
        h = copy.deepcopy(self.h)
        for a in h['assets']:
            if a['growth']['method'] not in ('fixed_maturity', 'none'):
                a['growth'] = {'method': 'none', 'rate': None}
        L2 = ledger(h)
        for row in L2.fan(L2.run(L2.base_plans), L2.shocks(40)):
            self.assertEqual(row['p10'], row['p90'], row['year'])
        shocked = {a['id'] for a in L.assets if L.market_class(a)}
        self.assertNotIn('ppf', shocked)
        self.assertFalse(any(L.asset[x]['growth']['method'] in ('fixed_maturity', 'none') for x in shocked))
        spread = self.out['base']['fan'][-1]
        self.assertLess(spread['p10'], spread['p50'])
        self.assertLess(spread['p50'], spread['p90'])

    def test_ac5_13_retirement_and_the_floor_are_made_up_settings(self):
        """MA-380 AC5-13: salaries stop at the made-up retirement months, a pension then pays 4% of its pot a year
        into the month's income, and the floor is the made-up £500 (Q8)."""
        L, base = self.L, self.base
        k = L.idx(2051, 1)
        self.assertGreater(base.months[k - 1]['income']['Akash'], 0)
        self.assertEqual(base.months[k]['income']['Akash'], 0.0)
        self.assertGreater(base.months[k]['income']['Mashu'], 0)
        drawn = sum(L.drawn[a][k] for a in ('workplace_pension_1', 'pension_arun'))
        self.assertAlmostEqual(base.months[k]['income']["Akash's pensions"], drawn, places=6)
        self.assertAlmostEqual(L.drawn['pension_arun'][k], L.values['pension_arun'][k - 1] * 1.06 ** (1 / 12) * 0.04 / 12, places=6)
        self.assertEqual(self.out['settings']['floor_gbp_month'], 500)
        self.assertEqual(self.out['settings']['retire'], {'akash': '2051-01', 'mashu': '2053-01'})

    def test_ac5_16_each_way_covers_the_school_gap(self):
        """MA-380 AC5-16: every way covers the gap the school fees open, and a way tops up only the months the fees
        push under the floor, never one the base was already under (a term's fees): Balanced alone pays exactly the
        gap, month by month, and the pot is the least whole £10 that covers it (£10 less leaves a month short)."""
        out, L = self.out, self.L
        E = gen.Evening(L, paths=5)
        B = E.build()
        gap = dict(B['gap'])
        self.assertGreater(len(gap), 0)
        self.assertEqual([o['covers'] for o in out['rearrange']['options']], [True, True, True])
        isa = next(o for o in B['options'] if o['id'] == 'isa')
        drawn = {m['i']: m['pot_draw'] for m in isa['r'].months if m['pot_draw'] > 0.005}
        self.assertEqual(set(drawn), set(gap))
        for i, d in drawn.items():
            self.assertAlmostEqual(d, gap[i], places=6)
        self.assertEqual(find(out['rearrange']['options'], 'isa')['drawn'], out['rearrange']['gap_total'])
        self.assertTrue(set(drawn) <= E.floor_kept)
        self.assertTrue(B['pot_covers'])
        self.assertFalse(E.caused_gap(B['r0'], L.run(B['S1'], E.pot_change(B['pot']))))
        self.assertTrue(E.caused_gap(B['r0'], L.run(B['S1'], E.pot_change(B['pot'] - 10))))

    def test_ac5_17_the_ways_quote_this_months_budget(self):
        """MA-380 AC5-17: a way's "planned surplus … → …" is December's surplus as household-v5's budget has it: the
        take-home less each category's plan (spend lines and living costs, rounded), the EMIs (debt lines and each
        loan with a payment day no line pays) and the SIP: £8,000 − £1,742 − £2,922 − £91 = £3,245, scenes-v5's
        planned surplus; after the pot, that less its amount."""
        h, fx = self.h, self.h['fx']['rates']['GBPINR']
        dec = next(m for m in h['budget']['months'] if m['month'] == '2026-12')
        cats = {}
        for x in dec['lines']:
            if x['flow'] == 'spend':
                cats[x['category']] = cats.get(x['category'], 0) + x['amount']
        for k, v in h['budget']['living_costs']['items'].items():
            cats[k] = cats.get(k, 0) + v
        jr = lambda x: int(x + 0.5) if x >= 0 else -int(-x + 0.5)
        lines = [x for x in dec['lines'] if x['flow'] == 'debt']
        named = {d.strip() for x in lines for d in x.get('linked', '').split(',')}
        loans = [d for d in h['debts'] if d.get('payment_day') and d.get('payment') and d['id'] not in named]
        emis = jr(sum(x['amount'] for x in lines) + sum(d['payment'] / (fx if d['ccy'] == 'INR' else 1) for d in loans))
        sip = jr(find(h['assets'], 'ppfas')['sip'][0] / fx)
        surplus = jr(sum(dec['income'].values())) - sum(jr(v) for v in cats.values()) - emis - sip
        self.assertEqual((sum(jr(v) for v in cats.values()), emis, sip, surplus), (1742, 2922, 91, 3245))
        self.assertEqual(surplus, load(SCENES)['budget_close']['surplus_plan'])
        pot = int(re.search(r'£(\d+) a month into a School fees pot', self.out['rearrange']['options'][0]['changes'][0]).group(1))
        words = f'planned surplus £{surplus:,} → £{surplus - pot:,}'
        self.assertIn(words, self.out['rearrange']['options'][0]['changes'][0])
        audit = next(c for c in self.out['conversation'] if isinstance(c.get('audit'), list))['audit'][1]
        self.assertIn(words, audit)
        self.assertEqual(sum('planned surplus' in t for t in re.findall(r'"[^"]*"', PLANS.read_text(encoding='utf-8'))), 2)

    # --- AC4: the projection starts where Home's hero does ------------------------------------------------------
    def test_ac4_1_base_start_is_net_worth_at_the_clock(self):
        """MA-380 AC4-1: base.start is household-v5's net worth at the clock as sums.ts works it out (owned and owed
        each in pounds at the day's rate and rounded once, every record not stale), the clock's figure and the
        scenes' start."""
        fx = self.h['fx']['rates']['GBPINR']
        gbp = lambda amount, ccy: amount if ccy == 'GBP' else amount / fx
        own = sum(gbp(a['value'], a['ccy']) for a in self.h['assets'] if not a.get('stale'))
        owe = sum(gbp(d['balance'], d['ccy']) for d in self.h['debts'] if not d.get('stale'))
        self.assertEqual(self.out['base']['start'], round(own) - round(owe))
        self.assertEqual(self.out['clock']['net_worth_today'], self.out['base']['start'])
        self.assertEqual(self.out['base']['start'], load(SCENES)['expect']['start']['net_gbp'])

    def test_ac4_2_a_record_moves_the_start(self):
        """MA-380 AC4-2: £1,000 more in a cash record moves the start by £1,000; a record marked stale leaves it."""
        start = self.L.start_net()
        h = copy.deepcopy(self.h)
        find(h['assets'], 'cash_1')['value'] += 1000
        self.assertEqual(ledger(h).start_net(), start + 1000)
        h = copy.deepcopy(self.h)
        find(h['assets'], 'cash_2')['stale'] = True
        self.assertEqual(ledger(h).start_net(), start - round(find(self.h['assets'], 'cash_2')['value']))

    def test_ac4_3_the_path_starts_at_the_start(self):
        """MA-380 AC4-3: the plan path's first month is today's net worth and that month's own movement, with no
        jump: the records' growth and maturing, the debts' run-off and the pot's flows (its surplus, maturities and
        interest) add up to it; the pot's opening, already in the cash records, is never added. Home's chart starts
        from the same records."""
        L, m0 = self.L, self.base.months[0]
        own, prop, owe = L.start_parts()
        grew = sum((L.values[a['id']][0] - a['value']) / (L.fx0 if a['ccy'] == 'INR' else 1)
                   for a in L.assets if a['id'] in L.values and a['id'] not in L.dynamic)
        grew += sum((m0['held'][x] - L.asset[x]['value']) / (L.fx0 if L.asset[x]['ccy'] == 'INR' else 1) for x in L.dynamic)
        pot = m0['surplus'] + sum(m0['one_offs'].values()) + sum(m0['maturities'].values()) + m0['interest']
        self.assertAlmostEqual(m0['closing_cash'] - L.pot_open, pot, places=6)
        self.assertAlmostEqual(self.base.nw[0], own + grew + pot - m0['owed'], places=6)
        self.assertGreater(L.pot_open, 4000)               # what a jump would have added
        start = self.out['base']['start']
        today = self.out['home_charts']['today']
        self.assertEqual(round(own) - round(owe), start)
        self.assertEqual(today['invested'], round(own - prop))
        self.assertEqual(today['owed'], round(owe))

    # --- the file -------------------------------------------------------------------------------------------------
    def test_file_1_generator_output_is_the_committed_file(self):
        """MA-380 AC5-14: the generator's output is the committed file byte for byte, in 30 s or less, and the file
        is 250 KB or less; the web copy is the same bytes."""
        t = time.monotonic()
        done = subprocess.run([sys.executable, '-I', str(GENERATOR)], cwd=ROOT, capture_output=True, timeout=120)
        took = time.monotonic() - t
        self.assertEqual(done.returncode, 0, done.stderr.decode()[-500:])
        self.assertEqual(done.stdout, PLANS.read_bytes())
        self.assertLessEqual(took, 30.0)
        self.assertLessEqual(len(PLANS.read_bytes()), 250 * 1024)
        self.assertEqual((WEB / 'future-plans-v5.json').read_bytes(), PLANS.read_bytes())

    def test_file_2_blocks_and_shapes(self):
        """MA-380 AC5-15: the contract's blocks and shapes: base is {when, after, start, fan}, each fan row a year's
        p10, p50, p90 and plan path, 2026 to 2056; one assumption per growth class and the pot; plan items and
        milestones in household.ts's shapes."""
        out = self.out
        self.assertEqual(out['schema'], 'future-plans-v5')
        self.assertEqual(list(out), BLOCKS)
        self.assertEqual(set(out['base']), {'when', 'after', 'start', 'fan'})
        fans = [out['base']['fan'], out['runs']['R1']['fan'], out['evening2']['wedding']['fan']]
        for fan in fans:
            self.assertEqual([r['year'] for r in fan], list(range(2026, 2057)))
            for r in fan:
                self.assertEqual(set(r), FAN_ROW)
                self.assertLessEqual(r['p10'], r['p50'])
                self.assertLessEqual(r['p50'], r['p90'])
        self.assertEqual([a['id'] for a in out['assumptions']], CLASSES)
        for a in out['assumptions']:
            self.assertEqual(set(a), {'id', 'name', 'rate', 'source', 'why'})
        for p in out['plan_items']:
            self.assertLessEqual(set(p), {'id', 'what', 'ccy', 'amount', 'when', 'repeat', 'until'})
            self.assertTrue({'id', 'what', 'ccy', 'amount', 'when', 'repeat'} <= set(p))
        for m in out['milestones']:
            self.assertLessEqual(set(m), {'when', 'what', 'amount', 'frees'})
            self.assertRegex(m['when'], r'^\d{4}-\d{2}-\d{2}$')
        self.assertEqual(sorted(out['forecast']), ['R1', 'R2', 'W'])
        self.assertEqual(len(out['home_charts']['months']), 361)

    def test_file_3_the_scenes_name_their_hosts(self):
        """MA-380 AC3-14: the Plans scenes' hosts are named by their ids: the extension, the bonus and the car in
        plans.existing and plan_items, the dependant's monthly plan as the school fees, and the admin speaks; a
        household without a host is refused, naming it."""
        out = self.out
        self.assertEqual([p['id'] for p in out['plans']['existing']], ['extension', 'bonus', 'car2'])
        self.assertEqual([p['id'] for p in out['plan_items']], ['extension', 'bonus', 'car2'])
        school = out['plans']['schooling']
        rec = find(self.h['plans'], school['id'])
        self.assertEqual((rec['dependant'], rec['repeat'], rec['amount']), ('rishi', 'monthly', 1500.0))
        self.assertIn(school['id'], out['runs']['R1']['plans'])
        self.assertEqual(out['impact']['plan'], school['id'])
        self.assertEqual({c['who'] for c in out['conversation']} - {'MyPaisa'}, {'Akash'})
        for pid in ('extension', 'bonus', 'car2'):
            h = copy.deepcopy(self.h)
            h['plans'] = [p for p in h['plans'] if p['id'] != pid]
            with self.assertRaises(SystemExit) as caught:
                ledger(h)
            self.assertIn(pid, str(caught.exception))

    def test_file_4_public_repo_rules(self):
        """MA-380 AC6-1: no string or key holds five digits in a row and no run of nine digits appears anywhere; the
        writer refuses each planted fault and a file over 250 KB."""
        def runs(v, p, found):
            if isinstance(v, dict):
                for k, x in v.items():
                    if re.search(r'\d{5}', str(k)):
                        found.append(f'{p}.{k} (key)')
                    runs(x, f'{p}.{k}', found)
            elif isinstance(v, list):
                for i, x in enumerate(v):
                    runs(x, f'{p}[{i}]', found)
            elif isinstance(v, str) and re.search(r'\d{5}', v):
                found.append(p)
            return found
        self.assertEqual(runs(self.out, '$', []), [])
        self.assertIsNone(re.search(r'\d{9}', PLANS.read_text(encoding='utf-8')))
        small = {'a': 1}
        self.assertTrue(gen.render(small).endswith(b'\n'))
        for planted in ({'note': 'ref 12345'}, {'k_12345': 1}, {'n': 123456789}, {'x': 'y' * (250 * 1024)}):
            with self.assertRaises(SystemExit):
                gen.render(planted)

    def test_file_5_reads_the_household_beside_it(self):
        """MA-380 AC6-2: the generator reads household-v5.json from its own folder, whatever the working folder."""
        self.assertEqual(gen.SOURCE, HERE / 'household-v5.json')
        done = subprocess.run([sys.executable, '-I', str(GENERATOR)], cwd='/', capture_output=True, timeout=120)
        self.assertEqual(done.returncode, 0, done.stderr.decode()[-500:])
        self.assertEqual(done.stdout, PLANS.read_bytes())


if __name__ == '__main__':
    unittest.main(verbosity=1)

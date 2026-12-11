"""Tests for household-v5 (MA-378): the figure set (AC1) and the local overlay adapter (AC2). Stdlib only.

Run: python3 -I docs/design/figures/test_household_v5.py

Each refusal case mutates a copy and expects the refusal it names, and the unmutated copy is shown to pass first, so a
case fails on its own fault and never on the harness's (lessons 3 and 16).
"""
from __future__ import annotations

import copy
from datetime import date
import importlib.util
import itertools
import json
import re
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
V5 = HERE / 'household-v5.json'
V4 = HERE / 'household-v4.json'
GENERATOR = HERE / 'make_household_v5.py'
TOOL = HERE / 'household_v5.py'
FIXTURE = HERE / 'fixtures' / 'real-shaped-household.json'

_spec = importlib.util.spec_from_file_location('household_v5', TOOL)
hv5 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(hv5)

V4_ASSET_IDS = ['balanced', 'nasdaq', 'robotics', 'silver', 'pot', 'home', 'saver', 'pension_arun', 'sipp_asha', 'pune',
                'sbi_fd', 'ppf', 'lic', 'ppfas', 'infosys', 'nre']
V4_DEBT_IDS = ['mortgage', 'car', 'hdfc', 'card']
V4_PLAN_IDS = ['extension', 'bonus', 'car2']
MA380_PLAN_IDS = ['plan_spend_19']
# The v4 fields MA-380 rolls forward to v5's clock (Arun's Q1); every other v4 field is kept as it was.
ROLLED_FORWARD = {('home', 'valuation_due'), ('mortgage', 'balance'), ('mortgage', 'payments_made'),
                  ('car', 'balance'), ('car', 'payments_made'), ('hdfc', 'balance'), ('hdfc', 'payments_made'),
                  ('card', 'statement'), ('card', 'next_statement')}


def run(*args: str, cwd: Path | None = None) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, '-I', *args], check=False, capture_output=True, text=True, timeout=120, cwd=cwd)


def load(path: Path) -> dict:
    return json.loads(path.read_text(encoding='utf-8'))


class FigureSet(unittest.TestCase):
    """MA-378 AC1: the committed figure set household-v5."""

    @classmethod
    def setUpClass(cls):
        cls.data = load(V5)
        cls.v4 = load(V4)
        cls.tmp = tempfile.TemporaryDirectory()

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def check_copy(self, data: dict, name: str) -> subprocess.CompletedProcess:
        path = Path(self.tmp.name) / f'{name}.json'
        path.write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding='utf-8')
        return run(str(TOOL), 'check', str(path))

    def test_ac1_1_generator_output_is_the_committed_file(self):
        """MA-378-AC1-1: the generator's stdout is household-v5.json byte for byte, final newline included."""
        out = subprocess.run([sys.executable, '-I', str(GENERATOR)], check=False, capture_output=True, timeout=120)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(out.stdout, V5.read_bytes())

    def test_ac1_2_check_passes_the_committed_file(self):
        """MA-378-AC1-2: check passes household-v5.json, run from anywhere with an absolute path."""
        r = run(str(TOOL), 'check', str(V5), cwd=Path(self.tmp.name))
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('OK', r.stdout)
        self.assertEqual(hv5.check(self.data), [])

    def test_ac1_3_check_refuses_a_broken_total(self):
        """MA-378-AC1-3: a member's total moved by 1,000, and the whole's, are each refused."""
        self.assertEqual(self.check_copy(self.data, 'clean').returncode, 0)
        bad = copy.deepcopy(self.data)
        bad['totals']['by_member']['akash']['INR']['own'] += 1000
        r = self.check_copy(bad, 'broken-member-total')
        self.assertEqual(r.returncode, 1)
        self.assertIn('$.totals.by_member.akash.INR.own', r.stderr)
        bad = copy.deepcopy(self.data)
        bad['totals']['by_ccy']['GBP']['net'] -= 1
        r = self.check_copy(bad, 'broken-ccy-total')
        self.assertEqual(r.returncode, 1)
        self.assertIn('$.totals.by_ccy.GBP.net', r.stderr)
        bad = copy.deepcopy(self.data)
        bad['budget']['months'][2]['household_left'] += 5
        r = self.check_copy(bad, 'broken-budget-total')
        self.assertEqual(r.returncode, 1)
        self.assertIn('household_left', r.stderr)
        bad = copy.deepcopy(self.data)
        bad['assets'][0]['value'] += 1000  # a record moved with its total left as it was
        r = self.check_copy(bad, 'moved-record')
        self.assertEqual(r.returncode, 1)
        self.assertIn('$.totals.by_member.akash.INR.own', r.stderr)

    def test_ac1_4_check_refuses_a_share_sum_of_99_99(self):
        """MA-378-AC1-4: thirds that sum to 99.99 are refused; the real thirds (33.34, 33.33, 33.33) pass."""
        bad = copy.deepcopy(self.data)
        flat = next(a for a in bad['assets'] if a['id'] == 'property_1')
        self.assertEqual(flat['owners'], [['akash', 33.34], ['mashu', 33.33], ['mani', 33.33]])
        flat['owners'][2][1] = 33.32
        r = self.check_copy(bad, 'share-99-99')
        self.assertEqual(r.returncode, 1)
        self.assertIn('owners sum to 99.99', r.stderr)

    def test_ac1_5_check_refuses_a_dangling_id(self):
        """MA-378-AC1-5: a linked, paid_from, joint holder, owner, dependant or schedule id that does not exist."""
        cases = [
            ('linked', lambda d: next(x for x in d['debts'] if x['id'] == 'home_loan_1').update(linked='no_such_flat'),
             "linked id 'no_such_flat' does not exist"),
            ('linked-in-a-list', lambda d: next(p for p in d['plans'] if ',' in p.get('linked', '')).update(
                linked='home_loan_1, gone_loan'), "linked id 'gone_loan' does not exist"),
            ('paid-from', lambda d: next(x for x in d['debts'] if x['id'] == 'home_loan_2').update(paid_from='ghost'),
             "'ghost' is not a member"),
            ('joint-holder', lambda d: next(a for a in d['assets'] if a.get('joint_holders')).update(
                joint_holders=['ghost']), "'ghost' is not a member"),
            ('owner', lambda d: d['assets'][5]['owners'][0].__setitem__(0, 'ghost'), "'ghost' is not a member"),
            ('income-linked', lambda d: d['income'][2].update(linked='mis_9'), "linked id 'mis_9' does not exist"),
            ('dependant-plan', lambda d: d['dependants'][0]['plans'].append('plan_spend_99'),
             "'plan_spend_99' does not exist"),
            ('schedule-property', lambda d: d['payment_schedules']['property_1'].update(property='property_9'),
             "property 'property_9' is not an asset"),
            ('budget-line-linked', lambda d: d['budget']['months'][1]['lines'][0].update(linked='car_loan_9'),
             "linked id 'car_loan_9' does not exist"),
        ]
        for name, mutate, expect in cases:
            with self.subTest(name):
                bad = copy.deepcopy(self.data)
                mutate(bad)
                r = self.check_copy(bad, f'dangling-{name}')
                self.assertEqual(r.returncode, 1, name)
                self.assertIn(expect, r.stderr)

    def test_ac1_6_check_fails_closed(self):
        """MA-378-AC1-6: a file it cannot parse exits 2; a key the schema does not name, or one missing, exits 1."""
        broken = Path(self.tmp.name) / 'not-json.json'
        broken.write_text('{"schema": "household-v5",', encoding='utf-8')
        self.assertEqual(run(str(TOOL), 'check', str(broken)).returncode, 2)
        self.assertEqual(run(str(TOOL), 'check', str(Path(self.tmp.name) / 'missing.json')).returncode, 2)
        bad = copy.deepcopy(self.data)
        bad['assets'][0]['policy_number'] = 'x'
        r = self.check_copy(bad, 'unknown-key')
        self.assertEqual(r.returncode, 1)
        self.assertIn('$.assets[0].policy_number: a key the schema does not name', r.stderr)
        bad = copy.deepcopy(self.data)
        del bad['pot_projection']
        r = self.check_copy(bad, 'missing-block')
        self.assertEqual(r.returncode, 1)
        self.assertIn('$.pot_projection: missing', r.stderr)

    def test_ac1_7_the_real_households_shape(self):
        """MA-378-AC1-7: the real household's records, by kind and owner pattern, before v4's extras."""
        extras = set(V4_ASSET_IDS) | set(V4_DEBT_IDS)
        mirror = [a for a in self.data['assets'] if a['id'] not in extras]
        debts = [d for d in self.data['debts'] if d['id'] not in extras]

        def pattern(r):
            return '+'.join(f'{o}' if p == 100 else f'{o}:part' for o, p in r['owners']) + (
                '/joint:' + ','.join(r['joint_holders']) if r.get('joint_holders') else '')

        plans = [p for p in self.data['plans'] if p['id'] not in V4_PLAN_IDS + MA380_PLAN_IDS]
        self.assertEqual(len(mirror), 77)
        self.assertEqual(len(debts), 6)
        self.assertEqual(len(self.data['income']), 6)
        self.assertEqual(len(plans), 30)
        self.assertEqual(len(self.data['budget']['months']), 7)
        self.assertEqual(sum(len(m['lines']) for m in self.data['budget']['months']), 86)
        self.assertEqual(Counter(a['kind'] for a in mirror), Counter({
            'fixed_deposit': 21, 'share': 22, 'savings_account': 13, 'endowment': 5, 'mis': 3, 'property': 2,
            'cash': 2, 'workplace_pension': 2, 'mutual_fund': 2, 'kvp': 1, 'ulip': 1, 'nps': 1, 'rent_deposit': 1,
            'property_under_construction': 1}))
        self.assertEqual(Counter(pattern(a) for a in mirror), Counter({
            'akash': 31, 'mani': 24, 'mani/joint:akash': 9, 'mashu': 4, 'akash:part+mashu:part': 7,
            'akash:part+mashu:part+mani:part': 2}))
        self.assertEqual(sum(1 for a in mirror if a.get('stale')), 6)
        self.assertEqual(Counter(d['kind'] for d in debts),
                         Counter({'home_loan': 2, 'personal_loan': 2, 'car_loan': 1, 'bnpl': 1}))
        self.assertEqual(Counter(p['type'] for p in plans),
                         Counter({'spend': 18, 'income': 4, 'loan_draw': 3, 'change_flow': 4, 'event': 1}))
        self.assertEqual(Counter(i['every'] for i in self.data['income']), Counter({'month': 5, 'quarter': 1}))
        self.assertEqual(sum(len(p.get('terms', [])) for p in self.data['plans']), 32)

    def test_ac1_8_owner_decisions(self):
        """MA-378-AC1-8: members, thirds, the home loans, the mother's joint holdings and the growth methods."""
        d = self.data
        self.assertEqual([(m['id'], m['name'], m['access']) for m in d['members']],
                         [('akash', 'Akash', 'admin'), ('mashu', 'Mashu', 'standard'), ('mani', 'Mani', 'standard')])
        self.assertTrue(d['members'][0]['admin'])
        self.assertEqual([(x['id'], x['name'], x['of']) for x in d['dependants']],
                         [('rishi', 'Rishi', ['akash', 'mashu'])])
        thirds = [a for a in d['assets'] if a['kind'].startswith('property') and len(a['owners']) == 3]
        self.assertEqual(len(thirds), 2)
        for a in thirds:
            self.assertEqual(a['owners'], [['akash', 33.34], ['mashu', 33.33], ['mani', 33.33]])
        loans = [x for x in d['debts'] if x['kind'] == 'home_loan' and x['id'] != 'hdfc']
        self.assertEqual(len(loans), 2)
        for x in loans:
            self.assertEqual((x['owners'], x['paid_from']), ([['akash', 100]], 'akash'))
        for a in d['assets']:
            if a.get('joint_holders'):
                self.assertEqual((a['owners'], a['joint_holders']), ([['mani', 100]], ['akash']), a['id'])
        want = {'endowment': 'fixed_maturity', 'ulip': 'fixed_maturity', 'fixed_deposit': 'fixed_maturity',
                'mis': 'fixed_maturity', 'kvp': 'fixed_maturity', 'workplace_pension': 'valuation_xirr',
                'nps': 'valuation_xirr', 'property': 'valuation_cagr', 'property_under_construction': 'valuation_cagr',
                'cash': 'none', 'savings_account': 'none', 'rent_deposit': 'none', 'oeic': 'default',
                'etf': 'default', 'commodity_etc': 'default', 'sipp': 'default', 'ppf': 'default',
                'fixed_saver': 'fixed_maturity'}
        for a in d['assets']:
            g = a['growth']
            if a['kind'] in want:
                self.assertEqual(g['method'], want[a['kind']], a['id'])
            else:
                self.assertIn(g['method'], ('xirr', 'default'), a['id'])
            if g['method'] in ('fixed_maturity', 'none'):
                self.assertIsNone(g['rate'], a['id'])
            if g['method'] == 'default' or g['method'] == 'valuation_cagr':
                self.assertEqual(g['rate'], 0.06, a['id'])
        pot = d['pot_projection']
        self.assertEqual((pot['growth']['method'], pot['growth']['annual']), ('simple_interest', 0.03))
        months = pot['months']
        for prev, cur in itertools.pairwise(months):  # interest on principal only, never on interest
            self.assertAlmostEqual(cur['interest_to_date_inr'] - prev['interest_to_date_inr'],
                                   prev['principal_inr'] * 0.03 / 12, delta=0.02)

    def test_ac1_9_v4_scene_records_kept(self):
        """MA-378-AC1-9: v4's assets and debts keep their ids and figures; owners arun -> akash, asha -> mashu."""
        remap = {'arun': 'akash', 'asha': 'mashu'}
        by_id = {r['id']: r for r in self.data['assets'] + self.data['debts']}
        for old in self.v4['assets'] + self.v4['debts']:
            new = by_id[old['id']]
            self.assertEqual(new['owners'], [[remap[o], p] for o, p in old['owners']], old['id'])
            for k, v in old.items():
                if k in ('owners', 'balance_after', 'balance_after_nov_emi', 'balance_note'):
                    continue
                if (old['id'], k) in ROLLED_FORWARD:  # MA-380 rolls these to v5's clock; MA-380-AC3 tests them
                    continue
                self.assertEqual(new[k], v, f'{old["id"]}.{k}')
        self.assertEqual(self.v4['totals_after_correction']['net_gbp'], 457951)  # v4 itself left as it was
        self.assertNotIn('check_ins', self.data)
        self.assertNotIn('statements_oct', self.data)

    def test_ac1_10_public_repo_rules(self):
        """MA-378-AC1-10: no string or key with 5 digits in a row, every account short, figures as numbers."""
        found = []

        def walk(v, p):
            if isinstance(v, dict):
                for k, x in v.items():
                    if re.search(r'\d{5}', k):
                        found.append(f'{p}.{k} (key)')
                    if k == 'account' and not re.fullmatch(r'\D*\d{0,4}', x):
                        found.append(f'{p}.account')
                    walk(x, f'{p}.{k}')
            elif isinstance(v, list):
                for i, x in enumerate(v):
                    walk(x, f'{p}[{i}]')
            elif isinstance(v, str) and re.search(r'\d{5}', v):
                found.append(p)

        walk(self.data, '$')
        self.assertEqual(found, [])
        # the scan bites: a planted run is found
        found.clear()
        walk({'account': 'SB 123456', 'note': 'ref 12345', 'ref_12345': 1}, '$')
        self.assertEqual(sorted(found), ['$.account', '$.account', '$.note', '$.ref_12345 (key)'])
        people = {m['name'] for m in self.data['members']} | {x['name'] for x in self.data['dependants']}
        self.assertEqual(people, {'Akash', 'Mashu', 'Mani', 'Rishi'})


class RolledForward(unittest.TestCase):
    """MA-380 AC3: v4's extras rolled forward to v5's clock (Wed 2 Dec), and v4's plan items carried (Arun's Q1 to Q3)."""

    @classmethod
    def setUpClass(cls):
        cls.data = load(V5)
        cls.v4 = load(V4)
        cls.by_id = {r['id']: r for r in cls.data['assets'] + cls.data['debts'] + cls.data['plans']}
        cls.old = {r['id']: r for r in cls.v4['assets'] + cls.v4['debts']}

    def test_ac3_1_every_emi_due_to_today_on_each_v4_loan(self):
        """MA-380 AC3-1: each v4 loan takes every payment due after v4's balance date up to and including v5's today,
        by v4's method (a month's interest on the balance, less the payment): the mortgage two (1 Nov, 1 Dec), the
        car one (20 Nov), HDFC one (5 Nov; its 5 Dec EMI is still to come), landing on v4's own balance after November."""
        today = date.fromisoformat(self.data['clock']['today'])
        counts = {}
        for rid in ('mortgage', 'car', 'hdfc'):
            old, new = self.old[rid], self.by_id[rid]
            due, d = [], date.fromisoformat(old['balance_after'])
            while True:  # the next payment day, a month on, counted while on or before today
                d = date(d.year + d.month // 12, d.month % 12 + 1, int(old['payment_day']))
                if d > today:
                    break
                due.append(d)
            balance = old['balance']
            for _ in due:
                balance = round(balance + round(balance * old['rate'] / 12, 2) - old['payment'], 2)
            self.assertEqual(new['balance'], balance, rid)
            self.assertEqual(new['payments_made'], old['payments_made'] + len(due), rid)
            self.assertEqual((new['payment'], new['rate'], new['ends']), (old['payment'], old['rate'], old['ends']))
            counts[rid] = len(due)
        self.assertEqual(counts, {'mortgage': 2, 'car': 1, 'hdfc': 1})
        self.assertEqual(self.by_id['hdfc']['balance'], self.old['hdfc']['balance_after_nov_emi'])

    def test_ac3_2_the_card_statement_of_1_nov_is_paid(self):
        """MA-380 AC3-2: the card's Sun 1 Nov statement (v4's £1,458) is shown paid in full; the next is Tue 1 Dec's;
        nothing is owed on the card today."""
        card = self.by_id['card']
        bill = self.v4['statements_oct']['barclaycard_nov']
        self.assertEqual(card['statement'], {'date': '2026-11-01', 'balance': 1458.0, 'minimum': 25.0,
                                             'due': '2026-11-20', 'paid': 'in full'})
        self.assertEqual((card['statement']['balance'], card['statement']['due']), (bill['balance'], bill['due']))
        self.assertEqual(card['next_statement'], {'date': '2026-12-01', 'due': '2026-12-20'})
        self.assertEqual(card['balance'], 0)

    def test_ac3_3_valuations_against_the_clock(self):
        """MA-380 AC3-3: Home's valuation is due after today; the Pune flat's stays overdue."""
        today = self.data['clock']['today']
        self.assertEqual(today, '2026-12-02')
        self.assertGreater(self.by_id['home']['valuation_due'], today)
        self.assertEqual(self.by_id['home']['valuation_due'], '2026-12-06')
        self.assertLess(self.by_id['pune']['valuation_due'], today)

    def test_ac3_4_v4_plan_items_carried(self):
        """MA-380 AC3-4: v4's three plan items keep their ids and figures, positive as v5's plans are; the bonus is
        Mashu's; check passes them."""
        old = {p['id']: p for p in self.v4['projection']['plan_items']}
        self.assertEqual(sorted(old), sorted(V4_PLAN_IDS))
        for pid, (type_, member) in {'extension': ('spend', 'akash'), 'bonus': ('income', 'mashu'),
                                     'car2': ('spend', 'akash')}.items():
            new = self.by_id[pid]
            self.assertEqual((new['type'], new['member_id']), (type_, member), pid)
            self.assertEqual(new['amount'], abs(old[pid]['amount']), pid)
            self.assertEqual((new['when'], new['repeat'], new['ccy']),
                             (old[pid]['when'], old[pid]['repeat'], old[pid]['ccy']), pid)
            self.assertEqual(new.get('until'), old[pid].get('until'), pid)
        self.assertEqual(self.by_id['bonus']['what'], "Mashu's annual bonus")
        self.assertNotIn('Asha', json.dumps(self.data))

    def test_ac3_5_rishis_schooling_is_a_fourth_plan(self):
        """MA-380 AC3-5: the chat's £1,500 a month for schooling (Arun, 2 Dec 2026, cut from £4,000) is Rishi's fourth
        plan, beside his three school fees."""
        rishi = self.data['dependants'][0]
        self.assertEqual(len(rishi['plans']), 4)
        p = self.by_id[rishi['plans'][-1]]
        self.assertEqual((p['amount'], p['ccy'], p['repeat'], p['when'], p['until'], p['dependant']),
                         (1500.0, 'GBP', 'monthly', '2029-01', '2041-07', 'rishi'))
        self.assertEqual((p['source_text'], p['growth_note']),
                         ("Add £1,500 a month for my kid's schooling", 'fees rise 4.5% a year'))
        self.assertEqual([self.by_id[x]['dependant'] for x in rishi['plans']], ['rishi'] * 4)

    def test_ac3_7_aviva_pension_grows_at_the_default(self):
        """MA-380 AC3-7 (Arun, 2 Dec 2026): Workplace pension · Aviva has no rate, so it grows at the 6% default; its
        note says so and cites the owner; its two valuations stay; check refuses nothing about it."""
        a = self.by_id['workplace_pension_1']
        self.assertEqual(a['name'], 'Workplace pension · Aviva')
        g = a['growth']
        self.assertEqual((g['method'], g['rate'], g['valuations']), ('valuation_xirr', None, 2))
        self.assertIn('default 6%', g['note'])
        self.assertIn('the owner, 2 Dec 2026', g['note'])
        self.assertEqual(self.data['growth_policy']['default_rate'], 0.06)
        self.assertEqual(len(g['cashflows']), 2)
        # no valuation_xirr record carries a rate above the default's reach (the 18.79% that compounded to millions)
        for x in self.data['assets']:
            if x['growth']['method'] == 'valuation_xirr' and x['growth']['rate'] is not None:
                self.assertLess(x['growth']['rate'], 0.12, x['id'])

    def test_ac3_6_the_roll_forward_draws_no_random_figure(self):
        """MA-380 AC3-6: everything outside the rolled fields and the new plans is as MA-378 drew it: the records
        that are not v4's, the budget and the pot (their first and last figures pinned)."""
        months = self.data['budget']['months']
        self.assertEqual(months[0]['household_left'], 5262.5)
        self.assertEqual(self.data['fx']['rates']['GBPINR'], 110.18)
        self.assertEqual(self.data['pot_projection']['years'][-1]['year'], 2040)
        self.assertEqual(len([a for a in self.data['assets'] if a['id'] not in V4_ASSET_IDS]), 77)


class Flows(unittest.TestCase):
    """MA-110: a record's own dated flows, in the form the seed reads (Arun's answers A1 and A2, 11 Dec 2026)."""

    @classmethod
    def setUpClass(cls):
        cls.data = load(V5)
        cls.by_id = {r['id']: r for r in cls.data['assets'] + cls.data['debts']}
        cls.tmp = tempfile.TemporaryDirectory()

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def check_copy(self, data: dict, name: str) -> subprocess.CompletedProcess:
        path = Path(self.tmp.name) / f'{name}.json'
        path.write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding='utf-8')
        return run(str(TOOL), 'check', str(path))

    def test_ma110_ppfas_flows_are_its_46_monthly_sips(self):
        """MA-110 (Arun's answer A2, 11 Dec 2026): ppfas's flows are its SIP, derived for this made-up set only:
        ₹10,000 put in on the 10th of every month from Jan 2023 to Oct 2026, 46 pay-ins adding up to what it says was
        invested, whose XIRR with its value on the day its growth runs to is its 10.69%. Every other record's flows
        stay empty."""
        a = self.by_id['ppfas']
        g = a['growth']
        flows = g['flows']
        self.assertEqual(len(flows), 46)
        self.assertEqual(flows[0], ['2023-01-10', 10000])
        self.assertEqual(flows[-1], ['2026-10-10', 10000])
        days = [date.fromisoformat(d) for d, _ in flows]
        self.assertEqual({d.day for d in days}, {10})
        self.assertEqual(len({(d.year, d.month) for d in days}), 46)
        self.assertEqual(sum(amount for _, amount in flows), a['invested'])
        end = date.fromisoformat(g['to'])
        cash = [(d, -amount) for d, (_, amount) in zip(days, flows)] + [(end, a['value'])]

        def npv(r: float) -> float:
            return sum(v / (1 + r) ** ((d - days[0]).days / 365.25) for d, v in cash)

        lo, hi = -0.99, 10.0  # this test's own XIRR: 365.25-day years, by bisection
        for _ in range(200):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if npv(mid) > 0 else (lo, mid)
        self.assertEqual(round(mid, 4), g['rate'])
        self.assertEqual(g['rate'], 0.1069)
        others = [x['id'] for x in self.data['assets'] if x['id'] != 'ppfas' and x['growth'].get('flows')]
        self.assertEqual(others, [])

    def test_ma110_check_reads_both_flow_forms_and_refuses_any_other(self):
        """MA-110 (Arun's answer A1, 11 Dec 2026): a flow is [date, amount], [date, amount, units] or
        {date, amount, units?}, positive put in and negative taken out; check passes each form, and refuses a zero
        amount, a day that is not YYYY-MM-DD, any other shape, units that are not more than zero, and a day after the
        clock's today, naming the flow's path and never its value."""
        def with_flows(flows):
            d = copy.deepcopy(self.data)
            next(a for a in d['assets'] if a['id'] == 'nasdaq')['growth']['flows'] = flows
            return d

        where = next(i for i, a in enumerate(self.data['assets']) if a['id'] == 'nasdaq')
        good = [['2024-05-01', 1200], ['2024-06-01', 1250.5, 3.25], ['2024-07-01', -400, 1],
                {'date': '2024-08-01', 'amount': 300}, {'date': '2024-09-01', 'amount': -90.25, 'units': 0.5},
                {'date': '2024-10-01', 'amount': 75, 'units': None}, ['2024-11-01', 50.25, None], ['2024-11-02', 1.1]]
        r = self.check_copy(with_flows(good), 'flows-both-forms')
        self.assertEqual(r.returncode, 0, r.stderr)
        cases = [
            ('zero', ['2024-05-01', 0], 'its amount is a number other than zero'),
            ('amount-text', ['2024-05-01', '73519'], 'its amount is a number other than zero'),
            ('day-shape', ['01/05/2024', 73519], 'its date is not a day, YYYY-MM-DD'),
            ('no-such-day', ['2024-02-30', 73519], 'its date is not a day, YYYY-MM-DD'),
            ('one-part', ['2024-05-01'], 'expected [date, amount]'),
            ('four-parts', ['2024-05-01', 73519, 1, 2], 'expected [date, amount]'),
            ('no-amount', {'date': '2024-05-01'}, 'expected [date, amount]'),
            ('extra-key', {'date': '2024-05-01', 'amount': 73519, 'fee': 1}, 'expected [date, amount]'),
            ('a-string', '2024-05-01 73519', 'expected [date, amount]'),
            ('units-zero', ['2024-05-01', 73519, 0], 'its units are a number more than zero'),
            ('units-negative', {'date': '2024-05-01', 'amount': -73519, 'units': -2}, 'its units are a number more'),
            ('after-today', ['2026-12-03', 73519], "dated after the clock's today"),
            ('three-places', ['2024-05-01', 73519.125], 'its amount has at most two decimal places'),
            ('three-places-object', {'date': '2024-05-01', 'amount': -73519.001}, 'at most two decimal places'),
        ]
        for name, flow, expect in cases:
            with self.subTest(name):
                r = self.check_copy(with_flows([['2024-04-01', 100], flow]), f'flow-{name}')
                self.assertEqual(r.returncode, 1, name)
                self.assertIn(f'$.assets[{where}]', r.stderr)
                self.assertIn('growth.flows[1]', r.stderr)
                self.assertIn(expect, r.stderr)
                self.assertNotIn('73519', r.stderr)


    def with_flow(self, record_id: str, flow, **changes):
        d = copy.deepcopy(self.data)
        a = next(a for a in d['assets'] if a['id'] == record_id)
        a['growth']['flows'] = [flow]
        a.update(changes)
        return d

    def test_ma110_check_refuses_nan_and_infinity(self):
        """MA-110 (R1-a3): NaN, Infinity and -Infinity are not JSON numbers and the seed refuses them; check refuses
        them in the file (exit 2, as a file it cannot parse) and as figures handed to it (a fault, never a number)."""
        for name, bad in (('nan', float('nan')), ('inf', float('inf')), ('-inf', float('-inf'))):
            with self.subTest(name):
                data = self.with_flow('nasdaq', ['2024-05-01', bad])
                r = self.check_copy(data, f'constant-{name}')
                self.assertEqual(r.returncode, 2, r.stderr)
                self.assertIn('is not a JSON number', r.stderr)
                faults = hv5.check(data)
                self.assertTrue(any('growth.flows[0]: its amount is a number other than zero' in f for f in faults),
                                faults)
                data = copy.deepcopy(self.data)
                data['assets'][0]['value'] = bad
                self.assertIn('$.assets[0].value: expected a number', hv5.check(data))

    def test_ma110_check_refuses_a_flow_after_the_records_figure_date(self):
        """MA-110 (R1-a3): no flow is dated after the record's figure date, worked out as the seed works out F:
        `valued`; else `matures`, once past; else `growth.to` of an xirr record; else the clock's today. A flow on that
        day passes; a day after it is refused, naming the key its date came from and never the value."""
        cases = [
            ('pension_arun', 'valued', '2026-09-30', '2026-10-01'),
            ('ppfas', 'growth.to', '2026-10-23', '2026-10-24'),
            ('fixed_deposit_1', 'matures', '2025-03-30', '2025-03-31'),
        ]
        for record_id, key, on, after in cases:
            with self.subTest(record_id):
                r = self.check_copy(self.with_flow(record_id, [on, 73519]), f'on-figure-{record_id}')
                self.assertEqual(r.returncode, 0, r.stderr)
                r = self.check_copy(self.with_flow(record_id, [after, 73519]), f'after-figure-{record_id}')
                self.assertEqual(r.returncode, 1, r.stderr)
                self.assertIn(f"({record_id}).growth.flows[0]: dated after the record's figure ({key})", r.stderr)
                self.assertNotIn('73519', r.stderr)

    def test_ma110_check_fails_closed_on_a_malformed_clock_or_figure_date(self):
        """MA-110 (R1-a3): a clock.today that is no day is a fault, so a flow years ahead is never passed for want of
        a today to compare it with; and a record with flows whose figure date is no day is refused the same way."""
        for name, today in (('shape', '02/12/2026'), ('no-such-day', '2026-02-30'), ('empty', '')):
            with self.subTest(name):
                data = self.with_flow('nasdaq', ['2030-01-01', 73519])
                data['clock']['today'] = today
                r = self.check_copy(data, f'clock-{name}')
                self.assertEqual(r.returncode, 1, r.stderr)
                self.assertIn('$.clock.today: not a day, YYYY-MM-DD', r.stderr)
        r = self.check_copy(self.with_flow('pension_arun', ['2026-01-01', 73519], valued='Sep 2026'), 'valued-shape')
        self.assertEqual(r.returncode, 1, r.stderr)
        self.assertIn('(pension_arun).valued: not a day, YYYY-MM-DD', r.stderr)


class Overlay(unittest.TestCase):
    """MA-378 AC2: the adapter from the owner's real file to the local overlay."""

    @classmethod
    def setUpClass(cls):
        cls.real = load(FIXTURE)
        cls.tmp = tempfile.TemporaryDirectory()

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_ac2_1_maps_and_drops_the_right_keys(self):
        """MA-378-AC2-1: the contract's renames and drops; the kept keys kept; the result passes check."""
        out = hv5.overlay_records(copy.deepcopy(self.real))
        self.assertEqual(out['schema'], 'household-v5')
        text = json.dumps(out)
        for dropped in ('"src"', '"also_src"', '"ext"', '"cell"', '"gbp_cell"', '"settled"', 'reconciliations',
                        'extensions', 'projection_sheet', 'excluding_synthetic_balances', 'stages_sheet',
                        'total_sheet', 'at_completion_sheet', 'fallbacks_in_formulas', '"cells"',
                        'alternative_from_', 'school_year_jan', 'payment_dec_', '_school_alternative'):
            self.assertNotIn(dropped, text, dropped)
        self.assertNotIn('projection', out)
        self.assertEqual(out['pot_projection']['start']['month'], '2026-11')
        self.assertEqual(set(out['fx']), {'as_of', 'source', 'rates'})
        self.assertEqual(set(out['totals']), {'by_member', 'by_ccy', 'counted_ids', 'stale_ids'})
        self.assertNotIn('settled', out['growth_policy'])
        isa = next(a for a in out['assets'] if a['id'] == 'isa_one')
        self.assertEqual(isa['growth']['observed_cagr']['alternative_rate'], 0.061)
        self.assertNotIn('price', isa)  # null, and the type does not let price be null
        self.assertIsNone(isa['xirr'])  # null, and the type does
        self.assertEqual(isa['earlier_values'], [{'what': 'an old statement', 'value': 9000.0, 'as_of': None}])
        self.assertEqual(out['dependants'][0]['school_year'], 'P1')
        car = next(x for x in out['debts'] if x['id'] == 'car_one')
        self.assertEqual(car['payment_change'], {'from': '2026-12', 'amount': 320.0})
        school = next(p for p in out['plans'] if p['id'] == 'school')
        self.assertEqual(school['alternative_per_term'], 4500.0)
        self.assertEqual(school['terms'][0], {'when': '2027-01', 'amount': 4000.0, 'growth_steps': 0})
        trip = next(p for p in out['plans'] if p['id'] == 'trip')
        self.assertIsNone(trip['amount'])
        self.assertIsNone(trip['when'])
        self.assertNotIn('until', trip)
        self.assertNotIn('note', out['pot_projection']['monthly_additions'][0])
        dep = next(a for a in out['assets'] if a['id'] == 'deposit_one')
        self.assertEqual(dep['joint_holders'], ['ravi'])
        self.assertTrue(next(a for a in out['assets'] if a['id'] == 'deposit_old')['stale'])
        self.assertIsNone(dep['growth']['rate'])
        sched = out['payment_schedules']['flat_one']
        self.assertEqual(sched['figures'], {'price': 9000000.0, 'gst': 450000.0})
        self.assertEqual(sched['notes'], {'total_working': 'price and GST'})
        self.assertEqual(out['totals']['by_member']['kamala']['GBP'], {'own': 0, 'owe': 0, 'net': 0})
        self.assertEqual([m['id'] for m in out['members']], ['ravi', 'leela', 'kamala'])
        self.assertEqual(hv5.check(out), [])

    def test_ac2_2_refuses_an_unknown_key(self):
        """MA-378-AC2-2: a key the schema does not name is refused with its path, at any depth, and nothing is kept."""
        cases = [
            ('top', lambda r: r.update(surprise=1), '$.surprise'),
            ('asset', lambda r: r['assets'][0].update(policy_number='x'), '$.assets[0].policy_number'),
            ('growth', lambda r: r['assets'][0]['growth'].update(guess=1), '$.assets[0].growth.guess'),
            ('budget-line', lambda r: r['budget']['months'][0]['lines'][0].update(street='x'),
             '$.budget.months[0].lines[0].street'),
            ('projection', lambda r: r['projection'].update(sheet_2041={}), '$.pot_projection.sheet_2041'),
            ('projection-growth', lambda r: r['projection']['growth'].update(why_yearly='x'),
             '$.pot_projection.growth.why_yearly'),
        ]
        for name, mutate, path in cases:
            with self.subTest(name):
                real = copy.deepcopy(self.real)
                hv5.overlay_records(copy.deepcopy(real))  # the clean copy maps
                mutate(real)
                with self.assertRaises(hv5.Refused) as caught:
                    hv5.overlay_records(real)
                self.assertIn(path, caught.exception.paths)
        with self.assertRaises(hv5.Refused):
            hv5.overlay_records(['not', 'an', 'object'])

    def test_ac2_5_drops_the_projections_audit_keys(self):
        """MA-378-AC2-5: the projection's clock, sheet_2040 and growth.why_monthly are dropped, not refused; an
        earlier value with no `what` is kept as it is, with no label filled in."""
        real = copy.deepcopy(self.real)
        real['projection']['clock'] = 'made-up clock'
        real['projection']['sheet_2040'] = {'pot_inr': 1.0, 'pot_gbp': 1.0}
        real['projection']['growth']['why_monthly'] = 'made-up reason'
        isa = next(a for a in real['assets'] if a['id'] == 'isa_one')
        del isa['earlier_values'][0]['what']
        out = hv5.overlay_records(real)
        self.assertNotIn('clock', out['pot_projection'])
        self.assertNotIn('sheet_2040', out['pot_projection'])
        self.assertNotIn('why_monthly', out['pot_projection']['growth'])
        self.assertEqual(out['clock'], {'today': '2026-12-02'})  # the top-level clock is not touched
        kept = next(a for a in out['assets'] if a['id'] == 'isa_one')['earlier_values']
        self.assertEqual(kept, [{'value': 9000.0, 'as_of': None}])
        self.assertEqual(hv5.check(out), [])

    def test_ac2_3_refuses_an_output_path_git_does_not_ignore(self):
        """MA-378-AC2-3: an output path that is not git-ignored exits 2 and writes nothing."""
        inside_repo = HERE / 'fixtures' / 'overlay-out-test.json'  # tracked ground: not ignored
        outside_repo = Path(self.tmp.name) / 'overlay-out.json'  # not in any repository
        no_folder = Path(self.tmp.name) / 'missing' / 'overlay-out.json'
        for out in (inside_repo, outside_repo, no_folder):
            with self.subTest(str(out)):
                r = run(str(TOOL), 'overlay', str(FIXTURE), str(out))
                self.assertEqual(r.returncode, 2, r.stderr)
                self.assertIn('not git-ignored', r.stderr)
                self.assertFalse(out.exists())

    def test_ac2_4_writes_to_an_ignored_path_and_refuses_unknown_keys_on_the_cli(self):
        """MA-378-AC2-4: in a git repo whose .gitignore covers the path, overlay writes a set that passes check;
        an unknown key exits 1, prints its path, and writes nothing."""
        repo = Path(self.tmp.name) / 'repo'
        repo.mkdir()
        init = subprocess.run(['git', 'init', '-q', str(repo)], check=False, capture_output=True, timeout=60)
        if init.returncode != 0:
            self.skipTest('git init is not available here')
        (repo / '.gitignore').write_text('/.local/\n', encoding='utf-8')
        (repo / '.local').mkdir()
        out = repo / '.local' / 'overlay.json'
        r = run(str(TOOL), 'overlay', str(FIXTURE), str(out))
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(hv5.check(load(out)), [])
        self.assertEqual(run(str(TOOL), 'check', str(out)).returncode, 0)
        out.unlink()
        bad = copy.deepcopy(self.real)
        bad['assets'][1]['folio'] = 'x'
        bad_path = repo / '.local' / 'bad-real.json'
        bad_path.write_text(json.dumps(bad), encoding='utf-8')
        r = run(str(TOOL), 'overlay', str(bad_path), str(out))
        self.assertEqual(r.returncode, 1)
        self.assertIn('$.assets[1].folio', r.stderr)
        self.assertFalse(out.exists())



class Rates(unittest.TestCase):
    """MA-388 (Arun's answer D1, 11 Dec 2026): the figure set carries the euro, so the seed has every pound rate Home
    needs (GBPINR, GBPUSD, GBPEUR), and the web's copy is the same file."""

    @classmethod
    def setUpClass(cls):
        cls.data = load(V5)

    def test_ma388_the_euro_is_in_the_figure_set_beside_the_rupee_and_the_dollar(self):
        rates = self.data['fx']['rates']
        self.assertEqual(rates['GBPEUR'], 1.17)
        self.assertEqual(rates['GBPINR'], 110.18)
        self.assertEqual(rates['GBPUSD'], 1.2485)
        self.assertEqual(self.data['fx']['as_of'], self.data['clock']['prices_as_of'])

    def test_ma388_the_webs_copy_is_the_same_file(self):
        web = HERE.parents[2] / 'web' / 'src' / 'lib' / 'stub' / 'household-v5.json'
        self.assertEqual(web.read_bytes(), V5.read_bytes())

    def test_ma388_a_euro_that_is_not_a_number_is_refused(self):
        self.assertEqual(hv5.check(self.data), [])
        data = copy.deepcopy(self.data)
        data['fx']['rates']['GBPEUR'] = '1.17'
        self.assertIn('$.fx.rates.GBPEUR: expected a number', hv5.check(data))

    def test_ma388_a_rate_the_schema_does_not_name_is_refused(self):
        self.assertEqual(hv5.check(self.data), [])
        data = copy.deepcopy(self.data)
        data['fx']['rates']['GBPCHF'] = 1.1
        self.assertTrue(any(f.startswith('$.fx.rates') and 'GBPCHF' in f for f in hv5.check(data)), hv5.check(data))


class StoredForAssets(unittest.TestCase):
    """MA-217 (Arun's Q1 a and b, 11 Dec 2026): the four priced holdings carry their units and price, and a valuation
    record's earlier values carry the words the sheet shows, with one undated value at most."""

    PRICED = ('balanced', 'nasdaq', 'robotics', 'silver')

    @classmethod
    def setUpClass(cls):
        cls.data = load(V5)
        cls.prices = load(HERE / 'prices-v5.json')['instruments']
        cls.assets = {a['id']: a for a in cls.data['assets']}

    def test_ma217_the_four_priced_holdings_carry_units_and_price_from_prices_v5(self):
        for rid in self.PRICED:
            a, held = self.assets[rid], self.prices[rid]
            self.assertEqual((a['units'], a['price']), (held['units'], held['price']), rid)
            self.assertEqual(round(a['units'] * a['price']), a['value'], rid)
        self.assertEqual(sorted(r for r, a in self.assets.items() if 'price' in a and r in self.prices),
                         sorted(self.PRICED))

    def test_ma217_the_aviva_pensions_earlier_values_say_what_each_is(self):
        pension = self.assets['workplace_pension_1']
        self.assertEqual([(e['what'], e['as_of'] is None) for e in pension['earlier_values']],
                         [('an earlier statement', False), ('a figure from an old sheet', True)])

    def test_ma217_check_refuses_a_second_undated_value_on_a_valuation_record(self):
        self.assertEqual(hv5.check(self.data), [])
        data = copy.deepcopy(self.data)
        i = next(i for i, a in enumerate(data['assets']) if a['id'] == 'workplace_pension_1')
        data['assets'][i]['earlier_values'].append({'what': 'another', 'value': 1.0, 'as_of': None})
        self.assertIn(f'$.assets[{i}] (workplace_pension_1).earlier_values[2]: a second undated value; a valuation '
                      'record keeps one', hv5.check(data))

    def test_ma217_a_second_undated_value_on_a_record_that_is_not_valued_is_no_fault(self):
        data = copy.deepcopy(self.data)
        i = next(i for i, a in enumerate(data['assets']) if a['id'] == 'share_1')
        data['assets'][i]['earlier_values'].append({'what': 'another', 'value': 1.0, 'as_of': None})
        self.assertEqual(hv5.check(data), [])

    def test_ma217_check_refuses_an_earlier_values_what_that_is_empty_or_too_long(self):
        self.assertEqual(hv5.check(self.data), [])
        i = next(i for i, a in enumerate(self.data['assets']) if a['id'] == 'workplace_pension_1')
        for bad in ('  ', 'x' * 501):
            data = copy.deepcopy(self.data)
            data['assets'][i]['earlier_values'][0]['what'] = bad
            self.assertIn(f'$.assets[{i}] (workplace_pension_1).earlier_values[0].what: not text of 1 to 500 '
                          'characters', hv5.check(data))
        data = copy.deepcopy(self.data)
        data['assets'][i]['earlier_values'][0]['what'] = 'x' * 500
        self.assertEqual(hv5.check(data), [])


if __name__ == '__main__':
    unittest.main(verbosity=2)

"""Tests for scenes-v5 (MA-380): the prototype's scenes rebuilt on household-v5 (AC3), and the oracle the web's tests
read. Stdlib only.

Run: python3 -I docs/design/figures/test_scenes_v5.py

Each case that changes a figure mutates a copy of household-v5 and runs the generator's build() on it, and the unmutated
copy is shown to give the committed scenes first, so a case fails on its own fault and never on the harness's
(lessons 3 and 16).
"""
from __future__ import annotations

import copy
import importlib.util
import json
import math
import re
import subprocess
import sys
import tempfile
import unittest
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent
V5 = HERE / 'household-v5.json'
V4 = HERE / 'household-v4.json'
SCENES = HERE / 'scenes-v5.json'
GENERATOR = HERE / 'make_scenes_v5.py'
WEB = ROOT / 'web' / 'src' / 'lib' / 'stub'

_spec = importlib.util.spec_from_file_location('make_scenes_v5', GENERATOR)
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)

BLOCKS = ['schema', 'about', 'clock', 'first_record', 'correction', 'check_ins', 'emi', 'card_bill', 'budget_close',
          'expect']
STAGES = ['start', 'after_first_record', 'after_correction', 'after_emi', 'after_card_statement']
FIGURES = ['own_gbp', 'owe_gbp', 'net_gbp', 'net_inr', 'by_country_gbp', 'by_member_gbp', 'liquid_gbp']
MEMBERS = ['akash', 'mashu', 'mani']


def load(path: Path) -> dict:
    return json.loads(path.read_text(encoding='utf-8'))


def find(rows: list, rid: str) -> dict:
    return next(r for r in rows if r['id'] == rid)


def flat(e: dict) -> dict:
    """An expect block as one level: by_country_gbp.UK, by_member_gbp.akash, ..."""
    out = {}
    for k, v in e.items():
        if isinstance(v, dict):
            out.update({f'{k}.{kk}': vv for kk, vv in v.items()})
        else:
            out[k] = v
    return out


class Scenes(unittest.TestCase):
    """MA-380 AC3: the scenes keep their hosts."""

    @classmethod
    def setUpClass(cls):
        cls.h = load(V5)
        cls.s = load(SCENES)
        cls.v4 = load(V4)
        cls.host = {r['id']: r for r in cls.h['assets'] + cls.h['debts']}

    def build(self, h: dict) -> dict:
        return gen.build(h)

    def test_ac3_1_generator_output_is_the_committed_file(self):
        """MA-380 AC3-1: the generator's stdout, run from another folder, is scenes-v5.json byte for byte, and the
        unmutated build is the file."""
        with tempfile.TemporaryDirectory() as tmp:
            out = subprocess.run([sys.executable, '-I', str(GENERATOR)], check=False, capture_output=True, timeout=60,
                                 cwd=tmp)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(out.stdout, SCENES.read_bytes())
        self.assertEqual(self.build(copy.deepcopy(self.h)), self.s)
        self.assertEqual(self.build(copy.deepcopy(self.h)), self.build(copy.deepcopy(self.h)))  # seeded, no clock

    def test_ac3_2_the_blocks_and_the_clock(self):
        """MA-380 AC3-2: exactly the contract's blocks; v4's what_if and autopay digest dropped; v5's clock and rates."""
        self.assertEqual(list(self.s), BLOCKS)
        self.assertEqual(self.s['schema'], 'scenes-v5')
        self.assertEqual(self.s['clock'], {
            'today': '2026-12-02', 'today_label': 'Wed 2 Dec', 'prices_as_of': '2026-12-01',
            'prices_label': 'Tue 1 Dec close', 'rate_day': '2026-12-01', 'gbp_inr': 110.18, 'usd_per_gbp': 1.2485,
            'eur_per_gbp': 1.17})
        self.assertEqual((self.s['clock']['gbp_inr'], self.s['clock']['usd_per_gbp']),
                         (self.h['fx']['rates']['GBPINR'], self.h['fx']['rates']['GBPUSD']))
        for gone in ('what_if', 'autopay_digest_week', 'statements_oct', 'budget_oct', 'new_record_in_prototype'):
            self.assertNotIn(gone, self.s)
        self.assertEqual(list(self.s['expect']), STAGES)
        for stage in STAGES:
            self.assertEqual(list(self.s['expect'][stage]), FIGURES, stage)
            self.assertEqual(list(self.s['expect'][stage]['by_member_gbp']), MEMBERS, stage)

    def test_ac3_3_every_scene_reads_its_host(self):
        """MA-380 AC3-3: each scene's record is a household-v5 record, and its figures are the host's."""
        s, host = self.s, self.host
        self.assertEqual(s['first_record']['record']['id'], 'monzo_savings')
        self.assertNotIn('monzo_savings', host)  # the chat adds it; it is not in the set yet
        self.assertEqual(s['first_record']['record']['owners'], [['akash', 100]])
        self.assertEqual(s['first_record']['registered'], '2026-12-02T09:41')
        self.assertEqual((s['correction']['record'], s['correction']['from'], s['correction']['to']),
                         ('home', host['home']['value'], 428000))
        self.assertEqual(s['correction']['at'], '2026-12-02T09:52')
        self.assertEqual((s['emi']['before'], s['emi']['payment']), (host['hdfc']['balance'], host['hdfc']['payment']))
        card = host['card']
        self.assertEqual((s['card_bill']['statement'], s['card_bill']['due'], s['card_bill']['minimum']),
                         (card['next_statement']['date'], card['next_statement']['due'], card['statement']['minimum']))
        for c in s['check_ins']:
            if 'record' in c:
                self.assertIn(c['record'], host, c['id'])
        # v5's members only: no v4 member id is left anywhere in the file
        text = SCENES.read_text(encoding='utf-8')
        self.assertIsNone(re.search(r'\b(arun|asha|Arun|Asha)\b', text))

    def test_ac3_4_a_host_figure_moves_its_scene(self):
        """MA-380 AC3-4: a host's figure changed in a copy moves the scene that reads it, and only that scene."""
        h = copy.deepcopy(self.h)
        find(h['assets'], 'home')['value'] = 400000.0
        find(h['debts'], 'hdfc')['balance'] = 1000000.0
        s = self.build(h)
        self.assertEqual(s['correction']['from'], 400000.0)
        home = next(c for c in s['check_ins'] if c.get('record') == 'home')
        self.assertEqual(home['asks'], 'Is £400,000 still about right?')
        self.assertEqual(s['emi']['before'], 1000000.0)
        self.assertEqual(s['emi']['interest'], gen.cents(1000000.0 * self.host['hdfc']['rate'] / 12))
        for block in ('first_record', 'card_bill', 'budget_close', 'clock'):
            self.assertEqual(s[block], self.s[block], block)

    def test_ac3_5_check_ins_re_dated_from_their_hosts(self):
        """MA-380 AC3-5: v4's seven check-ins, each dated from its host's own day field at v5's clock, in date order;
        a host's day moved in a copy moves its check-in."""
        ci = {c['id']: c for c in self.s['check_ins']}
        self.assertEqual(len(self.s['check_ins']), 7)
        self.assertEqual(len(self.v4['check_ins']), 7)
        self.assertEqual(sorted(ci), ['budget:2026-11', 'card:2026-12', 'hdfc:2026-12', 'home:2026-12',
                                      'ppfas:2026-12', 'pune:2026-12', 'saver:2026-12'])
        whens = [c['when'] for c in self.s['check_ins']]
        self.assertEqual(whens, sorted(whens))
        h = self.host
        self.assertEqual(ci['saver:2026-12']['when'], f'{h["saver"]["matures"]}T09:00')
        self.assertEqual(ci['saver:2026-12']['amount'], '£10,460')
        self.assertEqual(ci['card:2026-12']['when'], f'{h["card"]["next_statement"]["due"]}T09:00')
        self.assertEqual(ci['hdfc:2026-12']['when'], f'2026-12-{int(h["hdfc"]["payment_day"]):02d}T09:00')
        self.assertEqual(ci['ppfas:2026-12']['when'], f'2026-12-{h["ppfas"]["sip"][1]:02d}T09:00')
        self.assertEqual(ci['budget:2026-11']['when'], '2026-12-01T09:00')
        self.assertNotIn('record', ci['budget:2026-11'])
        # a valuation is asked from the week before it is due; an overdue one is asked today
        self.assertEqual(ci['home:2026-12']['when'], '2026-12-02T09:00')
        self.assertEqual(ci['pune:2026-12']['what'], 'Valuation overdue since 15 Jul: Flat, Pune')
        self.assertEqual(ci['pune:2026-12']['when'], '2026-12-02T09:00')
        self.assertEqual(ci['pune:2026-12']['asks'], 'Is ₹1,10,00,000 still about right?')
        self.assertEqual(ci['hdfc:2026-12']['amount'], '₹39,390')
        # moved in a copy
        m = copy.deepcopy(self.h)
        find(m['assets'], 'saver')['matures'] = '2027-01-11'
        find(m['assets'], 'home')['valuation_due'] = '2027-02-20'
        find(m['debts'], 'hdfc')['payment_day'] = 1
        moved = {c['id']: c for c in self.build(m)['check_ins']}
        self.assertEqual(moved['saver:2027-01']['when'], '2027-01-11T09:00')
        self.assertEqual(moved['home:2027-02']['when'], '2027-02-13T09:00')
        self.assertEqual(moved['hdfc:2027-01']['when'], '2027-01-01T09:00')  # the 1st has passed: next month's
        self.assertEqual(moved['home:2027-02']['what'], 'Valuation due: Home, Reading')

    def test_ac3_6_the_emi(self):
        """MA-380 AC3-6: the EMI replaces v4's balance_after_nov_emi: a month's interest on the balance, the EMI taken
        from it, and the payoff the balance with the interest (checkins.ts's figures)."""
        e = self.s['emi']
        self.assertEqual((e['record'], e['due'], e['next']), ('hdfc', '2026-12-05', '2027-01-05'))
        self.assertEqual(e['interest'], round(e['before'] * self.host['hdfc']['rate'] / 12, 2))
        self.assertAlmostEqual(e['after'], e['before'] + e['interest'] - e['payment'], delta=0.006)
        self.assertAlmostEqual(e['payoff'], e['before'] + e['interest'], delta=0.006)
        self.assertLess(e['after'], e['before'])
        self.assertNotIn('balance_after_nov_emi', self.host['hdfc'])

    def test_ac3_7_novembers_close_adds_up(self):
        """MA-380 AC3-7 (Arun's Q4): each category's plan is December's spend lines and the living costs; the two
        statements' lines sum, category by category, to the actuals; the bill is its lines; the surplus is the sum."""
        b, card = self.s['budget_close'], self.s['card_bill']
        self.assertEqual((b['month'], b['closes']), ('2026-11', '2026-12-01'))
        dec = next(m for m in self.h['budget']['months'] if m['month'] == '2026-12')
        want = defaultdict(float)
        for line in dec['lines']:
            if line['flow'] == 'spend':
                want[line['category']] += line['amount']
        for item, amt in self.h['budget']['living_costs']['items'].items():
            want[item] += amt
        self.assertEqual({p['category']: p['plan'] for p in b['plan']},
                         {k: math.floor(v + 0.5) for k, v in want.items()})
        spent = defaultdict(int)
        for line in card['lines'] + b['current_statement']['spend_lines']:
            spent[line['category']] += line['amount_gbp']
            self.assertTrue(line['date'].startswith('2026-11-'), line)
        self.assertEqual(dict(spent), {p['category']: p['actual'] for p in b['plan']})
        self.assertEqual({x['source'] for x in card['lines']}, {'card'})
        self.assertEqual({x['source'] for x in b['current_statement']['spend_lines']}, {'monzo'})
        self.assertEqual(card['balance'], sum(x['amount_gbp'] for x in card['lines']))
        self.assertEqual(b['spend_plan'], sum(p['plan'] for p in b['plan']))
        self.assertEqual(b['spend_actual'], sum(p['actual'] for p in b['plan']))
        self.assertEqual(b['income_gbp'], sum(dec['income'].values()))
        for k, spend in (('surplus_plan', b['spend_plan']), ('surplus_actual', b['spend_actual'])):
            self.assertEqual(b[k], b['income_gbp'] - spend - b['emis_gbp'] - b['sip_gbp'], k)
        self.assertEqual(b['savings_rate_actual'], round(b['surplus_actual'] / b['income_gbp'], 3))
        for p in b['plan']:
            if p['category'] in gen.FIXED:
                self.assertEqual(p['actual'], p['plan'], p['category'])
        # the card's 1 Nov statement, paid on its due day, is a transfer on the current account, never spending
        paid = next(r for r in b['current_statement']['recognised'] if r['what'] == 'Barclaycard payment')
        self.assertEqual((paid['date'], paid['amount_gbp']), ('2026-11-20', 1458.0))
        # EMIs: December's debt lines and v4's three loans' payments, the rupee one at the day's rate
        loans = [self.host[x] for x in ('mortgage', 'car', 'hdfc')]
        self.assertEqual(b['emis_gbp'], math.floor(
            sum(x['amount'] for x in dec['lines'] if x['flow'] == 'debt')
            + loans[0]['payment'] + loans[1]['payment'] + loans[2]['payment'] / 110.18 + 0.5))
        self.assertEqual(b['sip_gbp'], math.floor(10000 / 110.18 + 0.5))

    def test_ac3_8_the_oracle_is_sums_ts_on_v4(self):
        """MA-380 AC3-8: the oracle, run on v4's records at v4's ₹112.50, gives v4's own totals before and after its
        first record and its correction exactly; after the statement and the EMI it differs from make_household.py
        only where that script rounded otherwise (rupees half to even; one member absorbing the pound), not as the
        web's sums.ts and fx.ts round (half away from zero; largest remainder)."""
        v4 = self.v4
        assets, debts = copy.deepcopy(v4['assets']), copy.deepcopy(v4['debts'])
        run = lambda: gen.totals(assets, debts, ['arun', 'asha'], 112.5)
        pick = lambda got, want: {k: got[k] for k in want}
        self.assertEqual(pick(run(), v4['totals_before_new_record']), v4['totals_before_new_record'])
        new = {k: v for k, v in v4['new_record_in_prototype'].items() if k != 'registered'}
        assets.append(new)
        self.assertEqual(pick(run(), v4['totals_after_new_record']), v4['totals_after_new_record'])
        find(assets, 'home')['value'] = v4['correction_in_prototype']['to']
        self.assertEqual(pick(run(), v4['totals_after_correction']), v4['totals_after_correction'])
        find(debts, 'card')['balance'] = v4['statements_oct']['barclaycard_nov']['balance']
        got, want = run(), v4['totals_after_statement_sun_1_nov']
        self.assertEqual({k: got[k] for k in want if k != 'net_inr'}, {k: want[k] for k in want if k != 'net_inr'})
        self.assertEqual((got['net_inr'], want['net_inr'], got['net_gbp'] * 112.5), (51355463, 51355462, 51355462.5))
        find(debts, 'hdfc')['balance'] = v4['debts'][2]['balance_after_nov_emi']
        got, want = run(), v4['totals_after_hdfc_emi_thu_5_nov']
        skip = ('by_member_gbp',)
        self.assertEqual({k: got[k] for k in want if k not in skip}, {k: want[k] for k in want if k not in skip})
        self.assertEqual(sum(got['by_member_gbp'].values()), sum(want['by_member_gbp'].values()))

    def test_ac3_9_the_oracle_moves_by_exactly_a_hosts_change(self):
        """MA-380 AC3-9: £1,000 more on Akash's Robotics ETF (UK, liquid) moves own, net, UK, Akash and liquid by
        exactly £1,000 and the rupee net by ₹110,180 in every block; ₹1,10,180 more on the Pune flat (India, joint,
        locked) moves own, net and India by £1,000, Akash and Mashu by £500 each, and nothing liquid."""
        base = self.s['expect']
        for rid, ccy_amount, moves in (
                ('robotics', 1000, {'own_gbp': 1000, 'net_gbp': 1000, 'net_inr': 110180, 'by_country_gbp.UK': 1000,
                                    'by_member_gbp.akash': 1000, 'liquid_gbp': 1000}),
                ('pune', 110180, {'own_gbp': 1000, 'net_gbp': 1000, 'net_inr': 110180, 'by_country_gbp.IN': 1000,
                                  'by_member_gbp.akash': 500, 'by_member_gbp.mashu': 500})):
            h = copy.deepcopy(self.h)
            find(h['assets'], rid)['value'] += ccy_amount
            got = self.build(h)['expect']
            for stage in STAGES:
                before, after = flat(base[stage]), flat(got[stage])
                delta = {k: after[k] - before[k] for k in before if after[k] != before[k]}
                self.assertEqual(delta, moves, f'{rid} {stage}')

    def test_ac3_10_each_scene_moves_the_totals_as_it_should(self):
        """MA-380 AC3-10: the first record adds £5,000 to Akash; the correction £13,000 split between the joint
        owners; the EMI lowers India's debt; the card statement adds its bill to what is owed; every split adds up."""
        e = {k: flat(v) for k, v in self.s['expect'].items()}
        d = lambda a, b, k: e[b][k] - e[a][k]
        self.assertEqual((d('start', 'after_first_record', 'own_gbp'),
                          d('start', 'after_first_record', 'by_member_gbp.akash'),
                          d('start', 'after_first_record', 'liquid_gbp')), (5000, 5000, 5000))
        self.assertEqual((d('after_first_record', 'after_correction', 'net_gbp'),
                          d('after_first_record', 'after_correction', 'by_member_gbp.akash'),
                          d('after_first_record', 'after_correction', 'by_member_gbp.mashu')), (13000, 6500, 6500))
        fall = (self.s['emi']['before'] - self.s['emi']['after']) / 110.18
        self.assertLessEqual(abs(-d('after_correction', 'after_emi', 'owe_gbp') - fall), 1)
        self.assertEqual(d('after_correction', 'after_emi', 'by_country_gbp.UK'), 0)
        self.assertEqual(d('after_emi', 'after_card_statement', 'owe_gbp'), self.s['card_bill']['balance'])
        for stage, x in self.s['expect'].items():
            self.assertEqual(x['net_gbp'], x['own_gbp'] - x['owe_gbp'], stage)
            self.assertEqual(sum(x['by_member_gbp'].values()), x['net_gbp'], stage)
            self.assertEqual(sum(x['by_country_gbp'].values()), x['net_gbp'], stage)
            self.assertEqual(x['net_inr'], gen.to_inr(x['net_gbp'], 110.18), stage)
        # the start is household-v5's own totals, every record that is not stale, through the pound
        t = self.h['totals']['by_ccy']
        self.assertLessEqual(abs(e['start']['net_gbp'] - (t['GBP']['net'] + t['INR']['net'] / 110.18)), 1)

    def test_ac3_11_fails_closed_on_a_missing_host(self):
        """MA-380 AC3-11: a set with no record to host a scene stops the generator, naming the record."""
        for rid in ('hdfc', 'card', 'home', 'saver', 'ppfas'):
            h = copy.deepcopy(self.h)
            h['assets'] = [a for a in h['assets'] if a['id'] != rid]
            h['debts'] = [x for x in h['debts'] if x['id'] != rid]
            with self.assertRaises(SystemExit) as cm:
                self.build(h)
            self.assertIn(repr(rid), str(cm.exception))

    def test_ac3_12_public_repo_rules(self):
        """MA-380 AC3-12: no string or key with 5 digits in a row, no 9-digit run anywhere, figures as numbers; the
        scan bites on a planted run."""
        def runs(v, p, found):
            if isinstance(v, dict):
                for k, x in v.items():
                    if re.search(r'\d{5}', k):
                        found.append(f'{p}.{k} (key)')
                    runs(x, f'{p}.{k}', found)
            elif isinstance(v, list):
                for i, x in enumerate(v):
                    runs(x, f'{p}[{i}]', found)
            elif isinstance(v, str) and re.search(r'\d{5}', v):
                found.append(p)
            return found

        self.assertEqual(runs(self.s, '$', []), [])
        self.assertIsNone(re.search(r'\d{9}', SCENES.read_text(encoding='utf-8')))
        self.assertEqual(sorted(runs({'note': 'ref 12345', 'k_12345': 1}, '$', [])), ['$.k_12345 (key)', '$.note'])

    def test_ac3_13_web_copies_are_byte_equal(self):
        """MA-380 AC3-13: the web stub's copies of household-v5 and scenes-v5 are their docs files byte for byte."""
        for name in ('household-v5.json', 'scenes-v5.json'):
            self.assertEqual((WEB / name).read_bytes(), (HERE / name).read_bytes(), name)


if __name__ == '__main__':
    unittest.main(verbosity=1)

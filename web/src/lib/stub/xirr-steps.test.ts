// MA-462: the stub's twin of the backend's working in steps (`backend/src/mypaisa_agent/wealth/xirr_steps.py`). The
// goldens hold the two equal on household-v5; these are the shapes household-v5 has none of, as the backend's own tests
// (`backend/tests/unit/test_wealth_xirr_steps.py`) name them.
import { describe, expect, it } from 'vitest';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { ratesTried, spanWords, stepsWorking, type Paid, type Solved } from './xirr-steps.ts';

const TODAY = '2026-12-21';
const said = (f: Fig) => `${f.pre ?? ''}${f.amount}${f.post ?? ''}`;
const plain = (bits: readonly Bit[] | undefined) =>
	(bits ?? []).map((b) => (b.fig ? said(b.fig) : (b.text ?? ''))).join('');
const paid = (flows: string): Paid[] =>
	flows.split(' ').map((x) => {
		const [day = '', amount = '0'] = x.split(':');
		return { day, amount: Number(amount), ...(Number(amount) < 0 ? { what: 'withdrawn' } : {}) };
	});
const solved = (flows: string, balance: number, rate: number, more: Partial<Solved> = {}) =>
	stepsWorking({ payments: paid(flows), closing: TODAY, balance, rate, ccy: 'GBP', today: TODAY, ...more });

describe('MA-462: the stub words a return as the backend does', () => {
	it('MA-462 AC3: at a loss under a year the yearly rate is the bigger one, and says why', () => {
		const w = solved('2026-06-21:1000 2026-08-21:-100', 850, -0.1);
		expect(w.title).toBe('XIRR: how −10.0% a year is worked out');
		expect(plain(w.lead)).toContain('an account losing 10.0% a year');
		expect(plain(w.steps?.[2]?.text)).toContain('1000 in, in one payment. 100 withdrawn, once. The XIRR is');
		expect(plain(w.steps?.[3]?.text)).toBe(
			'5.0% is the whole loss so far. The average pound has been in for only 6 mo, so the loss for a full year is bigger.'
		);
		expect(w.steps?.[2]?.tries?.map((t) => [t.rate, t.hidden])).toEqual([
			['−15%', 'too low'],
			['−10.0%', 'matches'],
			['−5%', 'too high']
		]);
		expect(w.payments?.rows[1]).toMatchObject({ what: 'withdrawn', paid: { amount: '100', pre: '−' } });
	});

	it('MA-462 AC3: over years one year’s share is smaller, and a rate that reads as the gain claims neither', () => {
		expect(plain(solved('2024-12-21:1000', 1210, 0.1).steps?.[3]?.text)).toContain(
			'in for 2 yr, so one year’s share of it is smaller.'
		);
		expect(plain(solved('2025-12-21:1000', 1100, 0.10007).steps?.[3]?.text)).toContain(
			'The yearly rate counts each pound for the time it was in.'
		);
	});

	it.each([
		['2025-01-06:1000 2025-02-03:-10 2025-03-03:-10', '20 withdrawn, twice.'],
		['2025-01-06:1000 2025-02-03:-10 2025-03-03:-10 2025-04-03:-10', '30 withdrawn, 3 times.'],
		['2025-01-06:1000', 'Nothing came out.']
	])('MA-462: how often money came out (%s)', (flows, words) => {
		expect(plain(solved(flows, 1100, 0.05).steps?.[2]?.text)).toContain(words);
	});

	it('MA-462: a miss too small for whole pounds shows to the penny, and one payment is not “all”', () => {
		const w = solved('2025-12-21:5', 5.4, 0.08005);
		expect(w.steps?.[2]?.tries?.map((t) => plain([t.note]))).toEqual(['0.15 short', 'matches', '0.35 over']);
		expect(w.payments?.label).toBe('Check it: the one payment');
	});

	it('MA-462: a balance read before today never says today', () => {
		const w = solved('2025-06-30:1000', 1100, 0.1, { closing: '2026-06-30' });
		expect(plain(w.lead)).toContain('on Tue 30 Jun 2026. That is what this one holds.');
		expect(w.payments?.heads[3]).toBe('Worth then');
		expect(JSON.stringify(w)).not.toMatch(/today/i);
	});

	it('MA-462: the rates tried are round and on either side, and none is below the floor', () => {
		expect(ratesTried(0.0936)).toEqual({ low: 0.05, high: 0.15 });
		expect(ratesTried(-0.042)).toEqual({ low: -0.1, high: 0 });
		expect(ratesTried(0.4)).toEqual({ low: 0.25, high: 0.75 });
		expect(ratesTried(4.2)).toEqual({ low: 3, high: 5 });
		expect(ratesTried(-0.99)).toEqual({ low: undefined, high: -0.75 });
		expect(solved('2025-12-21:1000', 10, -0.99).steps?.[2]?.tries).toHaveLength(2);
	});

	it('MA-467 AC3: one payment put through the formula, as the board draws it', () => {
		const w = solved('2023-07-03:3500 2025-06-17:-1500 2026-12-01:500', 3559, 0.0936);
		expect(w.steps?.[0]?.formula).toEqual({ worth: 'Worth today' });
		expect(w.steps?.[1]?.examples?.map((e) => e.name)).toEqual(['First', 'Withdrawn', 'Newest']);
		expect(w.steps?.[1]?.examples?.[0]).toMatchObject({
			years: '3.47',
			counted: '1,267 days ÷ 365.25',
			sign: '+',
			rate: '0.0936',
			growth: '1.364',
			worth: { amount: '4774' },
			kept: '73.3%',
			change: { amount: '1274' },
			up: true
		});
	});

	it('MA-462: how long reads in years and months, and in days under half a month', () => {
		expect([0, 1, 15, 16, 365, 396, 1267].map((d) => spanWords(d / 365.25))).toEqual([
			'0 days',
			'1 day',
			'15 days',
			'1 mo',
			'1 yr',
			'1 yr 1 mo',
			'3 yr 6 mo'
		]);
	});
});

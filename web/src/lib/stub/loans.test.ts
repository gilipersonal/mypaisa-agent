import { describe, expect, it } from 'vitest';
import {
	addMonths,
	depositValue,
	interestLeft,
	monthsFrom,
	paymentFor,
	paymentsLeft,
	quarters,
	repays,
	schedule,
	xirr
} from './loans.ts';
import { recordsMode } from './source.ts';

describe('the engine’s stand-in schedules', () => {
	it('MA-214 AC2: what is left on each loan, as the boards give it', () => {
		expect(Math.round(interestLeft(1513257.4, 0.085, 39389.58))).toBe(259275);
		expect(paymentsLeft(1513257.4, 0.085, 39389.58)).toBe(45);
		expect(Math.round(interestLeft(224353.48, 0.0439, 1456.46))).toBe(106307);
		expect(paymentsLeft(8938.81, 0.069, 346.55)).toBe(28);
		expect(Math.round(paymentFor(1269586.73, 0.085, 44))).toBe(33685);
		expect(paymentFor(1200, 0, 12)).toBe(100);
	});

	it('MA-380 AC5: a payment that changes from a month, and a planned payoff that clears an interest-only loan', () => {
		const changing = schedule(1000, 0, (m) => (m >= '2026-03' ? 200 : 100), '2026-01');
		expect(changing.map((p) => Math.round(p.principal))).toEqual([100, 100, 200, 200, 200, 200]);
		// 1% a month on 1,200 is 12: a payment of 12 pays the interest only, until the payoff clears the rest.
		const preEmi = schedule(1200, 0.12, () => 12, '2026-01', new Map(), '2026-04');
		expect(preEmi.map((p) => [p.month, Math.round(p.principal), Math.round(p.balance)])).toEqual([
			['2026-01', 0, 1200],
			['2026-02', 0, 1200],
			['2026-03', 0, 1200],
			['2026-04', 1200, 0]
		]);
		expect([repays(1200, 0.12, 12), repays(1200, 0.12, 13), repays(500, 0, 0)]).toEqual([false, true, false]);
	});

	it('MA-217 AC2: a deposit compounded each quarter, and XIRR by Newton’s method', () => {
		expect(
			quarters(500000, 0.071, '2026-03-10', '2029-03-10')
				.map((q) => Math.round(q.value))
				.slice(0, 2)
		).toEqual([508875, 517908]);
		expect(Math.round(depositValue(500000, 0.071, '2026-03-10', '2029-03-10', '2029-03-10'))).toBe(617538);
		expect(Math.round(depositValue(500000, 0.071, '2026-03-10', '2029-03-10', '2026-03-11'))).toBe(500000);
		const r = xirr([
			{ day: '2025-01-01', amount: -100 },
			{ day: '2026-01-01', amount: 110 }
		]);
		expect(r.rate).toBeCloseTo(0.1, 3);
		expect([addMonths('2026-11', 2), monthsFrom('2026-10-26', '2029-02-20')]).toEqual(['2027-01', 28]);
	});

	it('MA-217 AC3: XIRR gives no rate, with its reason, when the flows cannot meet at one rate (Q4 c)', () => {
		const at = (flows: [string, number][]) => xirr(flows.map(([day, amount]) => ({ day, amount })));
		// The board's two solves: Parag Parikh's are in the sheet's test; the pension's two valuations here.
		const pension = at([
			['2025-01-06', -48440],
			['2026-09-02', 64396]
		]);
		expect([...new Set(pension.steps.map((s) => Number((s * 100).toFixed(3))))]).toEqual([8, 17.515, 18.771, 18.789]);
		expect(pension.reason).toBeUndefined();
		// Money only one way: nothing to solve.
		expect(
			at([
				['2025-01-01', 100],
				['2026-01-01', 200]
			])
		).toEqual({ rate: null, steps: [], reason: 'one_sided' });
		expect(at([['2025-01-01', -100]]).reason).toBe('one_sided');
		// The board's made-up share: Newton converges, but to 361,491% a year, outside −99% to 1,000%.
		const ipo = at([
			['2026-11-16', -140000],
			['2026-12-01', 196000]
		]);
		expect([ipo.rate, ipo.reason, (ipo.steps.at(-1) ?? 0) > 10]).toEqual([null, 'no_root', true]);
		// A near-total loss: Newton strays below −99%, and the bisection's two ends have the same sign.
		expect(
			at([
				['2025-01-01', -100000],
				['2026-01-01', 50]
			])
		).toMatchObject({ rate: null, reason: 'no_root' });
		// Fifty steps that never settle, with no change of sign between the ends.
		expect(
			at([
				['2024-01-01', -10],
				['2025-01-01', 10],
				['2026-01-01', -60]
			])
		).toMatchObject({
			rate: null,
			reason: 'no_root'
		});
	});

	it('MA-217: the records’ review switches', () => {
		expect([
			recordsMode('?records=slow'),
			recordsMode('?records=fail'),
			recordsMode('?records=behind'),
			recordsMode('?x')
		]).toEqual(['slow', 'fail', 'behind', undefined]);
	});
});

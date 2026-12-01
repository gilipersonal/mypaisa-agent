import { describe, expect, it } from 'vitest';
import {
	addMonths,
	depositValue,
	interestLeft,
	monthsFrom,
	paymentFor,
	paymentsLeft,
	quarters,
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

	it('MA-217: the records’ review switches', () => {
		expect([
			recordsMode('?records=slow'),
			recordsMode('?records=fail'),
			recordsMode('?records=behind'),
			recordsMode('?x')
		]).toEqual(['slow', 'fail', 'behind', undefined]);
	});
});

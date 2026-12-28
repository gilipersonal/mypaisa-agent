import { describe, expect, it } from 'vitest';
import { leavesOf, rowsOf } from './payouts-leaves.ts';
import { payouts } from './steps-samples.ts';

describe('MA-489 1a: an MIS is a year to a row', () => {
	it.each([
		[60, 5],
		[1, 1],
		[13, 2],
		[120, 10]
	])('%i payouts hang in %i rows', (count, rows) => {
		const { leaves } = payouts(count, 0).picture.draw;
		const got = rowsOf(leaves, 0);
		expect(got).toHaveLength(rows);
		expect(got.flatMap((r) => r.leaves)).toEqual(leaves);
	});

	it('tears off the ones that are in, row by row', () => {
		const { leaves } = payouts(60, 20).picture.draw;
		expect(rowsOf(leaves, 20).map((r) => r.paid)).toEqual([12, 8, 0, 0, 0]);
		expect(rowsOf(leaves, 60).map((r) => r.paid)).toEqual([12, 12, 12, 12, 12]);
	});

	it('the day the money comes back is the last payout’s own leaf', () => {
		const { draw } = payouts(12, 3).picture;
		const twice = [...draw.leaves.slice(0, -1), { day: '2026-04-02', label: 'Last', what: 'payout' as const }];
		const end = { day: '2026-04-02', label: 'Back', what: 'end' as const };
		expect(leavesOf({ ...draw, leaves: [...twice, end] })).toHaveLength(12);
		expect(leavesOf({ ...draw, leaves: [...twice, end] }).at(-1)?.what).toBe('end');
		expect(leavesOf(draw)).toBe(draw.leaves);
	});
});

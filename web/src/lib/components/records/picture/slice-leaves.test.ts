import { describe, expect, it } from 'vitest';
import { leavesOf } from './slice-leaves.ts';

const read = (taken: string, today: string, room = 13) =>
	leavesOf(taken, today, room).map((l) => `${l.month}${l.day ? ` ${l.day}` : ''}`);

describe('MA-489 1a: how old a figure is, a leaf for each month', () => {
	it('has the day it was taken, each month between, and today', () => {
		expect(read('2026-10-16', '2026-12-27')).toEqual(['Oct 16', 'Nov', 'Dec 27']);
		expect(read('2026-12-02', '2026-12-27')).toEqual(['Dec 2', 'Dec 27']);
		expect(read('2025-12-31', '2026-02-01')).toEqual(['Dec 31', 'Jan', 'Feb 1']);
	});
	it('is one leaf when it was taken today', () => {
		expect(leavesOf('2026-12-27', '2026-12-27', 9)).toEqual([{ month: 'Dec', day: '27', what: 'now' }]);
	});
	it('folds the months there is no room for, and counts them', () => {
		const leaves = leavesOf('2023-04-16', '2026-12-27', 9);
		expect(leaves).toHaveLength(8);
		expect(leaves[1]).toEqual({ month: '+38', what: 'folded' });
		// what is folded and what is shown are every month between
		expect(38 + leaves.filter((l) => l.what === 'between').length).toBe(43);
		expect(leavesOf('2023-04-16', '2026-12-27', 1)).toHaveLength(3);
	});
	it('has none for a day still to come, or for what is not a day', () => {
		expect(read('2027-01-01', '2026-12-27')).toEqual([]);
		expect(read('2026-12-28', '2026-12-27')).toEqual([]);
		expect(read('', '2026-12-27')).toEqual([]);
		expect(read('2026-12-27', 'today')).toEqual([]);
	});
});

import { describe, expect, it } from 'vitest';
import {
	NARROW_UNDER,
	PAGE_STEP,
	SHOW_NARROW,
	SHOW_WIDE,
	firstRows,
	matching,
	nextLabel,
	nextNote,
	pageCount,
	searchWords,
	shownCount,
	underGroups
} from './paging.ts';

const rows = Array.from({ length: 34 }, (_, i) => ({
	id: `r${String(i + 1)}`,
	name: `Fixed deposit ${String(i + 1)}`
}));

describe('the list rule: groups first, eight then the rest, a page of its own', () => {
	it('MA-381 AC2: an opened group shows 8 rows, 5 under 600 px, and the record open beside it too', () => {
		expect([SHOW_WIDE, SHOW_NARROW, NARROW_UNDER]).toEqual([8, 5, 600]);
		expect([shownCount(false), shownCount(true)]).toEqual([8, 5]);
		expect(firstRows(rows, 8).map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8']);
		expect(firstRows(rows, 5, 'r20').map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r20']);
		// A chosen row already among the first is not shown twice; one that is not in the group adds nothing.
		expect(firstRows(rows, 5, 'r2')).toHaveLength(5);
		expect(firstRows(rows, 5, 'nowhere')).toHaveLength(5);
		expect(firstRows(rows.slice(0, 3), 8)).toHaveLength(3);
	});

	it('MA-381 AC3: a search keeps the rows holding every word, in any case; an empty one keeps them all', () => {
		const list = [
			{ id: 'a', t: 'Fixed deposit · SBI  Akash · India' },
			{ id: 'b', t: 'Fixed deposit · HDFC  Mashu · India' },
			{ id: 'c', t: 'Fixed-rate saver · Nationwide  Mashu · UK' }
		];
		const text = (r: { t: string }) => r.t;
		expect(searchWords('  SBI   india ')).toEqual(['sbi', 'india']);
		expect(matching(list, 'sbi', text).map((r) => r.id)).toEqual(['a']);
		expect(matching(list, 'MASHU', text).map((r) => r.id)).toEqual(['b', 'c']);
		expect(matching(list, 'mashu uk', text).map((r) => r.id)).toEqual(['c']);
		expect(matching(list, 'kotak', text)).toEqual([]);
		expect(matching(list, '   ', text)).toHaveLength(3);
	});

	it('MA-381 AC3: the next 20 are added in the page, and the button says how many are left', () => {
		expect(PAGE_STEP).toBe(20);
		expect([pageCount(0, 34), pageCount(1, 34), pageCount(2, 34), pageCount(0, 7)]).toEqual([20, 34, 34, 7]);
		expect([nextLabel(14), nextLabel(20), nextLabel(21), nextLabel(1)]).toEqual([
			'Show the last 14',
			'Show the last 20',
			'Show the next 20',
			'Show the last 1'
		]);
		const noun = { one: 'deposit', many: 'deposits' };
		expect([nextNote(14, noun), nextNote(1, noun)]).toEqual([
			'14 more deposits · they join this page',
			'1 more deposit · they join this page'
		]);
	});

	it('MA-381 AC3: rows laid out under their periods, in the periods’ order, empty periods left out', () => {
		const periods = [{ id: 'm0' }, { id: 'q1' }, { id: 'q2' }];
		const dated = [
			{ id: 'x', p: 'q1' },
			{ id: 'y', p: 'm0' },
			{ id: 'z', p: 'q1' },
			{ id: 'w', p: undefined }
		];
		const laid = underGroups(dated, periods, (r) => r.p);
		expect(laid.map((s) => [s.group?.id, s.rows.map((r) => r.id)])).toEqual([
			['m0', ['y']],
			['q1', ['x', 'z']],
			[undefined, ['w']]
		]);
		expect(underGroups([{ id: 'y', p: 'm0' }], periods, (r) => r.p)).toHaveLength(1);
	});
});

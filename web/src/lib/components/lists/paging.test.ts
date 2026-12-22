import { describe, expect, it } from 'vitest';
import {
	FIRST_ROWS,
	NARROW_UNDER,
	SCROLL_STEP,
	SHOW_NARROW,
	SHOW_WIDE,
	WHOLE_ROWS,
	firstRows,
	footOf,
	headed,
	keptCount,
	matching,
	reaching,
	searchWords,
	shownCount,
	underGroups,
	upTo
} from './paging.ts';

const rows = Array.from({ length: 34 }, (_, i) => ({
	id: `r${String(i + 1)}`,
	name: `Fixed deposit ${String(i + 1)}`
}));

describe('the list rule: groups first, then their first rows', () => {
	it('MA-381 AC2: Budget shows 8 rows, 5 under 600 px; the record open beside a list is always among its rows', () => {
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

describe('MA-465: three rows on the page, the rest over it', () => {
	const by = (label: string, n: number) => ({
		id: label,
		label,
		rows: Array.from({ length: n }, (_, i) => `${label} ${String(i + 1)}`)
	});
	const years = [by('2027', 9), by('2028', 9), by('2029', 0), by('2030', 16)];
	const sizes = (groups: readonly { id: string; rows: readonly string[] }[]) =>
		groups.map((g) => [g.id, g.rows.length]);

	it('MA-465 AC1: five rows or fewer stay whole; six or more show three', () => {
		expect([WHOLE_ROWS, FIRST_ROWS, SCROLL_STEP]).toEqual([5, 3, 12]);
		expect([0, 1, 5, 6, 14, 200].map(keptCount)).toEqual([0, 1, 5, 3, 3, 3]);
	});

	it('MA-465 AC3: a dozen rows arrive at a time, across the headings, and a heading not reached yet is not drawn', () => {
		expect(sizes(upTo(years, 12))).toEqual([
			['2027', 9],
			['2028', 3]
		]);
		expect(sizes(upTo(years, 24))).toEqual([
			['2027', 9],
			['2028', 9],
			['2030', 6]
		]);
		expect(sizes(upTo(years, 500))).toEqual([
			['2027', 9],
			['2028', 9],
			['2030', 16]
		]);
		expect(upTo(years, 0)).toEqual([]);
	});

	it('MA-465 AC3: a jump draws up to its heading and a dozen past it, so the heading can reach the top', () => {
		expect([reaching(years, '2027'), reaching(years, '2028'), reaching(years, '2030')]).toEqual([21, 30, 46]);
	});

	it('MA-465 AC3: the foot counts them, with no page number', () => {
		expect([footOf(12, 34), footOf(34, 34)]).toEqual(['12 of 34, more as you scroll', 'All 34']);
	});

	it('MA-465 AC4: rows sit under the month they carry, in their order; with none for one of them, under no heading', () => {
		const sent = [
			{ id: 'a', under: 'December 2026' },
			{ id: 'b', under: 'December 2026' },
			{ id: 'c', under: 'June 2026' }
		];
		expect(headed(sent, (r) => r.under).map((g) => [g.label, g.rows.map((r) => r.id)])).toEqual([
			['December 2026', ['a', 'b']],
			['June 2026', ['c']]
		]);
		const mixed = [...sent, { id: 'd', under: undefined }];
		expect(headed(mixed, (r) => r.under)).toEqual([{ id: 'all', rows: mixed }]);
	});
});

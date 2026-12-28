import { describe, expect, it } from 'vitest';
import type { Picture, TermDraw } from '#lib/wealth/picture.ts';
import { partsOf } from './steps-common.ts';
import { monthly, policy, ppf } from './steps-samples.ts';
import { columnsOf, isDue, leavesOf, litLeaf, sameDay, sinceOf } from './term-days.ts';

const of = ({ picture }: { picture: Picture & { draw: TermDraw } }) => leavesOf(picture.draw, picture);

describe('MA-489 1a: a leaf for each day that matters', () => {
	it('a premium lights its own day, and the last day what it pays', () => {
		const leaves = of(policy(7));
		expect(leaves).toHaveLength(8);
		expect(leaves[4]).toMatchObject({ key: 'day:4', brings: 'premium' });
		expect(leaves[7]).toMatchObject({ key: 'end', what: 'end' });
		expect(leaves[7]?.brings).toBeUndefined();
	});

	it('a PPF’s last interest goes in on the day it opens', () => {
		const leaves = of(ppf(5));
		expect(leaves.map((l) => l.brings)).toEqual(['credit', 'credit', 'credit', 'credit', 'credit']);
		expect(leaves.at(-1)?.key).toBe('open');
	});

	it('but not when it opens on another day of the year', () => {
		const { draw } = ppf(3).picture;
		const days = [...(draw.days ?? []).slice(0, -1), { day: '2029-06-30', label: '30 Jun 2029', what: 'end' as const }];
		expect(leavesOf({ ...draw, days }, undefined).at(-1)?.brings).toBeUndefined();
	});

	it('two things on the last day share its leaf', () => {
		const { draw } = ppf(3).picture;
		const days = [...(draw.days ?? []), { day: '2029-03-31', label: '31 Mar 2029', what: 'credit' as const }];
		const leaves = leavesOf({ ...draw, days }, undefined);
		expect(leaves).toHaveLength(3);
		expect(leaves.at(-1)).toMatchObject({ what: 'end', brings: 'credit' });
	});

	it('finds the leaf a key lights, by either word for the end', () => {
		const leaves = of(ppf(5));
		expect(litLeaf(leaves, undefined)).toBe(-1);
		expect(litLeaf(leaves, 'day:2')).toBe(2);
		expect(litLeaf(leaves, 'open')).toBe(4);
		expect(litLeaf(leaves, 'end')).toBe(4);
		expect(litLeaf(leaves, 'cover')).toBe(-1);
		expect(leavesOf({ kind: 'term', scheme: 'other', counted: true }, undefined)).toEqual([]);
	});

	it('names the day of the year only when it is the same one', () => {
		const leaves = of(policy(3));
		expect(sameDay(leaves)).toBe('29 Apr');
		expect(sameDay([])).toBeUndefined();
		expect(sameDay(leaves.map((l, i) => (i === 1 ? { ...l, on: partsOf('2028-05-01') } : l)))).toBeUndefined();
	});
});

describe('MA-489 1a: the columns are on one scale', () => {
	it('stand as the api’s heights do', () => {
		const { now, cover, end } = columnsOf(policy(7).picture.draw, 7, false);
		expect(end).toBe(148);
		expect(now / 148).toBeCloseTo(21 / 52);
		expect((cover ?? 0) / 148).toBeCloseTo(35 / 52);
	});

	it('hidden, stand at the same places whatever the amounts', () => {
		const one = columnsOf(policy(7).picture.draw, 7, true);
		const other = columnsOf(policy(7, { nowY: 0.05, coverY: 0.9, endY: 0.3 }).picture.draw, 7, true);
		expect(other).toEqual(one);
	});

	it('draw no column that is not on record', () => {
		const bare = columnsOf({ kind: 'term', scheme: 'endowment', nowY: 1, counted: true }, 0, false);
		expect(bare).not.toHaveProperty('cover');
		expect(bare).not.toHaveProperty('end');
	});

	it('keep a pile of premiums under the awning, however many', () => {
		for (const n of [1, 7, 20, 25, 35]) {
			const { slab, cover } = columnsOf(policy(n).picture.draw, n, false);
			expect(slab * n).toBeLessThan(cover ?? 0);
			expect(slab).toBeGreaterThanOrEqual(2);
		}
	});

	it('MA-489: a premium a month for years is a slab a year, and stays under the awning (R1-f304)', () => {
		for (const n of [36, 60, 84, 120, 240]) {
			const { picture } = monthly(n);
			const leaves = leavesOf(picture.draw, picture);
			const slabs = leaves.filter(isDue);
			expect(slabs.length).toBeLessThanOrEqual(Math.ceil(n / 12) + 1);
			expect(
				slabs.flatMap((l) => l.days),
				'every premium is on a leaf, in its order'
			).toEqual(Array.from({ length: n }, (_, i) => `day:${String(i)}`));
			for (const coverY of [undefined, 0.3, 0.6, 1]) {
				const { slab, cover = 100 } = columnsOf(
					{ ...picture.draw, ...(coverY ? { coverY } : {}) },
					slabs.length,
					false
				);
				expect(slab * slabs.length).toBeLessThanOrEqual(cover - 16);
			}
		}
		expect(leavesOf(monthly(35).picture.draw, undefined)).toHaveLength(36);
	});

	it('MA-489: a day inside a year’s leaf lights that leaf, which is lit by its last (R1-f304)', () => {
		const leaves = of(monthly(60));
		expect(leaves[0]).toMatchObject({ key: 'day:11', on: { y: 2027 } });
		expect(litLeaf(leaves, 'day:0')).toBe(0);
		expect(litLeaf(leaves, 'day:12')).toBe(1);
		expect(litLeaf(leaves, 'end')).toBe(leaves.length - 1);
	});
});

describe('MA-489 1a: the months since one matured', () => {
	const since = (from: string, to: string) => sinceOf(partsOf(from), partsOf(to));

	it('has a leaf a month, the day on the first and on today', () => {
		const got = since('2025-06-11', '2026-12-02');
		expect(got).toMatchObject({ years: false, column: 6, rows: 2 });
		expect(got.leaves).toHaveLength(19);
		expect(got.leaves[0]).toEqual({ month: 'Jun', day: '11', kind: 'then' });
		expect(got.leaves[7]).toEqual({ month: 'Jan', kind: 'between' });
		expect(got.leaves.at(-1)).toEqual({ month: 'Dec', day: '2', kind: 'now' });
	});

	it('is one leaf in the month it matured', () => {
		expect(since('2026-12-01', '2026-12-02').leaves).toEqual([{ month: 'Dec', day: '1', kind: 'then' }]);
	});

	it('is a leaf a year past two years', () => {
		const got = since('2021-06-11', '2026-12-02');
		expect(got).toMatchObject({ years: true, rows: 1 });
		expect(got.leaves.map((l) => l.day)).toEqual(['2021', '2022', '2023', '2024', '2025', '2026']);
		expect(got.leaves[1]?.month).toBe('all year');
	});
});

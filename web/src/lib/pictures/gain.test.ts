import { describe, expect, test } from 'vitest';
import type { Corner2 } from './bench.ts';
import { barsOf, gainOf, half, levelOf, stallsOf } from './gain.ts';

describe('MA-503: what the picture of an investment says of its gain', () => {
	test('says nothing where nobody does, and stands in stone where amounts are on show and it has none', () => {
		expect(gainOf({})).toMatchObject({ known: false, blank: false, up: 0, down: 0 });
		expect(gainOf({ hidden: false })).toMatchObject({ known: false, blank: true });
	});
	test('says how much rose or fell, and no more than there is room for', () => {
		expect(gainOf({ up: 0.3 })).toMatchObject({ known: true, blank: false, up: 0.3, down: 0 });
		expect(gainOf({ down: 9 }).down).toBeLessThan(2);
		expect(gainOf({ up: 9 }).up).toBe(1);
	});
	test('tells nothing of it while amounts are hidden', () => {
		expect(gainOf({ hidden: true, up: 0.3, down: 0.1, empty: true })).toEqual({
			known: false,
			blank: false,
			up: 0,
			down: 0,
			empty: false
		});
	});

	test('cuts an outline where its gain began, and loses none of it', () => {
		const box: Corner2[] = [
			[0, 0],
			[1, 0],
			[1, 4],
			[0, 4]
		];
		const level = levelOf(4, 4, 0.25);
		expect(half(box, level, true).map(([, y]) => y)).toEqual(expect.arrayContaining([3, 4]));
		expect(Math.max(...half(box, level, false).map(([, y]) => y))).toBe(3);
		expect(half(box, levelOf(4, 4, 0), true)).toEqual([]);
		expect(half(box, levelOf(4, 4, 0), false)).toEqual(box);
	});

	test('holds a bar for each thing in it, five when nobody says, and as many as fit', () => {
		expect([{ n: 2 }, { n: 7 }, { n: 40 }, {}, { n: 2, hidden: true }].map(barsOf)).toEqual([2, 7, 7, 5, 5]);
	});
	test('opens a stall for each, and shuts the arches with nothing behind them', () => {
		expect(stallsOf({ n: 3 })).toEqual({ arches: 5, open: 3, stocked: true });
		expect(stallsOf({ n: 30 }).arches).toBe(7);
		expect(stallsOf({})).toEqual({ arches: 5, open: 5, stocked: false });
		expect(stallsOf({ n: 3, hidden: true }).stocked).toBe(false);
	});
});

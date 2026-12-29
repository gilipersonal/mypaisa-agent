// MA-496: the paper as the islands know it: its edge, and a smooth roof over it.
import { describe, expect, it } from 'vitest';
import type { RidgeView } from '../parts.ts';
import { CELL, higher, over, survey } from './ground.ts';

/** Twenty months, 20 px each, from today at 0; it steps down from 200 to 300 at month 10. */
const view = (more: Partial<RidgeView> = {}): RidgeView => ({
	width: 400,
	height: 400,
	ground: 380,
	x: (m) => (m < 0 || m > 20 ? NaN : m * 20),
	y: (m) => (m < 10 ? 200 : 300),
	foot: () => null,
	...more
});
const read = (v: RidgeView | null, from = 0) => survey({ view: v, from, w: 400, h: 400, wide: 100 });

describe('MA-496: the ground under the islands', () => {
	it('MA-496: it is the top of the paper at every fourth pixel, from whichever month it is read', () => {
		const { land } = read(view());
		expect(land).toHaveLength(400 / CELL + 2);
		expect(over(land, 40)).toBe(200);
		expect(over(land, 320)).toBe(300);
		expect(read(view(), 7).land).toEqual(land);
	});

	it('MA-496: the roof is the highest within reach, with no corner, and never under the paper', () => {
		const { land, roof } = read(view());
		roof.forEach((y, i) => {
			expect(y).toBeLessThanOrEqual((land[i] ?? 0) + 1e-6);
			expect(Math.abs(y - (roof[i + 1] ?? y))).toBeLessThan(6);
		});
		// just past the step an island is still held up by what is beside it
		expect(over(roof, 210)).toBeLessThan(240);
		expect(over(land, 210)).toBe(300);
	});

	it('MA-496: with no range, or one whose places are not numbers yet, it is level', () => {
		expect(new Set(read(null).land)).toEqual(new Set([328]));
		expect(new Set(read(view({ x: () => NaN })).land)).toEqual(new Set([328]));
		expect(new Set(read(view({ y: () => NaN })).land)).toEqual(new Set([328]));
	});

	it('MA-496: of two roofs the higher is kept, and one of another width is not mixed in', () => {
		expect(higher([10, 20], [15, 5])).toEqual([10, 5]);
		expect(higher([10, 20], [1])).toEqual([10, 20]);
		expect(over([], 5)).toBe(0);
	});
});

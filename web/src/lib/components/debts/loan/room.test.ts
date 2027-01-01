// MA-505: how much room the island has on each width, and how large the figure is beside or over it.
import { describe, expect, it } from 'vitest';
import { figOf, groundOf, padOf, roomOf, SHORT_FIG } from './room.ts';

describe('MA-505: the island’s room', () => {
	const phone = { phone: true, beside: false, view: 844, top: 130, cover: 110 };

	it('MA-505: on a laptop it is one height beside its words, and taller under them', () => {
		const wide = { phone: false, beside: true, view: 900, top: 90, at: 'low' as const, cover: 0 };
		expect(roomOf(wide)).toEqual({ height: 648, hero: 648, scroll: 0 });
		expect(roomOf({ ...wide, beside: false }).height).toBe(720);
	});

	it('MA-505: on a phone it ends under the sheet’s edge', () => {
		expect(roomOf({ ...phone, at: 'low' })).toEqual({ height: 844 - 130 - 110 + 30, hero: 714, scroll: 0 });
		const small = roomOf({ ...phone, at: 'low', view: 480 });
		expect(small.height, 'never lower than it can be read').toBe(316);
		expect(130 + small.hero - 480, 'and the page scrolls by what is hidden of it').toBe(130 + 316 - 30 - (480 - 110));
	});

	it('MA-505: with the sheet at half the page goes up under its heading; at full nothing is drawn anew', () => {
		const half = roomOf({ ...phone, at: 'half', cover: 422 });
		expect(half).toEqual({ height: 844 - 6 - 422 + 30, hero: 844, scroll: 124 });
		expect(roomOf({ ...phone, at: 'full', cover: 800 })).toEqual(half);
		expect(roomOf({ ...phone, at: 'half', view: 480, cover: 300 }).height).toBe(300);
	});

	it('MA-505: a small phone’s ground is lower and its words fewer', () => {
		expect(groundOf({ phone: false, height: 648, fig: 100, ranged: true })).toEqual({
			ground: 112,
			range: 132,
			short: false
		});
		expect(groundOf({ phone: false, height: 648, fig: 100, ranged: false }).range).toBe(76);
		expect(groundOf({ phone: true, height: 634, fig: 60, ranged: true })).toEqual({
			ground: 110,
			range: 78,
			short: false
		});
		expect(groundOf({ phone: true, height: 634, fig: 60, ranged: false }).range).toBe(40);
		expect(groundOf({ phone: true, height: 360, fig: SHORT_FIG, ranged: true })).toMatchObject({
			short: true,
			range: 30
		});
	});

	it('MA-505: the island composes itself in what the words, the ground and its chain leave', () => {
		const wide = {
			phone: false,
			beside: true,
			width: 1100,
			left: 640,
			words: 300,
			ground: 112,
			near: false,
			hangs: true
		};
		expect(padOf(wide)).toEqual({ top: 16, right: 466, bottom: 142, left: 49.5 });
		expect(padOf({ ...wide, hangs: false }).bottom).toBe(120);
		expect(padOf({ ...wide, near: true })).toMatchObject({ top: 30, bottom: 102 });
		const over = { ...wide, phone: true, beside: false, width: 390 };
		expect(padOf(over)).toEqual({ top: 306, right: 10, bottom: 129, left: 10 });
		expect(padOf({ ...over, phone: false, near: true })).toEqual({ top: 312, right: 10, bottom: 106, left: 10 });
	});

	it('MA-505: the figure is as large as its longest allows, and no larger than its place', () => {
		const at = { phone: false, beside: true, still: false, width: 1100, wide: 4 };
		expect(figOf(at)).toBe(104);
		expect(figOf({ ...at, wide: 6 })).toBe(75);
		expect(figOf({ ...at, beside: false, width: 900 })).toBe(88);
		const small = { phone: true, beside: false, still: false, width: 320, wide: 5 };
		expect(figOf(small)).toBe(47);
		expect(figOf({ ...small, still: true }), 'no arrow beside it').toBe(57);
		expect(figOf({ ...small, wide: 0 })).toBe(64);
	});
});

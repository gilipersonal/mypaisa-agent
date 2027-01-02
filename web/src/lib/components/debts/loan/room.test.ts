// MA-505: how much room the island has on each width, and how large the figure is beside or over it.
import { describe, expect, it } from 'vitest';
import { restLook, seen } from '../../through/camera.ts';
import { edgeOf } from '../../through/edge.ts';
import { labelled } from '../../through/plates.ts';
import { holdOf } from '../hold/subject.ts';
import { DEBTS, poseAt } from '../hold/testing.ts';
import { figOf, groundOf, overOf, padOf, payFigOf, rangeUnder, roomOf, SHORT_FIG } from './room.ts';

describe('MA-505: the island’s room', () => {
	const phone = { phone: true, beside: false, view: 844, top: 130, cover: 110 };

	it('MA-505: on a laptop it is one height beside its words, and taller under them', () => {
		const wide = { phone: false, beside: true, view: 900, top: 90, at: 'low' as const, cover: 0 };
		expect(roomOf(wide)).toEqual({ height: 648, hero: 648, scroll: 0 });
		expect(roomOf({ ...wide, beside: false }).height).toBe(720);
	});

	it('MA-505: on a phone it ends under the sheet’s edge', () => {
		expect(roomOf({ ...phone, at: 'low' })).toEqual({ height: 844 - 130 - 110 + 30, hero: 714, scroll: 0 });
		expect(roomOf({ ...phone, at: 'low', view: 480 }).height, 'never lower than it can be read').toBe(290);
	});

	it('MA-505 QA-d8: in a short window the page opens with the ruler over the sheet, as far up as its heading allows', () => {
		// 320 x 640 with a name of three lines, a laptop's window at twice the size, a small phone
		for (const [view, top, cover, up] of [
			[640, 204, 176, 0],
			[450, 126, 153, 89],
			[568, 174, 176, 42]
		] as const) {
			const room = roomOf({ phone: true, beside: false, view, top, at: 'low', cover });
			expect(room.scroll).toBe(up);
			expect(top - room.scroll + room.height - 30, 'its foot is where the sheet begins').toBeLessThanOrEqual(
				view - cover
			);
			expect(top + room.hero - view, 'the page is long enough to go up by as much').toBeGreaterThanOrEqual(room.scroll);
		}
		// a phone on its side: no further than the top of the picture
		expect(roomOf({ ...phone, view: 375, top: 154, at: 'low', cover: 153 }).scroll).toBe(148);
		// nothing is measured yet, and nothing moves
		expect(roomOf({ ...phone, view: 0, top: 0, at: 'low', cover: 0 }).scroll).toBe(0);
		expect(roomOf({ ...phone, view: 450, at: 'low', cover: 0 }).scroll).toBe(0);
	});

	it('MA-505: with the sheet at half the page goes up under its heading; at full nothing is drawn anew', () => {
		const half = roomOf({ ...phone, at: 'half', cover: 422 });
		expect(half).toEqual({ height: 844 - 6 - 422 + 30, hero: 844, scroll: 124 });
		expect(roomOf({ ...phone, at: 'full', cover: 800 })).toEqual(half);
		expect(roomOf({ ...phone, at: 'half', view: 480, cover: 300 }).height).toBe(300);
	});

	it('MA-505: a small phone’s ground is lower and its words fewer', () => {
		expect(groundOf({ phone: false, width: 1100, height: 648, fig: 100, ranged: true })).toEqual({
			ground: 112,
			range: 132,
			short: false
		});
		expect(groundOf({ phone: false, width: 1100, height: 648, fig: 100, ranged: false }).range).toBe(76);
		expect(groundOf({ phone: true, width: 390, height: 634, fig: 60, ranged: true })).toEqual({
			ground: 110,
			range: 78,
			short: false
		});
		expect(groundOf({ phone: true, width: 390, height: 634, fig: 60, ranged: false }).range).toBe(40);
		expect(groundOf({ phone: true, width: 390, height: 360, fig: SHORT_FIG, ranged: true })).toMatchObject({
			short: true,
			range: 30
		});
	});

	it('MA-505: a loan still level under the words stops below them, and one that has come down by then is as high as ever', () => {
		const at = { most: 132, shore: 538, foot: 433 };
		expect(rangeUnder({ ...at, left: 1 })).toBe(93);
		expect(538 - rangeUnder({ ...at, left: 1 }), 'the line is under the buttons').toBeGreaterThan(433);
		expect(rangeUnder({ ...at, left: 0.5 })).toBe(132);
		expect(rangeUnder({ ...at, foot: 530, left: 1 }), 'never flat on the shore').toBe(48);
		expect(rangeUnder({ ...at, foot: 0, left: 1 }), 'before the words are measured').toBe(132);
		expect(rangeUnder({ ...at, left: 0 })).toBe(132);
	});
	it('MA-505 QA-d8: on a wider phone the words at the ends of the ruler stay over the sheet as well', () => {
		const at = { phone: true, height: 634, fig: 60, ranged: true };
		const more = groundOf({ ...at, width: 720 }).ground - groundOf({ ...at, width: 390 }).ground;
		expect(more).toBeGreaterThanOrEqual(Math.round(edgeOf(720).at(66) - edgeOf(390).at(66)));
		expect(groundOf({ ...at, width: 320 }).ground).toBe(110);
	});

	it('MA-505 QA-d1: near to a payment the figure gives way, so the last button ends above the ruler', () => {
		const at = { height: 648, ground: 112, large: 104 };
		expect(payFigOf(at)).toBe(58);
		// 20 px over the words, 458 of them but for the figure's own line, and the ground under them
		expect(Math.round(payFigOf(at) * 1.06) + 458, 'as tall as it ever is').toBeLessThanOrEqual(648 - 112 - 16);
		expect(payFigOf({ ...at, large: 40 }), 'a long amount is smaller still').toBe(40);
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

	it('MA-505: on a small phone the one label stands beside the island, which moves over for it, and not across it', () => {
		const island = holdOf(DEBTS.mortgage, { hidden: false });
		const [width, height, words] = [320, 329, 80];
		const ground = groundOf({ phone: true, width, height, fig: SHORT_FIG, ranged: true });
		const at = { phone: true, beside: false, width, left: 16, words, ground: ground.ground, near: false, hangs: true };
		const lookInside = (aside: boolean) => {
			const look = restLook(island.bounds, { w: width, h: height }, padOf({ ...at, aside }));
			const ring = island.anchor('ring', poseAt(65));
			if (!ring) return [];
			return labelled(
				[{ id: 'ring', at: seen(ring.tip, look), w: 101, h: 44, side: 'left', above: true }],
				{ l: 8, t: 8, r: width - 8, b: height - 8 },
				[
					{ l: 16, t: 2, r: width - 16, b: words },
					{ l: 0, t: height - ground.ground, r: width, b: height }
				]
			).map((l) => l.stand);
		};
		expect(ground.short).toBe(true);
		expect(lookInside(true)).toEqual(['left']);
		expect(lookInside(false), 'in the middle it has no room there').not.toEqual(['left']);
		expect(padOf({ ...at, aside: true, near: true }).left, 'gone near, a part is in the middle').toBe(10);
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

	it('MA-505 QA2-d1: on a tablet the longest figure ends before the facts beside it, however wide the page is', () => {
		// a loan of a few thousand, of lakhs and of crores, each in its face's widths
		for (const wide of [2.9, 4.6, 5.5, 6.6, 7.4])
			for (let width = 600; width <= 1300; width++) {
				const fig = figOf({ phone: false, beside: false, still: false, width, wide });
				expect(fig * wide, `${String(width)} px`).toBeLessThanOrEqual(overOf(width));
				expect(28 + overOf(width) + 28, 'and the facts have their own room').toBeLessThan(width - 28);
				expect(fig, 'it is still the largest thing said').toBeGreaterThan(32);
			}
	});
});

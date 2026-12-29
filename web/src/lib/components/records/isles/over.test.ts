// MA-497 (3a): what lies over the picture on Assets: the room left for the island on a wide page and behind a phone's
// sheet, and which labels stand on it.
import { describe, expect, it, vi } from 'vitest';
import type { IsleThing } from '#lib/wealth/isles.ts';
import type { Spot } from '#lib/world/types.ts';
import { pageOf } from './made-up.ts';
import { barsOf, coversOf, platesOf, type Sizes } from './over.ts';

const WIDE: Sizes = { w: 1116, h: 664, top: 162, sum: 90, card: 348, view: 900, at: 107, scrolled: 0 };
const PHONE: Sizes = { w: 390, h: 747, top: 280, sum: 78, card: 0, view: 747, at: 145, scrolled: 0 };

describe('MA-497: the room the island has', () => {
	it('MA-497: on a wide page it is left of the card and under the total', () => {
		expect(coversOf(WIDE, { phone: false, tuck: false, covered: 0 })).toEqual({
			top: 154,
			right: 372,
			bottom: 84,
			left: 0
		});
	});

	it('MA-497: on a phone it is over the sheet, and grows under the total when the parts step aside', () => {
		const low = coversOf(PHONE, { phone: true, tuck: false, covered: 86 });
		expect(low).toEqual({ top: 282, right: 0, bottom: 86 + 145, left: 0 });
		// the page has scrolled to the picture's top, so nothing of it is under the screen's foot
		const half = coversOf({ ...PHONE, scrolled: 145 }, { phone: true, tuck: true, covered: 400 });
		expect(half).toEqual({ top: 80, right: 0, bottom: 400, left: 0 });
	});

	it('MA-497: before it is measured nothing is covered', () => {
		expect(coversOf({ ...WIDE, w: 0 }, { phone: false, tuck: false, covered: 0 }).top).toBe(0);
	});

	it('MA-497: no label stands on an arrow', () => {
		const [back, on] = barsOf(WIDE, { top: 154, right: 372, bottom: 84, left: 0 }, 345);
		expect(back).toEqual({ l: 0, r: 56, t: 345, b: 389 });
		expect(on).toEqual({ l: 688, r: 744, t: 345, b: 389 });
	});
});

describe('MA-497: the labels', () => {
	const isle = pageOf().isles.kinds.find((k) => k.id === 'investments');
	if (!isle) throw new Error('no investments');
	const things: readonly IsleThing[] = isle.things;
	const spot = (wide: number): Spot => ({
		x: 0,
		y: 0,
		seen: true,
		front: true,
		box: { l: 0, t: 0, r: wide, b: 10 },
		low: { x: 0, y: 10 },
		size: wide / 2
	});
	const near = vi.fn();
	const back = vi.fn();
	const at = { phone: false, low: true, w: 1116, at: () => spot(100), near, back };

	it('MA-497: the largest are named, five on a wide page and fewer where there is less room', () => {
		const names = (over: Partial<typeof at>) =>
			platesOf({ isle, rec: undefined, things }, 'GBP', { ...at, ...over }).length;
		expect([names({}), names({ w: 720 }), names({ phone: true }), names({ phone: true, low: false })]).toEqual([
			5, 3, 3, 2
		]);
	});

	it('MA-497: a label goes near its record, and one wider than its label carries it', () => {
		const [first, second] = platesOf({ isle, rec: undefined, things }, 'GBP', { ...at, at: () => spot(240) });
		expect([first?.like, second?.like]).toEqual(['on', undefined]);
		second?.go();
		expect(near).toHaveBeenCalledWith(things[1]?.id);
	});

	it('MA-497: near to one, its own label alone, which leads back', () => {
		const thing = things[0];
		if (!thing) throw new Error('no record');
		const plates = platesOf({ isle, rec: { thing, kind: 'investments' }, things }, 'GBP', at);
		expect(plates.map((p) => [p.id, p.say])).toEqual([[thing.id, 'Back to all of Investments']]);
		plates[0]?.go();
		expect(back).toHaveBeenCalledOnce();
	});

	it('MA-497: an empty view has none', () => {
		expect(platesOf({ isle: undefined, rec: undefined, things: [] }, 'GBP', at)).toEqual([]);
	});
});

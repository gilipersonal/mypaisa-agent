// MA-497: where the plates over the picture stand (3a's `U.labels`), and when they step aside.
import { describe, expect, it } from 'vitest';
import type { Box, Spot } from '#lib/world/types.ts';
import {
	MOST,
	Stillness,
	crosses,
	farthest,
	meets,
	placed,
	poleOf,
	type Placed,
	type PlateAsk,
	type PlateRoom
} from './plates.ts';

const spot = (l: number, t: number, w: number, h: number, more: Partial<Spot> = {}): Spot => ({
	x: l + w / 2,
	y: t,
	seen: true,
	front: true,
	box: { l, t, r: l + w, b: t + h },
	low: { x: l + w / 2, y: t + h },
	size: w / 2,
	...more
});
const ROOM: Box = { l: 10, t: 60, r: 380, b: 690 };
const over: PlateRoom = { room: ROOM };
const boxOf = (p: Placed | undefined, ask: PlateAsk): Box => {
	if (!p) throw new Error(`${ask.id} has no place`);
	return { l: p.x, t: p.y, r: p.x + ask.w, b: p.y + ask.h };
};
/** The phone's picture: an island in front, its largest stone, and a small one far to the right. */
const AT: Record<string, Spot> = {
	property: spot(95, 380, 185, 210),
	mortgage: spot(135, 610, 95, 65),
	flex: spot(345, 670, 18, 12),
	car: spot(70, 670, 18, 12),
	hdfc: spot(250, 540, 26, 20)
};
const at = (id: string) => AT[id];
const ask = (id: string, like: PlateAsk['like'] = 'over', w = 94, h = 47): PlateAsk => ({ id, w, h, like });

describe('MA-497: a plate stands beside what it names', () => {
	it('MA-497: the island in front wears its own on its rock, with no pole', () => {
		const asks = [ask('property', 'rock', 108, 44)];
		const [p] = placed(asks, at, over);
		expect(p?.pole).toBeUndefined();
		// the middle of the rock, under its ground
		expect((p?.x ?? 0) + 54).toBeCloseTo(187.5, 1);
		expect((p?.y ?? 0) + 22).toBeCloseTo(380 + 210 * 0.655, 1);
	});

	it('MA-497: none touches another, none lies on what it names, and all stand in the room', () => {
		const asks = [ask('property', 'rock', 108, 44), ask('mortgage', 'side'), ask('flex'), ask('car'), ask('hdfc')];
		const found = placed(asks, at, over);
		const boxes = found.flatMap((p, i) => (p && asks[i] ? [boxOf(p, asks[i])] : []));
		expect(boxes.length).toBeGreaterThanOrEqual(4);
		boxes.forEach((box, i) => {
			expect(box.l).toBeGreaterThanOrEqual(ROOM.l);
			expect(box.r).toBeLessThanOrEqual(ROOM.r);
			expect(box.t).toBeGreaterThanOrEqual(ROOM.t);
			expect(box.b).toBeLessThanOrEqual(ROOM.b);
			for (const other of boxes.slice(i + 1)) expect(meets(box, other, 6.9)).toBe(false);
		});
		const flex = found[2];
		expect(flex && AT.flex && meets(boxOf(flex, ask('flex')), AT.flex.box)).toBe(false);
	});

	it('MA-497: a stone’s stands at its side when asked, and its pole ends on it', () => {
		// the island it hangs under is over it
		const [p] = placed([ask('mortgage', 'side')], at, { ...over, lead: AT.property?.box });
		const box = boxOf(p, ask('mortgage'));
		expect(box.r < 135 || box.l > 230).toBe(true);
		expect(p?.pole?.x2).toBeGreaterThan(135);
		expect(p?.pole?.x2).toBeLessThan(230);
	});

	it('MA-497: among others a large thing wears its own half off its corner, clear of its face; alone, on it', () => {
		const house = { big: spot(120, 200, 200, 300), shed: spot(330, 640, 20, 12) };
		const where = (id: string) => house[id as keyof typeof house];
		const room = { ...ROOM, t: 190 };
		const asks = [ask('big', 'over', 110), ask('shed')];
		const [among] = placed(asks, where, { room });
		expect(Math.min(Math.abs(110 - (320 - (among?.x ?? 0))), Math.abs(120 - (among?.x ?? 0)))).toBeLessThan(75);
		expect((among?.x ?? 0) + 55).not.toBeCloseTo(220, 0);
		const [alone] = placed([ask('big', 'over', 110)], where, { room });
		expect((alone?.x ?? 0) + 55).toBeCloseTo(220, 0);
	});

	it('MA-497: it keeps off a control that lies over the picture', () => {
		const keep = [{ l: 60, t: 540, r: 330, b: 612 }];
		const [p] = placed([ask('mortgage')], at, { ...over, keep });
		expect(p === undefined || !meets(boxOf(p, ask('mortgage')), keep[0] ?? ROOM, 5.9)).toBe(true);
	});

	it('MA-497: one with nowhere to stand is left out rather than put beside the wrong thing', () => {
		const wall = [{ l: 0, t: 0, r: 390, b: 844 }];
		expect(placed([ask('mortgage')], at, { ...over, keep: wall })).toEqual([undefined]);
	});

	it('MA-497: one whose thing is out of sight, out of the room or unknown is left out', () => {
		const gone: Record<string, Spot | null> = {
			behind: spot(100, 300, 50, 50, { seen: false }),
			away: spot(900, 300, 50, 50),
			nowhere: spot(Number.NaN, 300, 50, 50),
			none: null
		};
		const asks = ['behind', 'away', 'nowhere', 'none', 'unknown'].map((id) => ask(id));
		expect(placed(asks, (id) => gone[id], over)).toEqual(asks.map(() => undefined));
	});

	it('MA-497: never more than five, whatever is asked', () => {
		const spread = Object.fromEntries(
			Array.from({ length: 8 }, (_x, i) => [String(i), spot(20 + i * 44, 300, 20, 20)])
		);
		const asks = Object.keys(spread).map((id) => ask(id, 'over', 40, 20));
		const found = placed(asks, (id) => spread[id], over);
		expect(found).toHaveLength(8);
		expect(found.filter(Boolean).length).toBeLessThanOrEqual(MOST);
		expect(found.slice(MOST).every((p) => p === undefined)).toBe(true);
	});

	it('MA-497: when two cannot both stand, the first keeps its place', () => {
		const narrow: PlateRoom = { room: { l: 10, t: 550, r: 120, b: 612 } };
		const both: Record<string, Spot> = { a: spot(50, 614, 20, 20), b: spot(60, 614, 20, 20) };
		const found = placed([ask('a'), ask('b')], (id) => both[id], narrow);
		expect(found.map(Boolean)).toEqual([true, false]);
	});

	it('MA-497: it stays where it was when nothing better has come', () => {
		const one = ask('mortgage', 'side');
		const [first] = placed([one], at, over);
		if (!first) throw new Error('no place');
		const was = { x: first.x - first.from.x, y: first.y - first.from.y };
		const moved: Spot = { ...spot(137, 611, 95, 65) };
		const [then] = placed([{ ...one, was }], () => moved, over);
		expect(then?.x).toBeCloseTo(first.x + 2, 0);
		expect(then?.y).toBeCloseTo(first.y + 1, 0);
	});

	it('MA-497: a second one is not tied to a foot behind something solid', () => {
		const solid = [{ l: 60, t: 500, r: 300, b: 720 }];
		const asks = [ask('property', 'rock', 108, 44), ask('mortgage', 'side')];
		const [, open] = placed(asks, at, over);
		const [, walled] = placed(asks, at, { ...over, solid });
		expect(open).toBeDefined();
		expect(walled).not.toEqual(open);
	});

	it('MA-497: it keeps off the island in front and the other things there', () => {
		const off = [{ id: 'hdfc', box: { l: 240, t: 480, r: 330, b: 600 } }];
		const lead = AT.property?.box;
		const [p] = placed([ask('hdfc')], at, { ...over, off, lead });
		const [q] = placed([ask('flex')], at, { ...over, off, lead });
		expect(p).toBeDefined();
		expect(q && meets(boxOf(q, ask('flex')), off[0]?.box ?? ROOM)).toBe(false);
	});
});

describe('MA-497: a pole', () => {
	const plate: Box = { l: 100, t: 100, r: 200, b: 140 };
	it('MA-501 QA-s7: ends on a chair’s back and not in the sky over its seat, and lower down on its near side', () => {
		// its highest point is the top of its back, far to the left of its middle
		const chair = { l: 200, t: 100, r: 330, b: 220, ax: 216 };
		const right = (t: number) => poleOf({ l: 380, t, r: 540, b: t + 40 }, chair)?.x2 ?? 0;
		expect(right(94)).toBe(220);
		expect(right(170)).toBeGreaterThan(290);
		expect(poleOf({ l: 20, t: 94, r: 160, b: 134 }, chair)?.x2).toBe(212);
		// what is as wide at its top as at its foot keeps the nearest side
		expect(poleOf({ l: 380, t: 94, r: 540, b: 134 }, { ...chair, ax: 262 })?.x2).toBeGreaterThan(290);
	});
	it('MA-497: goes from the plate’s near edge to the thing under, over or beside it', () => {
		expect(poleOf(plate, { l: 140, t: 180, r: 160, b: 220 })).toMatchObject({ x2: 150, y1: 130 });
		expect(poleOf(plate, { l: 140, t: 40, r: 160, b: 70 })?.y2).toBe(68);
		expect(poleOf(plate, { l: 260, t: 90, r: 320, b: 160 })?.x2).toBeLessThan(292);
		expect(poleOf(plate, { l: 20, t: 90, r: 70, b: 160 })?.x2).toBeGreaterThan(44);
		expect(poleOf(plate, { l: 100, t: 150, r: 200, b: 190, ax: 130 })?.x2).toBe(130);
	});
	it('MA-497: is not drawn where the two all but touch', () => {
		expect(poleOf(plate, { l: 201, t: 100, r: 204, b: 140 })).toBeUndefined();
	});
	it('MA-497: knows the box it goes through', () => {
		const pole = { x1: 0, y1: 0, x2: 100, y2: 100, seen: 141 };
		expect(crosses(pole, { l: 40, t: 40, r: 60, b: 60 }, 0)).toBe(true);
		expect(crosses(pole, { l: 80, t: 0, r: 99, b: 20 }, 0)).toBe(false);
		expect(crosses(undefined, plate, 0)).toBe(false);
	});
});

describe('MA-497: the plates step aside while the picture moves', () => {
	it('MA-497: they go at a turn, wait for three still frames, and follow a slow drift', () => {
		const still = new Stillness();
		expect([0, 0, 0].map((far) => still.frame(far))).toEqual(['wait', 'wait', 'come']);
		still.come();
		expect(still.there).toBe(true);
		expect(still.frame(2)).toBe('follow');
		expect(still.frame(12)).toBe('leave');
		expect(still.there).toBe(false);
		expect([0, 4, 0, 0, 0].map((far) => still.frame(far))).toEqual(['wait', 'wait', 'wait', 'wait', 'come']);
	});
	it('MA-497: how far is the farthest of them, and one gone out of sight is far', () => {
		const before = new Map([
			['a', spot(0, 0, 10, 10)],
			['b', spot(50, 0, 10, 10)]
		]);
		expect(farthest(before, new Map([['a', spot(3, 4, 10, 10)]]))).toBeCloseTo(5);
		expect(farthest(before, new Map([['b', null]]))).toBe(99);
		expect(farthest(before, new Map([['new', spot(9, 9, 1, 1)]]))).toBe(0);
	});
});

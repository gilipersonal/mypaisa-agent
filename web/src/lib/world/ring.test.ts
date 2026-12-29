import { describe, expect, it } from 'vitest';
import {
	angleAt,
	clamp,
	ends,
	geo,
	LAND,
	layOf,
	nearest,
	placeOf,
	ringOf,
	roomOf,
	scaleOf,
	shortWay,
	soft,
	standOf,
	TAU,
	wrap
} from './ring.ts';

const NO_PAD = { top: 0, right: 0, bottom: 0, left: 0 };
const desk = roomOf({ w: 1100, h: 700 }, NO_PAD);
const phone = roomOf({ w: 390, h: 700 }, { ...NO_PAD, top: 200, bottom: 60 });
const scale = scaleOf([1, 0.4, 0.3, 0.2, 0.05], [0.35]);
const radii = [1, 0.4, 0.3, 0.2, 0.05].map((p) => scale.land(p, 0));
const five = ringOf(radii);

describe('the one scale', () => {
	it('MA-497: land and stone cover ground in the same measure, from zero', () => {
		const area = (p: number): number => Math.PI * scale.land(p, 0) ** 2;
		expect(area(0.4) / area(0.1)).toBeCloseTo(4, 9);
		expect(scale.block(0.35, 0) ** 2 / area(1)).toBeCloseTo(0.35, 9);
		expect(scale.land(0, 0)).toBe(0);
		expect(scale.block(0, 0)).toBe(0);
		expect(scale.land(1, 0)).toBeCloseTo(LAND, 9);
	});
	it('MA-497: a debt larger than any island makes the islands smaller, never itself', () => {
		const owed = scaleOf([0.4], [1]);
		expect(owed.land(0.4, 0)).toBeLessThan(LAND);
		expect(owed.block(1, 0) ** 2 / (Math.PI * owed.land(0.4, 0) ** 2)).toBeCloseTo(2.5, 9);
	});
	it('MA-497: with amounts hidden every island and every stone is one size, whatever it is worth', () => {
		expect(new Set([1, 0.4, 0.001, 0].map((p) => scale.land(p, 1).toFixed(9))).size).toBe(1);
		expect(new Set([1, 0.4, 0.001].map((p) => scale.block(p, 1).toFixed(9))).size).toBe(1);
	});
	it('MA-497: nothing at all still has a scale', () => {
		expect(scaleOf([], []).land(0, 0)).toBe(0);
		expect(Number.isFinite(scaleOf([0], [0]).land(0.5, 0))).toBe(true);
	});
});

describe('the ring', () => {
	it('MA-497: the gaps go all the way round, wider between the larger', () => {
		expect(five.gaps.reduce((a, b) => a + b, 0)).toBeCloseTo(TAU, 9);
		expect(five.gaps[0]).toBeGreaterThan(five.gaps[3] ?? 9);
		expect(five.closed).toBe(true);
	});
	it('MA-497: each whole step puts one island in front, and on past the last without winding back', () => {
		for (let i = 0; i < 5; i++) expect(angleAt(five, i)).toBeCloseTo(five.turns[i] ?? 9, 9);
		expect(angleAt(five, 5)).toBeCloseTo(TAU, 9);
		expect(angleAt(five, -1)).toBeCloseTo((five.turns[4] ?? 0) - TAU, 9);
	});
	it('MA-497: it only ever turns one way as the place goes on, and never jerks', () => {
		const step = 0.01;
		const speeds = Array.from({ length: 1000 }, (_, i) => {
			const at = -5 + i * step;
			return (angleAt(five, at + step) - angleAt(five, at)) / step;
		});
		expect(Math.min(...speeds)).toBeGreaterThan(0);
		speeds.slice(1).forEach((v, i) => {
			expect(Math.abs(v - (speeds[i] ?? v))).toBeLessThan(0.06);
		});
	});
	it('MA-497: one or two stand side by side and do not go round', () => {
		const two = ringOf([5, 2]);
		expect(two.closed).toBe(false);
		expect(angleAt(two, 1)).toBeCloseTo(two.turns[1] ?? 9, 9);
		expect(nearest(two, 4)).toBe(1);
		expect(nearest(two, -3)).toBe(0);
		expect(placeOf(two, 0, 1)).toBe(1);
		expect(ringOf([5]).reach).toBeCloseTo(8, 9);
		expect(ringOf([]).reach).toBe(1);
	});
	it('MA-497: it goes the short way to any island, from wherever it has got to', () => {
		for (const from of [-7, 0, 3, 12])
			for (let i = 0; i < 5; i++) {
				const to = placeOf(five, from, i);
				expect(nearest(five, to)).toBe(i);
				expect(Math.abs(to - from)).toBeLessThanOrEqual(2);
			}
		expect(shortWay(0, 4, 5)).toBe(-1);
		expect(shortWay(9, 0, 5)).toBe(10);
	});
	it('MA-497: a place between two names both, and how far it is from the first', () => {
		expect(ends(4.25, 5, true)).toEqual([4, 0, 0.25]);
		expect(ends(-0.5, 5, true)).toEqual([4, 0, 0.5]);
		expect(ends(1.2, 2, false).slice(0, 2)).toEqual([1, 1]);
	});
});

describe('the room', () => {
	it('MA-497: a phone is narrow, a desk wide, and the page takes its share of either', () => {
		expect(phone.wide).toBe(clamp((390 / 440 - 0.8) / 0.65, 0, 1));
		expect(desk.wide).toBe(1);
		expect(roomOf({ w: 1100, h: 700 }, { ...NO_PAD, right: 300 }).w).toBe(800);
	});
	it('MA-497: under a sheet at its full height the picture keeps its size', () => {
		expect(roomOf({ w: 390, h: 700 }, { ...NO_PAD, top: 100, bottom: 580 }).h).toBeGreaterThan(130);
		expect(roomOf({ w: 10, h: 10 }, NO_PAD)).toMatchObject({ w: 120, h: 120 });
	});
	it("MA-497: a phone's ring is deeper than it is wide and its back rides higher than a desk's", () => {
		const tall = layOf({ w: 390, h: 700, wide: 0 }, five.reach);
		const wide = layOf(desk, five.reach);
		expect(tall.rx).toBeLessThan(tall.rz);
		expect(wide.rx).toBeGreaterThan(wide.rz);
		expect(tall.raise).toBeGreaterThan(wide.raise);
	});
});

describe('where an island stands', () => {
	const lay = layOf(desk, five.reach);
	const stand = (i: number, place: number, near = 0, part = 1, lift = 0) =>
		standOf(i, five, lay, { r: radii[i] ?? 0, part, lift }, { turn: angleAt(five, place), near, even: 0 });

	it('MA-497: the one in front is the nearest to us, faces us, and has its true size', () => {
		for (let front = 0; front < 5; front++) {
			const all = radii.map((_, i) => stand(i, front));
			expect(Math.max(...all.map((s) => s.z))).toBe(all[front]?.z);
			expect(all[front]?.yaw).toBeCloseTo(0, 9);
			expect(all[front]?.r).toBeCloseTo(radii[front] ?? 0, 6);
		}
	});
	it('MA-497: no two stand in the same place at any moment of a turn', () => {
		for (let place = 0; place < 5; place += 0.05) {
			const all = radii.map((_, i) => stand(i, place));
			all.forEach((a, i) => {
				for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan((a.r + b.r) * 0.55);
			});
		}
	});
	it('MA-497: close to, every island is drawn as large as the largest, and the others wait small', () => {
		for (let i = 0; i < 5; i++) expect(stand(i, i, 1).r).toBeCloseTo(LAND, 6);
		expect(stand(1, 0, 1).r).toBeLessThan(LAND / 2);
	});
	it("MA-497: a member's part is a part of its area, and none of it is no island", () => {
		expect((stand(0, 0, 0, 0.25).r / stand(0, 0).r) ** 2).toBeCloseTo(0.25, 6);
		expect(stand(0, 0, 0, 0).r).toBeLessThan(0.02);
	});
	it('MA-497: an island whose debts are paid rides higher', () => {
		expect(stand(0, 0, 0, 1, 1).y).toBeGreaterThan(stand(0, 0).y);
	});
	it('MA-497: the small sums it is made of keep to their ends', () => {
		expect([soft(-1), soft(0.5), soft(2)]).toEqual([0, 0.5, 1]);
		expect(geo(1, 100, 0.5)).toBeCloseTo(10, 9);
		expect(wrap(TAU * 3 + 0.2)).toBeCloseTo(0.2, 9);
		expect(wrap(-TAU + 3)).toBeCloseTo(3, 9);
	});
});

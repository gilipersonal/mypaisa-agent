import { describe, expect, it } from 'vitest';
import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
import { SAMPLES } from '../samples/samples.ts';
import { cutOf, tagsOf } from './cut.ts';
import { nearOf, WALKED, yearsOf } from './ground.ts';
import { carLoan, viewOf } from './made-up.ts';
import type { DrawnSheet } from './picture.ts';
import { wayOf } from './walk.ts';

const mortgage = SAMPLES.mortgage as DrawnSheet & { drawn: { draw: LoanDraw } };
const way = wayOf(mortgage, mortgage.drawn, false);
const view = viewOf(way);
const WIDE = { off: 130, interest: 140, 'to-come': 160, left: 120 };
/** The heights a line goes through, from its text. */
const ys = (path: string) => [...path.matchAll(/ (-?\d+\.\d)/g)].map((m) => Number(m[1]));

describe('MA-496: the mountain cut open', () => {
	it('MA-496: its four beds fill one height from the ground to a level roof, at every month', () => {
		const shape = cutOf(way, view, 20);
		if (!shape) throw new Error('no cut');
		const roof = ys(shape.edges.roof);
		expect(new Set(roof).size).toBe(1);
		expect(roof[0]).toBeCloseTo(shape.roof, 0);
		const [left, toCome, interest] = [ys(shape.edges.left), ys(shape.edges.toCome), ys(shape.edges.interest)];
		expect(left).toHaveLength(way.t.length);
		left.forEach((y, i) => {
			expect(y).toBeGreaterThanOrEqual(toCome[i] ?? Infinity);
			expect(toCome[i]).toBeGreaterThanOrEqual(interest[i] ?? Infinity);
			expect(interest[i]).toBeGreaterThanOrEqual(shape.roof - 0.1);
		});
		expect(left.at(-1)).toBe(400);
	});

	it('MA-496: keeps the mountain’s own scale where the picture has room, and fits under the roof where not', () => {
		// the loan's bed at its first month is as high as the mountain was
		expect(ys(cutOf(way, view, -400)?.edges.left ?? '')[0]).toBeCloseTo(view.y(way.first), 0);
		expect(cutOf(way, view, 60)?.roof).toBe(60);
	});

	it('MA-496: a loan that does not know its interest cannot be cut open', () => {
		const car = carLoan(false);
		const its = wayOf(car, car.drawn, false);
		expect(cutOf(its, viewOf(its), 20)).toBeUndefined();
		expect(tagsOf({ way: its, view: viewOf(its), roof: 20, at: its.now, wide: WIDE, high: 26, room: 900 })).toEqual([]);
	});

	it('MA-496: at today its tags are one under another, none over the next, on the side with room', () => {
		const tags = tagsOf({ way, view, roof: 20, at: way.now, wide: WIDE, high: 26, room: 900 });
		expect(tags.map((t) => t.bed)).toEqual(['off', 'interest', 'to-come', 'left']);
		expect(new Set(tags.map((t) => t.side))).toEqual(new Set(['right']));
		tags.slice(1).forEach((t, i) => {
			expect(t.y - (tags[i]?.y ?? 0)).toBeGreaterThanOrEqual(32);
		});
	});

	it('MA-496: near the sheet they stand to the left, inside the picture, and a bed with nothing in it has none', () => {
		const late = tagsOf({ way, view, roof: 20, at: way.last - 12, wide: WIDE, high: 26, room: 900 });
		expect(late.every((t) => t.side === 'left' && t.x >= 4)).toBe(true);
		const end = tagsOf({ way, view, roof: 20, at: way.last, wide: WIDE, high: 26, room: 900 });
		expect(end.map((t) => t.bed)).toEqual(['off', 'interest']);
	});
});

describe('MA-496: the ground of a loan’s range', () => {
	it('MA-496: names as many years as have room, evenly, clear of each other and of the shore', () => {
		for (const width of [300, 600, 1000, 3000]) {
			const x = (m: number) => ((m - way.first) / (way.last - way.first)) * width;
			const years = yearsOf(way, { x });
			expect(years.length).toBeGreaterThan(0);
			const steps = years.slice(1).map((y, i) => y.year - (years[i]?.year ?? 0));
			expect(new Set(steps).size).toBeLessThanOrEqual(1);
			years.slice(1).forEach((y, i) => {
				expect(y.x - (years[i]?.x ?? 0)).toBeGreaterThanOrEqual(84);
			});
			expect(years.at(-1)?.x).toBeLessThanOrEqual(width - 34);
		}
	});

	it('MA-496: a picture too narrow for two years names none twice', () => {
		expect(yearsOf(way, { x: () => 0 })).toEqual([]);
	});

	it('MA-496: gives the walked part room only where it would have less', () => {
		expect(nearOf(way)).toEqual({ t: way.now, share: WALKED });
		expect(nearOf({ first: 0, now: 0, last: 40 })).toBeUndefined();
		expect(nearOf({ first: 0, now: 30, last: 40 })).toBeUndefined();
		expect(nearOf({ first: 7, now: 7, last: 7 })).toBeUndefined();
	});
});

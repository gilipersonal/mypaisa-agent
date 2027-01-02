// MA-505: the range on the horizon is drawn from what is left at each place, and from nothing else.
import { describe, expect, it } from 'vitest';
import { type Fall, heightAt, layRange, mostFrom, type RangeBox } from './range.ts';

const BOX: RangeBox = { width: 400, tall: 100, shore: 200, x: (place) => 40 + place * 10 };
const fall = (more: Partial<Fall> = {}): Fall => ({ from: 0, now: 10, to: 30, left: (p) => 1 - p / 30, ...more });
const points = (path: string): number[][] =>
	path
		.slice(1)
		.split('L')
		.map((p) => p.split(' ').map(Number));

describe('MA-505: the range on the horizon', () => {
	it('MA-505: is as high at each place as what is left there, and no higher than the whole', () => {
		expect([0, 15, 30].map((p) => heightAt(fall(), BOX, p))).toEqual([100, 150, 200]);
		expect(heightAt(fall({ left: () => 3 }), BOX, 0)).toBe(100);
		const edge = points(layRange(fall(), BOX).edge);
		expect(edge[0]).toEqual([40, 100]);
		expect(edge.at(-1)?.[0]).toBe(140);
	});

	it('MA-505: says how high it still stands further along: all of it while it is level, the first plan where that is higher', () => {
		const level = fall({ left: (place) => (place < 30 ? 1 : 0), steps: [29, 30] });
		expect(mostFrom(level, BOX.x, BOX.x(20))).toBe(1);
		expect(mostFrom(level, BOX.x, BOX.x(30) + 1)).toBe(0);
		const down = fall({ from: 0, to: 30, left: (place) => 1 - place / 30 });
		expect(mostFrom(down, BOX.x, BOX.x(15))).toBeCloseTo(0.5, 9);
		const plan = [
			[0, 1],
			[10, 0.9],
			[30, 0]
		] as const;
		expect(mostFrom({ ...down, plan }, BOX.x, BOX.x(15))).toBe(0.9);
	});
	it('MA-505: what has happened ends where what is to come begins', () => {
		const lay = layRange(fall(), BOX);
		expect(points(lay.ahead)[0]).toEqual(points(lay.edge).at(-1));
		expect(points(lay.ahead).at(-1)).toEqual([340, 200]);
		for (const folds of [lay.done, lay.next])
			for (const path of Object.values(folds ?? {})) expect(path).not.toMatch(/NaN|undefined|Infinity/);
		expect(lay.cliff?.face).toMatch(/^M41\.0 100\.0/);
		expect(lay).toEqual(layRange(fall(), BOX));
	});

	it('MA-505: on the first day nothing has happened, and on the last nothing is to come', () => {
		const first = layRange(fall({ now: 0 }), BOX);
		expect([first.done, first.edge]).toEqual([null, '']);
		const last = layRange(fall({ now: 30 }), BOX);
		expect([last.next, last.ahead]).toEqual([null, '']);
		expect(layRange(fall({ left: () => 0 }), BOX).cliff).toBeNull();
	});

	it('MA-505: a card’s falls at the day it was paid, not evenly', () => {
		const steps = [0, 9.99, 10, 30];
		const lay = layRange(fall({ now: 30, steps, left: (p) => (p <= 9.99 ? 1 : 0) }), BOX);
		expect(points(lay.edge)).toEqual([
			[40, 100],
			[139.9, 100],
			[140, 200],
			[340, 200]
		]);
	});

	it('MA-505: the first plan is dotted only where there is height to tell it apart', () => {
		const plan = [
			[0, 1],
			[30, 0.2]
		] as const;
		expect(points(layRange(fall({ plan }), BOX).plan)).toEqual([
			[40, 100],
			[340, 180]
		]);
		expect(layRange(fall({ plan }), { ...BOX, tall: 60 }).plan).toBe('');
	});

	it('MA-505: with no way down on record there is no mountain, only cloud; and nothing before it is measured', () => {
		const lay = layRange(null, BOX);
		expect(lay.cloud).toHaveLength(2);
		expect(lay.cloud.join('')).not.toMatch(/NaN|undefined/);
		expect([lay.done, lay.next, lay.cliff]).toEqual([null, null, null]);
		expect(layRange(fall(), { ...BOX, width: 0 })).toMatchObject({ edge: '', cloud: [] });
	});
});

/** MA-497 (3a): the sheets' maths. How high a sheet stands on any screen, how it gives at its ends, where a throw lands. */
import { describe, expect, it } from 'vitest';
import {
	marked,
	nearest,
	overSize,
	pullOf,
	rubber,
	speedOf,
	spring,
	standSize,
	sweptTo,
	type Height,
	type Mark
} from './drag.ts';

const ALL: readonly Height[] = ['low', 'half', 'full'];
const phone = { room: 844, gap: 36, foot: 76, head: 77 };

describe('MA-497: how high a sheet stands', () => {
	it('MA-497: on a phone, low is its first line over the tab bar, half is half the screen, full leaves 36 px', () => {
		const s = standSize({ ...phone, heights: ALL });
		expect([s.tall, s.low]).toEqual([808, 149]);
		expect(s.stops.map((y) => s.tall - y)).toEqual([149, 422, 808]);
	});

	it('MA-497: half may be another part of the screen, and always shows more than low', () => {
		const at = (o: object) => {
			const s = standSize({ ...phone, heights: ALL, ...o });
			return s.tall - (s.stops[1] ?? 0);
		};
		expect(at({ half: 0.465 })).toBe(392);
		expect(at({ half: 0.1 })).toBe(149 + 90);
	});

	it('MA-497: its box is as tall as its tallest height, so the last row is never under the screen', () => {
		for (const heights of [['low', 'half'], ['low'], ['half']] as const) {
			const s = standSize({ ...phone, heights });
			expect(Math.min(...s.stops), heights.join()).toBe(0);
		}
	});

	it('MA-497: on every screen the heights go up in order and stay on it', () => {
		for (const room of [0, 40, 200, 320, 375, 568, 667, 844, 1180])
			for (const head of [40, 77, 240]) {
				const s = standSize({ ...phone, room, head, heights: ALL });
				const shows = s.stops.map((y) => s.tall - y);
				expect(shows, `${String(room)} ${String(head)}`).toEqual([...shows].sort((a, b) => a - b));
				expect(Math.max(...shows)).toBeLessThanOrEqual(Math.max(0, room - 36));
			}
	});

	it('MA-497: over the page it is as high as what it holds, and a long one opens at a good half', () => {
		expect(overSize({ room: 844, gap: 36, needs: 300 })).toEqual({ tall: 300, stops: [0] });
		expect(overSize({ room: 844, gap: 36, needs: 560 })).toEqual({ tall: 560, stops: [0] });
		expect(overSize({ room: 844, gap: 36, needs: 3000 })).toEqual({ tall: 808, stops: [285, 0] });
	});
});

describe('MA-497: what a finger does', () => {
	it('MA-497: past its end it gives ever less, and never past its room', () => {
		expect([rubber(0, 220), rubber(-5, 220)]).toEqual([0, 0]);
		const gives = [10, 50, 200, 1000, 1e6].map((x) => rubber(x, 220));
		expect(gives).toEqual([...gives].sort((a, b) => a - b));
		expect(Math.max(...gives)).toBeLessThan(220);
		expect(rubber(10, 220)).toBeLessThan(10);
	});

	it('MA-497: let go at rest it goes to the nearest height, and a throw carries it on', () => {
		const stops = [659, 386, 0];
		expect(nearest(stops, 500, 0)).toBe(1);
		expect(nearest(stops, 380, -1.5)).toBe(2);
		expect(nearest(stops, 380, 1.5)).toBe(0);
		expect(nearest([], 10, 0)).toBe(0);
	});

	it('MA-497: only the last 90 ms say how fast it was, and a finger that rested has no speed', () => {
		let marks: Mark[] = [];
		for (let i = 0; i <= 20; i++) marks = marked(marks, { t: i * 16, x: i, y: i * 32 });
		expect((marks.at(-1)?.t ?? 0) - (marks[0]?.t ?? 0)).toBeLessThanOrEqual(90);
		expect(speedOf(marks, 'y', 320)).toBeCloseTo(2);
		expect(speedOf(marks, 'x', 320)).toBeCloseTo(1 / 16);
		expect(speedOf(marks, 'y', 420)).toBe(0);
		expect(speedOf([], 'y', 0)).toBe(0);
	});

	it('MA-497: a move is the sheet’s, its content’s, sideways, or not told yet', () => {
		const on = { sweeps: false, scrolls: false, top: true };
		expect(pullOf(3, 5, on)).toBeNull();
		expect(pullOf(0, 9, on)).toBe('move');
		expect(pullOf(30, 5, on)).toBe('none');
		expect(pullOf(30, 5, { ...on, sweeps: true })).toBe('side');
		expect(pullOf(0, -9, { ...on, scrolls: true })).toBe('scroll');
		expect(pullOf(0, 9, { ...on, scrolls: true })).toBe('move');
		expect(pullOf(0, 9, { ...on, scrolls: true, top: false })).toBe('scroll');
	});

	it('MA-497: a sweep to the left is the next one, a short one is none', () => {
		expect([sweptTo(-80, 0), sweptTo(80, 0), sweptTo(-20, 0), sweptTo(-20, -0.5)]).toEqual([1, -1, 0, 1]);
	});

	it('MA-497: the spring starts where it was let go, at the finger’s speed, and comes to rest at its height', () => {
		const at = spring(100, 400, 1);
		expect(at(0).y).toBe(100);
		expect((at(1).y - 100) / 1).toBeCloseTo(1, 1);
		expect(at(1500)).toEqual({ y: 400, done: true });
		const seen = Array.from({ length: 90 }, (_, i) => at(i * 16).y);
		expect(Math.max(...seen)).toBeLessThan(410);
	});
});

// MA-502: a picture's way from its line to its place, which may still be moving.
import { describe, expect, it } from 'vitest';
import { FLIGHT_MS, flown, fly, type Square } from './flight.ts';

const FROM: Square = { x: 10, y: 500, w: 40 };
const TO: Square = { x: 600, y: 200, w: 120 };

/** A clock that goes on by hand. */
function clock() {
	let next: ((now: number) => void) | undefined;
	return {
		frame: (f: (now: number) => void) => {
			next = f;
		},
		at(now: number) {
			const f = next;
			next = undefined;
			f?.(now);
		},
		get waits() {
			return next !== undefined;
		}
	};
}

describe('MA-502: the flight', () => {
	it('MA-502: it begins where the picture was and ends where the thing is, a little up on the way', () => {
		expect(flown(FROM, TO, 0)).toEqual(FROM);
		const end = flown(FROM, TO, 1);
		expect([end.x, end.y, end.w].map(Math.round)).toEqual([600, 200, 120]);
		const half = flown(FROM, TO, 0.3);
		expect(half.w).toBeGreaterThan(40);
		expect(half.x).toBeLessThan(600);
	});

	it('MA-502: it follows a place that moves, and lands there', () => {
		const put: Square[] = [];
		let done = 0;
		let to = TO;
		const time = clock();
		fly({ from: FROM, to: () => to, put: (s) => put.push(s), done: () => done++, frame: time.frame });
		time.at(1000);
		to = { x: 700, y: 210, w: 100 };
		time.at(1000 + FLIGHT_MS / 2);
		time.at(1000 + FLIGHT_MS);
		expect([done, time.waits]).toEqual([1, false]);
		expect(Math.round(put.at(-1)?.x ?? 0)).toBe(700);
	});

	it('MA-502: with nowhere to land it gives up half way', () => {
		const time = clock();
		let done = 0;
		fly({ from: FROM, to: () => null, put: () => undefined, done: () => done++, frame: time.frame });
		time.at(0);
		expect(done).toBe(0);
		time.at(FLIGHT_MS * 0.6);
		expect([done, time.waits]).toEqual([1, false]);
	});

	it('MA-502: a place that was lost on the way is gone on to all the same', () => {
		const time = clock();
		const put: Square[] = [];
		let to: Square | null = TO;
		fly({ from: FROM, to: () => to, put: (s) => put.push(s), done: () => undefined, frame: time.frame });
		time.at(0);
		to = null;
		time.at(FLIGHT_MS);
		expect(Math.round(put.at(-1)?.x ?? 0)).toBe(600);
	});
});

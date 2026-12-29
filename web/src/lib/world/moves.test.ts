import { describe, expect, it, vi } from 'vitest';
import { Dials, even, fall, glide, out, Swing, Turn } from './moves.ts';

describe('a number on its way', () => {
	it('MA-497: every way of going starts where it was, ends where it was told, and never turns back', () => {
		for (const ease of [glide, out, fall, even]) {
			expect(ease(0)).toBeCloseTo(0, 9);
			expect(ease(1)).toBeCloseTo(1, 9);
			for (let t = 0; t < 1; t += 0.01) expect(ease(t + 0.01)).toBeGreaterThanOrEqual(ease(t));
		}
	});
	it('MA-497: it is halfway when half its time has gone, and there when all has', () => {
		const d = new Dials({ near: 0 });
		expect(d.move('near', 1, { now: 100, ms: 200, ease: even })).toBe(true);
		expect(d.tick(200)).toEqual({ live: true, changed: true });
		expect(d.get('near')).toBeCloseTo(0.5, 9);
		expect(d.goal('near')).toBe(1);
		expect(d.tick(301)).toEqual({ live: false, changed: true });
		expect(d.get('near')).toBe(1);
		expect(d.tick(400)).toEqual({ live: false, changed: false });
	});
	it('MA-497: told to go elsewhere on its way, it goes on from where it is', () => {
		const d = new Dials();
		d.move('x', 10, { now: 0, ms: 100, ease: even });
		d.tick(50);
		d.move('x', 0, { now: 50, ms: 100, ease: even });
		d.tick(100);
		expect(d.get('x')).toBeCloseTo(2.5, 9);
	});
	it('MA-497: one that waits leaves from wherever it is by then', () => {
		const d = new Dials({ x: 1 });
		d.move('x', 5, { now: 0, ms: 100, wait: 50, ease: even });
		expect(d.tick(20)).toEqual({ live: true, changed: false });
		d.tick(100);
		expect(d.get('x')).toBeCloseTo(3, 9);
	});
	it('MA-497: with no time to take it is there at once, and what follows it follows', () => {
		const d = new Dials({ x: 0 });
		const done = vi.fn();
		d.move('x', 1, { now: 0, ms: 0, done });
		expect([d.get('x'), done.mock.calls.length]).toEqual([1, 1]);
		// there already: nothing to do, and it still says so
		expect(d.move('x', 1, { now: 0, ms: 100, done })).toBe(false);
		expect(done).toHaveBeenCalledTimes(2);
	});
	it('MA-497: what follows a move may start the next one, and that one counts as moving', () => {
		const d = new Dials();
		d.move('x', 1, {
			now: 0,
			ms: 10,
			done: () => {
				d.move('x', 0, { now: 10, ms: 10 });
			}
		});
		expect(d.tick(10).live).toBe(true);
		expect(d.tick(20).live).toBe(false);
		expect(d.get('x')).toBe(0);
	});
});

describe('what is turned', () => {
	const run = (turn: Turn, from: number, ms = 3000): number[] => {
		const seen: number[] = [];
		for (let t = from; t < from + ms && turn.tick(t); t += 16) seen.push(turn.x);
		return seen;
	};
	it('MA-497: it settles on its step, past it once by a hair, and stops', () => {
		const turn = new Turn();
		turn.spring(1, 760, 0);
		expect(turn.moving).toBe(true);
		expect(turn.goal).toBe(1);
		const seen = run(turn, 0);
		expect(turn.x).toBe(1);
		expect(turn.moving).toBe(false);
		expect(Math.max(...seen)).toBeGreaterThan(1);
		expect(Math.max(...seen)).toBeLessThan(1.03);
		expect(seen.length * 16).toBeLessThan(1600);
	});
	it('MA-497: let go while it moves it keeps its speed: there is no jump', () => {
		const turn = new Turn();
		turn.put(0.4);
		turn.v = 3;
		turn.spring(1, 640, 0);
		turn.tick(0);
		expect(turn.x).toBeCloseTo(0.4, 9);
		expect(turn.v).toBeCloseTo(3, 6);
	});
	it('MA-497: taken hold of it stays, and put down it is still', () => {
		const turn = new Turn();
		turn.spring(1, 640, 0);
		turn.tick(100);
		const here = turn.x;
		turn.hold();
		expect(turn.tick(200)).toBe(false);
		expect(turn.x).toBe(here);
		expect(turn.goal).toBe(here);
		turn.spring(2, 0, 0);
		expect([turn.x, turn.to, turn.v, turn.moving]).toEqual([2, 2, 0, false]);
	});
	it('MA-497: what hangs lags behind a turn, and comes to rest', () => {
		const swing = new Swing();
		expect(swing.tick(0, 0)).toBe(false);
		swing.tick(3, 0.016);
		expect(swing.q).toBeGreaterThan(0);
		let frames = 0;
		while (swing.tick(3, 0.016) && frames < 400) frames++;
		expect(swing.q).toBe(0);
		expect(frames).toBeGreaterThan(20);
		expect(frames).toBeLessThan(200);
		// a very slow frame never makes it swing wider than it may
		swing.tick(-40, 0.05);
		expect(Math.abs(swing.q)).toBeLessThanOrEqual(0.5);
	});
});

// MA-497: the plates go while the picture turns, come back once it is still, and follow a slow drift.
import { describe, expect, it } from 'vitest';
import type { Spot } from '#lib/world/types.ts';
import { PlatesShow, QUIET_MS } from './plates-show.svelte.ts';

/** One thing 40 px across, whose foot stands at `x`, on a clock a test turns by hand. */
function stage(asks = [{ id: 'car', w: 60, h: 30 }]) {
	let x = 200;
	let seen = true;
	let quiet: (() => void) | undefined;
	let asked = 0;
	const show = new PlatesShow({
		asks: () => asks,
		at: (): Spot | null =>
			seen
				? {
						x,
						y: 300,
						seen: true,
						front: true,
						box: { l: x - 20, t: 300, r: x + 20, b: 330 },
						low: { x, y: 330 },
						size: 20
					}
				: null,
		room: () => ({ room: { l: 0, t: 0, r: 600, b: 600 } }),
		later: (go, ms) => {
			asked = ms;
			quiet = go;
			return () => (quiet = undefined);
		}
	});
	return {
		show,
		move: (to: number) => {
			x = to;
			show.frame();
		},
		lose: () => {
			seen = false;
			show.frame();
		},
		wait: () => quiet?.(),
		waiting: () => quiet !== undefined,
		asked: () => asked
	};
}

describe('MA-497: the plates over a picture that moves', () => {
	it('MA-497: are not there until it is still: three still frames, or none for a moment', () => {
		const framed = stage();
		expect(framed.show.there).toBe(false);
		for (let i = 0; i < 3; i++) framed.move(200);
		expect(framed.show.there).toBe(true);
		expect(framed.waiting()).toBe(false);

		const quiet = stage();
		quiet.show.place();
		expect(quiet.asked()).toBe(QUIET_MS);
		quiet.wait();
		expect(quiet.show.there).toBe(true);
		expect(quiet.show.of('car')).toMatchObject({ dx: 0, dy: 0 });
	});

	it('MA-497: follow a slow drift, pole and all, and are placed again when it stops', () => {
		const s = stage();
		s.show.place();
		s.wait();
		s.move(200);
		const from = s.show.of('car')?.x ?? 0;
		s.move(202);
		expect(s.show.there).toBe(true);
		expect(s.show.of('car')).toMatchObject({ x: from + 2, dx: 2, dy: 0 });
		s.wait();
		expect(s.show.of('car')).toMatchObject({ x: from + 2, dx: 0 });
	});

	it('MA-497: step aside at a turn, and when what they name goes out of sight', () => {
		const s = stage();
		s.show.place();
		s.wait();
		s.move(200);
		s.move(260);
		expect(s.show.there).toBe(false);
		s.wait();
		expect(s.show.there).toBe(true);
		s.lose();
		expect(s.show.there).toBe(false);
		s.wait();
		expect(s.show.of('car')).toBeUndefined();
	});

	it('MA-497: go for other labels, and a changed room moves the ones that are there', () => {
		const s = stage();
		s.show.place();
		s.wait();
		s.show.place();
		expect(s.show.there).toBe(true);
		s.show.anew();
		expect(s.show.there).toBe(false);
		s.show.stop();
		expect(s.waiting()).toBe(false);
	});

	it('MA-497: with nothing to name, a frame asks for nothing', () => {
		const s = stage([]);
		s.move(300);
		expect(s.waiting()).toBe(false);
	});
});

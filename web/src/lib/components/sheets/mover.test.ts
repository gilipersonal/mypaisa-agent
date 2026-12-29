/** MA-497 (3a): the hand on a sheet, without a page. A finger is a list of places, and the clock is turned by hand. */
import { describe, expect, it } from 'vitest';
import { Mover, type MoverOptions, type On } from './mover.ts';

const HEAD: On = { head: true, body: false };
const BODY: On = { head: false, body: true };

function rig(more: Partial<MoverOptions> & { tall?: number } = {}) {
	const { tall = 2000, ...o } = more;
	const frames = new Map<number, (t: number) => void>();
	const said: string[] = [];
	let id = 0;
	let now = 0;
	const scroller = {
		top: 0,
		scrollHeight: tall,
		clientHeight: 700,
		get scrollTop() {
			return this.top;
		},
		set scrollTop(y: number) {
			this.top = Math.max(0, Math.min(this.scrollHeight - this.clientHeight, y));
		}
	};
	const mover = new Mover({
		scroller,
		clock: {
			frame: (f) => {
				frames.set(++id, f);
				return id;
			},
			stop: (n) => {
				frames.delete(n);
			}
		},
		floor: () => 600,
		calm: () => false,
		put: () => undefined,
		letGo: (v) => said.push(`let ${v.toFixed(1)}`),
		held: (on) => said.push(on ? 'held' : 'free'),
		step: (by) => said.push(`step ${String(by)}`),
		sweep: { move: (dx) => said.push(`side ${String(dx)}`), done: (by) => said.push(`swept ${String(by)}`) },
		...o
	});
	const run = (ms: number) => {
		for (const end = now + ms; now < end; now += 16) {
			const due = [...frames.values()];
			frames.clear();
			for (const f of due) f(now);
		}
	};
	/** Goes through the places, 16 ms apart; what the sheet kept from the browser. */
	const drag = (on: On, touch: boolean, ...at: [number, number][]) => {
		const kept = at.map(([x, y], i) => {
			now += 16;
			if (i > 0) return mover.move({ t: now, x, y });
			mover.down({ t: now, x, y }, on, touch);
			return false;
		});
		return kept.slice(1);
	};
	const up = (lost = false) => mover.up(now, lost);
	return { mover, scroller, said, run, drag, up, frames };
}

describe('MA-497: a sheet in the hand', () => {
	it('MA-497: it follows one to one from where the finger was understood, and is let go with its speed', () => {
		const r = rig();
		r.mover.put(400);
		expect(r.drag(HEAD, true, [0, 500], [0, 496], [0, 480], [0, 448], [0, 416])).toEqual([false, true, true, true]);
		expect([r.mover.y, r.mover.holding]).toEqual([336, true]);
		expect(r.up()).toBe(true);
		expect(r.said).toEqual(['held', 'free', 'let -1.3']);
		expect(r.mover.holding).toBe(false);
	});

	it('MA-497: a press moves nothing and stays a press', () => {
		const r = rig();
		r.mover.put(400);
		r.drag(HEAD, true, [0, 500], [2, 503]);
		expect([r.up(), r.mover.y, r.said.length]).toEqual([false, 400, 0]);
		expect(r.up()).toBe(false);
		expect(r.mover.move({ t: 0, x: 0, y: 0 })).toBe(false);
	});

	it('MA-497: past either end it gives like rubber; over the page it may be pulled away', () => {
		const r = rig({ tall: 100 });
		r.drag(HEAD, true, [0, 100], [0, 90], [0, 0]);
		expect(r.mover.y).toBeLessThan(0);
		expect(r.mover.y).toBeGreaterThan(-90);
		r.up();
		r.mover.put(600);
		r.drag(HEAD, true, [0, 100], [0, 110], [0, 210]);
		expect(r.mover.y).toBeGreaterThan(600);
		expect(r.mover.y).toBeLessThan(700);
		const over = rig({ loose: true });
		over.mover.put(600);
		over.drag(HEAD, true, [0, 100], [0, 110], [0, 210]);
		expect(over.mover.y).toBe(700);
	});

	it('MA-497: under its fullest the content never scrolls; pulled up past it, the content goes on', () => {
		const r = rig();
		r.mover.put(60);
		r.drag(BODY, true, [0, 500], [0, 490], [0, 470]);
		expect([r.mover.y, r.scroller.top]).toEqual([40, 0]);
		r.mover.move({ t: 1e4, x: 0, y: 400 });
		expect([r.mover.y, r.scroller.top]).toEqual([0, 30]);
		r.mover.move({ t: 1e4 + 16, x: 0, y: 440 });
		expect([r.mover.y, r.scroller.top]).toEqual([10, 0]);
	});

	it('MA-497: let go past its fullest it stays full, and the content coasts', () => {
		const r = rig();
		r.mover.put(20);
		r.drag(BODY, false, [0, 500], [0, 490], [0, 450], [0, 400]);
		const top = r.scroller.top;
		expect(r.up()).toBe(true);
		r.run(200);
		expect(r.mover.y).toBe(0);
		expect(r.scroller.top).toBeGreaterThan(top);
		expect(r.said).toEqual(['held', 'free']);
	});

	it('MA-497: at its fullest the browser scrolls under a finger, and a pull down from the top is the sheet’s again', () => {
		const r = rig();
		expect(r.drag(BODY, true, [0, 500], [0, 480])).toEqual([false]);
		expect(r.said).toEqual([]);
		r.up();
		r.scroller.top = 50;
		r.drag(BODY, true, [0, 300], [0, 320]);
		r.scroller.top = 0;
		expect(r.mover.move({ t: 1e4, x: 0, y: 380 })).toBe(true);
		r.mover.move({ t: 1e4 + 16, x: 0, y: 420 });
		expect(r.mover.y).toBe(40);
	});

	it('MA-497: a finger whose first px looked like a pull down can still scroll up', () => {
		const r = rig();
		expect(r.drag(BODY, true, [0, 500], [0, 503], [0, 480], [0, 440])).toEqual([true, true, true]);
		expect([r.scroller.top, r.mover.y]).toEqual([40, 0]);
	});

	it('MA-497: the mouse scrolls the content too, and it coasts to its top and stops', () => {
		const r = rig();
		r.scroller.top = 60;
		r.drag(BODY, false, [0, 300], [0, 310], [0, 330], [0, 350]);
		expect(r.scroller.top).toBe(20);
		r.up();
		r.run(400);
		expect([r.scroller.top, r.frames.size]).toEqual([0, 0]);
	});

	it('MA-497: swept sideways by its head; a sideways move in the content is not the sheet’s', () => {
		const r = rig();
		r.mover.put(300);
		r.drag(HEAD, true, [300, 0], [280, 0], [200, 2]);
		r.up();
		expect(r.said).toEqual(['held', 'side 0', 'side -80', 'free', 'swept 1']);
		r.said.length = 0;
		expect(r.drag(BODY, true, [300, 0], [280, 0], [200, 2])).toEqual([false, false]);
		expect([r.up(), r.mover.y, r.said.length]).toEqual([true, 300, 0]);
		r.drag(HEAD, true, [300, 0], [280, 0], [200, 2]);
		r.up(true);
		expect(r.said.at(-1)).toBe('swept 0');
	});

	it('MA-497: it settles in under a second and a half, and a finger catches it on the way', () => {
		const r = rig();
		r.mover.put(600);
		r.mover.settle(0, -1);
		r.run(100);
		const y = r.mover.y;
		expect(y).toBeLessThan(600);
		expect(y).toBeGreaterThan(0);
		r.drag(HEAD, true, [0, 500], [0, 498]);
		expect(r.mover.y).toBeCloseTo(y - 2);
		r.up();
		r.mover.settle(0);
		r.run(1500);
		expect([r.mover.y, r.mover.full, r.frames.size]).toEqual([0, true, 0]);
	});

	it('MA-497: under Reduce Motion it is there at once, and nothing coasts', () => {
		const r = rig({ calm: () => true });
		r.mover.settle(386);
		expect([r.mover.y, r.frames.size]).toEqual([386, 0]);
		r.mover.put(0);
		r.scroller.top = 200;
		r.drag(BODY, false, [0, 300], [0, 310], [0, 350]);
		r.up();
		expect(r.frames.size).toBe(0);
	});

	it('MA-497: each push of the wheel is one height, and at its fullest the content’s scroll', () => {
		const r = rig();
		r.mover.put(400);
		expect([r.mover.wheel(0, 0, 10, HEAD), r.mover.wheel(16, 0, 30, HEAD), r.mover.wheel(32, 0, 90, HEAD)]).toEqual([
			true,
			true,
			true
		]);
		expect(r.said).toEqual(['step 1']);
		r.mover.put(0);
		expect(r.mover.wheel(500, 0, 90, BODY)).toBe(false);
		r.mover.wheel(1000, 0, -90, BODY);
		r.mover.wheel(1500, 90, 0, HEAD);
		expect(r.said).toEqual(['step 1', 'step -1', 'swept 1']);
		expect(r.mover.wheel(2000, 90, 0, BODY)).toBe(false);
	});
});

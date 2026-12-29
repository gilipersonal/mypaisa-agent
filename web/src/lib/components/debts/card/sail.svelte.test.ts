// MA-496: the boat, the wave and the view as they move, on a clock the test turns by hand.
import { describe, expect, it, vi } from 'vitest';
import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
import { swellsOf } from './days.ts';
import { CASES, type CaseName } from './made-up.ts';
import { Parts, type PartName } from './parts.ts';
import { placeOf } from './place.ts';
import { boatOf, Sail } from './sail.svelte.ts';
import { Springs } from './springs.ts';

function set(name: CaseName, { calm = false, phone = false } = {}) {
	const swells = swellsOf(CASES[name].drawn.draw as CardDraw, '2026-12-02', false);
	const at = placeOf(
		phone
			? { width: 390, height: 560, side: 0, foot: 34, top: 14 }
			: { width: 1116, height: 624, side: 370, foot: 0, top: 66 },
		swells
	);
	const parts = new Parts();
	const styles = new Map<PartName, CSSStyleDeclaration>();
	for (const n of ['boat', 'pill', 'strip', 'wave-up', 'wave-was', 'wave-next', 'bank', 'bed0', 'cool'] as const) {
		const node = { style: {} } as unknown as HTMLElement;
		styles.set(n, node.style);
		parts.part(n)(node);
	}
	let next: ((t: number) => void) | undefined;
	let now = 0;
	let frames = 0;
	const settled = vi.fn();
	const sail = new Sail({
		swells: () => swells,
		at: () => at,
		parts,
		clock: {
			frame: (f) => {
				next = f;
				return ++frames;
			},
			stop: () => (next = undefined)
		},
		calm: () => calm,
		settled
	});
	const run = (most = 900) => {
		let n = 0;
		while (next && n++ < most) {
			const f = next;
			next = undefined;
			f((now += 16));
		}
		return n;
	};
	return { sail, at, swells, styles, settled, run, waiting: () => next !== undefined, frames: () => frames };
}

describe('MA-496: the boat goes through the days', () => {
	it('MA-496: to a day and no further than the first or the last, and then nothing is drawn', () => {
		const { sail, run, waiting } = set('owed');
		expect([sail.front, sail.day]).toEqual([0, 8]);
		sail.go(0, 12);
		expect(run()).toBeLessThan(900);
		expect([sail.day, waiting()]).toEqual([12, false]);
		sail.go(0, 99);
		run();
		expect(sail.day).toBe(19);
		sail.go(0, -4);
		run();
		expect(sail.day).toBe(0);
		expect(sail.go(0, 0), 'it is there already').toBe(false);
		expect(sail.date).toBe('2026-11-24');
	});

	it('MA-496: the wave goes down when it is paid, two rings go out, and it stands again before', () => {
		const { sail, styles, run } = set('clear');
		sail.wake();
		run();
		expect(styles.get('wave-up')?.visibility).toBe('hidden');
		expect(sail.date, 'the day it was paid is not on record').toBeUndefined();
		sail.go(0, 3);
		run();
		expect(styles.get('wave-up')?.visibility).toBe('visible');
		sail.go(0, 20);
		run();
		expect([styles.get('wave-up')?.visibility, sail.landed]).toEqual(['hidden', 1]);
	});

	it('MA-496: to the next statement at the day it rests on, and back', () => {
		const { sail, styles, run } = set('clear');
		sail.go(1);
		expect([sail.front, sail.day]).toEqual([1, 1]);
		run();
		expect(styles.get('wave-next')?.opacity).toBe('1.000');
		sail.go(7);
		expect(sail.front, 'there is no third').toBe(1);
		sail.go(0);
		run();
		expect([sail.front, sail.day]).toEqual([0, 20]);
	});

	it('MA-496: a record with no wave moves nowhere and draws its boat all the same', () => {
		const { sail, styles, run } = set('none');
		expect([sail.go(0), sail.press(200), sail.date]).toEqual([false, false, undefined]);
		sail.arrive();
		sail.wake();
		run();
		expect(styles.get('boat')?.transform).toMatch(/^translate3d\(/);
	});

	it('MA-496: never a NaN, in any state', () => {
		for (const name of Object.keys(CASES) as CaseName[])
			for (const phone of [false, true]) {
				const { sail, styles, run } = set(name, { phone });
				sail.wake();
				run();
				sail.go(1);
				run();
				for (const [part, s] of styles) expect(JSON.stringify(s), `${name} ${part}`).not.toMatch(/NaN|undefined/);
			}
	});
});

describe('MA-496: under a hand', () => {
	it('MA-496: the boat goes with the finger and rests on a whole day', () => {
		const { sail, at, settled, run } = set('owed');
		sail.take('day');
		sail.drag(at.step * 2.4);
		expect(sail.springs.at('day')).toBeCloseTo(10.4, 5);
		expect(sail.dragging).toBe(true);
		sail.drop(0);
		run();
		expect([sail.day, sail.springs.at('day'), sail.dragging]).toEqual([10, 10, false]);
		expect(settled).toHaveBeenCalledOnce();
	});

	it('MA-496: the view is thrown to the next statement; a short pull comes back; past the end it gives a little', () => {
		const { sail, at, run } = set('clear');
		const wide = at.span * at.step;
		sail.take('pan');
		sail.drag(-wide * 0.05);
		sail.drop(0);
		run();
		expect(sail.front).toBe(0);
		sail.take('pan');
		sail.drag(-wide * 0.1);
		sail.drop(-0.8);
		run();
		expect([sail.front, sail.springs.at('pan')]).toEqual([1, 1]);
		sail.take('pan');
		sail.drag(-wide);
		expect(sail.springs.at('pan')).toBeCloseTo(1.35, 5);
		sail.drop(0);
		run();
		expect(sail.springs.at('pan')).toBe(1);
		sail.take('pan');
		sail.drag(wide);
		sail.drop(0);
		run();
		expect(sail.front).toBe(0);
	});

	it('MA-496: a press on the water is a day of it, or nothing', () => {
		const { sail, at, settled, run } = set('owed');
		expect(sail.press(at.x0 + 5 * at.step)).toBe(true);
		run();
		expect([sail.day, settled.mock.calls.length]).toEqual([5, 1]);
		expect(sail.press(at.x0 + 60 * at.step)).toBe(false);
	});

	it('MA-496: the card leans to the pointer and turns over, and back', () => {
		const { sail, styles, run } = set('owed');
		sail.lean({ x: 0.5, y: 0.5 });
		run();
		expect(sail.springs.at('tiltY')).toBe(6.5);
		sail.lean(undefined);
		sail.turn();
		run();
		expect([sail.turned, sail.springs.at('turn')]).toEqual([true, 1]);
		expect(styles.get('bank')?.transform).toContain('rotateY(189.00deg)');
		sail.turn();
		run();
		expect(sail.springs.at('turn')).toBe(0);
	});
});

describe('MA-496: the arrival, and none of it for a reader who wants none', () => {
	it('MA-496: a paid statement comes in, and the boat sails on to where it was paid', () => {
		vi.useFakeTimers();
		const { sail, run } = set('clear');
		sail.arrive();
		expect(sail.day).toBe(8);
		vi.advanceTimersByTime(500);
		run();
		expect(sail.day).toBe(20);
		const other = set('clear');
		other.sail.arrive()();
		vi.advanceTimersByTime(500);
		expect(other.sail.springs.goal('day'), 'stopped with the page').toBeCloseTo(8.4, 5);
		vi.useRealTimers();
	});

	it('MA-496: paid and spent since, the wave stands as the page opens and goes down on the day it was paid', () => {
		vi.useFakeTimers();
		const { sail, styles, run } = set('spentSince');
		sail.arrive();
		// before the day it was paid, though today is well past it
		expect(sail.day).toBe(4);
		vi.advanceTimersByTime(500);
		run();
		expect([sail.day, sail.springs.at('up'), sail.landed]).toEqual([18, 0, 1]);
		expect(styles.get('wave-up')?.visibility).toBe('hidden');
		vi.useRealTimers();
	});

	it('MA-496: calm, everything is there at once and no frame is asked for', () => {
		const { sail, styles, frames } = set('clear', { calm: true });
		sail.arrive();
		sail.go(0, 2);
		expect([sail.day, sail.springs.at('up'), sail.landed, frames()]).toEqual([2, 1, 0, 0]);
		sail.go(1);
		expect(styles.get('wave-next')?.opacity).toBe('1.000');
		sail.go(0, 20);
		expect([sail.springs.at('up'), sail.landed]).toEqual([0, 0]);
	});

	it('MA-496: stopped, it asks for no more', () => {
		const { sail, waiting } = set('owed');
		sail.go(0, 1);
		expect(waiting()).toBe(true);
		sail.stop();
		expect(waiting()).toBe(false);
	});
});

describe('MA-496: springs and sizes', () => {
	it('MA-496: a late frame is no jump, and what the hand holds stays in it', () => {
		const s = new Springs({ day: 4 });
		s.send('day', 10);
		s.step(5);
		expect(s.at('day')).toBeLessThan(6);
		s.held = 'day';
		s.put('day', 5);
		expect(s.step(0.016)).toBe(true);
		s.settle();
		expect(s.at('day')).toBe(5);
	});

	it('MA-496: the boat is smaller where the picture is', () => {
		const sizes = [set('owed').at, set('owed', { phone: true }).at].map((at) => boatOf(at).size);
		expect(sizes).toEqual([1.12, 0.86]);
		const at = set('owed', { phone: true }).at;
		expect([boatOf({ ...at, low: true }).size, boatOf({ ...at, tall: 60 }).size]).toEqual([0.62, 0.7]);
	});
});

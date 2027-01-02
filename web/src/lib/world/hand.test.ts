import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { landing, rubber, SLOP, takeHand, type Hand, type HandHost, type HandOptions } from './hand.ts';
import { Turn } from './moves.ts';

describe('the sums of a throw', () => {
	it('MA-497: put down it stays on the nearest, a flick goes on by one, a hard throw by three at most', () => {
		expect(landing({ x: 0.3, v: 0, from: 0, many: 5 })).toBe(0);
		expect(landing({ x: 0.7, v: 0, from: 0, many: 5 })).toBe(1);
		expect(landing({ x: 0.2, v: 1, from: 0, many: 5 })).toBe(1);
		expect(landing({ x: -0.2, v: -1, from: 0, many: 5 })).toBe(-1);
		expect(landing({ x: 0.05, v: 0.7, from: 0, many: 5 })).toBe(0);
		expect(landing({ x: 2.8, v: 12, from: 0, many: 5 })).toBe(3);
	});
	it('MA-497: two stop at their ends, and give a little past them', () => {
		expect(landing({ x: 1.2, v: 9, from: 1, many: 2 })).toBe(1);
		expect(landing({ x: -0.4, v: -9, from: 0, many: 2 })).toBe(0);
		expect(rubber(7.5, 5)).toBe(7.5);
		expect(rubber(0.5, 2)).toBe(0.5);
		expect(rubber(-3, 2)).toBeGreaterThan(-0.23);
		expect(rubber(4, 2)).toBeLessThan(1.23);
		expect(rubber(1.2, 2)).toBeGreaterThan(rubber(1.1, 2));
	});
});

/** A made-up element: it hears events and holds its classes. */
class Host {
	readonly heard = new Map<string, Set<(e: never) => void>>();
	readonly classes = new Set<string>();
	readonly classList = {
		add: (n: string) => this.classes.add(n),
		remove: (n: string) => this.classes.delete(n)
	};
	captured: number | null = null;
	addEventListener(type: string, f: (e: never) => void): void {
		this.heard.set(type, (this.heard.get(type) ?? new Set()).add(f));
	}
	removeEventListener(type: string, f: (e: never) => void): void {
		this.heard.get(type)?.delete(f);
	}
	setPointerCapture(id: number): void {
		if (id === 9) throw new Error('gone');
		this.captured = id;
	}
	fire(type: string, more: Record<string, unknown> = {}) {
		const e = {
			type,
			target: this,
			pointerId: 1,
			pointerType: 'touch',
			button: 0,
			clientX: 0,
			clientY: 0,
			deltaX: 0,
			deltaY: 0,
			deltaMode: 0,
			defaultPrevented: false,
			preventDefault: vi.fn(),
			stopPropagation: vi.fn(),
			...more
		};
		for (const f of [...(this.heard.get(type) ?? [])]) f(e as never);
		return e;
	}
}

let time = 0;
let host: Host;
let turn: Turn;
let hand: Hand;
const taken: Hand[] = [];
const sent: [to: number, ms: number][] = [];
const press = vi.fn();
const go = vi.fn();
const back = vi.fn(() => true);
const moved = vi.fn();
const STEP = 200;

function take(many = 5, more: Partial<HandOptions> = {}): void {
	hand = takeHand(host as unknown as HandHost, {
		what: () => ({ turn, many, step: () => STEP }),
		awake: () => true,
		spring(which, to, ms) {
			sent.push([to, ms]);
			which.spring(to, ms, time);
		},
		moved,
		press,
		go,
		back,
		now: () => time,
		...more
	});
	taken.push(hand);
}
/** A finger from `from` to `to`, a move each 16 ms. */
function drag(
	from: [number, number],
	to: [number, number],
	{ steps = 5, up = 'pointerup', id = 1, wait = 0 } = {}
): void {
	host.fire('pointerdown', { clientX: from[0], clientY: from[1], pointerId: id });
	for (let i = 1; i <= steps; i++) {
		time += 16;
		host.fire('pointermove', {
			clientX: from[0] + ((to[0] - from[0]) * i) / steps,
			clientY: from[1] + ((to[1] - from[1]) * i) / steps,
			pointerId: id
		});
	}
	time += wait;
	if (up) host.fire(up, { clientX: to[0], clientY: to[1], pointerId: id });
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	time = 1000;
	host = new Host();
	turn = new Turn();
	sent.length = 0;
	for (const f of [press, go, back, moved]) f.mockClear();
});
afterEach(() => {
	for (const one of taken.splice(0)) one.free();
	vi.useRealTimers();
});

/** Something that lies over the picture. */
const inside = (hit: string) => ({ closest: (s: string) => (s.includes(hit) ? {} : null) });

describe('a finger on the picture', () => {
	it('MA-497: sideways, what is in front goes with it px for px, and to the next when it is let go', () => {
		take();
		drag([300, 100], [300 - SLOP - 120, 104], { up: '' });
		expect(turn.x).toBeCloseTo(120 / STEP, 6);
		expect(hand.holds).toBe(true);
		expect(host.classes.has('is-held')).toBe(true);
		expect(host.captured).toBe(1);
		host.fire('pointerup');
		expect(sent).toEqual([[expect.any(Number), 640]]);
		expect(sent[0]?.[0]).toBeGreaterThanOrEqual(1);
		expect(host.classes.has('is-held')).toBe(false);
		expect(press).not.toHaveBeenCalled();
	});
	it('MA-497: up or down is the page’s: it never turns, whatever the finger does next', () => {
		take();
		drag([300, 100], [310, 200], { up: '' });
		host.fire('pointermove', { clientX: 10, clientY: 210 });
		expect(turn.x).toBe(0);
		host.fire('pointercancel');
		expect(sent).toEqual([]);
		expect(press).not.toHaveBeenCalled();
	});
	it('MA-497: held still before it is let go, it is put down and not thrown', () => {
		take();
		drag([300, 100], [300 - SLOP - 60, 100], { wait: 200 });
		expect(sent).toEqual([[0, 640]]);
	});
	it('MA-497: a press that went nowhere is a press, but not on a button, nor with another mouse button', () => {
		take();
		drag([50, 60], [52, 61], { steps: 1 });
		host.fire('click');
		expect(press).toHaveBeenCalledExactlyOnceWith(52, 61);
		host.fire('pointerdown', { target: inside('button') });
		host.fire('pointerup');
		host.fire('click');
		host.fire('pointerdown', { pointerType: 'mouse', button: 2 });
		host.fire('pointerup');
		host.fire('click');
		expect(press).toHaveBeenCalledTimes(1);
	});
	it('MA-504 QA-h1: a tap is one press, and only its click says it, for what opens under the finger would get that', () => {
		take();
		drag([50, 60], [52, 61], { steps: 1 });
		expect(press).not.toHaveBeenCalled();
		host.fire('click');
		host.fire('click');
		expect(press).toHaveBeenCalledExactlyOnceWith(52, 61);
		// Safari gave the tap to the button beside it: that one acts, and the picture does not too
		for (const on of ['button', 'slider']) {
			drag([50, 60], [50, 60], { steps: 1 });
			expect(host.fire('click', { target: inside(on) }).preventDefault).not.toHaveBeenCalled();
		}
		// a tap with no click is none, and the next finger does not say it
		drag([50, 60], [50, 60], { steps: 1 });
		drag([300, 100], [300, 180]);
		host.fire('click');
		expect(press).toHaveBeenCalledTimes(1);
	});
	it('MA-497: a slider over the picture keeps its own drags', () => {
		take();
		host.fire('pointerdown', { clientX: 300, target: { closest: (s: string) => (s.includes('slider') ? {} : null) } });
		host.fire('pointermove', { clientX: 100 });
		expect(turn.x).toBe(0);
	});
	it('MA-497: a drag that began on a plate does not press the plate when it ends', () => {
		take();
		drag([300, 100], [100, 100]);
		const click = host.fire('click');
		expect(click.preventDefault).toHaveBeenCalled();
		expect(click.stopPropagation).toHaveBeenCalled();
		expect(host.fire('click').preventDefault).not.toHaveBeenCalled();
	});
	it('MA-497: caught while it turns it stops under the finger, and goes to its step when let go', () => {
		take();
		turn.spring(2, 640, time);
		time += 120;
		turn.tick(time);
		const here = turn.x;
		drag([10, 10], [10, 10], { steps: 1 });
		expect(turn.v === 0 || turn.moving).toBe(true);
		expect(sent).toEqual([[Math.round(here), 520]]);
		expect(press).not.toHaveBeenCalled();
	});
	it('MA-497: past the last of two it gives, and comes back', () => {
		take(2);
		drag([300, 100], [700, 100], { up: '' });
		expect(turn.x).toBeLessThan(0);
		expect(turn.x).toBeGreaterThan(-0.23);
		host.fire('pointerup');
		expect(sent[0]?.[0]).toBe(0);
	});
	it('MA-497: a second finger does not take it from the first, and a pointer that has gone does no harm', () => {
		take();
		host.fire('pointerdown', { clientX: 300, pointerId: 9 });
		host.fire('pointerdown', { clientX: 0, pointerId: 2 });
		host.fire('pointermove', { clientX: 0, pointerId: 2 });
		expect(turn.x).toBe(0);
		host.fire('pointermove', { clientX: 200, pointerId: 9 });
		expect(turn.x).toBeCloseTo((100 - SLOP) / STEP, 6);
		const fast = turn.v;
		time += 100;
		hand.rest(time);
		expect(Math.abs(turn.v)).toBeLessThan(Math.abs(fast));
	});
	it('MA-497 R2-f203: a mouse let go outside the picture turns nothing when it comes back', () => {
		take();
		const mouse = { pointerType: 'mouse', clientY: 100 };
		host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 397 });
		for (const clientX of [380, 100]) host.fire('pointermove', { ...mouse, buttons: 0, clientX });
		host.fire('pointerup', { ...mouse, buttons: 0, clientX: 100 });
		host.fire('click');
		expect([turn.x, sent, host.classes.has('is-held'), press.mock.calls]).toEqual([0, [], false, []]);
		// one that was turning it already puts it down where it had it: no throw, and no press
		host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 300 });
		host.fire('pointermove', { ...mouse, buttons: 1, clientX: 300 - SLOP - 60 });
		const at = turn.x;
		host.fire('pointermove', { ...mouse, buttons: 0, clientX: 10 });
		expect([turn.x, hand.holds, host.classes.has('is-held')]).toEqual([at, false, false]);
		expect(sent).toEqual([[0, 640]]);
		host.fire('pointermove', { ...mouse, buttons: 0, clientX: 390 });
		expect([turn.x, sent.length]).toEqual([at, 1]);
	});
	it('MA-497 R2-f203: caught while it turned and let go outside, it goes to its step', () => {
		turn.x = 0.4;
		turn.v = 2;
		turn.spring(1, 600, time);
		take();
		host.fire('pointerdown', { pointerType: 'mouse', buttons: 1 });
		expect(turn.moving).toBe(false);
		host.fire('pointermove', { pointerType: 'mouse', buttons: 0, clientX: 90 });
		expect(sent).toHaveLength(1);
	});
	it('MA-497: with nothing to turn it hears nothing', () => {
		take(0);
		drag([300, 100], [100, 100]);
		expect(sent).toEqual([]);
		hand.free();
		take(5, { awake: () => false });
		drag([300, 100], [100, 100]);
		host.fire('wheel', { deltaX: 50 });
		host.fire('keydown', { key: 'ArrowRight' });
		expect([sent.length, go.mock.calls.length, moved.mock.calls.length]).toEqual([0, 0, 0]);
	});
});

describe('two fingers, a wheel and the keys', () => {
	it('MA-497: sideways it turns with them and settles on the next once they stop', () => {
		take();
		const e = host.fire('wheel', { deltaX: 60 });
		expect(e.preventDefault).toHaveBeenCalled();
		expect(hand.rolls).toBe(true);
		time += 16;
		host.fire('wheel', { deltaX: 60 });
		expect(turn.x).toBeCloseTo(120 / STEP, 6);
		vi.advanceTimersByTime(100);
		expect(hand.rolls).toBe(false);
		expect(sent).toEqual([[1, 640]]);
	});
	it('MA-497: one roll is one step at most, and its own glide after that asks for nothing', () => {
		take();
		for (let i = 0; i < 30; i++) {
			time += 16;
			host.fire('wheel', { deltaX: 90 });
		}
		expect(sent).toEqual([[1, 640]]);
	});
	it('MA-497: up and down is the page’s', () => {
		take();
		expect(host.fire('wheel', { deltaX: 10, deltaY: 80 }).preventDefault).not.toHaveBeenCalled();
		expect(turn.x).toBe(0);
	});
	it('MA-497: the arrows go one on or back, Esc one level out, and a shortcut is left alone', () => {
		take();
		host.fire('keydown', { key: 'ArrowRight' });
		host.fire('keydown', { key: 'ArrowLeft' });
		host.fire('keydown', { key: 'ArrowLeft', metaKey: true });
		expect(go.mock.calls).toEqual([[1], [-1]]);
		expect(host.fire('keydown', { key: 'Escape' }).stopPropagation).toHaveBeenCalled();
		back.mockReturnValueOnce(false);
		// as far out as it goes: Esc is someone else's
		expect(host.fire('keydown', { key: 'Escape' }).stopPropagation).not.toHaveBeenCalled();
	});
	it('MA-497: freed, it listens to nothing', () => {
		take();
		expect(host.fire('dragstart').preventDefault).toHaveBeenCalled();
		hand.free();
		expect([...host.heard.values()].every((set) => set.size === 0)).toBe(true);
	});
});

/** MA-497 (3a): what the page tells a sheet, with Node's own events and stand-ins for its elements. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calm, frames, listen } from './hands.ts';
import type { Mover } from './mover.ts';

/** An element with what is read of it: what it is in, and which selectors it answers to. */
class El extends EventTarget {
	constructor(readonly own = '') {
		super();
	}
	closest = (q: string) => (this.own && q.includes(this.own) ? this : null);
	contains = (n: unknown) => n === this;
}

const box = () => {
	const head = new El();
	const body = new El();
	const el = new El();
	const mover = {
		down: vi.fn(),
		move: vi.fn(() => true),
		up: vi.fn(() => true),
		wheel: vi.fn(() => true)
	};
	const stop = listen(el as unknown as HTMLElement, { head: [head], body: body }, mover as unknown as Mover);
	const send = (to: EventTarget, type: string, more: object, target: unknown = head) => {
		const e = new Event(type, { cancelable: true });
		for (const [k, v] of Object.entries({ ...more, ...(to === el ? { target } : {}) }))
			Object.defineProperty(e, k, { value: v });
		to.dispatchEvent(e);
		return e;
	};
	return { el, head, body, mover, stop, send };
};
const finger = (y: number, n = 1) => ({ touches: Array.from({ length: n }, () => ({ clientX: 5, clientY: y })) });

describe('MA-497: a sheet listens', () => {
	const win = new EventTarget();
	beforeEach(() => {
		vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('MA-497: a finger moves it, and its scroll is kept from the browser', () => {
		const b = box();
		b.send(b.el, 'touchstart', finger(10));
		expect(b.mover.down).toHaveBeenCalledWith(
			expect.objectContaining({ x: 5, y: 10 }),
			{ head: true, body: false },
			true
		);
		expect(b.send(b.el, 'touchmove', finger(30)).defaultPrevented).toBe(true);
		b.mover.move.mockReturnValueOnce(false);
		expect(b.send(b.el, 'touchmove', finger(30)).defaultPrevented).toBe(false);
		b.send(b.el, 'touchend', { touches: [] });
		b.send(b.el, 'touchcancel', { touches: [] });
		expect(b.mover.up.mock.calls.map((c: unknown[]) => c[1])).toEqual([false, true]);
	});

	it('MA-497: two fingers, a slider, and the mouse in a field are not the sheet’s', () => {
		const b = box();
		b.send(b.el, 'touchstart', finger(10, 2));
		b.send(b.el, 'touchstart', finger(10), new El('[role="slider"]'));
		b.send(b.el, 'touchstart', finger(10), new EventTarget());
		b.send(b.el, 'pointerdown', { pointerType: 'mouse', button: 0 }, new El('textarea'));
		b.send(b.el, 'pointerdown', { pointerType: 'mouse', button: 2 });
		b.send(b.el, 'pointerdown', { pointerType: 'touch', button: 0 });
		expect(b.mover.down).not.toHaveBeenCalled();
	});

	it('MA-497: the mouse holds it even outside it, until it is let go', () => {
		const b = box();
		b.send(b.el, 'pointerdown', { pointerType: 'mouse', button: 0, clientX: 1, clientY: 2 }, b.body);
		b.send(win, 'pointermove', { clientX: 1, clientY: 90 });
		b.send(win, 'pointerup', {});
		b.send(win, 'pointermove', { clientX: 1, clientY: 95 });
		expect([b.mover.down.mock.calls.length, b.mover.move.mock.calls.length, b.mover.up.mock.calls.length]).toEqual([
			1, 1, 1
		]);
	});

	it('MA-497: pulled by its first line it selects no words; from its body it may', () => {
		const b = box();
		const mouse = { pointerType: 'mouse', button: 0, clientX: 1, clientY: 2 };
		b.send(b.el, 'pointerdown', mouse, b.head);
		expect(b.send(win, 'selectstart', {}).defaultPrevented).toBe(true);
		b.send(win, 'pointerup', {});
		expect(b.send(win, 'selectstart', {}).defaultPrevented).toBe(false);
		b.send(b.el, 'pointerdown', mouse, b.body);
		expect(b.send(win, 'selectstart', {}).defaultPrevented).toBe(false);
		b.send(win, 'pointerup', {});
	});

	it('MA-497: a drag that ends on a button is not a press of it; the next press is, and so is the keyboard’s', () => {
		const b = box();
		b.send(b.el, 'touchend', { touches: [] });
		expect(b.send(b.el, 'click', { detail: 1 }).defaultPrevented).toBe(true);
		expect(b.send(b.el, 'click', { detail: 1 }).defaultPrevented).toBe(false);
		b.send(b.el, 'touchend', { touches: [] });
		expect(b.send(b.el, 'click', { detail: 0 }).defaultPrevented).toBe(false);
	});

	it('MA-497: the wheel is the sheet’s, a pinch is the browser’s, and nothing of it is dragged as a picture', () => {
		const b = box();
		expect(b.send(b.el, 'wheel', { deltaX: 0, deltaY: 40 }).defaultPrevented).toBe(true);
		expect(b.send(b.el, 'wheel', { deltaX: 0, deltaY: 40, ctrlKey: true }).defaultPrevented).toBe(false);
		expect(b.send(b.el, 'dragstart', {}).defaultPrevented).toBe(true);
	});

	it('MA-497: once it has gone it hears nothing', () => {
		const b = box();
		b.stop();
		b.send(b.el, 'touchstart', finger(10));
		expect(b.mover.down).not.toHaveBeenCalled();
	});

	it('MA-497: Reduce Motion and a page out of sight are calm; the frames are the page’s own', () => {
		const at = (hidden: boolean, matches: boolean) => {
			vi.stubGlobal('document', { hidden });
			vi.stubGlobal('matchMedia', () => ({ matches }));
			return calm();
		};
		expect([at(false, false), at(true, false), at(false, true)]).toEqual([false, true, true]);
		const stopped = vi.fn();
		vi.stubGlobal('requestAnimationFrame', () => 7);
		vi.stubGlobal('cancelAnimationFrame', stopped);
		frames.stop(frames.frame(() => undefined));
		expect(stopped).toHaveBeenCalledWith(7);
	});
});

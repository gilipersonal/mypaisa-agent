// MA-504: a card's picture grows into the page it opens, and the money of a leaf goes up to the figure. What the browser's
// own press would do is left to it, and under Reduce Motion the page simply opens.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { doorway, leaveBy } from './door.ts';
import { flyTo } from './fly.ts';

interface Drawn {
	className: string;
	frames: Keyframe[][];
	options: KeyframeAnimationOptions[];
	gone: boolean;
	onfinish: (() => void) | undefined;
}
const GROWN = 380;
const box = { left: 10, top: 20, width: 100, height: 50 };
let calm = false;
let drawn: Drawn[] = [];
let frames: (() => void)[] = [];

function leaf(): Drawn & {
	setAttribute(): void;
	remove(): void;
	animate(f: Keyframe[], o: KeyframeAnimationOptions): object;
} {
	const made: ReturnType<typeof leaf> = {
		className: '',
		frames: [],
		options: [],
		gone: false,
		onfinish: undefined,
		setAttribute: () => undefined,
		remove() {
			made.gone = true;
		},
		animate(f, o) {
			made.frames.push(f);
			made.options.push(o);
			return {
				set onfinish(done: () => void) {
					made.onfinish = done;
				},
				set oncancel(_: () => void) {
					// the same as the end
				}
			};
		}
	};
	return made;
}

/** A link with something of its own in it, as much of one as the door asks for. */
function link(inside = true) {
	let heard: ((e: MouseEvent) => void) | undefined;
	const click = vi.fn(() => {
		heard?.(press());
	});
	const node = {
		isConnected: true,
		click,
		getBoundingClientRect: () => box,
		querySelector: (s: string) => (inside ? { s, getBoundingClientRect: () => ({ ...box, left: 200 }) } : null),
		addEventListener: (_: string, f: (e: MouseEvent) => void) => {
			heard = f;
		},
		removeEventListener: () => {
			heard = undefined;
		}
	};
	return { node, click, press: (e: MouseEvent) => heard?.(e), deaf: () => heard === undefined };
}
/** A press of the main button, and whether the browser was kept from acting on it. */
function press(more: Partial<MouseEvent> = {}): MouseEvent & { kept: () => number } {
	const prevent = vi.fn();
	const keys = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
	const e = { button: 0, ...keys, preventDefault: prevent, kept: () => prevent.mock.calls.length, ...more };
	return e as unknown as MouseEvent & { kept: () => number };
}
const runFrames = () => {
	const now = frames;
	frames = [];
	for (const f of now) f();
};
/** The page before is gone, so the next door can open. */
function settle(node: { isConnected: boolean }) {
	node.isConnected = false;
	runFrames();
	drawn.at(-1)?.onfinish?.();
}

beforeEach(() => {
	vi.useFakeTimers();
	calm = false;
	drawn = [];
	frames = [];
	vi.stubGlobal('window', { innerWidth: 1000, innerHeight: 500, matchMedia: () => ({ matches: calm }) });
	vi.stubGlobal('document', {
		createElement: () => {
			const made = leaf();
			drawn.push(made);
			return made;
		},
		body: { append: () => undefined }
	});
	vi.stubGlobal('requestAnimationFrame', (f: () => void) => {
		frames.push(f);
		return 1;
	});
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});
const as = (node: object) => node as unknown as HTMLAnchorElement;

describe('MA-504: out of a door', () => {
	it('MA-504: the link’s own press waits until it has grown, and then goes through once', () => {
		const { node, click, press: hear } = link();
		doorway(as(node), { tone: 'c1' });
		const e = press();
		hear(e);
		expect(e.kept()).toBe(1);
		expect(drawn[0]?.className).toBe('hh-door isl-c1');
		expect(drawn[0]?.frames[0]?.[0]).toMatchObject({ transform: 'translate(10px, 20px) scale(0.1, 0.1)' });
		expect(click).not.toHaveBeenCalled();
		vi.advanceTimersByTime(GROWN);
		expect(click).toHaveBeenCalledOnce();
		expect(drawn).toHaveLength(1);
		runFrames();
		expect(drawn[0]?.gone).toBe(false);
		settle(node);
		expect(drawn[0]?.gone).toBe(true);
	});
	it('MA-504: it grows from a part of the link where it is told one, or from the link when there is none', () => {
		for (const [inside, x] of [
			[true, 200],
			[false, 10]
		] as const) {
			const { node, press: hear } = link(inside);
			const door = doorway(as(node), { tone: 'c1' });
			door.update({ tone: 'stone', from: '.hh-pic' });
			hear(press());
			expect(drawn.at(-1)?.className).toBe('hh-door isl-stone');
			expect(drawn.at(-1)?.frames[0]?.[0]?.transform).toContain(`translate(${String(x)}px`);
			vi.advanceTimersByTime(GROWN);
			settle(node);
		}
	});
	it('MA-504: a press for a new tab, or under Reduce Motion, is the browser’s own', () => {
		const { node, press: hear, deaf } = link();
		const door = doorway(as(node), { tone: 'c1' });
		for (const more of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
			const e = press(more);
			hear(e);
			expect(e.kept()).toBe(0);
		}
		calm = true;
		const e = press();
		hear(e);
		expect(e.kept()).toBe(0);
		expect(drawn).toEqual([]);
		door.destroy();
		expect(deaf()).toBe(true);
	});
	it('MA-504: under Reduce Motion a storey’s page opens at once, and a second press on the way opens nothing', () => {
		const { node } = link();
		const open = vi.fn();
		calm = true;
		leaveBy(as(node), box, 'c2', open);
		expect(open).toHaveBeenCalledOnce();
		calm = false;
		leaveBy(as(node), box, 'c2', open);
		leaveBy(as(node), box, 'c2', open);
		vi.advanceTimersByTime(GROWN);
		expect(open).toHaveBeenCalledTimes(2);
		settle(node);
	});
	it('MA-504 R1-f609: left another way while it grows, it opens nothing, goes, and the next door opens', () => {
		const { node, click, press: hear } = link();
		doorway(as(node), { tone: 'c1' });
		hear(press());
		vi.advanceTimersByTime(GROWN / 2);
		node.isConnected = false;
		vi.advanceTimersByTime(GROWN / 2);
		expect(click).not.toHaveBeenCalled();
		drawn[0]?.onfinish?.();
		expect(drawn[0]?.gone).toBe(true);
		const open = vi.fn();
		const next = link();
		leaveBy(as(next.node), box, 'c2', open);
		vi.advanceTimersByTime(GROWN);
		expect(open).toHaveBeenCalledOnce();
		settle(next.node);
	});
	it('MA-504: it goes even if the page never comes', () => {
		const { node } = link();
		leaveBy(as(node), box, 'c2', () => undefined);
		vi.advanceTimersByTime(GROWN);
		runFrames();
		expect(frames).toHaveLength(1);
		vi.advanceTimersByTime(1600);
		runFrames();
		drawn[0]?.onfinish?.();
		expect(drawn[0]?.gone).toBe(true);
	});
});

describe('MA-504: a leaf’s money goes up to the figure', () => {
	const at = (left: number) => ({ getBoundingClientRect: () => ({ ...box, left }) }) as unknown as Element;
	it('MA-504: one note, from the leaf to the figure, and it is gone', () => {
		flyTo(at(10), at(300));
		expect(drawn[0]?.className).toBe('hh-note');
		expect(drawn[0]?.frames[0]).toHaveLength(4);
		expect(drawn[0]?.frames[0]?.[0]?.transform).toBe('translate(43.0px, 35.0px) scale(0.6)');
		drawn[0]?.onfinish?.();
		expect(drawn[0]?.gone).toBe(true);
	});
	it('MA-504: none with nowhere to go, or under Reduce Motion', () => {
		flyTo(at(10), undefined);
		calm = true;
		flyTo(at(10), at(300));
		expect(drawn).toEqual([]);
	});
});

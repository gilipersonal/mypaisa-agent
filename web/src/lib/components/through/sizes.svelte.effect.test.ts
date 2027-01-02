// MA-501: a record's page is laid out by its own size. It is measured in the frame after the browser has told of a change,
// never while it is telling, and what is measured does not watch the page again.
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { measured } from './sizes.ts';

interface Seen {
	tell: () => void;
	boxes: unknown[];
	gone: boolean;
}
let observers: Seen[];
let frames: Map<number, () => void>;
let asked = 0;
/** The browser draws: each frame waited for is given once. */
const draw = (): void => {
	const due = [...frames.values()];
	frames.clear();
	for (const frame of due) frame();
	flushSync();
};

beforeEach(() => {
	observers = [];
	frames = new Map();
	vi.stubGlobal(
		'ResizeObserver',
		class {
			readonly #seen: Seen;
			constructor(tell: () => void) {
				this.#seen = { tell, boxes: [], gone: false };
				observers.push(this.#seen);
			}
			observe(box: unknown): void {
				this.#seen.boxes.push(box);
			}
			disconnect(): void {
				this.#seen.gone = true;
			}
		}
	);
	vi.stubGlobal('requestAnimationFrame', (frame: () => void) => {
		frames.set(++asked, frame);
		return asked;
	});
	vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});
afterEach(() => {
	vi.unstubAllGlobals();
});

/** A page of one box that is laid out by its own height, as a record's is. */
function page(high: number) {
	const box = { high } as unknown as Element & { high: number };
	let size = $state.raw({ high: 0 });
	let times = 0;
	const leave = $effect.root(() => {
		$effect(() =>
			measured([box, null, undefined], () => {
				times++;
				if (box.high !== size.high) size = { high: box.high };
			})
		);
	});
	flushSync();
	return { box, leave, high: () => size.high, times: () => times };
}

describe('MA-501: a page measured as its size changes', () => {
	it('MA-501: it is measured at once, then in the next frame, never while the browser tells of a change', () => {
		const one = page(600);
		expect([one.high(), one.times()]).toEqual([600, 1]);
		one.box.high = 640;
		for (let told = 0; told < 3; told++) observers[0]?.tell();
		expect([one.high(), one.times()], 'while the browser is telling').toEqual([600, 1]);
		draw();
		expect([one.high(), one.times()], 'once, however often it was told').toEqual([640, 2]);
		one.leave();
	});

	it('MA-501: what it measures does not watch the page anew, so no box is told of twice', () => {
		const one = page(600);
		one.box.high = 640;
		observers[0]?.tell();
		draw();
		expect(observers.map(({ boxes, gone }) => [boxes.length, gone])).toEqual([[1, false]]);
		one.leave();
	});

	it('MA-501: a page that is left is not measured any more', () => {
		const one = page(600);
		one.box.high = 640;
		observers[0]?.tell();
		one.leave();
		expect([observers[0]?.gone, frames.size]).toEqual([true, 0]);
		draw();
		expect(one.times()).toBe(1);
	});
});

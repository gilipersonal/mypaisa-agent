// MA-501: the sheet of a page that is kept behind a record's own goes as the page goes and is back as it is, and no box
// the browser is telling of changes as it does: Safari reports that as an error.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { there } from './there.ts';

/** A box of the page, as the browser watches it: how large it is now, and how large it was last told to be. */
interface Box {
	wide: () => number;
}
class Watch {
	readonly seen = new Map<Box, number>();
	constructor(readonly tell: () => void) {
		watches.add(this);
	}
	observe(box: Box): void {
		this.seen.set(box, -1);
	}
	disconnect(): void {
		watches.delete(this);
	}
	/** Takes the boxes that are another size than it was told of. */
	take(): boolean {
		const late = [...this.seen.keys()].filter((box) => box.wide() !== this.seen.get(box));
		for (const box of late) this.seen.set(box, box.wide());
		return late.length > 0;
	}
}
let watches: Set<Watch>;
let frames: Map<number, () => void>;
let inerts: (() => void)[];
/** One frame: what waits for it, then the browser tells of each size that changed. Gives whether one changed as it told. */
function frame(): boolean {
	const due = [...frames.values()];
	frames.clear();
	for (const f of due) f();
	for (const watch of [...watches].filter((w) => w.take())) watch.tell();
	return [...watches].some((w) => w.take());
}

beforeEach(() => {
	let asked = 0;
	watches = new Set();
	frames = new Map();
	inerts = [];
	vi.stubGlobal('ResizeObserver', Watch);
	vi.stubGlobal('requestAnimationFrame', (f: () => void) => {
		frames.set(++asked, f);
		return asked;
	});
	vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
	vi.stubGlobal(
		'MutationObserver',
		class {
			constructor(tell: () => void) {
				inerts.push(tell);
			}
			observe = vi.fn();
			disconnect = vi.fn();
		}
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
});

/** A phone of 390 with the page `shown`, and its sheet, whose layer and first line have a box while it is displayed. */
function phone(shown = true) {
	const page = { shown };
	const style = {
		display: '',
		visibility: '',
		setProperty: (name: 'display', value: string) => (style[name] = value)
	};
	const displayed = () => !layer.hidden || style.display === 'block';
	const layer = { hidden: false, inert: false, style, wide: () => (displayed() ? 390 : 0) };
	const wide = () => (page.shown ? 390 : 0);
	const root = {
		wide,
		getClientRects: () => (page.shown ? [{}] : []),
		get offsetWidth() {
			return wide();
		}
	};
	const first = { wide: () => layer.wide() };
	const main = { inert: false };
	const sizes: boolean[] = [];
	const end = there({ root, layer, main, parts: [layer, first, null] } as unknown as Parameters<typeof there>[0], () =>
		sizes.push(!layer.hidden)
	);
	const seen = () => displayed() && style.visibility !== 'hidden';
	return { page, layer, main, sizes, seen, end, style };
}

describe('MA-501: the sheet that stands, and its page', () => {
	it('MA-501 K2: behind a record’s own page it is gone in the same frame, back in the same frame, and no box the browser tells of changes', () => {
		const { page, layer, sizes, seen } = phone();
		expect([frame(), seen(), layer.inert]).toEqual([false, true, false]);
		for (let i = 0; i < 2; i++) {
			page.shown = false;
			expect([frame(), seen(), layer.inert], 'a record opens').toEqual([false, false, true]);
			expect(frame()).toBe(false);
			page.shown = true;
			expect([frame(), seen(), layer.inert], 'and is left').toEqual([false, true, false]);
			sizes.length = 0;
			expect(frame()).toBe(false);
			expect(sizes, 'measured in the frame after').toEqual([true]);
		}
	});

	it('MA-501 K2: it is measured at once, and never while the browser is telling', () => {
		const { page, sizes } = phone();
		expect(sizes).toEqual([true]);
		for (const watch of watches) watch.tell();
		expect(sizes).toHaveLength(1);
		frame();
		expect(sizes).toHaveLength(2);
		// one that opens behind a record is out of sight from the first
		page.shown = false;
		expect(phone(false).seen()).toBe(false);
	});

	it('MA-501 K2: under the chat’s sheet it is out of reach and still seen; taken down, it leaves nothing behind', () => {
		const { layer, main, seen, end, style } = phone();
		main.inert = true;
		for (const tell of inerts) tell();
		expect([layer.inert, seen()]).toEqual([true, true]);
		end();
		expect([layer.hidden, layer.inert, style.display, style.visibility, watches.size, frames.size]).toEqual([
			false,
			false,
			'',
			'',
			0,
			0
		]);
	});
});

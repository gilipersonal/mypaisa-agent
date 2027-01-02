/** What the tests of the home being paid for share (MA-504): a made-up house, and a page whose clock, size and tab a test
 * moves by hand. Only tests import it. */
import { vi } from 'vitest';
import { fakePage, FakeNode, type FakePage } from '../flat/testing.ts';
import type { HouseData, HouseLoan, HouseOptions, HousePart, KindId, KindTone } from './types.ts';

export const MONTHS = 61;
const part = (id: KindId, tone: KindTone, share: number): HousePart => ({ id, tone, label: id, share });
export const PARTS = [
	part('property', 'c1', 0.5),
	part('pensions', 'c2', 0.2),
	part('investments', 'c4', 0.16),
	part('deposits', 'c5', 0.1),
	part('cash', 'c3', 0.04)
];
/** Goes down by the same each month, and ends at `end`. */
export const loan = (id: string, tall: number, end: number): HouseLoan => ({
	id,
	tall,
	end,
	left: Array.from({ length: end + 1 }, (_, m) => 1 - m / end)
});
export const LOANS = [loan('car', 0.1, 12), loan('mortgage', 0.5, 60), loan('home_loan', 0.2, 36)];
export const houseData = (over: Partial<HouseData> = {}): HouseData => ({
	months: MONTHS,
	wide: 0.4,
	parts: PARTS,
	loans: LOANS,
	...over
});

export interface HousePage extends FakePage {
	resize: (w: number, h: number) => void;
	/** Hides the tab, or shows it. */
	tab: (hidden: boolean) => void;
	/** How much still listens to the tab and to the host's size. */
	watchers: () => number;
	options: (over?: Partial<HouseOptions>) => HouseOptions;
}

export function housePage(w = 390, h = 760, position = 'static'): HousePage {
	const page = fakePage(w, h);
	const { host } = page;
	const heard = new Set<() => void>();
	let hidden = false;
	let sized: (() => void) | null = null;
	vi.stubGlobal('getComputedStyle', () => ({ position, getPropertyValue: () => '' }));
	Object.assign(document, {
		body: new FakeNode('body'),
		addEventListener: (_: string, f: () => void) => heard.add(f),
		removeEventListener: (_: string, f: () => void) => heard.delete(f)
	});
	Object.defineProperty(document, 'hidden', { get: () => hidden });
	vi.stubGlobal(
		'ResizeObserver',
		class {
			constructor(f: () => void) {
				sized = f;
			}
			observe(): void {
				/* it is told by `resize` */
			}
			disconnect(): void {
				sized = null;
			}
		}
	);
	return {
		...page,
		resize(to, high) {
			host.clientWidth = to;
			host.clientHeight = high;
			sized?.();
		},
		tab(to) {
			hidden = to;
			for (const f of heard) f();
		},
		watchers: () => heard.size + (sized ? 1 : 0) + (page.watching() ? 1 : 0),
		options: (over = {}) => ({
			host: host as unknown as HTMLElement,
			night: false,
			calm: false,
			even: false,
			data: houseData(),
			pad: { top: 132, right: 100, bottom: 190, left: 100 },
			...over
		})
	};
}

/** The handle on the cloth's edge, among what is in the host. */
export function gripOf(host: FakeNode): FakeNode {
	const grip = host.childNodes.find((n) => n.attributes.has('data-still'));
	if (!grip) throw new Error('no handle');
	return grip;
}

/** A renderer that only counts: a real one needs a browser. */
export class FakeRenderer {
	static made: FakeRenderer[] = [];
	readonly domElement = Object.assign(new FakeNode('canvas'), { animate: vi.fn() });
	readonly shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
	readonly setSize = vi.fn();
	readonly setPixelRatio = vi.fn();
	readonly render = vi.fn();
	readonly dispose = vi.fn();
	readonly forceContextLoss = vi.fn();
	constructor() {
		FakeRenderer.made.push(this);
	}
}

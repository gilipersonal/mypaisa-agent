/** Just enough of a page for the turning island's tests (MA-501), which run in Node: the drawn world's fake nodes and clock
 * (`world/flat/testing.ts`), and the few things more that the engine asks of them. Only tests import it. */
import { vi } from 'vitest';
import { FakeNode, fakePage } from '#lib/world/flat/testing.ts';
import type { Look } from './camera.ts';
import type { Painter } from './painter.ts';
import type { Subject } from './types.ts';

export class PageNode extends FakeNode {
	width = 0;
	height = 0;
	/** What `animate` was asked for, each to be ended by the test. */
	readonly fades: (() => void)[] = [];
	constructor(tag: string) {
		super(tag);
		Object.assign(this.classList, {
			remove: (...names: string[]) => {
				for (const name of names) this.classList.toggle(name, false);
			}
		});
	}
	get dataset(): Record<string, string> {
		const data = [...this.attributes].filter(([name]) => name.startsWith('data-'));
		return Object.fromEntries(data.map(([name, value]) => [name.slice(5), value]));
	}
	get parentElement(): FakeNode | null {
		return this.parent;
	}
	get lastChild(): FakeNode | null {
		return this.childNodes.at(-1) ?? null;
	}
	after(node: FakeNode): void {
		const { parent } = this;
		parent?.insertBefore(node, parent.childNodes[parent.childNodes.indexOf(this) + 1] ?? null);
	}
	removeAttribute(name: string): void {
		this.attributes.delete(name);
	}
	contains(node: FakeNode): boolean {
		for (let at: FakeNode | null = node; at; at = at.parent) if (at === this) return true;
		return false;
	}
	override closest(what: string): FakeNode | null {
		const is = what.split(',').some((one) => one === this.tag || one === `[role=${this.attributes.get('role') ?? ''}]`);
		return is ? this : ((this.parent as PageNode | null)?.closest(what) ?? null);
	}
	getContext(): { drawImage: () => void } | null {
		return { drawImage: () => undefined };
	}
	animate(): { finished: Promise<void> } {
		return {
			finished: new Promise((done) => {
				this.fades.push(done);
			})
		};
	}
}

interface Watch {
	tell: (entries: unknown[]) => void;
	gone: boolean;
}

/** A page whose host can change its size, be scrolled out of sight or stand in a tab nobody looks at. */
export function throughPage(w = 400, h = 300) {
	const { run, waiting } = fakePage(w, h);
	const host = new PageNode('div');
	host.clientWidth = w;
	host.clientHeight = h;
	const boxes: Watch[] = [];
	const sights: Watch[] = [];
	const watcher = (list: Watch[]) =>
		class {
			readonly #watch: Watch;
			constructor(tell: Watch['tell']) {
				this.#watch = { tell, gone: false };
				list.push(this.#watch);
			}
			observe(): void {
				// the engine looks for the first time by itself
			}
			disconnect(): void {
				this.#watch.gone = true;
			}
		};
	vi.stubGlobal('ResizeObserver', watcher(boxes));
	vi.stubGlobal('IntersectionObserver', watcher(sights));
	const tab = new PageNode('document');
	const under: { node: FakeNode | null } = { node: null };
	const make = (_space: string, tag: string): PageNode => new PageNode(tag);
	const page = {
		hidden: false,
		createElement: (tag: string) => new PageNode(tag),
		createElementNS: make,
		addEventListener: tab.addEventListener.bind(tab),
		removeEventListener: tab.removeEventListener.bind(tab),
		elementsFromPoint: () => (under.node ? [under.node, host] : [host]),
		body: new PageNode('body')
	};
	vi.stubGlobal('document', page);
	// the paint asks the page for its tokens; a page with none has the world's own
	vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));
	const tell = (list: Watch[], entries: unknown[]): void => {
		for (const watch of list) if (!watch.gone) watch.tell(entries);
	};
	return {
		host,
		el: host as unknown as HTMLElement,
		run,
		waiting,
		under,
		resize(width: number, height: number): void {
			host.clientWidth = width;
			host.clientHeight = height;
			tell(boxes, []);
		},
		scroll(isIntersecting: boolean): void {
			tell(sights, [{ isIntersecting }]);
		},
		turnTab(hidden: boolean): void {
			page.hidden = hidden;
			tab.fire('visibilitychange');
		},
		/** Everything that still listens or watches. */
		held: (): number => [...boxes, ...sights].filter((x) => !x.gone).length + tab.listening + host.listening
	};
}

export type Part = 'house' | 'key';
/** Five dates on a dial, a house in the middle and a key a finger finds. */
export function fiveStops(over: Partial<Subject<Part>> = {}): Subject<Part> {
	return {
		dial: { last: 4, now: 3, step: (Math.PI * 2) / 7, rest: 'stops' },
		stops: [0, 1, 2, 3, 4].map((at) => ({
			id: `s${String(at)}`,
			at,
			name: 'Valued',
			short: '2024',
			done: true
		})),
		bounds: { top: 5, depth: 3, r: 5, foot: 2 },
		small: ['key'],
		solid: () => {
			throw new Error('no 3D in this test');
		},
		flat: () => ({ draw: () => [] }),
		anchor: (part) =>
			part === 'house' ? { at: [0, 1, 0], tip: [0, 2, 0], r: 2 } : { at: [-3, 1, 1], tip: [-3, 1, 1], r: 1 },
		partOf: () => null,
		...over
	};
}
/** A loan's 300 months, at the last of which the chain lets go. */
export const MONTHS = { last: 300, now: 120, step: Math.PI / 6, rest: 'places', rise: 300 } as const;

/** Who only writes down what it is asked to draw. */
export function notedPainter(kind: 'solid' | 'flat') {
	const looks: Look[] = [];
	const said: string[] = [];
	const node = new PageNode('canvas');
	const painter: Painter = {
		kind,
		node: node as unknown as HTMLElement,
		sized: () => undefined,
		draw: (m) => {
			looks.push(m.look);
		},
		under: () => [],
		night: (on) => {
			said.push(`night ${String(on)}`);
		},
		free: () => {
			node.remove();
			said.push('free');
		}
	};
	return { painter, looks, said, node };
}

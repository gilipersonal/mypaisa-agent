/** Just enough of a page for the drawn world's tests (MA-497), which run in Node: nodes that hold what they are given, a
 * clock that is turned by hand, and a host that hears events. Only tests import it. */
import { vi } from 'vitest';

type Listener = (e: unknown) => void;

export class FakeNode {
	readonly tag: string;
	parent: FakeNode | null = null;
	childNodes: FakeNode[] = [];
	readonly attributes = new Map<string, string>();
	readonly style: Record<string, unknown> & { cursor: string; setProperty: (k: string, v: string) => void };
	readonly classList: {
		add: (...n: string[]) => void;
		toggle: (n: string, on: boolean) => void;
		has: (n: string) => boolean;
	};
	clientWidth = 0;
	clientHeight = 0;
	readonly heard = new Map<string, Set<Listener>>();

	constructor(tag: string) {
		this.tag = tag;
		const style: Record<string, unknown> & { cursor: string } = { cursor: '' };
		this.style = Object.assign(style, {
			setProperty: (k: string, v: string) => {
				style[k] = v;
			}
		});
		const names = (): string[] => this.className.split(' ').filter(Boolean);
		this.classList = {
			add: (...more) => {
				this.className = [...new Set([...names(), ...more])].join(' ');
			},
			toggle: (name, on) => {
				this.className = [...names().filter((n) => n !== name), ...(on ? [name] : [])].join(' ');
			},
			has: (name) => names().includes(name)
		};
	}
	get className(): string {
		return this.attributes.get('class') ?? '';
	}
	set className(to: string) {
		this.attributes.set('class', to);
	}
	setAttribute(name: string, value: string): void {
		this.attributes.set(name, value);
	}
	get firstChild(): FakeNode | null {
		return this.childNodes[0] ?? null;
	}
	appendChild(node: FakeNode): FakeNode {
		return this.insertBefore(node, null);
	}
	append(...nodes: FakeNode[]): void {
		for (const node of nodes) this.appendChild(node);
	}
	insertBefore(node: FakeNode, before: FakeNode | null): FakeNode {
		node.remove();
		node.parent = this;
		this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, node);
		return node;
	}
	replaceChildren(...nodes: FakeNode[]): void {
		for (const node of [...this.childNodes]) node.remove();
		this.append(...nodes);
	}
	remove(): void {
		if (this.parent) this.parent.childNodes = this.parent.childNodes.filter((n) => n !== this);
		this.parent = null;
	}
	cloneNode(): FakeNode {
		const copy = new FakeNode(this.tag);
		for (const [name, value] of this.attributes) copy.attributes.set(name, value);
		copy.append(...this.childNodes.map((n) => n.cloneNode()));
		return copy;
	}
	/** Every node under it that wears a class. */
	all(name: string): FakeNode[] {
		return this.childNodes.flatMap((n) => [...(n.classList.has(name) ? [n] : []), ...n.all(name)]);
	}
	/** A tag's name, as the finger asks for it. */
	closest(what: string): FakeNode | null {
		return what.split(', ').includes(this.tag) ? this : null;
	}
	addEventListener(event: string, f: Listener): void {
		this.heard.set(event, (this.heard.get(event) ?? new Set()).add(f));
	}
	removeEventListener(event: string, f: Listener): void {
		this.heard.get(event)?.delete(f);
	}
	get listening(): number {
		return [...this.heard.values()].reduce((n, set) => n + set.size, 0);
	}
	getBoundingClientRect(): { left: number; top: number; width: number } {
		return { left: 0, top: 0, width: this.clientWidth };
	}
	setPointerCapture(): void {
		throw new Error('a made-up pointer');
	}
	/** What a hand does; the event, so that a test can ask whether it was taken. */
	fire(type: string, given: Record<string, unknown> = {}) {
		const e = {
			type,
			target: this,
			button: 0,
			pointerId: 1,
			pointerType: 'touch',
			clientX: 0,
			clientY: 0,
			defaultPrevented: false,
			preventDefault: vi.fn(),
			stopPropagation: vi.fn(),
			...given
		};
		for (const f of [...(this.heard.get(type) ?? [])]) f(e);
		return e;
	}
}

export interface FakePage {
	host: FakeNode;
	/** Lets `ms` go by, a frame each 16; how many frames were drawn. */
	run: (ms: number) => number;
	/** Whether a frame is still asked for. */
	waiting: () => boolean;
	see: (inSight: boolean) => void;
	watching: () => boolean;
}

export function fakePage(width: number, height: number): FakePage {
	let time = 1000;
	let next = 0;
	const frames = new Map<number, (t: number) => void>();
	let seen: ((l: { isIntersecting: boolean }[]) => void) | null = null;
	const host = new FakeNode('div');
	host.clientWidth = width;
	host.clientHeight = height;
	const make = (_space: string, tag: string): FakeNode => new FakeNode(tag);
	vi.stubGlobal('document', { createElement: (tag: string) => new FakeNode(tag), createElementNS: make });
	vi.stubGlobal('Element', FakeNode);
	vi.stubGlobal('window', globalThis);
	vi.stubGlobal('performance', { now: () => time });
	vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => {
		frames.set(++next, f);
		return next;
	});
	vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(f: (l: { isIntersecting: boolean }[]) => void) {
				seen = f;
			}
			observe(): void {
				/* it is told by `see` */
			}
			disconnect(): void {
				seen = null;
			}
		}
	);
	return {
		host,
		run(ms) {
			let drawn = 0;
			for (let left = ms; left > 0; left -= 16) {
				time += 16;
				const due = [...frames.values()];
				frames.clear();
				for (const f of due) f(time);
				drawn += due.length;
			}
			return drawn;
		},
		waiting: () => frames.size > 0,
		see: (inSight) => seen?.([{ isIntersecting: inSight }]),
		watching: () => seen !== null
	};
}

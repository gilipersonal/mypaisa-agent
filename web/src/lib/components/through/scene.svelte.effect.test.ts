// MA-501: the scene, mounted as the browser mounts it: which place it opens an island at that takes another's, and whether
// it arrives. The engine is a stand-in that says what it was asked; the page is as much of one as Svelte needs for one box.
import { flushSync, mount, unmount } from 'svelte';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { openThrough } from './open.ts';
import type SceneBox from './Scene.svelte';
import { fiveStops, MONTHS, PageNode, type Part } from './testing.ts';
import type { ScenePropsOf, Stop, Subject, Through, ThroughOptions } from './types.ts';

const opened: { subject: unknown; o: ThroughOptions; to: number; arrived: number; freed: boolean }[] = [];
vi.mock('./open.ts', () => ({
	openThrough: ((subject, o) => {
		const one = { subject, o, to: o.place ?? subject.dial.now, arrived: 0, freed: false };
		opened.push(one);
		const nothing = (): void => undefined;
		return {
			get to() {
				return one.to;
			},
			arrive: () => {
				one.arrived++;
				return Promise.resolve();
			},
			near: () => Promise.resolve(),
			hide: nothing,
			fit: nothing,
			light: nothing,
			night: nothing,
			free: () => {
				one.freed = true;
			}
		} as unknown as Through<never>;
	}) satisfies typeof openThrough
}));

/** A node as Svelte walks them. */
class Paper extends PageNode {
	readonly nodeType: number;
	constructor(tag: string) {
		super(tag);
		this.nodeType = { '#text': 3, '#comment': 8, '#all': 11 }[tag] ?? 1;
	}
	override get firstChild(): Paper | null {
		return (this.childNodes[0] ?? null) as Paper | null;
	}
	get nextSibling(): Paper | null {
		const all = this.parent?.childNodes ?? [];
		return (all[all.indexOf(this) + 1] ?? null) as Paper | null;
	}
	get nodeName(): string {
		return this.tag.toUpperCase();
	}
	get content(): this {
		return this;
	}
	/** One box with nothing in it but where its children go: all that the scene is. */
	set innerHTML(html: string) {
		const [, tag = '', given = ''] = /^<(\w+)([^>]*)><!----><\/\1>$/.exec(html) ?? [];
		if (!tag) throw new Error(`the scene is more than one box now: ${html}`);
		const box = new Paper(tag);
		for (const [, name = '', value = ''] of given.matchAll(/([\w-]+)="([^"]*)"/g)) box.setAttribute(name, value);
		box.append(new Paper('#comment'));
		this.append(box);
	}
	before(node: Paper): void {
		this.parent?.insertBefore(node, this);
	}
	override cloneNode(): Paper {
		const copy = new Paper(this.tag);
		for (const [name, value] of this.attributes) copy.setAttribute(name, value);
		copy.append(...this.childNodes.map((node) => node.cloneNode()));
		return copy;
	}
}

let Scene: typeof SceneBox;
beforeEach(() => {
	opened.length = 0;
});
/** Svelte takes hold of the page as the scene is fetched, so the page is there first. */
beforeAll(async () => {
	const page = Object.assign(new Paper('document'), {
		documentElement: new Paper('html'),
		createElement: (tag: string) => new Paper(tag),
		createTextNode: () => new Paper('#text'),
		importNode: (node: Paper) => node.cloneNode()
	});
	const ears = { addEventListener: () => undefined, removeEventListener: () => undefined };
	vi.stubGlobal('window', { ...ears, matchMedia: () => ({ matches: false, ...ears }) });
	vi.stubGlobal('document', page);
	vi.stubGlobal('navigator', { userAgent: '' });
	for (const name of ['Node', 'Element', 'Text']) vi.stubGlobal(name, Paper);
	vi.stubGlobal(
		'MutationObserver',
		class {
			observe = (): void => undefined;
			disconnect = (): void => undefined;
		}
	);
	({ default: Scene } = await import('./Scene.svelte'));
});
afterAll(() => {
	vi.unstubAllGlobals();
});

const dated = (now: number, ...ids: string[]): Subject<Part> =>
	fiveStops({
		dial: { last: ids.length - 1, now, step: 1, rest: 'stops' },
		stops: ids.map((id, at): Stop => ({ id, at, name: 'Valued', short: '2024', done: true }))
	});

/** The scene on a page, and the next subject it is given. */
function scene(subject: Subject<Part>, more: Partial<ScenePropsOf<Part>> = {}) {
	let given = $state.raw(subject);
	const shown = mount(Scene, {
		target: new Paper('main') as unknown as Element,
		props: {
			label: 'The island',
			hidden: false,
			onready: () => undefined,
			...more,
			get subject() {
				return given;
			}
		} as never
	});
	flushSync();
	return {
		give(next: Subject<Part>) {
			given = next;
			flushSync();
			return opened.at(-1);
		},
		leave: () => unmount(shown)
	};
}

describe('the scene opens what it is given', () => {
	it('MA-501 R1-f204 R2-a1: the first island arrives when the page says nothing of it, and one that takes its place does not', async () => {
		const one = scene(dated(0, 'now'));
		expect(opened.map(({ arrived }) => arrived)).toEqual([1]);
		expect(one.give(dated(1, 'bought', 'now'))?.arrived).toBe(0);
		expect(opened.map(({ freed }) => freed)).toEqual([true, false]);
		await one.leave();
		await scene(dated(0, 'now'), { arrive: false }).leave();
		expect(opened.at(-1)?.arrived).toBe(0);
	});
	it('MA-501 R1-f202 R2-a1: an island that takes another’s place opens at the same date, whose place is another now', async () => {
		const one = scene(dated(1, 'bought', 'now'));
		expect(opened[0]?.o.place, 'the first opens at its own today').toBeUndefined();
		expect(one.give(dated(2, 'bought', 'earlier', 'now'))?.o.place, 'at today’s').toBe(2);
		const last = opened.at(-1);
		if (!last) throw new Error('nothing was opened');
		last.to = 1;
		expect(one.give(dated(3, 'before', 'bought', 'earlier', 'now'))?.o.place, 'at another date').toBe(2);
		await one.leave();
	});
	it('MA-505 R2-f201: a loan whose months are on record now opens at today, however it had been turned', async () => {
		const one = scene(fiveStops({ dial: { last: 0, now: 0, step: 1, rest: 'stops', whole: true }, stops: [] }));
		const was = opened[0];
		if (!was) throw new Error('nothing was opened');
		was.to = 3;
		expect(one.give(fiveStops({ dial: MONTHS, stops: [] }))?.o.place).toBe(MONTHS.now);
		await one.leave();
	});
});

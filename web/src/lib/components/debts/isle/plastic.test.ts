/* Who is drawn and when, with a made-up browser and a made-up renderer (`solid.test.ts` has the real scene). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeNode } from '#lib/world/flat/testing.ts';
import type { DebtLook, LiveIsle } from '../parts.ts';
import { BROWSER, Studio, darkAt, liveIsle, stillIsle } from './plastic.ts';
import type { Means } from './plastic.ts';
import type { Kit, Shot, Solid } from './solid.ts';

class Page extends FakeNode {
	width = 300;
	height = 150;
	readonly pictures: unknown[] = [];
	override cloneNode(): FakeNode {
		throw new Error('nothing here is copied');
	}
	getContext(): object {
		return { drawImage: (from: unknown) => this.pictures.push(from) };
	}
	override closest(): FakeNode | null {
		return root.className ? root : null;
	}
}
let root: FakeNode & { classList: { contains?: (n: string) => boolean } };
let systemDark = false;
const media = new Set<() => void>();
let heardRoot: (() => void) | null = null;

const HOUSE: DebtLook = { what: 'mortgage', tone: 'c2', nth: 0 };
const VAN: DebtLook = { what: 'car_loan', tone: 'c4', nth: 1 };
const KIT = {} as Kit;

/** A browser that is moved on by hand. */
function handMade(over: Partial<Means> = {}) {
	const timers = new Map<number, { f: () => void; at: number }>();
	let [now, next] = [0, 0];
	const soon: (() => void)[] = [];
	const drawn: Shot[] = [];
	const has = new Set<string>();
	const solids: (Solid & { lose: () => void; freed: ReturnType<typeof vi.fn> })[] = [];
	const nameOf = ({ what, nth, night, pale }: Shot) => [what, nth, night, pale].join();
	let arrive: (kit: Kit) => void = () => undefined;
	let refuse: (e: Error) => void = () => undefined;
	const fault = { draw: false, open: false };
	const themes = new Set<() => void>();
	const wait = (f: () => void, ms: number) => {
		const id = ++next;
		timers.set(id, { f, at: now + ms });
		return () => void timers.delete(id);
	};
	const means: Means = {
		able: vi.fn(() => true),
		load: vi.fn(
			() =>
				new Promise<Kit>((yes, no) => {
					arrive = yes;
					refuse = no;
				})
		),
		open: vi.fn((_: Kit, lose: () => void) => {
			if (fault.open) throw new Error('no graphics');
			const freed = vi.fn();
			const solid = {
				lose,
				freed,
				has: (shot: Shot) => has.has(nameOf(shot)),
				draw: (_into: HTMLCanvasElement, shot: Shot) => {
					if (fault.draw) throw new Error('lost');
					has.add(nameOf(shot));
					drawn.push({ ...shot });
					now += 6;
				},
				free: () => {
					freed();
					has.clear();
				}
			};
			solids.push(solid);
			return solid;
		}),
		idle: (f) => wait(f, 1),
		later: wait,
		soon: (f) => void soon.push(f),
		now: () => now,
		theme: (f) => {
			themes.add(f);
			return () => void themes.delete(f);
		},
		...over
	};
	/** Lets `ms` go by, with everything that is due on the way. */
	const run = async (ms: number) => {
		const until = now + ms;
		for (let guard = 0; guard < 500; guard++) {
			await Promise.resolve();
			for (const f of soon.splice(0)) f();
			const due = [...timers].filter(([, { at }]) => at <= Math.max(until, now)).sort(([, a], [, b]) => a.at - b.at)[0];
			if (!due) break;
			timers.delete(due[0]);
			now = Math.max(now, due[1].at);
			due[1].f();
		}
		now = Math.max(now, until);
	};
	const studio = new Studio(means);
	return {
		studio,
		means,
		run,
		drawn,
		solids,
		fault,
		themes,
		arrive: async () => {
			arrive(KIT);
			await run(60);
		},
		refuse: async () => {
			refuse(new Error('offline'));
			await run(60);
		},
		waiting: () => timers.size
	};
}
const nodeOf = (isle: LiveIsle): Page => isle.node as unknown as Page;
const tags = (node: Page): string => node.childNodes.map(({ tag }) => tag).join(' ');
function box(): Page & HTMLElement {
	return new Page('span') as unknown as Page & HTMLElement;
}

beforeEach(() => {
	root = new FakeNode('html');
	root.classList.contains = (name) => root.classList.has(name);
	systemDark = false;
	media.clear();
	heardRoot = null;
	vi.stubGlobal('document', {
		documentElement: root,
		createElement: (tag: string) => new Page(tag),
		createElementNS: (_: string, tag: string) => new Page(tag)
	});
	vi.stubGlobal('window', {
		devicePixelRatio: 3,
		matchMedia: (query: string) => ({
			matches: query.includes('dark') && systemDark,
			addEventListener: (_: string, f: () => void) => media.add(f),
			removeEventListener: (_: string, f: () => void) => media.delete(f)
		})
	});
	vi.stubGlobal(
		'MutationObserver',
		class {
			constructor(f: () => void) {
				heardRoot = f;
			}
			observe = vi.fn();
			disconnect = () => {
				heardRoot = null;
			};
		}
	);
	vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('an island that turns', () => {
	it('MA-496: has its size, its hook and its top at once, and is in 3D as soon as 3D is there', async () => {
		const at = handMade();
		const isle = at.studio.live(HOUSE, { size: 120, night: false });
		expect(nodeOf(isle).style.width).toBe('120px');
		expect(nodeOf(isle).attributes.get('aria-hidden')).toBe('true');
		expect(isle.hook.x).toBe(0.5);
		expect(isle.hook.y).toBeGreaterThan(0.85);
		expect(isle.top).toBeGreaterThan(0.3);
		await at.run(20);
		expect(tags(nodeOf(isle))).toBe('');
		await at.arrive();
		expect(tags(nodeOf(isle))).toBe('canvas');
		expect(at.studio.real).toBe(true);
		// twice its size at most, whatever the screen has
		expect((nodeOf(isle).childNodes[0] as Page).width).toBe(240);
	});

	it('MA-496: is drawn once for all that is said in one moment, and never for what is the same', async () => {
		const at = handMade();
		const isle = at.studio.live(HOUSE, { size: 100, night: false });
		await at.run(5);
		await at.arrive();
		at.drawn.length = 0;
		isle.turn(1);
		isle.sun(0.5);
		isle.night(true);
		await at.run(5);
		expect(at.drawn).toHaveLength(1);
		expect(at.drawn[0]).toMatchObject({ turn: 1, hour: 0.5, night: true });
		isle.turn(1);
		isle.sun(0.501);
		isle.night(true);
		isle.size(100);
		await at.run(5);
		expect(at.drawn).toHaveLength(1);
		// it comes to rest at the very end, however small the last step
		isle.sun(0.998);
		await at.run(5);
		isle.sun(3);
		await at.run(5);
		expect(at.drawn.at(-1)?.hour).toBe(1);
		isle.size(140);
		await at.run(5);
		expect((nodeOf(isle).childNodes[0] as Page).width).toBe(280);
	});

	it('MA-496: the flat one stands in where 3D takes long, and goes when the solid one is over it', async () => {
		const at = handMade();
		const isle = at.studio.live(VAN, { size: 100, night: false });
		await at.run(520);
		expect(tags(nodeOf(isle))).toBe('svg');
		expect(nodeOf(isle).childNodes[0]?.childNodes.length).toBeGreaterThan(20);
		expect(nodeOf(isle).className).toBe('debt-isle di-c4 di-n1');
		await at.arrive();
		expect(tags(nodeOf(isle))).toBe('svg canvas');
		await at.run(400);
		expect(tags(nodeOf(isle))).toBe('canvas');
	});
});

describe('where there is no 3D', () => {
	it('MA-496: nothing is fetched and the flat one is there at once', async () => {
		const at = handMade({ able: () => false });
		const isle = at.studio.live(HOUSE, { size: 100, night: false });
		await at.run(1);
		expect(tags(nodeOf(isle))).toBe('svg');
		expect(at.means.load).not.toHaveBeenCalled();
		const drawn = nodeOf(isle).childNodes[0];
		isle.turn(2);
		await at.run(1);
		expect(nodeOf(isle).childNodes[0]).toBe(drawn);
	});

	it('MA-503: a flat one is drawn again for the night, and for a size that needs bolder shapes, alone in its box', async () => {
		root.className = 't-light';
		const at = handMade({ able: () => false });
		const isle = at.studio.live(HOUSE, { size: 100, night: false });
		const still = box();
		at.studio.still(still, { ...HOUSE, size: 48 });
		await at.run(1);
		const seen = [nodeOf(isle).childNodes[0]];
		isle.night(true);
		await at.run(1);
		seen.push(nodeOf(isle).childNodes[0]);
		isle.size(40);
		await at.run(1);
		seen.push(nodeOf(isle).childNodes[0]);
		expect(new Set(seen).size).toBe(3);
		expect(tags(nodeOf(isle))).toBe('svg');
		const day = still.childNodes[0];
		root.className = 't-dark';
		for (const f of at.themes) f();
		await at.run(1);
		expect(still.childNodes[0]).not.toBe(day);
		expect(tags(still)).toBe('svg');
	});

	it('MA-496: a fetch that fails, a start that fails and a picture that fails all end in the flat one', async () => {
		const away = handMade();
		const first = away.studio.live(HOUSE, { size: 100, night: false });
		await away.run(20);
		await away.refuse();
		expect(tags(nodeOf(first))).toBe('svg');

		const shut = handMade();
		shut.fault.open = true;
		const second = shut.studio.live(HOUSE, { size: 100, night: false });
		await shut.run(20);
		await shut.arrive();
		expect(tags(nodeOf(second))).toBe('svg');

		const broken = handMade();
		broken.fault.draw = true;
		const third = broken.studio.live(HOUSE, { size: 100, night: false });
		await broken.run(20);
		await broken.arrive();
		expect(tags(nodeOf(third))).toBe('svg');
		expect(broken.solids[0]?.freed).toHaveBeenCalled();
	});

	it('MA-496: graphics lost on the way leave the flat ones, and 3D is tried again once all have gone', async () => {
		const at = handMade();
		const isle = at.studio.live(HOUSE, { size: 100, night: false });
		await at.run(20);
		await at.arrive();
		at.solids[0]?.lose();
		// a second word of the same loss changes nothing
		at.solids[0]?.lose();
		await at.run(20);
		expect(tags(nodeOf(isle))).toBe('svg');
		expect(at.studio.real).toBe(false);
		isle.free();
		await at.run(9000);
		const later = at.studio.live(HOUSE, { size: 100, night: false });
		await at.run(20);
		expect(at.studio.real).toBe(true);
		expect(tags(nodeOf(later))).toBe('canvas');
		expect(at.means.load).toHaveBeenCalledTimes(1);
	});
});

describe('the still ones', () => {
	it('MA-496: those that look the same are drawn once and shared, others each once', async () => {
		const at = handMade();
		const boxes = Array.from({ length: 6 }, box);
		for (const one of boxes.slice(0, 4)) at.studio.still(one, { ...HOUSE, size: 48 });
		at.studio.still(boxes[4] ?? box(), { ...HOUSE, size: 96 });
		at.studio.still(boxes[5] ?? box(), { ...HOUSE, size: 48, pale: true });
		await at.run(20);
		await at.arrive();
		expect(boxes.map(tags)).toEqual(Array.from({ length: 6 }, () => 'canvas'));
		expect(at.drawn).toHaveLength(3);
		expect(at.studio.holds).toEqual({ isles: 6, stills: 3 });
		expect(at.drawn.every(({ tight, turn }) => tight && turn === 0)).toBe(true);
	});

	it('MA-496: a cleared one is grey, and one on its own colour stays in the light of day by night', async () => {
		root.className = 't-dark';
		const at = handMade();
		const [cleared, pale] = [box(), box()];
		at.studio.still(cleared, { ...HOUSE, size: 48, still: true });
		at.studio.still(pale, { ...HOUSE, size: 48, pale: true });
		await at.run(20);
		await at.arrive();
		expect(cleared.className).toBe('debt-isle di-c2 di-still');
		expect(pale.className).toBe('debt-isle di-c2 di-pale t-light');
		expect(at.drawn.map(({ night, pale: on }) => [night, on])).toEqual([
			[true, false],
			[false, true]
		]);
	});

	it('MA-496: a theme switched by hand is followed at once, and only by those it changes', async () => {
		root.className = 't-light';
		const at = handMade();
		const [plain, pale] = [box(), box()];
		at.studio.still(plain, { ...HOUSE, size: 48 });
		at.studio.still(pale, { ...HOUSE, size: 48, pale: true });
		await at.run(20);
		await at.arrive();
		at.drawn.length = 0;
		root.className = 't-dark';
		for (const f of at.themes) f();
		await at.run(20);
		expect(at.drawn.map(({ night }) => night)).toEqual([true]);
		// told again of nothing new, it draws nothing
		for (const f of at.themes) f();
		await at.run(20);
		expect(at.drawn).toHaveLength(1);
	});
});

describe('coming and going', () => {
	it('MA-496: many things are built a few at a time, the ones that turn first', async () => {
		const at = handMade();
		for (let nth = 0; nth < 8; nth++) at.studio.still(box(), { ...HOUSE, nth, size: 48 });
		at.studio.live(VAN, { size: 200, night: false });
		await at.run(20);
		await at.arrive();
		await at.run(200);
		expect(at.drawn).toHaveLength(9);
		expect(at.drawn[0]?.what).toBe('car_loan');
	});

	it('MA-496: a page left and come back to ten times keeps one renderer, and nothing once it is left for good', async () => {
		const at = handMade();
		for (let visit = 0; visit < 10; visit++) {
			const isle = at.studio.live(HOUSE, { size: 100, night: false });
			const go = at.studio.still(box(), { ...VAN, size: 48 });
			await at.run(20);
			if (!visit) await at.arrive();
			await at.run(1000);
			expect(at.studio.real).toBe(true);
			const node = nodeOf(isle);
			const canvas = node.childNodes[0] as Page;
			isle.free();
			isle.free();
			go();
			expect(tags(node)).toBe('');
			expect(canvas.width).toBe(0);
			await at.run(1000);
		}
		expect(at.solids).toHaveLength(1);
		expect(at.studio.holds.isles).toBe(0);
		await at.run(9000);
		expect(at.solids[0]?.freed).toHaveBeenCalledTimes(1);
		expect(at.studio.holds).toEqual({ isles: 0, stills: 0 });
		expect(at.themes.size).toBe(0);
		expect(at.waiting()).toBe(0);
	});

	it('MA-496: a page left before 3D came fetches nothing it cannot use, and draws nothing', async () => {
		const at = handMade();
		const isle = at.studio.live(HOUSE, { size: 100, night: false });
		await at.run(20);
		isle.free();
		await at.run(9000);
		await at.arrive();
		expect(at.solids).toHaveLength(0);
		expect(at.drawn).toHaveLength(0);
		expect(at.waiting()).toBe(0);
	});
});

describe('the browser itself', () => {
	/** A canvas of this browser, and what it says of 3D. */
	function graphics(there: boolean) {
		const loseContext = vi.fn();
		vi.stubGlobal('document', {
			documentElement: root,
			createElement: () => ({ getContext: () => (there ? { getExtension: () => ({ loseContext }) } : null) })
		});
		return loseContext;
	}

	it('MA-496: 3D is had where the browser has it, and the one that was asked is given back', async () => {
		// its graphics are asked once: each answer is another browser's
		const fresh = async () => {
			vi.resetModules();
			return (await import('./plastic.ts')).BROWSER;
		};
		vi.stubGlobal('navigator', {});
		const loseContext = graphics(true);
		expect((await fresh()).able()).toBe(true);
		expect(loseContext).toHaveBeenCalledTimes(1);
		graphics(false);
		expect((await fresh()).able()).toBe(false);
		vi.stubGlobal('navigator', { connection: { saveData: true } });
		graphics(true);
		expect((await fresh()).able()).toBe(false);
	});

	it('MA-496: the theme is the root’s where it says one, else the system’s, and both are heard until told to stop', () => {
		const one = box();
		expect(darkAt(one)).toBe(false);
		systemDark = true;
		expect(darkAt(one)).toBe(true);
		root.className = 't-light';
		expect(darkAt(one)).toBe(false);
		const heard = vi.fn();
		const stop = BROWSER.theme(heard);
		heardRoot?.();
		for (const f of media) f();
		expect(heard).toHaveBeenCalledTimes(2);
		stop();
		expect(heardRoot).toBeNull();
		expect(media.size).toBe(0);
	});

	it('MA-496: what waits can be called off, with an idle callback and without one', () => {
		vi.useFakeTimers();
		const f = vi.fn();
		BROWSER.idle(f);
		BROWSER.idle(f)();
		BROWSER.later(f, 10)();
		vi.advanceTimersByTime(100);
		expect(f).toHaveBeenCalledTimes(1);
		const [ask, cancel] = [vi.fn(() => 7), vi.fn()];
		Object.assign(window, { requestIdleCallback: ask, cancelIdleCallback: cancel });
		BROWSER.idle(f)();
		expect(cancel).toHaveBeenCalledWith(7);
		vi.useRealTimers();
	});

	it('MA-496: what is fetched is three.js, the paint and the things, and a page has one studio for all of them', async () => {
		const kit = await BROWSER.load();
		expect([typeof kit.three.Scene, typeof kit.stuff, typeof kit.thing]).toEqual(['function', 'function', 'function']);
		const soon = vi.fn();
		BROWSER.soon(soon);
		await Promise.resolve();
		expect(soon).toHaveBeenCalled();
		expect(BROWSER.now()).toBeGreaterThan(0);

		vi.useFakeTimers();
		vi.stubGlobal('navigator', { connection: { saveData: true } });
		const one = box();
		const go = stillIsle(one, { ...HOUSE, size: 48 });
		const isle = liveIsle(VAN, { size: 90, night: false });
		await Promise.resolve();
		expect([tags(one), tags(nodeOf(isle))]).toEqual(['svg', 'svg']);
		go();
		isle.free();
		vi.runAllTimers();
		expect(tags(one)).toBe('');
		vi.useRealTimers();
	});
});

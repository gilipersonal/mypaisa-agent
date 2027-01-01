/* The whole 3D world with three.js itself, all but its renderer, which needs a browser: a made-up one counts what it is
 * asked to draw. What it draws is looked at in a browser. */
import * as three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakePage, FakeNode, type FakePage } from './flat/testing.ts';
import { makeWorld, type RealWorld } from './world.ts';
import type { IsleKind, IsleTone, Pick, Three, WorldIsle, WorldOptions, WorldStone } from './types.ts';

const isle = (id: IsleKind, tone: IsleTone, part: number, n: number): WorldIsle => ({
	id,
	tone,
	label: id,
	part,
	things: Array.from({ length: n }, (_, i) => ({ id: `${id}-${String(i)}`, part: 1 / (i + 1) }))
});
const ISLES = [
	isle('property', 'c1', 1, 2),
	isle('pensions', 'c2', 0.4, 3),
	isle('investments', 'c3', 0.3, 9),
	isle('deposits', 'c4', 0.2, 5),
	isle('cash', 'c5', 0.05, 1)
];
const STONES: WorldStone[] = [
	{ id: 'mortgage', part: 0.3, on: 'property' },
	{ id: 'card', part: 0.02 }
];

class Renderer {
	static made: Renderer[] = [];
	readonly domElement = new FakeNode('canvas');
	readonly shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
	readonly info = { autoReset: true, reset: vi.fn(), render: { triangles: 1200, calls: 34 } };
	readonly setSize = vi.fn();
	readonly clear = vi.fn();
	readonly render = vi.fn();
	readonly dispose = vi.fn();
	readonly forceContextLoss = vi.fn();
	autoClear = true;
	ratio = 1;
	gone = false;
	constructor() {
		Renderer.made.push(this);
	}
	setPixelRatio(to: number): void {
		this.ratio = to;
	}
	getPixelRatio(): number {
		return this.ratio;
	}
	getContext(): { isContextLost: () => boolean } {
		return { isContextLost: () => this.gone };
	}
}
const T = { ...three, WebGLRenderer: Renderer } as unknown as Three;

let page: FakePage;
let world: RealWorld | null = null;
let renderer: Renderer;
const lost = vi.fn();
const tab = { hidden: false, heard: new Set<() => void>() };

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	page = fakePage(1000, 640);
	const { host } = page;
	Object.assign(host.classList, {
		remove: (name: string) => {
			host.classList.toggle(name, false);
		}
	});
	tab.hidden = false;
	tab.heard.clear();
	// the paint asks the page for its tokens; a page with none has the world's own
	vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));
	Object.assign(document, {
		body: new FakeNode('body'),
		addEventListener: (_: string, f: () => void) => tab.heard.add(f),
		removeEventListener: (_: string, f: () => void) => tab.heard.delete(f)
	});
	Object.defineProperty(document, 'hidden', { get: () => tab.hidden });
	lost.mockClear();
	Renderer.made = [];
});
afterEach(() => {
	world?.free();
	world = null;
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

const optionsOf = (over: Partial<WorldOptions>): WorldOptions => ({
	host: page.host as unknown as HTMLElement,
	isles: ISLES,
	stones: STONES,
	night: false,
	calm: false,
	hidden: false,
	arrive: false,
	...over
});
function open(over: Partial<WorldOptions> = {}, before: FakeNode | null = null): RealWorld {
	world = makeWorld(T, optionsOf(over), { before: before as unknown as ChildNode, lost });
	const [made] = Renderer.made.slice(-1);
	if (!made) throw new Error('no renderer');
	renderer = made;
	return world;
}
function heard(w: RealWorld): string[] {
	const said: string[] = [];
	w.on('front', (k) => said.push(`front ${k}`));
	w.on('level', (l) => said.push(`level ${String(l)}`));
	w.on('thing', (t) => said.push(`thing ${t}`));
	w.on('settle', () => said.push('settle'));
	return said;
}
const spot = (w: RealWorld, id: string) => {
	const s = w.at(id);
	if (!s) throw new Error(`${id} is nowhere`);
	return s;
};
const tap = (x: number, y: number): void => {
	page.host.fire('pointerdown', { clientX: x, clientY: y });
	page.host.fire('pointerup', { clientX: x, clientY: y });
};
function drag(from: number, to: number): void {
	page.host.fire('pointerdown', { clientX: from, clientY: 300 });
	for (let i = 1; i <= 5; i++) {
		page.host.fire('pointermove', { clientX: from + ((to - from) * i) / 5, clientY: 300 });
		page.run(16);
	}
	page.host.fire('pointerup', { clientX: to, clientY: 300 });
}

describe('a mouse over it', () => {
	const move = (x: number, y: number, more: object = {}): void => {
		page.host.fire('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', buttons: 0, ...more });
	};
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	});
	afterEach(() => {
		vi.useRealTimers();
	});
	it('MA-497: once it slows over what a press goes to it is a pointer, and over the sky it is not', () => {
		const w = open();
		page.run(200);
		const { x, box } = spot(w, 'property');
		const y = (box.t + box.b) / 2;
		const over = () => page.host.classList.has('is-over');
		move(x, y);
		expect(over()).toBe(false);
		vi.advanceTimersByTime(60);
		expect(over()).toBe(true);
		move(3, 3);
		vi.advanceTimersByTime(60);
		expect(over()).toBe(false);
		// a finger has no pointer, and a hand that turns it is not asked
		move(x, y, { pointerType: 'touch' });
		move(x, y, { buttons: 1 });
		vi.advanceTimersByTime(60);
		expect(over()).toBe(false);
		// over the page's own marks the page says it
		move(x, y);
		vi.advanceTimersByTime(60);
		move(x, y, { target: new FakeNode('button') });
		expect(over()).toBe(false);
	});
	it('MA-497: near to an island the island itself goes nowhere, and its things do', () => {
		const w = open({ level: 1 });
		page.run(2500);
		const thing = spot(w, 'property-0');
		move(thing.x, (thing.box.t + thing.box.b) / 2);
		vi.advanceTimersByTime(60);
		expect(page.host.classList.has('is-over')).toBe(true);
		w.free();
		world = null;
		expect(page.host.classList.has('is-over')).toBe(false);
	});
});

describe('the 3D world opens', () => {
	it('MA-497: it draws its first frame at once, under the page’s own marks, and says it is there', async () => {
		const plates = new FakeNode('div');
		page.host.append(plates);
		const w = open({}, plates);
		expect(page.host.childNodes).toEqual([renderer.domElement, plates]);
		expect(renderer.domElement.attributes.get('aria-hidden')).toBe('true');
		expect(renderer.render).toHaveBeenCalledTimes(2);
		expect([w.front, w.level, w.thing, w.real]).toEqual(['property', 0, null, true]);
		const ready = vi.fn();
		w.on('ready', ready);
		await Promise.resolve();
		expect(ready).toHaveBeenCalledTimes(1);
		expect(w.drawn).toMatchObject({ triangles: 1200, calls: 34 });
	});
	it('MA-497: at rest nothing is drawn and nothing runs', async () => {
		const w = open();
		const said = heard(w);
		await Promise.resolve();
		page.run(200);
		expect(said).toEqual(['settle']);
		const { frames } = w.drawn;
		expect(page.waiting()).toBe(false);
		expect(page.run(2000)).toBe(0);
		expect(w.drawn.frames).toBe(frames);
	});
	it('MA-497: the islands arrive once, the ring coming round, and then it rests on the one it opened with', () => {
		const w = open({ arrive: true, front: 'pensions' });
		const said = heard(w);
		const from = spot(w, 'pensions').x;
		page.run(3000);
		expect(Math.abs(spot(w, 'pensions').x - from)).toBeGreaterThan(20);
		expect(w.front).toBe('pensions');
		expect(said).toEqual(['settle']);
		expect(page.waiting()).toBe(false);
	});
	it('MA-497: opened close to a thing it comes in from the ring, and is there at the end', () => {
		const w = open({ arrive: true, front: 'investments', level: 2, thing: 'investments-4' });
		const far = spot(w, 'investments-4').size;
		page.run(2500);
		expect(spot(w, 'investments-4').size).toBeGreaterThan(far * 2);
		expect([w.level, w.thing]).toEqual([2, 'investments-4']);
	});
	it('MA-497: a thing nobody has is no thing: it opens on the island', () => {
		const w = open({ front: 'cash', level: 2, thing: 'nothing' });
		expect([w.front, w.level, w.thing]).toEqual(['cash', 1, null]);
	});
	it('MA-497: when it cannot be built it leaves nothing behind', () => {
		const broken = { ...T, Fog: undefined } as unknown as Three;
		expect(() => makeWorld(broken, optionsOf({}), { before: null, lost })).toThrow();
		expect(page.host.childNodes).toHaveLength(0);
		expect(page.host.listening).toBe(0);
		expect(Renderer.made[0]?.dispose).toHaveBeenCalled();
	});
});

describe('it turns', () => {
	it('MA-497: one on, one back, and to any by name the short way; who is in front is said at once', () => {
		const w = open();
		const said = heard(w);
		w.go(1);
		expect([w.front, said]).toEqual(['pensions', ['front pensions']]);
		page.run(2000);
		w.go(-1);
		page.run(2000);
		w.go(-1);
		page.run(2000);
		expect(w.front).toBe('cash');
		w.go('investments', { ms: 300 });
		page.run(2000);
		expect(said).toEqual([
			'front pensions',
			'settle',
			'front property',
			'settle',
			'front cash',
			'settle',
			'front investments',
			'settle'
		]);
		expect(spot(w, 'investments').front).toBe(true);
	});
	it('MA-497: a swipe turns it and a throw lands on the next', () => {
		const w = open();
		const x = spot(w, 'property').x;
		page.host.fire('pointerdown', { clientX: 600, clientY: 300 });
		page.host.fire('pointermove', { clientX: 580, clientY: 300 });
		page.host.fire('pointermove', { clientX: 540, clientY: 300 });
		page.run(16);
		// it is under the finger, all but the few px that make a drag a drag
		expect(spot(w, 'property').x - x).toBeLessThan(-35);
		expect(spot(w, 'property').x - x).toBeGreaterThan(-75);
		page.host.fire('pointerup', { clientX: 540, clientY: 300 });
		page.run(2000);
		drag(600, 200);
		page.run(2000);
		expect(w.front).not.toBe('property');
		expect(page.waiting()).toBe(false);
	});
	it('MA-497: with Reduce Motion every move is there in the next frame', () => {
		const w = open({ calm: true, arrive: true });
		w.go('deposits');
		w.near('deposits');
		page.run(32);
		const there = spot(w, 'deposits');
		page.run(1000);
		expect(spot(w, 'deposits')).toEqual(there);
		expect(w.level).toBe(1);
	});
	it('MA-497: one or two do not go round, and none at all is no trouble', () => {
		const w = open({ isles: ISLES.slice(0, 2) });
		w.go(1);
		page.run(1500);
		expect(w.front).toBe('pensions');
		w.go(1);
		page.run(1500);
		expect(w.front).toBe('property');
		w.free();
		const none = open({ isles: [], stones: [] });
		none.go(1);
		none.near('cash');
		page.run(500);
		expect([none.front, none.level]).toEqual([null, 0]);
	});
});

describe('it comes near', () => {
	it('MA-497: to an island, to a thing, on to the next, and back out one level at a time', () => {
		const w = open();
		const said = heard(w);
		w.near('investments');
		expect(said).toEqual(['front investments', 'level 1']);
		page.run(2000);
		const order = w.order('investments');
		expect([...order].sort()).toEqual(ISLES[2]?.things.map((t) => t.id).sort());
		const [first = '', second = ''] = order;
		w.near({ kind: 'investments', record: first });
		page.run(2000);
		expect([w.level, w.thing]).toEqual([2, first]);
		expect(spot(w, first).seen).toBe(true);
		page.host.fire('keydown', { key: 'ArrowRight' });
		expect(w.thing).toBe(second);
		page.run(2000);
		// from the first back to the last: they go round
		w.near({ kind: 'investments', record: first });
		page.run(2000);
		w.go(-1);
		expect(w.thing).toBe(order.at(-1));
		page.run(2000);
		page.host.fire('keydown', { key: 'Escape' });
		expect([w.level, w.thing]).toEqual([1, null]);
		page.host.fire('keydown', { key: 'Escape' });
		expect(w.level).toBe(0);
		page.run(2000);
		const esc = page.host.fire('keydown', { key: 'Escape' });
		expect(esc.preventDefault).not.toHaveBeenCalled();
	});
	it('MA-497: a thing far along its island is flown to, not walked to past the others', () => {
		const w = open({ front: 'investments', level: 2, thing: 'investments-0' });
		const order = w.order('investments');
		const said = heard(w);
		const from = order.indexOf('investments-0');
		const to = order[(from + 4) % order.length] ?? '';
		w.near({ kind: 'investments', record: to });
		page.run(2500);
		expect(said).toEqual([`thing ${to}`, 'settle']);
		expect(Math.abs(spot(w, to).x - 500)).toBeLessThan(120);
		w.near({ kind: 'pensions', record: 'pensions-1' });
		page.run(2500);
		expect([w.front, w.thing]).toEqual(['pensions', 'pensions-1']);
		w.near({ kind: 'pensions', record: 'nobody' });
		expect([w.level, w.thing]).toEqual([1, null]);
		w.near({ kind: 'pensions', record: 'pensions-2' });
		w.go('cash');
		page.run(2500);
		expect([w.front, w.level, w.thing]).toEqual(['cash', 1, null]);
	});
});

describe('where things are and what a finger is on', () => {
	const picked = (w: RealWorld): Pick[] => {
		const all: Pick[] = [];
		w.on('pick', (p) => all.push(p));
		return all;
	};
	it('MA-497: the one in front is in the picture where the page leaves room', () => {
		const w = open({ pad: { top: 160, right: 300, bottom: 100, left: 0 } });
		const { x, y, box, low, seen, front } = spot(w, 'property');
		expect([seen, front]).toEqual([true, true]);
		expect(x).toBeGreaterThan(200);
		expect(x).toBeLessThan(500);
		expect(y).toBeGreaterThan(150);
		expect([box.t, box.b]).toEqual([y, low.y]);
		expect(low.y).toBeLessThan(560);
		expect(w.at('nobody')).toMatchObject({ seen: false, size: 0 });
	});
	it('MA-497: a press says which island, which debt or, close to, which record', () => {
		const w = open();
		const said = picked(w);
		const land = spot(w, 'property');
		tap(land.x, (land.y + land.low.y) / 2);
		expect(said.at(-1)?.kind).toBe('property');
		const owed = spot(w, 'mortgage');
		tap(owed.x, (owed.y + owed.low.y) / 2);
		expect(said.at(-1)).toEqual({ kind: 'property', record: null, stone: 'mortgage' });
		const card = spot(w, 'card');
		// a thumb is wider than so small a debt
		tap(card.x + 12, card.low.y + 6);
		expect(said.at(-1)).toEqual({ kind: null, record: null, stone: 'card' });
		w.near('pensions');
		page.run(2000);
		const tower = spot(w, 'pensions-0');
		tap(tower.x, (tower.y + tower.low.y) / 2);
		expect(said.at(-1)).toEqual({ kind: 'pensions', record: 'pensions-0', stone: null });
		const before = said.length;
		tap(3, 3);
		expect(said).toHaveLength(before);
	});
	it('MA-503: the place of a thing is its highest point, so that its plate’s pole ends on it', () => {
		const w = open();
		w.near('pensions');
		page.run(2000);
		const { x, box, low } = spot(w, 'pensions-0');
		// a rocking chair's back leans out to the left of its middle
		expect(low.x - x).toBeGreaterThan((box.b - box.t) * 0.1);
		expect(box.b).toBeGreaterThan(low.y);
	});
	it('MA-497: one behind another is not seen, and has no plate to stand on it', () => {
		const w = open();
		const all = ISLES.map((k) => spot(w, k.id));
		expect(all[0]?.seen).toBe(true);
		expect(all.filter((s) => s.front)).toHaveLength(1);
	});
	it('MA-497: the sun’s way is where the picture draws it', () => {
		const w = open({ pad: { left: 100 } });
		expect(w.arc(0).x).toBe(134);
		expect(w.arc(1).x).toBe(966);
	});
});

describe('it is told', () => {
	it('MA-497: a member’s part, a filter, a month and the page’s room, and it comes to each', () => {
		const w = open();
		const whole = spot(w, 'property').size;
		w.part({ property: 0.25 });
		page.run(900);
		expect(spot(w, 'property').size / whole).toBeCloseTo(0.5, 1);
		expect(spot(w, 'cash').size).toBeLessThan(1);
		w.part(null);
		page.run(900);
		expect(spot(w, 'property').size).toBeCloseTo(whole, 3);
		const owed = spot(w, 'mortgage').size;
		w.month({ at: 0.5, stones: { mortgage: 0.075 }, lift: { property: 1 } });
		page.run(900);
		expect(spot(w, 'mortgage').size / owed).toBeCloseTo(0.5, 1);
		w.month({ at: 1, stones: { mortgage: 0, card: 0 } });
		page.run(1500);
		expect(spot(w, 'mortgage').seen).toBe(false);
		w.month({ at: 0, stones: { mortgage: 0.3 } });
		page.run(1500);
		expect(spot(w, 'mortgage').size).toBeCloseTo(owed, 0);
		const x = spot(w, 'property').x;
		w.pad({ right: 300 }, 420);
		page.run(900);
		expect(spot(w, 'property').x).toBeLessThan(x - 60);
		w.light((id) => id === 'property-0');
		page.run(900);
		w.light(null);
		page.run(900);
		expect(page.waiting()).toBe(false);
	});
	it('MA-497: hidden or by night it is built again in the same place, and nothing it held is left', () => {
		const w = open({ front: 'deposits' });
		w.light((id) => id === 'deposits-0');
		page.run(500);
		// near and far things differ by a hair in the picture, whatever they are worth
		const between = (): number => {
			const sizes = ISLES.map((_, i) => spot(w, `deposits-${String(i)}`).size);
			return Math.max(...sizes) / Math.min(...sizes);
		};
		expect(between()).toBeGreaterThan(1.5);
		w.hide(true);
		expect(w.front).toBe('deposits');
		expect(between()).toBeLessThan(1.15);
		w.hide(true);
		w.night(true);
		w.night(true);
		page.run(500);
		expect(w.front).toBe('deposits');
		expect(lost).not.toHaveBeenCalled();
	});
	it('MA-497: the shadows are drawn again only when something that throws one has moved', () => {
		const w = open();
		page.run(500);
		w.light((id) => id === 'property-0');
		page.run(64);
		expect(renderer.shadowMap.needsUpdate).toBe(false);
		w.go(1);
		page.run(64);
		expect(renderer.shadowMap.needsUpdate).toBe(true);
	});
	it('MA-497: a new size is drawn at once, as sharp as the screen up to two pixels a px', () => {
		vi.stubGlobal('devicePixelRatio', 3);
		const w = open();
		page.run(500);
		const { frames } = w.drawn;
		w.fit();
		expect(w.drawn.frames).toBe(frames);
		page.host.clientWidth = 390;
		w.fit();
		expect(w.drawn.frames).toBe(frames + 1);
		expect(renderer.setSize).toHaveBeenLastCalledWith(390, 640, false);
		expect(renderer.ratio).toBe(2);
	});
});

describe('it stops', () => {
	it('MA-497: out of sight or in a hidden tab nothing is drawn, and it goes on when it is seen', () => {
		const w = open();
		page.run(500);
		w.go(1);
		page.see(false);
		page.run(16);
		const { frames } = w.drawn;
		page.run(500);
		expect(w.drawn.frames).toBe(frames);
		page.see(true);
		page.run(500);
		expect(w.drawn.frames).toBeGreaterThan(frames);
		tab.hidden = true;
		w.go(1);
		expect(page.run(300)).toBeLessThanOrEqual(1);
		tab.hidden = false;
		for (const f of tab.heard) f();
		page.run(2000);
		expect(spot(w, w.front ?? '').front).toBe(true);
	});
	it('MA-497: when the graphics are lost, or a frame cannot be drawn, it says so', () => {
		const w = open();
		const e = renderer.domElement.fire('webglcontextlost');
		expect(e.preventDefault).toHaveBeenCalled();
		expect(lost).toHaveBeenCalledTimes(1);
		renderer.gone = true;
		w.free();
		expect(renderer.forceContextLoss).not.toHaveBeenCalled();
		const other = open();
		renderer.render.mockImplementation(() => {
			throw new Error('no memory');
		});
		other.go(1);
		page.run(32);
		expect(lost).toHaveBeenCalledTimes(2);
	});
	it('MA-497: freed, it gives everything back and never speaks again', async () => {
		const w = open();
		const said = heard(w);
		w.go(1);
		said.length = 0;
		w.free();
		await Promise.resolve();
		page.run(500);
		expect(said).toEqual([]);
		expect(page.host.childNodes).toHaveLength(0);
		expect(page.host.listening).toBe(0);
		expect(page.watching()).toBe(false);
		expect(tab.heard.size).toBe(0);
		expect(renderer.dispose).toHaveBeenCalled();
		expect(renderer.forceContextLoss).toHaveBeenCalled();
		expect(w.real).toBe(false);
	});
});

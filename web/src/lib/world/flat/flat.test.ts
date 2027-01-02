import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pick, World, WorldIsle, WorldOptions, WorldStone } from '../types.ts';
import { drawnWorld } from './flat.ts';
import { speed } from './finger.ts';
import { face } from './ground.ts';
import { type FakePage, fakePage, FakeNode } from './testing.ts';

const things = (word: string, n: number) =>
	Array.from({ length: n }, (_, i) => ({ id: `${word}${String(i)}`, part: 1 / (i + 1), up: 0.1, pays: '2028-04-09' }));
const ISLES: WorldIsle[] = [
	{ id: 'property', tone: 'c1', label: 'Property', part: 1, things: things('home', 3) },
	{ id: 'pensions', tone: 'c2', label: 'Pensions', part: 0.5, things: things('pension', 2) },
	{ id: 'investments', tone: 'c3', label: 'Investments', part: 0.4, things: things('tree', 12) },
	{ id: 'deposits', tone: 'c4', label: 'Deposits', part: 0.3, things: things('jar', 6) },
	{ id: 'cash', tone: 'c5', label: 'Cash', part: 0.1, things: things('boat', 1) }
];
const STONES: WorldStone[] = [
	{ id: 'mortgage', part: 0.4, on: 'property', links: 5 },
	{ id: 'top-up', part: 0.05, on: 'property' },
	{ id: 'card', part: 0.02 }
];

let page: FakePage;
let world: World | null = null;
beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	page = fakePage(1000, 640);
});
afterEach(() => {
	world?.free();
	world = null;
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function open(over: Partial<WorldOptions> = {}): World {
	const host = page.host as unknown as HTMLElement;
	world = drawnWorld({ host, isles: ISLES, stones: STONES, night: false, calm: true, hidden: false, ...over });
	return world;
}
const spot = (w: World, id: string) => {
	const s = w.at(id);
	if (!s) throw new Error(`${id} is nowhere`);
	return s;
};
/** Everything a world says, in order. */
function heard(w: World): string[] {
	const said: string[] = [];
	w.on('front', (k) => said.push(`front ${k}`));
	w.on('level', (l) => said.push(`level ${String(l)}`));
	w.on('thing', (t) => said.push(`thing ${t}`));
	w.on('settle', () => said.push('settle'));
	return said;
}
const drag = (from: number, to: number, y = 300, steps = 4, ms = 16): void => {
	page.host.fire('pointerdown', { clientX: from, clientY: y });
	for (let i = 1; i <= steps; i++) {
		page.host.fire('pointermove', { clientX: from + ((to - from) * i) / steps, clientY: y });
		page.run(ms);
	}
	page.host.fire('pointerup', { clientX: to, clientY: y });
};
/** All that a tap sends. */
const tap = (at: Record<string, unknown>): void => {
	for (const event of ['pointerdown', 'pointerup', 'click']) page.host.fire(event, at);
};

describe('the drawn world opens', () => {
	it('MA-497: it is there at once with the first island in front, says so once, and then nothing runs', () => {
		const w = open();
		expect([w.front, w.level, w.thing, w.real]).toEqual(['property', 0, null, false]);
		expect(page.host.childNodes).toHaveLength(1);
		const ready = vi.fn();
		w.on('ready', ready);
		vi.runAllTimers();
		expect(ready).toHaveBeenCalledTimes(1);
		const late = vi.fn();
		w.on('ready', late);
		expect(late).toHaveBeenCalledTimes(1);
		expect(ready).toHaveBeenCalledTimes(1);
		page.run(200);
		expect(page.waiting()).toBe(false);
	});

	it('MA-497: the islands rise into the ring, and it settles', () => {
		const w = open({ calm: false });
		const said = heard(w);
		const early = spot(w, 'property').low.y;
		page.run(3000);
		expect(spot(w, 'property').low.y).toBeLessThan(early);
		expect(said.filter((s) => s === 'settle')).toHaveLength(1);
		expect(page.waiting()).toBe(false);
	});

	it('MA-497: it opens near an island, or on one thing of it', () => {
		const near = open({ front: 'deposits', level: 1 });
		expect([near.front, near.level]).toEqual(['deposits', 1]);
		near.free();
		const one = open({ front: 'deposits', level: 2, thing: 'jar3' });
		expect([one.front, one.level, one.thing]).toEqual(['deposits', 2, 'jar3']);
	});

	it('MA-497: a household with nothing, with one kind and with two all answer', () => {
		const none = open({ isles: [], stones: [] });
		none.go(1);
		none.go('cash');
		none.near('cash');
		none.month({ at: 1, stones: {} });
		none.part({ cash: 0.5 });
		expect([none.front, none.at('cash')]).toEqual([null, null]);
		expect(none.order('cash')).toEqual([]);
		none.free();
		const one = open({ isles: ISLES.slice(0, 1) });
		one.go(1);
		expect(one.front).toBe('property');
		one.free();
		const two = open({ isles: ISLES.slice(0, 2) });
		two.go(1);
		expect(two.front).toBe('pensions');
		two.go(1);
		expect(two.front).toBe('property');
	});

	it('MA-497: every drawing a record can wear is there: a home of each form, one being built, deposits of many years', () => {
		const homes = things('home', 6).map((t, i) => ({ ...t, built: i !== 4 }));
		const jars = things('jar', 9).map((t, i) => ({
			...t,
			pays: `${String(2027 + i)}-04-09`,
			gone: 0.4,
			locked: i === 2
		}));
		const w = open({
			isles: ISLES.map((k) => ({ ...k, things: k.id === 'property' ? homes : k.id === 'deposits' ? jars : k.things }))
		});
		for (const [kind, list] of [
			['property', homes],
			['deposits', jars]
		] as const) {
			w.near(kind);
			page.run(16);
			for (const { id } of list) expect(spot(w, id).seen).toBe(true);
		}
		const all = [...homes, ...jars, ...things('pension', 2), ...things('tree', 12), ...things('boat', 1)];
		expect(page.host.all('wf-thing')).toHaveLength(all.length);
		expect(page.host.all('wf-thing').every((n) => n.childNodes.length > 0)).toBe(true);
	});

	it('MA-497 R2-f403: a deposit flies its flag by the day of the document, not by this device’s', () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: new Date('2026-12-05T12:00:00Z') });
		const kvp = { id: 'kvp', what: 'kvp' as const, part: 1, pays: '2026-12-20' };
		const isles: WorldIsle[] = [{ id: 'deposits', tone: 'c5', label: 'Deposits', part: 1, things: [kvp] }];
		const high = (today?: string) => {
			const w = open({ isles, stones: [], ...(today === undefined ? {} : { today }) });
			w.near('deposits');
			const { box } = spot(w, 'kvp');
			w.free();
			return box.b - box.t;
		};
		expect(high('2026-12-02')).toBeGreaterThan(high('2026-10-02') * 1.05);
		// a document with no day of its own goes by today in London
		expect(high()).toBe(high('2026-12-02'));
	});

	it('MA-497: before it has a size it waits, and it draws once it is given one', () => {
		page.host.clientWidth = 0;
		const w = open();
		page.run(50);
		page.host.clientWidth = 800;
		w.fit();
		page.run(50);
		expect(spot(w, 'property').x).toBeCloseTo(400, 0);
	});
});

describe('the drawn world turns', () => {
	it('MA-497: one on, one back, round the end and to a kind, saying each once', () => {
		const w = open();
		const said = heard(w);
		w.go(1);
		w.go(-1);
		w.go(-1);
		w.go('investments');
		expect(said).toEqual(['front pensions', 'front property', 'front cash', 'front investments']);
		expect(w.front).toBe('investments');
	});

	it('MA-497: under Reduce Motion it is there at once; otherwise it takes its time, and who is in front is told first', () => {
		const calm = open();
		calm.go(1);
		page.run(16);
		expect(spot(calm, 'pensions').x).toBeCloseTo(500, 0);
		calm.free();
		const w = open({ calm: false, arrive: false });
		page.run(100);
		w.go(1);
		expect(w.front).toBe('pensions');
		page.run(64);
		expect(spot(w, 'pensions').x).toBeGreaterThan(510);
		page.run(3000);
		expect(spot(w, 'pensions').x).toBeCloseTo(500, 0);
		expect(page.waiting()).toBe(false);
	});

	it('MA-497: out of sight it stops, and goes on when it is seen again', () => {
		const w = open({ calm: false, arrive: false });
		page.run(100);
		page.see(false);
		w.go(1);
		expect(page.run(200)).toBe(0);
		page.see(true);
		expect(page.run(200)).toBeGreaterThan(5);
	});
});

describe('the drawn world goes near', () => {
	it('MA-497: an island, a thing of it, the next thing, and back out, saying each level once', () => {
		const w = open();
		const said = heard(w);
		w.near('investments');
		const order = w.order('investments');
		expect([...order].sort()).toEqual((ISLES[2]?.things ?? []).map((t) => t.id).sort());
		w.near({ kind: 'investments', record: order[0] ?? '' });
		w.go(1);
		expect(w.thing).toBe(order[1]);
		w.go(-1);
		w.go(-1);
		expect(w.thing).toBe(order[order.length - 1]);
		w.near('investments');
		expect([w.level, w.thing]).toEqual([1, null]);
		w.near(null);
		expect(said).toEqual([
			'front investments', 'level 1', `thing ${order[0] ?? ''}`, 'level 2', `thing ${order[1] ?? ''}`,
			`thing ${order[0] ?? ''}`, `thing ${order[order.length - 1] ?? ''}`, 'level 1', 'level 0'
		]); // prettier-ignore
	});

	it('MA-497: straight to a thing on another island keeps that thing, moving or not', () => {
		for (const calm of [true, false]) {
			const w = open({ calm });
			w.near({ kind: 'property', record: 'home1' });
			w.near({ kind: 'deposits', record: 'jar2' });
			page.run(3000);
			expect([w.front, w.level, w.thing]).toEqual(['deposits', 2, 'jar2']);
			const s = spot(w, 'jar2');
			expect(s.seen).toBe(true);
			expect(Math.abs(s.x - 500)).toBeLessThan(60);
			w.free();
		}
	});

	it('MA-497: a record that is not there is an island gone near to, and a kind that is not there is nothing', () => {
		const w = open({ isles: ISLES.slice(0, 3) });
		w.near({ kind: 'property', record: 'nobody' });
		expect([w.level, w.thing]).toEqual([1, null]);
		w.near('cash');
		w.go('cash');
		expect(w.front).toBe('property');
	});

	it('MA-497: a turn to another island from a thing leaves the thing', () => {
		const w = open();
		w.near({ kind: 'property', record: 'home0' });
		w.go('cash');
		expect([w.front, w.level, w.thing]).toEqual(['cash', 1, null]);
	});
});

describe('the places the drawn world gives', () => {
	it('MA-497: an island in front is seen, and a thing only once it is near', () => {
		const w = open();
		expect(spot(w, 'property')).toMatchObject({ seen: true, front: true });
		expect(spot(w, 'pensions').front).toBe(false);
		expect(spot(w, 'home0').seen).toBe(false);
		w.near('property');
		page.run(16);
		const s = spot(w, 'home0');
		expect(s.seen).toBe(true);
		expect(s.box.l).toBeLessThan(s.box.r);
		expect(s.box.t).toBeLessThan(s.box.b);
		expect(s.low.y).toBeGreaterThan(s.y);
		expect(w.at('nobody')).toBeNull();
	});

	it('MA-497: a stone that hangs and one that lies have theirs, below the island', () => {
		const w = open();
		for (const id of ['mortgage', 'card']) expect(spot(w, id).y).toBeGreaterThan(spot(w, 'home0').low.y);
		expect(spot(w, 'mortgage').size).toBeGreaterThan(spot(w, 'top-up').size);
	});

	it('MA-497: room taken by a card moves the picture out from under it', () => {
		const w = open();
		w.pad({ right: 400 });
		page.run(16);
		expect(spot(w, 'property').x).toBeCloseTo(300, 0);
		w.pad({ right: 0, bottom: 5000 }, 0);
		page.run(16);
		expect(Number.isFinite(spot(w, 'property').y)).toBe(true);
		const [a, b] = [w.arc(0), w.arc(1)];
		expect(a.x).toBeLessThan(b.x);
		expect(w.arc(-3)).toEqual(a);
	});

	it('MA-497: the page may be made larger or smaller at any level', () => {
		const w = open();
		w.near({ kind: 'property', record: 'home0' });
		page.host.clientWidth = 390;
		w.fit();
		page.run(16);
		const { box } = spot(w, 'home0');
		expect(Math.abs((box.l + box.r) / 2 - 195)).toBeLessThan(40);
		w.fit();
		expect(w.thing).toBe('home0');
	});
});

describe('the figures in the drawn world', () => {
	it('MA-497: a month shrinks a stone by its area, drops one repaid, and gives both back', () => {
		const w = open();
		page.run(16);
		const full = spot(w, 'mortgage').size;
		w.month({ at: 0.5, stones: { mortgage: 0.1, card: 0, nobody: 1 }, lift: { property: 0.5 } });
		page.run(16);
		expect(spot(w, 'mortgage').size / full).toBeCloseTo(0.5, 2);
		expect(spot(w, 'card').seen).toBe(false);
		w.month({ at: 0, stones: { mortgage: 0.4, card: 0.02 }, lift: { property: 0 } }, 0);
		page.run(16);
		expect(spot(w, 'mortgage').size).toBeCloseTo(full, 3);
		expect(spot(w, 'card').seen).toBe(true);
	});

	it("MA-497: a member's part of an island is its area, and none of it is not seen", () => {
		const w = open();
		page.run(16);
		const full = spot(w, 'property').size;
		w.part({ property: 0.25 });
		page.run(16);
		expect(spot(w, 'property').size / full).toBeCloseTo(0.5, 2);
		expect(spot(w, 'pensions').seen).toBe(false);
		w.part(null);
		page.run(16);
		expect(spot(w, 'property').size).toBeCloseTo(full, 3);
	});

	it('MA-497: what is not lit goes quiet, is not named and is passed over', () => {
		const w = open();
		w.near('investments');
		w.light((id) => id === 'tree1' || id === 'tree4');
		page.run(16);
		expect(spot(w, 'tree1').seen).toBe(true);
		expect(spot(w, 'tree2').seen).toBe(false);
		expect(page.host.all('wf-out').length).toBeGreaterThan(0);
		w.near({ kind: 'investments', record: 'tree1' });
		w.go(1);
		expect(w.thing).toBe('tree4');
		w.light(null);
		expect(page.host.all('wf-out')).toHaveLength(0);
	});

	it('MA-497: hidden, every island, thing and stone is as large as the rest, and a month or a part says nothing of them', () => {
		const w = open({ hidden: true });
		const sizesNow = (): number[] =>
			ISLES.map(({ id }) => {
				w.go(id);
				page.run(16);
				// as an area: each kind's rock has its own shape
				return Math.round(spot(w, id).size ** 2 * face(id) * 1e-7);
			});
		expect(new Set(sizesNow()).size).toBe(1);
		w.part({ property: 0.9, pensions: 0.1, investments: 0.2, deposits: 0.3, cash: 0.4 });
		expect(new Set(sizesNow()).size).toBe(1);
		w.part(null);
		w.go('property');
		page.run(16);
		const before = spot(w, 'mortgage').size;
		w.month({ at: 0.5, stones: { mortgage: 0.1, 'top-up': 0.01 } });
		page.run(16);
		expect(spot(w, 'mortgage').size).toBeCloseTo(before, 3);
		expect(spot(w, 'top-up').size).toBeCloseTo(before, 0);
	});

	it('MA-497: shown again after a month went by hidden, the sizes are the true ones and the place is kept', () => {
		const w = open();
		page.run(16);
		const full = spot(w, 'mortgage').size;
		w.near({ kind: 'property', record: 'home1' });
		w.hide(true);
		w.hide(true);
		w.month({ at: 0.5, stones: { mortgage: 0.1 } });
		w.hide(false);
		expect([w.level, w.thing]).toEqual([2, 'home1']);
		w.near(null);
		page.run(16);
		expect(spot(w, 'mortgage').size / full).toBeCloseTo(0.5, 2);
	});

	it('MA-503: each thing is drawn in its own colours, by day and by night, and the one stepped out with it', () => {
		const w = open();
		w.near({ kind: 'property', record: 'home1' });
		const inks = (): string[] =>
			page.host
				.all('wf-thing')
				.map((n) =>
					JSON.stringify(n.childNodes, (key, v: unknown) =>
						key === 'parent' ? undefined : v instanceof Map ? [...(v as Map<string, string>)] : v
					)
				);
		const day = inks();
		expect(day.every((said) => said.includes('var(--keep), var(--quiet)'))).toBe(true);
		w.night(true);
		const night = inks();
		expect(night).toHaveLength(day.length);
		night.forEach((said, i) => {
			expect(said).not.toBe(day[i]);
		});
		const [ahead] = page.host.all('wf-on');
		expect(ahead?.childNodes.length).toBeGreaterThan(0);
		w.night(false);
		expect(inks()).toEqual(day);
	});

	it('MA-503: a place is the highest point of a thing, its box still round its middle, and a press is on the box', () => {
		const chair = { id: 'chair', part: 1, what: 'workplace_pension' as const };
		const w = open({ isles: [{ id: 'pensions', tone: 'c2', label: 'Pensions', part: 1, things: [chair] }] });
		w.near('pensions');
		page.run(16);
		const s = spot(w, 'chair');
		const middle = (s.box.l + s.box.r) / 2;
		expect(Math.abs(s.x - middle)).toBeGreaterThan(s.size * 0.3);
		expect(s.low.x).toBeCloseTo(middle, 6);
		const pick = vi.fn();
		w.on('pick', pick);
		const edge = { clientX: middle + (middle - s.x) * 1.4, clientY: (s.box.t + s.box.b) / 2 };
		tap(edge);
		expect(pick).toHaveBeenCalledWith({ kind: 'pensions', record: 'chair', stone: null });
	});

	it('MA-497: night and day change the sky and nothing of where things are', () => {
		const w = open();
		page.run(16);
		const at = spot(w, 'property');
		w.night(true);
		w.night(true);
		page.run(16);
		expect(page.host.all('wf-night')).toHaveLength(1);
		expect(spot(w, 'property')).toEqual(at);
		w.night(false);
		expect(page.host.all('wf-night')).toHaveLength(0);
	});
});

describe('the hand on the drawn world', () => {
	it('MA-497: a drag to the left brings the next island, one to the right the one before', () => {
		const w = open({ calm: false, arrive: false });
		page.run(100);
		drag(700, 380, 300, 12, 48);
		page.run(3000);
		expect(w.front).toBe('pensions');
		drag(300, 620, 300, 12, 48);
		page.run(3000);
		expect(w.front).toBe('property');
	});

	it('MA-497: a short quick flick goes one on; a finger that stops first does not throw', () => {
		const w = open({ calm: false, arrive: false });
		page.run(100);
		drag(600, 540, 300, 3);
		page.run(3000);
		expect(w.front).toBe('pensions');
		expect(speed([{ t: 0, x: 0 }, { t: 100, x: 50 }], 110)).toBe(500); // prettier-ignore
		expect(speed([{ t: 0, x: 0 }, { t: 100, x: 50 }], 300)).toBe(0); // prettier-ignore
		expect(speed([], 10)).toBe(0);
	});

	it('MA-497: of one or two islands the ring gives a little past its end and comes back', () => {
		const w = open({ calm: false, arrive: false, isles: ISLES.slice(0, 2) });
		page.run(100);
		drag(300, 700);
		page.run(3000);
		expect(w.front).toBe('property');
		expect(spot(w, 'property').x).toBeCloseTo(500, 0);
	});

	it('MA-497: on a thing a long drag goes to the next, and a short slow one comes back', () => {
		const w = open();
		w.near({ kind: 'property', record: 'home0' });
		const order = w.order('property');
		const next = order[(order.indexOf('home0') + 1) % order.length];
		drag(700, 300);
		expect(w.thing).toBe(next);
		drag(500, 480, 300, 2, 200);
		expect(w.thing).toBe(next);
	});

	it('MA-497: a press picks the stone, the island or the thing under it, and the sky picks nothing', () => {
		const w = open();
		page.run(16);
		const picks: Pick[] = [];
		w.on('pick', (p) => picks.push(p));
		const press = (id: string): void => {
			const s = spot(w, id);
			tap({ clientX: s.x, clientY: (s.box.t + s.box.b) / 2 });
		};
		press('mortgage');
		press('card');
		press('property');
		tap({ clientX: 5, clientY: 5 });
		w.near('investments');
		page.run(16);
		press('tree0');
		expect(picks).toEqual([
			{ kind: 'property', record: null, stone: 'mortgage' },
			{ kind: null, record: null, stone: 'card' },
			{ kind: 'property', record: null, stone: null },
			{ kind: 'investments', record: 'tree0', stone: null }
		]);
	});

	it('MA-497: a drag that began on a button does not press it, and a press on it is its own', () => {
		const w = open();
		const pick = vi.fn();
		w.on('pick', pick);
		const button = new FakeNode('button');
		const s = spot(w, 'property');
		tap({ target: button, clientX: s.x, clientY: s.y + 30 });
		expect(pick).not.toHaveBeenCalled();
		drag(700, 400);
		expect(page.host.fire('click').preventDefault).toHaveBeenCalled();
		vi.advanceTimersByTime(60);
		expect(page.host.fire('click').preventDefault).not.toHaveBeenCalled();
	});

	it('MA-504 QA-h1: a tap is one press, and only its click says it, for what opens under the finger would get that', () => {
		const w = open();
		page.run(16);
		const pick = vi.fn();
		w.on('pick', pick);
		const s = spot(w, 'property');
		const at = { clientX: s.x, clientY: (s.box.t + s.box.b) / 2 };
		const lift = (): void => {
			page.host.fire('pointerdown', at);
			page.host.fire('pointerup', at);
		};
		lift();
		expect(pick).not.toHaveBeenCalled();
		page.host.fire('click', at);
		page.host.fire('click', at);
		expect(pick).toHaveBeenCalledTimes(1);
		// Safari gave the tap to the button beside it: that one acts, and the picture does not too
		lift();
		page.host.fire('click', { ...at, target: new FakeNode('button') });
		// a tap with no click is none, and the next finger does not say it
		lift();
		page.host.fire('pointerdown', { target: new FakeNode('button') });
		page.host.fire('click', at);
		expect(pick).toHaveBeenCalledTimes(1);
	});

	it('MA-497: a slider on it keeps its own hand, a second finger is not heard, and up and down is the page', () => {
		const w = open();
		page.host.fire('pointerdown', { target: new FakeNode('input'), clientX: 700 });
		page.host.fire('pointermove', { clientX: 100 });
		page.host.fire('pointerup', { clientX: 100 });
		page.host.fire('pointerdown', { clientX: 700 });
		page.host.fire('pointermove', { clientX: 100, pointerId: 2 });
		page.host.fire('pointerup', { clientX: 100, pointerId: 2 });
		page.host.fire('pointermove', { clientX: 690, clientY: 300 });
		page.host.fire('pointercancel', { clientX: 690, clientY: 300 });
		expect(w.front).toBe('property');
	});

	it('MA-497 R2-f203: a mouse let go outside the picture turns nothing when it comes back', () => {
		const w = open();
		const picked = vi.fn();
		w.on('pick', picked);
		page.run(100);
		const said = heard(w);
		const mouse = { pointerType: 'mouse', clientY: 300 };
		const { x } = spot(w, 'property');
		page.host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 997 });
		for (const clientX of [900, 300]) page.host.fire('pointermove', { ...mouse, buttons: 0, clientX });
		page.host.fire('pointerup', { ...mouse, buttons: 0, clientX: 300 });
		page.host.fire('click', { ...mouse, clientX: 300 });
		page.run(1000);
		expect([spot(w, 'property').x, said, picked.mock.calls.length]).toEqual([x, [], 0]);
		// one that was turning it already puts it down where it had it, and does not throw it
		page.host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 500 });
		for (const clientX of [480, 460]) page.host.fire('pointermove', { ...mouse, buttons: 1, clientX });
		expect(page.host.style.cursor).toBe('grabbing');
		page.host.fire('pointermove', { ...mouse, buttons: 0, clientX: 20 });
		expect(page.host.style.cursor).not.toBe('grabbing');
		page.run(1000);
		expect([w.front, spot(w, 'property').x]).toEqual(['property', x]);
	});

	it('MA-497: a mouse sees where a press would do something, and leans the picture unless it is calm', () => {
		const w = open({ calm: false, arrive: false });
		page.run(200);
		const s = spot(w, 'property');
		const mouse = { pointerType: 'mouse', clientX: s.x, clientY: (s.box.t + s.box.b) / 2 };
		page.host.fire('pointermove', mouse);
		expect(page.host.style.cursor).toBe('pointer');
		page.host.fire('pointermove', { ...mouse, clientX: 990, clientY: 4 });
		expect(page.host.style.cursor).toBe('grab');
		expect(page.waiting()).toBe(true);
		page.host.fire('pointerleave');
		page.host.fire('pointerleave');
		page.run(3000);
		expect(page.waiting()).toBe(false);
	});

	it("MA-497: the arrow keys turn, Escape goes out a step at a time, and at the ring it is the page's", () => {
		const w = open();
		page.host.fire('keydown', { key: 'ArrowRight' });
		expect(w.front).toBe('pensions');
		page.host.fire('keydown', { key: 'ArrowLeft' });
		page.host.fire('keydown', { key: 'ArrowLeft', metaKey: true });
		page.host.fire('keydown', { key: 'a' });
		expect(w.front).toBe('property');
		w.near({ kind: 'property', record: 'home0' });
		page.host.fire('keydown', { key: 'Escape' });
		expect(w.level).toBe(1);
		page.host.fire('keydown', { key: 'Escape' });
		expect(w.level).toBe(0);
		expect(page.host.fire('keydown', { key: 'Escape' }).preventDefault).not.toHaveBeenCalled();
	});

	it('MA-497: one push of a trackpad goes one on, and a scroll down is left to the page', () => {
		const w = open();
		const down = page.host.fire('wheel', { deltaX: 3, deltaY: 60 });
		expect(down.preventDefault).not.toHaveBeenCalled();
		for (let i = 0; i < 10; i++) page.host.fire('wheel', { deltaX: 30, deltaY: 0 });
		expect(w.front).toBe('pensions');
		page.run(1000);
		for (let i = 0; i < 3; i++) page.host.fire('wheel', { deltaX: -30, deltaY: 0 });
		expect(w.front).toBe('property');
	});
});

describe('the drawn world is let go', () => {
	it('MA-497: it leaves nothing behind: no node, no listener, no frame, no timer, and it says no more', () => {
		const w = open({ calm: false });
		const said = heard(w);
		const ready = vi.fn();
		w.on('ready', ready);
		w.go(1);
		drag(600, 300);
		expect(page.host.listening).toBeGreaterThan(0);
		w.free();
		const before = said.length;
		expect(page.host.childNodes).toHaveLength(0);
		expect(page.host.listening).toBe(0);
		expect(page.waiting()).toBe(false);
		expect(page.watching()).toBe(false);
		expect(page.host.style.cursor).toBe('');
		vi.runAllTimers();
		w.go(1);
		w.fit();
		page.run(200);
		expect(ready).not.toHaveBeenCalled();
		expect(said).toHaveLength(before);
		expect(page.waiting()).toBe(false);
	});

	it('MA-497: a listener may let it go in the middle of a frame', () => {
		const w = open();
		w.on('frame', () => {
			w.free();
		});
		page.run(50);
		expect(page.waiting()).toBe(false);
		expect(page.host.childNodes).toHaveLength(0);
	});
});

/* What the home being paid for does (MA-504), asked of both pictures alike: flat or in 3D they must behave as one. */
import * as three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeNode } from '../flat/testing.ts';
import type { Three } from '../types.ts';
import { flatHouse } from './flat.ts';
import { keepHouse, type Keeper, type Painter } from './keeper.ts';
import { MS } from './plan.ts';
import { solidHouse } from './scene.ts';
import { FakeRenderer, gripOf, houseData, housePage, LOANS, PARTS, type HousePage } from './testing.ts';
import type { House, HouseOptions, Spot } from './types.ts';

const T = { ...three, WebGLRenderer: FakeRenderer } as unknown as Three;
type Make = (o: HouseOptions) => Painter;
const flat: Make = (o) => flatHouse(o);
const solid: Make = ({ host, night }) => solidHouse(T, { host, night, before: null, fade: false, lost: vi.fn() });

let page: HousePage;
let house: House;
let keeper: Keeper;
beforeEach(() => {
	page = housePage();
});
afterEach(() => {
	house.free();
	vi.unstubAllGlobals();
});
function open(make: Make | null, over: Partial<HouseOptions> = {}): HouseOptions {
	const o = page.options(over);
	keeper = keepHouse(o);
	({ house } = keeper);
	if (make) keeper.stand(() => make(o));
	return o;
}
function said(): string[] {
	const all: string[] = [];
	house.on('press', (name) => all.push(`press ${name}`));
	house.on('month', (m) => all.push(`month ${String(m)}`));
	return all;
}
/** A tap as a browser sends it: the finger down, up, and the click that follows. */
const tap = ({ x, y }: Pick<Spot, 'x' | 'y'>, more: object = {}, on: FakeNode = page.host): void => {
	for (const event of ['pointerdown', 'pointerup', 'click']) on.fire(event, { clientX: x, clientY: y, ...more });
};
function drag(dx: number, dy = 0): void {
	page.host.fire('pointerdown', { clientX: 200, clientY: 300 });
	for (let i = 1; i <= 6; i++)
		page.host.fire('pointermove', { clientX: 200 + (dx * i) / 6, clientY: 300 + (dy * i) / 6 });
	for (const event of ['pointerup', 'click']) page.host.fire(event, { clientX: 200 + dx, clientY: 300 + dy });
}
/** Where the handle is, by its own style: the middle of it is the cloth's edge. */
const edge = (): number => Number(/,([-\d.]+)px/.exec(String(gripOf(page.host).style.transform))?.[1]) + 26;

describe.each([
	['flat', flat, false],
	['3D', solid, true]
] as const)('the house, %s', (_, make, real) => {
	it('MA-504: it says it is ready once, and at once to who asks later', () => {
		open(null);
		const ready = vi.fn();
		house.on('ready', ready);
		expect([house.real, ready.mock.calls.length]).toEqual([false, 0]);
		keeper.stand(() => make(page.options()));
		expect([house.real, ready.mock.calls.length]).toEqual([real, 1]);
		const late = vi.fn();
		house.on('ready', late);
		expect(late).toHaveBeenCalledTimes(1);
	});
	it('MA-504: pressing a storey or a loan’s cloth says which, and the roof is the end', () => {
		open(make);
		const all = said();
		for (const name of ['property', 'pensions', 'mortgage', 'car']) tap(house.at(name));
		const { x, box } = house.at('ours');
		tap({ x, y: box.t - 12 });
		tap({ x: 3, y: 3 });
		expect(all).toEqual(['press property', 'press pensions', 'press mortgage', 'press car', 'press end']);
	});
	it('MA-504: every storey and loan has its place, one over the other, in the order they stand', () => {
		open(make);
		const tops = (names: string[]): number[] => names.map((name) => house.at(name).box.t);
		for (const all of [tops(PARTS.map(({ id }) => id)), tops(['mortgage', 'home_loan', 'car'])])
			expect([...all].sort((a, b) => b - a)).toEqual(all);
		for (const name of ['ours', 'owned', 'owed', 'end']) expect(house.at(name).seen).toBe(true);
		// the cloth hangs before the wall, so in 3D its edge is a little to the left
		expect(Math.abs(house.at('ours').box.r - house.at('owed').box.l)).toBeLessThan(10);
		expect(house.at('nobody').seen).toBe(false);
	});
	it('MA-504: all of it stands in the room the page leaves it, at 320, 390 and 1440 wide', () => {
		for (const [w, h, pad] of [
			[320, 600, { top: 120, right: 94, bottom: 150, left: 94 }],
			[390, 760, { top: 132, right: 100, bottom: 190, left: 100 }],
			[1440, 800, { top: 20, right: 900, bottom: 130, left: 136 }]
		] as const) {
			page = housePage(w, h);
			open(make, { pad });
			const { box } = house.at('owned');
			expect(box.l).toBeGreaterThanOrEqual(pad.left);
			expect(box.r).toBeLessThanOrEqual(w - pad.right);
			expect(box.t).toBeGreaterThan(pad.top);
			expect(box.b).toBeLessThanOrEqual(h - pad.bottom + 1);
			expect(box.b - box.t).toBeGreaterThan((h - pad.top - pad.bottom) * 0.45);
			house.free();
		}
	});
	it('MA-504: the cloth comes down with the months, and its place with it', () => {
		open(make);
		const from = house.at('owed').box.t;
		house.month(30, 300);
		page.run(160);
		const half = house.at('owed').box.t;
		page.run(400);
		expect(half).toBeGreaterThan(from);
		expect(house.at('owed').box.t).toBeGreaterThan(half);
		expect(house.at('car').seen).toBe(false);
	});
	it('MA-504: pulling the cloth’s edge down chooses the month that ends there', () => {
		open(make);
		const all = said();
		const grip = gripOf(page.host);
		const y = edge();
		expect(y).toBeCloseTo(house.at('owed').box.t, -1);
		grip.fire('pointerdown', { clientY: y });
		grip.fire('pointermove', { clientY: y + 2 });
		expect(all).toEqual([]);
		grip.fire('pointermove', { clientY: y + 60 });
		grip.fire('pointermove', { clientY: y + 60 });
		grip.fire('pointerup', { clientY: y + 60 });
		grip.fire('pointermove', { clientY: y + 90 });
		expect(all).toHaveLength(1);
		expect(all[0]).toMatch(/^month [1-9]/);
		page.run(64);
		expect(Math.abs(edge() - y - 60)).toBeLessThan(12);
	});
	it('MA-504: the edge only pressed is a press on what is there', () => {
		open(make);
		const all = said();
		const grip = gripOf(page.host);
		const { x, box } = house.at('car');
		tap({ x, y: box.t + 3 }, {}, grip);
		tap({ x, y: box.t + 3 }, { button: 2 }, grip);
		for (const event of ['pointerdown', 'pointercancel', 'pointerup', 'click']) grip.fire(event);
		expect(all).toEqual(['press car']);
	});
	it('MA-504 QA-h1: a press is said on the click that ends a tap, once, so what it opens gets no click of its own', () => {
		open(make);
		const all = said();
		const { x, y } = house.at('pensions');
		const edge = house.at('car');
		for (const [on, at, name] of [
			[page.host, { clientX: x, clientY: y }, 'press pensions'],
			[gripOf(page.host), { clientX: edge.x, clientY: edge.box.t + 3 }, 'press car']
		] as const) {
			all.length = 0;
			on.fire('pointerdown', at);
			on.fire('pointerup', at);
			expect(all).toEqual([]);
			on.fire('click', at);
			on.fire('click', at);
			expect(all).toEqual([name]);
		}
	});
	it('MA-504: with nothing to pull there is no handle: all is paid, or one person’s part is shown', () => {
		open(make, { calm: true });
		const there = (): boolean => gripOf(page.host).style.display !== 'none';
		expect(there()).toBe(true);
		house.part({ property: 1 });
		page.run(32);
		expect(there()).toBe(false);
		house.part(null);
		page.run(32);
		expect(there()).toBe(true);
		house.month(60);
		page.run(32);
		expect(there()).toBe(false);
	});
	it('MA-504: hidden is even, and says nothing of how high anything was', () => {
		open(make, { calm: true });
		const highs = (names: string[]): number[] =>
			names.map((name) => house.at(name)).map(({ box }) => Math.round(box.b - box.t));
		const loans = LOANS.map(({ id }) => id);
		expect(new Set(highs(loans)).size).toBe(3);
		house.hide(true);
		const all = highs(loans);
		expect(Math.max(...all) - Math.min(...all)).toBeLessThanOrEqual(real ? 6 : 1);
		house.part({ property: 0.01 });
		house.hide(true);
		house.hide(false);
		expect(new Set(highs(loans)).size).toBe(3);
	});
	it('MA-504: it draws a frame only while something moves', () => {
		open(make);
		const frames = vi.fn();
		house.on('frame', frames);
		page.run(500);
		frames.mockClear();
		page.run(500);
		expect([frames.mock.calls.length, page.waiting()]).toEqual([0, false]);
		house.nudge('property');
		house.nudge('mortgage');
		page.run(200);
		expect(frames.mock.calls.length).toBeGreaterThan(5);
		page.run(600);
		expect(page.waiting()).toBe(false);
	});
	it('MA-504: Reduce Motion: each change is there at once, and the same picture at the end', () => {
		const o = open(make, { calm: true });
		house.arrive();
		house.nudge('property');
		house.month(12, 700);
		house.part({ property: 1 }, MS.part);
		page.run(16);
		expect([page.run(200), page.waiting()]).toEqual([0, false]);
		const calm = house.at('owed');
		house.free();
		open(make, { ...o, calm: false });
		house.month(12, 700);
		page.run(3000);
		expect(house.at('owed')).toEqual(calm);
	});
	it('MA-504: out of sight or in a hidden tab nothing is drawn, and what was asked is there on return', () => {
		open(make);
		const frames = vi.fn();
		house.on('frame', frames);
		page.run(64);
		frames.mockClear();
		page.see(false);
		house.month(30);
		page.run(100);
		expect(frames).not.toHaveBeenCalled();
		page.see(true);
		page.run(32);
		expect(frames).toHaveBeenCalled();
		page.tab(true);
		frames.mockClear();
		house.month(40);
		page.run(100);
		expect(frames).not.toHaveBeenCalled();
		page.tab(false);
		page.run(32);
		expect(frames).toHaveBeenCalled();
	});
	it('MA-504: the sky’s own colour is said when it changes, for the browser’s bar', () => {
		open(make);
		const skies: string[] = [];
		const stop = house.on('sky', (sky) => skies.push(sky));
		const before = house.sky;
		house.month(60);
		page.run(32);
		expect(skies).toEqual([house.sky]);
		expect(house.sky).not.toBe(before);
		stop();
		house.month(0);
		page.run(32);
		expect(skies).toHaveLength(1);
	});
	it('MA-504: the page takes more room, at once or in a while, and the house moves into what is left', () => {
		open(make);
		const low = (): number => house.at('owned').box.b;
		const from = low();
		house.pad({ bottom: 320 }, 300);
		expect(low()).toBeCloseTo(from);
		page.run(160);
		const half = low();
		page.run(300);
		expect(half).toBeLessThan(from);
		expect(low()).toBeLessThan(half);
		house.pad({ bottom: 190 });
		expect(low()).toBeCloseTo(from);
		// a phone turned on its side: room for a wider house
		page.resize(900, 420);
		house.pad({ top: 10, bottom: 10, left: 10, right: 10 });
		expect(house.at('owned').box.r - house.at('owned').box.l).toBeGreaterThan(100);
	});
	it('MA-504: with no size yet it waits for one', () => {
		page = housePage(0, 0, 'absolute');
		open(make);
		expect(house.at('owned').seen).toBe(false);
		house.fit();
		page.resize(390, 760);
		expect(house.at('owned').seen).toBe(true);
	});
	it('MA-504: a finger on the page’s own things is not on the house, and another finger waits', () => {
		open(make);
		const all = said();
		const { x, y } = house.at('property');
		tap({ x, y }, { target: new FakeNode('button') });
		tap({ x, y }, { button: 2 });
		page.host.fire('pointerdown', { clientX: x, clientY: y });
		page.host.fire('pointerup', { clientX: x, clientY: y, pointerId: 2 });
		page.host.fire('pointercancel', { clientX: x, clientY: y });
		page.host.fire('pointerdown', { clientX: x, clientY: y });
		page.host.fire('pointerup', { clientX: x + 30, clientY: y });
		page.host.fire('click', { clientX: x + 30, clientY: y });
		expect(all).toEqual([]);
	});
	it('MA-504: a mouse shows what can be pressed', () => {
		open(make);
		const over = (at: Pick<Spot, 'x' | 'y'>, more: object = {}): string => {
			page.host.fire('pointermove', { clientX: at.x, clientY: at.y, pointerType: 'mouse', ...more });
			return page.host.style.cursor;
		};
		expect(over({ x: 2, y: 2 })).toBe(real ? 'grab' : '');
		expect(over(house.at('property'))).toBe('pointer');
		expect(over({ x: 2, y: 2 }, { target: new FakeNode('button') })).toBe('pointer');
	});
	it('MA-504: the plot of a house with nothing owned yet answers for what is owed', () => {
		open(make, { data: houseData({ parts: [] }) });
		const all = said();
		expect([house.at('owed').seen, house.at('end').seen, house.at('ours').seen]).toEqual([true, false, false]);
		tap(house.at('owed'));
		expect(all).toEqual(['press owed']);
	});
	it('MA-504: freed it gives back everything, and may be freed again', () => {
		open(make);
		house.month(30, 400);
		house.free();
		house.free();
		expect([page.host.childNodes, page.host.listening, page.watchers()]).toEqual([[], 0, 0]);
		expect([page.run(100), house.real, house.at('owned').seen]).toEqual([0, false, false]);
		house.month(4);
		house.fit();
		expect(page.run(100)).toBe(0);
	});
});

describe('turning it', () => {
	const side = (): number => house.at('ours').box.r - house.at('ours').box.l;
	it('MA-504: a sideways drag turns it, a little and no more, and it says no press', () => {
		open(solid);
		const all = said();
		const before = side();
		drag(90);
		page.run(500);
		const turned = side();
		expect(turned).not.toBeCloseTo(before, 0);
		drag(900);
		page.run(500);
		drag(900);
		page.run(500);
		const most = side();
		drag(900);
		page.run(500);
		expect(side()).toBeCloseTo(most, 3);
		expect(all).toEqual([]);
	});
	it('MA-504: a press still finds what is under it once it has been turned, its far side too', () => {
		open(solid);
		drag(-300);
		page.run(500);
		const all = said();
		tap(house.at('pensions'));
		const { box } = house.at('car');
		tap({ x: box.r + 14, y: (box.t + box.b) / 2 });
		const owned = house.at('property').box;
		tap({ x: house.at('owned').box.r + 45, y: owned.t + 30 });
		expect(all).toEqual(['press pensions', 'press car', 'press property']);
	});
	it('QA2-h7: a mouse let go outside the picture turns nothing when it comes back, and presses nothing', () => {
		open(solid);
		const all = said();
		const before = side();
		const mouse = { pointerType: 'mouse', clientY: 300 };
		page.host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 200 });
		for (const clientX of [230, 300, 340]) page.host.fire('pointermove', { ...mouse, buttons: 0, clientX });
		page.run(200);
		expect(side()).toBe(before);
		for (const event of ['pointerup', 'click']) page.host.fire(event, { ...mouse, buttons: 0, clientX: 200 });
		expect(all).toEqual([]);
		// one that had turned it, and further than it goes, lets go of it: it comes back to the most it does and stays
		drag(900);
		page.run(500);
		const most = side();
		page.host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 200 });
		for (const clientX of [230, 900]) page.host.fire('pointermove', { ...mouse, buttons: 1, clientX });
		page.run(32);
		expect(side()).not.toBeCloseTo(most, 3);
		page.host.fire('pointermove', { ...mouse, buttons: 0, clientX: 100 });
		page.run(500);
		expect(side()).toBeCloseTo(most, 3);
		// and with the button still down it turns as it did
		page.host.fire('pointerdown', { ...mouse, buttons: 1, clientX: 300 });
		for (const clientX of [280, 200]) page.host.fire('pointermove', { ...mouse, buttons: 1, clientX });
		page.run(32);
		expect(side()).not.toBeCloseTo(most, 1);
	});
	it('MA-504: a drag up or down is the page’s, and the flat one does not turn', () => {
		open(solid);
		const before = side();
		drag(10, 120);
		page.run(100);
		expect(side()).toBe(before);
		house.free();
		open(flat);
		const still = side();
		drag(120);
		page.run(100);
		expect(side()).toBe(still);
	});
});

describe('arriving, and changing places', () => {
	it('MA-504: asked to arrive before it stands, it arrives when it does', () => {
		open(null, { calm: false });
		house.arrive();
		const o = page.options();
		keeper.stand(() => flat(o));
		expect(page.waiting()).toBe(true);
		page.run(MS.arrive + 100);
		expect(page.waiting()).toBe(false);
	});
	it('MA-504: 3D takes over in the same month with the same part, and the flat one is handed back', () => {
		const o = open(flat, { calm: true });
		house.month(12);
		house.part({ property: 0.5 });
		const before = keeper.stand(() => solid(o));
		expect([before?.real, house.real, house.at('car').seen]).toEqual([false, true, false]);
		before?.free();
	});
	it('MA-504: one that cannot stand leaves the one before in its place', () => {
		const o = open(flat);
		const broken = { ...solid(o), draw: vi.fn(() => { throw new Error('no'); }), free: vi.fn() }; // prettier-ignore
		expect(() => keeper.stand(() => broken)).toThrow('no');
		expect([house.real, broken.free.mock.calls.length, house.at('owned').seen]).toEqual([false, 1, true]);
	});
	it('MA-504: going back from the last month the flag comes down and the crane is there again', () => {
		open(flat, { calm: false });
		house.month(60, MS.next);
		page.run(3000);
		house.month(0);
		page.run(1000);
		expect([page.waiting(), house.at('car').seen]).toEqual([false, true]);
	});
});

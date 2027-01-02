import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeStuff } from '#lib/world/stuff.ts';
import { benchOf } from '../bench.ts';
import { paintsOf } from '../paints.ts';
import { garden, home, HOMES } from './homes.ts';
import type { HomeCut } from './homes.ts';
import { alone, heapsOf, SOLIDS } from './things.ts';
import type { ThingLook } from './things.ts';

type Own = keyof typeof HOMES;
const WHATS = Object.keys(HOMES) as Own[];
const OWNED = ['house', 'flat', 'villa', 'plot', 'building'] as const;
const OWED = ['mortgage', 'home_loan', 'home_loan_building'] as const;
const COUNTRIES = ['UK', 'IN'] as const;
const [DAY, NIGHT] = [makeStuff(THREE, false), makeStuff(THREE, true)];

/** What is drawn: every corner, how many triangles, and how many of them shine by themselves. */
function corners(node: THREE.Object3D, s = DAY) {
	const at: number[] = [];
	let lit = 0;
	node.traverse((part) => {
		if (!(part instanceof THREE.Mesh)) return;
		const mesh = part as THREE.Mesh;
		const own = mesh.geometry.getAttribute('position').array;
		for (const one of own) at.push(one);
		if (mesh.material === s.skins[1]) lit += own.length / 9;
	});
	return { at, triangles: at.length / 9, lit };
}
const seen = (what: Own, look: ThingLook = {}, s = DAY) => corners(alone(s, what, look).node, s);

/** A home drawn as an island asks for it. */
function cut(what: (typeof OWNED)[number], country: 'UK' | 'IN', how?: HomeCut | 'garden', id?: string) {
	const heaps = heapsOf(DAY);
	const bench = benchOf(DAY, heaps.poured, heaps.lit, new THREE.Matrix4());
	const o = { s: DAY, country, id, die: DAY.dice(id ?? what) };
	const c = paintsOf(DAY, 'c1');
	if (how === 'garden') garden(bench, c, o, what);
	else home(bench, c, o, what, how);
	const node = new THREE.Group().add(heaps.poured.done(), heaps.lit.done());
	return corners(node);
}

describe.each(WHATS)('MA-503: the solid %s', (what) => {
	it.each(COUNTRIES)('is drawn whole in %s, by day and by night, and in a few corners for a crowd', (country) => {
		const day = seen(what, { country });
		expect(day.at.every(Number.isFinite)).toBe(true);
		expect(seen(what, { country }, NIGHT).at.every(Number.isFinite)).toBe(true);
		const low = seen(what, { country, low: true });
		expect(low.triangles).toBeLessThanOrEqual(120);
		expect(low.triangles).toBeLessThan(day.triangles / 5);
	});
});

describe('MA-503: a home in its own country', () => {
	it('a house, a flat and a villa are built another way in India, a plot and a frame are not', () => {
		const same = OWNED.filter((what) => {
			const [uk, india] = COUNTRIES.map((country) => seen(what, { country }).at);
			return JSON.stringify(uk) === JSON.stringify(india);
		});
		expect(same).toEqual(['plot', 'building']);
	});

	it('some flats stand the other way round, each the same way on every visit', () => {
		const ids = Array.from({ length: 12 }, (_, i) => `flat-${String(i)}`);
		const ways = new Set(ids.map((id) => JSON.stringify(seen('flat', { country: 'IN', id }).at)));
		expect(ways.size).toBeGreaterThan(1);
		expect(ways.size).toBeLessThan(ids.length);
	});

	it('is lit from inside at night', () => {
		for (const what of ['house', 'flat', 'villa'] as const)
			for (const country of COUNTRIES) expect(seen(what, { country }, NIGHT).lit).toBeGreaterThan(0);
	});
});

describe('MA-503: a home on an island', () => {
	it.each(OWNED)('%s: its garden is the island’s, and hundreds are only outlines', (what) => {
		for (const country of COUNTRIES) {
			const [whole, bare, few, speck, grown] = [
				cut(what, country),
				cut(what, country, 'bare'),
				cut(what, country, 'few'),
				cut(what, country, 'speck'),
				cut(what, country, 'garden')
			].map(({ triangles }) => triangles);
			expect(whole).toBe((bare ?? 0) + (grown ?? 0));
			expect(grown === 0).toBe(what !== 'house');
			expect(few).toBeLessThan(bare ?? 0);
			expect(speck).toBeLessThan(few ?? 0);
			expect(speck).toBeGreaterThan(0);
		}
	});
});

describe('MA-503: a home still being built', () => {
	/** How high the walls are: the bricks' share of all there is rises with them, and the crane does not move. */
	const walls = (look: ThingLook): number => seen('building', look).triangles;

	it('has its walls as far as its loan is drawn', () => {
		const steps = [0, 0.3, 0.6, 1].map((full) => walls({ full }));
		expect(steps).toEqual([...steps].sort((a, b) => a - b));
		expect(new Set(steps).size).toBe(4);
		expect(walls({ full: 3 })).toBe(walls({ full: 1 }));
	});

	it('keeps that to itself while amounts are hidden', () => {
		expect(seen('building', { full: 0.9, hidden: true }).at).toEqual(seen('building').at);
	});

	it('its crane turns to its work and stays there', () => {
		const rest = seen('building').at;
		expect(seen('building', { t: 1 }).at).toEqual(rest);
		for (const t of [0, 0.5]) expect(seen('building', { t }).at).not.toEqual(rest);
		const { move } = SOLIDS.building;
		expect([-1, 0, 1, 2].map((t) => move?.(t))).toEqual([0, 0, 1, 1]);
	});
});

describe('MA-503: a home that is owed', () => {
	it.each(OWED)('%s has a key that swings and comes to rest', (what) => {
		const rest = seen(what).at;
		expect(seen(what, { t: 1 }).at).toEqual(rest);
		for (const t of [0, 0.5]) expect(seen(what, { t }).at).not.toEqual(rest);
		const { move } = SOLIDS[what];
		expect(Math.abs(move?.(0) ?? 0)).toBeGreaterThan(Math.abs(move?.(0.9) ?? 1));
		expect(move?.(1)).toBe(0);
	});

	it.each(OWED)('%s is the home it bought, and a key more', (what) => {
		for (const form of OWNED) {
			const own = what === 'home_loan_building' ? 'building' : form;
			for (const country of COUNTRIES)
				expect(seen(what, { form, country }).triangles).toBeGreaterThan(seen(own, { country }).triangles);
		}
	});
});

import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { PLOT } from './homes.ts';
import { chain, isle, property, stone } from './land.ts';
import { areaOf, round } from './shapes.ts';
import { makeStuff } from './stuff.ts';
import type { IsleTone, KindModel, WorldThing } from './types.ts';

const day = makeStuff(three, false);
const night = makeStuff(three, true);

function meshesOf(node: three.Object3D): three.Mesh[] {
	const found: three.Mesh[] = [];
	node.traverse((one) => {
		if (one instanceof three.Mesh) found.push(one as three.Mesh);
	});
	return found;
}
const trianglesOf = (node: three.Object3D): number =>
	meshesOf(node).reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0);

/** Every corner of a model, in the island's own space. */
function cornersOf(node: three.Object3D): three.Vector3[] {
	node.updateWorldMatrix(false, true);
	return meshesOf(node).flatMap((mesh) => {
		const at = mesh.geometry.getAttribute('position');
		return Array.from({ length: at.count }, (_, i) =>
			new three.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld)
		);
	});
}
const valuesOf = (node: three.Object3D): number[] =>
	meshesOf(node).flatMap(({ geometry }) =>
		['position', 'normal', 'color'].flatMap((name) => Array.from(geometry.getAttribute(name).array))
	);

/** Made-up homes: each a part of the one before, or all the same, as while amounts are hidden. */
const homes = (count: number, less = 0.85): WorldThing[] =>
	Array.from({ length: count }, (_, i) => ({ id: `home-${String(i)}`, part: less ** i * 0.98 + 0.02 }));
const even = (count: number): WorldThing[] => homes(count).map((home) => ({ ...home, part: 1 }));
const street = (things: WorldThing[], s = day): KindModel => property(s, { things, r: 5, tone: 'c1' });

describe('an island', () => {
	it('MA-497: its top covers exactly what it is worth, whatever its shape', () => {
		const tones: IsleTone[] = ['c1', 'c2', 'c3', 'c4', 'c5'];
		for (const tone of tones)
			for (const r of [0.6, 3]) {
				const land = isle(day, { tone, r });
				/* The coast is made of straight pieces, so a fine walk round it finds its area to a hair. */
				const walk = Array.from({ length: 4000 }, (_, i): [number, number] => {
					const a = (i / 4000) * Math.PI * 2;
					return [Math.cos(a) * land.edge(a), Math.sin(a) * land.edge(a)];
				});
				expect(areaOf(walk) / (Math.PI * r * r)).toBeCloseTo(1, 3);
			}
	});

	it('MA-497: the same seed is the same island, another seed another', () => {
		const shape = (seed: string) => valuesOf(isle(day, { tone: 'c2', r: 2, seed }).node);
		expect(shape('a')).toEqual(shape('a'));
		expect(shape('a')).not.toEqual(shape('b'));
	});

	it('MA-497: it is one mesh of flat ground over rock, with no number missing', () => {
		const land = isle(night, { tone: 'c5', r: 2 });
		expect(meshesOf(land.node)).toHaveLength(1);
		expect(trianglesOf(land.node)).toBeLessThan(1500);
		expect(valuesOf(land.node).every(Number.isFinite)).toBe(true);
		const { min, max } = new three.Box3().setFromObject(land.node);
		expect(max.y, 'only grass stands over the ground').toBeLessThan(0.2);
		expect(min.y).toBeLessThan(-2);
	});

	it('MA-497: a bare island has no grass along its rim', () => {
		const high = (bare: boolean) => new three.Box3().setFromObject(isle(day, { tone: 'c3', r: 2, bare }).node).max.y;
		expect(high(true)).toBeLessThanOrEqual(0);
		expect(high(false)).toBeGreaterThan(0);
	});

	it('MA-497: chains hang from under it, the root first and lowest', () => {
		const land = isle(day, { tone: 'c1', r: 5 });
		const [root, ...flanks] = land.hooks;
		expect(flanks).toHaveLength(10);
		for (const [x, y, z] of flanks) {
			expect(land.inside(x, z)).toBe(true);
			expect(y).toBeLessThan(0);
			expect(y).toBeGreaterThan(root?.[1] ?? 0);
			expect(land.under(x, z)).not.toBeNull();
		}
		expect(land.under(50, 0)).toBeNull();
		expect(land.inside(0, 0)).toBe(true);
		expect(land.inside(land.edge(0) - 0.1, 0)).toBe(true);
		expect(land.inside(land.edge(0) - 0.1, 0, 0.2)).toBe(false);
	});
});

describe('what is owed', () => {
	it('MA-497: a stone covers exactly its width squared, is half as high, and its eye is on top', () => {
		for (const w of [0.3, 1, 2.5]) {
			const block = stone(day, { w, seed: 'mortgage' });
			const corners = cornersOf(block.node);
			const widest = corners.filter(({ y }) => Math.abs(y / w - 0.3) < 0.01 && y > 0);
			const outline = [...new Map(widest.map((v) => [`${v.x.toFixed(4)} ${v.z.toFixed(4)}`, v])).values()]
				.filter(({ x, z }) => Math.hypot(x, z) > w * 0.55)
				.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x))
				.map(({ x, z }): [number, number] => [x, z]);
			expect(outline).toHaveLength(8);
			expect(areaOf(outline) / (w * w)).toBeCloseTo(1, 2);
			expect(block.h).toBe(w / 2);
			expect(block.eye[1]).toBeGreaterThan(block.h);
			expect(Math.min(...corners.map(({ y }) => y))).toBeCloseTo(0);
		}
	});

	it('MA-497: a stone and its chain are one mesh each, by day and by night', () => {
		for (const s of [day, night]) {
			const block = stone(s, { w: 1 });
			const links = chain(s, { links: 3, pitch: 0.2 });
			expect([...meshesOf(block.node), ...meshesOf(links.node)]).toHaveLength(2);
			expect([...valuesOf(block.node), ...valuesOf(links.node)].every(Number.isFinite)).toBe(true);
			expect(links.h).toBeCloseTo(0.6);
			const { min, max } = new three.Box3().setFromObject(links.node);
			expect(max.y).toBeLessThan(0.05);
			expect(min.y).toBeCloseTo(-0.6, 1);
		}
		expect(chain(day, {}).h).toBeCloseTo(1.8);
		expect(chain(day, { links: 0 }).h, 'never no chain at all').toBeCloseTo(0.3);
	});
});

describe('Property', () => {
	const CASES: [string, WorldThing[]][] = [
		['one', homes(1)],
		['two, one of them tiny', [...homes(1), { id: 'tiny', part: 0 }]],
		['five', homes(5, 0.6)],
		['five of one size', even(5)],
		['nine', homes(9)],
		['30', homes(30)],
		['30 of one size', even(30)],
		['ten, one still being built', homes(10).map((home, i) => ({ ...home, built: i !== 8 }))],
		['200', homes(200, 0.98)],
		['200 of one size', even(200)]
	];

	it.each(CASES)('MA-497: %s: every home stands whole on the island, within what a phone can draw', (_, things) => {
		const model = street(things);
		const land = isle(day, { tone: 'c1', r: 5, seed: 'home' });
		expect(Object.keys(model.things)).toEqual(things.map(({ id }) => id));
		expect(trianglesOf(model.node)).toBeLessThan(14_000);
		/* A home has a node of its own up to 40, so that it can be lit and pressed; past that the small share one. */
		expect(meshesOf(model.node).length).toBeLessThanOrEqual(things.length > 9 && things.length <= 40 ? 42 : 12);
		expect(valuesOf(model.node).every(Number.isFinite)).toBe(true);
		for (const { at, h, r, node } of Object.values(model.things)) {
			expect(land.inside(at[0], at[2])).toBe(true);
			expect(h).toBeGreaterThan(0);
			expect(r).toBeGreaterThan(0);
			/* Its walls and its door, not a crane's arm high over the edge. */
			const feet = node ? cornersOf(node).filter(({ y }) => y < h * 0.05) : [];
			expect(feet.filter(({ x, z }) => !land.inside(x, z))).toEqual([]);
		}
	});

	it('MA-497: a home’s ground is true to its amount', () => {
		const things: WorldThing[] = [
			{ id: 'a', part: 1 },
			{ id: 'b', part: 0.5 },
			{ id: 'c', part: 0.5 },
			{ id: 'd', part: 0.125 }
		];
		const { things: made } = street(things);
		const scales = things.map(({ id }) => made[id]?.node?.scale.x ?? 0);
		const [whole = 0] = scales;
		expect(scales.map((k) => (k / whole) ** 2)).toEqual(things.map(({ part }) => expect.closeTo(part, 6) as number));
		expect(whole ** 2 * PLOT[0] * PLOT[1], 'together about half of the land').toBeLessThan(Math.PI * 25 * 0.52);
		/* Hidden amounts: every one the same, so nothing is given away. */
		const same = Object.values(street(even(6)).things).map(({ node }) => node?.scale.x);
		expect(new Set(same).size).toBe(1);
	});

	it('MA-497: the largest is the family house, and one still being built stands in its scaffolding', () => {
		const names = (things: WorldThing[]) => Object.values(street(things).things).map(({ node }) => node?.name);
		expect(names(homes(5))).toEqual(['house', 'flats', 'tower', 'villa', 'flats']);
		const unbuilt = homes(5).map((home, i) => ({ ...home, built: i !== 0 && i !== 4 }));
		expect(names(unbuilt)).toEqual(['frame', 'flats', 'tower', 'villa', 'frame']);
		expect(names(homes(12)).slice(5)).toEqual(Array.from({ length: 7 }, () => 'cottage'));
		expect(names(homes(60)).filter((name) => name === undefined)).toHaveLength(56);
	});

	it('MA-497: no two homes stand on each other', () => {
		for (const things of [homes(5, 0.6), even(5), homes(9), homes(30)]) {
			const plots = Object.values(street(things).things).map(({ at, node }) => ({ at, s: node?.scale.x ?? 0 }));
			plots.forEach((one, i) => {
				for (const other of plots.slice(i + 1)) {
					const [w, d] = [0, 1].map((side) => (round(PLOT, side) * (one.s + other.s)) / 2);
					const over = Math.min(
						(w ?? 0) - Math.abs(one.at[0] - other.at[0]),
						(d ?? 0) - Math.abs(one.at[2] - other.at[2])
					);
					expect(over / (one.s + other.s), 'yards may touch, walls may not').toBeLessThan(0.35);
				}
			});
		}
	});

	it('MA-497: the same homes are the same picture, and night moves none of them', () => {
		expect(valuesOf(street(homes(5)).node)).toEqual(valuesOf(street(homes(5)).node));
		const places = (s: typeof day) => Object.values(street(homes(5), s).things).map(({ at }) => at);
		expect(places(night)).toEqual(places(day));
	});

	it('MA-497: by night windows are lit by themselves, some of them dark', () => {
		const lit = meshesOf(street(homes(3), night).node).filter(({ material }) => material === night.skins[1]);
		expect(lit).toHaveLength(3);
		expect(meshesOf(street(homes(3)).node).some(({ material }) => material === day.skins[1])).toBe(false);
	});

	it('MA-497: everything it holds is freed with its shapes and the world’s skins', () => {
		const { node } = street(homes(30));
		let freed = 0;
		const all = meshesOf(node);
		for (const { geometry, material } of all) {
			expect(day.skins).toContain(material);
			geometry.addEventListener('dispose', () => (freed += 1));
			geometry.dispose();
		}
		expect(freed).toBe(all.length);
	});

	it('MA-497: an island with no home on it is still an island', () => {
		const model = street([]);
		expect(model.things).toEqual({});
		expect(valuesOf(model.node).every(Number.isFinite)).toBe(true);
	});
});

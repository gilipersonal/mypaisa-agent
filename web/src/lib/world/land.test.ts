import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { sizeOf } from '#lib/pictures/solid/things.ts';
import { lookOf, whatOf } from '#lib/pictures/tone.ts';
import type { Size } from '#lib/pictures/solid/things.ts';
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

/** Made-up homes of every form, in both countries: each a part of the one before, or all the same, as while amounts are
 * hidden. */
const FORMS = ['house', 'flat', 'villa', 'plot', 'building'] as const;
const formOf = (i: number) => round(FORMS, (i * 7 + (i >> 2)) % FORMS.length);
const homes = (count: number, less = 0.85): WorldThing[] =>
	Array.from({ length: count }, (_, i) => ({
		id: `home-${String(i)}`,
		part: less ** i * 0.98 + 0.02,
		what: formOf(i),
		where: i % 3 ? 'IN' : 'GB'
	}));
const even = (count: number): WorldThing[] => homes(count).map((home) => ({ ...home, part: 1 }));
/** All of one form and in one country, which fit an island worst. */
const alike = (things: WorldThing[], what: (typeof FORMS)[number], where: string): WorldThing[] =>
	things.map((thing) => ({ ...thing, what, where }));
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
		['five houses', alike(homes(5, 0.6), 'house', 'GB')],
		['nine', homes(9)],
		['nine homes being built', alike(homes(9), 'building', 'IN')],
		['30', homes(30)],
		['30 of one size', even(30)],
		['200 of one size', even(200)]
	];

	it.each(CASES)('MA-497: %s: every home stands on the island, within what a phone can draw', (_, things) => {
		const model = street(things);
		const land = isle(day, { tone: 'c1', r: 5, seed: 'home' });
		expect(Object.keys(model.things)).toEqual(things.map(({ id }) => id));
		/* Nine or fewer are drawn whole (MA-503), of which a flat is the most; a crowd is as light as it was. */
		expect(trianglesOf(model.node)).toBeLessThan(things.length > 9 ? 14_000 : 26_000);
		/* A home has a node of its own up to 40, so that it can be lit and pressed; past that the small share one. */
		expect(meshesOf(model.node).length).toBeLessThanOrEqual(things.length > 9 && things.length <= 40 ? 42 : 12);
		expect(valuesOf(model.node).every(Number.isFinite)).toBe(true);
		for (const { at, h, r, node } of Object.values(model.things)) {
			expect(land.inside(at[0], at[2])).toBe(true);
			expect(h).toBeGreaterThan(0);
			expect(r).toBeGreaterThan(0);
			/* A corner of its plot may stand over the rim, as picked; the home's own ground never more than that. */
			const feet = node ? cornersOf(node).filter(({ y }) => y < h * 0.05) : [];
			const over = feet.filter(({ x, z }) => !land.inside(x, z));
			expect(over.length, 'never half of it').toBeLessThanOrEqual(feet.length * 0.3);
		}
	});

	/** How large a home stands: what its front covers, from its height and its own shape. */
	const sizes = (thing: WorldThing): Size =>
		sizeOf(day, whatOf('property', thing), { country: lookOf(thing, false).country });
	const fronts = (things: WorldThing[]): number[] => {
		const { things: made } = street(things);
		return things.map((thing) => {
			const { h, face } = sizes(thing);
			return face * ((made[thing.id]?.h ?? 0) / h) ** 2;
		});
	};

	it.each([
		['a few', homes(5)],
		['a crowd', homes(12)],
		['some that fit badly', alike(homes(9), 'building', 'IN')]
	])('MA-503: the front of a home is true to its amount, whatever its form: %s', (_, things) => {
		const areas = fronts(things);
		const [whole = 0] = areas;
		expect(areas.map((area) => area / whole)).toEqual(things.map(({ part }) => expect.closeTo(part, 6) as number));
	});

	it('MA-497: hidden amounts give nothing away', () => {
		const areas = fronts(even(6));
		for (const area of areas) expect(area / (areas[0] ?? 0)).toBeCloseTo(1, 6);
		const hidden = (full: number): number[] =>
			valuesOf(
				property(day, {
					things: even(3).map((home) => ({ ...home, gone: full, up: full })),
					r: 5,
					tone: 'c1',
					hidden: true
				}).node
			);
		expect(hidden(0.9)).toEqual(hidden(0.1));
	});

	it('MA-503: each is its record’s own form, and one not built yet stands in its scaffolding', () => {
		const names = (things: WorldThing[]) => Object.values(street(things).things).map(({ node }) => node?.name);
		expect(names(homes(5))).toEqual(['house', 'villa', 'building', 'flat', 'building']);
		const unbuilt = homes(5).map((home, i) => ({ ...home, built: i !== 0 && i !== 3 }));
		expect(names(unbuilt)).toEqual(['building', 'villa', 'building', 'building', 'building']);
		expect(names([{ id: 'old', part: 1 }]), 'a record that does not say').toEqual(['house']);
		expect(names([{ id: 'odd', part: 1, what: 'share' }]), 'nor one that is no home').toEqual(['house']);
	});

	it('MA-497: past 40 the homes share one mesh, and each still has its place', () => {
		const { node, things } = street(homes(60));
		expect(Object.values(things).filter((thing) => thing.node === null)).toHaveLength(59);
		expect(node.getObjectByName('bed')).toBeDefined();
		expect(street(homes(40)).node.getObjectByName('bed')).toBeUndefined();
	});

	it('MA-497: no two homes stand on each other', () => {
		const crowded = [alike(homes(9), 'building', 'GB'), alike(homes(5), 'house', 'GB')];
		for (const things of [homes(2, 0.5), homes(5, 0.6), even(5), homes(9), homes(30), ...crowded]) {
			const { things: made } = street(things);
			const plots = things.flatMap((thing) => {
				const own = made[thing.id];
				if (!own) return [];
				const { h, w, d } = sizes(thing);
				const k = own.h / h;
				return [{ at: own.at, w: w * k, d: d * k }];
			});
			plots.forEach((one, i) => {
				for (const other of plots.slice(i + 1)) {
					const across = (one.w + other.w) / 2 - Math.abs(one.at[0] - other.at[0]);
					const deep = (one.d + other.d) / 2 - Math.abs(one.at[2] - other.at[2]);
					const shared = across > 0 && deep > 0 ? across * deep : 0;
					expect(shared / Math.min(one.w * one.d, other.w * other.d), 'yards may touch').toBeLessThan(0.15);
				}
			});
		}
	});

	it('MA-503: the camera stands as far back whatever stands on it, and further while all are one size', () => {
		const top = (things: WorldThing[]) => new three.Box3().setFromObject(street(things).node).max.y;
		const mixed = [homes(2), homes(5), homes(12)].map(top);
		for (const one of mixed) expect(one).toBeCloseTo(4.98, 2);
		expect(top(even(12))).toBeCloseTo(6.51, 2);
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

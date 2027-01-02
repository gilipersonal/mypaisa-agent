import * as three from 'three';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { ringPose, type Glass } from './camera.ts';
import { angleAt, LAND, roomOf, standOf } from './ring.ts';
import { makeStage, tagOf, thingsOf, type Moment, type Stage, type StageOptions } from './stage.ts';
import type { IsleKind, IsleTone, WorldIsle, WorldStone } from './types.ts';

/** A made-up household: five islands, their records, and four debts, two of them on nothing. */
const things = (word: string, n: number) =>
	Array.from({ length: n }, (_, i) => ({ id: `${word}-${String(i)}`, part: 1 / (i + 1), up: 0.1, gone: 0.5 }));
const isle = (id: IsleKind, tone: IsleTone, part: number, n: number): WorldIsle => ({
	id,
	tone,
	label: id,
	part,
	things: things(id, n)
});
const ISLES = [
	isle('property', 'c1', 1, 3),
	isle('pensions', 'c2', 0.3, 3),
	isle('investments', 'c3', 0.25, 14),
	isle('deposits', 'c4', 0.2, 7),
	isle('cash', 'c5', 0.03, 4)
];
const STONES: WorldStone[] = [
	{ id: 'mortgage', part: 0.34, on: 'property' },
	{ id: 'top-up', part: 0.03, on: 'property', links: 5 },
	{ id: 'car', part: 0.02 },
	{ id: 'card', part: 0.001 }
];
const pad = { top: 200, right: 0, bottom: 100, left: 0 };
const glass: Glass = { w: 1100, h: 700, pad, room: roomOf({ w: 1100, h: 700 }, pad) };

const made: Stage[] = [];
function stageOf(more: Partial<StageOptions> = {}): Stage {
	const s = makeStage(three, { isles: ISLES, stones: STONES, hidden: false, night: false, disc: true, ...more });
	made.push(s);
	return s;
}
/** The ring with the first island in front, as the world tells it. */
function momentOf(s: Stage, more: Partial<Moment> = {}): Moment {
	const even = more.even ?? 0;
	const view = s.scenery(glass, even);
	const pose = ringPose(0, view);
	const near = more.near ?? 0;
	const stands = view.radii.map((r, i) =>
		standOf(i, view.ring, view.lay, { r, part: 1, lift: 0 }, { turn: angleAt(view.ring, 0), near, even })
	);
	return {
		glass,
		lay: view.lay,
		ring: view.ring,
		turn: 0,
		pose,
		rest: pose,
		stands,
		yaws: stands.map((p) => p.yaw),
		near,
		at: 0,
		rise: 1,
		first: 0,
		even,
		swing: 0,
		hour: 0,
		sun: null,
		density: 2,
		left: (id) => STONES.find((x) => x.id === id)?.part ?? 0,
		fallen: () => 0,
		dim: 0,
		was: 0,
		...more
	};
}
const boxOf = (node: three.Object3D) => new three.Box3().setFromObject(node);
const stoneOf = (s: Stage, id: string) => {
	const it = s.stones.find((x) => x.id === id);
	if (!it) throw new Error(`no ${id}`);
	return it;
};
const meshes = (node: three.Object3D): three.Mesh<three.BufferGeometry, three.MeshLambertMaterial>[] => {
	const found: three.Mesh<three.BufferGeometry, three.MeshLambertMaterial>[] = [];
	node.traverse((one) => {
		if (one instanceof three.Mesh) found.push(one as (typeof found)[number]);
	});
	return found;
};
afterAll(() => {
	for (const s of made) s.free();
});

describe('what stands in the world', () => {
	const s = stageOf();
	s.set(momentOf(s));

	it('MA-497: every record and every debt is there, and each piece of it says what it is', () => {
		expect(s.isles.map((i) => Object.keys(i.things).length)).toEqual([3, 3, 14, 7, 4]);
		expect(s.isles.every((i) => new Set(i.order).size === Object.keys(i.things).length)).toBe(true);
		for (const one of s.isles) for (const mesh of meshes(one.body)) expect(tagOf(mesh).kind).toBe(one.i);
		for (const owed of s.stones) for (const mesh of meshes(owed.hold)) expect(tagOf(mesh).stone).toBe(owed.id);
		const home = s.isles[0]?.things['property-0']?.node;
		expect(home && meshes(home).every((m) => tagOf(m).record === 'property-0')).toBe(true);
	});
	it('MA-497: nothing is lost in the sums: every place and size is a number', () => {
		s.scene.traverse((node) => {
			expect(node.matrixWorld.elements.every(Number.isFinite)).toBe(true);
		});
		for (const mesh of meshes(s.scene).slice(0, 60)) {
			mesh.geometry.computeBoundingSphere();
			expect(Number.isFinite(mesh.geometry.boundingSphere?.radius)).toBe(true);
		}
	});
	it('MA-497: what is owed against a home hangs under it, clear of the ground; the rest lies on it', () => {
		const home = s.isles[0];
		for (const id of ['mortgage', 'top-up']) {
			const owed = stoneOf(s, id);
			expect(owed.hold.parent).toBe(home?.hold);
			expect(owed.chain?.visible).toBe(true);
			expect(boxOf(owed.block).max.y).toBeLessThan(0);
			expect(boxOf(owed.block).min.y).toBeGreaterThan(s.floor);
		}
		for (const id of ['car', 'card']) {
			expect(stoneOf(s, id).on).toBeNull();
			expect(boxOf(stoneOf(s, id).hold).min.y).toBeCloseTo(s.floor, 1);
		}
		// one to the left and one to the right, and neither behind the largest
		expect(Math.sign(stoneOf(s, 'car').hold.position.x - stoneOf(s, 'card').hold.position.x)).not.toBe(0);
	});
	it('MA-497: a debt covers as much ground beside its home as it is worth', () => {
		const owed = stoneOf(s, 'mortgage');
		expect(owed.w ** 2 / (Math.PI * LAND ** 2)).toBeCloseTo(0.34, 6);
	});
	it('MA-497: a lifted stone throws a whole shadow, though it has no underside', () => {
		for (const mesh of meshes(stoneOf(s, 'mortgage').block)) expect(mesh.material.shadowSide).toBe(three.DoubleSide);
		expect(meshes(s.isles[0]?.body ?? new three.Group()).some((m) => m.material.shadowSide === three.DoubleSide)).toBe(
			false
		);
	});
});

describe('the day it is', () => {
	it('MA-497 R2-f403: a deposit flies its flag by the day of the document, not by this device’s', () => {
		const kvp = { id: 'kvp', what: 'kvp' as const, part: 1, pays: '2026-12-20' };
		const isles = [{ ...isle('deposits', 'c5', 1, 0), things: [kvp] }];
		const high = (today?: string) =>
			stageOf({ isles, stones: [], ...(today === undefined ? {} : { today }) }).isles[0]?.things.kvp?.h ?? NaN;
		vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-05T12:00:00Z') });
		try {
			expect(high('2026-12-02')).toBeGreaterThan(high('2026-10-02') * 1.05);
			expect(high()).toBe(high('2026-12-02'));
		} finally {
			vi.useRealTimers();
		}
	});
});

describe('one moment and another', () => {
	const s = stageOf();
	it('MA-497: a debt half paid is half the ground, and one paid off falls away and is gone', () => {
		s.set(momentOf(s, { left: (id) => (id === 'mortgage' ? 0.17 : 0) }));
		const owed = stoneOf(s, 'mortgage');
		expect(owed.k ** 2).toBeCloseTo(0.5, 6);
		s.set(momentOf(s, { left: () => 0, fallen: () => 0.5 }));
		expect(owed.hold.visible).toBe(true);
		expect(owed.chain?.scale.x).toBeCloseTo(0.5, 9);
		s.set(momentOf(s, { left: () => 0, fallen: () => 1 }));
		expect(s.stones.some((x) => x.hold.visible)).toBe(false);
	});
	it('MA-497: they rise into place, the one in front first, and what lies on the ground comes last', () => {
		s.set(momentOf(s, { rise: 0.2 }));
		const low = s.isles.map((i) => (i.stand?.y ?? 0) - i.hold.position.y);
		expect(low[0]).toBeLessThan(low[1] ?? 0);
		expect(low[1]).toBeLessThan(low[4] ?? 0);
		expect(stoneOf(s, 'car').hold.visible).toBe(false);
		s.set(momentOf(s));
		expect(s.isles.every((i) => i.stand?.y === i.hold.position.y)).toBe(true);
	});
	it('MA-497: close to an island the stones on the ground are not in the way', () => {
		s.set(momentOf(s, { near: 1, at: 1 }));
		expect(stoneOf(s, 'car').hold.visible).toBe(false);
	});
	it('MA-497: the light goes over with the months, and the last one is gold', () => {
		s.set(momentOf(s, { hour: 0 }));
		const [x, blue] = [s.light.sun.position.x, s.light.sun.color.b / s.light.sun.color.r];
		s.set(momentOf(s, { hour: 1 }));
		expect(s.light.sun.position.x).toBeGreaterThan(x);
		expect(s.light.sun.color.b / s.light.sun.color.r).toBeLessThan(blue);
	});
});

describe('with amounts hidden', () => {
	const s = stageOf({ hidden: true });
	s.set(momentOf(s, { even: 1 }));

	it('MA-497: the records stand in no order that tells, each the same size, with nothing said of what rose', () => {
		const [home] = ISLES;
		if (!home) throw new Error('no home');
		const mixed: WorldIsle = { ...home, things: [...home.things].reverse() };
		expect(thingsOf(mixed, true)).toEqual(thingsOf(home, true));
		expect(thingsOf(home, true).every((t) => t.part === 1 && !('up' in t) && !('down' in t))).toBe(true);
		expect(thingsOf(mixed, false).map((t) => t.part)).toEqual([1, 1 / 2, 1 / 3]);
	});
	it('MA-497: every island is one size and every stone another, whatever each is worth', () => {
		expect(new Set(s.isles.map((i) => i.k.toFixed(6))).size).toBe(1);
		expect(new Set(s.stones.map((x) => (x.w * x.k).toFixed(6))).size).toBe(1);
	});
	it('MA-497: amounts ten times what they were make the same picture', () => {
		const other = stageOf({
			hidden: true,
			isles: ISLES.map((k, i) => ({ ...k, part: 1 / (i + 1), things: k.things.map((t) => ({ ...t, part: 0.5 })) }))
		});
		other.set(momentOf(other, { even: 1 }));
		const shape = (of: Stage) =>
			of.isles.map((i) =>
				boxOf(i.body)
					.getSize(new three.Vector3())
					.toArray()
					.map((v) => v.toFixed(5))
			);
		expect(shape(other)).toEqual(shape(s));
	});
});

describe('what a filter leaves out', () => {
	it('MA-497: goes pale and keeps its place; let back in, it has its own colours again', () => {
		const s = stageOf();
		const own = (id: string) => meshes(s.isles[0]?.things[id]?.node ?? new three.Group()).map((m) => m.material);
		const [first, second] = [own('property-0'), own('property-1')];
		expect(first.length).toBeGreaterThan(0);
		expect(s.keep((id) => id === 'property-0')).toBe(true);
		s.set(momentOf(s, { dim: 1 }));
		expect(own('property-0')).toEqual(first);
		const pale = own('property-1');
		expect(pale.every((m, i) => m !== second[i] && m.color.r < 0.5 && m.emissive.r > 0)).toBe(true);
		expect(s.keep(null)).toBe(false);
		// on their way back they still fade; then they are themselves
		expect(own('property-1')[0]).not.toBe(second[0]);
		s.kept();
		expect(own('property-1')).toEqual(second);
	});
});

describe('households that are not five islands and four debts', () => {
	it('MA-497: one island with nothing owed, and none at all, are built too', () => {
		for (const isles of [ISLES.slice(4), []]) {
			const s = stageOf({ isles, stones: [], night: true });
			expect(s.isles).toHaveLength(isles.length);
			s.set(momentOf(s));
			expect(Number.isFinite(s.floor)).toBe(true);
			expect(s.scenery(glass, 0).row).toBeNull();
		}
	});
	it('MA-497: a debt on something they do not have lies on the ground', () => {
		const s = stageOf({ isles: ISLES.slice(1), stones: STONES });
		expect(s.stones.every((x) => x.on === null)).toBe(true);
	});
});

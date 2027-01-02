import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { PensionWhat } from '#lib/wealth/what.ts';
import { pensions } from './pensions.ts';
import { makeStuff } from './stuff.ts';
import { frontOf, unevenness } from './testing.ts';
import type { KindModel, WorldThing } from './types.ts';

const three: WorldThing[] = [
	{ id: 'great', what: 'workplace_pension', part: 1 },
	{ id: 'middle', what: 'sipp', part: 0.5 },
	{ id: 'small', what: 'nps', part: 0.2 }
];
const some = (count: number): WorldThing[] =>
	Array.from({ length: count }, (_, i) => ({ id: `p${String(i)}`, part: 0.9 ** i }));

const DAY = makeStuff(THREE, false);
const NIGHT = makeStuff(THREE, true);
const make = (things: WorldThing[], { s = DAY, r = 3, hidden = false } = {}): KindModel =>
	pensions(s, { things, r, tone: 'c2', hidden });
const boxOf = (node: THREE.Object3D | null | undefined): THREE.Box3 =>
	new THREE.Box3().setFromObject(node ?? new THREE.Object3D());
function meshesOf(node: THREE.Object3D | null | undefined): THREE.Mesh[] {
	const found: THREE.Mesh[] = [];
	node?.traverse((one) => {
		if (one instanceof THREE.Mesh) found.push(one as THREE.Mesh);
	});
	return found;
}
const trianglesOf = (node: THREE.Object3D | null | undefined): number =>
	meshesOf(node).reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0);

describe('MA-503: the gardens of the pensions', () => {
	it('stands each as its own type, and one with no type as a workplace pension', () => {
		const shapes = (what: PensionWhat | undefined) =>
			trianglesOf(make([{ id: 'one', part: 1, ...(what ? { what } : {}) }]).things.one?.node);
		const [chair, hammock, jhoola] = [shapes('workplace_pension'), shapes('sipp'), shapes('nps')];
		expect(new Set([chair, hammock, jhoola]).size).toBe(3);
		expect(shapes(undefined)).toBe(chair);
	});

	it('draws the area of a front true to its amount, whatever its type', () => {
		expect(unevenness(three, make(three).things)).toBeLessThan(1.05);
	});

	it.each([6, 12, 14, 30])('R1-f403: and however finely it is built: %i of each', (count) => {
		for (const what of ['workplace_pension', 'sipp', 'nps'] as const) {
			const things = some(count).map((thing) => ({ ...thing, what }));
			expect(unevenness(things, make(things).things), what).toBeLessThan(1.06);
		}
	});

	it.each([7, 14])('MA-503 R2-f402: and as large with its gate open as with it shut: %i of each', (count) => {
		for (const what of ['workplace_pension', 'sipp', 'nps'] as const) {
			// one amount for all; which side a gate is on, and its cloth, still tell a few hundredths
			const things = some(count).map((thing, i) => ({ ...thing, part: 1, what, locked: i % 2 === 0 }));
			const made = make(things).things;
			const mean = (shut: boolean) => {
				const fronts = things.filter(({ locked }) => locked === shut).map(({ id }) => frontOf(made[id]?.node));
				return fronts.reduce((a, b) => a + b, 0) / fronts.length;
			};
			expect(Math.abs(mean(true) / mean(false) - 1), what).toBeLessThan(0.015);
		}
	});

	it('opens the gate of one that can be reached, and of no other', () => {
		// it swings out to the front: for its height the garden is deeper, as large as its front is either way
		const deep = (locked: boolean) => {
			const { max, min } = boxOf(make([{ id: 'one', part: 1, locked }]).things.one?.node);
			return (max.z - min.z) / max.y;
		};
		expect(deep(false)).toBeGreaterThan(deep(true) * 1.02);
	});

	it('lets no garden stand on another', () => {
		for (const count of [5, 7, 12, 30]) {
			const boxes = Object.values(make(some(count)).things).map(({ node }) => boxOf(node));
			for (const [i, a] of boxes.entries()) for (const b of boxes.slice(0, i)) expect(a.intersectsBox(b)).toBe(false);
		}
	});

	it('stands the two largest on their mounds while there are few, and a crowd on the grass', () => {
		const { great, middle, small } = make(three).things;
		expect(great?.at[1]).toBeGreaterThan(middle?.at[1] ?? 1);
		expect(middle?.at[1]).toBeGreaterThan(small?.at[1] ?? 1);
		expect(make(some(13)).things.p0?.at[1]).toBe(0);
	});

	it('shows no order and no size while amounts are hidden', () => {
		const even = some(6).map((thing) => ({ ...thing, part: 1 }));
		expect(unevenness(even, make(even, { hidden: true }).things)).toBeLessThan(1.03);
	});

	it('keeps the camera where it was: its room overhead is not a thing, and grows with the island', () => {
		const top = (things: WorldThing[], r: number) => boxOf(make(things, { r }).node).max.y;
		expect(top(three, 6)).toBeCloseTo(top(three, 3) * 2, 6);
		expect(top(some(2), 3)).toBe(top(three, 3));
		expect(top([], 3)).toBeLessThan(top(three, 3) / 2);
		const { node } = make(three);
		const { min, max } = boxOf(node);
		expect(max.x - min.x).toBeLessThan(8);
		const room = node.getObjectByName('room');
		expect(room).toBeDefined();
		expect(meshesOf(room)).toEqual([]);
		const ray = new THREE.Raycaster(new THREE.Vector3(0, max.y, 50), new THREE.Vector3(0, 0, -1));
		expect(ray.intersectObject(node, true)).toEqual([]);
	});

	it('lights the sun of each gate at night, with no mesh more for each where many stand', () => {
		const few = make(three, { s: NIGHT });
		expect(meshesOf(few.things.great?.node)).toHaveLength(2);
		for (const count of [9, 60]) {
			const { things } = make(some(count), { s: NIGHT });
			for (const { node } of Object.values(things)) if (node) expect(meshesOf(node)).toHaveLength(1);
		}
	});

	it('pours the smallest of a crowd into one bed, each still in its place', () => {
		const { node, things } = make(some(60));
		expect(node.getObjectByName('bed')).toBeDefined();
		expect(Object.keys(things)).toHaveLength(60);
		expect(things.p0?.node).not.toBeNull();
		expect(things.p59?.node).toBeNull();
		expect(new Set(Object.values(things).map(({ at }) => at.join())).size).toBe(60);
	});
});

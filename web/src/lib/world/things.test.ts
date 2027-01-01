import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { isle } from './land.ts';
import { MAKERS } from './models.ts';
import { makeStuff } from './stuff.ts';
import { between, faceOf, gem, heap, lengthOf, looks, nth, settle, strip, thrown, wideAt } from './things.ts';
import type { Pair } from './things.ts';
import type { IsleKind, IsleTone, KindModel, WorldThing } from './types.ts';

/** The three whose records stand apart by a radius; a town's homes and a street's banks have tests of their own
 * (`land.test.ts`, `cash.test.ts`). */
type Kind = Exclude<IsleKind, 'property' | 'cash'>;
/** Each kind's tone, and the seed its own island is drawn from. */
const KINDS: Record<Kind, { tone: IsleTone; seed: string }> = {
	pensions: { tone: 'c2', seed: 'pensions' },
	investments: { tone: 'c4', seed: 'orchard11' },
	deposits: { tone: 'c5', seed: 'terrace0' }
};
const NAMES = Object.keys(KINDS) as Kind[];
const R = 3;

/** Made-up records: `falling` in size with a part that rose or fell, or `hidden`, all the same with nothing known. */
function records(count: number, how: 'rose' | 'fell' | 'hidden'): WorldThing[] {
	return Array.from({ length: count }, (_, i): WorldThing => {
		const id = `rec-${String(i)}`;
		const time = { pays: `${String(2026 + (i % 7))}-12-20`, gone: (i % 10) / 9 };
		if (how === 'hidden') return { id, part: 1, ...time, locked: i % 3 === 0 };
		const change = how === 'rose' ? { up: 0.3, down: 0 } : { up: 0, down: 0.3 };
		return { id, part: 0.9 ** (i * (count > 60 ? 0.3 : 1)), ...time, ...change, locked: i % 2 === 0 };
	});
}

function make(kind: Kind, things: WorldThing[], night = false): KindModel {
	const s = makeStuff(THREE, night);
	return MAKERS[kind](s, { things, r: R, tone: KINDS[kind].tone });
}

function meshes(model: KindModel): THREE.Mesh[] {
	const found: THREE.Mesh[] = [];
	model.node.traverse((part) => {
		if (part instanceof THREE.Mesh) found.push(part as THREE.Mesh);
	});
	return found;
}

const triangles = (model: KindModel): number =>
	meshes(model).reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0);

function corners(model: KindModel): number[] {
	return meshes(model).flatMap((mesh) => [...mesh.geometry.getAttribute('position').array]);
}

/** How far apart two things stand against the room they need, at 1 only just clear. Two towers in a street may share a
 * corner of their plots; deposits on two terraces are not on the same ground. */
function clearance(kind: Kind, model: KindModel): number {
	const all = Object.values(model.things);
	let least = Infinity;
	for (const [i, a] of all.entries()) {
		for (const b of all.slice(0, i)) {
			const [dx, dz] = [a.at[0] - b.at[0], a.at[2] - b.at[2]];
			if (kind === 'deposits' && Math.abs(a.at[1] - b.at[1]) > 0.02) continue;
			const needs = kind === 'investments' ? Math.max(a.r, b.r) : a.r + b.r;
			least = Math.min(least, Math.hypot(dx, dz) / needs);
		}
	}
	return least;
}

/** What a thing covers, seen from the front: every face that looks that way, laid flat. */
function frontOf(node: THREE.Object3D | null): number {
	let sum = 0;
	node?.traverse((part) => {
		if (!(part instanceof THREE.Mesh)) return;
		const at = (part as THREE.Mesh).geometry.getAttribute('position');
		for (let i = 0; i < at.count; i += 3) {
			const [ux, uy] = [at.getX(i + 1) - at.getX(i), at.getY(i + 1) - at.getY(i)];
			const [vx, vy] = [at.getX(i + 2) - at.getX(i), at.getY(i + 2) - at.getY(i)];
			sum += Math.max(0, ux * vy - uy * vx) / 2;
		}
	});
	return sum;
}

describe.each(NAMES)('MA-497: the island of %s', (kind) => {
	describe.each([1, 5, 30, 200])('with %i records', (count) => {
		it.each(['rose', 'fell', 'hidden'] as const)('gives every record a place of its own on the island: %s', (how) => {
			const model = make(kind, records(count, how));
			expect(Object.keys(model.things)).toHaveLength(count);
			const { tone, seed } = KINDS[kind];
			const land = isle(makeStuff(THREE, false), { tone, r: R, seed });
			for (const thing of Object.values(model.things)) {
				/* A tower's corner may stand over the edge; its middle, and all of anything else, stands on the land. */
				const margin = kind === 'investments' ? thing.r * 0.6 : thing.r;
				expect(land.inside(thing.at[0], thing.at[2], margin)).toBe(true);
				expect(thing.h).toBeGreaterThan(0);
				expect(thing.r).toBeGreaterThan(0);
			}
			expect(clearance(kind, model)).toBeGreaterThanOrEqual(1);
		});

		it.each([false, true])('stays light enough for a phone, night %s', (night) => {
			for (const how of ['rose', 'fell', 'hidden'] as const) {
				const model = make(kind, records(count, how), night);
				expect(triangles(model)).toBeLessThan(15_000);
				/* By day the land, its scene and one for each record; the smallest of a crowd share one. By night what glows
				 * on a record is a mesh of its own. */
				expect(meshes(model).length).toBeLessThanOrEqual(night ? 64 : Math.min(count, 32) + 3);
				expect(corners(model).every(Number.isFinite)).toBe(true);
			}
		});
	});

	it('is the same island for the same records', () => {
		const [one, two] = [make(kind, records(12, 'rose')), make(kind, records(12, 'rose'))];
		expect(corners(one)).toEqual(corners(two));
		expect(corners(make(kind, records(11, 'rose')))).not.toEqual(corners(one));
	});

	it('draws hidden amounts as things of one size', () => {
		const things = Object.values(make(kind, records(12, 'hidden')).things);
		const sizes = things.map((thing) => (kind === 'investments' ? frontOf(thing.node) : thing.r));
		/* The towers cover the same from the front (`investments.test.ts`); faces behind a face are counted here too. */
		expect(Math.max(...sizes) / Math.min(...sizes)).toBeLessThan(kind === 'investments' ? 1.3 : 1.0001);
	});

	it('draws a length true to the square root of its amount', () => {
		const model = make(kind, [
			{ id: 'whole', part: 1 },
			{ id: 'quarter', part: 0.25 }
		]);
		const [whole, quarter] = [model.things.whole, model.things.quarter];
		/* The two towers have shapes of their own, so their widths cannot be set side by side. */
		if (kind !== 'investments') expect((quarter?.r ?? 0) / (whole?.r ?? 1)).toBeCloseTo(0.5, 6);
		expect(quarter?.h).toBeLessThan(whole?.h ?? 0);
	});

	it('pours the smallest of a crowd into one bed, and leaves the great ones their own node', () => {
		const model = make(kind, records(200, 'rose'));
		const own = Object.values(model.things).filter(({ node }) => node);
		expect(own.length).toBeGreaterThan(8);
		expect(own.length).toBeLessThan(40);
		expect(model.things['rec-0']?.node).not.toBeNull();
		expect(model.things['rec-199']?.node).toBeNull();
		expect(model.node.getObjectByName('bed')).toBeDefined();
	});

	it('stands empty, with places for its chains, when there is no record', () => {
		const model = make(kind, []);
		expect(model.things).toEqual({});
		expect(model.hooks.length).toBeGreaterThan(1);
		expect(corners(model).every(Number.isFinite)).toBe(true);
	});

	it('still stands when a part is not a number', () => {
		const model = make(kind, [
			{ id: 'whole', part: 1 },
			{ id: 'odd', part: Number.NaN }
		]);
		expect(corners(model).every(Number.isFinite)).toBe(true);
	});
});

describe('MA-497: solids from loose corners', () => {
	const box = (solid: THREE.BufferGeometry): THREE.Box3 => {
		solid.computeBoundingBox();
		return solid.boundingBox ?? new THREE.Box3();
	};

	it('turns a face to look the way it is told', () => {
		const solid = heap(THREE).tri([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]).done();
		expect(solid.getAttribute('normal').getY(0)).toBe(1);
	});

	it('leaves no side of a strip looking inwards', () => {
		const left: Pair[] = [
			[-1, -1],
			[-1, 1]
		];
		const right: Pair[] = [
			[1, -1],
			[1, 1]
		];
		const solid = strip(THREE, left, right, 0, 1);
		const [at, normal] = [solid.getAttribute('position'), solid.getAttribute('normal')];
		for (let i = 0; i < at.count; i++) {
			const out = at.getX(i) * normal.getX(i) + (at.getY(i) - 0.5) * normal.getY(i) + at.getZ(i) * normal.getZ(i);
			expect(out).toBeGreaterThan(0);
		}
	});

	it('cuts and throws the same outline to the same height', () => {
		const outline: Pair[] = [
			[0.2, 0],
			[0.5, 0.5],
			[0, 1]
		];
		for (const solid of [gem(THREE, outline, 8), thrown(THREE, outline, 8)]) {
			expect(box(solid).max.y).toBeCloseTo(1, 6);
			expect(box(solid).max.x).toBeLessThanOrEqual(0.5 + 1e-6);
		}
	});

	it('reads an outline between its rings', () => {
		const outline: Pair[] = [
			[0, 0],
			[1, 1],
			[1, 2]
		];
		expect(wideAt(outline, 0.5)).toBe(0.5);
		expect(wideAt(outline, 9)).toBe(1);
		expect(between(outline, 0.5, 1.5)).toEqual([
			[0.5, 0.5],
			[1, 1],
			[1, 1.5]
		]);
		expect(faceOf(outline)).toBe(3);
	});

	it('says so when an entry is not there', () => {
		expect(() => nth([1, 2], 2)).toThrow(RangeError);
	});
});

describe('MA-497: a look and a place for each', () => {
	it('reads a length from an area, never past the largest', () => {
		expect(lengthOf({ id: 'a', part: 0.25 })).toBe(0.5);
		expect(lengthOf({ id: 'a', part: 4 })).toBe(1);
		expect(lengthOf({ id: 'a', part: -1 })).toBe(0);
	});

	it('never gives two near neighbours the same look', () => {
		const worn = looks(makeStuff(THREE, false), records(60, 'rose'), 7);
		expect(worn[0]).toBe(0);
		for (let i = 1; i < worn.length; i++) expect(worn.slice(Math.max(0, i - 6), i)).not.toContain(worn[i]);
	});

	it('finds a place for more things than it first has places to try', () => {
		const asks = Array.from({ length: 500 }, () => ({ size: 1, foot: 0.5, wide: 0.5, high: 1 }));
		const put = settle(asks, { from: 5, edge: () => 10, room: 0.05, blocks: [[0, 0, 3]] });
		expect(put).toHaveLength(500);
		expect(new Set(put.map(({ size }) => size)).size).toBe(1);
		for (const { x, z } of put) expect(Math.hypot(x, z)).toBeGreaterThan(3);
	});
});

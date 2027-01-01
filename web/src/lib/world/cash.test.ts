import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cash } from './cash.ts';
import { isle } from './land.ts';
import { makeStuff } from './stuff.ts';
import type { KindModel, ThingModel, WorldThing } from './types.ts';

const R = 3;
const STUFF = { day: makeStuff(THREE, false), night: makeStuff(THREE, true) };
const land = isle(STUFF.day, { tone: 'c3', r: R, seed: 'cash', bare: true });

/** Made-up accounts, every ninth of them money held as cash: falling in size, or `hidden`, all the same. */
function records(count: number, hidden = false): WorldThing[] {
	return Array.from({ length: count }, (_, i): WorldThing => ({
		id: `rec-${String(i)}`,
		what: i % 9 === 4 ? 'cash' : 'savings_account',
		where: i % 2 ? 'IN' : 'GB',
		part: hidden ? 1 : 0.9 ** (i * (count > 60 ? 0.3 : 1))
	}));
}
const make = (things: WorldThing[], o: { night?: boolean; hidden?: boolean } = {}): KindModel =>
	cash(STUFF[o.night ? 'night' : 'day'], { things, r: R, tone: 'c3', hidden: o.hidden ?? false });

function meshes(node: THREE.Object3D): THREE.Mesh[] {
	const found: THREE.Mesh[] = [];
	node.traverse((part) => {
		if (part instanceof THREE.Mesh) found.push(part as THREE.Mesh);
	});
	return found;
}
const corners = (node: THREE.Object3D): number[] =>
	meshes(node).flatMap((mesh) => [...mesh.geometry.getAttribute('position').array]);
const topOf = ({ node }: KindModel): number => new THREE.Box3().setFromObject(node).max.y;

/** How much of a picture's front is there, seen from straight ahead of it: its triangles laid on a fine grid. */
function frontOf({ node }: ThingModel): number {
	if (!node) return 0;
	const at = corners(node);
	const step = 0.01;
	const seen = new Set<string>();
	const n = (i: number): number => (at[i] ?? 0) / step;
	for (let i = 0; i < at.length; i += 9) {
		const [ax, ay, bx, by, cx, cy] = [n(i), n(i + 1), n(i + 3), n(i + 4), n(i + 6), n(i + 7)];
		const whole = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
		if (Math.abs(whole) < 1e-6) continue;
		for (let y = Math.floor(Math.min(ay, by, cy)); y < Math.max(ay, by, cy); y++)
			for (let x = Math.floor(Math.min(ax, bx, cx)); x < Math.max(ax, bx, cx); x++) {
				const [px, py] = [x + 0.5, y + 0.5];
				const u = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / whole;
				const v = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) / whole;
				const w = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) / whole;
				if (Math.min(u, v, w) >= 0) seen.add(`${String(x)},${String(y)}`);
			}
	}
	return seen.size * step * step;
}

describe('MA-503: the high street', () => {
	it.each([1, 2, 5, 12, 30, 200])('gives each of %i records a place of its own on the island', (count) => {
		for (const hidden of [false, true]) {
			const { things } = make(records(count, hidden), { hidden });
			const all = Object.values(things);
			expect(all).toHaveLength(count);
			for (const [i, a] of all.entries()) {
				expect(land.inside(a.at[0], a.at[2], a.r)).toBe(true);
				expect(a.h).toBeGreaterThan(0);
				expect(a.r).toBeGreaterThan(0);
				/* Side by side on one terrace, or on another one. */
				for (const b of all.slice(0, i)) {
					const apart = Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]);
					expect(a.at[1] === b.at[1] ? apart / (a.r + b.r) : apart / Math.min(a.r, b.r)).toBeGreaterThan(0.95);
				}
			}
		}
	});

	it('finds a place for more than it has air for', () => {
		const { node, things } = make(records(700, true), { hidden: true });
		expect(Object.keys(things)).toHaveLength(700);
		for (const { at, r } of Object.values(things)) expect(land.inside(at[0], at[2], r)).toBe(true);
		expect(corners(node).every(Number.isFinite)).toBe(true);
	});

	it('stands the largest at the head of the avenue, and the smaller nearer and lower', () => {
		const { things } = make(records(17).reverse());
		const [first, last] = [things['rec-0'], things['rec-16']];
		expect(first?.at[0]).toBe(0);
		for (const thing of Object.values(things)) {
			expect(thing.at[1]).toBeLessThanOrEqual(first?.at[1] ?? 0);
			expect(thing.at[1]).toBeGreaterThanOrEqual(last?.at[1] ?? Infinity);
		}
		expect(last?.at[2]).toBeGreaterThan(first?.at[2] ?? Infinity);
	});

	it('draws a front whose area is true to its amount, whatever stands there', () => {
		const { things } = make([
			{ id: 'whole', part: 1 },
			{ id: 'half', part: 0.5, what: 'cash' },
			{ id: 'quarter', part: 0.25, where: 'IN' }
		]);
		const area = (id: string): number => (things[id] ? frontOf(things[id]) : 0);
		/* A branch that is turned a little to the square shows a little of its side as well. */
		expect(area('half') / area('whole')).toBeCloseTo(0.5, 1);
		expect(area('quarter') / area('whole')).toBeCloseTo(0.25, 1);
	});

	it('draws one that is worth nothing, or is no number, as the smallest', () => {
		const model = make([
			{ id: 'whole', part: 1 },
			{ id: 'odd', part: Number.NaN },
			{ id: 'none', part: 0 }
		]);
		expect(corners(model.node).every(Number.isFinite)).toBe(true);
		for (const id of ['odd', 'none']) {
			expect(model.things[id]?.r).toBeGreaterThan(0);
			expect(model.things[id]?.r).toBeLessThan((model.things.whole?.r ?? 0) * 0.1);
		}
	});

	it('with amounts hidden, stands them by id, each with a front of one size', () => {
		const things = records(7, true);
		const model = make(things, { hidden: true });
		expect(corners(make([...things].reverse(), { hidden: true }).node)).toEqual(corners(model.node));
		const areas = Object.values(model.things).map(frontOf);
		expect(Math.max(...areas) / Math.min(...areas)).toBeLessThan(1.15);
	});

	it('is the same island for the same records, and another for others', () => {
		const first = corners(make(records(12)).node);
		expect(corners(make(records(12)).node)).toEqual(first);
		expect(corners(make(records(11)).node)).not.toEqual(first);
	});

	it('never stands two branches with the same front side by side', () => {
		const same = Array.from({ length: 9 }, (_, i): WorldThing => ({ id: `a${String(i)}`, part: 1 }));
		const shapes = Object.values(make(same).things).map(({ h, r }) => (h / r).toFixed(3));
		for (const [i, shape] of shapes.entries()) expect(shape).not.toBe(shapes[i + 1]);
	});
});

describe('MA-503: the street as the world needs it', () => {
	it.each([1, 5, 12, 25, 30, 200])('stays light enough for a phone with %i records', (count) => {
		for (const night of [false, true]) {
			const all = meshes(make(records(count), { night }).node);
			const triangles = all.reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0);
			expect(triangles).toBeLessThan(18_500);
			/* The land, its street and one for each; at night the few that are large have a second, for what is lit. */
			expect(all.length).toBeLessThanOrEqual(Math.min(count, 30) + 3 + (night ? 7 : 0));
		}
	});

	it('pours the smallest of a crowd into one bed, and leaves the great ones a node of their own', () => {
		const { node, things } = make(records(200));
		expect(Object.values(things).filter((thing) => thing.node)).toHaveLength(10);
		expect(things['rec-0']?.node).not.toBeNull();
		expect(things['rec-199']?.node).toBeNull();
		expect(node.getObjectByName('bed')).toBeDefined();
		expect(make(records(40)).node.getObjectByName('bed')).toBeUndefined();
	});

	it('lights a window of every branch at night, with or without a mesh of its own', () => {
		const brightest = (model: KindModel): number =>
			Math.max(
				...Object.values(model.things).flatMap(({ node }) =>
					node ? meshes(node).flatMap((mesh) => [...mesh.geometry.getAttribute('color').array]) : []
				)
			);
		expect(brightest(make(records(12), { night: true }))).toBeGreaterThan(1.2);
		expect(brightest(make(records(12)))).toBeLessThanOrEqual(1);
		const few = make(records(3), { night: true }).things['rec-0']?.node;
		expect(few && meshes(few).some(({ material }) => material === STUFF.night.skins[1])).toBe(true);
	});

	it('is framed as it was before there was a street: no lower than the camera has always been told', () => {
		for (const count of [0, 1, 5, 17, 200]) expect(topOf(make(records(count)))).toBeGreaterThanOrEqual((2.99 * R) / 5);
		expect(topOf(make(records(200, true), { hidden: true }))).toBeCloseTo((2.2 * R) / 5, 5);
	});

	it('stands empty, with places for its chains, when there is no record', () => {
		const { node, hooks, things } = make([]);
		expect(things).toEqual({});
		expect(hooks.length).toBeGreaterThan(1);
		expect(corners(node).every(Number.isFinite)).toBe(true);
	});
});

import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { DepositWhat } from '#lib/wealth/what.ts';
import { deposits } from './deposits.ts';
import { makeStuff } from './stuff.ts';
import { unevenness } from './testing.ts';
import type { ThingModel, WorldThing } from './types.ts';

const NOW = '2026-12-02';
const S = makeStuff(THREE, false);
const model = (things: WorldThing[], o: { now?: string; hidden?: boolean; night?: boolean } = {}) =>
	deposits(o.night ? makeStuff(THREE, true) : S, {
		things,
		r: 3,
		tone: 'c5',
		now: o.now ?? NOW,
		hidden: o.hidden ?? false
	});
const make = (things: WorldThing[], now = NOW) => model(things, { now }).things;

/** One with its flag is taller than one without. */
const heightOf = (things: WorldThing[], id: string, now = NOW): number => make(things, now)[id]?.h ?? 0;

const WHATS: readonly DepositWhat[] = [
	'fixed_deposit',
	'fixed_saver',
	'mis',
	'kvp',
	'ppf',
	'life_policy',
	'ulip',
	'rent_deposit'
];
const KINDS = WHATS.map((what, i): WorldThing => ({
	id: what,
	what,
	where: 'IN',
	part: 0.9 ** i,
	pays: `${String(2026 + (i % 4))}-06-01`
}));
const nodeOf = (thing: ThingModel | undefined): THREE.Object3D => thing?.node ?? new THREE.Object3D();
/** What its own node is made of. */
function meshes(thing: ThingModel | undefined): THREE.Mesh[] {
	const found: THREE.Mesh[] = [];
	nodeOf(thing).traverse((part) => {
		if (part instanceof THREE.Mesh) found.push(part as THREE.Mesh);
	});
	return found;
}
const triangles = (thing: ThingModel | undefined): number =>
	meshes(thing).reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count / 3, 0);

describe('MA-497: the terraces', () => {
	it('stands the soonest lowest and nearest, and one with no day at the top', () => {
		const things = make([
			{ id: 'none', part: 1 },
			{ id: 'later', part: 0.9, pays: '2035-01-01' },
			{ id: 'soon', part: 0.8, pays: '2030-01-01' },
			{ id: 'second', part: 0.7, pays: '2028-01-01' },
			{ id: 'next', part: 0.6, pays: '2027-06-01' },
			{ id: 'now', part: 0.5, pays: '2026-12-20' }
		]);
		const climb = ['now', 'next', 'second', 'soon', 'later', 'none'].map((id) => things[id]?.at ?? [0, 0, 0]);
		for (let i = 1; i < climb.length; i++) {
			expect(climb[i]?.[1]).toBeGreaterThan(climb[i - 1]?.[1] ?? Infinity);
			expect(climb[i]?.[2]).toBeLessThan(climb[i - 1]?.[2] ?? -Infinity);
		}
	});

	it('flies a flag from one that pays within the month, and takes it down the day after', () => {
		const one: WorldThing[] = [{ id: 'a', part: 1, pays: '2026-12-20', gone: 0.9 }];
		const plain = heightOf(one, 'a', '2026-11-01');
		expect(heightOf(one, 'a', '2026-12-02')).toBeGreaterThan(plain * 1.3);
		expect(heightOf(one, 'a', '2026-12-20')).toBeGreaterThan(plain * 1.3);
		expect(heightOf(one, 'a', '2026-12-21')).toBe(plain);
	});

	it('keeps a thing of its own for a small one in a crowd that is about to pay', () => {
		const crowd = Array.from({ length: 60 }, (_, i): WorldThing => ({ id: `d${String(i)}`, part: 0.95 ** i }));
		crowd[55] = { id: 'd55', part: 0.05, pays: '2026-12-10' };
		const things = make(crowd);
		expect(things.d55?.node).not.toBeNull();
		expect(things.d56?.node).toBeNull();
	});

	it('takes the reader’s own day when it is given none', () => {
		const things: WorldThing[] = [{ id: 'a', part: 1, pays: new Date().toISOString().slice(0, 10) }];
		const flown = deposits(makeStuff(THREE, false), { things, r: 3, tone: 'c5' }).things.a;
		expect(flown?.h).toBeGreaterThan(heightOf(things, 'a', '2020-01-01') * 1.3);
	});

	it('closes a ring of gold to exactly how far its term has gone', () => {
		/* By night the ring is all that shines by itself. */
		const shining = (gone: number): number => {
			const s = makeStuff(THREE, true);
			const { things } = deposits(s, { things: [{ id: 'a', part: 1, gone }], r: 3, tone: 'c5', now: NOW });
			const ring = meshes(things.a).find(({ material }) => material === s.skins[1]);
			const at = ring?.geometry.getAttribute('position');
			const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
			let sum = 0;
			for (let i = 0; at && i < at.count; i += 3) {
				a.fromBufferAttribute(at, i);
				b.fromBufferAttribute(at, i + 1).sub(a);
				c.fromBufferAttribute(at, i + 2).sub(a);
				sum += Math.max(0, b.cross(c).z);
			}
			return sum;
		};
		expect(shining(0)).toBe(0);
		expect(shining(0.5) / shining(1)).toBeCloseTo(0.5, 2);
		expect(shining(0.25) / shining(1)).toBeCloseTo(0.25, 2);
	});
});

/** How far one is turned to the middle of the hill. */
const turn = (x: number): number => (x / 3) * 0.35;

describe('MA-503: on the terraces stands the thing each record is', () => {
	it('gives every one a front true to its amount, whatever its shape', () => {
		expect(unevenness(KINDS, make(KINDS), turn)).toBeLessThan(1.05);
	});

	it.each([
		['whole and plain', {}],
		['with a padlock or a medal for its term', { locked: true }],
		['one of a crowd', { gone: 0.6 }]
	])('R1-f403: %s, a front is true to its amount', (_, more) => {
		for (const what of WHATS) {
			const things = Array.from({ length: 34 }, (_, i) => ({ id: `d${String(i)}`, what, part: 0.97 ** i, ...more }));
			expect(unevenness(things, make(things), turn), what).toBeLessThan(1.05);
		}
	});

	it('R1-f402: one that pays within the month is as large as an equal one, its flag over it', () => {
		for (const what of WHATS) {
			const things = ['2026-12-10', '2027-11-09'].map((pays) => ({ id: pays, what, part: 1, pays }));
			const { '2026-12-10': near, '2027-11-09': far } = make(things);
			expect(near?.r).toBe(far?.r);
			expect(near?.h).toBeGreaterThan(far?.h ?? Infinity);
		}
	});

	it('R1-f408: the day is the household’s: half past midnight in British Summer Time is the next day', () => {
		vi.useFakeTimers({ now: new Date('2027-05-31T23:30:00Z') });
		try {
			const days = ['2027-05-31', '2027-06-01'].map((pays) => ({ id: pays, part: 1, pays }));
			const all = deposits(S, { things: days, r: 3, tone: 'c5' }).things;
			expect(all['2027-06-01']?.h).toBeGreaterThan((all['2027-05-31']?.h ?? Infinity) * 1.05);
		} finally {
			vi.useRealTimers();
		}
	});

	it('draws a safe where nobody says what a record is', () => {
		const [said, unsaid] = [make([{ id: 'a', part: 1, what: 'fixed_deposit' }]), make([{ id: 'a', part: 1 }])];
		expect(triangles(unsaid.a)).toBe(triangles(said.a));
		expect(triangles(make([{ id: 'a', part: 1, what: 'ppf' }]).a)).not.toBe(triangles(said.a));
	});

	it('locks what cannot be reached yet', () => {
		const one = (locked: boolean): number => triangles(make([{ id: 'a', part: 1, locked }]).a);
		expect(one(true)).toBeGreaterThan(one(false));
	});

	it('with amounts hidden covers as much with each, and stands them by their days and not as they came', () => {
		const things = KINDS.map((thing) => ({ ...thing, part: 1 }));
		const there = (given: WorldThing[]) =>
			Object.entries(model(given, { hidden: true }).things)
				.map(([id, { at, h, r }]) => ({ id, at, h, r }))
				.sort((a, b) => (a.id < b.id ? -1 : 1));
		expect(there(things.toReversed())).toEqual(there(things));
	});

	it('stands nothing in anything else, however many there are, and keeps their steps clear of one another', () => {
		for (const count of [9, 36, 90]) {
			const crowd = Array.from({ length: count }, (_, i): WorldThing => ({
				id: `d${String(i)}`,
				what: WHATS[i % WHATS.length] ?? 'mis',
				part: 0.97 ** i,
				pays: `${String(2026 + (i % 5))}-03-01`
			}));
			const all = Object.values(make(crowd));
			expect(all).toHaveLength(count);
			for (const [i, a] of all.entries())
				for (const b of all.slice(0, i)) {
					if (Math.abs(a.at[1] - b.at[1]) > 0.02) continue;
					expect(Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2])).toBeGreaterThanOrEqual((a.r + b.r) * 0.9999);
				}
		}
	});

	it('is as high as its pavilion, which is what the camera frames it by', () => {
		const { node } = model(KINDS);
		const top = (part: THREE.Object3D | undefined): number =>
			new THREE.Box3().setFromObject(part ?? new THREE.Object3D()).max.y;
		expect(top(node)).toBe(top(node.getObjectByName('hill')));
	});
});

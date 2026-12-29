import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { deposits } from './deposits.ts';
import { makeStuff } from './stuff.ts';
import type { WorldThing } from './types.ts';

const NOW = '2026-12-02';
const make = (things: WorldThing[], now = NOW) =>
	deposits(makeStuff(THREE, false), { things, r: 3, tone: 'c5', now }).things;

/** A jar with its flag is taller than one without. */
const heightOf = (things: WorldThing[], id: string, now = NOW): number => make(things, now)[id]?.h ?? 0;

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

	it('keeps a jar of its own for a small one in a crowd that is about to pay', () => {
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

	it('fills a jar to exactly how far its term has gone', () => {
		const s = makeStuff(THREE, false);
		const { things } = deposits(s, { things: [{ id: 'a', part: 1, gone: 0.5 }], r: 3, tone: 'c5', now: NOW });
		const jar = things.a;
		const mesh = jar?.node?.children[0] as THREE.Mesh;
		const [at, colour] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('color')];
		const clay = s.paint('c5');
		/* The dark clay ends in the plain clay, at half the height of the jar's neck. */
		const ends = Array.from({ length: at.count }, (_, i) => i)
			.filter((i) => Math.abs(colour.getX(i) - clay.r) < 1e-6 && Math.abs(colour.getZ(i) - clay.b) < 1e-6)
			.map((i) => at.getY(i) / (2 * (jar?.r ?? 1)));
		expect(Math.min(...ends)).toBeCloseTo(0.41, 5);
	});
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { investments } from './investments.ts';
import { makeStuff } from './stuff.ts';
import type { WorldThing } from './types.ts';

const plant = (thing: Omit<WorldThing, 'id'>, night = false) =>
	investments(makeStuff(THREE, night), { things: [{ id: 'a', ...thing }], r: 3, tone: 'c4' }).things.a;

/** Where the fresh green of a crown begins and where the crown ends, as heights. */
function green(thing: Omit<WorldThing, 'id'>, night = false): { from: number; to: number } | null {
	const mesh = plant(thing, night)?.node?.children[0] as THREE.Mesh;
	const [at, colour] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('color')];
	const heights = Array.from({ length: at.count }, (_, i) => i)
		.filter((i) => colour.getY(i) > colour.getX(i) * 1.05)
		.map((i) => at.getY(i));
	return heights.length ? { from: Math.min(...heights), to: Math.max(...heights) } : null;
}

describe('MA-497: the garden', () => {
	it.each([false, true])('greens exactly the part of the crown that rose, night %s', (night) => {
		const whole = green({ part: 1, up: 1 }, night);
		const part = green({ part: 1, up: 0.25 }, night);
		if (!whole || !part) throw new Error('No green in either crown.');
		expect((part.to - part.from) / (whole.to - whole.from)).toBeCloseTo(0.25, 5);
		expect(green({ part: 1, up: 0, down: 0.2 }, night)).toBeNull();
		expect(green({ part: 1 }, night)).toBeNull();
	});

	it('stands bare wood over the crown as high as what it fell by', () => {
		const [still, half, whole] = [0, 0.5, 1].map((down) => plant({ part: 1, up: 0, down })?.h ?? 0);
		if (still === undefined || half === undefined || whole === undefined) throw new Error('No tree.');
		expect(half).toBeGreaterThan(still);
		expect((half - still) / (whole - still)).toBeCloseTo(0.5, 5);
	});

	it('draws one that is worth nothing as a bare tree', () => {
		const bare = plant({ part: 0, up: 0, down: 0 });
		expect(bare?.h).toBeGreaterThan(0);
		expect(bare?.r).toBeLessThan(plant({ part: 1 })?.r ?? 0);
	});

	it('stands the largest at the head of the walk, behind all the others', () => {
		const things = Array.from({ length: 12 }, (_, i): WorldThing => ({ id: `t${String(i)}`, part: 0.8 ** i }));
		const made = investments(makeStuff(THREE, false), { things, r: 3, tone: 'c4' }).things;
		const [first, ...rest] = Object.values(made);
		expect(first?.at[0]).toBe(0);
		for (const tree of rest.slice(2)) expect(tree.at[2]).toBeGreaterThan(first?.at[2] ?? 0);
	});
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { PensionWhat } from '#lib/wealth/what.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { Gated } from '../pension-shapes.ts';
import { PENSIONS } from './pensions.ts';
import { alone } from './things.ts';
import type { ThingLook } from './things.ts';

const [DAY, NIGHT] = [makeStuff(THREE, false), makeStuff(THREE, true)];
const WHATS = Object.keys(PENSIONS) as PensionWhat[];

function draw(what: PensionWhat, look: ThingLook & Gated = {}, s = DAY) {
	const { node } = alone(s, what, look);
	const meshes: THREE.Mesh[] = [];
	node.traverse((one) => {
		if (one instanceof THREE.Mesh) meshes.push(one as THREE.Mesh);
	});
	const all = (name: string) => meshes.flatMap((mesh) => [...mesh.geometry.getAttribute(name).array]);
	const corners = all('position');
	return {
		corners,
		colours: all('color'),
		triangles: corners.length / 9,
		box: new THREE.Box3().setFromObject(node),
		meshes
	};
}

describe.each(WHATS)('MA-503: a %s behind its gate', (what) => {
	it('is shut until it can be reached, and then its gate stands open', () => {
		const shut = draw(what, { lock: true });
		expect(draw(what).corners).toEqual(shut.corners);
		/* An open leaf comes out towards us. */
		expect(draw(what, { lock: false }).box.max.z).toBeGreaterThan(shut.box.max.z + 0.1);
	});
	it('has its age on the sun, and no number for an age no gate would open at', () => {
		const bare = draw(what).triangles;
		for (const age of [undefined, 0, 100, Number.NaN]) expect(draw(what, { age }).triangles).toBe(bare);
		const said = [13, 24, 57, 68, 90].map((age) => draw(what, { age }));
		for (const { triangles } of said) expect(triangles).toBeGreaterThan(bare);
		expect(new Set(said.map(({ corners }) => corners.join())).size).toBe(said.length);
	});
	it('has no lost corner whatever its age, and fewer of them where many stand', () => {
		for (const age of [13, 24, 57, 68, 90]) {
			const [whole, plain] = [draw(what, { age }), draw(what, { age, plain: true })];
			expect(plain.corners.every(Number.isFinite)).toBe(true);
			expect(plain.triangles).toBeLessThan(whole.triangles * 0.8);
		}
	});
	it('is told from another of its type by its cloth and by the side of its gate', () => {
		const [first, second] = [draw(what, { look: 0 }), draw(what, { look: 1 })];
		expect(second.corners).not.toEqual(first.corners);
		const cloth = what === 'workplace_pension' ? second : draw(what, { look: 2 });
		expect(cloth.colours).not.toEqual(first.colours);
		expect(draw(what, { look: 1, side: 1 }).corners).not.toEqual(second.corners);
		expect(draw(what, { look: 3 }).colours).toEqual(first.colours);
	});
	it('swings, and comes to rest', () => {
		const rest = draw(what).corners;
		for (const t of [0, 0.5]) expect(draw(what, { t }).corners).not.toEqual(rest);
		expect(draw(what, { t: 1 }).corners).toEqual(rest);
		const { move } = PENSIONS[what];
		expect([-1, 0.5, 2].map((t) => move?.(t))).toEqual([0, 0.5, 1]);
	});
	it('has a lit sun at night, and nothing lit by itself by day', () => {
		expect(draw(what, {}, DAY).meshes).toHaveLength(1);
		expect(draw(what, {}, NIGHT).meshes).toHaveLength(2);
		expect(draw(what, { low: true }, NIGHT).meshes).toHaveLength(2);
	});
	it('keeps its type and its gate in a crowd, in under 120 triangles', () => {
		const low = draw(what, { low: true, look: 2 });
		expect(low.triangles).toBeLessThan(120);
		expect(low.box.max.y).toBeGreaterThan(1.5);
		expect(low.box.max.z).toBeGreaterThan(0.9);
	});
});

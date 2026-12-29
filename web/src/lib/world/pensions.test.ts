import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { pensions } from './pensions.ts';
import { makeStuff } from './stuff.ts';
import type { KindModel, WorldThing } from './types.ts';

const three: WorldThing[] = [
	{ id: 'great', part: 1 },
	{ id: 'middle', part: 0.5 },
	{ id: 'small', part: 0.2 }
];

function make(things: WorldThing[], night: boolean): { model: KindModel; skins: THREE.Material[] } {
	const s = makeStuff(THREE, night);
	return { model: pensions(s, { things, r: 3, tone: 'c2' }), skins: s.skins };
}
const beamOf = (model: KindModel, id: string) => model.things[id]?.node?.getObjectByName('beam');

describe('MA-497: the lighthouses', () => {
	it('sends a beam from the largest that is open, at night only', () => {
		expect(make(three, false).model.node.getObjectByName('beam')).toBeUndefined();
		const { model } = make(three, true);
		expect(beamOf(model, 'great')).toBeDefined();
		expect(beamOf(model, 'middle')).toBeUndefined();
	});

	it('closes the lamp of one that is locked, so that the next one has the beam', () => {
		const { model } = make(
			three.map((thing) => ({ ...thing, locked: thing.id === 'great' })),
			true
		);
		expect(beamOf(model, 'great')).toBeUndefined();
		expect(beamOf(model, 'middle')).toBeDefined();
	});

	it('puts the beam out when its tower is faded, and never lets it be measured or picked', () => {
		const { model, skins } = make(three, true);
		const beam = beamOf(model, 'great') as THREE.Mesh;
		const own = beam.material;
		beam.material = new THREE.MeshLambertMaterial();
		expect(beam.visible).toBe(false);
		expect(beam.material).toBe(own);
		beam.material = skins[0] ?? own;
		expect(beam.visible).toBe(true);
		const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 50), new THREE.Vector3(0, 0, -1));
		expect(ray.intersectObject(beam)).toEqual([]);
		const { min, max } = new THREE.Box3().setFromObject(model.node);
		expect(max.x - min.x).toBeLessThan(8);
	});

	it('stands the largest on its shelf of rock while there are few', () => {
		expect(make(three, false).model.things.great?.at[1]).toBeGreaterThan(0);
		const many = Array.from({ length: 12 }, (_, i) => ({ id: `p${String(i)}`, part: 1 }));
		expect(make(many, false).model.things.p0?.at[1]).toBe(0);
	});
});

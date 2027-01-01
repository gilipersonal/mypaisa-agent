import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { crowned, topsOf } from './tops.ts';
import type { IsleKind, Spot, ThingModel, WorldThing } from './types.ts';

/** A seat two wide and one high with a back three high at its left, standing at x. */
function chair(x: number): ThingModel {
	const node = new three.Group();
	node.position.set(x, 0, 0);
	const seat = new three.Mesh(new three.BoxGeometry(2, 1, 1).translate(0, 0.5, 0));
	const back = new three.Mesh(new three.BoxGeometry(0.4, 3, 1).translate(-0.8, 1.5, 0));
	node.add(seat, back);
	return { at: [x, 0, 0], h: 3, r: 1, node };
}
const top = (id: IsleKind, thing: ThingModel, more: Partial<WorldThing> = {}) =>
	topsOf(three, { id, tone: 'c1', label: '', part: 1, things: [{ id: 'one', part: 1, ...more }] }, { one: thing }).get(
		'one'
	);

describe('where a plate’s pole ends on a thing', () => {
	it('MA-503: on its highest point, not its middle, wherever it stands', () => {
		for (const x of [0, 3]) expect(top('cash', chair(x))?.across).toBeCloseTo(-0.8, 6);
		expect(top('cash', chair(0))).toEqual({ across: expect.any(Number) as number, forward: 0 });
	});

	it('MA-503: a plate under a home or a garden gate is under its front; of the rest, at its foot', () => {
		expect(top('property', chair(0))?.forward).toBeCloseTo(0.5, 6);
		expect(top('pensions', chair(0))?.forward).toBeCloseTo(0.5, 6);
		expect(top('investments', chair(0))?.forward).toBe(0);
	});

	it('MA-503: a pole from the side meets the upper half of a tower, and its back of a chair far to the right', () => {
		expect(top('property', chair(0))?.sides).toBeUndefined();
		const [left, right] = top('investments', chair(0))?.sides ?? [];
		expect(left).toBeCloseTo(-1, 6);
		expect(right).toBeCloseTo(-0.6, 6);
		const leaning = chair(2);
		const arm = new three.Mesh(new three.BoxGeometry(1.8, 0.1, 1).translate(0, 1.9, 0));
		leaning.node?.add(arm);
		expect(top('pensions', leaning, { what: 'sipp' })?.sides?.[1]).toBeCloseTo(0.9, 6);
		expect(top('pensions', leaning, { what: 'workplace_pension' })?.sides?.[1]).toBeCloseTo(-0.6, 6);
	});

	it('MA-503: one of many poured into a bed has none, nor has one with nothing in it', () => {
		expect(top('cash', { ...chair(0), node: null })).toBeUndefined();
		expect(top('cash', { ...chair(0), node: new three.Group() })).toBeUndefined();
		const isle = { id: 'cash', tone: 'c3', label: '', part: 1, things: [{ id: 'gone', part: 1 }] } as const;
		expect(topsOf(three, { ...isle, things: [...isle.things] }, {}).size).toBe(0);
	});

	it('MA-503: a place takes them as parts of its own half width', () => {
		const spot: Spot = {
			x: 100, y: 10, seen: true, front: true, size: 20,
			box: { l: 80, t: 10, r: 120, b: 50 }, low: { x: 100, y: 50 }
		}; // prettier-ignore
		expect(crowned(spot, { across: -0.5, forward: 1, sides: [-1, 0.25] })).toEqual({
			...spot,
			x: 90,
			box: { l: 80, t: 10, r: 105, b: 60 }
		});
		expect(crowned(spot, { across: 0.1, forward: 0 })).toEqual({ ...spot, x: 102 });
	});
});

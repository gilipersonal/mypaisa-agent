import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { debtThing } from '#lib/world/debts.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import { EVERY, lookOn } from './every.ts';
import { flatOf, flatSquare } from './flat.ts';
import { EYE, FAR, LENS, PITCH, hookOf, shareOf, sideOf, topOf } from './lens.ts';

/** Every home a loan can have bought, in each country. */
const HOMES = (['house', 'flat', 'villa', 'plot'] as const).flatMap((form) =>
	['GB', 'IN'].flatMap((where) =>
		(
			[
				['mortgage', 0],
				['home_loan', 0],
				['home_loan', 1]
			] as const
		).map(([what, nth]) => ({ what, nth, tone: 'c2' as const, where, form }))
	)
);
const said = (look: object): string => JSON.stringify(look);

/** The lens as `solid.ts` sets it up. */
function camera(): three.PerspectiveCamera {
	const eye = new three.PerspectiveCamera(LENS, 1, 1, 60);
	eye.position.set(0, EYE + Math.sin(PITCH) * FAR, Math.cos(PITCH) * FAR);
	eye.lookAt(0, EYE, 0);
	eye.updateMatrixWorld(true);
	return eye;
}
const seenAt = (height: number): number => (1 - new three.Vector3(0, height, 0).project(camera()).y) / 2;

describe('where a thing stands in its square', () => {
	it('MA-496: a height is said where the lens shows it', () => {
		for (const height of [-2.51, -0.35, 0, 1.4, 3.9, 5]) expect(shareOf(height)).toBeCloseTo(seenAt(height), 5);
	});

	it('MA-496: every thing is as tall as is said of it before it is there, so its plate never moves', () => {
		const s = makeStuff(three, false);
		for (const look of [...EVERY, ...HOMES]) {
			const { top, hook } = debtThing(s, look);
			expect(Math.abs(topOf(look) - (0.5 - seenAt(top))), said(look)).toBeLessThan(0.015);
			expect(hookOf(look).x).toBe(0.5);
			if (look.what !== 'credit_card') expect(hookOf(look).y).toBeCloseTo(seenAt(hook[1]), 5);
		}
	});

	it('MA-496: every thing is whole in its square from every side', () => {
		const eye = camera();
		const s = makeStuff(three, false);
		const at = new three.Vector3();
		for (const look of EVERY) {
			const { node } = debtThing(s, look);
			let far = 0;
			for (let side = 0; side < 16; side++) {
				node.rotation.y = sideOf(look) + (side * Math.PI) / 8;
				node.updateMatrixWorld(true);
				node.traverse((one) => {
					if (!(one instanceof three.Mesh)) return;
					const mesh = one as three.Mesh;
					const corners = mesh.geometry.getAttribute('position');
					for (let i = 0; i < corners.count; i++) {
						at.fromBufferAttribute(corners, i).applyMatrix4(mesh.matrixWorld).project(eye);
						far = Math.max(far, Math.abs(at.x), Math.abs(at.y));
					}
				});
			}
			expect(far, said(look)).toBeLessThan(1);
			expect(far, said(look)).toBeGreaterThan(0.7);
		}
	});

	it('MA-496: the ring of a flat one is where the ring of the solid one is', () => {
		const house = lookOn('house');
		const [x, y, side] = flatSquare(false);
		expect(-x / side).toBeCloseTo(hookOf(house).x, 5);
		const ring = flatOf({ ...house, pale: false, night: false, small: false }).find(({ at }) => at.class === 'l-ring');
		expect(ring?.at.d).toContain('M-4 75');
		expect((80 - y) / side).toBeCloseTo(hookOf(house).y, 5);
	});
});

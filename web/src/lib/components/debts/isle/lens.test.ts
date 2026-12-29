import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { debtThing } from '#lib/world/debts.ts';
import { makeStuff } from '#lib/world/stuff.ts';
import type { DebtWhat } from '../parts.ts';
import { flatOf, flatSquare } from './flat.ts';
import { EYE, FAR, LENS, PITCH, SIDE, TALL, hookOf, shareOf, topOf } from './lens.ts';

const ALL = Object.keys(SIDE) as DebtWhat[];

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
		for (const what of ALL) {
			const { top, hook } = debtThing(s, { what, tone: 'c2' });
			expect(TALL[what], what).toBeCloseTo(top, 1);
			expect(topOf(what)).toBeCloseTo(0.5 - seenAt(top), 1);
			expect(hookOf(what).x).toBe(0.5);
			if (what !== 'raft') expect(hookOf(what).y).toBeCloseTo(seenAt(hook[1]), 5);
		}
	});

	it('MA-496: every thing is whole in its square from every side', () => {
		const eye = camera();
		const s = makeStuff(three, false);
		const at = new three.Vector3();
		for (const what of ALL) {
			const { node } = debtThing(s, { what, tone: 'c2' });
			let far = 0;
			for (let side = 0; side < 16; side++) {
				node.rotation.y = SIDE[what] + (side * Math.PI) / 8;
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
			expect(far, what).toBeLessThan(1);
			expect(far, what).toBeGreaterThan(0.7);
		}
	});

	it('MA-496: the ring of a flat one is where the ring of the solid one is', () => {
		const [x, y, side] = flatSquare(false);
		expect(-x / side).toBeCloseTo(hookOf('house').x, 5);
		const ring = flatOf('house').find(({ paint }) => paint === 'ring');
		expect(ring?.d).toContain('M-4 75');
		expect((80 - y) / side).toBeCloseTo(hookOf('house').y, 5);
	});
});

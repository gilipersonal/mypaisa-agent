/** The solids of the ground and of the homes (MA-497), sewn from loose corners. three.js is passed in, never imported. */
import type * as THREE from 'three';
import type { Three } from './types.ts';

export const PI = Math.PI;
export const TAU = PI * 2;

export type Corner = [number, number, number];
export type Triangle = readonly [Corner, Corner, Corner];
export type Spread = (most: number) => number;

/** An item of a ring: past its end it comes round again. */
export function round<X>(list: readonly X[], i: number): X {
	const item = list[i % list.length];
	if (item === undefined) throw new Error('An empty ring has no corners.');
	return item;
}

/** A number either side of nothing, `most` at the furthest. */
export function spreadOf(die: () => number): Spread {
	return (most) => (die() - 0.5) * 2 * most;
}

export function solidOf(T: Three, triangles: readonly Triangle[]): THREE.BufferGeometry {
	const geometry = new T.BufferGeometry();
	geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(triangles.flat(2)), 3));
	geometry.computeVertexNormals();
	return geometry;
}

/** The skin between two rings of corners, the upper first, both going the same way round and of any two lengths. */
export function sew(upper: readonly Corner[], lower: readonly Corner[]): Triangle[] {
	const skin: Triangle[] = [];
	const [n, m] = [upper.length, lower.length];
	let i = 0;
	let j = 0;
	while (i < n || j < m) {
		const a = round(upper, i);
		const b = round(lower, j);
		if (i < n && (j >= m || (i + 1) / n <= (j + 1) / m)) {
			skin.push([a, round(upper, i + 1), b]);
			i++;
		} else {
			skin.push([a, round(lower, j + 1), b]);
			j++;
		}
	}
	return skin;
}

/** The skin that closes a ring at one point. */
export function close(ring: readonly Corner[], to: Corner): Triangle[] {
	return ring.map((corner, i) => [corner, round(ring, i + 1), to]);
}

/** What a flat outline of [x, z] corners covers. */
export function areaOf(outline: readonly (readonly [number, number])[]): number {
	const twice = outline.reduce((sum, [x, z], i) => {
		const [nx, nz] = round(outline, i + 1);
		return sum + x * nz - nx * z;
	}, 0);
	return Math.abs(twice / 2);
}

/** The height a triangle has over [x, z], or null beside it. */
export function heightOver([a, b, c]: Triangle, x: number, z: number): number | null {
	const whole = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
	if (Math.abs(whole) < 1e-9) return null;
	const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / whole;
	const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / whole;
	const w = 1 - u - v;
	return Math.min(u, v, w) < -1e-6 ? null : u * a[1] + v * b[1] + w * c[1];
}

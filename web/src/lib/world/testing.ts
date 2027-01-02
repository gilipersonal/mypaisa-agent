/** What the islands' tests share (MA-503). Only tests import it. */
import * as THREE from 'three';
import type { ThingModel } from './types.ts';

/** So many squares to the longer side of a thing. */
const FINE = 220;
/** A thing may stand turned a little, by this much at most, in radians. */
const TURNED = 0.34;

/** How far a thing is turned: the way most of what faces us faces. */
function turnOf(at: readonly THREE.Vector3[]): number {
	const ways = new Map<number, number>();
	for (let i = 0; i + 2 < at.length; i += 3) {
		const [a, b, c] = at.slice(i, i + 3);
		if (!a || !b || !c) continue;
		const face = b.clone().sub(a).cross(c.clone().sub(a));
		const way = Math.round(Math.atan2(face.x, face.z) * 1000);
		if (Math.abs(way) <= TURNED * 1000) ways.set(way, (ways.get(way) ?? 0) + Math.hypot(face.x, face.z));
	}
	return [...ways].reduce((most, one) => (one[1] > most[1] ? one : most), [0, 0])[0] / 1000;
}

/** What these triangles cover, seen from straight ahead and turned by `turn`, laid on a fine grid so that nothing behind
 * something else is counted twice. */
function seenFrom(at: readonly THREE.Vector3[], turn: number): number {
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const flat = at.map(({ x, y, z }): [number, number] => [x * cos - z * sin, y]);
	const [left, low] = flat.reduce(([l, b], [x, y]) => [Math.min(l, x), Math.min(b, y)], [Infinity, Infinity]);
	const [right, high] = flat.reduce(([r, t], [x, y]) => [Math.max(r, x), Math.max(t, y)], [-Infinity, -Infinity]);
	const step = Math.max(right - left, high - low) / FINE;
	const wide = FINE + 2;
	const seen = new Uint8Array(wide * wide);
	for (let i = 0; i + 2 < flat.length; i += 3) {
		const [a, b, c] = flat.slice(i, i + 3).map(([x, y]) => ({ x: (x - left) / step, y: (y - low) / step }));
		if (!a || !b || !c) continue;
		const whole = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
		if (Math.abs(whole) < 1e-9) continue;
		for (let y = Math.floor(Math.min(a.y, b.y, c.y)); y < Math.max(a.y, b.y, c.y); y++)
			for (let x = Math.floor(Math.min(a.x, b.x, c.x)); x < Math.max(a.x, b.x, c.x); x++) {
				const [px, py] = [x + 0.5, y + 0.5];
				const u = ((b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x)) / whole;
				const v = ((c.x - b.x) * (py - b.y) - (c.y - b.y) * (px - b.x)) / whole;
				if (u >= 0 && v >= 0 && u + v <= 1) seen[y * wide + x] = 1;
			}
	}
	return seen.reduce((sum, one) => sum + one, 0) * step * step;
}

/** What the front of a thing covers as it was really built. It is seen from straight ahead of its own front, so that
 * one turned a little to the middle of its island, which then shows some of its side, is not counted as larger. `turn`: how far that
 * is, where what it is built of does not say. */
export function frontOf(node: THREE.Object3D | null | undefined, turn?: number): number {
	const at: THREE.Vector3[] = [];
	node?.updateWorldMatrix(true, true);
	node?.traverse((one) => {
		if (!(one instanceof THREE.Mesh)) return;
		const mesh = one as THREE.Mesh;
		const corners = mesh.geometry.getAttribute('position');
		for (let i = 0; i < corners.count; i++)
			at.push(new THREE.Vector3().fromBufferAttribute(corners, i).applyMatrix4(mesh.matrixWorld));
	});
	if (!at.length) return 0;
	return seenFrom(at, turn ?? turnOf(at));
}

/** The most one of these covers for its amount, against the least: 1 when every front is true to its amount. Those of a
 * crowd that share one mesh are left out. `turn` is how far one that stands at `x` is turned. */
export function unevenness(
	things: readonly { id: string; part: number }[],
	made: Readonly<Record<string, Pick<ThingModel, 'at' | 'node'>>>,
	turn?: (x: number) => number
): number {
	const all = things.flatMap(({ id, part }) => {
		const { node, at: [x] = [0, 0, 0] } = made[id] ?? { node: null };
		return node ? [frontOf(node, turn?.(x)) / part] : [];
	});
	return Math.max(...all) / Math.min(...all);
}

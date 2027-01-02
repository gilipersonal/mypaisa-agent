/** Where a plate's pole ends on a thing in 3D (MA-503). The world knows where a thing's middle is; a chair's back or a
 * tower beside its board is not there. So its highest point, how far it comes forward, and how wide the part a pole from
 * the side would meet is, are read off its own corners once, as it is built. */
import { whatOf } from '#lib/pictures/tone.ts';
import type * as THREE from 'three';
import { clamp } from './ring.ts';
import type { Spot, ThingModel, Three, WorldIsle } from './types.ts';

/** All of it in parts of the thing's half width. */
export interface Top {
	/** How far its highest point is to the right of its middle. */
	across: number;
	/** How far it comes forward of its middle, so that a plate below it is under its front and not on its doorstep. */
	forward: number;
	/** How far the part a pole meets goes to the left and to the right; left out, as far as the thing does. */
	sides?: readonly [left: number, right: number];
}

/** Of its height, how much counts as its highest point, and how much a pole from the side may meet. */
const CROWN = 0.15;
const UPPER = 0.5;
/** A chair's head rest is thin and leans, so more of it counts; far out to the right, where the screen's edge holds its
 * plate back, a pole meets only the top of its back. */
const REST = 0.22;
const CHAIR = 0.28;
const FAR = 1;

/** Every corner of a thing, where it stands on its island. */
function cornersOf(T: Three, node: THREE.Object3D): THREE.Vector3[] {
	const all: THREE.Vector3[] = [];
	node.updateWorldMatrix(true, true);
	node.traverse((part) => {
		if (!(part instanceof T.Mesh)) return;
		const at = (part as THREE.Mesh).geometry.getAttribute('position');
		for (let i = 0; i < at.count; i++)
			all.push(new T.Vector3().fromBufferAttribute(at, i).applyMatrix4(part.matrixWorld));
	});
	return all;
}

function topOf(T: Three, { id }: WorldIsle, { node, at, h, r }: ThingModel, chair: boolean): Top | null {
	const corners = node && r > 0 ? cornersOf(T, node) : [];
	if (!corners.length) return null;
	const rests = id === 'pensions';
	const home = id === 'property';
	let [high, near] = [-Infinity, -Infinity];
	for (const { y, z } of corners) {
		high = Math.max(high, y);
		near = Math.max(near, z);
	}
	const crown = high - h * (rests ? REST : CROWN);
	const upper = high - h * (chair && at[0] > FAR ? CHAIR : UPPER);
	let [sum, count, left, right] = [0, 0, Infinity, -Infinity];
	for (const { x, y } of corners) {
		if (y > crown) {
			sum += x;
			count++;
		}
		if (y > upper) {
			left = Math.min(left, x);
			right = Math.max(right, x);
		}
	}
	return {
		across: clamp((sum / count - at[0]) / r, -0.9, 0.9),
		forward: home || rests ? clamp((near - at[2]) / r, 0, 1.6) : 0,
		...(rests || id === 'investments'
			? { sides: [Math.max(-1, (left - at[0]) / r), Math.min(1, (right - at[0]) / r)] }
			: {})
	};
}

/** The tops of an island's things that are their own; one poured into a bed with others has none. */
export function topsOf(T: Three, isle: WorldIsle, things: Record<string, ThingModel>): Map<string, Top> {
	const tops = new Map<string, Top>();
	for (const record of isle.things) {
		const thing = things[record.id];
		const top = thing && topOf(T, isle, thing, whatOf(isle.id, record) === 'workplace_pension');
		if (top) tops.set(record.id, top);
	}
	return tops;
}

/** A thing's place with its pole's end on its highest point. */
export function crowned(spot: Spot, { across, forward, sides }: Top): Spot {
	const { l, t, r, b } = spot.box;
	const half = (r - l) / 2;
	const middle = (l + r) / 2;
	return {
		...spot,
		x: spot.x + across * half,
		box: {
			l: sides ? middle + sides[0] * half : l,
			t,
			r: sides ? middle + sides[1] * half : r,
			b: b + forward * half * 0.5
		}
	};
}

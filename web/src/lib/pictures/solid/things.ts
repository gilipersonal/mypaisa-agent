/** The 3D pictures by their record's type (MA-503): one drawn alone, many poured into one heap, and how large each must be
 * for its front to be true to its amount, whatever its shape. Reached only through three.js's own chunk. */
import type * as THREE from 'three';
import type { What } from '#lib/wealth/what.ts';
import { dice } from '#lib/world/stuff.ts';
import type { Builder, Stuff, Vec3 } from '#lib/world/types.ts';
import { benchOf } from '../bench.ts';
import { paintsOf } from '../paints.ts';
import { shownOf, toneFor } from '../tone.ts';
import type { Look, PicTone, SolidPicture } from '../types.ts';
import { CASH } from './cash.ts';
import { DEBTS } from './debts.ts';
import { DEPOSITS } from './deposits.ts';
import { HOMES } from './homes.ts';
import { INVESTMENTS } from './investments.ts';
import { PENSIONS } from './pensions.ts';

export const SOLIDS: Record<What, SolidPicture> = {
	...HOMES,
	...CASH,
	...DEPOSITS,
	...INVESTMENTS,
	...PENSIONS,
	...DEBTS
};

/** A thing's look and how it is built: `low` for a crowd, `tiny` where it is one of hundreds, `tone` where it is not its
 * kind's own. */
export interface ThingLook extends Look {
	low?: boolean | undefined;
	tiny?: boolean | undefined;
	tone?: PicTone | undefined;
}

/** What is poured together: what the light falls on, and what is always lit (a screen, a sky in a door). */
export interface Heaps {
	poured: Builder;
	lit: Builder;
}
export const heapsOf = (s: Stuff): Heaps => ({ poured: s.build(), lit: s.build() });

function make(s: Stuff, heaps: Heaps, what: What, o: ThingLook, place: THREE.Matrix4): void {
	const picture = SOLIDS[what];
	const draw = o.low && picture.low ? picture.low : picture.draw;
	const { low = false, tone = toneFor(what), ...look } = o;
	draw(benchOf(s, heaps.poured, heaps.lit, place), paintsOf(s, tone), {
		...look,
		s,
		low,
		die: dice(`${what}|${o.id ?? ''}`)
	});
}

/** What was poured, as one node; what is always lit throws and takes no shadow. */
export function pouredOut(s: Stuff, heaps: Heaps, name = ''): THREE.Group {
	const node = heaps.poured.done(name);
	const lit = heaps.lit.done('lit');
	const bright = s.skins[1];
	if (lit.children.length && bright) {
		lit.traverse((one) => {
			if (!(one instanceof s.T.Mesh)) return;
			one.material = bright;
			one.castShadow = one.receiveShadow = false;
		});
		node.add(lit);
	}
	return node;
}

/** A thing's sizes as it is made, before it is scaled. */
export interface Size {
	w: number;
	h: number;
	d: number;
	x0: number;
	x1: number;
	y0: number;
	z0: number;
	z1: number;
	/** What its front covers, seen from the front, in square units. */
	face: number;
	triangles: number;
}
const sizes = new Map<string, Size>();
/** How finely a front is measured. */
const GRID = 192;

/** How much of its own box a front covers, its triangles laid on a grid. */
function covered(xy: readonly number[], x0: number, y0: number, w: number, h: number): number {
	const seen = new Uint8Array(GRID * GRID);
	let n = 0;
	const at = (i: number): number => xy[i] ?? 0;
	for (let i = 0; i + 5 < xy.length; i += 6) {
		const [ax, ay] = [((at(i) - x0) / w) * GRID, ((at(i + 1) - y0) / h) * GRID];
		const [bx, by] = [((at(i + 2) - x0) / w) * GRID, ((at(i + 3) - y0) / h) * GRID];
		const [cx, cy] = [((at(i + 4) - x0) / w) * GRID, ((at(i + 5) - y0) / h) * GRID];
		const whole = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
		if (Math.abs(whole) < 0.01) continue;
		const [left, right] = [
			Math.max(0, Math.floor(Math.min(ax, bx, cx))),
			Math.min(GRID, Math.ceil(Math.max(ax, bx, cx)))
		];
		const [low, high] = [
			Math.max(0, Math.floor(Math.min(ay, by, cy))),
			Math.min(GRID, Math.ceil(Math.max(ay, by, cy)))
		];
		for (let y = low; y < high; y++)
			for (let x = left; x < right; x++) {
				if (seen[y * GRID + x]) continue;
				const [px, py] = [x + 0.5, y + 0.5];
				const r = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / whole;
				const t = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) / whole;
				const u = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) / whole;
				if (r < 0 || t < 0 || u < 0) continue;
				seen[y * GRID + x] = 1;
				n++;
			}
	}
	return n / (GRID * GRID);
}

/** How large a thing is as `draw` pours it, from its own triangles: never typed in. */
export function measured(s: Stuff, draw: (heaps: Heaps) => void): Size {
	const heaps = heapsOf(s);
	draw(heaps);
	const box = new s.T.Box3();
	const corner = new s.T.Vector3();
	const xy: number[] = [];
	for (const group of [heaps.poured.done(), heaps.lit.done()])
		group.traverse((one) => {
			if (!(one instanceof s.T.Mesh)) return;
			const mesh = one as THREE.Mesh;
			const corners = mesh.geometry.getAttribute('position');
			for (let i = 0; i < corners.count; i++) {
				corner.fromBufferAttribute(corners, i);
				box.expandByPoint(corner);
				xy.push(corner.x, corner.y);
			}
			mesh.geometry.dispose();
		});
	const [w, h] = [box.max.x - box.min.x || 1, box.max.y - box.min.y || 1];
	return {
		w,
		h: box.max.y,
		d: box.max.z - box.min.z,
		x0: box.min.x,
		x1: box.max.x,
		y0: box.min.y,
		z0: box.min.z,
		z1: box.max.z,
		face: covered(xy, box.min.x, box.min.y, w, h) * w * h,
		triangles: xy.length / 6
	};
}

/** A size that is measured the first time it is asked for. */
export function sizedOnce(key: string, size: () => Size): Size {
	const there = sizes.get(key);
	if (there) return there;
	const made = size();
	sizes.set(key, made);
	return made;
}

/** Measured once for each picture that has an outline of its own: by type, country and form, whole or cut down, and by what
 * is part of the thing itself: how far its walls are up, a medal for its term, a padlock. A gain or hidden amounts change
 * no size, and the frame of what it fell by and the flag of a day that is near are not counted: they go over a thing that
 * keeps its own. Where `full` is not named the thing is seen halfway; one named and not known has nothing to show. */
export function sizeOf(s: Stuff, what: What, o: ThingLook = {}): Size {
	const { country, form, low = false, plain = false, tiny = false, lock } = o;
	const full = shownOf(what, { full: 0.5, ...o });
	return sizedOnce(JSON.stringify([what, country, form, low, plain, tiny, lock, full]), () =>
		measured(s, (heaps) => {
			make(s, heaps, what, { country, form, low, plain, tiny, lock, up: 0.3, full }, new s.T.Matrix4());
		})
	);
}

/** The scale at which its front covers `area`: how a thing is true to its amount. */
export const fitOf = (s: Stuff, what: What, o: ThingLook, area: number): number =>
	Math.sqrt(area / sizeOf(s, what, o).face);

export interface Laid {
	at?: Vec3;
	turn?: number;
	scale?: number;
}
/** Poured among others, its foot on `at`; its sizes as it stands. */
export function pour(
	s: Stuff,
	heaps: Heaps,
	what: What,
	o: ThingLook,
	{ at = [0, 0, 0], turn = 0, scale = 1 }: Laid = {}
): Pick<Size, 'w' | 'h' | 'd' | 'face'> {
	const { T } = s;
	const place = new T.Matrix4().compose(
		new T.Vector3(...at),
		new T.Quaternion().setFromEuler(new T.Euler(0, turn, 0)),
		new T.Vector3(scale, scale, scale)
	);
	make(s, heaps, what, o, place);
	const { w, h, d, face } = sizeOf(s, what, o);
	return { w: w * scale, h: h * scale, d: d * scale, face: face * scale * scale };
}

/** One thing alone, on nothing. */
export function alone(s: Stuff, what: What, o: ThingLook = {}): Size & { node: THREE.Group } {
	const heaps = heapsOf(s);
	make(s, heaps, what, o, new s.T.Matrix4());
	return { ...sizeOf(s, what, o), node: pouredOut(s, heaps, what) };
}

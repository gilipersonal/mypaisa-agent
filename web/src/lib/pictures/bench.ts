/** A place to build in (MA-503, from MA-496's debts): every picture is made of these few solids, so a safe and a house look
 * cut from the same block. Each solid is laid with its own `at` and `turn` inside the place, and `sub` is a place inside
 * it. What is `always` lit goes into a heap of its own. three.js comes in with the paint, never imported. */
import type * as THREE from 'three';
import { PI } from '#lib/world/shapes.ts';
import type { Builder, PartOptions, Stuff, Vec3 } from '#lib/world/types.ts';
import type { Paints } from './paints.ts';

export type Corner2 = readonly [number, number];

/** What a solid is laid with. */
export type BenchOptions = PartOptions & {
	col: THREE.Color;
	/** Lit by itself by day too: a sky seen through a door, a screen. */
	always?: boolean;
	/** Bends the solid before it is laid. */
	warp?: (corner: THREE.Vector3) => void;
	/** Takes the corner off an outline all round. */
	bevel?: number;
	/** Another width at its back, for a disc. */
	back?: number;
};

/** Every solid is laid with its own `at` and `turn` inside the place, and `sub` is a place inside it. */
export interface Bench {
	sub(at: Vec3, turn?: number | Vec3, scale?: number | Vec3): Bench;
	add(geometry: THREE.BufferGeometry, o: BenchOptions): Bench;
	box(w: number, h: number, d: number, o: BenchOptions): Bench;
	drum(foot: number, top: number, h: number, o: BenchOptions): Bench;
	/** A drum lying along z, its middle at 0: wheels, seals, knobs. */
	disc(r: number, d: number, o: BenchOptions): Bench;
	ball(r: number, o: BenchOptions): Bench;
	/** An outline of [x, y] corners seen from the front, `d` deep, its middle at z = 0. */
	cut(corners: readonly Corner2[], d: number, o: BenchOptions): Bench;
	/** An outline of [x, z] corners lying down, `h` thick from its foot. */
	lay(corners: readonly Corner2[], h: number, o: BenchOptions): Bench;
	bar(from: Vec3, to: Vec3, thick: number, o: BenchOptions): Bench;
	ring(r: number, thick: number, o: BenchOptions): Bench;
}

export function benchOf(s: Stuff, poured: Builder, lit: Builder, matrix: THREE.Matrix4): Bench {
	const { T } = s;
	const placed = (at: Vec3, turn: Vec3, scale: number | Vec3): THREE.Matrix4 =>
		new T.Matrix4().compose(
			new T.Vector3(...at),
			new T.Quaternion().setFromEuler(new T.Euler(...turn)),
			typeof scale === 'object' ? new T.Vector3(...scale) : new T.Vector3(scale, scale, scale)
		);
	const shapeOf = (corners: readonly Corner2[], way: 1 | -1) =>
		new T.Shape(corners.map(([x, y]) => new T.Vector2(x, y * way)));
	const bench: Bench = {
		sub: (at, turn = 0, scale = 1) =>
			benchOf(
				s,
				poured,
				lit,
				matrix.clone().multiply(placed(at, typeof turn === 'object' ? turn : [0, turn, 0], scale))
			),
		add(geometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, always, warp, bevel: _, back: __, ...look }) {
			if (warp) {
				const corners = geometry.getAttribute('position');
				const corner = new T.Vector3();
				for (let i = 0; i < corners.count; i++) {
					corner.fromBufferAttribute(corners, i);
					warp(corner);
					corners.setXYZ(i, corner.x, corner.y, corner.z);
				}
			}
			geometry.applyMatrix4(matrix.clone().multiply(placed(at, turn, scale)));
			(always ? lit : poured).add(geometry, look);
			return bench;
		},
		box: (w, h, d, o) => bench.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o),
		drum: (foot, top, h, o) => bench.add(new T.CylinderGeometry(top, foot, h, o.sides ?? 8).translate(0, h / 2, 0), o),
		disc: (r, d, o) => bench.add(new T.CylinderGeometry(r, o.back ?? r, d, o.sides ?? 14).rotateX(PI / 2), o),
		ball: (r, o) => bench.add(new T.IcosahedronGeometry(r, o.fine ?? 1), o),
		cut(corners, d, o) {
			const e = o.bevel ?? 0;
			const solid = new T.ExtrudeGeometry(shapeOf(corners, 1), {
				depth: d - e * 2,
				bevelEnabled: e > 0,
				bevelSize: e,
				bevelThickness: e,
				bevelOffset: -e,
				bevelSegments: 1,
				curveSegments: 5
			});
			return bench.add(solid.translate(0, 0, e - d / 2), o);
		},
		lay: (corners, h, o) =>
			bench.add(new T.ExtrudeGeometry(shapeOf(corners, -1), { depth: h, bevelEnabled: false }).rotateX(-PI / 2), o),
		bar(from, to, thick, o) {
			const way = new T.Vector3(...to).sub(new T.Vector3(...from));
			const long = way.length();
			const turn = new T.Euler().setFromQuaternion(
				new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize())
			);
			return bench.drum(thick / 2, thick / 2, long, {
				sides: 5,
				...o,
				at: from,
				turn: [turn.x, turn.y, turn.z]
			});
		},
		ring: (r, thick, o) => bench.add(new T.TorusGeometry(r, thick, 5, 10), o)
	};
	return bench;
}

/** A piece of a circle, `n` straight pieces long. */
export function arc(x: number, y: number, r: number, from: number, to: number, n: number): Corner2[] {
	return Array.from({ length: n + 1 }, (_, i): Corner2 => {
		const a = from + ((to - from) * i) / n;
		return [x + Math.cos(a) * r, y + Math.sin(a) * r];
	});
}
/** A box with round corners, its foot in the middle of y = 0. */
export function rounded(w: number, h: number, r: number, n = 4): Corner2[] {
	const [x, y] = [w / 2 - r, h - r];
	return [
		...arc(x, r, r, -PI / 2, 0, n),
		...arc(x, y, r, 0, PI / 2, n),
		...arc(-x, y, r, PI / 2, PI, n),
		...arc(-x, r, r, PI, PI * 1.5, n)
	];
}
/** A strip `thick` deep that lies on a line of corners: a windscreen, a slope of a roof. */
export function strip(line: readonly Corner2[], thick: number): Corner2[] {
	const over = line.map(([x, y], i): Corner2 => {
		const [ax, ay] = line[Math.max(0, i - 1)] ?? [x, y];
		const [bx, by] = line[Math.min(line.length - 1, i + 1)] ?? [x, y];
		const long = Math.hypot(bx - ax, by - ay);
		return [x - ((by - ay) / long) * thick, y + ((bx - ax) / long) * thick];
	});
	return [...line, ...over.reverse()];
}

/* ---------- what grows and stands round a thing ---------- */

/** A round tree `h` high; `tint`, 0 to 1, from deep to fresh. */
export function tree(p: Bench, c: Paints, h: number, die: () => number, tint: number): void {
	const own = p.sub([0, 0, 0], die() * 6, h / 3);
	const deep = c.deep.clone().lerp(c.tone, tint);
	const top = c.tone.clone().lerp(c.lit, 0.5 + tint * 0.5);
	own.drum(0.17, 0.09, 1.6, { col: c.line, sides: 5 });
	for (const [x, y, z, r] of [
		[0, 2.12, 0, 0.86],
		[0.6, 1.72, 0.14, 0.56],
		[-0.56, 1.66, 0.02, 0.6]
	] as const)
		own.ball(r, { at: [x, y, z], turn: [die() * 3, die() * 3, 0], scale: [1, 0.9, 1], col: deep, top, rough: 0.04 });
}
export function bush(p: Bench, c: Paints, x: number, z: number, w: number, die: () => number): void {
	p.ball(w, {
		at: [x, w * 0.42, z],
		turn: [0, die() * 6, 0],
		scale: [1.2, 0.82, 1],
		fine: w > 0.27 ? 1 : 0,
		col: c.tone,
		top: c.lit,
		rough: 0.05
	});
}
/** A street lamp, lit at night. */
export function lamp(p: Bench, c: Paints, x: number, z: number, h: number, way = 0): void {
	p.sub([x, 0, z], way)
		.drum(0.13, 0.09, 0.22, { col: c.line, sides: 6 })
		.drum(0.05, 0.04, h, { col: c.line, sides: 5 })
		.bar([0, h - 0.04, 0], [0.5, h + 0.12, 0], 0.07, { col: c.line })
		.drum(0.21, 0.07, 0.17, { at: [0.5, h, 0], col: c.line, sides: 7 })
		.ball(0.12, { at: [0.5, h - 0.02, 0], fine: 0, col: c.gold, glow: true });
}

/** What a car loan bought (MA-503): a small round car, and for the second one a van packed for somewhere. */
import type * as THREE from 'three';
import { PI } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { arc, rounded, strip } from '../bench.ts';
import type { Bench } from '../bench.ts';
import { HATCH, isVan, outline, WAGON, WAGON_GLASS } from '../debts-shapes.ts';
import type { Car } from '../debts-shapes.ts';
import type { Paints } from '../paints.ts';
import type { Solid, SolidLook, SolidPicture } from '../types.ts';

const SIDES = [-1, 1] as const;
/** From the size they are drawn at to about 2 across. */
const SCALE = 0.43;

const leaning =
	({ lean: { much, from } }: Car) =>
	(v: THREE.Vector3): void => {
		v.z *= 1 - much * Math.max(0, v.y - from);
	};

/** Four wheels under their arches, each arch a ring that goes right through the body. */
function wheels(p: Bench, c: Paints, { axles, wide }: Car): void {
	const r = 0.5;
	for (const x of axles) {
		const arch = [...arc(x, 0.46, 0.675, 0.12, PI - 0.12, 8), ...arc(x, 0.46, 0.58, PI - 0.12, 0.12, 8)];
		p.cut(arch, wide + 0.06, { col: c.line });
		for (const side of SIDES)
			p.sub([x, r, side * (wide / 2 - 0.13)])
				.disc(r, 0.32, { col: c.tyre, sides: 14 })
				.disc(r * 0.62, 0.05, { at: [0, 0, side * 0.165], col: c.white, sides: 10 })
				.disc(r * 0.24, 0.05, { at: [0, 0, side * 0.2], col: c.paint, sides: 6 });
	}
}
function headlight(p: Bench, c: Paints, { s: { T } }: SolidLook, at: Vec3): void {
	const lens = new T.CylinderGeometry(0.17, 0.2, 0.12, 10).rotateZ(-PI / 2);
	p.add(lens, { at, col: c.gold.clone().lerp(c.white, 0.45), glow: true });
}

const hatch: Solid = (p, c, o) => {
	const q = p.sub([-0.01, 0, 0], 0, SCALE);
	const { wide, body, cabin, panes } = HATCH;
	const warp = leaning(HATCH);
	q.cut(body, wide, { bevel: 0.09, col: c.paint, warp });
	q.cut(cabin, wide * 0.96, { bevel: 0.08, col: c.paint, top: c.paint.clone().lerp(c.white, 0.14), warp });
	/* The windows go right through, so both sides match. */
	const glass = { col: c.cab, glow: true, warp };
	for (const pane of panes) q.cut(pane, wide * 0.96 + 0.035, glass);
	q.cut(strip(outline('0.43 2.17, 1.13 1.46'), 0.03), wide * 0.78, glass);
	q.cut(strip(outline('-2.02 1.56, -1.8 1.92, -1.62 2.08'), 0.03), wide * 0.72, glass);
	/* A pale waist, its sills, the doors' lines and a handle. */
	q.cut(outline('-2.24 1.04, 2.3 1, 2.3 1.07, -2.24 1.11'), wide + 0.03, { col: c.white });
	q.box(1.5, 0.12, wide + 0.02, { at: [0.03, 0.42, 0], col: c.line });
	q.box(0.03, 0.9, wide + 0.012, { at: [-0.54, 0.54, 0], col: c.deep });
	q.box(0.03, 0.78, wide + 0.012, { at: [0.82, 0.62, 0], turn: [0, 0, 0.05], col: c.deep });
	q.box(0.24, 0.05, wide + 0.07, { at: [-0.3, 1.2, 0], col: c.white });
	wheels(q, c, HATCH);
	for (const side of SIDES) {
		headlight(q, c, o, [2.27, 0.92, side * 0.66]);
		q.box(0.06, 0.24, 0.2, { at: [-2.28, 0.84, side * 0.74], col: c.coral, glow: true });
		q.box(0.16, 0.13, 0.17, { at: [0.72, 1.5, side * (wide / 2 + 0.05)], col: c.paint });
	}
	for (const x of [2.33, -2.28]) q.box(0.16, 0.16, wide * 0.94, { at: [x, 0.44, 0], col: c.white });
	q.box(0.05, 0.16, 0.6, { at: [2.36, 0.72, 0], col: c.line });
};

const van: Solid = (p, c, o) => {
	const q = p.sub([0, 0, 0], 0, SCALE);
	const { wide, body, cabin, panes } = WAGON;
	const warp = leaning(WAGON);
	q.cut(body, wide, { bevel: 0.07, col: c.paint });
	q.cut(cabin, wide * 0.97, { bevel: 0.07, col: c.wall, warp });
	const glass = { col: c.cab, glow: true, warp };
	for (const pane of panes) q.cut(pane, wide * 0.97 + 0.035, glass);
	q.cut(strip(outline('0.98 2.36, 1.4 1.64'), 0.03), wide * 0.82, glass);
	q.box(4.72, 0.07, wide + 0.035, { at: [0, 1.36, 0], col: c.line });
	q.box(1.62, 0.13, wide + 0.02, { at: [0.04, 0.42, 0], col: c.line });
	for (const x of [-1.2, -0.16, 1.08]) q.box(0.03, 0.86, wide + 0.012, { at: [x, 0.54, 0], col: c.deep });
	for (const x of [-0.96, 0.08]) q.box(0.24, 0.05, wide + 0.07, { at: [x, 1.18, 0], col: c.white });
	wheels(q, c, WAGON);
	for (const side of SIDES) {
		headlight(q, c, o, [2.43, 1, side * 0.7]);
		q.box(0.06, 0.36, 0.16, { at: [-2.42, 0.86, side * 0.86], col: c.coral, glow: true });
		q.box(0.16, 0.2, 0.17, { at: [1.24, 1.62, side * (wide / 2 + 0.05)], col: c.paint });
	}
	for (const x of [2.44, -2.42]) q.box(0.16, 0.18, wide * 0.96, { at: [x, 0.46, 0], col: c.white });
	q.box(0.05, 0.22, 0.86, { at: [2.44, 0.89, 0], col: c.line });
	packed(q, c);
};
/** On the van's roof: a rack, two cases, a rolled rug. */
function packed(q: Bench, c: Paints): void {
	const roof = 2.67;
	for (const z of [-0.78, 0.78]) q.bar([-2.1, 2.66, z], [0.5, 2.66, z], 0.07, { col: c.line });
	for (const x of [-1.9, -0.7, 0.3]) q.box(0.06, 0.12, 1.62, { at: [x, 2.53, 0], col: c.line });
	q.cut(rounded(1.5, 0.62, 0.1, 1), 1.3, { at: [-1.2, roof, 0], col: c.deep });
	for (const x of [-1.6, -0.8]) q.box(0.1, 0.64, 1.34, { at: [x, roof, 0], col: c.wall });
	q.cut(rounded(0.86, 0.4, 0.08, 1), 1.1, { at: [0.08, roof, 0], col: c.paint });
	q.bar([-1.95, 3.45, -0.05], [-0.5, 3.45, -0.05], 0.34, { col: c.lit, sides: 8 });
}

/** In a crowd: a body, a cabin, its glass, and two axles with a wheel at each end. */
const LOW = {
	hatch: {
		car: HATCH,
		body: outline('-2.25 0.4, 2.3 0.4, 2.3 1.12, 1.1 1.44, -2.2 1.44'),
		cabin: outline('-2.06 1.4, -1.5 2.24, 0.2 2.34, 1.2 1.4'),
		glass: outline('-1.74 1.5, -1.34 2.08, 0.16 2.14, 0.84 1.5')
	},
	van: {
		car: WAGON,
		body: outline('-2.38 0.4, 2.4 0.4, 2.42 1.38, -2.4 1.38'),
		cabin: outline('-2.36 1.38, -2.28 2.54, 0.86 2.54, 1.5 1.38'),
		glass: WAGON_GLASS
	}
};
const low: Solid = (p, c, o) => {
	const big = isVan(o);
	const {
		car: { axles, wide },
		body,
		cabin,
		glass
	} = big ? LOW.van : LOW.hatch;
	const q = p.sub([0, 0, 0], 0, SCALE);
	q.cut(body, wide, { col: c.paint });
	q.cut(cabin, wide * 0.86, big ? { col: c.wall } : { col: c.paint, top: c.paint.clone().lerp(c.white, 0.14) });
	q.cut(glass, wide * 0.86 + 0.06, { col: c.cab, glow: true });
	for (const x of axles) q.disc(0.52, wide + 0.08, { at: [x, 0.52, 0], col: c.tyre, sides: 7 });
	if (big) q.box(1.5, 0.6, 1.3, { at: [-1.1, 2.54, 0], col: c.deep });
};

export const CAR_LOAN: SolidPicture = {
	draw: (p, c, o) => {
		(isVan(o) ? van : hatch)(p, c, o);
	},
	low
};

/** The homes in a crowd (MA-503), each still told apart: under 120 triangles among dozens, and under 50 among hundreds,
 * its outline and its one light. */
import type * as THREE from 'three';
import type { Bench } from '../bench.ts';
import { PI } from '#lib/world/shapes.ts';
import type { Build } from '../homes-form.ts';
import { SIDES } from './homes-kit.ts';
import type { Kit } from './homes-kit.ts';

/** `walls` is how far up those of a home being built are, 0 to 1. */
type Low = (p: Bench, k: Kit, walls: number) => void;
/** Flat faces on a wall, each from the middle of its foot. */
type Face = readonly [w: number, h: number, x: number, y: number, z: number];
function faces(p: Bench, k: Kit, col: THREE.Color, list: readonly Face[], glow = false): void {
	for (const [w, h, x, y, z] of list) k.face(p, w, h, { at: [x, y, z], col, glow });
}
const lit = (p: Bench, k: Kit, list: readonly Face[], col = k.c.glass): void => {
	faces(p, k, col, list, true);
};

/** The wing of the British house with its roof: the same near and far. */
function wing(p: Bench, { c }: Kit): void {
	p.box(3.5, 2.6, 2.4, { at: [0.75, 0, -0.35], col: c.wall });
	p.sub([0.75, 2.6, -0.35], PI / 2).cut(
		[
			[-1.4, -0.15],
			[1.4, -0.15],
			[0, 1.6]
		],
		3.8,
		{ col: c.roof }
	);
}

export const FEW: Record<Build, Low> = {
	houseUK(p, k) {
		const { c } = k;
		wing(p, k);
		p.box(2.15, 2.7, 3, { at: [-1.3, 0, 0.08], col: c.wall }).box(0.5, 1.6, 0.5, {
			at: [2.02, 3.3, -0.62],
			col: c.brick
		});
		p.sub([-1.3, 2.7, 0.08]).cut(
			[
				[-1.3, -0.3],
				[-1.1, 0],
				[1.1, 0],
				[1.3, -0.3],
				[0, 2.1]
			],
			3.3,
			{ col: c.roof }
		);
		faces(p, k, c.roof, [[0.6, 1.3, 0.33, 0, 0.9]]);
		lit(p, k, [
			[1.2, 0.8, -1.3, 0.4, 1.62],
			[1.05, 0.8, -1.3, 1.75, 1.62],
			[0.95, 0.8, 1.75, 0.55, 0.9]
		]);
	},
	houseIN(p, k) {
		const { c } = k;
		p.box(4.7, 1.75, 2.6, { at: [0, 0, -0.3], col: c.wall })
			.box(4.9, 0.18, 2.9, { at: [0, 1.75, -0.3], col: c.roof })
			.box(2.5, 1.45, 2.2, { at: [0.98, 1.93, -0.45], col: c.wall })
			.box(2.86, 0.3, 2.56, { at: [0.98, 3.35, -0.45], col: c.roof })
			.box(3.7, 0.12, 1.4, { at: [-0.68, 1.35, 1.6], turn: [0.36, 0, 0], col: c.roof })
			.drum(0.46, 0.4, 0.9, { at: [1.5, 3.6, -0.75], sides: 6, col: c.line });
		faces(p, k, c.tile, [[0.8, 1.2, -0.68, 0.1, 1.02]]);
		lit(p, k, [
			[0.95, 0.7, 1.42, 2.3, 0.67],
			[0.7, 0.66, 1.72, 0.6, 1.02],
			[0.6, 0.6, -1.8, 0.5, 1.02]
		]);
	},
	flatUK(p, k) {
		fewFlats(p, k, 4, 5.7, 3.54, 0.4);
		k.hip(p.sub([0, 5.7, 0]), 4.3, 1.05, 2.9, 1.9, { col: k.c.still2, edge: k.c.lit });
	},
	flatIN(p, k) {
		const { c } = k;
		fewFlats(p, k, 3.7, 7, 4, 1.1);
		p.box(3.94, 0.3, 2.8, { at: [0, 7, 0], col: c.still2 })
			.box(1.3, 0.9, 1.2, { at: [0.85, 7.3, -0.35], col: c.still })
			.drum(0.5, 0.4, 0.95, { at: [-0.95, 7.3, -0.3], sides: 6, col: c.lit });
	},
	villa(p, k) {
		const { c } = k;
		p.box(5.1, 1.5, 2.1, { at: [0, 0, -0.55], col: c.wall })
			.box(3, 1.5, 1.1, { at: [0, 0, 1.05], col: c.wall })
			.box(3.3, 0.3, 1.4, { at: [0, 1.5, 1.1], col: c.roof })
			.box(0.16, 3.4, 0.16, { at: [-2.6, 0, -1.55], col: c.line });
		k.hip(p.sub([0, 1.5, -0.55]), 5.8, 1, 2.9, 3);
		lit(p, k, ARCHES);
		for (let i = 0; i < 3; i++)
			p.box(2.2, 0.06, 0.3, { at: [-2.6, 3.4 - i * 0.03, -1.55], turn: [0, (i * PI) / 3, 0], col: c.roof });
	},
	plot(p, k) {
		const { c } = k;
		p.box(5.4, 0.36, 3.5, { col: c.tile, top: c.pale }).box(2.5, 1.44, 0.14, {
			at: [-0.62, 1.3, -0.75],
			col: c.roof
		});
		for (const x of [-1.54, 0.3]) p.box(0.18, 1.2, 0.18, { at: [x, 0.3, -0.8], col: c.line });
		faces(p, k, c.white, [[2.24, 1.2, -0.62, 1.42, -0.67]]);
		faces(p, k, c.roof, [[0.8, 0.56, -0.62, 1.5, -0.65]]);
		for (const x of SIDES)
			for (const z of SIDES) p.box(0.32, 0.7, 0.32, { at: [x * 2.5, 0.3, z * 1.55], col: c.white });
	},
	building(p, k, walls) {
		const { c } = k;
		if (walls) p.box(2.9, TALL * walls, 2.2, { at: [-0.65, 0, 0], col: c.brick });
		for (let i = 0; i < 4; i++) p.box(3.2, 0.2, 2.5, { at: [-0.65, 1.2 + i * 1.25, 0], col: c.wall });
		for (const side of SIDES) p.box(0.22, 5, 0.22, { at: [-0.65 + side * 1.45, 0, 1.2], col: c.line });
		p.box(0.4, 8.2, 0.4, { at: [2.05, 0, -0.75], col: c.roof }).box(5.3, 0.3, 0.3, {
			at: [0.75, 7.6, -0.75],
			col: c.roof
		});
	}
};
/** How high the walls of a home being built will be. */
const TALL = 5;
const ARCHES: readonly Face[] = [-0.94, 0, 0.94].map((x) => [0.66, 1.1, x, 0, 1.62]);

/** A block `w` wide and `h` high: the family's floor at `own`, lit, and three of the others' from `first` up. */
function fewFlats(p: Bench, k: Kit, w: number, h: number, own: number, first: number): void {
	const { c } = k;
	p.box(w, h, 2.6, { col: c.still }).box(w + 0.1, 1.05, 2.72, { at: [0, own, 0], col: c.roof });
	for (const side of SIDES) {
		lit(p, k, [[1.1, 0.62, side * 0.95, own + 0.22, 1.38]], c.warm);
		faces(
			p,
			k,
			c.pane,
			[0, 1, 2].map((i) => [1.1, 0.5, side * 0.95, first + i * 1.05, 1.32])
		);
	}
}

export const SPECKS: Record<Build, Low> = {
	houseUK(p, k) {
		const { c } = k;
		wing(p, k);
		p.box(2.16, 2.7, 3, { at: [-1.3, 0, 0.08], col: c.wall });
		p.sub([-1.3, 2.6, 0.08]).cut(
			[
				[-1.35, -0.1],
				[1.35, -0.1],
				[0, 2.2]
			],
			3.3,
			{ col: c.roof }
		);
		lit(p, k, [
			[1.2, 1.1, -1.3, 0.8, 1.6],
			[1, 0.9, 1.6, 0.6, 0.88]
		]);
	},
	houseIN(p, k) {
		const { c } = k;
		p.box(4.7, 1.75, 2.6, { at: [0, 0, -0.3], col: c.wall })
			.box(4.9, 0.22, 2.9, { at: [0, 1.75, -0.3], col: c.roof })
			.box(2.5, 1.6, 2.2, { at: [0.98, 1.9, -0.45], col: c.wall })
			.box(0.9, 1.1, 0.9, { at: [1.5, 3.5, -0.75], col: c.line });
		lit(p, k, [[1.1, 0.8, 1.3, 2.25, 0.67]]);
	},
	flatUK(p, k) {
		oneFloor(p, k, 5.9, 3.54);
		p.sub([0, 5.9, 0], PI / 2).cut(
			[
				[-1.45, 0],
				[1.45, 0],
				[0, 1.1]
			],
			4.1,
			{ col: k.c.slate }
		);
	},
	flatIN(p, k) {
		oneFloor(p, k, 7, 4);
		p.box(1.1, 1.1, 1.1, { at: [-0.95, 7, -0.3], col: k.c.lit });
	},
	villa(p, k) {
		const { c } = k;
		p.box(5.1, 1.5, 3.2, { col: c.wall });
		p.sub([0, 1.5, 0], PI / 2).cut(
			[
				[-1.95, 0],
				[1.95, 0],
				[0, 1.3]
			],
			5.6,
			{ col: c.roof }
		);
		lit(p, k, ARCHES);
	},
	plot(p, k) {
		const { c } = k;
		p.box(5.4, 0.36, 3.5, { col: c.pale })
			.box(0.34, 1.2, 0.18, { at: [-0.62, 0.3, -0.8], col: c.line })
			.box(2.5, 1.44, 0.14, { at: [-0.62, 1.3, -0.75], col: c.roof });
		faces(p, k, c.white, [[2.1, 1.05, -0.62, 1.5, -0.67]]);
	},
	building(p, k, walls) {
		const { c } = k;
		p.box(0.4, 8.2, 0.4, { at: [2.05, 0, -0.75], col: c.roof }).box(5.3, 0.34, 0.34, {
			at: [0.75, 7.6, -0.75],
			col: c.roof
		});
		if (walls) p.box(3.2, TALL * walls, 2.4, { at: [-0.65, 0, 0], col: c.brick });
		for (const side of SIDES) faces(p, k, c.line, [[0.3, TALL, -0.65 + side * 1.45, 0, 1.26]]);
		faces(
			p,
			k,
			c.wall,
			[1.2, 2.9, 4.6].map((y) => [3.2, 0.4, -0.65, y, 1.27])
		);
	}
};
function oneFloor(p: Bench, k: Kit, h: number, own: number): void {
	const { c } = k;
	p.box(3.9, h, 2.6, { col: c.still }).box(4.1, 1.15, 2.8, { at: [0, own, 0], col: c.roof });
	lit(p, k, [[2.8, 0.62, 0, own + 0.25, 1.42]], c.warm);
}

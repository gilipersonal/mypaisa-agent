/** A long low villa, and a plot of land (MA-503). */
import type { Look } from '../types.ts';
import { arc } from '../bench.ts';
import type { Bench, Corner2 } from '../bench.ts';
import { PI } from '#lib/world/shapes.ts';
import { SIDES } from './homes-kit.ts';
import type { Kit } from './homes-kit.ts';

/* ---------- the villa: an arched porch under its own roof, clay tiles, palms and a pool ---------- */

/** A wall `w` wide with an arch cut in it at each of `at`. */
function arches(w: number, at: readonly number[], r: number): Corner2[] {
	const [high, spring] = [1.5, 0.78];
	return [
		[-w / 2, 0],
		...at.flatMap((x): Corner2[] => [[x - r, 0], ...arc(x, spring, r, PI, 0, 10), [x + r, 0]]),
		[w / 2, 0],
		[w / 2, high],
		[-w / 2, high]
	];
}

function porch(p: Bench, k: Kit): void {
	const { c } = k;
	p.box(3.1, 0.1, 1.25, { at: [0, 0, 0.6], col: c.wall });
	p.cut(arches(3, [-0.94, 0, 0.94], 0.36), 0.18, { at: [0, 0, 1.1], col: c.wall });
	for (const side of SIDES) p.sub([side * 1.41, 0, 0.55], PI / 2).cut(arches(1.1, [0], 0.34), 0.18, { col: c.wall });
	k.hip(p.sub([0, 1.5, 0.35]), 3.4, 0.85, 1.9, 1.5, { rows: 4 });
	p.box(0.7, 1.16, 0.06, { at: [0, 0.1, 0.03], col: c.line })
		.box(0.56, 1.06, 0.06, { at: [0, 0.1, 0.06], col: c.roof })
		.ball(0.09, { at: [0, 1.28, 0.6], fine: 0, col: c.gold, glow: true })
		.box(1, 0.08, 0.34, { at: [0, -0.04, 1.36], col: c.wall });
	k.panes(p, [
		[-0.94, 0.2, 0.56, 0.9, { cols: 2, sill: false }],
		[0.94, 0.2, 0.56, 0.9, { cols: 2, sill: false }],
		[-2.05, 0.42, 0.56, 0.62, { cols: 2, bar: 0.6, shut: true }],
		[2.05, 0.42, 0.56, 0.62, { cols: 2, bar: 0.6, shut: true }]
	]);
}

/** In Britain a chimney and two clipped trees; anywhere else, palms. */
function grounds(p: Bench, k: Kit, british: boolean): void {
	const { c } = k;
	if (!british) {
		k.palm(p.sub([-2.5, 0.12, -1.6], 0.3), 3.6, 0.24);
		k.palm(p.sub([2.5, 0.12, -1.6], 0.4), 4.1, -0.34);
		return;
	}
	p.box(0.44, 1.2, 0.44, { at: [1.9, 2, -0.75], col: c.brick }).box(0.56, 0.1, 0.56, {
		at: [1.9, 3.2, -0.75],
		col: c.tile
	});
	k.pot(p, [1.9, 3.3, -0.75]);
	for (const [x, z, r] of [
		[-2.62, 1.5, 0.42],
		[1.1, -2, 0.5]
	] as const)
		for (let i = 0; i < 3; i++)
			p.drum(r * (1 - i * 0.22), 0.04, r * 2, { at: [x, 0.3 + i * r * 1.25, z], sides: 7, col: c.roof, top: c.lit });
}

export function villa(p: Bench, k: Kit, { country }: Look): void {
	const { c, s } = k;
	p.box(5.9, 0.12, 4, { at: [0, 0, 0.15], col: c.wash });
	const house = p.sub([0, 0.12, -0.55]);
	house.box(5.1, 1.4, 2.1, { col: c.wall }).box(5.16, 0.2, 2.16, { col: c.brick });
	k.hip(house.sub([0, 1.4, 0]), 5.8, 1, 2.9, 3, { rows: 5 });
	porch(p.sub([0, 0.12, 0.5]), k);
	if (s.night) {
		const step: Corner2[] = [
			[-0.4, 2],
			[0.4, 2],
			[0.62, 2.2],
			[-0.62, 2.2]
		];
		p.lay(step, 0.012, { at: [0, 0.12, 0], col: c.spill, glow: true });
	}
	for (const side of SIDES)
		k.panes(
			house.sub([side * 2.55, 0, 0], (side * PI) / 2),
			[
				[-0.5, 0.42, 0.56, 0.6],
				[0.5, 0.42, 0.56, 0.6, { on: false }]
			],
			{ cols: 2 }
		);
	k.panes(
		p.sub([0, 0.12, -1.6], PI),
		[-1.8, -0.6, 0.6, 1.8].map((x) => [x, 0.42, 0.56, 0.6, { on: x > 0 }]),
		{ cols: 2 }
	);
	/* The pool with its steps, flowers along the front. */
	p.box(1.35, 0.1, 1.15, { at: [2.2, 0.12, 1.45], col: c.wall }).box(1.1, 0.05, 0.9, {
		at: [2.2, 0.19, 1.45],
		col: s.paint('water'),
		top: s.paint('water', 'pale'),
		glow: true
	});
	const bed = p.sub([0, 0.1, 0]);
	k.bush(bed, -2.6, 0.85, 0.2);
	k.bush(bed, -2.05, 0.9, 0.24);
	k.bush(bed, -1.75, 1.75, 0.2);
	grounds(p, k, country === 'UK');
}

/* ---------- a plot: a cut piece of ground with its boundary stones, a fence, and a board that shows which it is ---------- */

/** Half its width and half its depth; its fence and its stones stand a little in. */
const [X, Z] = [2.7, 1.75];
const [FX, FZ] = [X * 0.94, Z * 0.91];
const TUFTS: readonly Corner2[] = [
	[-1.9, 1],
	[1.75, 0.35],
	[1.3, 1.15],
	[-1.7, -0.75],
	[0.25, 1.25],
	[-0.75, 0.55],
	[2.15, -0.85],
	[0.6, 0.1],
	[-2.15, 0.15],
	[-1.15, 1.3],
	[0.9, -1.2],
	[-0.5, -1.15]
];

function ground(p: Bench, { c, s }: Kit): void {
	p.box(X * 2, 0.26, Z * 2, { col: c.tile, top: c.brick });
	p.box(X * 2 + 0.05, 0.12, Z * 2 + 0.05, { at: [0, 0.24, 0], col: c.pale.clone().lerp(c.lit, 0.4) });
	TUFTS.forEach(([x, z], i) => {
		const high = 0.85 + (i % 4) * 0.16;
		for (const blade of [-1, 0, 1])
			p.drum(0.06, 0, (blade ? 0.26 : 0.36) * high, {
				at: [x + blade * 0.09, 0.35, z + (blade ? 0.03 : 0)],
				turn: [0, 0, -blade * 0.42],
				sides: 3,
				col: i % 3 ? c.roof : c.brick,
				top: c.lit
			});
	});
	const square = (foot: number, top: number, h: number, y: number) =>
		new s.T.CylinderGeometry(top, foot, h, 4, 1).rotateY(PI / 4).translate(0, y, 0);
	for (const x of SIDES)
		for (const z of SIDES)
			p.sub([x * FX, 0.3, z * FZ])
				.add(square(0.22, 0.17, 0.62, 0.31), { col: c.white })
				.add(square(0.17, 0.02, 0.14, 0.69), { col: c.roof })
				.box(0.28, 0.12, 0.28, { at: [0, 0.36, 0], col: c.roof });
}

/** Posts and two rails from one [x, z] to another, `parts` lengths of them. */
function fence(p: Bench, { c, rod }: Kit, [ax, az]: Corner2, [bx, bz]: Corner2, parts: number): void {
	for (let i = 1; i < parts; i++) {
		const f = i / parts;
		p.box(0.1, 0.56, 0.1, { at: [ax + (bx - ax) * f, 0.3, az + (bz - az) * f], col: c.line });
	}
	for (const y of [0.48, 0.72]) rod(p, [ax, y, az], [bx, y, bz], 0.055, c.line);
}

/** The pieces along the street as the board shows them: the others, and this one. */
export const PIECES: readonly (readonly Corner2[])[] = [
	[
		[-1.34, 0.08],
		[-0.66, 0.08],
		[-0.5, 0.78],
		[-1.34, 0.78]
	],
	[
		[0.72, 0.08],
		[1.34, 0.08],
		[1.34, 0.78],
		[0.88, 0.78]
	],
	[
		[-1.34, 0.94],
		[0.06, 0.94],
		[0.16, 1.46],
		[-1.34, 1.46]
	],
	[
		[0.3, 0.94],
		[1.34, 0.94],
		[1.34, 1.46],
		[0.4, 1.46]
	]
];
export const THIS_PIECE: readonly Corner2[] = [
	[-0.5, 0.08],
	[0.56, 0.08],
	[0.72, 0.78],
	[-0.34, 0.78]
];

/** A map pin, flat: round above, a point below. */
function pin(r: number, h: number): Corner2[] {
	const lean = Math.acos(r / h) / 2 + 0.12;
	return [[0, 0], ...arc(0, h, r, -lean, PI + lean, 10)];
}

function board(p: Bench, { c }: Kit): void {
	for (const side of SIDES) p.box(0.17, 3.1, 0.17, { at: [side * 1.15, 0, -0.1], col: c.line });
	p.box(3.1, 1.8, 0.12, { at: [0, 1.25, 0.02], col: c.roof });
	p.box(2.84, 1.54, 0.05, { at: [0, 1.38, 0.08], col: c.white });
	const map = p.sub([0, 1.38, 0.1]);
	for (const piece of PIECES) map.cut(piece, 0.03, { at: [0, 0, 0.015], col: c.pale });
	map
		.cut(THIS_PIECE, 0.07, { at: [0, 0, 0.035], col: c.roof })
		.cut(pin(0.27, 0.62), 0.1, { at: [0.1, 0.42, 0.16], col: c.gold })
		.disc(0.1, 0.06, { at: [0.1, 1.04, 0.24], col: c.white, sides: 10 });
}

export function plot(p: Bench, k: Kit): void {
	ground(p, k);
	fence(p, k, [-FX, -FZ], [FX, -FZ], 7);
	for (const side of SIDES) {
		fence(p, k, [side * FX, -FZ], [side * FX, FZ], 5);
		/* Open at the front, where you walk in. */
		fence(p, k, [side * FX, FZ], [side * 0.95, FZ], 3);
	}
	board(p.sub([-0.62, 0.3, -0.75], 0.1, 0.8), k);
}

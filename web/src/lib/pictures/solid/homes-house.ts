/** The family house (MA-503), as it is built in each country, and what grows round it. */
import type { Bench, Corner2 } from '../bench.ts';
import { PI } from '#lib/world/shapes.ts';
import { SIDES } from './homes-kit.ts';
import type { Kit } from './homes-kit.ts';

/* ---------- Britain: brick below and cream above, a bay window, a porch, a chimney with two pots ---------- */

/** How high the brick goes. */
const BRICK = 1.3;

function walls(p: Bench, { c }: Kit, w: number, d: number, h: number): void {
	p.box(w, h, d, { col: c.wall })
		.box(w + 0.07, BRICK, d + 0.07, { col: c.brick })
		.box(w + 0.13, 0.09, d + 0.13, { at: [0, BRICK, 0], col: c.wash })
		.box(w + 0.13, 0.16, d + 0.13, { col: c.tile });
	for (const y of [0.42, 0.68, 0.94]) p.box(w + 0.085, 0.025, d + 0.085, { at: [0, y, 0], col: c.lit });
}

const BAY: readonly Corner2[] = [
	[-0.82, 0],
	[-0.5, 0.46],
	[0.5, 0.46],
	[0.82, 0]
];
const BAY_POSTS: readonly Corner2[] = [
	[-0.82, 0.03],
	[-0.5, 0.46],
	[0, 0.46],
	[0.5, 0.46],
	[0.82, 0.03],
	[-0.66, 0.23],
	[0.66, 0.23]
];
/** An outline grown or drawn in, its two ways apart. */
export const grown = (outline: readonly Corner2[], across: number, out: number): Corner2[] =>
	outline.map(([x, z]) => [x * across, z * out]);

/** The gable that stands forward: a round window in its peak, a window, and the bay. */
function front(p: Bench, k: Kit): void {
	const { c, s } = k;
	p.disc(0.27, 0.08, { at: [0, 3.42, 0.03], col: c.line })
		.disc(0.2, 0.08, { at: [0, 3.42, 0.06], col: c.glass, glow: true })
		.box(0.035, 0.38, 0.03, { at: [0, 3.23, 0.1], col: c.wall })
		.box(0.38, 0.035, 0.03, { at: [0, 3.405, 0.1], col: c.wall });
	k.panes(p, [[0, 1.78, 1.05, 0.78, { cols: 3, bar: 0.62 }]]);
	p.lay(BAY, 0.42, { col: c.brick })
		.lay(grown(BAY, 0.965, 0.95), 0.76, { at: [0, 0.4, 0], col: c.glass, glow: true })
		.lay(grown(BAY, 1.06, 1.08), 0.08, { at: [0, 0.4, 0], col: c.wash });
	for (const [x, z] of grown(BAY_POSTS, 0.985, 0.985)) p.box(0.07, 0.7, 0.07, { at: [x, 0.46, z], col: c.wall });
	p.add(new s.T.CylinderGeometry(0.5, 0.99, 0.3, 4, 1, false).rotateY(PI / 4).scale(1.27, 1, 0.8), {
		at: [0, 1.31, 0.02],
		col: c.roof
	}).box(1.86, 0.06, 0.62, { at: [0, 1.13, 0.27], col: c.line });
}

/** The front door: steps, two posts, a small gable, a lamp. */
function porch(p: Bench, k: Kit): void {
	const { c } = k;
	p.box(1.3, 0.1, 1.05, { at: [0, 0, 0.5], col: c.wash })
		.box(1.1, 0.1, 0.8, { at: [0, 0.1, 0.38], col: c.wall })
		.box(0.76, 1.36, 0.06, { at: [0, 0.2, 0.03], col: c.wall })
		.box(0.54, 1.12, 0.08, { at: [0, 0.2, 0.05], col: c.roof })
		.box(0.4, 0.4, 0.05, { at: [0, 0.32, 0.08], col: c.tile })
		.box(0.4, 0.32, 0.05, { at: [0, 0.86, 0.08], col: c.glass, glow: true })
		.box(0.54, 0.1, 0.05, { at: [0, 1.36, 0.06], col: c.glass, glow: true })
		.ball(0.04, { at: [0.2, 0.76, 0.13], fine: 0, col: c.gold });
	for (const x of [-0.5, 0.5]) p.box(0.1, 1.42, 0.1, { at: [x, 0.2, 0.68], col: c.wall });
	k.gable(p.sub([0, 1.62, 0.36]), 1.12, 0.5, 0.78, { over: 0.13, end: 0.08, rows: 0, thick: 0.1 });
	p.box(0.12, 0.18, 0.1, { at: [0.45, 1.05, 0.08], col: c.gold, glow: true });
}

function dormer(p: Bench, k: Kit): void {
	p.box(0.78, 0.62, 0.8, { col: k.c.wall });
	k.gable(p.sub([0, 0.62, -0.06]), 0.78, 0.4, 0.92, { over: 0.1, end: 0.07, rows: 0, thick: 0.09 });
	k.panes(p.sub([0, 0, 0.4]), [[0, 0.13, 0.42, 0.4, { cols: 2, sill: false }]]);
}

function chimney(p: Bench, k: Kit): void {
	const { c } = k;
	p.box(0.5, 1.75, 0.54, { at: [0, 3.2, 0], col: c.brick })
		.box(0.64, 0.13, 0.68, { at: [0, 4.75, 0], col: c.tile })
		.box(0.55, 0.05, 0.59, { at: [0, 4.43, 0], col: c.tile });
	k.pot(p, [-0.13, 4.87, 0]);
	k.pot(p, [0.13, 4.87, 0.04]);
}

export function houseUK(p: Bench, k: Kit): void {
	const { c } = k;
	const wing = p.sub([0.75, 0, -0.35]);
	walls(wing, k, 3.5, 2.4, 2.6);
	k.gable(wing.sub([0, 2.6, 0], PI / 2), 2.4, 1.5, 3.5, { rows: 5 });
	const gabled = p.sub([-1.3, 0, 0.08]);
	walls(gabled, k, 2.15, 3, 2.7);
	k.gable(gabled.sub([0, 2.7, 0]), 2.15, 1.95, 3, { rows: 6, end: 0.24 });

	front(gabled.sub([0, 0, 1.5]), k);
	porch(wing.sub([-0.42, 0, 1.2]), k);
	k.panes(wing.sub([0, 0, 1.2]), [
		[1.05, 0.5, 0.95, 0.72, { cols: 2, bar: 0.62 }],
		[1.05, 1.68, 0.72, 0.56, { cols: 2 }]
	]);
	dormer(p.sub([1.55, 3.02, 0.3]), k);
	chimney(p.sub([2.02, 0, -0.62]), k);
	if (k.s.night) {
		const path: Corner2[] = [
			[-1.8, 2.06],
			[-0.8, 2.06],
			[-0.45, 2.7],
			[-2.15, 2.7]
		];
		const step: Corner2[] = [
			[0.05, 1.98],
			[0.62, 1.98],
			[1.15, 2.6],
			[0.3, 2.6]
		];
		p.lay(path, 0.012, { at: [0, 0.03, 0], col: c.spill, glow: true });
		p.lay(step, 0.012, { at: [0, 0.075, 0], col: c.spill, glow: true });
	}
	/* Round the sides and the back, for when the island turns. */
	const two = { cols: 2 };
	k.panes(
		p.sub([2.5, 0, -0.35], PI / 2),
		[
			[-0.55, 0.5, 0.55, 0.7, { on: false }],
			[0.5, 0.5, 0.55, 0.7],
			[0, 1.62, 0.6, 0.62]
		],
		two
	);
	k.panes(
		p.sub([-2.375, 0, 0.08], -PI / 2),
		[
			[-0.8, 0.5, 0.6, 0.7],
			[0.7, 0.5, 0.6, 0.7, { on: false }],
			[-0.05, 1.62, 0.6, 0.62]
		],
		two
	);
	k.panes(
		p.sub([0.75, 0, -1.55], PI),
		[
			[0.9, 0.5, 0.8, 0.7],
			[-0.9, 0.5, 0.8, 0.7],
			[0.9, 1.6, 0.6, 0.6, { on: false }],
			[-0.9, 1.6, 0.6, 0.6]
		],
		two
	);
}

/** The path to the door, bushes under the windows, a picket fence and the letter box. */
export function gardenUK(p: Bench, k: Kit): void {
	const { c, s } = k;
	const path: Corner2[] = [
		[0, 1.5],
		[0.72, 1.5],
		[0.86, 1.95],
		[1.1, 2.3],
		[0.4, 2.35],
		[0.1, 1.95]
	];
	p.lay(path, 0.035, { at: [0, 0.03, 0], col: c.wash });
	for (const [x, z, w] of [
		[-2.05, 2.1, 0.2],
		[-1.3, 2.28, 0.24],
		[-0.6, 2.06, 0.2],
		[1.35, 1.12, 0.22],
		[1.85, 1.16, 0.27],
		[2.35, 1.08, 0.2]
	] as const)
		k.bush(p, x, z, w);
	k.pickets(p, [1.35, 2.1], [2.75, 2.1]);
	k.pickets(p, [2.75, 2.1], [2.75, 0.5]);
	p.box(0.07, 0.62, 0.07, { at: [0.02, 0.02, 2.2], col: c.line })
		.box(0.24, 0.15, 0.36, { at: [0.02, 0.62, 2.2], col: c.roof })
		.add(new s.T.CylinderGeometry(0.12, 0.12, 0.36, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), {
			at: [0.02, 0.77, 2.2],
			col: c.roof
		})
		.box(0.02, 0.2, 0.03, { at: [0.16, 0.7, 2.12], col: c.gold });
}

/* ---------- India: a flat roof with its tank, a terrace, a tiled veranda, marigolds over the door ---------- */

/** A pierced parapet along x, `long` wide on `posts` posts. */
function parapet(p: Bench, { c }: Kit, long: number, posts: number): void {
	p.box(long, 0.08, 0.12, { at: [0, 0.4, 0], col: c.roof });
	for (let i = 0; i < posts; i++)
		p.box(0.1, 0.4, 0.08, { at: [-long / 2 + 0.06 + (i * (long - 0.12)) / (posts - 1), 0, 0], col: c.wall });
}

/** The upper floor stands back to the right, its own parapet round its roof; the rest is a terrace. */
function upstairs(p: Bench, k: Kit): void {
	const { c } = k;
	p.box(2.5, 1.45, 2.2, { col: c.wall })
		.box(2.56, 0.1, 2.26, { col: c.shade })
		.box(2.86, 0.15, 2.56, { at: [0, 1.45, 0], col: c.roof });
	for (const side of SIDES)
		p.box(2.6, 0.26, 0.12, { at: [0, 1.6, side * 1.1], col: c.wall }).box(0.12, 0.26, 2.3, {
			at: [side * 1.24, 1.6, 0],
			col: c.wall
		});
	k.tank(p.sub([0.52, 1.6, -0.3]), 0.46, 0.66);
	p.box(0.7, 0.06, 0.06, { at: [-0.75, 2.02, -0.5], col: c.line }).box(0.05, 0.46, 0.05, {
		at: [-0.75, 1.6, -0.5],
		col: c.line
	});
}

/** Square posts and a roof of clay tiles that falls to the front; behind them the door and a window to each side. */
function veranda(p: Bench, k: Kit): void {
	const { c } = k;
	for (const x of [-1.66, -0.62, 0.62, 1.66])
		p.box(0.15, 1.16, 0.15, { at: [x, 0, 0.98], col: c.wall })
			.box(0.25, 0.1, 0.25, { at: [x, 0, 0.98], col: c.brick })
			.box(0.25, 0.08, 0.25, { at: [x, 1.1, 0.98], col: c.shade });
	const roof = p.sub([0, 1.5, -0.02], [0.36, 0, 0]);
	roof.box(3.8, 0.1, 1.42, { at: [0, 0, 0.66], col: c.roof });
	for (let i = 0; i < 13; i++) roof.box(0.06, 0.06, 1.42, { at: [-1.8 + i * 0.3, 0.09, 0.66], col: c.tile });
	roof.box(3.86, 0.14, 0.06, { at: [0, -0.03, 1.38], col: c.line });

	p.box(0.86, 1.2, 0.06, { at: [0, 0, 0.03], col: c.line });
	for (const side of SIDES)
		p.box(0.34, 1.08, 0.06, { at: [side * 0.185, 0, 0.06], col: c.roof }).ball(0.035, {
			at: [side * 0.05, 0.56, 0.1],
			fine: 0,
			col: c.gold
		});
	for (let i = 0; i < 7; i++)
		p.ball(0.07, { at: [-0.42 + i * 0.14, 1.16 - 0.1 * Math.sin((i / 6) * PI), 0.12], fine: 0, col: c.gold });
	k.panes(
		p,
		[
			[-1.14, 0.34, 0.62, 0.62],
			[1.14, 0.34, 0.62, 0.62]
		],
		{ cols: 4 }
	);
	p.ball(0.07, { at: [0.62, 0.98, 0.3], fine: 0, col: c.gold, glow: true });
}

export function houseIN(p: Bench, k: Kit): void {
	const { c } = k;
	p.box(5, 0.2, 2.95, { at: [0, 0, -0.3], col: c.wash })
		.box(3.62, 0.2, 1.15, { at: [-0.68, 0, 1.55], col: c.wash })
		.box(4.6, 1.55, 2.6, { at: [0, 0.2, -0.3], col: c.wall })
		.box(4.66, 0.26, 2.66, { at: [0, 0.2, -0.3], col: c.brick })
		.box(4.9, 0.15, 2.9, { at: [0, 1.75, -0.3], col: c.roof });
	upstairs(p.sub([0.98, 1.9, -0.45]), k);
	parapet(p.sub([-1.32, 1.9, 1.02]), k, 2.05, 9);
	parapet(p.sub([-2.28, 1.9, -0.3], PI / 2), k, 2.6, 9);
	parapet(p.sub([-1.32, 1.9, -1.55]), k, 2.05, 4);
	parapet(p.sub([1, 1.9, 1.02]), k, 2.5, 9);
	veranda(p.sub([-0.68, 0.2, 1]), k);
	p.box(1.1, 0.1, 0.4, { at: [-0.68, 0, 2.3], col: c.wall });
	if (k.s.night) {
		const door: Corner2[] = [
			[-1.2, 2.55],
			[-0.16, 2.55],
			[0.1, 3],
			[-1.45, 3]
		];
		p.lay(door, 0.012, { at: [0, 0.03, 0], col: c.spill, glow: true });
	}
	const terrace = p.sub([-0.27, 1.9, -0.45], -PI / 2);
	terrace
		.box(0.66, 1.1, 0.05, { at: [-0.35, 0.02, 0.02], col: c.line })
		.box(0.54, 1, 0.05, { at: [-0.35, 0.02, 0.05], col: c.roof });

	const shaded = { cols: 2, shade: c.roof };
	k.panes(p.sub([0, 0, 0.65]), [[1.42, 2.36, 0.95, 0.68, { cols: 3 }]], shaded);
	k.panes(p.sub([0, 0, 1]), [[1.72, 0.66, 0.72, 0.66, { cols: 3 }]], shaded);
	k.panes(terrace, [[0.5, 0.5, 0.5, 0.5]], shaded);
	k.panes(
		p.sub([2.3, 0, -0.3], PI / 2),
		[
			[-0.6, 0.66, 0.6, 0.66],
			[0.6, 0.66, 0.6, 0.66, { on: false }]
		],
		shaded
	);
	k.panes(p.sub([2.23, 0, -0.45], PI / 2), [[0, 2.36, 0.7, 0.62]], shaded);
	k.panes(p.sub([-2.3, 0, -0.3], -PI / 2), [[0, 0.66, 0.8, 0.66, { cols: 3 }]], shaded);
	k.panes(
		p.sub([0, 0, -1.6], PI),
		[
			[-1.2, 0.66, 0.7, 0.66],
			[1.1, 0.66, 0.7, 0.66, { on: false }]
		],
		{ cols: 2 }
	);
	k.panes(p.sub([0, 0, -1.55], PI), [[-1, 2.36, 0.7, 0.6]], { cols: 2 });
}

/** The low wall with its two gate pillars, and the tulsi plant on its little altar. */
export function gardenIN(p: Bench, k: Kit): void {
	const { c } = k;
	p.box(1.5, 0.4, 0.12, { at: [1.9, 0, 2.62], col: c.wall })
		.box(1.56, 0.06, 0.18, { at: [1.9, 0.4, 2.62], col: c.roof })
		.box(0.12, 0.4, 2.2, { at: [2.65, 0, 1.5], col: c.wall })
		.box(0.18, 0.06, 2.2, { at: [2.65, 0.4, 1.5], col: c.roof });
	for (const x of [1, 2.65])
		p.box(0.26, 0.72, 0.26, { at: [x, 0, 2.62], col: c.wall })
			.box(0.34, 0.07, 0.34, { at: [x, 0.72, 2.62], col: c.roof })
			.ball(0.11, { at: [x, 0.89, 2.62], col: c.gold, glow: true });
	p.sub([-2.15, 0, 2.55])
		.box(0.46, 0.1, 0.46, { col: c.roof })
		.box(0.32, 0.36, 0.32, { at: [0, 0.1, 0], col: c.wall })
		.box(0.44, 0.08, 0.44, { at: [0, 0.46, 0], col: c.roof })
		.ball(0.19, { at: [0, 0.68, 0], col: c.roof, top: c.lit, rough: 0.05 });
	k.bush(p, 1.5, 1.35, 0.22);
	k.bush(p, 2.1, 1.3, 0.26);
}

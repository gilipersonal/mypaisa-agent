/** A villa, a plot of land and a home still being built, drawn flat (MA-503). What stands behind is drawn first. */
import { PI } from '#lib/world/shapes.ts';
import { way } from '#lib/world/flat/pen.ts';
import { wallsUp } from '../homes-form.ts';
import type { Colour, PicPen } from '../pen.ts';
import type { Look } from '../types.ts';
import { row } from './homes-house.ts';
import { front, left, top } from './homes-sight.ts';
import type { Line, Sight } from './homes-sight.ts';

type Point = readonly [number, number];

/* ---------- the villa ---------- */

const FRONDS: readonly Point[] = [
	[-1.15, 0.3],
	[1.2, 0.34],
	[-0.95, -0.12],
	[1, -0.16],
	[-0.5, 0.62],
	[0.55, 0.66],
	[0.1, -0.3]
];
function palm(v: Sight, x: number, z: number, h: number, lean: number): void {
	const { c, f, k } = v;
	const [ax, ay] = v.at([x, 0.12, z]);
	const [bx, by] = v.at([x + lean, h, z]);
	f.line(c.roofSide, way`M${ax} ${ay}Q${ax + (bx - ax) * 0.2} ${ay + (by - ay) * 0.6} ${bx} ${by}`, 0.15 * k);
	FRONDS.forEach(([out, down], i) => {
		const [dx, dy] = [out * k, down * k];
		f.path(
			i % 2 ? c.roof : c.lit,
			way`M${bx} ${by}q${dx * 0.45} ${-0.5 * k} ${dx} ${dy}q${dx * -0.5} ${-dy - 0.16 * k} ${-dx} ${-dy}Z`
		);
	});
	for (const side of [-1, 1]) f.oval(c.line, bx + side * 0.1 * k, by + 0.1 * k, 0.1 * k);
}

/** A roof of four slopes, its ridge along x; [x, y, z] is the middle of its foot. */
function hip(
	v: Sight,
	[x, y, z]: readonly [number, number, number],
	{ w, h, d, ridge, rows }: { w: number; h: number; d: number; ridge: number; rows: number }
): void {
	const { c } = v;
	const [out, r, near, far, up] = [w / 2, ridge / 2, z + d / 2, z - d / 2, y + h];
	const course = (i: number): Line => {
		const part = i / rows;
		const half = out + (r - out) * part;
		const [at, deep] = [y + h * part, z + (d / 2) * (1 - part)];
		return [
			[x - half, at, deep],
			[x + half, at, deep]
		];
	};
	v.poly(c.roofSide, [
		[x - out, y, near],
		[x - out, y, far],
		[x - r, up, z]
	])
		.poly(c.roof, [
			[x - out, y, near],
			[x + out, y, near],
			[x + r, up, z],
			[x - r, up, z]
		])
		.rods(
			c.roofSide,
			row(rows - 1, (i) => course(i + 1)),
			0.5
		)
		.rod(
			c.line,
			[
				[x - out, y, far],
				[x - out, y, near],
				[x + out, y, near]
			],
			1.1
		)
		.rods(
			c.line,
			[-1, 1].map((side) => [
				[x + side * out, y, near],
				[x + side * r, up, z]
			]),
			0.6
		)
		.rod(
			c.line,
			[
				[x - r, up, z],
				[x + r, up, z]
			],
			1.1
		);
}

/** The porch: what is behind it first, then its arches, as if cut out of one front. */
function porch(v: Sight): void {
	const { c } = v;
	v.block([0, 0.12, 1.1], [3, 1.5, 1.2], c.wall, c.side).poly(c.dark, left(-1.51, 0.22, 1.05, 0.62, 0.95));
	for (const x of [-0.94, 0, 0.94]) {
		const arch = row(9, (i): Line[number] => {
			const a = (i / 8) * PI;
			return [x + 0.36 * Math.cos(a), 0.92 + 0.36 * Math.sin(a), 1.71];
		});
		const foot: Line[number] = [x - 0.36, 0.2, 1.71];
		v.poly(x ? c.glass : c.roof, [foot, [x + 0.36, 0.2, 1.71], ...arch]).rod(c.side, [...arch.slice(4), foot], 1.1);
	}
	hip(v, [0, 1.62, 0.85], { w: 3.4, h: 0.85, d: 1.9, ridge: 1.5, rows: 4 });
}

/** A tree clipped to a cone, in three tiers: the foot of each, half its width, its height. */
const TIERS = [
	[0.3, 0.62, 1],
	[0.85, 0.5, 0.95],
	[1.35, 0.38, 0.9]
] as const;

export function villa(v: Sight, { country }: Look): void {
	const { c, f } = v;
	const british = country === 'UK';
	if (british)
		v.block([1.9, 2, -0.75], [0.44, 1.2, 0.44], c.brick, c.brickSide)
			.poly(c.roofSide, front(1.9, 3.2, -0.5, 0.56, 0.12))
			.poly(c.line, front(1.9, 3.32, -0.5, 0.16, 0.22));
	else {
		palm(v, -2.3, -1.55, 3.7, 0.24);
		palm(v, 2.5, -1.6, 4.2, -0.34);
	}
	v.block([0, 0, 0.15], [5.9, 0.12, 4], c.wash, c.side, c.pale)
		.block([0, 0.12, -0.55], [5.1, 1.4, 2.1], c.wall, c.side)
		.poly(c.brickSide, left(-2.56, 0.12, -0.55, 2.1, 0.2))
		.poly(c.brick, front(0, 0.12, 0.51, 5.1, 0.2))
		.paneLeft([-2.56, 0.54, -1.05], 0.56, 0.6)
		.paneLeft([-2.56, 0.54, -0.05], 0.56, 0.6);
	for (const x of [-2.05, 2.05])
		v.pane([x, 0.54, 0.52], 0.56, 0.62, { cols: 2, bar: 0.6 }).many(
			c.roof,
			[-0.43, 0.43].map((side) => front(x + side, 0.5, 0.53, 0.2, 0.7))
		);
	hip(v, [0, 1.52, -0.55], { w: 5.8, h: 1.05, d: 2.9, ridge: 3, rows: 5 });
	porch(v);
	/* The step, the pool, flowers along the front. */
	v.block([0, 0.06, 1.86], [1, 0.1, 0.34], c.wall, c.side, c.wash)
		.block([2.2, 0.12, 1.45], [1.35, 0.1, 1.15], c.wall, c.side, c.wall)
		.poly(f.night ? 'water' : 'water-pale', top(2.2, 0.23, 1.45, 1.1, 0.9))
		.bush([-2, 0.28, 0.95], 0.24)
		.bush([-1.7, 0.28, 1.75], 0.2);
	if (!british) return;
	for (const [y, half, h] of TIERS) {
		const tier = (from: number): Line => [
			[from, y, 1.4],
			[-2.4 + half, y, 1.4],
			[-2.4, y + h, 1.4]
		];
		v.poly(c.roofSide, tier(-2.4 - half)).poly(c.lit, tier(-2.4 - half * 0.1));
	}
}

/* ---------- the plot ---------- */

const TUFTS: readonly Point[] = [
	[-1.9, 1],
	[1.75, 0.35],
	[1.3, 1.15],
	[-1.7, -0.75],
	[0.25, 1.25],
	[2.15, -0.85],
	[-2.15, 0.15],
	[0.9, -1.2]
];
/** Where its fence and its stones stand, either side of its middle. */
const [X, Z] = [2.54, 1.59];

function ground(v: Sight): void {
	const { c } = v;
	const [x, z] = [2.7, 1.75];
	v.block([0, 0, 0], [x * 2, 0.36, z * 2], c.brick, c.brickSide, c.turf)
		.rod(
			c.pale,
			[
				[-x, 0.36, -z],
				[-x, 0.36, z],
				[x, 0.36, z]
			],
			1
		)
		.rods(
			c.roof,
			TUFTS.flatMap(([tx, tz]): Line[] => [
				[
					[tx - 0.14, 0.62, tz],
					[tx, 0.36, tz],
					[tx, 0.74, tz]
				],
				[
					[tx, 0.36, tz],
					[tx + 0.14, 0.62, tz]
				]
			]),
			0.8
		);
}
/** The two boundary stones at the depth `z`. */
function stones(v: Sight, z: number): void {
	const { c } = v;
	for (const x of [-X, X])
		v.block([x, 0.3, z], [0.34, 0.62, 0.34], c.wall, c.side)
			.block([x, 0.62, z], [0.36, 0.13, 0.36], c.roof, c.roofSide)
			.poly(c.roof, [
				[x - 0.17, 0.92, z + 0.17],
				[x + 0.17, 0.92, z + 0.17],
				[x, 1.1, z]
			]);
}
function fence(v: Sight, [ax, az]: Point, [bx, bz]: Point, parts: number): void {
	const posts = row(parts - 1, (i): Line => {
		const part = (i + 1) / parts;
		const [x, z] = [ax + (bx - ax) * part, az + (bz - az) * part];
		return [
			[x, 0.34, z],
			[x, 0.9, z]
		];
	});
	const rails = [0.52, 0.76].map((y): Line => [
		[ax, y, az],
		[bx, y, bz]
	]);
	v.rods(v.c.line, posts, 1.2).rods(v.c.line, rails, 0.8);
}

/** A map pin whose point is at [x, y]: `r` round its head, whose middle is `h` up. */
export function pin(f: PicPen, x: number, y: number, r: number, h: number, col: Colour): void {
	const a = Math.acos(r / h);
	const [half, up] = [Math.sin(a) * r, y - h + Math.cos(a) * r];
	f.path(col, way`M${x} ${y}L${x - half} ${up}A${r} ${r} 0 1 1 ${x + half} ${up}Z`);
	f.oval('white', x, y - h, r * 0.42);
}

/** The pieces along the street as the board shows them, then this one: [x, y] corners. */
const PIECES: readonly (readonly Point[])[] = [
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
const THIS_PIECE: readonly Point[] = [
	[-0.5, 0.08],
	[0.56, 0.08],
	[0.72, 0.78],
	[-0.34, 0.78]
];

function board(v: Sight): void {
	const { c, f, k } = v;
	const on = (piece: readonly Point[]): Line => piece.map(([x, y]) => [x * 0.8 - 0.62, y * 0.8 + 1.405, -0.67]);
	v.rods(
		c.line,
		[-1.54, 0.3].map((x) => [
			[x, 0.36, -0.85],
			[x, 2.84, -0.85]
		]),
		2
	)
		.block([-0.62, 1.3, -0.75], [2.48, 1.44, 0.12], c.roof, c.roofSide)
		.poly(c.wash, front(-0.62, 1.405, -0.68, 2.27, 1.23))
		.many(c.pale, PIECES.map(on))
		.poly(c.roof, on(THIS_PIECE));
	const [x, y] = v.at([-0.54, 1.72, -0.64]);
	pin(f, x, y, 0.23 * k, 0.52 * k, 'gold');
}

export function plot(v: Sight): void {
	ground(v);
	stones(v, -Z);
	fence(v, [-X, -Z], [X, -Z], 7);
	board(v);
	for (const x of [-X, X]) fence(v, [x, -Z], [x, Z], 5);
	/* Open at the front, where you walk in. */
	for (const side of [-1, 1]) fence(v, [side * X, Z], [side * 0.95, Z], 3);
	stones(v, Z);
}

/* ---------- not built yet ---------- */

const FLOORS = 5;
/** Its frame: wide, deep, and its middle; the crane's mast; how high its arm is. */
const [W, D, AT] = [3, 2.3, -0.65];
const MAST: Point = [2.05, -0.75];
const ARM = 7.72;
/** Two corners, one straight over the other. */
const upright = (x: number, from: number, to: number, z: number): Line => [
	[x, from, z],
	[x, to, z]
];

function mast(v: Sight): void {
	const { c } = v;
	const [x, z] = MAST;
	const s = 0.24;
	v.block([x, 0, z], [1, 0.2, 1], c.wash, c.side, c.wall)
		.rod(c.roofSide, upright(x - s, 0.2, 7.1, z - s), 1)
		.rods(c.roof, [upright(x - s, 0.2, 7.1, z + s), upright(x + s, 0.2, 7.1, z + s)], 1.3)
		.rod(
			c.roof,
			row(10, (i) => [x + (i % 2 ? s : -s), 0.2 + i * 0.76, z + s]),
			0.8
		);
}

/** A floor from its slab up: the back, its walls as far as they have come, and the posts before them. */
function storey(v: Sight, y: number, part: number): void {
	const { c } = v;
	const posts = (z: number): Line[] => [-1.4, 0, 1.4].map((x) => upright(AT + x, y + 0.1, y + 1, z));
	v.poly(c.brickSide, front(AT, y + 0.15, -D / 2 + 0.1, W, 0.85)).rods(c.lit, posts(-1.05), 1.3);
	if (part > 0.08) v.block([AT, y + 0.15, 0], [W - 0.12, 0.85 * part, D - 0.2], c.brick, c.brickSide, c.lit);
	else v.poly(c.slateSide, front(AT, y + 0.15, -1.1, W - 0.2, 0.85));
	if (part > 0.9)
		v.many(
			c.dark,
			[-0.95, 0, 0.95].map((x) => front(AT + x, y + 0.33, D / 2 - 0.09, 0.5, 0.52))
		);
	v.rods(c.lit, posts(1.05), 2);
}

function scaffold(v: Sight): void {
	const { c } = v;
	const z = 1.52;
	const board = (i: number): Line => [
		[AT - 1.86, i - 0.13, -1.2],
		[AT - 1.86, i - 0.13, 1.5],
		[AT + 1.75, i - 0.13, 1.5]
	];
	const braces = row(FLOORS - 1, (i) =>
		[-1, 1].map((side): Line => [
			[AT + 1.7 * side, i, z],
			[AT + 0.85 * side, i + 0.87, z]
		])
	);
	v.rods(
		c.roof,
		row(FLOORS - 1, (i) => board(i + 1)),
		1.2
	).rods(
		c.line,
		[
			...row(5, (i) => upright(AT - 1.7 + i * 0.85, 0, FLOORS - 0.1, z)),
			...[-1.2, 0, 1.3].map((at) => upright(AT - 1.87, 0, FLOORS - 0.1, at)),
			...braces.flat()
		],
		0.75
	);
}

/** The cab, the arm with its braces, the weight, and the beam on the hook. */
function jib(v: Sight): void {
	const { c, f } = v;
	const [x, z] = MAST;
	const along = (from: number, to: number, y: number): Line => [
		[x + from, y, z],
		[x + to, y, z]
	];
	const guy = (to: number, y: number): Line => [
		[x, 8.6, z],
		[x + to, y, z]
	];
	const braces = row(8, (i): Line => [
		[x - (3.9 * (i + 0.5)) / 8, ARM + 0.34, z],
		[x - (3.9 * (i + 1)) / 8, ARM, z]
	]);
	v.block([x, 7.1, z], [0.66, 0.52, 0.66], c.wall, c.side)
		.poly(c.glass, front(x, 7.26, z + 0.34, 0.44, 0.28))
		.rod(c.roof, upright(x, 7.6, 8.6, z), 1.6)
		.rods(c.line, [guy(-2.8, ARM + 0.36), guy(1.28, ARM)], 0.7)
		.rod(c.roof, [[x, ARM, z], ...braces.flat()], 0.8)
		.rods(c.roof, [along(1.35, -3.9, ARM), along(0, -3.7, ARM + 0.34)], 1.4)
		.block([x + 1.15, ARM - 0.5, z], [0.6, 0.6, 0.5], c.line, c.line);
	const hook = x - 2.57;
	v.rods(
		c.line,
		[
			[
				[hook, ARM, z],
				[hook, ARM - 0.7, z],
				[x - 3.05, ARM - 1, z]
			],
			[
				[hook, ARM - 0.7, z],
				[x - 2.1, ARM - 1, z]
			]
		],
		0.7
	).poly(c.lit, front(hook, ARM - 1.16, z, 1.3, 0.18));
	const [lx, ly] = v.at([x, 8.65, z]);
	f.oval('gold', lx, ly, 1.1);
}

export function building(v: Sight, o: Look): void {
	const { c } = v;
	const done = wallsUp(o) * FLOORS;
	v.poly(c.pale, top(0.1, 0.02, 0.1, 5.4, 3.6));
	mast(v);
	for (let i = 0; i <= FLOORS; i++) {
		const roof = i === FLOORS;
		v.block([AT, i, 0], [W + 0.24, 0.15, D + 0.24], c.wall, c.side, roof ? c.wash : c.pale);
		if (!roof) storey(v, i, Math.min(1, done - i));
	}
	v.rods(
		c.line,
		row(6, (i) => upright(AT - 1.38 + i * 0.55, FLOORS + 0.15, FLOORS + 0.62, i % 2 ? 0.95 : -0.9)),
		0.8
	);
	scaffold(v);
	jib(v);
}

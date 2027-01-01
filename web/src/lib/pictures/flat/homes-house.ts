/** The family house drawn flat (MA-503), as it is built in each country. What stands behind is drawn first. */
import { PI } from '#lib/world/shapes.ts';
import { way } from '#lib/world/flat/pen.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { front, left, top } from './homes-sight.ts';
import type { Line, Sight } from './homes-sight.ts';

/** `count` things in a row, each worked out from its place in it. */
export const row = <X>(count: number, one: (i: number) => X): X[] => Array.from({ length: count }, (_, i) => one(i));

/* ---------- Britain ---------- */

function chimney(v: Sight): void {
	const { c } = v;
	v.block([2.02, 3.2, -0.62], [0.5, 1.6, 0.54], c.brick, c.brickSide)
		.block([2.02, 4.75, -0.62], [0.64, 0.13, 0.68], c.roofSide, c.line, c.roof)
		.many(c.line, [front(1.88, 4.88, -0.62, 0.15, 0.24), front(2.16, 4.88, -0.62, 0.15, 0.24)]);
}

/** The wing with its roof and its dormer. */
function wing(v: Sight): void {
	const { c } = v;
	v.poly(c.wall, front(0.75, 1.3, 0.85, 3.5, 1.5))
		.poly(c.brick, front(0.75, 0, 0.88, 3.56, 1.3))
		.poly(c.wash, front(0.75, 1.3, 0.9, 3.6, 0.09))
		.poly(c.roof, [
			[-1.1, 2.3, 1.05],
			[2.72, 2.3, 1.05],
			[2.72, 4.25, -0.35],
			[-1.1, 4.25, -0.35]
		]);
	const course = (i: number): Line => {
		const [y, z] = [2.3 + i * 0.39, 1.05 - i * 0.28];
		return [
			[-0.4, y, z],
			[2.72, y, z]
		];
	};
	v.rods(
		c.roofSide,
		row(4, (i) => course(i + 1)),
		0.5
	).rod(
		c.line,
		[
			[-1.1, 4.27, -0.35],
			[2.74, 4.27, -0.35],
			[2.74, 2.26, 1.07]
		],
		1.3
	);
	v.poly(c.side, left(1.16, 3.02, 0.35, 0.8, 0.6))
		.poly(c.wall, [
			[1.16, 3, 0.74],
			[1.94, 3, 0.74],
			[1.94, 3.6, 0.74],
			[1.55, 4.04, 0.74],
			[1.16, 3.6, 0.74]
		])
		.poly(c.roofSide, [
			[1, 3.5, 0.82],
			[1.55, 4.13, 0.82],
			[1.55, 4.13, -0.2],
			[1, 3.5, 0.1]
		])
		.rod(
			c.line,
			[
				[1.02, 3.48, 0.82],
				[1.55, 4.1, 0.82],
				[2.08, 3.48, 0.82]
			],
			1.3
		)
		.pane([1.55, 3.12, 0.76], 0.42, 0.42, { cols: 2, sill: false })
		.pane([1.8, 0.5, 0.92], 0.95, 0.72, { cols: 2, bar: 0.62 })
		.pane([1.8, 1.68, 0.88], 0.72, 0.56, { cols: 2 });
}

/** The gable that stands forward, its left side, its roof and its round window. */
function gable(v: Sight): void {
	const { c, f, k } = v;
	v.poly(c.side, left(-2.375, 1.3, 0.08, 3, 1.4))
		.poly(c.brickSide, left(-2.41, 0, 0.08, 3.06, 1.3))
		.paneLeft([-2.42, 0.5, -0.72], 0.6, 0.7)
		.paneLeft([-2.42, 0.5, 0.78], 0.6, 0.7)
		.paneLeft([-2.38, 1.62, 0.03], 0.6, 0.6)
		.poly(c.wall, [
			[-2.375, 1.3, 1.58],
			[-0.225, 1.3, 1.58],
			[-0.225, 2.7, 1.58],
			[-1.3, 4.65, 1.58],
			[-2.375, 2.7, 1.58]
		])
		.poly(c.brick, front(-1.3, 0, 1.61, 2.22, 1.3))
		.poly(c.wash, front(-1.3, 1.3, 1.62, 2.28, 0.09))
		.poly(c.roofSide, [
			[-2.58, 2.34, 1.82],
			[-1.3, 4.72, 1.82],
			[-1.3, 4.72, -1.66],
			[-2.58, 2.34, -1.66]
		]);
	const course = (i: number): Line => {
		const [x, y] = [-2.58 + i * 0.213, 2.34 + i * 0.397];
		return [
			[x, y, 1.82],
			[x, y, -1.66]
		];
	};
	v.rods(
		c.line,
		row(5, (i) => course(i + 1)),
		0.35
	).rod(
		c.roof,
		[
			[-2.56, 2.36, 1.84],
			[-1.3, 4.72, 1.84],
			[-0.03, 2.36, 1.84]
		],
		0.24 * k
	);
	const [x, y] = v.at([-1.3, 3.42, 1.6]);
	f.oval(c.line, x, y, 0.27 * k);
	f.oval(c.glass, x, y, 0.2 * k);
	v.rods(
		c.wall,
		[
			[
				[-1.5, 3.42, 1.6],
				[-1.1, 3.42, 1.6]
			],
			[
				[-1.3, 3.22, 1.6],
				[-1.3, 3.62, 1.6]
			]
		],
		0.6
	).pane([-1.3, 1.78, 1.6], 1.05, 0.78, { cols: 3, bar: 0.62 });
}

function bay(v: Sight): void {
	const { c } = v;
	const posts = [
		[-2.1, 1.62],
		[-1.8, 2.04],
		[-1.3, 2.04],
		[-0.8, 2.04],
		[-0.5, 1.62]
	] as const;
	v.poly(c.brickSide, [
		[-2.12, 0, 1.62],
		[-1.8, 0, 2.04],
		[-1.8, 0.42, 2.04],
		[-2.12, 0.42, 1.62]
	])
		.poly(c.brick, front(-1.3, 0, 2.04, 1, 0.42))
		.poly(c.glass, [
			[-2.1, 0.46, 1.62],
			[-1.8, 0.46, 2.04],
			[-0.8, 0.46, 2.04],
			[-0.5, 0.46, 1.62],
			[-0.5, 1.15, 1.62],
			[-0.8, 1.15, 2.04],
			[-1.8, 1.15, 2.04],
			[-2.1, 1.15, 1.62]
		])
		.rods(
			c.wall,
			posts.map(([x, z]) => [
				[x, 0.44, z],
				[x, 1.15, z]
			]),
			0.9
		)
		.poly(c.roof, [
			[-2.28, 1.15, 1.58],
			[-1.88, 1.15, 2.22],
			[-0.72, 1.15, 2.22],
			[-0.3, 1.15, 1.58],
			[-0.72, 1.6, 1.6],
			[-1.88, 1.6, 1.6]
		])
		.rod(
			c.line,
			[
				[-2.26, 1.15, 1.6],
				[-1.88, 1.15, 2.22],
				[-0.72, 1.15, 2.22],
				[-0.32, 1.15, 1.6]
			],
			0.8
		);
}

/** The path, the door behind its step, and the porch. */
function porch(v: Sight): void {
	const { c } = v;
	v.poly(c.wash, top(0.33, 0.06, 1.75, 1.2, 1.7))
		.poly(c.roof, front(0.33, 0.2, 0.9, 0.54, 1.12))
		.poly(c.glass, front(0.33, 0.86, 0.91, 0.38, 0.34))
		.block([0.33, 0, 1.3], [1.1, 0.14, 0.8], c.wash, c.side, c.wall)
		.rods(
			c.wall,
			[-0.17, 0.83].map((x) => [
				[x, 0.1, 1.53],
				[x, 1.6, 1.53]
			]),
			1.3
		)
		.poly(c.wall, [
			[-0.23, 1.6, 1.6],
			[0.89, 1.6, 1.6],
			[0.33, 2.1, 1.6]
		])
		.poly(c.roofSide, [
			[-0.36, 1.52, 1.66],
			[0.33, 2.18, 1.66],
			[0.33, 2.18, 0.86],
			[-0.36, 1.52, 0.86]
		])
		.rod(
			c.roof,
			[
				[-0.34, 1.52, 1.66],
				[0.33, 2.16, 1.66],
				[1, 1.52, 1.66]
			],
			1.7
		);
}

/** Bushes, the picket fence and the letter box. */
function garden(v: Sight): void {
	const { c } = v;
	for (const [x, z, r] of [
		[1.3, 1.15, 0.24],
		[1.85, 1.18, 0.28],
		[2.35, 1.1, 0.2],
		[-2.05, 2.2, 0.21],
		[-1.25, 2.36, 0.25]
	] as const)
		v.bush([x, r * 0.6, z], r);
	const picket = (i: number): Line => {
		const x = 1.3 + i * 0.28;
		return [
			[x, 0, 2.1],
			[x + 0.12, 0, 2.1],
			[x + 0.12, 0.46, 2.1],
			[x + 0.06, 0.58, 2.1],
			[x, 0.46, 2.1]
		];
	};
	v.poly(c.side, front(2.07, 0.2, 2.08, 1.6, 0.08))
		.many(c.wall, row(6, picket))
		.rod(
			c.line,
			[
				[0.02, 0, 2.2],
				[0.02, 0.66, 2.2]
			],
			1.1
		)
		.poly(c.roof, front(0.02, 0.62, 2.3, 0.26, 0.28));
}

export function houseUK(v: Sight): void {
	chimney(v);
	wing(v);
	gable(v);
	bay(v);
	porch(v);
	garden(v);
}

/* ---------- India ---------- */

/** A pierced parapet on the terrace from one [x, z] to another. */
function parapet(
	v: Sight,
	[ax, az]: readonly [number, number],
	[bx, bz]: readonly [number, number],
	parts: number
): void {
	const foot = 1.9;
	const post = (i: number): Line => {
		const [x, z] = [ax + ((bx - ax) * i) / parts, az + ((bz - az) * i) / parts];
		return [
			[x, foot, z],
			[x, foot + 0.4, z]
		];
	};
	v.rods(v.c.wall, row(parts + 1, post), 1).rod(
		v.c.roof,
		[
			[ax, foot + 0.44, az],
			[bx, foot + 0.44, bz]
		],
		1.3
	);
}

/** The water tank on its roof, `r` across from its middle foot, its sides `h` high and its lid as it narrows. */
export function tank(
	v: Sight,
	at: Vec3,
	o: { r: number; h: number; neck: number; lid: number; ribs: readonly number[]; over: number; wide: number },
	col: Parameters<Sight['poly']>[0],
	rib: Parameters<Sight['poly']>[0]
): void {
	const { f, k } = v;
	const [x, y] = v.at(at);
	const [r, h, neck, lid, over] = [o.r * k, o.h * k, o.neck * k, o.lid * k, o.over * k];
	f.path(col, way`M${x - r} ${y}v${-h}l${neck} ${-lid}h${2 * (r - neck)}l${neck} ${lid}v${h}Z`);
	f.line(rib, o.ribs.map((up) => way`M${x - over} ${y - up * k}h${2 * over}`).join(''), o.wide);
}

/** The ground floor, and the upper one that stands back behind its terrace. */
function floors(v: Sight): void {
	const { c } = v;
	v.block([0, 0, -0.3], [5, 0.2, 2.95], c.wash, c.side)
		.block([0, 0.2, -0.3], [4.6, 1.55, 2.6], c.wall, c.side)
		.paneLeft([-2.31, 0.66, -0.3], 0.8, 0.66)
		.block([0, 1.75, -0.3], [4.9, 0.15, 2.9], c.roof, c.roofSide, c.roof);
	parapet(v, [-2.28, -1.6], [0, -1.6], 7);
	v.poly(c.roofSide, top(-1.1, 1.91, -0.3, 2.3, 2.5))
		.block([0.98, 1.9, -0.45], [2.5, 1.45, 2.2], c.wall, c.side)
		.poly(c.line, left(-0.28, 1.92, -0.1, 0.66, 1.1))
		.poly(c.roof, left(-0.28, 1.92, -0.1, 0.5, 1))
		.paneLeft([-0.28, 2.4, -0.95], 0.5, 0.5)
		.block([0.98, 3.35, -0.45], [2.86, 0.15, 2.56], c.roof, c.roofSide, c.roof)
		.block([0.98, 3.5, -0.45], [2.6, 0.26, 2.3], c.wall, c.side, c.roofSide);
	tank(
		v,
		[1.5, 3.6, -0.75],
		{ r: 0.46, h: 0.8, neck: 0.28, lid: 0.22, ribs: [0.3, 0.6], over: 0.47, wide: 0.9 },
		c.line,
		c.side
	);
	v.poly(c.wall, front(0.98, 3.5, 0.7, 2.6, 0.26))
		.pane([1.42, 2.36, 0.67], 0.95, 0.68, { cols: 3 })
		.poly(c.roof, [
			[0.76, 3.12, 0.66],
			[2.08, 3.12, 0.66],
			[2.08, 3.06, 1],
			[0.76, 3.06, 1]
		])
		.rod(
			c.roof,
			[
				[0.78, 3.06, 1],
				[2.08, 3.06, 1]
			],
			1
		);
	parapet(v, [-2.28, -1.55], [-2.28, 1.02], 8);
	parapet(v, [-2.28, 1.02], [2.28, 1.02], 15);
}

/** What is behind the veranda, then its floor, its posts, its roof, and the marigolds. */
function veranda(v: Sight): void {
	const { c, f } = v;
	v.pane([1.74, 0.66, 1.02], 0.72, 0.66, { cols: 3 })
		.rod(
			c.roof,
			[
				[1.24, 1.42, 1.3],
				[2.26, 1.42, 1.3]
			],
			1.6
		)
		.block([-0.68, 0, 1.55], [3.62, 0.2, 1.15], c.wash, c.side, c.pale)
		.pane([-1.82, 0.54, 1.02], 0.62, 0.62, { cols: 3 })
		.pane([0.46, 0.54, 1.02], 0.62, 0.62, { cols: 3 })
		.poly(c.line, front(-0.68, 0.2, 1.02, 0.9, 1.22))
		.many(c.roof, [front(-0.88, 0.2, 1.03, 0.35, 1.1), front(-0.48, 0.2, 1.03, 0.35, 1.1)])
		.rods(
			c.wall,
			[-2.34, -1.3, -0.06, 0.98].map((x) => [
				[x, 0.2, 1.98],
				[x, 1.4, 1.98]
			]),
			1.7
		)
		.poly(c.roof, [
			[-2.6, 1.3, 2.36],
			[1.24, 1.3, 2.36],
			[1.24, 1.78, 1],
			[-2.6, 1.78, 1]
		])
		.rods(
			c.roofSide,
			row(11, (i) => [
				[-2.28 + i * 0.32, 1.78, 1],
				[-2.28 + i * 0.32, 1.3, 2.36]
			]),
			0.8
		)
		.rod(
			c.line,
			[
				[-2.6, 1.28, 2.36],
				[1.24, 1.28, 2.36]
			],
			1.3
		);
	for (let i = 0; i < 6; i++) {
		const [x, y] = v.at([-1.06 + i * 0.152, 1.1 - 0.08 * Math.sin((i / 5) * PI), 1.99]);
		f.oval('gold', x, y, 0.75);
	}
}

/** The step, two bushes, the low wall between its gate pillars, and the tulsi. */
function gate(v: Sight): void {
	const { c, f } = v;
	v.block([-0.68, 0, 2.3], [1.1, 0.1, 0.4], c.wall, c.side, c.wash)
		.bush([1.5, 0.15, 1.4], 0.24)
		.bush([2.1, 0.15, 1.4], 0.26)
		.poly(c.wall, front(1.85, 0, 2.62, 1.5, 0.4))
		.rod(
			c.roof,
			[
				[1.1, 0.43, 2.64],
				[2.6, 0.43, 2.64]
			],
			1.1
		);
	for (const pillar of [1, 2.65]) {
		v.block([pillar, 0, 2.62], [0.26, 0.72, 0.26], c.wall, c.side).rod(
			c.roof,
			[
				[pillar - 0.19, 0.75, 2.74],
				[pillar + 0.19, 0.75, 2.74]
			],
			1.2
		);
		const [x, y] = v.at([pillar, 0.92, 2.7]);
		f.oval('gold', x, y, 1.3);
	}
	v.bush([-2.15, 0.72, 2.55], 0.22)
		.block([-2.15, 0, 2.55], [0.36, 0.46, 0.36], c.wall, c.side)
		.rods(
			c.roof,
			[
				[
					[-2.38, 0.5, 2.75],
					[-1.92, 0.5, 2.75]
				],
				[
					[-2.4, 0.04, 2.75],
					[-1.9, 0.04, 2.75]
				]
			],
			1.2
		);
}

export function houseIN(v: Sight): void {
	floors(v);
	veranda(v);
	gate(v);
}

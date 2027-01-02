/** One flat in its block, drawn flat (MA-503). The floors that are somebody else's are drawn together, one stroke for all
 * their walls and one for all their windows; the family's own stands proud of them and lit. */
import { front, left } from './homes-sight.ts';
import type { Line, Sight } from './homes-sight.ts';
import { tank } from './homes-house.ts';

/** Which floor is the family's, from the ground. */
const OWN = 3;

/** The course of stone under and over the family's floor, round the side that is seen. */
const course = (y: number, w: number, d: number): Line => [
	[-w / 2 - 0.14, y, -d / 2],
	[-w / 2 - 0.14, y, d / 2 + 0.14],
	[w / 2 + 0.14, y, d / 2 + 0.14]
];

/** The family's balcony at [x, y], `w` wide, standing `deep` out from the wall at `z`. */
function balcony(v: Sight, x: number, y: number, z: number, w: number, deep: number): void {
	const { c } = v;
	const edge = z + deep;
	v.block([x, y - 0.03, z + deep / 2], [w + 0.1, 0.1, deep], c.wash, c.side, c.wall);
	for (const pot of [-0.3, 0.32])
		v.bush([x + pot * w, y + 0.38, edge - 0.2], 0.16).poly(
			'gold',
			front(x + pot * w, y + 0.07, edge - 0.12, 0.18, 0.18)
		);
	const rails = Math.round(w * 6);
	const lines = Array.from({ length: rails + 1 }, (_, i): Line => {
		const at = x - w / 2 + (w * i) / rails;
		return [
			[at, y + 0.05, edge],
			[at, y + 0.46, edge]
		];
	});
	const [a, b] = [x - w / 2, x + w / 2];
	lines.push(
		[
			[a, y + 0.48, z],
			[a, y + 0.48, edge],
			[b, y + 0.48, edge]
		],
		[
			[a, y + 0.06, z + deep / 2],
			[a, y + 0.46, z + deep / 2]
		]
	);
	v.rods(c.line, lines, 0.8);
}

/* ---------- Britain ---------- */

const UK = { floors: 5, high: 1.08, foot: 0.3, w: 4, d: 2.6 } as const;
const BAYS = [-1.12, 1.12] as const;

function othersUK(v: Sight): void {
	const { c } = v;
	const { floors, high, foot, w, d } = UK;
	const z = d / 2;
	const [courses, bays, fronts, windows, sides]: [Line[], Line[], Line[], Line[], Line[]] = [[], [], [], [], []];
	for (let i = 0; i < floors; i++) {
		if (i === OWN) continue;
		const y = foot + i * high;
		courses.push(front(0, y - 0.05, z + 0.05, w + 0.1, 0.1));
		for (const at of [-0.6, 0.6]) sides.push(left(-w / 2, y + 0.3, at, 0.5, 0.52));
		if (i) windows.push(front(0, y + 0.3, z, 0.52, 0.56));
		for (const x of BAYS) {
			bays.push(bayEnd(x, y, z));
			fronts.push(front(x, y, z + 0.42, 0.8, high));
			for (const half of [-0.2, 0.2]) windows.push(front(x + half, y + 0.34, z + 0.43, 0.34, 0.54));
			sides.push([
				[x - 0.62, y + 0.34, z + 0.06],
				[x - 0.43, y + 0.34, z + 0.37],
				[x - 0.43, y + 0.88, z + 0.37],
				[x - 0.62, y + 0.88, z + 0.06]
			]);
		}
	}
	v.many(c.wash, courses)
		.many(c.side, bays)
		.many(c.wall, fronts)
		.many(c.dim, [...windows, ...sides]);
}
/** The left cheek of a bay. */
const bayEnd = (x: number, y: number, z: number): Line => [
	[x - 0.66, y, z],
	[x - 0.4, y, z + 0.42],
	[x - 0.4, y + UK.high, z + 0.42],
	[x - 0.66, y + UK.high, z]
];

function ownUK(v: Sight): void {
	const { c } = v;
	const { high, foot, w, d } = UK;
	const y = foot + OWN * high;
	const z = d / 2 + 0.08;
	const lit = { frame: c.wall, glass: c.warm, bars: c.line };
	v.poly(c.roofSide, left(-w / 2 - 0.08, y, 0, d + 0.16, high)).poly(c.roof, front(0, y, z, w + 0.16, high));
	for (const at of [-0.6, 0.6]) v.paneLeft([-w / 2 - 0.08, y + 0.3, at], 0.5, 0.52, lit);
	for (const x of BAYS) {
		const posts = [-0.4, 0, 0.4].map((at): Line => [
			[x + at, y + 0.32, z + 0.43],
			[x + at, y + 0.92, z + 0.43]
		]);
		const sill: Line = [
			[x - 0.66, y + 0.31, z],
			[x - 0.42, y + 0.31, z + 0.44],
			[x + 0.42, y + 0.31, z + 0.44]
		];
		v.poly(c.roofSide, bayEnd(x, y, z))
			.poly(c.roof, front(x, y, z + 0.42, 0.8, high))
			.poly(c.warm, [
				[x - 0.64, y + 0.34, z + 0.03],
				[x - 0.4, y + 0.34, z + 0.42],
				[x + 0.4, y + 0.34, z + 0.42],
				[x + 0.4, y + 0.9, z + 0.42],
				[x - 0.4, y + 0.9, z + 0.42],
				[x - 0.64, y + 0.9, z + 0.03]
			])
			.rods(c.wall, [...posts, sill], 0.9);
	}
	v.pane([0, y + 0.26, z + 0.01], 0.52, 0.64, { ...lit, cols: 2, sill: false });
	balcony(v, 0, y, z, 0.92, 0.62);
	v.rods(c.wall, [course(y, w, d), course(y + high, w, d)], 1.1);
}

/** The slate roof, the stacks behind it and the dormers before it; its foot is at `y`. */
function roofUK(v: Sight, y: number): void {
	const { c } = v;
	for (const x of [-1.5, 1.5]) v.block([x, y + 0.2, -0.5], [0.62, 1.3, 0.42], c.wall, c.side);
	for (const x of [-1.5, 1.5])
		v.poly(c.brick, front(x, y + 1.48, -0.24, 0.74, 0.12)).many(
			c.brick,
			[-0.17, 0.17].map((pot) => front(x + pot, y + 1.6, -0.3, 0.15, 0.22))
		);
	v.poly(c.slateSide, [
		[-2.15, y, 1.45],
		[-2.15, y, -1.45],
		[-0.95, y + 1.05, 0]
	])
		.poly(c.slate, [
			[-2.15, y, 1.45],
			[2.15, y, 1.45],
			[0.95, y + 1.05, 0],
			[-0.95, y + 1.05, 0]
		])
		.rods(
			c.lit,
			[
				[
					[-1.85, y + 0.26, 1.09],
					[1.85, y + 0.26, 1.09]
				],
				[
					[-1.55, y + 0.53, 0.72],
					[1.55, y + 0.53, 0.72]
				]
			],
			0.5
		)
		.rod(
			c.brick,
			[
				[-2.15, y, -1.45],
				[-2.15, y, 1.45],
				[2.15, y, 1.45]
			],
			1.1
		)
		.rod(
			c.brick,
			[
				[-0.95, y + 1.07, 0],
				[0.95, y + 1.07, 0]
			],
			1
		);
	for (const x of BAYS)
		v.poly(c.wall, [
			[x - 0.28, y + 0.12, 1.3],
			[x + 0.28, y + 0.12, 1.3],
			[x + 0.28, y + 0.6, 1.3],
			[x, y + 0.9, 1.3],
			[x - 0.28, y + 0.6, 1.3]
		])
			.poly(c.slateSide, [
				[x - 0.36, y + 0.54, 1.34],
				[x, y + 0.95, 1.34],
				[x, y + 0.95, 0.4],
				[x - 0.36, y + 0.54, 0.9]
			])
			.rod(
				c.brick,
				[
					[x - 0.36, y + 0.54, 1.34],
					[x, y + 0.94, 1.34],
					[x + 0.36, y + 0.54, 1.34]
				],
				0.9
			)
			.poly(c.dim, front(x, y + 0.22, 1.32, 0.32, 0.32));
}

export function flatUK(v: Sight): void {
	const { c } = v;
	const { floors, high, foot, w, d } = UK;
	v.block([0, 0, 0], [w + 0.16, 0.34, d + 0.16], c.slate, c.slateSide).block(
		[0, foot, 0],
		[w, floors * high, d],
		c.wall,
		c.side
	);
	othersUK(v);
	/* The way in. */
	v.block([0, 0, d / 2 + 0.3], [1, 0.2, 0.6], c.wash, c.side, c.wall)
		.poly(c.slate, front(0, 0.2, d / 2 + 0.03, 0.62, 1))
		.poly(c.dim, front(0, 0.2, d / 2 + 0.04, 0.42, 0.84));
	ownUK(v);
	roofUK(v, foot + floors * high);
}

/* ---------- India ---------- */

const IN = { floors: 6, foot: 1, w: 3.7, d: 2.5, balcony: -0.86 } as const;
const WINDOWS = [0.5, 1.3] as const;

/** The pillars it stands on over its parking. */
function pillars(v: Sight): void {
	const { c } = v;
	const { w, d } = IN;
	const z = d / 2;
	v.block([0, 0, 0.15], [w + 0.5, 0.1, d + 0.9], c.wash, c.side, c.pale)
		.poly(c.slateSide, front(0, 0.1, 0.2, w - 0.1, 0.95))
		.poly(c.wall, front(0.7, 0.1, 0.7, 1.5, 0.95))
		.poly(c.dim, front(0.7, 0.1, 0.72, 0.56, 0.74));
	for (const x of [-1, -0.36, 0.36, 1])
		v.block([x * (w / 2 - 0.16), 0.1, z - 0.16], [0.26, 0.9, 0.26], c.slate, c.slateSide);
	v.block([-w / 2 + 0.16, 0.1, -z + 0.16], [0.26, 0.9, 0.26], c.slate, c.slateSide);
}

function othersIN(v: Sight): void {
	const { c } = v;
	const { floors, foot, w, d, balcony: x } = IN;
	const z = d / 2;
	const [courses, windows, slabs, ends, walls]: [Line[], Line[], Line[], Line[], Line[]] = [[], [], [], [], []];
	for (let i = 0; i < floors; i++) {
		const y = foot + i;
		courses.push(front(0, y - 0.05, z + 0.05, w + 0.1, 0.1));
		if (i === OWN) continue;
		for (const at of WINDOWS) {
			windows.push(front(at, y + 0.26, z, 0.46, 0.46));
			slabs.push(front(at, y + 0.78, z + 0.2, 0.74, 0.08));
		}
		for (const at of [-0.6, 0.6]) {
			windows.push(left(-w / 2, y + 0.26, at, 0.5, 0.46));
			slabs.push(left(-w / 2 - 0.2, y + 0.78, at, 0.74, 0.08));
		}
		windows.push(front(x, y + 0.06, z, 0.94, 0.78));
		walls.push(front(x, y - 0.03, z + 0.66, 1.6, 0.46));
		ends.push(left(x - 0.8, y - 0.03, z + 0.33, 0.66, 0.46));
	}
	v.many(c.wash, courses).many(c.dim, windows).many(c.slate, slabs).many(c.slateSide, ends).many(c.slate, walls);
}

function ownIN(v: Sight): void {
	const { c } = v;
	const { foot, w, d, balcony: x } = IN;
	const y = foot + OWN;
	const z = d / 2 + 0.08;
	const lit = { frame: c.wall, glass: c.warm, bars: c.line };
	v.poly(c.roofSide, left(-w / 2 - 0.08, y, 0, d + 0.16, 1)).poly(c.roof, front(0, y, z, w + 0.16, 1));
	for (const at of [-0.6, 0.6]) v.paneLeft([-w / 2 - 0.08, y + 0.26, at], 0.5, 0.46, lit);
	for (const at of WINDOWS)
		v.pane([at, y + 0.26, z], 0.46, 0.46, { ...lit, cols: 2, sill: false }).poly(
			c.line,
			front(at, y + 0.8, z + 0.2, 0.8, 0.09)
		);
	v.pane([x, y + 0.06, z], 0.94, 0.76, { ...lit, cols: 2, sill: false });
	v.rods(c.wall, [course(y, w, d), course(y + 1, w, d)], 1.1);
	balcony(v, x, y, z, 1.6, 0.78);
}

/** The flat roof with its parapet, the lift house and the tank; its foot is at `y`. */
function roofIN(v: Sight, y: number): void {
	const { c } = v;
	const { w, d } = IN;
	v.block([0, y, 0], [w + 0.24, 0.14, d + 0.24], c.slate, c.slateSide, c.slate)
		.block([0, y + 0.14, 0], [w + 0.1, 0.3, d + 0.1], c.wall, c.side, c.slateSide)
		.block([0.85, y + 0.2, -0.35], [1.3, 0.86, 1.2], c.wall, c.side)
		.block([0.85, y + 1.04, -0.35], [1.5, 0.12, 1.4], c.slate, c.slateSide, c.slate);
	const size = { r: 0.5, h: 0.75, neck: 0.32, lid: 0.24, ribs: [0.26, 0.54], over: 0.5, wide: 0.8 };
	tank(v, [-0.95, y + 0.3, -0.3], size, c.brick, c.wall);
	v.poly(c.wall, front(0, y + 0.14, d / 2 + 0.05, w + 0.1, 0.3)).rod(
		c.slate,
		[
			[-w / 2 - 0.05, y + 0.46, -d / 2],
			[-w / 2 - 0.05, y + 0.46, d / 2 + 0.05],
			[w / 2 + 0.05, y + 0.46, d / 2 + 0.05]
		],
		1
	);
}

export function flatIN(v: Sight): void {
	const { c } = v;
	const { floors, foot, w, d } = IN;
	pillars(v);
	v.block([0, foot, 0], [w, floors, d], c.wall, c.side);
	othersIN(v);
	ownIN(v);
	roofIN(v, foot + floors);
}

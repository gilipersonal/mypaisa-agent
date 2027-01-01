/** One flat in its block (MA-503), as blocks are built in each country: its own floor in full colour and lit, every other
 * quiet. */
import type { Corner2 } from '../bench.ts';
import type { Bench } from '../bench.ts';
import { PI } from '#lib/world/shapes.ts';
import { grown } from './homes-house.ts';
import { SIDES } from './homes-kit.ts';
import type { Hues, Kit, PaneLook } from './homes-kit.ts';

/** Which floor is the family's, from the ground. */
const OWN = 3;

interface Floor {
	i: number;
	/** Its foot. */
	y: number;
	own: boolean;
	/** How far it stands out of the block. */
	out: number;
	wall: Hues['wall'];
	glass: Hues['wall'];
	trim: Hues['wall'];
	/** Its windows. */
	look: PaneLook;
}
function floorOf({ c }: Kit, i: number, y: number): Floor {
	const own = i === OWN;
	const glass = own ? c.warm : c.pane;
	const trim = own ? c.wall : c.still2;
	const look = { glass, still: !own, frame: trim, bars: own ? c.line : c.still, silled: trim, cols: 2 };
	return { i, y, own, out: own ? 0.08 : 0, wall: own ? c.roof : c.still, glass, trim, look };
}
/** Its walls, and the course of stone it stands on: a bright one under and over the family's. */
function storey(p: Bench, { c }: Kit, { i, y, out, wall }: Floor, w: number, h: number, d: number): void {
	const proud = i === OWN || i === OWN + 1;
	const over = proud ? 0.28 : 0.12;
	p.box(w + out * 2, h, d + out * 2, { at: [0, y, 0], col: wall });
	p.box(w + over, 0.1, d + over, { at: [0, y - 0.05, 0], col: proud ? c.wall : c.wash });
}

/** The family's own balcony: a slab, a rail, two pots in leaf. */
function balcony(p: Bench, { c }: Kit, w: number, deep: number): void {
	const rails = Math.round(w * 7);
	p.box(w + 0.1, 0.1, deep, { at: [0, -0.03, deep / 2], col: c.wall });
	p.box(w, 0.07, 0.06, { at: [0, 0.44, deep - 0.04], col: c.line });
	for (let i = 0; i < rails; i++)
		p.box(0.035, 0.38, 0.035, {
			at: [-w / 2 + 0.03 + (i * (w - 0.06)) / (rails - 1), 0.07, deep - 0.04],
			col: c.line
		});
	for (const side of SIDES)
		p.box(0.06, 0.07, deep - 0.08, { at: [side * (w / 2 - 0.03), 0.44, deep / 2], col: c.line });
	for (const x of [-0.3, 0.32])
		p.ball(0.15, { at: [x * w, 0.36, deep - 0.2], fine: 0, col: c.roof, top: c.lit }).box(0.16, 0.18, 0.16, {
			at: [x * w, 0.07, deep - 0.2],
			col: c.gold
		});
}

/* ---------- Britain: a mansion block with two stacks of bay windows, a slate roof and chimneys ---------- */

const BAY: readonly Corner2[] = [
	[-0.66, 0],
	[-0.4, 0.42],
	[0.4, 0.42],
	[0.66, 0]
];
const BAY_POSTS: readonly Corner2[] = [
	[-0.64, 0.03],
	[-0.4, 0.42],
	[0, 0.42],
	[0.4, 0.42],
	[0.64, 0.03]
];
function bay(p: Bench, { own, wall, glass, trim }: Floor): void {
	p.lay(BAY, 0.34, { col: wall })
		.lay(grown(BAY, 0.97, 0.96), 0.56, { at: [0, 0.34, 0], col: glass, glow: own })
		.lay(BAY, 0.18, { at: [0, 0.9, 0], col: wall })
		.lay(grown(BAY, 1.07, 1.1), 0.06, { at: [0, 0.3, 0], col: trim });
	for (const [x, z] of grown(BAY_POSTS, 0.985, 0.985)) p.box(0.06, 0.58, 0.06, { at: [x, 0.33, z], col: trim });
}

/** A slate roof of four slopes, its dormers, a stack at each end. */
function slates(p: Bench, k: Kit, w: number, d: number): void {
	const { c } = k;
	k.hip(p, w + 0.3, 1.05, d + 0.3, 1.9, { col: c.slate, edge: c.brick, line: c.lit, rows: 4 });
	for (const x of [-1.12, 1.12]) {
		const dormer = p.sub([x, 0.12, 0.95]);
		dormer.box(0.56, 0.5, 0.7, { col: c.still });
		const roof = { over: 0.08, end: 0.05, rows: 0, thick: 0.07, col: c.slate, wall: c.still, edge: c.brick };
		k.gable(dormer.sub([0, 0.5, 0]), 0.56, 0.3, 0.72, roof);
		k.face(dormer, 0.34, 0.34, { at: [0, 0.1, 0.36], col: c.pane });
	}
	for (const x of [-1.5, 1.5]) {
		const stack = p.sub([x, 0.2, -0.5]);
		stack.box(0.62, 1.3, 0.42, { col: c.still }).box(0.74, 0.1, 0.54, { at: [0, 1.3, 0], col: c.still2 });
		for (const side of SIDES) k.pot(stack, [side * 0.17, 1.4, 0], c.lit);
	}
}

export function flatUK(p: Bench, k: Kit): void {
	const { c } = k;
	const [w, d, high, foot, floors] = [4, 2.6, 1.08, 0.3, 5];
	p.box(w + 0.16, 0.34, d + 0.16, { col: c.still2 });
	for (let i = 0; i < floors; i++) {
		const floor = floorOf(k, i, foot + i * high);
		const { y, out, look } = floor;
		storey(p, k, floor, w, high, d);
		const front = p.sub([0, 0, d / 2 + out]);
		for (const x of [-1.12, 1.12]) bay(front.sub([x, y, 0]), floor);
		if (i) k.panes(front, [[0, y + 0.3, 0.52, 0.56]], look);
		const plain = floor.own ? look : { ...look, sill: false };
		for (const side of SIDES)
			k.panes(
				p.sub([side * (w / 2 + out), 0, 0], (side * PI) / 2),
				[
					[-0.6, y + 0.3, 0.5, 0.52],
					[0.6, y + 0.3, 0.5, 0.52]
				],
				plain
			);
		k.panes(
			p.sub([0, 0, -d / 2 - out], PI),
			[
				[-1.2, y + 0.3, 0.52, 0.52],
				[0, y + 0.3, 0.52, 0.52],
				[1.2, y + 0.3, 0.52, 0.52]
			],
			plain
		);
	}
	balcony(p.sub([0, foot + OWN * high, d / 2 + 0.08]), k, 0.92, 0.62);
	/* The way in. */
	p.sub([0, 0, d / 2])
		.box(1, 0.12, 0.7, { at: [0, 0, 0.35], col: c.wash })
		.box(0.78, 0.12, 0.5, { at: [0, 0.12, 0.25], col: c.wall })
		.box(0.62, 0.98, 0.06, { at: [0, 0.24, 0.03], col: c.still2 })
		.box(0.44, 0.84, 0.05, { at: [0, 0.24, 0.06], col: c.pane })
		.box(0.98, 0.1, 0.5, { at: [0, 1.24, 0.25], col: c.still2 });
	slates(p.sub([0, foot + floors * high, 0]), k, w, d);
}

/* ---------- India: taller, on pillars over its parking, a balcony and a sun slab on every floor ---------- */

/** A floor's glass doors, and somebody else's balcony before them: a slab and its walls. */
function doors(p: Bench, k: Kit, { own, glass, trim }: Floor): void {
	const { c } = k;
	p.box(1.06, 0.76, 0.05, { at: [0, 0.06, 0.015], col: trim });
	k.face(p, 0.94, 0.7, { at: [0, 0.06, 0.05], col: glass, glow: own });
	k.face(p, 0.05, 0.7, { at: [0, 0.06, 0.062], col: own ? c.line : c.still });
	if (own) {
		balcony(p, k, 1.6, 0.78);
		return;
	}
	p.box(1.6, 0.09, 0.66, { at: [0, -0.03, 0.33], col: c.wash });
	p.box(1.6, 0.38, 0.07, { at: [0, 0.05, 0.63], col: c.still2 });
	for (const side of SIDES) p.box(0.07, 0.38, 0.6, { at: [side * 0.765, 0.05, 0.33], col: c.still2 });
}

/** A flat roof with its parapet, the lift house and its aerials, and the tank. `m` is which way round the block is. */
function terrace(p: Bench, k: Kit, w: number, d: number, m: 1 | -1): void {
	const { c } = k;
	p.box(w + 0.24, 0.14, d + 0.24, { col: c.slate });
	for (const side of SIDES)
		for (const [at, turn, long] of [
			[[0, 0.14, (side * d) / 2], 0, w + 0.1],
			[[(side * w) / 2, 0.14, 0], PI / 2, d]
		] as const)
			p.sub(at, turn)
				.box(long, 0.26, 0.1, { col: c.still })
				.box(long + 0.06, 0.06, 0.16, { at: [0, 0.26, 0], col: c.slate });
	p.box(1.3, 0.86, 1.2, { at: [0.85 * m, 0.14, -0.35], col: c.still });
	p.box(1.5, 0.1, 1.4, { at: [0.85 * m, 1, -0.35], col: c.slate });
	k.tank(p.sub([-0.95 * m, 0.14, -0.3]), 0.5, 0.72, { col: c.brick, sides: 8 });
	for (const x of [0.3, 0.7]) k.rod(p, [0.5 * m, 1.1, -0.35], [x * m, 1.55, -0.35], 0.035, c.lit);
}

export function flatIN(p: Bench, k: Kit, flip: boolean): void {
	const { c } = k;
	const [w, d, foot, floors] = [3.7, 2.5, 1, 6];
	const m = flip ? -1 : 1;
	p.box(w + 0.5, 0.1, d + 0.9, { at: [0, 0, 0.15], col: c.wash });
	for (const x of [-1, -0.36, 0.36, 1])
		for (const z of SIDES)
			p.box(0.26, foot - 0.1, 0.26, { at: [x * (w / 2 - 0.16), 0.1, z * (d / 2 - 0.16)], col: c.still2 });
	p.box(1.5, foot - 0.1, 1.6, { at: [0.7 * m, 0.1, -0.1], col: c.still }).box(0.56, 0.74, 0.05, {
		at: [0.7 * m, 0.1, 0.72],
		col: c.pane
	});
	for (let i = 0; i < floors; i++) {
		const floor = floorOf(k, i, foot + i);
		const { y, out, own } = floor;
		const look = { ...floor.look, sill: false };
		const shaded = { ...look, shade: own ? c.tile : c.still2 };
		storey(p, k, floor, w, 1, d);
		const front = p.sub([0, 0, d / 2 + out]);
		doors(front.sub([-0.86 * m, y, 0]), k, floor);
		k.panes(
			front,
			[
				[0.5 * m, y + 0.26, 0.46, 0.46],
				[1.3 * m, y + 0.26, 0.46, 0.46]
			],
			shaded
		);
		for (const side of SIDES) {
			const end = p.sub([side * (w / 2 + out), 0, 0], (side * PI) / 2);
			k.panes(
				end,
				[
					[-0.6, y + 0.26, 0.5, 0.46],
					[0.6, y + 0.26, 0.5, 0.46]
				],
				own ? shaded : look
			);
			if (!own) end.box(2, 0.07, 0.3, { at: [0, y + 0.8, 0.15], turn: [0.12, 0, 0], col: c.still2 });
		}
		k.panes(
			p.sub([0, 0, -d / 2 - out], PI),
			[
				[-1.15, y + 0.26, 0.5, 0.46],
				[0, y + 0.26, 0.5, 0.46],
				[1.15, y + 0.26, 0.5, 0.46]
			],
			own ? shaded : look
		);
	}
	/* Washing on the family's own line. */
	const line = p.sub([-0.86 * m, foot + OWN, d / 2 + 0.6]);
	for (const [x, wide, col] of [
		[-0.5, 0.2, c.wall],
		[0, 0.26, c.gold],
		[0.46, 0.2, c.wall]
	] as const)
		line.box(wide, 0.26, 0.02, { at: [x, 0.62, 0], col });
	line.box(1.6, 0.02, 0.02, { at: [0, 0.88, 0], col: c.line });
	terrace(p.sub([0, foot + floors, 0]), k, w, d, m);
}

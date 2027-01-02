/** What each record stands on, in 3D (MA-501): a home in its garden, money for a term on a flagged floor behind a rope, an
 * investment on a square, a pension on its lawn, and money for today in the forecourt of its bank. */
import type * as THREE from 'three';
import type { Bench } from '#lib/pictures/bench.ts';
import { TAU } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { HUB } from '../../../through/size.ts';
import { mix, soft } from '../../../through/sums.ts';
import { GARDEN, LAWN, type Growing } from '../garden.ts';
import { FOOT, grown } from '../plan.ts';
import { ROPES, TUBS } from '../places.ts';
import { paving, type Yard } from './kit.ts';
import { bench, cart, crate, fence, gardenTree, letterBox, postBox, rope, shrub, streetLamp, tub } from './props.ts';

const SIDES = [-1, 1] as const;
/** Grows what grows: its age, 0 to 1. */
export type Scene = (age: number) => void;
const STILL: Scene = () => undefined;

/** Each thing that grows hangs on its own foot, so that it can be young. */
function grows(yard: Yard, list: readonly Growing[]): Scene {
	const die = yard.s.dice('garden');
	const nodes = list.map((one) => {
		const node = yard.build(yard.still, { role: 'rest' }, (p) => {
			if (one.as === 'tree') gardenTree(p, yard.c, die, one.tint, one.apples);
			else shrub(p, yard.c, one.high, die);
		});
		node.position.set(one.at[0], FOOT, one.at[1]);
		return { node, one };
	});
	return (age) => {
		for (const { node, one } of nodes) node.scale.setScalar((one.as === 'tree' ? one.high : 1) * grown(age, one.young));
	};
}
/** Flags from the door to the gate. */
function way(yard: Yard, p: Bench, door: Vec3): void {
	const { T } = yard.s;
	for (let i = 0; i < 5; i++) {
		const t = i / 4;
		p.add(new T.CylinderGeometry(0.27, 0.28, 0.05, 7), {
			at: [mix(door[0], 0, soft(t)) + (i % 2 ? 0.05 : -0.05), 0.02, mix(door[2] + 0.35, HUB - 0.28, t)],
			turn: [0, i * 1.7, 0],
			scale: [1.12, 1, 0.74],
			col: yard.c.wash.clone().lerp(yard.c.sand, (i % 3) * 0.16)
		});
	}
}
function garden(yard: Yard): Scene {
	const { plan, c, s } = yard;
	const { what, family } = plan.tale;
	yard.build(yard.still, { role: 'rest' }, (top) => {
		const p = top.sub([0, FOOT, 0]);
		const r = HUB - 0.24;
		way(yard, p, plan.place([0.2, 0, 0.9], 2.34));
		// a plot has its own fence, and a home being built has none yet
		if (what === 'plot' || family === 'building') return;
		fence(p, c, r, 0.17, 1.12);
		fence(p, c, r, -0.17, -1.5);
		for (const side of SIDES)
			p.box(0.13, 0.66, 0.13, { at: [side * 0.36, 0, HUB - 0.32], col: c.wash }).box(0.18, 0.05, 0.18, {
				at: [side * 0.36, 0.66, HUB - 0.32],
				col: c.tone
			});
		letterBox(p.sub([0.72, 0, 3]), c, s);
		bench(p.sub([-2.5, 0, 1.9], 0.7, 0.92), c);
	});
	return grows(yard, GARDEN);
}
function lawn(yard: Yard): Scene {
	yard.build(yard.still, { role: 'rest' }, (top) => {
		const p = top.sub([0, FOOT, 0]);
		const side = yard.plan.pole ? -1 : 1;
		bench(p.sub([side * 2.55, 0, 1.85], -side * 0.7, 0.92), yard.c);
		streetLamp(p, yard.c, [-side * (yard.plan.pole ? -1.9 : 2.3), 0, 2.45], 1.15);
	});
	return grows(yard, LAWN);
}

/** A round floor two steps high, flagged. */
function floor(
	yard: Yard,
	p: Bench,
	o: { rows: number; from: number; cols: readonly THREE.Color[]; base: THREE.Color }
) {
	p.drum(3.36, 3.32, 0.05, { at: [0, FOOT, 0], col: o.base, sides: 48 });
	paving(yard, p, { from: o.from, to: 3.24, rows: o.rows, y: FOOT + 0.035, cols: o.cols });
	p.drum(o.from, o.from, 0.03, { at: [0, FOOT + 0.035, 0], col: yard.c.wash, sides: 16 });
}
/** How high the flags lie. */
const FLAGS = FOOT + 0.065;

function vault(yard: Yard): Scene {
	const { c, plan } = yard;
	yard.build(yard.still, { role: 'rest' }, (p) => {
		const cols = [c.wash, c.wash.clone().lerp(c.pale, 0.5), c.wash.clone().lerp(c.sand, 0.3)];
		floor(yard, p, { rows: 5, from: 0.5, cols, base: c.wash.clone().lerp(c.lit, 0.24) });
		if (plan.heap) {
			const [x, , z] = plan.heapAt;
			p.drum(0.98, 0.94, 0.07, { at: [x, FLAGS, z], col: c.stone, sides: 28 });
			p.drum(0.88, 0.86, plan.heapFoot - FLAGS - 0.07, { at: [x, FLAGS + 0.07, z], col: c.line, sides: 28 });
		}
		const floored = p.sub([0, FLAGS, 0]);
		for (const posts of ROPES) rope(floored, c, posts);
	});
	return STILL;
}

function square(yard: Yard): Scene {
	const { c, plan, s } = yard;
	const die = s.dice('square');
	yard.build(yard.still, { role: 'rest' }, (top) => {
		const cols = [c.wash, c.wash.clone().lerp(c.sand, 0.45), c.wall, c.wash.clone().lerp(c.pale, 0.6)];
		floor(yard, top, { rows: 6, from: 0.2, cols, base: c.wash.clone().lerp(c.sand, 0.5) });
		const p = top.sub([0, FLAGS, 0]);
		TUBS.forEach(([x, z], i) => {
			tub(p.sub([x, 0, z], 0, i > 1 ? 1.25 : 1), c, 1.15, die);
		});
		for (const side of SIDES) streetLamp(p, c, [side * 1.5, 0, 2.92], 1.15);
		bench(p.sub([-2.95, 0, 0.35], 1.25, 0.9), c);
		if (plan.tale.what !== 'investment_account') return;
		// what it holds is many things: the market's cart and crates stay in front of it
		cart(p.sub([2.25, 0, 2.15], -0.5, 0.92), c, s);
		crate(p.sub([-2.3, 0, 2.15], 0.5), c, c.gold);
		crate(p.sub([-1.85, 0, 2.55], 0.35), c, c.leaf);
		crate(p.sub([-2.28, 0.3, 2.17], 0.62, 0.9), c, c.leaf);
	});
	return STILL;
}

function forecourt(yard: Yard): Scene {
	const { c, s } = yard;
	const die = s.dice('forecourt');
	yard.build(yard.still, { role: 'rest' }, (top) => {
		const cols = [c.wash, c.wash.clone().lerp(c.sand, 0.4), c.wall, c.wash.clone().lerp(c.pale, 0.7)];
		floor(yard, top, { rows: 5, from: 0.3, cols, base: c.wash.clone().lerp(c.pale, 0.5) });
		const p = top.sub([0, FLAGS, 0]);
		for (const side of SIDES) {
			streetLamp(p, c, [side * 1.28, 0, 2.72], 1.25);
			tub(p.sub([side * 3.02, 0, 0.75], 0, 1.25), c, 1.3, die);
			tub(p.sub([side * 2.55, 0, -2.05], 0, 1.5), c, 1.4, die);
		}
		bench(p.sub([-2.45, 0, 2.05], 0.75), c);
		postBox(p.sub([2.35, 0, 2], -0.6), c, s);
		for (let i = 0; i < 20; i++) {
			const a = (i / 20) * TAU + 0.16;
			if (Math.cos(a) <= 0.86) shrub(top.sub([Math.sin(a) * 3.52, FOOT, Math.cos(a) * 3.52]), c, 0.17, die);
		}
	});
	return STILL;
}

export function sceneOf(yard: Yard): Scene {
	const { family } = yard.plan.tale;
	if (family === 'home' || family === 'building') return garden(yard);
	if (family === 'pension') return lawn(yard);
	if (family === 'term') return vault(yard);
	return family === 'money' ? forecourt(yard) : square(yard);
}

/** What stands round a thing on its island (MA-501): trees as old as it is, a fence, a bench, lamps, tubs, a cart. None of
 * it says anything about money. */
import type * as THREE from 'three';
import type { Bench } from '#lib/pictures/bench.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Stuff, Vec3 } from '#lib/world/types.ts';
import { mix } from '../../../through/sums.ts';
import type { Colours } from './kit.ts';
import { lamp } from './marks.ts';

type Die = () => number;
const SIDES = [-1, 1] as const;

const CROWN: readonly (readonly [number, number, number, number])[] = [
	[0, 2.2, 0, 0.78],
	[0.66, 1.84, 0.14, 0.52],
	[-0.64, 1.78, 0.06, 0.56],
	[0.1, 1.76, -0.58, 0.52],
	[0.05, 1.74, 0.58, 0.48],
	[0.42, 2.34, -0.24, 0.46],
	[-0.4, 2.42, 0.2, 0.44]
];
const BOUGHS: readonly (readonly [Vec3, Vec3, number])[] = [
	[[0, 0.95, 0], [0.5, 1.7, 0.1], 0.1],
	[[0, 0.8, 0], [-0.46, 1.6, -0.06], 0.09],
	[[0, 1.05, 0], [0.06, 1.7, 0.5], 0.08]
];
/** One high: a trunk that forks, and a crown of faceted clouds. `tint` is from deep to fresh. */
export function gardenTree(bench: Bench, c: Colours, die: Die, tint: number, apples = 0): void {
	const [deep, top] = [c.roof.clone().lerp(c.tone, tint), c.tone.clone().lerp(c.lit, 0.4 + tint * 0.5)];
	const p = bench.sub([0, 0, 0], die() * 6, 1 / 3);
	p.drum(0.17, 0.1, 1.5, { col: c.line, sides: 7 });
	for (const [from, to, thick] of BOUGHS) p.bar(from, to, thick, { col: c.line });
	for (const [x, y, z, r] of CROWN)
		p.ball(r * (0.94 + die() * 0.14), {
			at: [x, y, z],
			turn: [die() * 3, die() * 3, 0],
			scale: [1, 0.88, 1],
			col: deep,
			top,
			rough: 0.05
		});
	for (let i = 0; i < apples; i++) {
		const [x, y, z, r] = CROWN[1 + (i % 4)] ?? [0, 2, 0, 0.5];
		const round = Math.atan2(x, z) + (die() - 0.5) * 1.5;
		const up = (die() - 0.62) * 0.9;
		const out = Math.cos(up) * r * 0.95;
		const at: Vec3 = [x + Math.sin(round) * out, y + Math.sin(up) * r * 0.84, z + Math.cos(round) * out];
		p.ball(0.07, { at, fine: 0, col: c.gold });
	}
}
export function shrub(p: Bench, c: Colours, w: number, die: Die): void {
	const clouds = [
		[0, 0, 0, 1],
		[0.75, -0.02, 0.1, 0.72],
		[-0.7, -0.03, 0.05, 0.66],
		[0.1, -0.02, 0.6, 0.62]
	] as const;
	clouds.forEach(([x, , z, r], i) => {
		p.ball(w * r, {
			at: [x * w, w * 0.55 * r, z * w],
			turn: [die() * 3, die() * 6, 0],
			scale: [1.05, 0.85, 1],
			fine: i || w < 0.2 ? 0 : 1,
			col: c.roof,
			top: c.lit,
			rough: 0.05
		});
	});
}

const on = (r: number, angle: number, y = 0): Vec3 => [Math.sin(angle) * r, y, Math.cos(angle) * r];

/** A picket fence along the plot's round edge, between two angles. */
export function fence(p: Bench, c: Colours, r: number, from: number, to: number): void {
	const high = 0.46;
	const count = Math.max(2, Math.round((Math.abs(to - from) * r) / 0.23));
	const angle = (i: number): number => mix(from, to, Math.min(count, i) / count);
	for (let i = 0; i <= count; i++) {
		const own = p.sub(on(r, angle(i)), angle(i));
		const pale = [
			[-0.05, 0],
			[0.05, 0],
			[0.05, high * 0.78],
			[0, high],
			[-0.05, high * 0.78]
		] as const;
		own.cut(pale, 0.035, { col: c.wall });
		if (i % 6 && i !== count) continue;
		own.box(0.09, high * 1.1, 0.09, { at: [0, 0, -0.04], col: c.wash });
		own.box(0.13, 0.04, 0.13, { at: [0, high * 1.1, -0.04], col: c.tone });
	}
	for (let i = 0; i < count; i += 2)
		for (const y of [high * 0.26, high * 0.61])
			p.bar(on(r - 0.03, angle(i), y), on(r - 0.03, angle(i + 2), y), 0.04, { col: c.shade, sides: 4 });
}

export function bench(p: Bench, c: Colours): void {
	for (const z of [-0.13, 0, 0.13]) p.box(1.05, 0.045, 0.1, { at: [0, 0.32, z], col: c.wall });
	for (const y of [0.48, 0.63]) p.box(1.05, 0.1, 0.04, { at: [0, y, -0.2], col: c.wall });
	for (const x of [-0.42, 0.42]) {
		p.box(0.06, 0.32, 0.34, { at: [x, 0, 0], col: c.line });
		p.box(0.06, 0.74, 0.06, { at: [x, 0, -0.2], col: c.line });
	}
}
/** A clipped tree in a tub. */
export function tub(p: Bench, c: Colours, high: number, die: Die): void {
	p.drum(0.2, 0.26, 0.34, { col: c.wall, sides: 8 })
		.drum(0.28, 0.28, 0.06, { at: [0, 0.34, 0], col: c.tone, sides: 8 })
		.drum(0.045, 0.035, high * 0.5, { at: [0, 0.36, 0], col: c.line, sides: 5 });
	const cloud = (r: number, at: Vec3, fine: number, col: THREE.Color): void => {
		p.ball(r, { at, turn: [die() * 3, die() * 3, 0], fine, col, top: c.lit, rough: 0.05 });
	};
	cloud(high * 0.3, [0, 0.36 + high * 0.66, 0], 1, c.roof);
	cloud(high * 0.2, [0.05, 0.36 + high * 0.98, 0.02], 0, c.tone);
}
export function crate(p: Bench, c: Colours, col: THREE.Color): void {
	p.box(0.5, 0.3, 0.36, { col: c.sand });
	for (const y of [0.02, 0.15]) p.box(0.54, 0.09, 0.4, { at: [0, y, 0], col: c.wall });
	for (let i = 0; i < 6; i++)
		p.ball(0.088, {
			at: [-0.15 + (i % 3) * 0.15, 0.33, i < 3 ? -0.08 : 0.08],
			col,
			top: i % 2 ? c.pale : c.wash
		});
}
/** A handcart with something on it. */
export function cart(p: Bench, c: Colours, { T }: Stuff): void {
	p.box(1, 0.26, 0.6, { at: [0, 0.34, 0], col: c.tone }).box(1.08, 0.06, 0.68, { at: [0, 0.58, 0], col: c.wall });
	for (const side of SIDES) {
		const z = side * 0.37;
		p.add(new T.TorusGeometry(0.25, 0.045, 6, 14), { at: [-0.22, 0.27, z], col: c.line })
			.box(0.44, 0.04, 0.04, { at: [-0.22, 0.25, side * 0.34], col: c.line })
			.box(0.04, 0.44, 0.04, { at: [-0.22, 0.05, side * 0.34], col: c.line })
			.bar([0.45, 0.5, side * 0.27], [1, 0.66, side * 0.27], 0.05, { col: c.wall });
	}
	for (let i = 0; i < 15; i++)
		p.ball(0.105, {
			at: [-0.4 + (i % 5) * 0.2, 0.68 + (i > 9 ? 0.09 : 0), -0.18 + Math.floor(i / 5) * 0.18],
			col: i % 3 ? c.gold : c.leaf,
			top: c.wall
		});
}
/** Brass posts with a rope between them. */
export function rope(p: Bench, c: Colours, posts: readonly (readonly [number, number])[]): void {
	posts.forEach(([x, z], i) => {
		p.drum(0.13, 0.13, 0.05, { at: [x, 0, z], col: c.line, sides: 10 })
			.drum(0.035, 0.035, 0.62, { at: [x, 0.04, z], col: c.gold, sides: 6 })
			.ball(0.07, { at: [x, 0.7, z], col: c.gold });
		const before = posts[i - 1];
		if (!before) return;
		const hangs = (t: number): Vec3 => [mix(before[0], x, t), 0.6 - Math.sin(t * PI) * 0.17, mix(before[1], z, t)];
		for (let k = 0; k < 6; k++) p.bar(hangs(k / 6), hangs((k + 1) / 6), 0.05, { col: c.tone });
	});
}
export function letterBox(p: Bench, c: Colours, { T }: Stuff): void {
	p.box(0.07, 0.5, 0.07, { col: c.line }).box(0.22, 0.13, 0.32, { at: [0, 0.5, 0], col: c.tone });
	const lid = new T.CylinderGeometry(0.11, 0.11, 0.32, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2);
	p.add(lid, { at: [0, 0.63, 0], col: c.tone }).box(0.02, 0.18, 0.03, { at: [0.13, 0.57, -0.07], col: c.gold });
}
export function postBox(p: Bench, c: Colours, { T }: Stuff): void {
	p.drum(0.27, 0.27, 0.08, { col: c.line, sides: 14 })
		.drum(0.22, 0.22, 0.82, { at: [0, 0.08, 0], col: c.red, sides: 14 })
		.drum(0.26, 0.26, 0.07, { at: [0, 0.9, 0], col: c.redDeep, sides: 14 })
		.add(new T.SphereGeometry(0.235, 14, 6, 0, TAU, 0, PI / 2), {
			at: [0, 0.96, 0],
			scale: [1, 0.62, 1],
			col: c.red,
			soft: true
		})
		.box(0.24, 0.05, 0.06, { at: [0, 0.74, 0.205], col: c.ink })
		.box(0.2, 0.15, 0.04, { at: [0, 0.5, 0.21], col: c.wall });
}
export const streetLamp = (p: Bench, c: Colours, at: Vec3, k: number): void => {
	lamp(p.sub(at, 0, k), c);
};

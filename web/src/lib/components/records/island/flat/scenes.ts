/** What a record stands on, cut from paper (MA-501): the 3D scenes' own things, each in the same place. */
import type { Shape } from '#lib/world/flat/pen.ts';
import { HUB } from '../../../through/size.ts';
import { mix } from '../../../through/sums.ts';
import type { Pose, Vec3 } from '../../../through/types.ts';
import { GARDEN, LAWN, type Growing } from '../garden.ts';
import { FOOT, grown, type Plan } from '../plan.ts';
import { ROPES, TUBS } from '../places.ts';
import { LAYER } from './ground.ts';
import { lampOf } from './marks.ts';
import { blend, hang, on, round, type Cut, type Hex, type Inks, type Paper } from './paper.ts';

const SIDES = [-1, 1] as const;
/** The top of the turf, and of a laid floor. */
const TURF = FOOT + 0.03;
export const FLOOR = FOOT + 0.065;

/* ---------- small things, each in its own units ---------- */

const tree = ({ poly, dot }: Cut, c: Inks, [dark, light]: readonly [Hex, Hex], apples: boolean): Shape[] => [
	poly(c.line, [
		[-0.17, 0],
		[0.17, 0],
		[0.1, 1.5],
		[0.5, 2],
		[0.36, 2.1],
		[0, 1.6],
		[-0.4, 2.1],
		[-0.54, 1.98],
		[-0.1, 1.3]
	]),
	dot(dark, 0.7, 1.86, 0.55),
	dot(dark, -0.68, 1.8, 0.6),
	dot(dark, 0, 1.78, 0.66),
	dot(dark, 0.02, 2.3, 0.78),
	dot(light, -0.24, 2.46, 0.52),
	dot(light, -0.74, 1.96, 0.36),
	dot(light, 0.54, 2.04, 0.28),
	...(apples ? APPLES : []).map(([x, y]) => dot(c.gold, x, y, 0.08))
];
const APPLES = [
	[0.72, 1.6],
	[-0.86, 1.62],
	[-0.4, 1.5],
	[0.3, 1.66],
	[0.44, 2.36],
	[-0.5, 2.2],
	[0.96, 1.96]
] as const;
const bush = ({ dot }: Cut, c: Inks): Shape[] => [
	dot(c.roof, -0.55, 0.5, 0.62),
	dot(c.roof, 0.56, 0.46, 0.58),
	dot(c.roof, 0, 0.72, 0.78),
	dot(c.lit, -0.22, 0.94, 0.46),
	dot(c.lit, -0.7, 0.66, 0.3)
];
const tubOf = ({ poly, box, dot }: Cut, c: Inks, high: number): Shape[] => [
	poly(c.wall, [
		[-0.2, 0],
		[0.2, 0],
		[0.26, 0.36],
		[-0.26, 0.36]
	]),
	box(c.tone, -0.28, 0.34, 0.56, 0.06),
	box(c.line, -0.035, 0.4, 0.07, high * 0.4),
	dot(c.roof, 0, 0.36 + high * 0.66, high * 0.31),
	dot(blend(c.tone, c.lit, 0.5), -0.07, 0.4 + high * 0.74, high * 0.2),
	dot(c.tone, 0.05, 0.36 + high * 0.98, high * 0.2)
];
const seat = ({ box }: Cut, c: Inks): Shape[] => [
	...[-0.45, 0.39].map((x) => box(c.line, x, 0, 0.06, 0.72)),
	box(c.wall, -0.52, 0.3, 1.04, 0.07),
	box(c.wall, -0.52, 0.46, 1.04, 0.09),
	box(c.wall, -0.52, 0.61, 1.04, 0.09)
];
const letters = ({ box, dot }: Cut, c: Inks): Shape[] => [
	box(c.line, -0.035, 0, 0.07, 0.5),
	box(c.tone, -0.11, 0.48, 0.22, 0.16),
	dot(c.tone, 0, 0.64, 0.11),
	box(c.gold, 0.09, 0.55, 0.03, 0.2)
];
const gatepost = ({ box }: Cut, c: Inks): Shape[] => [
	box(c.wash, -0.065, 0, 0.13, 0.62),
	box(c.tone, -0.09, 0.62, 0.18, 0.05)
];
const brass = ({ box, dot }: Cut, c: Inks): Shape[] => [
	box(c.line, -0.13, 0, 0.26, 0.06),
	box(c.gold, -0.035, 0.05, 0.07, 0.6),
	dot(c.gold, 0, 0.7, 0.07)
];
const crateOf = ({ box, dot }: Cut, c: Inks, col: Hex): Shape[] => [
	...[-0.18, 0, 0.18].map((x) => dot(col, x, x ? 0.34 : 0.37, 0.11)),
	box(c.wall, -0.28, 0, 0.56, 0.3),
	box(c.sand, -0.28, 0.12, 0.56, 0.05)
];
const cartOf = ({ poly, box, dot }: Cut, c: Inks): Shape[] => [
	...[-0.36, -0.14, 0.08, 0.3].map((x, i) => dot(i % 2 ? c.leaf : c.gold, x, 0.72, 0.13)),
	box(c.tone, -0.5, 0.34, 1, 0.28),
	box(c.wall, -0.55, 0.58, 1.1, 0.08),
	poly(c.wall, [
		[0.5, 0.48],
		[1.02, 0.66],
		[1.02, 0.72],
		[0.5, 0.56]
	]),
	dot(c.line, -0.22, 0.26, 0.26),
	dot(c.wash, -0.22, 0.26, 0.17),
	dot(c.line, -0.22, 0.26, 0.06)
];
const post = ({ poly, box }: Cut, c: Inks): Shape[] => [
	box(c.line, -0.27, 0, 0.54, 0.08),
	box(c.red, -0.22, 0.08, 0.44, 0.84),
	box(c.redDeep, -0.26, 0.9, 0.52, 0.07),
	poly(c.red, [
		[-0.23, 0.97],
		[0.23, 0.97],
		[0.16, 1.08],
		[0, 1.12],
		[-0.16, 1.08]
	]),
	box(c.ink, -0.13, 0.74, 0.26, 0.05),
	box(c.wall, -0.1, 0.48, 0.2, 0.16)
];

/* ---------- the scenes ---------- */

export class Scene {
	readonly #p: Paper;
	readonly #plan: Plan;

	constructor(p: Paper, plan: Plan) {
		this.#p = p;
		this.#plan = plan;
	}
	#stand(name: string, at: Vec3, size: number, make: (cut: Cut, c: Inks) => Shape[]): void {
		const p = this.#p;
		const v = p.still(at);
		p.thing(p.see(v).d, () => {
			p.stamp(name, v, size, (cut) => make(cut, p.c));
		});
	}
	#shadow(at: Vec3, r: number, long: number): void {
		const p = this.#p;
		p.thing(LAYER.shade, () => {
			p.shadow(p.still(at), r, long);
		});
	}
	#grow(list: readonly Growing[], age: number): void {
		const { c } = this.#p;
		for (const { as, at, high, young, tint, apples } of list) {
			const size = high * grown(age, young);
			const foot: Vec3 = [at[0], TURF, at[1]];
			if (as === 'bush') {
				this.#shadow(foot, size * 0.9, size * 0.7);
				this.#stand('bush', foot, size, bush);
				continue;
			}
			this.#shadow(foot, size * 0.34, size * 0.5);
			const cols = [blend(c.roof, c.tone, tint), blend(c.tone, c.lit, 0.4 + tint * 0.5)] as const;
			this.#stand(`tree ${String(tint)}`, foot, size / 3, (cut) => tree(cut, c, cols, apples !== undefined));
		}
	}
	#garden(): void {
		const p = this.#p;
		const { c } = p;
		const { what, family } = this.#plan.tale;
		const door = this.#plan.place([0.2, 0, 0.9], 2.34);
		p.thing(LAYER.floor, () => {
			for (let i = 0; i < 5; i++) {
				const t = i / 4;
				const v = p.still([mix(door[0], 0, t), TURF + 0.01, mix(door[2] + 0.35, HUB - 0.28, t)]);
				p.face(round(0.28, v[1], 9, i, [v[0], v[2]]), blend(c.wash, c.sand, (i % 3) * 0.16));
			}
		});
		if (what === 'plot' || family === 'building') return;
		const r = HUB - 0.24;
		const pales = Array.from({ length: 44 }, (_, i) => -1.5 + (i * 2.62) / 43)
			.filter((a) => Math.abs(a) >= 0.17)
			.map((a) => [p.still(on(a, r, TURF)), p.still(on(a, r, 0.55))]);
		const rails = [0.26, 0.44].flatMap((y) =>
			(
				[
					[-1.5, -0.17],
					[0.17, 1.12]
				] as const
			).map(([from, to]) => Array.from({ length: 13 }, (_, i) => p.still(on(mix(from, to, i / 12), r, y))))
		);
		p.thing(p.see([0, 0, r]).d, () => {
			p.lines(rails, c.wash, 0.045);
			p.lines(pales, c.wall, 0.07);
		});
		for (const side of SIDES) this.#stand('gatepost', [side * 0.36, TURF, HUB - 0.32], 1, gatepost);
		this.#stand('letters', [0.72, TURF, 3], 1, letters);
		this.#stand('seat', [-2.5, TURF, 1.9], 0.92, seat);
	}
	#lawn(): void {
		const side = this.#plan.pole ? -1 : 1;
		this.#stand('seat', [side * 2.55, TURF, 1.85], 0.92, seat);
		this.#stand('lamp', [this.#plan.pole ? -1.9 : -2.3, TURF, 2.45], 1.15, lampOf);
	}
	#floor(r: number, col: Hex): void {
		const p = this.#p;
		const seam = blend(col, p.c.lit, 0.42);
		p.thing(LAYER.floor, () => {
			p.drum({ r, from: TURF, to: FLOOR, sides: 40, col: blend(col, p.c.lit, 0.3), top: col });
			for (let row = 0; row < 3; row++) {
				const [from, to] = [r * (row ? 0.36 + row * 0.2 : 0.12), r * (0.56 + row * 0.2) - 0.03];
				const count = 7 + row * 5;
				const seams = Array.from({ length: count }, (_, i) => {
					const a = (i / count) * Math.PI * 2 + row;
					return [p.still(on(a, from, FLOOR)), p.still(on(a, to, FLOOR))];
				});
				p.lines(seams, seam, 0.03);
				p.lines([round(to + 0.03, FLOOR, 40)], seam, 0.03, { shut: true });
			}
		});
	}
	#tub([x, z]: readonly [number, number], size: number, high: number): void {
		const at: Vec3 = [x, FLOOR, z];
		this.#shadow(at, 0.34 * size, 0.5);
		this.#stand(`tub ${String(high)}`, at, size, (cut, c) => tubOf(cut, c, high));
	}
	#rope(posts: readonly (readonly [number, number])[]): void {
		const p = this.#p;
		const feet = posts.map(([x, z]) => p.still([x, FLOOR, z]));
		feet.forEach((v, i) => {
			p.thing(p.see(v).d, () => {
				const before = feet[i - 1];
				if (before) p.lines([hang(before, v, 0.6, 0.17)], p.c.tone, 0.055);
				p.stamp('brass', v, 1, (cut) => brass(cut, p.c));
			});
		});
	}
	#square(): void {
		const { c } = this.#p;
		this.#floor(3.34, blend(c.wash, c.sand, 0.34));
		TUBS.forEach((at, i) => {
			this.#tub(at, i > 1 ? 1.25 : 1, 1.15);
		});
		for (const side of SIDES) this.#stand('lamp', [side * 1.5, FLOOR, 2.92], 1.15, lampOf);
		if (this.#plan.tale.what !== 'investment_account') return;
		this.#stand('crate', [-2.3, FLOOR, 2.15], 1, (cut) => crateOf(cut, c, c.gold));
		this.#stand('crate leaf', [-1.8, FLOOR, 2.6], 1, (cut) => crateOf(cut, c, c.leaf));
		this.#stand('cart', [2.25, FLOOR, 2.15], 0.95, cartOf);
	}
	#forecourt(): void {
		const { c } = this.#p;
		this.#floor(3.34, blend(c.wash, c.pale, 0.24));
		for (const side of SIDES) {
			this.#stand('lamp', [side * 1.28, FLOOR, 2.72], 1.25, lampOf);
			this.#tub([side * 3.02, 0.75], 1.25, 1.3);
			this.#tub([side * 2.55, -2.05], 1.5, 1.4);
		}
		this.#stand('seat', [-2.45, FLOOR, 2.05], 1, seat);
		this.#stand('post', [2.35, FLOOR, 2], 1, post);
	}
	draw(pose: Pose): void {
		const { c } = this.#p;
		const { family } = this.#plan.tale;
		const age = this.#plan.lengths.age(pose);
		if (family === 'home' || family === 'building') {
			this.#garden();
			this.#grow(GARDEN, age);
		} else if (family === 'pension') {
			this.#lawn();
			this.#grow(LAWN, age);
		} else if (family === 'term') {
			this.#floor(3.3, blend(c.wash, c.pale, 0.2));
			for (const posts of ROPES) this.#rope(posts);
		} else if (family === 'money') this.#forecourt();
		else this.#square();
	}
}

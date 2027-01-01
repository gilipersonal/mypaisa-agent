/** What the three pensions share in 3D (MA-503): their warm wood and clear blues, cloth sewn from loose corners, and the
 * garden's front, with the gate that stays shut until its age. */
import type * as THREE from 'three';
import { PI, solidOf } from '#lib/world/shapes.ts';
import type { Corner, Triangle } from '#lib/world/shapes.ts';
import type { Stuff, Three } from '#lib/world/types.ts';
import { arc, strip } from '../bench.ts';
import type { Bench, Corner2 } from '../bench.ts';
import type { Paints } from '../paints.ts';
import { AGE_UNIT, ageLines, GATE, GATE_TOP, lawn, rayEnd, RAYS, steps } from '../pension-shapes.ts';
import type { Gated } from '../pension-shapes.ts';
import type { SolidLook } from '../types.ts';

export type PensionLook = SolidLook & Gated;

/* ---------- the colours ---------- */

/** Under the blue light of the night gold and wood would turn olive and grey. */
function warmed(s: Stuff, colour: THREE.Color): THREE.Color {
	return s.night ? colour.clone().multiply(new s.T.Color(1.55, 1.12, 0.62)) : colour;
}
export function huesOf(s: Stuff, c: Paints) {
	const space = s.T.SRGBColorSpace;
	const { h, s: strong, l } = c.tone.getHSL({ h: 0, s: 0, l: 0 }, space);
	/** A paler step that is still blue and not grey. */
	const paler = (much: number) => new s.T.Color().setHSL(h, Math.max(strong, 0.7), l + (1 - l) * much, space);
	return {
		wood: warmed(s, s.paint('sand').lerp(s.paint('gold'), 0.34)),
		bark: warmed(s, s.paint('sand', 'deep').lerp(s.paint('gold', 'deep'), 0.45)),
		gold: warmed(s, c.gold),
		/** What is lit by itself at night keeps the gold as it is. */
		sun: c.gold,
		ray: c.gold.clone().lerp(c.white, 0.08),
		sand: s.paint('sand', 'lit'),
		white: c.white,
		cream: c.wall,
		tone: c.tone,
		deep: c.deep,
		line: c.line,
		lit: paler(0.2),
		pale: paler(s.night ? 0.42 : 0.5),
		wash: paler(s.night ? 0.6 : 0.76)
	};
}
export type Hues = ReturnType<typeof huesOf>;

/* ---------- cloth, leaves and boards: loose corners ---------- */

export const quad = (a: Corner, b: Corner, c: Corner, d: Corner): Triangle[] => [
	[a, b, c],
	[a, c, d]
];
/** Triangles seen from one side, or from `both`. */
export function skin(T: Three, triangles: readonly Triangle[], both = false): THREE.BufferGeometry {
	return solidOf(T, both ? [...triangles, ...triangles.map(([a, b, c]): Triangle => [a, c, b])] : triangles);
}
/** A board that faces us, and one that lies flat: for a crowd, where only the faces that are seen are drawn. */
export const wall = (x0: number, x1: number, y0: number, y1: number, z: number): Triangle[] =>
	quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
export const floor = (x0: number, x1: number, z0: number, z1: number, y: number): Triangle[] =>
	quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);

/* ---------- the gate ---------- */

/** A pen's line as a flat ribbon that faces us, its corners mitred. */
function ribbon(line: readonly Corner2[], wide: number, z: number): Triangle[] {
	const sides = line.map(([x, y], i): [Corner, Corner] => {
		const across = (from: Corner2 | undefined, to: Corner2 | undefined): Corner2 | null => {
			if (!from || !to) return null;
			const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
			const long = Math.hypot(dx, dy) || 1;
			return [-dy / long, dx / long];
		};
		const [before, after] = [across(line[i - 1], line[i]), across(line[i], line[i + 1])];
		const a = before ?? after ?? [0, 1];
		const b = after ?? a;
		const [mx, my] = [a[0] + b[0], a[1] + b[1]];
		const k = (Math.min(1.9, 2 / Math.max(0.3, mx * mx + my * my)) * wide) / 2;
		return [
			[x + mx * k, y + my * k, z],
			[x - mx * k, y - my * k, z]
		];
	});
	return steps(sides).flatMap(([[l0, r0], [l1, r1]]) => quad(r0, r1, l1, l0));
}
/** The age on the sun. From afar the rounder figures have every other corner; a 2 and a 5 would lose their shape. */
function number(s: Stuff, leaf: Bench, h: Hues, age: number | undefined, plain: boolean): void {
	const ribbons = ageLines(age).flatMap(({ figure, line }) => {
		const whole = !plain || line.length < 7 || figure === '5' || figure === '2';
		const kept = whole ? line : line.filter((_, i) => i % 2 === 0 || i === line.length - 1);
		return ribbon(kept, 0.24 * AGE_UNIT, 0.052);
	});
	if (ribbons.length) leaf.add(skin(s.T, ribbons), { col: h.line });
}

/** Two posts and an arched leaf whose bars are the rays of its sun. It is shut unless the pension can be reached now. */
function gate(p: Bench, h: Hues, o: PensionLook, x: number, z: number): void {
	const { s, plain = false } = o;
	const { w, r, y } = GATE;
	const half = w / 2;
	const own = p.sub([x, 0, z], 0, 0.84);
	for (const side of [-1, 1]) {
		const at = side * (half + 0.08);
		own.box(0.13, 0.84, 0.13, { at: [at, 0, 0], col: h.white });
		const cap = new s.T.ConeGeometry(0.13, 0.13, 4, 1, true).rotateY(PI / 4).translate(0, 0.065, 0);
		own.add(cap, { at: [at, 0.84, 0], col: h.tone });
	}
	const leaf = own.sub([-half, 0.05, 0], o.lock === false ? -1.2 : 0).sub([half, 0, 0]);
	const top = plain ? GATE_TOP.filter((_, i) => i % 2 === 0) : GATE_TOP;
	leaf.cut(strip([[half - 0.035, 0], ...top, [0.035 - half, 0]], 0.065), 0.07, { col: h.tone });
	leaf.box(w - 0.05, 0.1, 0.07, { at: [0, y - 0.1, 0], col: h.tone });
	for (const ray of RAYS)
		leaf
			.sub([0, y, 0], [0, 0, ray - PI / 2])
			.box(0.055, rayEnd(ray) - 0.2, 0.035, { at: [0, 0.2, 0], col: h.ray, glow: true });
	leaf.cut(arc(0, y, r, 0, PI, plain ? 6 : 9), 0.1, { col: h.sun, glow: true });
	number(s, leaf, h, o.age, plain);
}
function pickets(p: Bench, h: Hues, from: number, to: number, z: number, count: number): void {
	const high = 0.28;
	const post: Corner2[] = [
		[-0.05, 0],
		[0.05, 0],
		[0.05, high - 0.05],
		[0, high],
		[-0.05, high - 0.05]
	];
	for (let i = 0; i < count; i++)
		p.cut(post, 0.035, { at: [from + ((to - from) * i) / (count - 1), 0, z], col: h.white });
	p.box(Math.abs(to - from), 0.04, 0.03, { at: [(from + to) / 2, high * 0.5, z - 0.03], col: h.white });
}

/** Where the garden's front is, and the gate's middle from the garden's. */
export const FRONT = 0.96;
/** The garden's front: the gate on one side, a low fence on the other. */
export function front(p: Bench, h: Hues, o: PensionLook): void {
	const side = sideOf(o);
	gate(p, h, o, side * 0.62, FRONT);
	pickets(p, h, -side * 0.98, side * 0.1, FRONT, o.plain ? 4 : 7);
}
/** The same for a crowd: two posts and the sun. */
export function lowFront(p: Bench, h: Hues, { s }: PensionLook): void {
	p.add(skin(s.T, [...wall(0.2, 0.3, 0, 0.72, FRONT), ...wall(0.94, 1.04, 0, 0.72, FRONT)]), { col: h.white });
	const sun = steps(arc(0.62, 0.1, 0.27, 0, PI, 4)).map(([[x0, y0], [x1, y1]]): Triangle => [
		[0.89, 0.1, FRONT],
		[x0, y0, FRONT],
		[x1, y1, FRONT]
	]);
	p.add(skin(s.T, sun.slice(1)), { col: h.sun, glow: true });
}

/* ---------- what else they share ---------- */

/** Which of the three cloths it has. */
export const clothOf = (o: Gated): number => (o.look ?? 0) % 3;
/** Left to itself, the second of a type has its gate on the left. */
export const sideOf = (o: Gated): 1 | -1 => o.side ?? (clothOf(o) === 1 ? -1 : 1);

/** A lantern on the ground, lit at night. */
export function lantern(p: Bench, h: Hues, x: number, z: number): void {
	p.sub([x, 0.04, z], 0.4, 1.1)
		.drum(0.1, 0.1, 0.03, { sides: 6, col: h.line })
		.drum(0.075, 0.085, 0.19, { sides: 6, at: [0, 0.03, 0], col: h.sun, glow: true })
		.drum(0.115, 0.02, 0.1, { sides: 6, at: [0, 0.22, 0], col: h.line });
}
export function sands(p: Bench, h: Hues, o: Gated): void {
	p.lay(lawn(1.22, 1, 0.14, clothOf(o) + 1), 0.05, { col: h.sand });
}
/** How a thing that hangs comes to rest, `t` from 0 to 1, from `far` out. */
export function sway(t: number | undefined, far: number): number {
	return t === undefined || t >= 1 ? 0 : far * Math.cos(t * PI * 3.5) * (1 - t) * (1 - t);
}

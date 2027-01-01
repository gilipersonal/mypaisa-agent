/** What the deposits have in common (MA-503). One sign runs through them all: a gold ring that closes as the term runs,
 * from the top and round with the clock. Besides it a padlock, a flag, and the marks that lie on a face. */
import type * as THREE from 'three';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Three, Vec3 } from '#lib/world/types.ts';
import { arc, rounded, strip } from '../bench.ts';
import type { Bench, BenchOptions, Corner2 } from '../bench.ts';
import type { Paints } from '../paints.ts';
import { termOf } from '../term.ts';
import type { Solid, SolidLook, SolidPicture } from '../types.ts';

/** The kind's colours with two golds. */
export interface Gilt extends Paints {
	/** What shines by itself at night: the ring, the flag, the coins on a calendar. */
	sun: THREE.Color;
}
export type Make = (p: Bench, c: Gilt, o: SolidLook) => void;

/** Gold turns olive under the blue light of the night, so there it is warmed; what shines by itself is not. */
function giltOf(c: Paints, night: boolean): Gilt {
	if (!night) return { ...c, sun: c.gold };
	const gold = c.gold.clone();
	return { ...c, sun: c.gold, gold: gold.setRGB(gold.r * 1.6, gold.g * 1.08, gold.b * 0.55) };
}

/** A deposit as it is drawn and as one of a crowd, its flag on `top`: in front of whatever it is, and to its right. */
export function deposit(make: Make, low: Make, top: Vec3, move?: SolidPicture['move']): SolidPicture {
	const gilded =
		(own: Make, big: number): Solid =>
		(p, paints, o) => {
			const c = giltOf(paints, o.s.night);
			own(p, c, o);
			if (o.soon) flag(p, c, o, top, big);
		};
	return { draw: gilded(make, 1.15), low: gilded(low, 1.3), ...(move ? { move } : {}) };
}

/* ---------- sheets and marks ---------- */

export const oblong = (w: number, h: number): Corner2[] => [
	[-w / 2, 0],
	[w / 2, 0],
	[w / 2, h],
	[-w / 2, h]
];
/** An outline with a hole in it: a wall with a doorway. */
export function shapeOf(T: Three, outline: readonly Corner2[], hole?: readonly Corner2[]): THREE.Shape {
	const corners = (of: readonly Corner2[]): THREE.Vector2[] => of.map(([x, y]) => new T.Vector2(x, y));
	const shape = new T.Shape(corners(outline));
	if (hole) shape.holes.push(new T.Path(corners(hole)));
	return shape;
}
/** A flat sheet on a face, which looks to +z: two triangles instead of a solid. */
export function sheet(
	p: Bench,
	o: SolidLook,
	outline: readonly Corner2[],
	look: BenchOptions,
	hole?: readonly Corner2[]
): void {
	p.add(new o.s.T.ShapeGeometry(shapeOf(o.s.T, outline, hole), 4), look);
}
/** A mark on a face, `deep`: raised where it is seen near, a sheet in a crowd. */
function mark(
	p: Bench,
	o: SolidLook,
	outline: readonly Corner2[],
	deep: number,
	{ at: [x, y, z], col }: { at: Vec3; col: THREE.Color }
): void {
	if (o.plain) sheet(p, o, outline, { at: [x, y, z + deep / 2], col });
	else p.cut(outline, deep, { at: [x, y, z], col });
}

/** The sign of the rupee, 1 wide, its middle on `at`. */
export function rupee(
	p: Bench,
	o: SolidLook,
	{ at, big, deep, col }: { at: Vec3; big: number; deep: number; col: THREE.Color }
): void {
	const own = p.sub(at, 0, big);
	const bow: Corner2[] = [
		[-0.5, -0.04],
		[-0.24, -0.04],
		[0.06, 0.06],
		[0.2, 0.38],
		[0.06, 0.7],
		[-0.24, 0.8]
	];
	const leg: Corner2[] = [
		[-0.5, -0.06],
		[0.2, -0.78],
		[0.42, -0.78],
		[-0.24, -0.06]
	];
	/* Each a hair thinner than the one before, so that no two faces lie in one plane and shimmer. */
	mark(own, o, oblong(1, 0.16), deep, { at: [0, 0.66, 0], col });
	mark(own, o, oblong(1, 0.16), deep * 0.98, { at: [0, 0.3, 0], col });
	mark(own, o, strip(bow, -0.17), deep * 0.96, { at: [0, 0, 0], col });
	mark(own, o, leg, deep * 0.94, { at: [0, 0, 0], col });
}

/* ---------- the ring ---------- */

export interface RingLook {
	at: Vec3;
	inner: number;
	outer: number;
	/** What the gold runs on. */
	track: THREE.Color;
	deep?: number;
}
/** The track, and on it the gold as far as the term has gone. */
export function ring(p: Bench, c: Gilt, o: SolidLook, { at, inner, outer, track, deep = 0.05 }: RingLook): void {
	const { T } = o.s;
	const full = termOf(o);
	const facets = o.plain ? 14 : 28;
	p.add(new T.RingGeometry(inner, outer, facets), { at, col: track });
	if (!full) return;
	const [x, y, z] = at;
	const count = Math.max(1, Math.ceil(facets * full));
	const gone = TAU * full;
	if (o.plain) {
		const gold = new T.RingGeometry(inner, outer, count, 1, PI / 2 - gone, gone);
		p.add(gold, { at: [x, y, z + 0.016], col: c.sun, glow: true });
		return;
	}
	/* An outline that closed on itself would be a disc. */
	const end = PI / 2 - Math.min(gone, TAU * 0.9999);
	const band = [...arc(0, 0, outer, PI / 2, end, count), ...arc(0, 0, inner, end, PI / 2, count)];
	p.cut(band, deep, {
		at: [x, y, z + 0.012],
		col: c.sun,
		top: c.gold.clone().lerp(c.white, 0.25),
		glow: true
	});
}

/** A white medal that the ring runs round, for a picture with no round thing of its own. Its middle is on `at`. */
export function medal(
	p: Bench,
	c: Gilt,
	o: SolidLook,
	{ at, lean, r, thick, inner, outer }: Record<'lean' | 'r' | 'thick' | 'inner' | 'outer', number> & { at: Vec3 }
): void {
	if (termOf(o) === null) return;
	const own = p.sub(at, [lean, 0, 0]);
	own.disc(r, thick, { col: c.white, sides: o.plain ? 12 : 20 });
	const track = c.tone.clone().lerp(c.white, 0.4);
	ring(own, c, o, { at: [0, 0, thick / 2 + 0.005], inner, outer, track, deep: 0.04 });
}

/* ---------- a keyhole, a padlock, a flag, a seal ---------- */

/** A keyhole as it is seen from far: one sheet. */
export const KEYHOLE: readonly Corner2[] = [
	[-0.06, -0.14],
	[0.06, -0.14],
	[0.08, 0.1],
	[-0.08, 0.1]
];

/** Gold with a dark hoop, its foot on `at`, where the record cannot be reached yet. */
export function padlock(p: Bench, c: Gilt, o: SolidLook, at: Vec3, big: number): void {
	if (!o.lock) return;
	const { T } = o.s;
	const { plain } = o;
	const own = p.sub(at, 0, big);
	if (plain) own.box(0.54, 0.44, 0.16, { col: c.gold });
	else own.cut(rounded(0.56, 0.46, 0.08, 2), 0.2, { bevel: 0.03, col: c.gold });
	own.add(new T.TorusGeometry(0.15, 0.05, plain ? 3 : 5, plain ? 4 : 8, PI), { at: [0, 0.42, 0], col: c.line });
	if (plain) {
		const hole: Corner2[] = [
			[-0.05, 0.1],
			[0.05, 0.1],
			[0.07, 0.3],
			[-0.07, 0.3]
		];
		sheet(own, o, hole, { at: [0, 0, 0.09], col: c.line });
		return;
	}
	const slot: Corner2[] = [
		[-0.045, 0],
		[0.045, 0],
		[0.025, 0.16],
		[-0.025, 0.16]
	];
	own
		.disc(0.065, 0.04, { at: [0, 0.27, 0.1], col: c.line, sides: 9 })
		.cut(slot, 0.04, { at: [0, 0.1, 0.1], col: c.line });
}

/** It pays within the month. In a crowd it is larger and simpler, and seen from both sides all the same. */
function flag(p: Bench, c: Gilt, o: SolidLook, at: Vec3, big: number): void {
	const small = Boolean(o.plain) || Boolean(o.low);
	const own = p.sub(at, 0, big * (small ? 1.45 : 1));
	own.drum(0.022, 0.018, 0.62, { col: c.line, sides: 4 });
	const look = { col: c.sun, glow: true };
	if (small) {
		const pennant = (way: 1 | -1): Corner2[] => [
			[0, 0.3],
			[0.44 * way, 0.45],
			[0, 0.6]
		];
		sheet(own, o, pennant(1), { at: [0, 0, 0.02], ...look });
		sheet(own, o, pennant(-1), { at: [0, 0, -0.02], turn: [0, PI, 0], ...look });
		return;
	}
	const cloth: Corner2[] = [
		[0, 0.28],
		[0.26, 0.33],
		[0.5, 0.26],
		[0.42, 0.42],
		[0.5, 0.58],
		[0.26, 0.6],
		[0, 0.6]
	];
	own.cut(cloth, 0.03, look);
}

/** A pleated rosette with two tails, the ring round its face. */
export function seal(p: Bench, c: Gilt, o: SolidLook, at: Vec3, big: number): void {
	const own = p.sub(at, 0, big);
	for (const side of [-1, 1]) {
		const tail: Corner2[] = [
			[side * 0.06 - 0.13, 0],
			[side * 0.3 - 0.15, -0.78],
			[side * 0.3, -0.68],
			[side * 0.3 + 0.15, -0.78],
			[side * 0.06 + 0.13, 0]
		];
		mark(own, o, tail, 0.05, { at: [0, 0, -0.03], col: c.deep });
	}
	const face = { at: [0, 0, 0.05], col: c.deep } as const;
	if (o.plain) own.disc(0.45, 0.1, { ...face, sides: 10 });
	else own.cut(pleats(20), 0.1, face);
	ring(own, c, o, { at: [0, 0, 0.108], inner: 0.22, outer: 0.36, track: c.tone.clone().lerp(c.white, 0.42) });
	if (!o.plain) own.disc(0.15, 0.05, { at: [0, 0, 0.115], col: c.white, sides: 12 });
}
function pleats(count: number): Corner2[] {
	return Array.from({ length: count * 2 }, (_, i): Corner2 => {
		const a = (i / (count * 2)) * TAU;
		const r = i % 2 ? 0.4 : 0.47;
		return [Math.cos(a) * r, Math.sin(a) * r];
	});
}

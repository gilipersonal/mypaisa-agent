/** Where each island stands (MA-497): on a ring that turns, or close to, with one in front and the others waiting on the
 * horizon. Pure numbers, no three.js: the world, its camera and its tests read the same places. A place on the ring is a
 * number of steps, not an angle: 0 is the first island in front, 1.5 is halfway from the second to the third, and it runs
 * on past the last, so that turning on never winds back. Lengths are the world's own: 1 is about a storey, y is up and
 * +z comes towards the reader. */
import type { WorldPad } from './types.ts';

export const TAU = Math.PI * 2;
/** The radius every island is modelled at. The largest stands on Home at this size, the rest smaller by their part. */
export const LAND = 5;
/** Every island's size while amounts are hidden, as a part of LAND. */
const EVEN = 0.62;
/** How far apart two islands stand when there are only one or two, which cannot go round. */
const APART = 1.25;

export const clamp = (x: number, low: number, high: number): number => (x < low ? low : x > high ? high : x);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const soft = (x: number): number => {
	const t = clamp(x, 0, 1);
	return t * t * (3 - 2 * t);
};
/** Between two sizes or distances, so that each step looks as long as the one before. */
export const geo = (a: number, b: number, t: number): number =>
	Math.exp(mix(Math.log(Math.max(a, 1e-5)), Math.log(Math.max(b, 1e-5)), t));
/** An angle brought to the half turn either side of the front. */
export function wrap(a: number): number {
	const once = (a + Math.PI) % TAU;
	return (once < 0 ? once + TAU : once) - Math.PI;
}
const around = (i: number, n: number): number => ((i % n) + n) % n;

/* ---------- one scale for land and stone, from zero ---------- */

export interface Scale {
	/** The radius of an island's land. */
	land: (part: number, even: number) => number;
	/** The width of a stone: `w * w` is on the same scale as `Math.PI * r * r`. */
	block: (part: number, even: number) => number;
}

/** `even` runs from 0, true sizes, to 1, every one the same. The largest island fills LAND, unless a stone is larger. */
export function scaleOf(isles: readonly number[], stones: readonly number[]): Scale {
	const most = Math.max(...isles, ...stones.map((s) => s * 0.8), 0) || 1;
	const per = (Math.PI * LAND * LAND) / most;
	return {
		land: (part, even) => mix(Math.sqrt((Math.max(0, part) * per) / Math.PI), LAND * EVEN, even),
		block: (part, even) => (part <= 0 ? 0 : mix(Math.sqrt(part * per), LAND * 0.27, even))
	};
}

/* ---------- the ring ---------- */

export interface Ring {
	n: number;
	/** False for one or two islands, which stand side by side. */
	closed: boolean;
	/** Each island's own place, as an angle. */
	turns: readonly number[];
	/** The angle from each to the next. */
	gaps: readonly number[];
	/** How fast the ring turns as each one passes the front, so that it never jerks between a wide gap and a narrow one. */
	slopes: readonly number[];
	/** The widest two neighbours: how large the ring has to be. */
	reach: number;
}

/** Islands stand a little further apart where they are larger, so that the gaps between them look even. */
export function ringOf(radii: readonly number[]): Ring {
	const n = radii.length;
	const closed = n > 2;
	const r = (i: number): number => radii[around(i, n)] ?? 0;
	const pairs = radii.map((x, i) => x + r(i + 1));
	const widest = Math.max(0, ...pairs);
	const wide = pairs.map((x) => x + 0.55 * widest);
	const sum = wide.reduce((a, b) => a + b, 0) || 1;
	const gaps = wide.map((x) => (closed ? TAU * mix(1 / n, x / sum, 0.32) : APART));
	const turns: number[] = [];
	gaps.reduce((angle, gap) => {
		turns.push(angle);
		return angle + gap;
	}, 0);
	const slopes = gaps.map((after, i) => {
		const before = gaps[around(i - 1, n)] ?? after;
		return (2 * before * after) / (before + after);
	});
	return { n, closed, turns, gaps, slopes, reach: n === 1 ? r(0) * 1.6 : widest || 1 };
}

/** The angle the ring is turned to at a place on it: through each island's own angle, and smoothly between. */
export function angleAt(ring: Ring, place: number): number {
	if (!ring.closed) return place * APART;
	const { n } = ring;
	const rounds = Math.floor(place / n);
	const within = place - rounds * n;
	const i = Math.min(n - 1, Math.floor(within));
	const f = within - i;
	const gap = ring.gaps[i] ?? 0;
	const from = ring.slopes[i] ?? 0;
	const to = ring.slopes[around(i + 1, n)] ?? 0;
	const eased = ((gap * (3 - 2 * f) + to * (f - 1)) * f + from * (1 - f) * (1 - f)) * f;
	return rounds * TAU + (ring.turns[i] ?? 0) + eased;
}

/** All that has to be known of a ring to count round it. */
export type Round = Pick<Ring, 'n' | 'closed'>;

/** Which island is nearest the front at a place on the ring. */
export function nearest(ring: Round, place: number): number {
	const i = Math.round(place);
	return ring.closed ? around(i, ring.n) : clamp(i, 0, Math.max(0, ring.n - 1));
}

/** The place where island `i` is in front, going the short way from here. */
export function placeOf(ring: Round, from: number, i: number): number {
	if (!ring.closed) return i;
	return shortWay(Math.round(from), i, ring.n);
}

/** The nearest whole step to `from` that shows the `i`th of `n` which go round. */
export function shortWay(from: number, i: number, n: number): number {
	const on = around(i - from, n);
	return from + (on > n / 2 ? on - n : on);
}

/** The two a place lies between, and how far from the first to the second. */
export function ends(place: number, n: number, round: boolean): readonly [a: number, b: number, f: number] {
	const a = Math.floor(place);
	const on = (i: number): number => (round ? around(i, n) : clamp(i, 0, n - 1));
	return [on(a), on(a + 1), place - a];
}

/* ---------- the room there is ---------- */

/** What the page's cards and sheets leave clear, in px. */
export interface Room {
	w: number;
	h: number;
	/** The shape of it: 0 a phone held upright, 1 a wide desk. */
	wide: number;
}

export function roomOf(size: { w: number; h: number }, pad: WorldPad): Room {
	const w = Math.max(120, size.w - pad.left - pad.right);
	// under a sheet at its full height the picture keeps its size and runs on beneath it
	const h = Math.max(120, size.h - pad.top - pad.bottom, Math.min(size.h - pad.top, w * 0.36));
	return { w, h, wide: clamp((w / h - 0.8) / 0.65, 0, 1) };
}

/** How the ring is laid out for a room. An upright phone gets a narrow, deep ring whose back rides high, so that all five
 * are seen one above the other; a desk gets a wide one, seen from lower. */
export interface Lay {
	/** Half the ring's width, and half its depth. */
	rx: number;
	rz: number;
	/** How much higher the far side rides. */
	raise: number;
	/** How far to either side the others wait when one is near. */
	aside: number;
	/** How far up the camera stands, in radians: before the ring, and before one island. */
	up: number;
	upNear: number;
	wide: number;
}

export function layOf(room: Room, reach: number): Lay {
	const q = room.wide;
	return {
		rx: reach * mix(0.86, 1.36, q),
		rz: reach * mix(1.12, 1.05, q),
		raise: mix(2.9, 0.9, q),
		aside: LAND * mix(1.55, 2.05, q),
		up: mix(0.29, 0.19, q) - 0.045 * clamp((room.w / room.h - 1.5) / 1.1, 0, 1),
		upNear: mix(0.37, 0.31, q),
		wide: q
	};
}

/* ---------- where an island stands ---------- */

export interface Moment {
	/** The ring's angle, from `angleAt`. */
	turn: number;
	/** 0 before the ring, 1 close to. */
	near: number;
	/** 0 true sizes, 1 all the same. */
	even: number;
}

/** One island's own numbers. */
export interface Size {
	/** Its radius on the one scale. */
	r: number;
	/** How much of it is left standing: a member's part, 0 to 1. */
	part: number;
	/** How much higher it rides, 0 to 1. */
	lift: number;
}

export interface Stand {
	x: number;
	y: number;
	z: number;
	/** The radius it is drawn at, and the one it has on the one scale. */
	r: number;
	scaled: number;
	/** How far round from the front it is. */
	angle: number;
	yaw: number;
}

export function standOf(i: number, ring: Ring, lay: Lay, size: Size, now: Moment): Stand {
	const from = (ring.turns[i] ?? 0) - now.turn;
	const angle = ring.closed ? wrap(from) : from;
	const s = Math.sin(angle);
	const c = Math.cos(angle);
	const back = (1 - c) / 2;
	const wide = s * (1 + 0.34 * back);
	const front = soft(1 - Math.abs(angle) / 1.2);
	const scaled = size.r * Math.sqrt(Math.max(0, size.part));

	/* On the ring. A small island comes a little nearer and lower as it comes to the front, so that it is met, not
	   looked for; those at the back ride a little apart in height, as things afloat do. */
	const small = mix(LAND, LAND * EVEN, now.even) - size.r;
	const ringX = lay.rx * wide;
	const ringY = lay.raise * back + Math.sin(i * 2.1 + 0.6) * 0.32 * (1 - front) - small * 0.1 * front;
	const ringZ = lay.rz * c + small * 4.6 * front;

	/* Close to. Every island is drawn as large as the largest, since here its things are compared, not the islands; the
	   others wait small on the horizon, which the camera looks down on. */
	const met = soft(1 - Math.abs(angle) / 1.5);
	const nearZ = 15 * (c - 1);
	const nearY =
		((1 - met) * mix(3.7, 2.5, lay.wide) * (1 + 0.35 * back) + nearZ * Math.sin(lay.upNear)) / Math.cos(lay.upNear);

	return {
		x: mix(ringX, lay.aside * wide, now.near),
		y: mix(ringY + size.lift * LAND * 0.13 * (1 - now.even), nearY, now.near),
		z: mix(ringZ, nearZ, now.near),
		r: geo(scaled, geo(size.r * 0.36, LAND, met), now.near),
		scaled,
		angle,
		yaw: 0.66 * s + 0.12 * Math.sin(2 * angle)
	};
}

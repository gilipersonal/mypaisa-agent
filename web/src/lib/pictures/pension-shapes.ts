/** The corners the three pensions are made of (MA-503), in 3D and flat alike: a rocking chair, a hammock between two palms,
 * and a jhoola, the swing seat of an Indian home. Each is what one looks forward to, kept behind a garden gate until an
 * age: the gate's bars are the rays of a rising sun, and on the sun is the age it opens. No three.js here. */
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Corner } from '#lib/world/shapes.ts';
import type { Corner2 } from './bench.ts';

/** What a pension's picture is told besides how the record stands. */
export interface Gated {
	/** The age its gate opens; left out, the sun has no number. */
	age?: number | undefined;
	/** 0, 1 or 2: another cloth, so that two pensions of one type are told apart; a rocking chair has two of them. */
	look?: number | undefined;
	/** The side its gate is on: 1 the right, -1 the left. */
	side?: 1 | -1 | undefined;
}

/** Each of a line with the one after it. */
export const steps = <X>(line: readonly X[]): [X, X][] =>
	line.slice(1).flatMap((to, i): [X, X][] => {
		const from = line[i];
		return from === undefined ? [] : [[from, to]];
	});

/* ---------- the age on the sun: ten figures, each one line of a pen in a box 1 wide and 1.6 high ---------- */

/** A bow from one angle to another, in degrees. */
function bow(x: number, y: number, rx: number, ry: number, from: number, to: number, n: number): Corner2[] {
	return Array.from({ length: n + 1 }, (_, i): Corner2 => {
		const a = ((from + ((to - from) * i) / n) * PI) / 180;
		return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
	});
}
const FIGURES = new Map<string, readonly Corner2[]>([
	['0', bow(0.5, 0.8, 0.42, 0.72, 90, 450, 12)],
	[
		'1',
		[
			[0.16, 1.2],
			[0.56, 1.52],
			[0.56, 0.08]
		]
	],
	['2', [...bow(0.5, 1.1, 0.4, 0.42, 165, -38, 6), [0.1, 0.08], [0.94, 0.08]]],
	['3', [...bow(0.46, 1.16, 0.38, 0.36, 150, -80, 6), ...bow(0.46, 0.46, 0.42, 0.38, 80, -150, 7)]],
	[
		'4',
		[
			[0.7, 0.08],
			[0.7, 1.52],
			[0.06, 0.48],
			[0.98, 0.48]
		]
	],
	['5', [[0.86, 1.52], [0.24, 1.52], [0.18, 0.86], ...bow(0.46, 0.54, 0.42, 0.46, 110, -145, 8)]],
	['6', [[0.72, 1.52], [0.34, 1.16], [0.1, 0.72], ...bow(0.5, 0.5, 0.41, 0.42, 165, -195, 11)]],
	[
		'7',
		[
			[0.08, 1.52],
			[0.92, 1.52],
			[0.36, 0.08]
		]
	],
	['8', [...bow(0.5, 1.16, 0.34, 0.36, -90, 270, 9), ...bow(0.5, 0.44, 0.41, 0.37, 90, -270, 10)]],
	['9', [[0.28, 0.08], [0.66, 0.44], [0.9, 0.88], ...bow(0.5, 1.1, 0.41, 0.42, -15, 345, 11)]]
]);
/** How high the age is, and where its foot is on the sun. */
const AGE = { h: 0.21, y: 0.03 };
/** One unit of a figure's box, on the gate. */
export const AGE_UNIT = AGE.h / 1.6;

/** The lines of the age, one for each figure, where they stand on the gate; none for an age no gate would open at. */
export function ageLines(age: number | undefined): { figure: string; line: Corner2[] }[] {
	const whole = Math.round(age ?? 0);
	if (!(whole > 0 && whole < 100)) return [];
	const said = Array.from(String(whole));
	const step = 1.26 * AGE_UNIT;
	const left = -(said.length * step - 0.26 * AGE_UNIT) / 2;
	return said.map((figure, i) => ({
		figure,
		line: (FIGURES.get(figure) ?? []).map(([x, y]): Corner2 => [
			left + i * step + x * AGE_UNIT,
			GATE.y + AGE.y + y * AGE_UNIT
		])
	}));
}

/* ---------- the gate ---------- */

/** How wide, how high at its posts, how much its arch rises over them, its sun's size and height, and its rays. */
export const GATE = { w: 0.82, h: 0.5, rise: 0.3, r: 0.3, y: 0.13 };
export const RAYS = [20, 55, 90, 125, 160].map((degrees) => (degrees * PI) / 180);

/** How far a ray goes from the middle of the sun before it meets the frame. */
export function rayEnd(angle: number): number {
	const half = GATE.w / 2 - 0.05;
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const inside = (far: number): boolean =>
		Math.abs(cos * far) < half &&
		GATE.y + sin * far < GATE.h - 0.05 + GATE.rise * (1 - Math.pow((cos * far) / half, 2));
	let far = GATE.r;
	while (far < 1 && inside(far)) far += 0.01;
	return far;
}
/** The line of its arch, from the right post to the left. */
export const GATE_TOP = Array.from({ length: 7 }, (_, i): Corner2 => {
	const f = 1 - i / 3;
	return [f * (GATE.w / 2 - 0.035), GATE.h + GATE.rise * (1 - f * f)];
});

/** The ground each stands on: a soft square, its edge a little uneven; `seed` moves the unevenness. */
export function lawn(rx: number, rz: number, z: number, seed: number): Corner2[] {
	const count = 16;
	return Array.from({ length: count }, (_, i): Corner2 => {
		const a = ((i + 0.5) / count) * TAU;
		const [cos, sin] = [Math.cos(a), Math.sin(a)];
		const square = Math.pow(Math.pow(Math.abs(cos), 3.2) + Math.pow(Math.abs(sin), 3.2), -1 / 3.2);
		const k = square * (1 + 0.022 * Math.sin(a * 3 + seed) + 0.018 * Math.sin(a * 5 + seed * 2));
		return [cos * k * rx, z + sin * k * rz];
	});
}

/* ---------- the rocking chair, its sides drawn from the side as [z, y] ---------- */

export const ROCKER = { w: 0.46, seat: 0.62, k: 1.06, x: -0.2, z: -0.12, turn: 0.82 };
type Two = readonly [Corner2, Corner2];
export const ROCKER_LEG: Two = [
	[0.36, 0.08],
	[0.4, 0.98]
];
export const ROCKER_ARM: Two = [
	[-0.52, 0.94],
	[0.52, 1.02]
];
/** The post behind: up from its foot to the seat, then leaning back to its head. */
export const ROCKER_POST: readonly [Corner2, Corner2, Corner2] = [
	[-0.4, 0.1],
	[-0.47, 0.72],
	[-0.74, 1.72]
];

/** The curve it rocks on, `n` straight pieces long. */
export function runner(n: number): Corner2[] {
	const r = 1.55;
	return Array.from({ length: n + 1 }, (_, i): Corner2 => {
		const a = 0.52 * (-1.12 + (2.1 * i) / n);
		return [Math.sin(a) * r, r - Math.cos(a) * r];
	});
}
/** A point of its back, from 0 at the seat to 1 at the head, along the slope of its posts. */
export function slope(v: number): Corner2 {
	const [, [z0, y0], [z1, y1]] = ROCKER_POST;
	return [z0 + (z1 - z0) * v, y0 + (y1 - y0) * v];
}

/* ---------- the hammock between its palms ---------- */

export interface Palm {
	x: number;
	z: number;
	h: number;
	/** How far its head is from over its foot. */
	lean: number;
	turn: number;
}
export const PALMS: readonly Palm[] = [
	{ x: -0.94, z: -0.2, h: 1.76, lean: -0.1, turn: 0.5 },
	{ x: 0.94, z: -0.2, h: 2.06, lean: 0.06, turn: 1.1 }
];
export const trunk = (palm: Palm, n: number): Corner[] =>
	Array.from({ length: n + 1 }, (_, i): Corner => {
		const f = i / n;
		return [palm.x + palm.lean * (f * f * 0.9 + 0.1 * f), palm.h * f, palm.z];
	});
/** The head of a palm, where its leaves begin. */
export const crown = ({ x, z, h, lean }: Palm): Corner => [x + lean, h, z];

/** A leaf from `from`, `long` out at an angle: at each step one edge, its rib and the other edge. */
export function frond([x, y, z]: Corner, angle: number, long: number, n: number): [Corner, Corner, Corner][] {
	const [out, side] = [Math.sin(angle), Math.cos(angle)];
	return Array.from({ length: n + 1 }, (_, i) => {
		const t = i / n;
		const far = long * (t - 0.1 * t * t);
		const up = y + 0.3 * Math.sin(t * 2.2) - 0.44 * t * t;
		const wide = 0.19 * Math.sin(0.35 + t * 2.75);
		const edge = up - wide * 0.55;
		return [
			[x + out * far - side * wide, edge, z + side * far + out * wide],
			[x + out * far, up, z + side * far],
			[x + out * far + side * wide, edge, z + side * far - out * wide]
		];
	});
}
/** The leaves of a palm, no two side by side alike. */
export const frondsOf = (palm: Palm, count: number): { angle: number; long: number; dark: boolean }[] =>
	Array.from({ length: count }, (_, i) => ({
		angle: palm.turn + (i / count) * TAU + ((i % 3) - 1) * 0.1,
		long: 0.62 + ((i * 5) % 3) * 0.05,
		dark: i % 2 === 0
	}));

/** Half the cloth's length, its height at the ends, the height and the place its ropes are tied at, and its middle. */
export const HANG = { x: 0.8, y: 1.14, tie: 1.34, post: 0.95, z: -0.1 };
/** A point of the cloth: `u` from palm to palm, `v` across it, its far edge a little higher so that one looks in. */
export function hung(u: number, v: number): Corner {
	const deep = Math.sin(u * PI);
	const across = v * 2 - 1;
	return [
		-HANG.x + 2 * HANG.x * u,
		HANG.y - 0.62 * deep + across * across * 0.17 * deep - across * 0.11 * deep,
		HANG.z + across * (0.05 + 0.49 * Math.pow(Math.max(0, deep), 0.55))
	];
}

/* ---------- the jhoola ---------- */

/** Half its width at the posts, the height of its beam, where it stands, and its seat: height, half width, half depth. */
export const SWING = { w: 1, top: 1.74, z: -0.16, y: 0.42, e: 0.76, d: 0.38 };
/** A turned post: [radius, height]. */
export const SWING_POST: readonly Corner2[] = [
	[0.09, 0.14],
	[0.13, 0.25],
	[0.07, 0.36],
	[0.1, 0.82],
	[0.07, 1.2],
	[0.13, 1.32],
	[0.09, 1.44],
	[0.09, 1.7]
];
/** The arch between the posts: five foils, `n` pieces each, their cusps pointing in. */
export function foils(n: number): Corner2[] {
	const [w, top, count] = [SWING.w - 0.05, SWING.top + 0.02, 5];
	const y = top - 0.4;
	const cusps = Array.from({ length: count * n }, (_, i): Corner2 => {
		const a = (i / n / count) * PI;
		const out = 0.13 * Math.pow(Math.sin(((i % n) / n) * PI), 0.75);
		return [Math.cos(a) * (w - 0.1 + out * 0.6), y + Math.sin(a) * (0.16 + out)];
	});
	return [[w, top], [w, y], ...cusps, [-w + 0.1, y], [-w, y], [-w, top]];
}

/** An island's own ground in the drawn world (MA-497): its turf, 210 units wide with 0,0 in its middle, and the rock under
 * it. The area of the whole face is the island's amount, so `face` is what every size on the picture is worked out from. */
import type { IsleKind } from '../types.ts';
import { type Pen, scatter, way } from './pen.ts';

type Point = readonly [number, number];
type Edge = readonly [left: readonly Point[], right: readonly Point[]];

/** Half the turf's width, and how far its front edge comes down. */
export const HALF = 105;
const TURF = 20;

/** The rock's two edges, from the turf's end to the root, before each kind's own cut. */
const LEFT: readonly Point[] = [[-105, 1], [-97, 15], [-83, 20], [-74, 34], [-57, 39], [-47, 52], [-30, 56], [-18, 67], [0, 74]]; // prettier-ignore
const RIGHT: readonly Point[] = [[105, 1], [99, 13], [85, 21], [71, 31], [59, 42], [42, 48], [31, 59], [15, 66], [0, 74]]; // prettier-ignore

/** How deep each kind's rock goes, and the seed its facets are cut by. */
const CUT: Record<IsleKind, readonly [depth: number, seed: number]> = {
	property: [84, 5],
	pensions: [96, 12],
	investments: [72, 23],
	deposits: [82, 34],
	cash: [64, 47]
};

export const depth = (kind: IsleKind): number => CUT[kind][0];

const edges = new Map<IsleKind, Edge>();

function edge(kind: IsleKind): Edge {
	const known = edges.get(kind);
	if (known) return known;
	const [deep, seed] = CUT[kind];
	const r = scatter(seed);
	const cut = (side: readonly Point[]): Point[] =>
		side.map((p, i) =>
			i === 0 ? p : i === side.length - 1 ? [0, deep] : [p[0] + r(-4, 4), (p[1] * deep) / 74 + r(-3, 3)]
		);
	const made: Edge = [cut(LEFT), cut(RIGHT)];
	edges.set(kind, made);
	return made;
}

/** The area of an island's whole face, in square units. */
export function face(kind: IsleKind): number {
	const [left, right] = edge(kind);
	const ring = [...left, ...[...right].reverse()];
	let twice = 0;
	ring.forEach((p, i) => {
		const next = ring[(i + 1) % ring.length] ?? p;
		twice += p[0] * next[1] - next[0] * p[1];
	});
	return Math.abs(twice) / 2 + (Math.PI / 2) * HALF * TURF;
}

/** How far down the rock goes at x: where a chain is made fast. */
export function under(kind: IsleKind, x: number): number {
	const side = edge(kind)[x < 0 ? 0 : 1];
	for (let i = 1; i < side.length; i++) {
		const a = side[i - 1];
		const b = side[i];
		if (a && b && Math.abs(b[0]) <= Math.abs(x)) {
			const t = (Math.abs(x) - Math.abs(a[0])) / (Math.abs(b[0]) - Math.abs(a[0]) || 1);
			return a[1] + (b[1] - a[1]) * t;
		}
	}
	return 0;
}

const at = (p: Point): string => way`${p[0]} ${p[1]}`;
const line = (points: readonly Point[]): string => points.map(at).join('L');
const towards = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** The rock, cut in facets. It is drawn twice, lit from the left and from the right: the second lies over the first, and
 * the hour says how much of it shows. */
export function rock(p: Pen, kind: IsleKind, lit: 'left' | 'right'): void {
	const [left, right] = edge(kind);
	const [deep, seed] = CUT[kind];
	const r = scatter(seed + 3);
	const heart: Point = [4, deep * 0.2];
	const inner = (side: readonly Point[]): Point[] =>
		side.map((q, i) => towards(q, heart, i === 0 ? 0.3 : 0.34 + r(-0.05, 0.08)));
	const inLeft = inner(left);
	const inRight = inner(right);
	const tip: Point = [heart[0] + r(-6, 6), deep * 0.5];
	p.path(lit === 'right' ? 'ia' : 'i1', way`M${line(left)}L${line([...right].reverse())}Z`);

	const wall = (outer: readonly Point[], ins: readonly Point[], sunny: boolean): void => {
		for (let i = 0; i < outer.length - 1; i++) {
			const [a, b, c, d] = [outer[i], outer[i + 1], ins[i + 1], ins[i]];
			if (!a || !b || !c || !d) continue;
			const ink = sunny ? (['i2', 'ib', 'i1'] as const)[i % 3] : i % 2 ? 'i0' : 'ia';
			p.path(ink ?? 'i1', way`M${line([a, b, c, d])}Z`);
		}
	};
	const middle = (ins: readonly Point[], sunny: boolean): void => {
		p.path(sunny ? 'i1' : 'ia', way`M${at([heart[0], 4])}L${line(ins)}L${at(tip)}Z`);
	};
	if (lit === 'right') {
		middle(inRight, true);
		middle(inLeft, false);
		wall(left, inLeft, false);
		wall(right, inRight, true);
	} else {
		middle(inLeft, true);
		wall(left, inLeft, true);
		middle(inRight, false);
		wall(right, inRight, false);
	}
}

/** Cracks in the rock, and roots that hang from it. */
export function roots(p: Pen, kind: IsleKind): void {
	const d = depth(kind);
	p.path('l0', 'M-62 20l9 8l-3 12l11 9M-22 24l5 13l-8 9l6 14M-86 15l8 7M26 26l-4 12l7 10M58 22l-6 10', 1);
	p.path(
		'l0',
		way`M-90 16q-6 13 0 24M-60 ${d * 0.5}q-4 11 2 20M74 ${d * 0.36}q6 11 -1 21M92 15q4 9 0 17M20 ${d * 0.78}q4 9 0 17M-22 ${d * 0.82}q-3 7 1 14`,
		1.1
	);
}

/** Where the turf hangs over the rock in tongues. */
const TONGUES = [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101];

/** The turf, with what is the kind's own on it: a path, furrows, shallows, or a harbour whose water falls over the edge. */
export function lawn(p: Pen, kind: IsleKind): void {
	let turf = 'M-105 1 C-104 11 -66 21 0 21 C66 21 104 11 105 1';
	let shade = 'M-88 10L0 22L88 10';
	TONGUES.forEach((x, i) => {
		const y = 21 * Math.sqrt(Math.max(0, 1 - (x * x) / 11200)) + (i % 2 ? 11 : 4);
		turf += way`L${x} ${y}`;
		if (Math.abs(x) < 94) shade += way`L${x * 0.9} ${y + 6}`;
	});
	p.path('sd', way`${shade}Z`);
	p.path('i3', 'M-105 1 C-104 -13 -58 -20 0 -20 C58 -20 104 -13 105 1 C104 11 66 21 0 21 C-66 21 -104 11 -105 1Z');
	p.path('i2', way`${turf}Z`);
	if (kind === 'property') {
		p.path('i4', 'M-22 6 Q0 10 18 15 L30 20 L6 21 Q-10 13 -30 9Z');
		p.path('l1', 'M-94 2l2 -5l2 5M-60 12l2 -5l2 5M66 12l2 -5l2 5M94 4l2 -5l2 5', 1.1);
	} else if (kind === 'investments') {
		p.path('l2', 'M-86 -6Q0 -17 86 -6M-97 2Q0 -9 97 2M-88 10Q0 1 88 10M-60 17Q0 10 60 17', 1.4);
	} else if (kind === 'pensions') {
		p.path('i2', 'M-60 -14q20 -5 44 -4q-10 5 -26 6zM40 14q22 -2 36 -7q-6 9 -30 10z');
	} else if (kind === 'cash') {
		p.oval('i0', 0, 0.6, 91, 15.5);
		p.oval('wa', 0, 2, 89, 14.5);
		p.path('wl', 'M-60 -3h22M-20 -7h30M34 -2h26M-44 8h28M8 11h32', 1.2);
		p.path('wa', 'M-40 14 Q-36 22 -38 44 L-41 60 H-22 L-20 40 Q-20 24 -16 16Z');
		p.path('wl', 'M-34 18q2 14 -1 38M-27 19q1 16 -2 36', 1.6);
		p.path('cl', 'M-54 66 q-2 -8 7 -8 q3 -7 12 -5 q8 -5 13 2 q9 0 9 8 q4 0 4 5Z');
	}
}

/** Crumbs of rock that have come loose and float under it. */
export function crumbs(p: Pen, kind: IsleKind): void {
	const d = depth(kind);
	p.path('ib', way`M-73 ${d * 0.8}l8 -3l4 6l-7 5Z`);
	p.path('i0', way`M58 ${d * 0.88}l7 -4l5 5l-4 6l-7 -2Z`);
	p.path('i1', way`M-36 ${d}l5 -2l2 4l-5 2Z`);
	p.path('ia', way`M31 ${d * 1.04}l4 -2l3 4l-5 2Z`);
}

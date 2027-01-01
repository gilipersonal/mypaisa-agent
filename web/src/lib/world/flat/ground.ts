/** An island's own ground in the drawn world (MA-497): its turf, 210 units wide with 0,0 in its middle, and the rock under
 * it. The area of the whole face is the island's amount, so `face` is what every size on the picture is worked out from. */
import type { IsleKind } from '../types.ts';
import { type Ink, type Pen, scatter, way } from './pen.ts';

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

function tree(pen: Pen, x: number, y: number, s: number, dark: Ink, lit: Ink): void {
	pen.group({ transform: way`translate(${x} ${y}) scale(${s})` }, (p) => {
		p.path('i0', 'M-3 0 L-2 -20 L-9 -28 L-7 -30 L-1 -24 L0 -34 L3 -34 L2.5 -23 L9 -29 L10.5 -27 L3 -18 L4 0Z');
		p.path(
			dark,
			'M-24 -34 q-8 -12 4 -18 q0 -14 15 -14 q10 -9 20 0 q15 2 12 16 q9 10 -2 17 q-8 7 -19 2 q-9 7 -18 1 q-9 2 -12 -4Z'
		);
		p.path(lit, 'M-19 -40 q-4 -9 5 -12 q1 -10 12 -9 q7 -5 13 0 q-9 2 -9 8 q-9 0 -9 8 q-7 -1 -12 5Z');
	});
}
function bush(pen: Pen, x: number, y: number, w: number, dark: Ink, lit: Ink): void {
	pen.group({ transform: way`translate(${x} ${y}) scale(${w})` }, (p) => {
		p.path(dark, 'M-1 0q-.1 -.7 .6 -.7q.3 -.5 .8 -.1q.7 0 .6 .8Z');
		p.path(lit, 'M-.8 -.3q0 -.4 .5 -.4q-.1 .3 -.5 .4Z');
	});
}

/** A path to the house in front, tufts of grass, and trees behind. */
function garden(p: Pen): void {
	p.path('i4', 'M-22 6 Q0 10 18 15 L30 20 L6 21 Q-10 13 -30 9Z');
	p.path('l1', 'M-94 2l2 -5l2 5M-60 12l2 -5l2 5M66 12l2 -5l2 5M94 4l2 -5l2 5', 1.1);
	tree(p, -88, -7, 0.86, 'i1', 'i2');
	tree(p, 92, -8, 0.6, 'i0', 'i1');
	tree(p, 18, -16, 0.66, 'i1', 'i2');
	bush(p, -98, 3, 6, 'i0', 'i1');
	bush(p, 98, 5, 5, 'i1', 'i2');
}
/** A street between every two rows, its kerb and the broken line down its middle. */
function streets(p: Pen): void {
	p.path('i4', 'M-98 -2Q0 -22 98 -2L101 6Q0 -12 -101 6Z');
	p.path('i4', 'M-101 6Q0 30 101 6L84 13Q0 27 -84 13Z');
	p.path('i2', 'M-94 -6Q0 -18 94 -6L97 -2.5Q0 -14 -97 -2.5Z');
	p.path('i2', 'M-101 5Q0 15 101 5L97 9Q0 20 -97 9Z');
	p.group({ 'stroke-dasharray': '5 5' }, (line) => {
		line.path('wl', 'M-90 -4.4Q0 -16 90 -4.4M-94 7.2Q0 17.5 94 7.2', 0.9);
	});
}
/** Stepping stones from the island's edge up to where one sits. */
const STONES = [[-4, 18.5, 5], [5, 14.5, 4.4], [-3, 11, 4], [7, 8, 3.6], [16, 5.5, 3.2], [-13, 8.5, 3.6], [-22, 6, 3.2]] as const; // prettier-ignore
function terrace(p: Pen): void {
	p.path('i2', 'M-60 -14q20 -5 44 -4q-10 5 -26 6zM40 14q22 -2 36 -7q-6 9 -30 10z');
	for (const [x, y, wide] of STONES) p.oval('i4', x, y, wide, wide * 0.36);
	bush(p, -97, 3, 6, 'i0', 'i1');
	bush(p, 97, 4, 5, 'i1', 'i2');
}
/** A paved square with a walk up from the island's edge, and round trees behind it. */
function square(p: Pen): void {
	tree(p, -90, -6, 0.52, 'i1', 'i2');
	tree(p, -64, -12, 0.62, 'i0', 'i1');
	tree(p, 66, -12, 0.58, 'i1', 'i2');
	tree(p, 91, -5, 0.5, 'i0', 'i1');
	p.oval('i2', 0, 3, 92, 14.5);
	p.oval('i4', 0, 2.4, 90, 13.8);
	p.path('i4', 'M-13 12L-16 20.5Q0 22 16 20.5L13 12Z');
	p.path('l2', 'M-76 -1Q0 -14 76 -1M-86 4Q0 -9 86 4M-82 9Q0 20 82 9M-13 15L-16 20.5M13 15L16 20.5', 0.9);
	bush(p, -99, 4, 5, 'i0', 'i1');
	bush(p, 99, 5, 5, 'i1', 'i2');
}
/** What is the kind's own on its turf; the deposits' is their hill. */
const LAID: Partial<Record<IsleKind, (p: Pen) => void>> = {
	property: garden,
	investments: streets,
	pensions: terrace,
	cash: square
};

/** The turf, with what is the kind's own on it. */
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
	LAID[kind]?.(p);
}

/** Crumbs of rock that have come loose and float under it. */
export function crumbs(p: Pen, kind: IsleKind): void {
	const d = depth(kind);
	p.path('ib', way`M-73 ${d * 0.8}l8 -3l4 6l-7 5Z`);
	p.path('i0', way`M58 ${d * 0.88}l7 -4l5 5l-4 6l-7 -2Z`);
	p.path('i1', way`M-36 ${d}l5 -2l2 4l-5 2Z`);
	p.path('ia', way`M31 ${d * 1.04}l4 -2l3 4l-5 2Z`);
}

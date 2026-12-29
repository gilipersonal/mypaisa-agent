/** The hand-cut look of a sheet of the range (MA-496, 1d), as path strings: its own edge, which is the data, and inside the
 * lowest one a range of folded paper, the back folds light and high, the front ones dark and low, with snow on the high
 * ground, pines on the low and mist between them. All of it falls as the debt falls, and the same id is always cut the
 * same way. Nothing in it says a figure or a date. */
import type { MonthNo, RidgeSheet } from '../parts.ts';
import { pick } from './lay.ts';
import { clamp, mix } from '#lib/world/ring.ts';

type Pt = readonly [x: number, y: number];

const r1 = (a: number): number => Math.round(a * 10) / 10;
export const pt = (x: number, y: number): string => `${String(r1(x))} ${String(r1(y))}`;
const poly = (list: readonly Pt[]): string => `M${list.map(([x, y]) => pt(x, y)).join(' L')} Z`;
const between = (a: Pt, b: Pt, f: number, up = 0): Pt => [mix(a[0], b[0], f), mix(a[1], b[1], f) + up];

/* ---------- always the same for the same word ---------- */

/** Mulberry32: the drawing's own scatter, so the mountains stand as they were tuned. */
export function scatter(seed: number): () => number {
	let s = seed;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
export function seedOf(word: string): number {
	let n = 17;
	for (let i = 0; i < word.length; i++) n = (n * 31 + word.charCodeAt(i)) | 0;
	return n;
}

/* ---------- colour ---------- */

/** The kind's colour in its shade, as a variable of `debts-ridge.css`; warm paper has warm shadows, cool paper cool ones. */
export function dye(tone: RidgeSheet['tone'] | undefined, nth: number): string {
	const at = tone && /^c[1-5]$/.test(tone) ? `${tone}${['', 'b', 'c', 'd'][nth % 4] ?? ''}` : 'c0';
	return `--c:var(--rz-${at})${tone === 'c1' || tone === 'c4' ? ';--dim:var(--rz-dim-warm)' : ''}`;
}
/** Two of a kind are told apart by their print as well as their shade: 0 is plain, then stripes, dots, stripes. */
export const printOf = (nth: number): number => nth % 4;

/* ---------- a sheet's own edge ---------- */

export interface Outline {
	/** The top edge, the edge it lies on, and the whole. */
	up: string;
	low: string;
	body: string;
}

/** `y(length, i)` is the top at a month and `foot(i)` what it lies on. `from` is where it runs on to at the left, out of the
 * picture. `drop`: with others that end in the same month it comes down a step before the last, to this y, so that their
 * edges do not all run into one point. */
export function outline(o: {
	v: readonly number[];
	t: readonly MonthNo[];
	x: (m: MonthNo) => number;
	y: (length: number, i: number) => number;
	foot: (i: number) => number;
	last: number;
	from?: number;
	drop?: number | undefined;
}): Outline {
	const { v, t, x, y, foot, last, from = -6, drop } = o;
	const at = (i: number): number => pick(v, i);
	const up: string[] = [pt(from, y(at(0), 0))];
	const low: string[] = [pt(from, foot(0))];
	for (let i = 0; i <= last; i++) {
		const px = x(pick(t, i));
		if (drop !== undefined && i === last) {
			up.push(pt(px - 4, y(at(i - 1), i - 1)), pt(px - 1, drop));
			low.push(pt(px - 1, drop));
		} else {
			up.push(pt(px, y(at(i), i)));
			low.push(pt(px, foot(i)));
		}
	}
	low.reverse();
	return { up: `M${up.join(' L')}`, low: `M${low.join(' L')}`, body: `M${up.join(' L')} L${low.join(' L')} Z` };
}

/* ---------- the inside of a mountain ---------- */

interface Fold {
	/** Its peaks stand between these shares of the height over them. */
	lo: number;
	hi: number;
	/** How wide a peak is for its height, and at least. */
	k: number;
	min: number;
	/** 0 the furthest and palest, 4 the nearest and darkest. */
	n: number;
	/** A rounded hill, not a peak. */
	soft?: true;
}
/** `big` for a laptop's mountain, `small` for a phone's and a card's, `foot` for a card too low to hold peaks. */
export type Cut = 'big' | 'small' | 'foot';
const FOLDS: Record<Cut, readonly Fold[]> = {
	big: [
		{ lo: 0.84, hi: 0.99, k: 1.3, min: 60, n: 0 },
		{ lo: 0.72, hi: 0.985, k: 1.02, min: 54, n: 1 },
		{ lo: 0.42, hi: 0.68, k: 0.86, min: 48, n: 2 },
		{ lo: 0.23, hi: 0.4, k: 0.74, min: 42, n: 3 },
		{ lo: 0.07, hi: 0.18, k: 0.6, min: 40, n: 4, soft: true }
	],
	small: [
		{ lo: 0.84, hi: 0.99, k: 1.1, min: 44, n: 0 },
		{ lo: 0.7, hi: 0.98, k: 0.78, min: 34, n: 1 },
		{ lo: 0.4, hi: 0.66, k: 0.62, min: 30, n: 2 },
		{ lo: 0.12, hi: 0.26, k: 0.5, min: 28, n: 4, soft: true }
	],
	foot: [
		{ lo: 0.5, hi: 0.9, k: 2.2, min: 46, n: 2 },
		{ lo: 0.18, hi: 0.4, k: 2, min: 50, n: 4, soft: true }
	]
};

export interface MountainOptions {
	cut: Cut;
	seed: number;
	/** Where it begins and ends, the ground, and the height of the data over an x. */
	x0: number;
	x1: number;
	ground: number;
	top: (x: number) => number;
	/** It ends in a cliff, not in a slope: its folds do not run out at the end. */
	cliff: boolean;
	/** The y above which snow lies, and how tall a pine is; 0 for none. */
	snow: number;
	pines: number;
	/** How far it runs on past its beginning, out of the picture. */
	on?: number;
}

/** One fold as it is painted, from the back to the front. An empty string is nothing to paint. All its faces of one shade
 * are one path, so a mountain is some fifty nodes however many peaks it has. */
export interface FoldPaths {
	n: number;
	body: string;
	edge: string;
	/** The faces towards the sun, those away from it, and a paler one under a summit. */
	lit: string;
	dark: string;
	glint: string;
	snowLit: string;
	snowDark: string;
	pines: string;
	/** Mist lies in its valley, before the next fold comes in front of it. */
	mist: boolean;
}

interface Peak {
	/** The summit, the valleys at either side, and a break in each slope. */
	p: Pt;
	v: Pt;
	w: Pt;
	a: Pt;
	b: Pt;
}

export function mountain(o: MountainOptions): FoldPaths[] {
	const R = scatter(o.seed);
	const { ground, top, x0, x1 } = o;
	const folds = FOLDS[o.cut];

	return folds.map((f, li) => {
		const h0 = ground - top(x0);
		const span = f.hi - f.lo;
		let x = x0 + Math.max(f.min, h0 * f.k) * (0.12 + 0.5 * R());
		let v: Pt = [x0 - 40, ground - h0 * f.lo * (0.44 + 0.34 * R())];
		const line: Pt[] = o.on ? [[v[0] - o.on, v[1]], v] : [v];
		const peaks: Peak[] = [];
		let was = -1;
		while (x < x1 - 4) {
			const h = ground - top(x);
			if (h * f.hi < 8) break;
			// two neighbours are never the same height
			let how = R();
			if (was >= 0 && Math.abs(how - was) < 0.3) how = (how + 0.45) % 1;
			was = how;
			const high = f.lo + span * how;
			const step = Math.max(f.min, h * f.k) * (0.58 + 0.92 * R());
			const p: Pt = [x, ground - h * high];
			const vx = x + step * (0.36 + 0.3 * R());
			const vh = ground - top(Math.min(x1 - 1, vx));
			const w: Pt = [vx, ground - Math.max(0.5, vh * (f.lo * (0.5 + 0.38 * R())))];
			const a = between(v, p, 0.42 + 0.24 * R(), (v[1] - p[1]) * (0.16 * R() - 0.04));
			const b = between(p, w, 0.3 + 0.3 * R(), (w[1] - p[1]) * (0.12 * R() - 0.12));
			line.push(a, p, b, w);
			peaks.push({ p, v, w, a, b });
			v = w;
			x += step;
		}
		line.push([x1 + 30, o.cliff ? v[1] : ground]);

		const start = line[0] ?? v;
		let edge = `M${pt(start[0], start[1])}`;
		for (let i = 1; i < line.length; i++) {
			const q = line[i] ?? v;
			const next = line[i + 1];
			edge +=
				f.soft && next
					? ` Q${pt(q[0], q[1])} ${pt((q[0] + next[0]) / 2, (q[1] + next[1]) / 2)}`
					: ` L${pt(q[0], q[1])}`;
		}
		const out: FoldPaths = {
			n: f.n,
			body: `${edge} V${String(r1(ground))} H${String(r1(start[0]))} Z`,
			edge,
			lit: '',
			dark: '',
			glint: '',
			snowLit: '',
			snowDark: '',
			pines: '',
			mist: f.n > 0 && li < folds.length - 1
		};
		if (!f.soft && f.n) for (const q of peaks) faces(out, q, f, o, R);
		if (o.pines && f.n > 2) out.pines = pinesOn(line, f, o, R);
		return out;
	});
}

/** A few large faces: a spine runs down from the summit, and the side towards the sun is lit. */
function faces(out: FoldPaths, q: Peak, f: Fold, o: MountainOptions, R: () => number): void {
	const { p, v, w, a, b } = q;
	const wide = w[0] - v[0];
	const tall = o.ground - p[1];
	const s1: Pt = [p[0] + wide * (0.03 + 0.09 * R()), p[1] + tall * (0.18 + 0.1 * R())];
	const s2: Pt = [p[0] - wide * (0.03 + 0.09 * R()), p[1] + tall * (0.42 + 0.12 * R())];
	const s3: Pt = [p[0] + wide * (0.05 + 0.13 * R()), p[1] + tall * (0.7 + 0.12 * R())];
	const spine: Pt[] = [[p[0] + wide * 0.02, o.ground], s3, s2, s1];
	out.dark += poly([p, a, v, [v[0] - wide * 0.04, o.ground], ...spine]);
	out.lit += poly([p, b, w, [w[0] + wide * 0.16, o.ground], ...spine]);
	if (tall > 40)
		out.glint += poly([
			between(p, a, 0.55),
			a,
			between(a, v, 0.6),
			[v[0] + (p[0] - v[0]) * (0.3 + 0.2 * R()), p[1] + tall * (0.6 + 0.2 * R())]
		]);
	if (f.n < 3 && o.snow && p[1] < o.snow)
		snowOn(out, q, s1, Math.max(8, Math.min(tall * 0.36, (o.snow - p[1]) * 0.85)), R);
}

/** Snow lies on the high ground alone: its lower edge is torn, never twice the same. */
function snowOn(out: FoldPaths, { p, v, w, a, b }: Peak, spine: Pt, deep: number, R: () => number): void {
	const to = p[1] + deep;
	const down = (near: Pt, far: Pt): Pt =>
		to <= near[1]
			? between(p, near, deep / Math.max(1, near[1] - p[1]))
			: to < far[1]
				? between(near, far, (to - near[1]) / (far[1] - near[1]))
				: far;
	const l = down(a, v);
	const r = down(b, w);
	const n = 3 + Math.round((r[0] - l[0]) / 13);
	const torn: Pt[] = [];
	for (let i = 1; i < n; i++)
		torn.push([
			l[0] + ((r[0] - l[0]) * (i + (R() - 0.5) * 0.6)) / n,
			to + deep * (i % 2 ? 0.05 + 0.42 * R() : -0.06 - 0.3 * R())
		]);
	torn.reverse();
	const left = to > a[1] ? [a] : [];
	const right = to > b[1] ? [b] : [];
	out.snowDark += poly([p, ...right, r, ...torn, l, ...left]);
	out.snowLit += poly([p, ...right, r, ...torn.filter((c) => c[0] > spine[0]), [spine[0], Math.min(to, spine[1])]]);
}

const TREE: readonly Pt[] = [
	[0, 1],
	[0.17, 0.64],
	[0.09, 0.66],
	[0.27, 0.33],
	[0.14, 0.35],
	[0.36, 0]
];
function tree(x: number, y: number, h: number): string {
	const right = TREE.map(([a, b]): Pt => [x + a * h, y - b * h]);
	const left = TREE.slice(1)
		.reverse()
		.map(([a, b]): Pt => [x - a * h * 0.94, y - b * h * 0.97]);
	return poly([...right, ...left]);
}
/** Little stands of pines along a fold, none taller than the ground can carry. */
function pinesOn(line: readonly Pt[], f: Fold, o: MountainOptions, R: () => number): string {
	const on = (x: number): number => {
		for (let i = 1; i < line.length; i++) {
			const a = line[i - 1];
			const b = line[i];
			if (a && b && x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
		}
		return o.ground;
	};
	let d = '';
	let x = o.x0 + 16 + 60 * R();
	while (x < o.x1 - 20) {
		const many = 1 + Math.floor(R() * 4);
		for (let k = 0; k < many; k++) {
			const h = o.pines * (0.62 + 0.75 * R()) * (f.n > 3 ? 1.12 : 0.8);
			if (h * 2.6 < o.ground - o.top(x) && x < o.x1 - 14)
				d += tree(x, Math.min(o.ground, on(x) + 2 + (f.soft ? 2 : 0)), h);
			x += h * (0.5 + 0.6 * R());
		}
		x += o.pines * (2.2 + 9 * R());
	}
	return d;
}

/* ---------- along the edge ---------- */

/** The height of a drawn edge over any x, straight from month to month. */
export function edgeOver(xs: readonly number[], ys: readonly number[]): (x: number) => number {
	const n = xs.length;
	return (x) => {
		let a = 0;
		let b = n - 1;
		while (b - a > 1) {
			const c = (a + b) >> 1;
			if (pick(xs, c) <= x) a = c;
			else b = c;
		}
		const from = pick(xs, a);
		const to = pick(xs, b, from);
		return mix(pick(ys, a), pick(ys, b), to > from ? clamp((x - from) / (to - from), 0, 1) : 0);
	};
}

/** Footprints on what has been walked, left and right, as one path. */
export function footprints(from: number, to: number, over: (x: number) => number, big: boolean): string {
	const [rx, ry, gap] = big ? [2.5, 1.2, 11] : [1.9, 1, 8];
	let d = '';
	for (let x = from + 8, i = 0; x < to - 8; x += gap, i++) {
		const y = over(x);
		const slope = Math.atan2(over(x + 3) - y, 3);
		const dx = r1(rx * Math.cos(slope));
		const dy = r1(rx * Math.sin(slope));
		const turn = String(r1((slope * 180) / Math.PI));
		const arc = (sign: 1 | -1): string =>
			`a${String(rx)} ${String(ry)} ${turn} 1 0 ${pt(2 * sign * dx, 2 * sign * dy)}`;
		d += `M${pt(x - dx, y + (i % 2 ? 7.5 : 4.5) - dy)}${arc(1)}${arc(-1)}`;
	}
	return d;
}

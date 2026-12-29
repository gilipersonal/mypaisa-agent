/** The hand-cut look of a sheet of the range (MA-496, 1d), as path strings: its own edge, which is the data, and inside one
 * that is thick enough a range of folded paper, the back folds light and high, the front ones dark and low, with snow on
 * the high ground, pines on the low and mist between them. All of it falls as the debt falls, and the same id is always cut the
 * same way. Nothing in it says a figure or a date. */
import type { MonthNo, RidgeSheet } from '../parts.ts';
import { pick } from './lay.ts';
import { clamp, mix } from '#lib/world/ring.ts';

export type Pt = readonly [x: number, y: number];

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

/** `top(i)` is its top at a month, in y, and `foot(i)` what it lies on. `from` is where it runs on to at the left, out of the
 * picture. `face`: the torn cliff it ends in, from its top to its foot, in place of a straight line down. */
export function outline(o: {
	t: readonly MonthNo[];
	x: (m: MonthNo) => number;
	top: (i: number) => number;
	foot: (i: number) => number;
	last: number;
	from?: number;
	face?: readonly Pt[] | null;
}): Outline {
	const { t, x, top, foot, last, from = -6, face } = o;
	const up: string[] = [pt(from, top(0))];
	const low: string[] = [pt(from, foot(0))];
	for (let i = 0; i <= last; i++) {
		const px = x(pick(t, i));
		const torn = i === last ? face : null;
		const end = torn?.at(-1);
		up.push(...(torn ?? [[px, top(i)] as const]).map(([a, b]) => pt(a, b)));
		low.push(end ? pt(end[0], end[1]) : pt(px, foot(i)));
	}
	low.reverse();
	return { up: `M${up.join(' L')}`, low: `M${low.join(' L')}`, body: `M${up.join(' L')} L${low.join(' L')} Z` };
}

/* ---------- the inside of a sheet ---------- */

/** How a loan's land is cut: another loan of the same kind has another land, so that two shades of one colour are told
 * apart by what stands in them too. */
type Land = 'peaks' | 'tables' | 'hills' | 'needles';
const LANDS: readonly Land[] = ['peaks', 'tables', 'hills', 'needles'];

interface Fold {
	/** What stands on it stands between these shares of the height over it. */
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
/** `big` for a laptop's mountains, `small` for a phone's, a card's and a thinner sheet's, `foot` for one too low to hold
 * peaks. */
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
const TABLES: Record<Cut, readonly Fold[]> = {
	big: [
		{ lo: 0.8, hi: 0.96, k: 1, min: 130, n: 0 },
		{ lo: 0.56, hi: 0.88, k: 0.86, min: 104, n: 1 },
		{ lo: 0.3, hi: 0.52, k: 0.7, min: 84, n: 2 },
		{ lo: 0.07, hi: 0.18, k: 0.6, min: 60, n: 4, soft: true }
	],
	small: [
		{ lo: 0.62, hi: 0.94, k: 0.64, min: 74, n: 1 },
		{ lo: 0.32, hi: 0.56, k: 0.52, min: 60, n: 2 },
		{ lo: 0.1, hi: 0.22, k: 0.4, min: 56, n: 4, soft: true }
	],
	foot: [
		{ lo: 0.5, hi: 0.84, k: 3, min: 58, n: 2 },
		{ lo: 0.18, hi: 0.36, k: 2.4, min: 60, n: 4, soft: true }
	]
};
/** Far peaks over hills that roll down towards us. */
const HILLS: Record<Cut, readonly Fold[]> = {
	big: [
		{ lo: 0.84, hi: 0.99, k: 1.5, min: 90, n: 0 },
		{ lo: 0.72, hi: 0.985, k: 1.16, min: 74, n: 1 },
		{ lo: 0.34, hi: 0.6, k: 1, min: 84, n: 2, soft: true },
		{ lo: 0.18, hi: 0.36, k: 0.9, min: 72, n: 3, soft: true },
		{ lo: 0.04, hi: 0.14, k: 0.8, min: 60, n: 4, soft: true }
	],
	small: [
		{ lo: 0.7, hi: 0.98, k: 0.84, min: 46, n: 1 },
		{ lo: 0.34, hi: 0.56, k: 0.9, min: 56, n: 2, soft: true },
		{ lo: 0.1, hi: 0.3, k: 1, min: 52, n: 4, soft: true }
	],
	foot: [
		{ lo: 0.5, hi: 0.86, k: 2.4, min: 46, n: 2, soft: true },
		{ lo: 0.16, hi: 0.4, k: 2, min: 40, n: 4, soft: true }
	]
};
const needles = (folds: readonly Fold[]): Fold[] =>
	folds.map((f) => (f.soft ? f : { ...f, lo: f.lo * 0.72, k: f.k * 0.5, min: f.min * 0.52 }));
const FOLDS_OF: Record<Land, Record<Cut, readonly Fold[]>> = {
	peaks: FOLDS,
	tables: TABLES,
	hills: HILLS,
	needles: { big: needles(FOLDS.big), small: needles(FOLDS.small), foot: needles(FOLDS.foot) }
};

/** What a sheet this thick can hold, in px: nothing, low ridges, small mountains, or a laptop's. */
export function reliefOf(tall: number, big: boolean): Cut | null {
	if (tall < 12) return null;
	if (tall < 30) return 'foot';
	return big && tall >= 90 ? 'big' : 'small';
}

export interface MountainOptions {
	cut: Cut;
	/** Which of its kind the loan is: another of them has another land. */
	nth?: number;
	seed: number;
	/** Where it begins and ends, the lowest it goes down to, and the height of the data over an x. */
	x0: number;
	x1: number;
	ground: number;
	top: (x: number) => number;
	/** What it stands on, over an x: the ground, unless it lies on another sheet. */
	foot?: (x: number) => number;
	/** It ends in a cliff, not in a slope: its folds do not run out at the end. */
	cliff: boolean;
	/** How high over its foot snow begins, and how tall a pine is; 0 for none. */
	snow: number;
	pines: number;
	/** How far it runs on past its beginning, out of the picture. */
	on?: number;
	/** How much finer it is cut than on the large range: a card's is a small picture, not a piece of a large one. */
	fine?: number;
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
	/** The beds of the rock, across a table's faces. */
	beds: string;
	snowLit: string;
	snowDark: string;
	pines: string;
	/** Mist lies in its valley, before the next fold comes in front of it. */
	mist: boolean;
}

interface Peak {
	/** The summit, the other end of it where it is flat, the valleys at either side, and a break in each slope. */
	p: Pt;
	q: Pt;
	v: Pt;
	w: Pt;
	a: Pt;
	b: Pt;
}

export function mountain(o: MountainOptions): FoldPaths[] {
	const R = scatter(o.seed);
	const { ground, top, x0, x1, foot = () => ground } = o;
	const land = LANDS[(o.nth ?? 0) % 4] ?? 'peaks';
	const folds = FOLDS_OF[land][o.cut];
	const { fine = 1 } = o;
	const least = (o.cut === 'foot' ? 3 : 8) * fine;

	return folds.map((f, li) => {
		const narrow = f.min * fine;
		const h0 = foot(x0) - top(x0);
		const span = f.hi - f.lo;
		let x = x0 + Math.max(narrow, h0 * f.k) * (0.12 + 0.5 * R());
		let v: Pt = [x0 - 40, foot(x0) - h0 * f.lo * (0.44 + 0.34 * R())];
		const line: Pt[] = o.on ? [[v[0] - o.on, v[1]], v] : [v];
		const peaks: Peak[] = [];
		let was = -1;
		while (x < x1 - 4) {
			const h = foot(x) - top(x);
			if (h * f.hi < least) break;
			// two neighbours are never the same height
			let how = R();
			if (was >= 0 && Math.abs(how - was) < 0.3) how = (how + 0.45) % 1;
			was = how;
			const high = f.lo + span * how;
			const step = Math.max(narrow, h * f.k) * (0.58 + 0.92 * R());
			const p: Pt = [x, foot(x) - h * high];
			const vx = x + step * (0.36 + 0.3 * R());
			const near = Math.min(x1 - 1, vx);
			const vh = foot(near) - top(near);
			const w: Pt = [vx, foot(near) - Math.max(0.5, vh * (f.lo * (0.5 + 0.38 * R())))];
			if (land === 'tables' && !f.soft) {
				// a table: a slope of loose stone, a wall, and a top as flat as it was laid down
				const l: Pt = [x - (x - v[0]) * (0.34 + 0.2 * R()), p[1]];
				const r: Pt = [x + (vx - x) * (0.3 + 0.24 * R()), p[1] + h * 0.03 * R()];
				const a: Pt = [mix(l[0], v[0], 0.1 + 0.1 * R()), mix(p[1], v[1], 0.54 + 0.2 * R())];
				const b: Pt = [mix(r[0], vx, 0.1 + 0.1 * R()), mix(r[1], w[1], 0.48 + 0.2 * R())];
				line.push(a, l, r, b, w);
				peaks.push({ p: l, q: r, v, w, a, b });
			} else {
				const a = between(v, p, 0.42 + 0.24 * R(), (v[1] - p[1]) * (0.16 * R() - 0.04));
				const b = between(p, w, 0.3 + 0.3 * R(), (w[1] - p[1]) * (0.12 * R() - 0.12));
				line.push(a, p, b, w);
				peaks.push({ p, q: p, v, w, a, b });
			}
			v = w;
			x += step;
		}
		line.push([x1 + 30, o.cliff ? foot(x1) - (foot(v[0]) - v[1]) : ground]);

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
			beds: '',
			snowLit: '',
			snowDark: '',
			pines: '',
			mist: f.n > 0 && li < folds.length - 1
		};
		if (!f.soft && f.n) for (const q of peaks) faces(out, q, f, o, foot, R);
		if (o.pines && (f.n > 2 || (f.soft && f.n === 2))) out.pines = pinesOn(line, f, o, foot, R);
		return out;
	});
}

/** A few large faces: a spine runs down from the summit, and the side towards the sun is lit. */
function faces(
	out: FoldPaths,
	peak: Peak,
	f: Fold,
	o: MountainOptions,
	foot: (x: number) => number,
	R: () => number
): void {
	const { p, q, v, w, a, b } = peak;
	const wide = w[0] - v[0];
	const tall = foot(p[0]) - p[1];
	const flat = q !== p;
	const down = (x: number): Pt => [x, foot(x)];
	/** Where the spine leaves the summit: on a table, somewhere along its edge. */
	const s0 = flat ? between(p, q, 0.45 + 0.3 * R()) : p;
	const s1: Pt = [s0[0] + wide * (0.03 + 0.09 * R()), p[1] + tall * (0.18 + 0.1 * R())];
	const s2: Pt = [s0[0] - wide * (0.03 + 0.09 * R()), p[1] + tall * (0.42 + 0.12 * R())];
	const s3: Pt = [s0[0] + wide * (0.05 + 0.13 * R()), p[1] + tall * (0.7 + 0.12 * R())];
	const spine: Pt[] = [down(s0[0] + wide * 0.02), s3, s2, s1];
	out.dark += poly([s0, ...(flat ? [p] : []), a, v, down(v[0] - wide * 0.04), ...spine]);
	out.lit += poly([s0, ...(flat ? [q] : []), b, w, down(w[0] + wide * 0.16), ...spine]);
	if (flat) out.beds += bedsOn(peak, R);
	else if (tall > 40)
		out.glint += poly([
			between(p, a, 0.55),
			a,
			between(a, v, 0.6),
			[v[0] + (p[0] - v[0]) * (0.3 + 0.2 * R()), p[1] + tall * (0.6 + 0.2 * R())]
		]);
	if (f.n < 3 && o.snow && tall > o.snow)
		snowOn(
			out,
			peak,
			s1,
			Math.max((flat ? 5 : 8) * (o.fine ?? 1), Math.min(tall * (flat ? 0.16 : 0.36), (tall - o.snow) * 0.85)),
			o.fine ?? 1,
			R
		);
}

/** Where a slope is at a height: down from its near end over the break in it to the valley. */
function slopeAt(to: number, from: Pt, near: Pt, far: Pt): Pt {
	if (to <= near[1]) return between(from, near, (to - from[1]) / Math.max(1, near[1] - from[1]));
	return to < far[1] ? between(near, far, (to - near[1]) / (far[1] - near[1])) : far;
}

/** The beds of a table's rock, level across it and never the same distance apart. */
function bedsOn({ p, q, v, w, a, b }: Peak, R: () => number): string {
	const deep = Math.min(v[1], w[1]) - p[1];
	let d = '';
	for (let y = p[1] + 3 + 3 * R(); y < p[1] + deep * 0.86; y += 3.4 + 4.4 * R()) {
		const l = slopeAt(y, p, a, v);
		const r = slopeAt(y, q, b, w);
		const from = R() * 0.3;
		const to = 1 - R() * 0.3;
		if (r[0] - l[0] > 8) d += `M${pt(mix(l[0], r[0], from), y)}H${String(r1(mix(l[0], r[0], to)))}`;
	}
	return d;
}

/** Snow lies on the high ground alone: its lower edge is torn, never twice the same. */
function snowOn(
	out: FoldPaths,
	{ p, q, v, w, a, b }: Peak,
	spine: Pt,
	deep: number,
	fine: number,
	R: () => number
): void {
	const to = p[1] + deep;
	const l = slopeAt(to, p, a, v);
	const r = slopeAt(to, q, b, w);
	const n = 3 + Math.round((r[0] - l[0]) / (13 * fine));
	const torn: Pt[] = [];
	for (let i = 1; i < n; i++)
		torn.push([
			l[0] + ((r[0] - l[0]) * (i + (R() - 0.5) * 0.6)) / n,
			to + deep * (i % 2 ? 0.05 + 0.42 * R() : -0.06 - 0.3 * R())
		]);
	torn.reverse();
	const left = to > a[1] ? [a] : [];
	const right = to > b[1] ? [b] : [];
	const flat = q === p ? [] : [q];
	const crest: Pt = q === p ? p : [clamp(spine[0], p[0], q[0]), p[1]];
	out.snowDark += poly([p, ...flat, ...right, r, ...torn, l, ...left]);
	out.snowLit += poly([
		crest,
		...flat,
		...right,
		r,
		...torn.filter((c) => c[0] > spine[0]),
		[spine[0], Math.min(to, spine[1])]
	]);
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
function pinesOn(
	line: readonly Pt[],
	f: Fold,
	o: MountainOptions,
	foot: (x: number) => number,
	R: () => number
): string {
	const on = (x: number): number => {
		for (let i = 1; i < line.length; i++) {
			const a = line[i - 1];
			const b = line[i];
			if (a && b && x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
		}
		return foot(x);
	};
	let d = '';
	let x = o.x0 + 16 + 60 * R();
	while (x < o.x1 - 20) {
		const many = 1 + Math.floor(R() * 4);
		for (let k = 0; k < many; k++) {
			const h = o.pines * (0.62 + 0.75 * R()) * (f.n > 3 ? 1.12 : 0.8);
			if (h * 2.6 < foot(x) - o.top(x) && x < o.x1 - 14)
				d += tree(x, Math.min(foot(x), on(x) + 2 + (f.soft ? 2 : 0)), h);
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

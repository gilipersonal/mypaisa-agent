/** Where everything on the paper range stands (MA-496, 1d): months to x, lengths to y, the sheets on each other from the
 * ground up, and one sheet drawn as its own mountain. Pure numbers in px of the picture; nothing here moves. The height at
 * a month is the sum of the sheets' lengths there, from zero and on one scale: only a page that gives `hidden` gets another. */
import { clamp } from '#lib/world/ring.ts';
import type { MonthNo, RidgeMark, RidgeProps, RidgeSheet } from '../parts.ts';

/** Past this width it is drawn as on a laptop: a larger walker and sun, five folds in a mountain. */
const BIG = 700;
/** The share of the picture kept as sky, unless the page says otherwise. */
const SKY_BIG = 0.45;
const SKY_SMALL = 0.42;

export interface LayInput extends Pick<RidgeProps, 't' | 'sheets' | 'now' | 'near' | 'ghost' | 'marks' | 'hidden'> {
	width: number;
	height: number;
	walker?: boolean | undefined;
	pad?: RidgeProps['pad'];
	/** The share of the height (without `pad.bottom`) kept clear over the highest paper. */
	roof?: number | undefined;
}

/** From months to x and back: one straight run, or two when the near years have more than their share. */
export type Along = (month: MonthNo) => number;

export interface Laid {
	id: string;
	tone: RidgeSheet['tone'];
	nth: number;
	v: readonly number[];
	/** What lies under it, and what with it, at each month. */
	under: readonly number[];
	over: readonly number[];
	/** The index of its last month: the first at which nothing is left, or the range's last. */
	last: number;
	/** The month it ends; null when it never does. */
	end: MonthNo | null;
	/** How tall it still stands when it has been folded flat: about 3 px, so that its colour is still seen. */
	flat: number;
}

export interface Lay {
	width: number;
	height: number;
	big: boolean;
	/** The ground line, and how deep the ground is under it. */
	ground: number;
	land: number;
	/** Where the first month stands, and where the land ends: the last month. */
	left: number;
	shore: number;
	/** The height of the highest paper, and how many px a length of 1 is. */
	tall: number;
	k: number;
	t: readonly MonthNo[];
	first: MonthNo;
	final: MonthNo;
	now: MonthNo;
	near: { t: MonthNo; share: number } | undefined;
	/** The walker's size; 0 when nobody is on it. */
	man: number;
	/** The sun: how large it is and where it goes down. */
	sun: number;
	sunX: number;
	ghost: { t: readonly MonthNo[]; v: readonly number[] } | undefined;
	sheets: readonly Laid[];
	x: Along;
	/** The y of a length counted from the ground. */
	y: (length: number) => number;
}

/** A sheet as its own mountain: the same months and lengths, taller by a round number of times and as wide as the land. */
export interface Own {
	times: number;
	k: number;
	x: Along;
	end: MonthNo;
	/** Laid back into the range: x there is `px * x here + qx`. */
	px: number;
	qx: number;
}

/** The value at a place in a row, 0 where there is none. */
export const pick = (row: readonly number[], i: number, none = 0): number => row[i] ?? none;

const top = (values: readonly number[]): number => values.reduce((a, b) => Math.max(a, b), 0);

/** Its place among the months, with the part of the way to the next. */
export function indexOf(t: readonly MonthNo[], month: MonthNo): number {
	const n = t.length;
	if (n < 2 || month <= pick(t, 0)) return 0;
	if (month >= pick(t, n - 1)) return n - 1;
	let a = 0;
	let b = n - 1;
	while (b - a > 1) {
		const c = (a + b) >> 1;
		if (pick(t, c) <= month) a = c;
		else b = c;
	}
	const from = pick(t, a);
	return a + (month - from) / (pick(t, b) - from || 1);
}

/** How long it is at a month: straight from one month to the next. */
export function lengthAt(t: readonly MonthNo[], v: readonly number[], month: MonthNo): number {
	const i = indexOf(t, month);
	const a = Math.floor(i);
	const here = pick(v, a);
	return here + (pick(v, a + 1, here) - here) * (i - a);
}

export function along(
	from: MonthNo,
	to: MonthNo,
	near: { t: MonthNo; share: number } | undefined,
	left: number,
	right: number
): Along {
	const wide = right - left;
	if (!near) return (m) => left + (wide * (clamp(m, from, to) - from)) / (to - from || 1);
	const bend = left + wide * near.share;
	return (m) => {
		const c = clamp(m, from, to);
		return c <= near.t
			? left + ((bend - left) * (c - from)) / (near.t - from || 1)
			: bend + ((right - bend) * (c - near.t)) / (to - near.t || 1);
	};
}

/** The first month at which nothing is left of it, by its place; the last one when something always is. */
function lastOf(v: readonly number[]): number {
	let last = 0;
	v.forEach((q, i) => {
		if (q > 0) last = i;
	});
	return Math.min(v.length - 1, last + 1);
}

/** The sheets on each other, from the ground up. How flat each can be folded is the picture's to say. */
export function pileOf(sheets: readonly RidgeSheet[], t: readonly MonthNo[], marks: readonly RidgeMark[] = []): Laid[] {
	let under: readonly number[] = t.map(() => 0);
	return sheets.map((s) => {
		const lies = under;
		const over = lies.map((u, i) => u + pick(s.v, i));
		const last = lastOf(s.v);
		const mark = marks.find((m) => m.kind === 'end' && m.id === s.id);
		const end = mark ? mark.t : pick(s.v, t.length - 1) > 0 ? null : pick(t, last, pick(t, t.length - 1));
		under = over;
		return { id: s.id, tone: s.tone, nth: s.nth, v: s.v, under: lies, over, last, end, flat: 1 };
	});
}

/** Hidden: every sheet as thick as the next, and level to its last month. Only the dates are true. */
export function even(sheets: readonly RidgeSheet[]): RidgeSheet[] {
	const share = 1 / Math.max(1, sheets.length);
	return sheets.map((s) => ({ ...s, v: s.v.map((q) => (q > 0 ? share : 0)) }));
}

/** Largest first by what can be told: 47 times, 230 times, 8.4 times. Never rounded up, so it always fits. */
export function roundTimes(a: number): number {
	if (a <= 1) return 1;
	if (a < 10) return Math.floor(a * 10 + 1e-6) / 10;
	const p = Math.pow(10, Math.floor(Math.log10(a)) - 1);
	return Math.floor(a / p + 1e-6) * p;
}

export function layOut(o: LayInput): Lay {
	const { t } = o;
	const width = Math.max(1, o.width);
	const height = Math.max(1, Math.round(o.height));
	const big = width >= BIG;
	const pad = o.pad ?? { top: 0, right: 0, bottom: 0, left: 0 };
	const first = pick(t, 0);
	const final = pick(t, t.length - 1, first);
	const land = big ? 54 : 44;
	const ground = height - pad.bottom - land;
	const man = o.walker === false ? 0 : big ? 0.86 : 0.66;
	const left = pad.left + (big ? 34 : 22);
	const shore = Math.max(left + 40, width - pad.right - clamp(width * 0.145, 62, 176));
	const sky = big ? SKY_BIG : SKY_SMALL;
	const roof = Math.max(pad.top, (o.roof ?? sky) * (height - pad.bottom));
	// the walker stands on it, so their head is under the roof too
	const tall = Math.max(40, Math.min(ground - roof - 34 * man, o.roof === undefined ? ground - sky * height : height));

	const some = o.sheets.filter((s) => s.v.some((q) => q > 0));
	const ghost = o.hidden ? undefined : o.ghost;
	const sheets = pileOf(o.hidden ? even(some) : some, t, o.marks);
	const whole = top(sheets.at(-1)?.over ?? []);
	const k = tall / (Math.max(whole, ghost ? top(ghost.v) : 0) || 1);
	for (const s of sheets) s.flat = Math.min(0.6, 3.4 / Math.max(1, pick(s.v, 0) * k));

	const near = o.near && o.near.t > first && o.near.t < final ? o.near : undefined;
	const sun = big ? 64 : 37;
	return {
		width,
		height,
		big,
		ground,
		land,
		left,
		shore,
		tall,
		k,
		t,
		first,
		final,
		now: clamp(o.now, first, final),
		near,
		man,
		sun,
		sunX: shore + Math.min((width - shore) * 0.5, sun * 0.72),
		ghost,
		sheets,
		x: along(first, final, near, left, shore),
		y: (length) => ground - length * k
	};
}

export function ownOf(lay: Lay, s: Laid): Own {
	const times = roundTimes(lay.tall / (top(s.v) * lay.k || 1));
	const end = s.end ?? lay.final;
	const near = lay.near && lay.near.t < end - 18 ? lay.near : undefined;
	const x = along(lay.first, end, near, lay.left, lay.shore);
	const from = lay.x(lay.first);
	const px = (lay.x(end) - from) / (x(end) - x(lay.first) || 1);
	return { times, k: lay.k * times, x, end, px, qx: from - px * x(lay.first) };
}

/** Flags that end in the same month stand on one pole, one over the other; two of one colour are one flag. `up` is how
 * many are under it: null for one that is already there, or past the few that fit. */
export function stackOf(marks: readonly RidgeMark[], nth: (id: string) => number): (number | null)[] {
	const seen = new Map<string, string[]>();
	return marks.map((m) => {
		if (m.kind === 'notch') return 0;
		const place = `${m.kind} ${String(m.t)}`;
		const look = `${m.tone ?? ''} ${String(nth(m.id) % 4)}`;
		const there = seen.get(place) ?? [];
		if (there.includes(look) || there.length > 3) return null;
		seen.set(place, [...there, look]);
		return there.length;
	});
}

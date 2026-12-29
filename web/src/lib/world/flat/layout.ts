/** Where everything stands on an island of the drawn world (MA-497), worked out without a page. A thing is scaled so that
 * the area it covers is true to its part of the largest, whichever drawing it wears; an island's things stand on a few
 * sheets of paper, one behind another, so that they slide past each other as it turns. */
import type { IsleKind, WorldThing } from '../types.ts';
import { depth } from './ground.ts';
import { mixed } from './pen.ts';

export type Form = 'house' | 'flats' | 'arches' | 'scaffold' | 'bungalow' | 'lighthouse' | 'tree' | 'jar' | 'boat';

/** Each drawing's own width, height and the area it covers, in units. */
export const SIZE: Record<Form, readonly [w: number, h: number, area: number]> = {
	house: [134, 108, 9800],
	flats: [106, 138, 11200],
	arches: [116, 98, 9400],
	scaffold: [120, 140, 9000],
	bungalow: [104, 66, 4700],
	lighthouse: [40, 122, 2900],
	tree: [36, 42, 1080],
	jar: [20, 26, 400],
	boat: [44, 46, 900]
};

/** One thing in its place: x, y its foot on the turf, s its scale, w and h what that makes it. */
export interface Stood {
	thing: WorldThing;
	form: Form;
	/** Its place by size, 0 for the largest. */
	nth: number;
	x: number;
	y: number;
	s: number;
	w: number;
	h: number;
}

/** A terrace of the deposits' hill: its middle's height and its half width. */
export interface Step {
	y: number;
	half: number;
	/** The half width of the one that stands on it; 0 on the top. */
	next: number;
	stood: Stood[];
}

export interface Row {
	/** How far in front of the island's middle its sheet stands, in units. */
	z: number;
	stood: Stood[];
}

export interface Layout {
	kind: IsleKind;
	/** Back to front. */
	rows: Row[];
	/** The deposits' terraces, the lowest first; empty on the others. */
	steps: Step[];
	/** Everything, largest first. */
	all: Stood[];
	/** From its middle to the furthest thing beside it; from the turf up to its highest, and down to its root. */
	wide: number;
	top: number;
	root: number;
}

const HOMES: readonly Form[] = ['flats', 'arches', 'bungalow'];

/** Which drawing a record wears. The largest home is the house; the forms go round after it, as they do in 3D, and past
 * the first few they are all small and plain. */
export function formOf(kind: IsleKind, thing: WorldThing, nth: number): Form {
	if (kind === 'pensions') return 'lighthouse';
	if (kind === 'investments') return 'tree';
	if (kind === 'deposits') return 'jar';
	if (kind === 'cash') return 'boat';
	if (thing.built === false) return 'scaffold';
	return nth === 0 ? 'house' : nth < 9 ? (HOMES[(nth - 1) % 3] ?? 'bungalow') : 'bungalow';
}

/** While amounts are hidden, what tells of an amount goes, and the order says nothing. */
export function veiled(things: readonly WorldThing[]): WorldThing[] {
	return things
		.map(({ up: _up, down: _down, ...rest }) => ({ ...rest, part: 1 }))
		.sort((a, b) => mixed(a.id) - mixed(b.id));
}

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

function resize(t: Stood, s: number): void {
	const [w, h] = SIZE[t.form];
	t.s = s;
	t.w = w * s;
	t.h = h * s;
}

/** Side by side inside `half` either way, the largest in the middle; `open`: the smallest there and the largest on either
 * side of them, so that a row does not hide the largest of the one behind it. */
function across(list: readonly Stood[], half: number, gap: number, open = false): void {
	const large = [...list].sort((a, b) => b.w - a.w);
	const order = open ? large.splice(-Math.ceil(large.length / 3)) : [];
	large.forEach((t, i) => (i % 2 ? order.push(t) : order.unshift(t)));
	const wide = sum(order.map((t) => t.w));
	const between = order.length > 1 ? Math.min(gap, (half * 2 - wide) / (order.length - 1)) : 0;
	let x = -(wide + between * (order.length - 1)) / 2;
	for (const t of order) {
		t.x = x + t.w / 2;
		x += t.w + between;
	}
}

type Slot = readonly [x: number, y: number, row: 0 | 1 | 2];
const HOME_SLOTS: readonly Slot[] = [[-18, 6, 1], [66, -7, 0], [-83, -5, 0], [60, 11, 2], [91, 3, 1], [-58, 13, 2], [20, -12, 0]]; // prettier-ignore
const EVEN_SLOTS: readonly Slot[] = [[-62, 5, 1], [-6, -9, 0], [56, 3, 1], [2, 14, 2], [88, -3, 0], [-94, -4, 0], [40, 15, 2]]; // prettier-ignore
const LIGHT_SLOTS: readonly Slot[] = [[-34, -3, 1], [24, -8, 0], [68, 3, 1], [-80, 2, 1], [0, 13, 2], [92, -2, 0], [-58, 13, 2]]; // prettier-ignore

/** Homes and lighthouses, seven at most: each has its own place. */
function placed(kind: 'property' | 'pensions', all: readonly Stood[], hidden: boolean): Row[] {
	const slots = kind === 'pensions' ? LIGHT_SLOTS : hidden && all.length > 1 ? EVEN_SLOTS : HOME_SLOTS;
	const rows: [Row, Row, Row] = [
		{ z: -24, stood: [] },
		{ z: 0, stood: [] },
		{ z: 26, stood: [] }
	];
	// many as large as each other are all drawn smaller together, so that none hides the rest
	const fit = Math.min(1, Math.sqrt(1.7 / sum(all.map((t) => Math.max(0, t.thing.part)))));
	all.forEach((t, i) => {
		resize(t, t.s * fit);
		const [x, y, row] = slots[i] ?? [0, 0, 1];
		[t.x, t.y] = [x, y];
		rows[row].stood.push(t);
	});
	for (const row of rows) row.stood.sort((a, b) => a.y - b.y);
	return rows;
}

/** Trees, boats, and homes and lighthouses past seven: rows across the turf, each thing in the row that is emptiest. Past
 * forty it is a wood, or a town, of up to eight rows. */
function rowed(kind: IsleKind, all: readonly Stood[]): Row[] {
	const cash = kind === 'cash';
	const wood = !cash && all.length > 40 ? Math.min(8, Math.round(Math.sqrt(all.length / 3.2))) : 0;
	let halves = cash ? [58, 76, 62] : [84, 96, 82];
	let ys = cash ? [-3, 6, 14] : [-9, 3, 14];
	if (wood) {
		ys = Array.from({ length: wood }, (_, i) => -15 + (31 * i) / (wood - 1));
		halves = ys.map((y) => 99 * Math.sqrt(1 - (y / 20) ** 2));
	}
	const lists: Stood[][] = halves.map(() => []);
	const used = halves.map(() => 0);
	all.forEach((t, i) => {
		const full = used.map((w, k) => w / (halves[k] ?? 1));
		let k = full.indexOf(Math.min(...full));
		if (wood && i < 3) k = [1, wood >> 1, 0][i] ?? 0;
		else if (wood) k = Math.max(0, k);
		else if (all.length < 6) k = 1;
		else if (!cash && all.length <= 14) k = i % 2;
		else if (!cash && i === 0) k = 0;
		lists[k]?.push(t);
		used[k] = (used[k] ?? 0) + t.w;
	});
	const room = used.map((w, k) => (w ? ((halves[k] ?? 0) * 2 * (wood ? 1.3 : 0.86)) / w : Infinity));
	// a few may stand larger, so that one alone is not lost on its island
	const most = (cash ? 1.25 : 1.5) * (all.length < 4 ? 1.5 : 1);
	const fit = Math.min(most, ...room);
	for (const t of all) resize(t, t.s * fit);
	return lists.map((list, k) => {
		const half = halves[k] ?? 1;
		across(list, half, cash ? 12 : 14, k > 0 && !wood && list.length > 3);
		// a row bends with the turf: the back one up at its ends, the others down
		const bend = cash || wood ? 0 : k === 0 ? 3 : -3;
		for (const t of list) t.y = (ys[k] ?? 0) + bend * (t.x / half) ** 2;
		return { z: -22 + (46 * k) / (lists.length - 1), stood: list };
	});
}

/** Which terrace a deposit's day puts it on, the soonest lowest: three years of their own, the next three together, the
 * rest, and those with no day. */
export function byYear<T extends { pays?: string }>(things: readonly T[]): T[][] {
	const yearOf = (t: T): number => Number(t.pays?.slice(0, 4) ?? 0);
	const years = [...new Set(things.map(yearOf).filter(Boolean))].sort((a, b) => a - b);
	const bags: T[][] = [[], [], [], [], [], []];
	for (const t of things) {
		const year = yearOf(t);
		const nth = years.indexOf(year);
		const bag = !year ? 5 : nth < 3 ? nth : year <= (years[2] ?? 0) + 3 ? 3 : 4;
		bags[bag]?.push(t);
	}
	return bags.filter((bag) => bag.length > 0);
}

const TERRACES = [103, 91, 79, 66, 53, 40];
/** How much higher each terrace is than the one before it, and how round the turf is seen. */
export const RISE = 15;
export const roundOf = (half: number): number => (19 * half) / 103;

function terraced(all: Stood[]): { rows: Row[]; steps: Step[] } {
	const of = new Map(all.map((t) => [t.thing, t]));
	const groups = byYear(all.map((t) => t.thing)).map((g) => g.flatMap((thing) => of.get(thing) ?? []));
	const last = groups.length - 1;
	const halfOf = (i: number): number => TERRACES[i] ?? 0;
	const fits = groups.map((g, i) => (halfOf(i) * 2 * 0.84) / Math.max(0.01, sum(g.map((t) => t.w))));
	const fit = Math.min(all.length < 3 ? 2.8 : all.length < 5 ? 2.1 : 1.32, ...fits);
	for (const t of all) resize(t, t.s * fit);
	const steps = groups.map((stood, i): Step => {
		const half = halfOf(i);
		const y = -i * RISE + (last > 3 ? 4 : 0);
		across(stood, half * 0.86, 7);
		// one alone does not stand in the very middle of its terrace, or they would all stand in a line
		const only = stood.length === 1 && last > 0 ? stood[0] : undefined;
		if (only) only.x = ([-0.3, 0.34, -0.14, 0.4, -0.5, 0][i] ?? 0) * half;
		for (const t of stood)
			t.y = y + roundOf(half) * 0.78 * Math.sqrt(Math.max(0.05, 1 - (t.x / half) ** 2)) - (i === last ? 2 : 0);
		return { y, half, next: i < last ? halfOf(i + 1) : 0, stood };
	});
	// the highest first, so that the lower terraces' jars stand before it
	const rows = steps.map((step, i) => ({ z: 17 - i * 7, stood: step.stood })).reverse();
	return { rows, steps };
}

export function layout(kind: IsleKind, things: readonly WorldThing[], hidden: boolean): Layout {
	const list = hidden ? veiled(things) : [...things].sort((a, b) => b.part - a.part);
	const first = list[0];
	const area = first ? SIZE[formOf(kind, first, 0)][2] : 1;
	const big = kind === 'pensions' ? 0.94 : kind === 'property' ? (list.length === 1 ? 0.98 : 0.84) : 1;
	const all = list.map((thing, nth): Stood => {
		const form = formOf(kind, thing, nth);
		// a tree that is worth nothing now still has its stump and the shape it had
		const part = Math.max(kind === 'investments' && thing.part <= 0 ? 0.12 : 0.04, Math.sqrt(Math.max(0, thing.part)));
		const t = { thing, form, nth, x: 0, y: 0, s: 0, w: 0, h: 0 };
		resize(t, big * part * Math.sqrt(area / SIZE[form][2]));
		return t;
	});
	let rows: Row[];
	let steps: Step[] = [];
	if (kind === 'deposits') ({ rows, steps } = terraced(all));
	else if ((kind === 'property' || kind === 'pensions') && all.length <= HOME_SLOTS.length)
		rows = placed(kind, all, hidden);
	else rows = rowed(kind, all);
	return {
		kind,
		rows,
		steps,
		all,
		wide: Math.max(106, ...all.map((t) => Math.abs(t.x) + t.w * (t.form === 'scaffold' && t.x > 0 ? 0.92 : 0.54))),
		top: Math.max(24, ...all.map((t) => t.h - t.y)),
		root: depth(kind)
	};
}

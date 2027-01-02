/** Where everything stands on an island of the drawn world (MA-497, MA-503), worked out without a page. Each thing is its
 * record's own picture, scaled so that the area its front covers is true to its part of the largest, whichever picture it
 * is; an island's things stand on a few sheets of paper, one behind another, so that they slide past each other as it
 * turns. */
import { flatOf } from '#lib/pictures/flat/pictures.ts';
import { lookOf, whatOf } from '#lib/pictures/tone.ts';
import type { Look, What } from '#lib/pictures/types.ts';
import { londonDay, soon } from '../day.ts';
import type { IsleKind, WorldThing } from '../types.ts';
import { type Front, frontOf, topOf } from './front.ts';
import { depth } from './ground.ts';
import { mixed } from './pen.ts';

/** What the largest covers on each island, in square units of one 210 wide. */
export const COVER: Record<IsleKind, number> = {
	property: 9800,
	pensions: 4700,
	investments: 1080,
	deposits: 400,
	cash: 900
};

/** One thing in its place: x, y its foot on the turf, s its scale, w and h what that makes it. */
export interface Stood {
	thing: WorldThing;
	what: What;
	look: Look;
	/** Drawn with its fewer, bolder shapes. */
	small: boolean;
	/** The thing itself, without what goes over it. */
	front: Front;
	/** How high it is with a frame or a flag over it, and where the highest point is, in the drawing's units. */
	high: Pick<Front, 'h' | 'peak'>;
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

/** While amounts are hidden, what tells of an amount goes, and the order says nothing. */
export function veiled(things: readonly WorldThing[]): WorldThing[] {
	return things
		.map(({ up: _up, down: _down, ...rest }) => ({ ...rest, part: 1 }))
		.sort((a, b) => mixed(a.id) - mixed(b.id));
}

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

function resize(t: Stood, s: number): void {
	t.s = s;
	t.w = t.front.w * s;
	t.h = t.high.h * s;
}

/** Side by side inside `half` either way, the largest in the middle. */
function across(list: readonly Stood[], half: number, gap: number): void {
	const order: Stood[] = [];
	[...list].sort((a, b) => b.w - a.w).forEach((t, i) => (i % 2 ? order.push(t) : order.unshift(t)));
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
const EVEN_SLOTS: readonly Slot[] = [[-52, 6, 1], [0, -8, 0], [52, 4, 1], [-10, 13, 2], [84, -2, 0], [-86, -4, 0], [36, 14, 2]]; // prettier-ignore
const REST_SLOTS: readonly Slot[] = [[-46, -3, 1], [32, -8, 0], [76, 7, 1], [-88, 8, 2], [6, 14, 2], [94, -3, 0], [-56, 15, 2]]; // prettier-ignore
/** How much smaller they are drawn where all are as large as each other. */
const EVEN = { property: 0.5, pensions: 0.72 };

/** Homes and pensions, seven at most: each has its own place. */
function placed(kind: 'property' | 'pensions', all: readonly Stood[], hidden: boolean): Row[] {
	const even = hidden && all.length > 1;
	const slots = kind === 'pensions' ? REST_SLOTS : even ? EVEN_SLOTS : HOME_SLOTS;
	const rows: [Row, Row, Row] = [
		{ z: -24, stood: [] },
		{ z: 0, stood: [] },
		{ z: 26, stood: [] }
	];
	// many nearly as large as each other are all drawn smaller together, so that none hides the rest
	const fit = even ? EVEN[kind] : Math.min(1, Math.sqrt(1.7 / sum(all.map((t) => Math.max(0, t.thing.part)))));
	all.forEach((t, i) => {
		resize(t, t.s * fit);
		const [x, y, row] = slots[i] ?? [0, 0, 1];
		[t.x, t.y] = [x, y];
		rows[row].stood.push(t);
	});
	for (const row of rows) row.stood.sort((a, b) => a.y - b.y);
	return rows;
}

/** Investments, cash, and homes and pensions past seven: rows across the turf with a street between every two, each thing
 * in the row that is emptiest. Past forty it is a crowd of up to eight rows; of cash, three rows whatever their number. */
function rowed(kind: IsleKind, all: readonly Stood[]): Row[] {
	const many = kind !== 'cash' && all.length > 40 ? Math.min(8, Math.round(Math.sqrt(all.length / 3.2))) : 0;
	let halves = [84, 96, 82];
	let ys = [-9, 3, 14];
	if (many) {
		ys = Array.from({ length: many }, (_, i) => -15 + (31 * i) / (many - 1));
		halves = ys.map((y) => 99 * Math.sqrt(1 - (y / 20) ** 2));
	}
	const lists: Stood[][] = halves.map(() => []);
	const used = halves.map(() => 0);
	all.forEach((t, i) => {
		const full = used.map((w, k) => w / (halves[k] ?? 1));
		let k = full.indexOf(Math.min(...full));
		if (many) k = [1, many >> 1, 0][i] ?? k;
		else if (all.length < 6) k = 1;
		else if (i === 0) k = 0;
		else if (all.length <= 14) k = i % 2;
		lists[k]?.push(t);
		used[k] = (used[k] ?? 0) + t.w;
	});
	const room = used.map((w, k) => (w ? ((halves[k] ?? 0) * 2 * (many ? 1.3 : 0.86)) / w : Infinity));
	// a few may stand larger, so that one alone is not lost on its island
	const fit = Math.min(all.length < 4 ? 2.25 : 1.5, ...room);
	for (const t of all) resize(t, t.s * fit);
	return lists.map((list, k) => {
		const half = halves[k] ?? 1;
		across(list, half, kind === 'cash' ? 12 : 14);
		// a row bends with the turf: the back one up at its ends, the others down
		const bend = many ? 0 : k === 0 ? 3 : -3;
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
	const fits = groups.map((g, i) => (halfOf(i) * 2 * 1.04) / Math.max(0.01, sum(g.map((t) => t.w))));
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
	// the highest first, so that what stands on the lower terraces is before it
	const rows = steps.map((step, i) => ({ z: 17 - i * 7, stood: step.stood })).reverse();
	return { rows, steps };
}

/** Under this scale a thing is drawn with its fewer, bolder shapes. */
const SMALL = 0.3;

/** `today` decides which deposit flies the flag of one that pays within the month. */
export function layout(kind: IsleKind, things: readonly WorldThing[], hidden: boolean, today = londonDay()): Layout {
	const list = hidden ? veiled(things) : [...things].sort((a, b) => b.part - a.part);
	const big = kind === 'pensions' ? 0.94 : kind === 'property' ? (list.length === 1 ? 0.98 : 0.84) : 1;

	function standing(thing: WorldThing, small: boolean): Stood {
		const what = whatOf(kind, thing);
		const look = { ...lookOf(thing, hidden), soon: kind === 'deposits' && soon(thing.pays, today), free: true };
		const front = frontOf(what, look, small);
		const over = look.soon || (look.down ?? 0) > 0 ? topOf(flatOf(what, { ...look, night: false, small })) : front;
		const high = over.h > front.h ? over : front;
		// one that is worth nothing now still has its place and the shape it had
		const side = Math.max(kind === 'investments' && thing.part <= 0 ? 0.12 : 0.04, Math.sqrt(Math.max(0, thing.part)));
		const t = { thing, what, look, small, front, high, x: 0, y: 0, s: 0, w: 0, h: 0 };
		resize(t, big * side * Math.sqrt(COVER[kind] / front.area));
		return t;
	}
	function laid(small: readonly boolean[]): Pick<Layout, 'rows' | 'steps' | 'all'> {
		const all = list.map((thing, i) => standing(thing, small[i] ?? false));
		if (kind === 'deposits') return { all, ...terraced(all) };
		const few = (kind === 'property' || kind === 'pensions') && all.length <= HOME_SLOTS.length;
		return { all, rows: few ? placed(kind, all, hidden) : rowed(kind, all), steps: [] };
	}
	// how small each comes out says which drawing it gets, and the two drawings of a thing do not cover the same: so it is
	// measured again by the one it gets, and laid out by that
	const small = laid([]).all.map(({ s }) => s < SMALL);
	const { all, rows, steps } = laid(small);
	return {
		kind,
		rows,
		steps,
		all,
		wide: Math.max(106, ...all.map((t) => Math.abs(t.x) + t.w * 0.54)),
		top: Math.max(24, ...all.map((t) => t.h - t.y)),
		root: depth(kind)
	};
}

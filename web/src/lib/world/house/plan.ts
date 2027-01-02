/** Where everything of the home being paid for stands (MA-504), in units: the front is `TALL` high and `W` wide, the middle
 * of its foot at 0, 0, and its back `DEEP` behind it. Both pictures are built on the same plan, so they never part. Pure
 * numbers: no three.js and no page. */
import { glide } from '../moves.ts';
import { clamp, mix, soft } from '../ring.ts';
import type { HouseData, HouseLoan, HousePart, KindId, KindTone, WorldPad } from './types.ts';

export const TALL = 10;
export const DEEP = 3.7;
/** The narrowest and the widest the front is drawn, and the narrowest the cloth hangs: under it nobody reads it. */
const WIDTHS = [3.9, 6.9] as const;
const LEAST_WIDE = 0.24;
/** With amounts hidden: how wide the cloth hangs, and how much of the height all loans take together. */
const EVEN = { wide: 0.3, tall: 0.78 };
/** A storey lower than this has room for a row of small lights and nothing else. */
const FRIEZE = 0.62;
/** Less than this much cloth is none. */
export const NONE = 1e-6;
/** How far before the wall the cloth hangs, and how far it stands out at the side. */
export const CLOTH = 0.5;
export const SIDE = 0.24;

/** How long each move takes, in ms; `next` and `flag` are for the page that goes to a loan's end, or to the last month. */
export const MS = { arrive: 900, part: 520, fall: 640, crane: 1300, next: 760, flag: 1250 } as const;

export type Style = 'home' | 'loggia' | 'arch' | 'vault' | 'bank' | 'frieze';
/** What makes a storey its own kind: rooms, balconies with a chair, arches, safes, a counter. And how high a floor is. */
const STYLES: Record<KindTone, { style: Style; room: number }> = {
	c1: { style: 'home', room: 1.36 },
	c2: { style: 'loggia', room: 1.72 },
	c3: { style: 'bank', room: 1.5 },
	c4: { style: 'arch', room: 1.5 },
	c5: { style: 'vault', room: 1.12 }
};

/** An opening in a wall: `x` its middle, `y` its foot. */
export interface Hole {
	x: number;
	y: number;
	w: number;
	h: number;
	arch: boolean;
}
/** What is known of a pane when it is asked whether it is lit. */
export interface Pane {
	x: number;
	/** How high its foot is above the ground. */
	up: number;
	h: number;
	/** It stands in the lenders' stretch, behind the cloth. */
	side: boolean;
}
export interface Sash extends Hole, Pane {
	floor: number;
	bay: number;
}
export interface Floor {
	y: number;
	h: number;
}
export interface Storey {
	i: number;
	id: KindId;
	tone: KindTone;
	/** Its foot above the ground. */
	y: number;
	h: number;
	style: Style;
	floors: Floor[];
	sashes: Sash[];
	door: Hole | null;
}
export interface Cloth {
	id: string;
	/** Its place from the ground up, which is its shade too. */
	tint: number;
	/** How high it stands at a month, in units. */
	high: (month: number) => number;
	/** The month it has gone; Infinity for one that stays. */
	end: number;
}
/** One loan's cloth at a month, from and to. */
export interface Band {
	cloth: Cloth;
	y0: number;
	y1: number;
}

export interface Plan {
	W: number;
	/** How wide the cloth hangs; 0 without one. */
	w: number;
	x0: number;
	/** Where the lenders' stretch begins. */
	xs: number;
	x1: number;
	/** Where the flag's pole stands on the roof. */
	pole: number;
	months: number;
	/** The first month with nothing owed, or the last of all. */
	clear: number;
	even: boolean;
	storeys: Storey[];
	/** From the ground up: the last to end is at the foot. */
	cloths: Cloth[];
	/** Nothing is owned: a plot, its footings in. */
	empty: boolean;
	/** Something is owed, whether or not there is a house to hang it on. */
	owing: boolean;
	door: Hole | null;
}

/* ---------- what is owed ---------- */

/** A list read between two of its months. Past its end a loan is paid off, unless it stays. */
function readAt(list: readonly number[], month: number, stays: boolean): number {
	const last = stays ? (list.at(-1) ?? 0) : 0;
	const i = Math.floor(month);
	const [a, b] = [list[i] ?? last, list[i + 1] ?? last];
	return Math.max(0, mix(a, b, month - i));
}

function endOf(loan: HouseLoan): number {
	if (loan.end !== undefined) return loan.end;
	const gone = loan.left.findIndex((left) => left <= 0);
	return gone < 0 ? Infinity : gone;
}

/** The last to end at the foot and the first to end on top; those that end together go by their ids. The api sends the
 * largest first, so the order they were sent in would say which is larger while amounts are hidden. */
export function inOrder(loans: readonly HouseLoan[]): { loan: HouseLoan; end: number }[] {
	return loans
		.map((loan) => ({ loan, end: endOf(loan) }))
		.filter(({ end }) => end > 0)
		.sort((a, b) => (a.end === b.end ? a.loan.id.localeCompare(b.loan.id, 'en-GB') : b.end - a.end));
}

function clothsOf(data: HouseData, even: boolean): Cloth[] {
	const loans = inOrder(data.loans)
		.map((owed, tint) => ({ ...owed, tint }))
		.filter(({ loan }) => even || loan.tall > 0);
	const share = (EVEN.tall * TALL) / Math.max(1, loans.length);
	const bare = loans.map(({ loan, end, tint }): Cloth => {
		const high = even
			? (m: number) => share * clamp(end - m, 0, 1)
			: (m: number) => TALL * loan.tall * (m >= end ? 0 : readAt(loan.left, m, end === Infinity));
		return { id: loan.id, tint, end, high };
	});
	/* More may be owed than owned, now or at a month to come: the cloth fills the house then, and never passes it. */
	let most = 0;
	for (let m = 0; m < data.months; m++)
		most = Math.max(
			most,
			bare.reduce((sum, cloth) => sum + cloth.high(m), 0)
		);
	if (most <= TALL) return bare;
	return bare.map((cloth) => ({ ...cloth, high: (m) => (cloth.high(m) * TALL) / most }));
}

/** The cloth at a month, from the ground up. */
export function stackAt(plan: Plan, month: number): Band[] {
	let y = 0;
	return plan.cloths.map((cloth) => {
		const y0 = y;
		y += cloth.high(month);
		return { cloth, y0, y1: y };
	});
}
export const topAt = (plan: Plan, month: number): number => stackAt(plan, month).at(-1)?.y1 ?? 0;

/** The month whose cloth ends nearest to `y`. Where several are as near it stays at `from`, or takes the first. */
export function monthAt(plan: Plan, y: number, from: number): number {
	const off = (m: number): number => Math.abs(topAt(plan, m) - y);
	let best = from;
	for (let m = plan.months - 1; m >= 0; m--) {
		const nearer = off(m) - off(best);
		if (nearer < -NONE || (best !== from && nearer <= NONE)) best = m;
	}
	return best;
}

/* ---------- what is owned ---------- */

interface Bay {
	x: number;
	w: number;
}
function baysOf(from: number, to: number): Bay[] {
	const span = to - from;
	if (span < 0.4) return [];
	const n = Math.max(1, Math.round(span / 1.5));
	return Array.from({ length: n }, (_, i) => ({ x: from + (span * (i + 0.5)) / n, w: span / n }));
}

type Opening = Pick<Hole, 'x' | 'y' | 'w' | 'h'>;
/** A storey's window in a bay, by its style. */
const OPENINGS: Record<Exclude<Style, 'frieze'>, (bay: Bay, floor: Floor, ground: boolean) => Opening> = {
	home: ({ x, w }, f, ground) => ({
		x,
		y: f.y + f.h * (ground ? 0.24 : 0.2),
		w: Math.min(w * 0.52, 0.8),
		h: f.h * 0.6
	}),
	loggia: ({ x, w }, f) => ({ x, y: f.y + f.h * 0.1, w: w * 0.78, h: f.h * 0.76 }),
	arch: ({ x, w }, f) => ({ x, y: f.y + f.h * 0.17, w: Math.min(w * 0.66, 1.05), h: f.h * 0.68 }),
	bank: ({ x, w }, f) => ({ x, y: f.y + f.h * 0.2, w: w * 0.5, h: f.h * 0.6 }),
	vault: ({ x, w }, f) => {
		const side = Math.min(w * 0.74, f.h * 0.72);
		return { x, y: f.y + (f.h - side) * 0.44, w: side, h: side };
	}
};

interface Front {
	/** The bays that are ours, then those behind the cloth. */
	bays: readonly Bay[];
	ours: number;
	/** Which bay the door is in. */
	door: number;
}

function storeyOf(part: HousePart, i: number, y: number, h: number, front: Front): Storey {
	const { style: own, room } = STYLES[part.tone];
	const style = h < FRIEZE ? 'frieze' : own;
	const count = Math.max(1, Math.round(h / room));
	const floors = Array.from({ length: count }, (_, n) => ({ y: (h * n) / count, h: h / count }));
	const storey: Storey = { i, id: part.id, tone: part.tone, y, h, style, floors, sashes: [], door: null };
	const add = (hole: Opening, arch: boolean, floor: number, bay: number): void => {
		storey.sashes.push({ ...hole, arch, up: y + hole.y, side: bay >= front.ours, floor, bay });
	};
	front.bays.forEach((bay, n) => {
		if (style === 'frieze') {
			for (const k of [-1, 0, 1])
				add({ x: bay.x + k * bay.w * 0.3, y: h * 0.24, w: bay.w * 0.17, h: h * 0.5 }, false, 0, n);
			return;
		}
		floors.forEach((floor, j) => {
			if (i === 0 && j === 0 && n === front.door) {
				storey.door = {
					x: bay.x,
					y: 0,
					w: Math.min(bay.w * 0.56, 0.84),
					h: Math.min(floor.h * 0.84, 1.24),
					arch: true
				};
				return;
			}
			const arch = style === 'loggia' || style === 'arch' || (style === 'home' && count > 1 && j === count - 1);
			add(OPENINGS[style](bay, floor, i === 0 && j === 0), arch, j, n);
		});
	});
	return storey;
}

/** `aspect` is how wide the room for it is against its height: a laptop has room for a wider house. */
export function planOf(data: HouseData, even: boolean, aspect: number): Plan {
	const W = widthFor(aspect);
	const parts = data.parts.filter((part) => part.share > 0);
	const empty = parts.length === 0;
	const cloths = empty ? [] : clothsOf(data, even);
	const w = cloths.length ? W * (even ? EVEN.wide : clamp(data.wide, LEAST_WIDE, 1)) : 0;
	const [x0, x1] = [-W / 2, W / 2];
	const xs = x1 - w;
	const ours = baysOf(x0 + 0.24, xs - (w ? 0.08 : 0.24));
	const bays = [...ours, ...(w ? baysOf(xs + 0.1, x1 - 0.24) : [])];
	const front = { bays, ours: ours.length, door: ours.length ? Math.floor((ours.length - 1) / 2) : -1 };
	const whole = parts.reduce((sum, part) => sum + part.share, 0);
	let y = 0;
	const storeys = parts.map((part, i) => {
		const h = even ? TALL / parts.length : (TALL * part.share) / whole;
		const storey = storeyOf(part, i, y, h, front);
		y += h;
		return storey;
	});
	const plan: Plan = {
		W,
		w,
		x0,
		xs,
		x1,
		pole: mix(x0, xs, 0.46) + 0.1,
		months: Math.max(1, data.months),
		clear: 0,
		even,
		storeys,
		cloths,
		empty,
		owing: data.loans.length > 0,
		door: storeys[0]?.door ?? null
	};
	while (plan.clear < plan.months - 1 && topAt(plan, plan.clear) > NONE) plan.clear++;
	return plan;
}
export const widthFor = (aspect: number): number => clamp(aspect * 14.6 - 2.3, ...WIDTHS);

/* ---------- what is lit, and what is someone's ---------- */

/** How lit a window is by what is owed, 0 to 1: one behind the cloth once that has come down past its middle. */
export const glowOf = (pane: Pane, top: number): number =>
	pane.side ? clamp((pane.up + pane.h * 0.55 - top) / 0.28, 0, 1) : 1;

/** Where someone's part of a storey ends, measured between its two corner posts, so that even a small part is seen. */
export function cutAt(plan: Plan, kept: number): number {
	if (kept <= 0) return plan.x0 - 1;
	return kept >= 1 ? plan.x1 + 90 : plan.x0 + 0.25 + (plan.W - 0.5) * kept;
}

/** Lands a little past its place, once, and settles. */
export function land(t: number): number {
	const s = clamp(t, 0, 1) - 1;
	return 1 + 2.3 * s * s * s + 1.3 * s * s;
}

/** The arrival, `rise` from 0 to 1: the storeys go up one on the other, the windows light, the cloth and the crane come. */
export interface Arrival {
	storey: (i: number) => number;
	lit: (pane: Pick<Pane, 'x' | 'up'>) => number;
	cloth: number;
	/** How far the crane has still to turn. */
	crane: number;
	/** How far the crane stands below its place, 0 to 1. */
	sunk: number;
	roof: number;
}
const HERE: Arrival = { storey: () => 1, lit: () => 1, cloth: 1, crane: 0, sunk: 0, roof: 1 };
export function arrivalAt(rise: number, plan: Pick<Plan, 'W' | 'storeys'>): Arrival {
	if (rise >= 1) return HERE;
	const wait = 0.34 / Math.max(1, plan.storeys.length);
	return {
		storey: (i) => Math.max(1e-4, land((rise - wait * i) / 0.26)),
		lit: ({ x, up }) => clamp((rise - 0.4 - 0.2 * (up / TALL) - 0.1 * (x / plan.W + 0.5)) / 0.08, 0, 1),
		cloth: 1 - Math.pow(1 - clamp((rise - 0.56) / 0.4, 0, 1), 3),
		crane: 1.9 * (1 - glide(clamp((rise - 0.44) / 0.56, 0, 1))),
		sunk: 1 - glide(clamp((rise - 0.3) / 0.3, 0, 1)),
		roof: clamp((rise - 0.3) / 0.05, 1e-4, 1)
	};
}

/* ---------- a finger on it, and where things are ---------- */

/** Which loan's cloth is at a height of the front; the nearest, since a thin one is hard to hit. */
export function loanAt(plan: Plan, month: number, y: number): string {
	let near = 'owed';
	let least = Infinity;
	for (const { cloth, y0, y1 } of stackAt(plan, month)) {
		const off = Math.max(y0 - y, y - y1, 0);
		if (y1 - y0 <= NONE || off >= least) continue;
		near = cloth.id;
		least = off;
	}
	return near;
}
/** Which storey is at a height of the front, or the roof over it. */
export function wallAt(plan: Plan, y: number): string | null {
	if (y < -0.3 || y >= TALL + 3) return null;
	if (plan.empty) return plan.owing && y < 1 ? 'owed' : null;
	if (y > TALL) return 'end';
	return (plan.storeys.find((storey) => y < storey.y + storey.h) ?? plan.storeys.at(-1))?.id ?? null;
}
/** Which named part a point of the front is on; `hung` is false while the cloth is lifted off. */
export function partAt(plan: Plan, month: number, x: number, y: number, hung = true): string | null {
	if (hung && plan.w && x >= plan.xs && x <= plan.x1 + 0.1 && y >= -0.1 && y <= topAt(plan, month))
		return loanAt(plan, month, y);
	return x >= plan.x0 - 0.2 && x <= plan.x1 + 0.2 ? wallAt(plan, y) : null;
}

/** The sides, in units, of a part of the front at a month. `cloth`: it hangs before the wall. */
export interface Face {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	cloth: boolean;
}
export function faceOf(plan: Plan, month: number, name: string): Face | null {
	const { x0, xs, x1 } = plan;
	if (plan.empty) return name === 'owed' && plan.owing ? { x0, y0: 0, x1, y1: 0.9, cloth: false } : null;
	if (name === 'owned') return { x0, y0: 0, x1, y1: TALL, cloth: false };
	if (name === 'ours') return { x0, y0: 0, x1: xs, y1: TALL, cloth: false };
	if (name === 'owed') return plan.w ? { x0: xs, y0: 0, x1, y1: topAt(plan, month), cloth: true } : null;
	const band = stackAt(plan, month).find(({ cloth }) => cloth.id === name);
	if (band) return { x0: xs, y0: band.y0, x1, y1: band.y1, cloth: true };
	const storey = plan.storeys.find(({ id }) => id === name);
	return storey ? { x0, y0: storey.y, x1: xs, y1: storey.y + storey.h, cloth: false } : null;
}

/* ---------- the room it stands in ---------- */

export interface Size {
	w: number;
	h: number;
}
export interface Glass extends Size {
	pad: WorldPad;
}
export const roomIn = ({ w, h, pad }: Glass): Size => ({
	w: Math.max(60, w - pad.left - pad.right),
	h: Math.max(60, h - pad.top - pad.bottom)
});
export function aspectOf(glass: Glass): number {
	const room = roomIn(glass);
	return room.w / room.h;
}
/** Where the page writes its total over the sky, which no star crosses: right of `x` and above `y`. */
export const quietIn = ({ w, pad }: Glass): { x: number; y: number } =>
	pad.right > w * 0.4 ? { x: w - pad.right - 10, y: 124 } : { x: 0, y: pad.top };
/** The sun's way over the picture, its disc `r` large: from the left of the house to the open sky beside it. */
export const sunAt = ({ w, pad }: Glass, r: number, hour: number): number =>
	mix(pad.left * 0.42 + r, w - pad.right + Math.min(pad.right * 0.5, 70) - r, hour);

/** How high a falling cloth still is: in the last of its fall, past `from`, it folds down to `to`. */
export const crumple = (t: number, from: number, to: number): number => mix(1, to, soft((t - from) / (1 - from)));

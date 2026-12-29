/** Where things stand in the picture of a loan that does not fall (MA-496, 1d): the hill at the left to its cliff, the
 * island beyond it over the water, the walk's own words at the foot. Pixels only; the numbers are the drawing's, tuned by
 * eye. */
import type { MonthNo, RidgeView } from '../parts.ts';
import type { Walk } from './walk.ts';

export interface Pad {
	top: number;
	right: number;
	bottom: number;
	left: number;
}
export interface Room {
	width: number;
	height: number;
	/** What the card covers of the right, and a phone's sheet of the foot. */
	side: number;
	foot: number;
	/** A phone's picture, from edge to edge. */
	phone: boolean;
	/** A phone's one button stands over its foot. */
	pill: boolean;
	/** How high the strip with the walk's words is, on a wide page. */
	strip: number;
	/** The dashed peak stands over the hill, so the hill may be lower. */
	peak: boolean;
	/** It has an end: a cliff, and water beyond it. */
	ends: boolean;
}

const clamp = (a: number, x: number, b: number) => Math.max(a, Math.min(b, x));

/** A phone whose picture is short: everything in it stands closer. */
export const TIGHT = 330;
/** A wide picture that is low, with its card under it. */
const LOW = 450;

export interface Pads {
	/** How wide the island is taken to be, where the cliff leaves room for it. */
	isle: number;
	ridge: Pad;
	/** The share of the picture kept clear over the highest paper. */
	roof: number;
	sky: Pad;
}
export function padsOf(room: Room): Pads {
	const { width, height, side, foot, phone, pill, strip, peak, ends } = room;
	const free = width - side;
	const seen = height - foot;
	const tight = phone && seen < TIGHT;
	const bottom = phone ? foot + (tight || !pill ? 42 : 60) : strip + 26;
	const deep = height - bottom;
	const isle = phone
		? clamp(tight ? 130 : 168, Math.min(width * 0.56, seen * 0.56), 250)
		: clamp(220, Math.min(free * 0.44, deep * 0.52), 340);
	/** The water the range keeps beyond its last month. */
	const sea = clamp(62, width * 0.145, 176);
	const left = !ends ? 0 : phone ? 26 : free < 700 ? 72 : 92;
	// on a phone the island hangs beside its flag; where the sky is deep it hangs over it, and its plate beside the chain
	const cliff = free - (phone ? isle * 0.74 : Math.min(200, free * 0.3));
	const low = !phone && height < LOW;
	// with no chain the island hangs over the hill itself, so a short picture's hill is lower
	const sky = !ends && (tight || !phone) ? 0.68 : phone ? 0.52 : 0.5;
	const over = peak ? (phone ? (tight ? 58 : 74) : low ? 34 : 92) : deep * sky;
	return {
		isle,
		ridge: { top: 0, right: ends ? width - cliff - sea : -sea - 40, bottom, left },
		roof: over / Math.max(1, deep),
		// its plate stands over it
		sky: { top: phone ? (tight ? 42 : 46) : 58, right: side, bottom, left: 0 }
	};
}

/** The hill as it stands, read off the range once it has come to rest. */
export interface Laid {
	width: number;
	height: number;
	ground: number;
	/** The path's height, before the cliff. */
	top: number;
	/** Where each month of the walk is. */
	xs: readonly number[];
}

export function laidOf(view: RidgeView, walk: Walk, was?: Laid): Laid {
	const ground = view.ground;
	// today's height, which its lights and its interest are drawn to; a cleared loan has none left
	const from = walk.now === walk.t.at(-1) ? walk.first : walk.now;
	const top = view.y(from);
	// once it is cleared the sheet lies flat: the hill is where it was, on the new ground
	const flat = ground - top < 6 && was !== undefined && was.ground > 0;
	return {
		width: view.width,
		height: view.height,
		ground,
		top: flat ? ground - ((was.ground - was.top) * view.height) / Math.max(1, was.height) : top,
		xs: walk.t.map((m) => view.x(m))
	};
}
export function sameLay(a: Laid | undefined, b: Laid): boolean {
	const near = (x: number | undefined, y: number | undefined) => Math.abs((x ?? 0) - (y ?? 0)) < 0.5;
	return (
		a?.width === b.width &&
		a.height === b.height &&
		a.xs.length === b.xs.length &&
		near(a.ground, b.ground) &&
		near(a.top, b.top) &&
		near(a.xs[0], b.xs[0]) &&
		near(a.xs.at(-1), b.xs.at(-1))
	);
}

export interface Lamp {
	month: MonthNo;
	x: number;
	y: number;
	w: number;
}
/** A light in the paper under the path for each payment, dark until the walker has passed it. The last has none: the flag
 * stands there. Where the hill is too low to hold one there are none, and where the months stand too close there is one for
 * every few. */
export function lampsOf(laid: Laid, walk: Walk, phone: boolean): Lamp[] {
	const gap = (laid.xs[2] ?? 0) - (laid.xs[1] ?? 0);
	const w = clamp(2.6, gap * 0.52, 7);
	const y = laid.top + (phone ? 8 : 13);
	if (walk.end === null || y + w * 1.5 > laid.ground - 2) return [];
	const every = gap > 0 ? Math.max(1, Math.ceil((w + 1.2) / gap)) : 1;
	return walk.t
		.map((month, i) => ({ month, x: laid.xs[i] ?? 0, y, w }))
		.filter(({ month }) => month > walk.now && month < (walk.t.at(-1) ?? 0) && (month - walk.now) % every === 0);
}

export interface Wedge {
	x: number;
	y: number;
	w: number;
	h: number;
	path: string;
	/** Where each month's height is, from the wedge's own corner. */
	at: (i: number) => { x: number; up: number };
}
/** The interest inside the hill and on its scale: a slope that climbs a payment at a time. `high` is the hill's own length. */
export function wedgeOf(laid: Laid, gathered: readonly number[], high: number): Wedge | undefined {
	const all = gathered.at(-1);
	if (all === undefined || high <= 0) return undefined;
	const k = (laid.ground - laid.top) / high;
	const x = laid.xs[0] ?? 0;
	// the paper falls away between the last two months, so what is inside it stops at the edge
	const w = (laid.xs.at(-2) ?? x) - x;
	const h = all * k;
	const at = (i: number) => ({ x: Math.min(w, (laid.xs[i + 1] ?? x) - x), up: (gathered[i] ?? 0) * k });
	const steps = gathered.map((_, i) => `H${at(i).x.toFixed(1)} V${(h - at(i).up).toFixed(1)}`).join(' ');
	return { x, y: laid.ground - h, w, h, path: `M0 ${h.toFixed(1)} ${steps} H${w.toFixed(1)} V${h.toFixed(1)} Z`, at };
}

/** Two of the interest's sums side by side, in px. */
const SUM = 90;

/** Which of the interest's months are named: each December that has room, and the last. On a phone the last alone. `xs` is
 * where each month of the walk is. */
export function namedOf(walk: Walk, phone: boolean, xs?: readonly number[]): number[] {
	const last = walk.months.length - 1;
	if (last < 0) return [];
	const named = [last];
	if (phone) return named;
	const x = (i: number) => xs?.[i + 1] ?? 0;
	for (let i = last - 6; i >= 0 && named.length < 4; i--) {
		const room = !xs || (x(named[0] ?? last) - x(i) >= SUM && x(i) - (xs[0] ?? 0) >= SUM - 12);
		if (walk.months[i]?.month.endsWith('-12') && room) named.unshift(i);
	}
	return named;
}

export interface Hung {
	x: number;
	/** The top and the foot of the island's own square, and how wide it is. */
	top: number;
	foot: number;
	wide: number;
}
/** The island's plate: over it, clear of the one beside it. Once it is let go it is under it, or where the picture is too
 * low for that above `floor`, at its left: over it, it would hide the roof of what has just become yours. */
export function plateOn(
	isle: Hung,
	plate: { w: number; h: number },
	room: { from: number; to: number; floor: number },
	free: boolean
): { x: number; y: number; side: 'up' | 'down' | 'left'; tip: number } {
	const x = Math.max(6, Math.min(Math.max(room.from + 6, isle.x - plate.w / 2), room.to - plate.w - 6));
	const tip = clamp(16, isle.x - x, plate.w - 16);
	if (!free) return { x, y: Math.max(2, isle.top - plate.h - 6), side: 'up', tip };
	const under = isle.foot + 6;
	if (under + plate.h <= room.floor) return { x, y: under, side: 'down', tip };
	const y = Math.max(2, Math.min((isle.top + isle.foot) / 2 - plate.h * 0.6, room.floor - plate.h));
	return { x: Math.max(6, isle.x - isle.wide / 2 - plate.w - 2), y, side: 'left', tip: plate.h / 2 };
}

/** Where a plate stands by the summit of the peak: over it on a phone, else at its left, clear of the way back and of
 * whoever stands on the path there, or at its right. */
export function plateBy(
	summit: { x: number; y: number },
	plate: { w: number; h: number },
	{ width, phone, man }: { width: number; phone: boolean; man: { x: number; y: number } }
): { x: number; y: number; side: 'up' | 'left' | 'right'; tip: number } {
	if (phone) {
		const x = clamp(6, summit.x - plate.w / 2, Math.max(6, width - plate.w - 6));
		return { x, y: Math.max(2, summit.y - plate.h - 10), side: 'up', tip: clamp(16, summit.x - x, plate.w - 16) };
	}
	const left = summit.x - 16 - plate.w;
	const y = summit.y - plate.h * 0.3;
	const clear = y > 66 && (left + plate.w < man.x - 24 || y + plate.h < man.y - 74);
	return left >= 12 && clear
		? { x: left, y, side: 'left', tip: plate.h * 0.36 }
		: { x: summit.x + 16, y, side: 'right', tip: plate.h * 0.36 };
}

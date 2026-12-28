/** A graph drawn once, in its widest range (MA-489): another range, or a What if, is a move of the same drawing, so it
 * never jumps. A place is 0 to 1 across and up, as the api sends it; days are counted in UTC, on no clock. No amount is
 * read here. */
import type { CurveRange } from '#lib/wealth/curve.ts';
import type { GrewPoint } from '#lib/wealth/pension.ts';

const DAY = 86_400_000;
export const dayNo = (day: string): number => Date.parse(day) / DAY;

/** From the widest range's places to another scale's: across by `sx` and `dx`, up by `sy` and `dy`. */
export interface Move {
	sx: number;
	dx: number;
	sy: number;
	dy: number;
}

export interface Place {
	x: number;
	y: number;
}

export const STILL: Move = { sx: 1, dx: 0, sy: 1, dy: 0 };

export const movedTo = (m: Move, p: Place): Place => ({ x: m.sx * p.x + m.dx, y: m.sy * p.y + m.dy });

/** The box every path is drawn on, stretched to the plot. */
export const BOX = 1000;

/** The move as a matrix on that box, whose `y` runs down. */
export const matrixOf = (m: Move): string =>
	`matrix(${[m.sx, 0, 0, m.sy, BOX * m.dx, BOX * (1 - m.sy - m.dy)].map((n) => n.toFixed(5)).join(', ')})`;

/** The way back: from the other scale's places to the widest range's. */
export const backOf = (m: Move): Move => ({
	sx: 1 / (m.sx || 1),
	dx: -m.dx / (m.sx || 1),
	sy: 1 / (m.sy || 1),
	dy: -m.dy / (m.sy || 1)
});

/** A layer as large as the plot, moved by its own size: what is pinned to its corner lands at the place. */
export const pinned = (p: Place): string => `translate(${(100 * p.x).toFixed(3)}%, ${(100 * (1 - p.y)).toFixed(3)}%)`;

/** Whether a place is outside the plot. */
export const gone = (p: Place): boolean => p.x < -0.005 || p.x > 1.005;

/** An account's range from its widest. */
export function curveMove(home: CurveRange, to: CurveRange): Move {
	const [h0, t0] = [dayNo(home.from), dayNo(to.from)];
	const span = dayNo(to.to) - t0 || 1;
	const tall = to.high - to.low || 1;
	return {
		sx: (dayNo(home.to) - h0) / span,
		dx: (h0 - t0) / span,
		sy: (home.high - home.low) / tall,
		dy: (home.low - to.low) / tall
	};
}

/** A pension's range from its widest, by the values both hold: each range has a scale of its own. */
export function grewMove(home: readonly GrewPoint[], to: readonly GrewPoint[]): Move {
	const shared = to.flatMap((p) => {
		const h = home.find((q) => q.day === p.day);
		return h ? [{ h, p }] : [];
	});
	const first = shared[0];
	if (!first) return STILL;
	const line = (pick: (at: GrewPoint) => number): [number, number] => {
		const from = pick(first.h);
		const far = shared.reduce((a, b) => (Math.abs(pick(b.h) - from) > Math.abs(pick(a.h) - from) ? b : a), first);
		const run = pick(far.h) - from;
		const s = Math.abs(run) > 1e-6 ? (pick(far.p) - pick(first.p)) / run : 1;
		return [s, pick(first.p) - s * from];
	};
	const [sx, dx] = line((p) => p.x);
	const [sy, dy] = line((p) => p.y);
	return { sx, dx, sy, dy };
}

/** Room over the highest and under the lowest, while amounts are hidden. */
const AIR = 0.08;

/** With amounts hidden the scale runs from the lowest in view to the highest, whatever they are, so no height says how
 * they stand to each other or to nothing. */
export function veiled(m: Move, places: readonly Place[]): Move {
	const ys = places
		.map((p) => movedTo(m, p))
		.filter((p) => !gone(p))
		.map((p) => p.y);
	if (ys.length === 0) return m;
	const [low, high] = [Math.min(...ys), Math.max(...ys)];
	const pad = (high - low || 1) * AIR;
	const tall = high - low + 2 * pad;
	return { ...m, sy: m.sy / tall, dy: (m.dy - low + pad) / tall };
}

/** How long the slider of a pension looks ahead. */
const TEN_YEARS = 3652.5;

/** Where today stands across a graph that goes on for ten years. */
export function todayAt(points: readonly GrewPoint[]): number {
	const [first, last] = [points[0], points.at(-1)];
	const span = first && last ? dayNo(last.day) - dayNo(first.day) : 0;
	return span / (span + TEN_YEARS);
}

/** The way from today's value to the one supposed, at an even rate: places on the slider's own scale. */
export function aheadOf(from: Place, to: number): Place[] {
	const STEPS = 40;
	return Array.from({ length: STEPS + 1 }, (_, i) => {
		const t = i / STEPS;
		return {
			x: from.x + (1 - from.x) * t,
			y: from.y > 0 && to > 0 ? from.y * (to / from.y) ** t : from.y + (to - from.y) * t
		};
	});
}

/** A place up the plot, moved. */
export const upBy =
	(m: Pick<Move, 'sy' | 'dy'>) =>
	(y: number): number =>
		m.sy * y + m.dy;

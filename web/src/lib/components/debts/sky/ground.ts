/** What the islands hang over (MA-496): how high the paper stands at every fourth pixel, and a smooth roof over it that an
 * island keeps clear of. Read from the range's own `RidgeView`, in px, y down; nothing here knows an amount. */
import { clamp, mix } from '#lib/world/ring.ts';
import type { MonthNo, RidgeView } from '../parts.ts';

/** How wide one reading is, in px. */
export const CELL = 4;
/** Where the ground is taken to be before there is a range. */
const BARE = 0.82;
/** The most months read to either side of today: far past the longest loan. */
const MONTHS = 720;

export interface Ground {
	/** The top of the paper. */
	land: readonly number[];
	/** The highest paper within an island's reach, smoothed. */
	roof: readonly number[];
}

/** The ridge as points, from left to right: months are walked from `from` until the range has no more of them. */
function ridgeOf(view: RidgeView, from: MonthNo, w: number): [x: number, y: number][] {
	const points: [number, number][] = [];
	let was = Infinity;
	for (let i = 0; i < MONTHS; i++) {
		const x = view.x(from - i);
		if (!Number.isFinite(x) || x >= was - 0.001) break;
		points.push([x, view.y(from - i)]);
		was = x;
		if (x <= 0) break;
	}
	points.reverse();
	for (let i = 1; i < MONTHS; i++) {
		const x = view.x(from + i);
		const last = points.at(-1);
		if (!Number.isFinite(x) || (last && x <= last[0] + 0.001)) break;
		points.push([x, view.y(from + i)]);
		if (x >= w) break;
	}
	return points;
}

/** The highest of each reading's neighbours, then their mean: a roof with no corners. */
function roofOf(land: readonly number[], reach: number): number[] {
	const n = land.length;
	const at = (list: readonly number[], i: number): number => list[clamp(i, 0, n - 1)] ?? 0;
	const high = land.map((_, i) => Math.min(...land.slice(Math.max(0, i - reach), i + reach + 1)));
	let sum = 0;
	for (let i = -reach; i <= reach; i++) sum += at(high, i);
	return land.map((_, i) => {
		const mean = sum / (2 * reach + 1);
		sum += at(high, i + reach + 1) - at(high, i - reach);
		return mean;
	});
}

export function survey(o: {
	view: RidgeView | null;
	from: MonthNo;
	w: number;
	h: number;
	/** How wide an island is, in px. */
	wide: number;
}): Ground {
	const n = Math.ceil(o.w / CELL) + 2;
	const bare = o.h * BARE;
	const points = o.view ? ridgeOf(o.view, o.from, o.w) : [];
	const land: number[] = [];
	let c = 0;
	for (let i = 0; i < n; i++) {
		const x = i * CELL;
		while (c < points.length - 1 && (points[c + 1]?.[0] ?? 0) < x) c++;
		const a = points[c];
		const b = points[c + 1] ?? a;
		const y = !a || !b ? bare : b[0] === a[0] ? a[1] : mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1));
		land.push(Number.isFinite(y) ? y : bare);
	}
	return { land, roof: roofOf(land, Math.max(1, Math.round((o.wide * 0.4) / CELL))) };
}

/** The higher of two roofs, place by place: a sheet that folds leaves the islands where they are, a mountain that is
 * lifted pushes them up. */
export const higher = (a: readonly number[], b: readonly number[]): readonly number[] =>
	a.length === b.length ? a.map((y, i) => Math.min(y, b[i] ?? y)) : a;

/** Either of them at any x. */
export function over(list: readonly number[], x: number): number {
	const f = clamp(x / CELL, 0, Math.max(0, list.length - 1.001));
	const i = Math.floor(f);
	const a = list[i] ?? 0;
	return mix(a, list[i + 1] ?? a, f - i);
}

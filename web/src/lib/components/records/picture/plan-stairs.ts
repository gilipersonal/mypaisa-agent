/** A fund bought every month, laid out (MA-489, 1a): a stair a payment, and the line of what they are worth, on a box of
 * one a month across and 100 down, which the drawing stretches to its width. Every height is the api's; with amounts
 * hidden the stairs only count the payments, each as tall as the last. */
import type { PicMonth } from '#lib/wealth/picture.ts';

export interface Stairs {
	/** What went in, up to the line where that is lower. */
	put: string;
	/** Between the two: over what went in, and under it. */
	won: string;
	lost: string;
	worth: string;
	/** The edge between them, only where there is a gap to see. */
	edge: string;
}

/** The highest hidden stair, under the plot's top. */
const HIDDEN_TOP = 0.88;
/** The least gap an edge is drawn in, as a part of the plot. */
const GAP = 0.008;

const last = (all: readonly unknown[]): number => Math.max(0, all.length - 1);

/** How high the stair of a month is, 0 to 1. */
export const stairAt = (months: readonly PicMonth[], i: number, hidden: boolean): number =>
	hidden ? (HIDDEN_TOP * (i + 1)) / Math.max(1, months.length) : (months[i]?.inY ?? 0);

/** How high the line is at a place along the months: a month's value stands at its middle. */
export function worthAt(months: readonly PicMonth[], x: number): number {
	const at = Math.max(0, Math.min(last(months), x - 0.5));
	const i = Math.floor(at);
	const [a, b] = [months[i]?.y ?? 0, months[Math.min(last(months), i + 1)]?.y ?? 0];
	return a + (b - a) * (at - i);
}

export function stairsOf(months: readonly PicMonth[], hidden: boolean): Stairs {
	const spots = months.flatMap((_, i) =>
		[i, i + 0.5, i + 1].map((x) => {
			const step = stairAt(months, i, hidden);
			return { x, step, worth: hidden ? step : worthAt(months, x) };
		})
	);
	type Spot = (typeof spots)[number];
	const xy = (s: Spot, y: number) => `${String(s.x)} ${(100 * (1 - y)).toFixed(2)}`;
	const line = (up: (s: Spot) => number) => spots.map((s) => xy(s, up(s))).join('L');
	const area = (up: (s: Spot) => number, down: (s: Spot) => number) =>
		spots.length === 0
			? ''
			: `M${line(up)}L${[...spots]
					.reverse()
					.map((s) => xy(s, down(s)))
					.join('L')}Z`;
	const low = (s: Spot) => Math.min(s.step, s.worth);
	let on = false;
	const edge = spots
		.map((s) => {
			if (Math.abs(s.worth - s.step) < GAP) {
				on = false;
				return '';
			}
			const pen = on ? 'L' : 'M';
			on = true;
			return `${pen}${xy(s, s.step)}`;
		})
		.join('');
	return {
		put: area(low, () => 0),
		won: area(
			(s) => Math.max(s.step, s.worth),
			(s) => s.step
		),
		lost: area((s) => s.step, low),
		worth: hidden || spots.length === 0 ? '' : `M${line((s) => s.worth)}`,
		edge
	};
}

export interface YearTick {
	year: string;
	at: number;
	/** Every other one goes where there is less room. */
	odd: boolean;
	named: boolean;
}

/** The years along the foot: the first month's, then each January's, and no more than six of them named. */
export function yearsOf(months: readonly PicMonth[]): YearTick[] {
	const all = months.flatMap((m, i) => (i === 0 || m.day.slice(5, 7) === '01' ? [{ year: m.day.slice(0, 4), i }] : []));
	const every = Math.max(1, Math.ceil(all.length / 6));
	return all.map(({ year, i }, k) => ({ year, at: i / months.length, odd: k % 2 === 1, named: k % every === 0 }));
}

/** The month under a place across, 0 to 1. */
export const monthOf = (across: number, months: number): number =>
	Math.max(0, Math.min(months - 1, Math.floor(across * months)));

/** The month in `month:7`. */
export function monthLit(key: string | undefined, months: number): number | undefined {
	if (!key?.startsWith('month:')) return undefined;
	const n = Number(key.slice(6));
	return Number.isInteger(n) && n >= 0 && n < months ? n : undefined;
}

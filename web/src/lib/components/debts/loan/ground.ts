/** What stands on the ground of a loan's range (MA-496): the years, and how the picture is to be read. Pure. */
import type { MonthNo, RidgeView } from '../parts.ts';
import type { Way } from './walk.ts';

/** Two years never stand closer than this, in px. */
const APART = 84;
/** Nor nearer to the last month, where a flag stands and the sea begins. */
const OFF_SHORE = 34;
const STEPS = [1, 2, 5, 10, 20];

/** Each year's name under its January: as many as have room, always the same number of years apart. */
export function yearsOf(way: Pick<Way, 'first' | 'last'>, view: Pick<RidgeView, 'x'>): { year: number; x: number }[] {
	const from = Math.ceil(way.first / 12);
	const to = Math.floor(way.last / 12);
	const shore = view.x(way.last) - OFF_SHORE;
	for (const step of STEPS) {
		const years: { year: number; x: number }[] = [];
		for (let year = Math.ceil(from / step) * step; year <= to; year += step) {
			const x = view.x(year * 12);
			if (x <= shore) years.push({ year, x });
		}
		if (years.every((y, i) => i === 0 || y.x - (years[i - 1]?.x ?? 0) >= APART)) return years;
	}
	return [];
}

/** The walked part has this much of the width, so that its payments can be told apart; the years to come are drawn closer.
 * Only where they would have less. */
export const WALKED = 0.42;
export function nearOf(way: Pick<Way, 'first' | 'last' | 'now'>): { t: MonthNo; share: number } | undefined {
	const own = (way.now - way.first) / (way.last - way.first || 1);
	return own > 0 && own < WALKED ? { t: way.now, share: WALKED } : undefined;
}

/** A loan that was read on a day or two, told reading by reading (MA-505, d2): what was left on each of those days, and the
 * ruler of them. Nothing is said of a day between two. One nobody has measured (`open.ts`) and one that is over (`clear.ts`)
 * tell it alike. Pure. */
import { daySaid, readingsOf, type Reading } from '../hold/places.ts';
import type { Known } from '../known.ts';
import { SAME, words, type Dates, type StoryAsk, type Tale } from '../loan/story.ts';

/** Its places are the island's own, each with the figure as it may be shown. */
export function readsOf({ sheet, drawn }: StoryAsk, known: Known): readonly Reading[] {
	const [own, shown] = [sheet.drawn.draw, drawn.draw];
	if (own.kind === 'card' || shown.kind === 'card') return [];
	return readingsOf(own, known).map((read, i) => {
		const left = shown.reads?.[i]?.left;
		return { ...read, ...(left && { left }) };
	});
}

/** A day before the last one. */
export const readThen = ({ day, left }: Reading): Tale => ({
	name: `Left to pay on ${day ? daySaid(day) : 'that day'}`,
	...(left && { fig: left }),
	line: [words('What was left the day it was read. What came off in between is not on record.')],
	pairs: []
});

export function readDates(reads: readonly Reading[], none = ''): Dates {
	const last = reads.length - 1;
	return {
		...SAME,
		max: last,
		today: last,
		label: 'Turn to another day it was read',
		jump: 1,
		marks: reads.map(({ day }, at) => ({
			at,
			short: day ? daySaid(day) : none,
			done: true,
			weight: at === last ? 3 : 1
		}))
	};
}

/** One reading on or back, while nothing is gone near to. */
export const readStep = (last: number, place: number, by: 1 | -1, near: string | null): number | null =>
	near === null && place + by >= 0 && place + by <= last ? place + by : null;

/** The ruler of a loan that was read on one day: nothing leads to another. */
export const oneDay = (day: string, sub: string): Dates => ({
	...SAME,
	max: 1,
	from: -1.4,
	to: 5.4,
	today: 0,
	blank: true,
	label: 'The day on record',
	jump: 1,
	marks: [{ at: 0, short: day, sub, done: true, weight: 3 }]
});

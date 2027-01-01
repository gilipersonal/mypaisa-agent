/** What stands at a date on the rim (MA-501). Where there are more dates than a rim can hold, each keeps its stone and only
 * the first of a year stands up: no date is ever left out. Pure. */
import type { Timeline, TimeMark, TimeStop } from '#lib/wealth/picture.ts';

export type Shape =
	/** The agent's board on the day it was bought. */
	| 'sign'
	/** The surveyor's rod and level, at a value. */
	| 'stake'
	/** The first day of a thing that is saved. */
	| 'flag'
	/** A milestone: interest, a payout, a premium. */
	| 'mile'
	/** A year's payments, a stud for each. */
	| 'board'
	/** The last day, or the day it opens. */
	| 'gate'
	/** A figure still to come. */
	| 'peg'
	/** One of many: a stone. */
	| 'stud';

export interface Sign {
	shape: Shape;
	/** The payments a board says, and which of them was money out. */
	count: number;
	took: number;
	ahead: boolean;
	/** How high it stands, in the world's units. */
	tall: number;
}

/** How high each is as it is made. */
export const TALL: Record<Shape | 'lamp', number> = {
	lamp: 1.45,
	sign: 1.32,
	stake: 1.02,
	mile: 0.56,
	flag: 1.22,
	gate: 0.58,
	peg: 0.72,
	board: 0.85,
	stud: 0.22
};
/** The lamp beside today's, a size smaller. */
export const LAMP = 0.68;
/** More dates than this and a balance is a stone; more than the next and every small mark is. */
const MANY = 8;
const CROWD = 24;
/** As many studs as a board has room for. */
const MOST = 18;

/** How large a mark is: a little smaller where there are many, and larger as its date comes to the front. */
export function grownBy(count: number, near: number): number {
	const rest = count > CROWD ? 0.72 : count > 9 ? 0.82 : 1;
	return rest + (1.22 - rest) * near;
}

const SHAPES: Record<TimeMark, Shape> = {
	bought: 'sign',
	value: 'stake',
	price: 'stake',
	opened: 'flag',
	interest: 'mile',
	payout: 'mile',
	premium: 'mile',
	credit: 'mile',
	payment: 'mile',
	balance: 'mile',
	year: 'mile',
	handover: 'gate',
	unlock: 'gate',
	end: 'gate'
};
/** These come by the calendar: still to come, each is the same stone, only pale. */
const KNOWN: readonly TimeMark[] = ['interest', 'payout', 'premium', 'credit', 'opened'];

const yearOf = (stop: TimeStop | undefined): string => stop?.day?.slice(0, 4) ?? '';

/** The payments of the year before, where this is the first date of a new one. */
function yearBefore(time: Timeline, i: number): { count: number; took: number } {
	const [year, before] = [yearOf(time.stops[i]), yearOf(time.stops[i - 1])];
	if (i === 0 || !year || !before || year === before) return { count: 0, took: -1 };
	const last = String(Number(year) - 1);
	const ways = (time.flows ?? []).filter(({ day }) => day.startsWith(last)).map(({ way }) => way);
	return { count: Math.min(MOST, ways.length), took: ways.indexOf('out') };
}

function shapeOf(time: Timeline, i: number, count: number): Shape {
	const stop = time.stops[i];
	if (!stop) return 'stud';
	const { mark } = stop;
	const shape = SHAPES[mark];
	if (shape === 'gate' || shape === 'sign') return shape;
	if (i === 0) return shape === 'stake' ? shape : 'flag';
	if (count) return 'board';
	const many = time.stops.length;
	const newYear = yearOf(stop) !== yearOf(time.stops[i - 1]);
	if (many > CROWD && !newYear) return 'stud';
	if (stop.done === false && !KNOWN.includes(mark)) return 'peg';
	return mark === 'balance' && many > MANY ? 'stud' : shape;
}

export function signsOf(time: Timeline): Sign[] {
	return time.stops.map((stop, i): Sign => {
		const { count, took } = yearBefore(time, i);
		const shape = shapeOf(time, i, count);
		const tall = i === time.here && time.stops.length > 1 ? Math.max(TALL[shape], TALL.lamp * LAMP) : TALL[shape];
		return { shape, count, took, ahead: stop.done === false, tall };
	});
}

/** What a loan that does not fall is drawn from (MA-496, 1d): its months, level to the one it is cleared in, the sum not
 * drawn yet as a dashed peak behind it, and the interest that gathers meanwhile. Every length is the api's; here they are
 * only put in order and stacked, and no money is worked out. */
import type { DebtDrawn, LoanDraw, LoanMonth } from '#lib/wealth/debt-drawn.ts';
import type { MonthNo } from '../parts.ts';

export type LoanDrawn = DebtDrawn & { draw: LoanDraw };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** `2030-01` or `2030-01-08` as one whole number. */
export function monthNo(text: string): MonthNo {
	return Number(text.slice(0, 4)) * 12 + Number(text.slice(5, 7)) - 1;
}
/** "Jan 2030". */
export function monthWords(month: MonthNo): string {
	return `${MONTHS[month % 12] ?? ''} ${String(Math.floor(month / 12))}`;
}
/** "Fri 1 Jan". The day is the record's own, so it is read as a date and never as a moment in the machine's time zone. */
export function dayWords(day: string): string {
	const d = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
	return `${DAYS[d.getUTCDay()] ?? ''} ${String(d.getUTCDate())} ${MONTHS[d.getUTCMonth()] ?? ''}`;
}

export interface Walk {
	/** Today's month: where a walk begins, and where that of a cleared loan has ended. */
	now: MonthNo;
	/** The month it is cleared in; null where none is on record. */
	end: MonthNo | null;
	t: readonly MonthNo[];
	v: readonly number[];
	/** `months[i]` is `t[i + 1]`; empty where the api sends none. */
	months: readonly LoanMonth[];
}

/** How far the hill of a loan with no end runs: into the mist, and no month of it is named. */
const NO_END = 24;
/** The flat ground of a loan that is cleared, where its past is not known. */
const FLAT = 12;

/** Hidden, a loan is a level hill to the month it ends, as high as any other; only its dates are true. */
export function walkOf(drawn: LoanDrawn, hidden = false): Walk {
	const { draw } = drawn;
	const today = monthNo(drawn.today);
	const months = draw.months ?? [];
	if (draw.way === 'clear') return cleared(draw, months, today, hidden);
	const first = months[0] ? monthNo(months[0].month) : undefined;
	// a payment still to come this month is a step of the walk, so the walk begins the month before it
	const now = first === undefined ? today : Math.min(today, first - 1);
	const high = hidden ? 1 : draw.leftY;
	const end = drawn.end.month === undefined ? undefined : Math.max(now + 1, monthNo(drawn.end.month));
	const last = draw.way === 'open' ? undefined : (end ?? (months.at(-1) && monthNo(months.at(-1)?.month ?? '')));
	if (last === undefined) return { now, end: null, months: [], ...level(now, now + NO_END, high) };
	if (months.length > 0 && !hidden) {
		const t = [now, ...months.map((m) => monthNo(m.month))];
		return { now, end: t.at(-1) ?? last, t, v: [high, ...months.map((m) => m.leftY)], months };
	}
	const { t, v } = level(now, last, high);
	return { now, end: last, months, t, v: v.map((y, i) => (i === v.length - 1 ? 0 : y)) };
}

/** A loan that is cleared: the mountain that was walked down where its past is known, else flat ground. The walk is over,
 * so today is its last month. */
function cleared(draw: LoanDraw, months: readonly LoanMonth[], today: MonthNo, hidden: boolean): Walk {
	const flat = { now: today, end: today, months: [], ...level(today - FLAT, today, 0) };
	if (hidden) return flat;
	const known = months.length > 0 ? months.map((m) => [monthNo(m.month), m.leftY] as const) : yearly(draw, today);
	const first = known[0];
	if (!first || known.length < 2) return flat;
	const start = draw.topIs === 'borrowed' ? 1 : first[1];
	const t = [first[0] - (months.length > 0 ? 1 : 12), ...known.map(([m]) => m)];
	return { now: t.at(-1) ?? today, end: t.at(-1) ?? today, months, t, v: [start, ...known.map(([, y]) => y)] };
}
/** The end of each year, to the one it was cleared in. */
function yearly(draw: LoanDraw, today: MonthNo): (readonly [MonthNo, number])[] {
	const years = draw.years ?? [];
	const to = years.findIndex((y) => y.leftY === 0);
	return years
		.slice(0, to < 0 ? years.length : to + 1)
		.map((y) => [Math.min(today, y.year * 12 + 11), y.leftY] as const);
}

function level(from: MonthNo, to: MonthNo, y: number): { t: MonthNo[]; v: number[] } {
	const many = Math.max(1, to - from) + 1;
	return { t: Array.from({ length: many }, (_, i) => from + i), v: Array.from({ length: many }, () => y) };
}

/** The sum that is agreed and not drawn yet, as a peak that is not there: its summit is the whole sum, and its sides are
 * a drawing. [months from today, part of the way from the hill to the summit]. */
const PEAK: readonly (readonly [number, number])[] = [
	[0, 0],
	[1, 0.16],
	[2.4, 0.27],
	[3.2, 0.25],
	[4.6, 0.5],
	[6, 0.6],
	[6.8, 0.57],
	[8.4, 0.84],
	[9.2, 0.86],
	[10.6, 1],
	[11.6, 0.9],
	[12.6, 0.86],
	[14.6, 0.6],
	[15.8, 0.63],
	[17.4, 0.5],
	[20, 0.27],
	[21.4, 0.29],
	[24, 0.1],
	[26.4, 0]
];
/** The peak was drawn over a walk of this many months; over a shorter or a longer one it is as wide a part of it. */
const DRAWN_OVER = 37;

export interface Peak {
	t: MonthNo[];
	v: number[];
	/** Where its summit is. */
	top: MonthNo;
}
export function peakOf(draw: LoanDraw, walk: Walk): Peak | undefined {
	if (!draw.undrawn || walk.end === null || draw.leftY >= 1) return undefined;
	const wide = (walk.end - walk.now) / DRAWN_OVER;
	return {
		t: PEAK.map(([m]) => walk.now + m * wide),
		v: PEAK.map(([, y]) => draw.leftY + (1 - draw.leftY) * y),
		top: walk.now + 10.6 * wide
	};
}

/** How high the interest has gathered after each month's payment, on the loan's own scale: each year's length, a payment
 * at a time. Nothing where a year has none, for then its height is not known. */
export function gatheredOf(draw: LoanDraw, walk: Walk): number[] | undefined {
	if (walk.months.length === 0) return undefined;
	const years = new Map((draw.years ?? []).map((y) => [y.year, y]));
	const steps: number[] = [];
	let y = 0;
	for (const m of walk.months) {
		const year = years.get(Number(m.month.slice(0, 4)));
		if (year?.interestY === undefined || year.payments <= 0 || m.interest === undefined) return undefined;
		y += year.interestY / year.payments;
		steps.push(y);
	}
	return steps;
}

/** Two years stand clear of each other, in px from middle to middle. */
const BESIDE = 40;

/** Whole years whose first month is on the walk, as many as have room, `least` px apart, and none past `edge`. */
export function yearsOn(
	walk: Walk,
	x: (month: MonthNo) => number,
	least: number,
	edge = Infinity
): { year: number; x: number }[] {
	const last = walk.t.at(-1) ?? walk.now;
	const out: { year: number; x: number }[] = [];
	const from = Math.ceil((walk.t[0] ?? walk.now) / 12);
	const to = Math.floor(last / 12);
	const apart = to > from ? (x(to * 12) - x(from * 12)) / (to - from) : least;
	const step = Math.max(1, Math.ceil(least / Math.max(1, apart)));
	for (let year = from; year <= to; year += step) out.push({ year, x: Math.min(x(year * 12), edge) });
	// the last is kept, so the one it would stand on goes
	const [one, two] = out.slice(-2);
	return one && two && two.x - one.x < BESIDE ? [...out.slice(0, -2), two] : out;
}

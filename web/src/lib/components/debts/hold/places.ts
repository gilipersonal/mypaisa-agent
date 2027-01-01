/** What a debt's own island is drawn from (MA-505): the document's months, days and lengths, put on a dial. A place is a
 * month, 0 the day it was borrowed, or today where its past is not on record; a card has two, its front and its back. Every
 * length is the api's: here they are looked up, never divided or added. Pure. */
import type { CardDraw, Day, DebtDrawn, LoanDraw, LoanMonth } from '#lib/wealth/debt-drawn.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import { clamp, mix } from '../../through/sums.ts';
import type { DialSpec, Stop } from '../../through/types.ts';
import { dayName, monthName, shortDay } from '../card/days.ts';

const TAU = Math.PI * 2;
/** A month turns the wheel by one of its twelve fields. */
export const FIELDS = 12;
export const MONTH = TAU / FIELDS;

/** What an open loan's record does not say: each has an empty place in the ground. */
export type Gap = 'payment' | 'rate' | 'ends';
/** What stands by the wheel at a place. */
export type Sign = 'sign' | 'flag' | 'gate';

/** One payment as its post: two heights against the loan's largest. */
export interface Post {
	off: number;
	interest: number;
	/** What it was made of is not on record. */
	whole?: true;
	/** Something was paid on top of it. */
	over?: true;
	ahead: boolean;
}

export interface Held {
	what: DebtPicWhat;
	dial: DialSpec;
	stops: readonly Stop[];
	/** How much of the rock is still the lender's at a place, 0 to 1; null where nobody has measured it. */
	left: ((place: number) => number) | null;
	/** The same while amounts are hidden: the lender's until it is free, and no size in between. */
	same: (place: number, free: number) => number;
	/** How much of the rock there is: the rest is not drawn from the lender yet, and is an outline of glass. */
	there: number;
	/** How many courses the whole rock has. */
	courses: number;
	post: (place: number) => Post | null;
	/** It has payments, so the ground is a wheel of them. */
	wheel: boolean;
	signs: readonly { at: number; sign: Sign }[];
	/** It hangs on a chain, at least until `dial.rise`. */
	chained: boolean;
	/** Its chain lies on the grass once it is free. */
	coil: boolean;
	gaps: readonly Gap[];
	/** The one day it was read, cut into a rock nobody has measured. */
	day: string | null;
	/** How old the garden round it is, 0 to 1. */
	age: (place: number) => number;
	/** Where the sun is: see `Subject.hour`. */
	hour: (place: number) => number;
	card: CardDraw | null;
	/** How much of a home still being built is drawn, and so how high its walls stand; null for every other. */
	built: number | null;
}

/** "2026-12" or "2026-12-02" as one whole number. */
export function monthNo(day: Day): number {
	const [year = '0', month = '1'] = day.split('-');
	return Number(year) * 12 + Number(month) - 1;
}
/** "Jul 2021" */
const monthSaid = (no: number): string => {
	const [year, month] = [Math.floor(no / 12), (no % 12) + 1];
	return `${monthName(`${String(year)}-${String(month).padStart(2, '0')}-01`)} ${String(year)}`;
};
/** "1 Aug 2026" */
export const daySaid = (day: Day): string => `${shortDay(day)} ${day.slice(0, 4)}`;

/** As many courses as a rock can have and each still be seen, and as many as say nothing. */
const MOST_COURSES = 40;
export const SAME_COURSES = 12;
const coursesOf = (course: number | undefined): number =>
	course === undefined || course <= 0 ? SAME_COURSES : clamp(1 / course, 1, MOST_COURSES);

/* ---------- a loan whose months are known ---------- */

export interface Months {
	/** The month of place 0. */
	first: number;
	now: number;
	last: number;
	/** The place the chain lets go at; null for a loan that has no end on record. */
	rise: number | null;
	/** Its past is on record. */
	past: boolean;
	/** The row of a place, where there is one. */
	row: (place: number) => LoanMonth | undefined;
	placeOf: (day: Day) => number;
}

/** The dial of a loan: the page's ruler and the island count the same places. Null where no month is on record. */
export function monthsOf({ today, draw }: { today: Day; draw: LoanDraw }): Months | null {
	const rows = draw.months ?? [];
	const [head, tail] = [rows[0], rows.at(-1)];
	if (!head || !tail) return null;
	const past = draw.since !== 'today';
	const now = monthNo(today);
	const from = monthNo(head.month) - 1;
	// a loan whose past is not on record starts today, even where this month's payment is still to come
	const first = past ? from : Math.min(from, now);
	const byPlace = new Map(rows.map((row) => [monthNo(row.month) - first, row]));
	const end = monthNo(tail.month) - first;
	const ends = tail.leftY === 0;
	const cleared = draw.way === 'clear';
	const last = cleared ? Math.max(end, now - first) : end;
	const made = draw.soFar?.payments;
	const paid =
		made === undefined
			? rows.findLast((row) => monthNo(row.month) <= now)
			: rows.findLast((row) => row.n !== undefined && row.n <= made);
	const at = cleared ? last : past && paid ? monthNo(paid.month) - first : 0;
	return {
		first,
		now: at,
		last,
		rise: ends ? end : null,
		past,
		row: (place) => byPlace.get(place),
		placeOf: (day) => monthNo(day) - first
	};
}

/** What is left at a place, and evenly between two; cleared at one stroke, it falls at once and not on the way there. */
function leftAt(draw: LoanDraw, m: Months, atOnce: boolean): (place: number) => number {
	const values: number[] = [m.past ? 1 : draw.leftY];
	for (let place = 1; place <= m.last; place++) values.push(m.row(place)?.leftY ?? values[place - 1] ?? 0);
	// nothing was paid off before the first payment of a loan that stands level
	if (draw.way === 'level' && m.past) values[0] = values[1] ?? draw.leftY;
	const at = (place: number): number => values[clamp(place, 0, m.last)] ?? 0;
	return (place) => {
		const held = clamp(place, 0, m.last);
		const from = Math.floor(held);
		const on = held - from;
		if (atOnce && from + 1 === m.rise) return on >= 0.5 ? at(from + 1) : at(from);
		return mix(at(from), at(from + 1), on);
	};
}

function postAt(m: Months, told: boolean, clear: boolean): (place: number) => Post | null {
	return (place) => {
		const row = m.row(place);
		if (!row) return null;
		const ahead = place > m.now;
		const { pay } = row;
		if (pay) {
			const whole = pay.offY === undefined && pay.interestY === undefined;
			return {
				off: pay.offY ?? 0,
				interest: pay.interestY ?? 0,
				ahead,
				...(whole && { whole }),
				...(pay.over && { over: true })
			};
		}
		// a document from before its payments were sent still says in which months there was one
		if (told || row.n === undefined || row.n === (m.row(place - 1)?.n ?? 0)) return null;
		return clear ? { off: 1, interest: 0, ahead } : { off: 0, interest: 0, whole: true, ahead };
	};
}

/** The stops say themselves; these are not among them. */
const TODAYS = new Set(['next', 'last', 'before', 'first']);
const NAMES: Record<string, { name: string; sign?: Sign }> = {
	overpaid: { name: 'Overpaid' },
	fixed: { name: 'Fixed rate ends', sign: 'flag' },
	payoff: { name: 'Planned payoff', sign: 'gate' }
};

function stopsOf(draw: LoanDraw, m: Months): { stops: Stop[]; signs: { at: number; sign: Sign }[] } {
	const stops: Stop[] = [];
	const signs: { at: number; sign: Sign }[] = [];
	const put = (id: string, at: number, name: string, sign?: Sign): void => {
		if (at < 0 || at > m.last) return;
		if (sign) signs.push({ at, sign });
		if (stops.some((stop) => stop.at === at)) return;
		// the month of the first payment is the month it was borrowed in, as the record says it
		const month = m.first + (at === 0 && m.past ? 1 : at);
		stops.push({ id, at, name, short: monthSaid(month), done: at <= m.now, tall: sign ? 1.4 : 0.8 });
	};
	put('today', m.now, 'Today');
	if (m.rise !== null) put('end', m.rise, 'The last payment', 'gate');
	if (m.past) put('start', 0, 'Borrowed', 'sign');
	for (const mark of draw.marks ?? []) {
		if (TODAYS.has(mark.id)) continue;
		const known = new Map(Object.entries(NAMES)).get(mark.id);
		put(mark.id, m.placeOf(mark.day), known?.name ?? monthSaid(monthNo(mark.day)), known?.sign);
	}
	return { stops: stops.toSorted((a, b) => a.at - b.at), signs };
}

const heldOrFree = (_place: number, free: number): number => (free > 0.5 ? 0 : 1);
/** The least a rock is drawn of, so that what little is owed is still seen. */
const LEAST = 0.12;

function paidOff(d: DebtDrawn, draw: LoanDraw, m: Months): Held {
	const clear = draw.way === 'clear';
	const measured = leftAt(draw, m, d.end.lump !== undefined);
	const part = draw.topIs === 'sanctioned' && draw.undrawn ? measured(m.now) : 1;
	const told = (draw.months ?? []).some((row) => row.pay !== undefined);
	const [ahead, full] = [Math.max(1, m.last - m.now), Math.max(1, m.last)];
	return {
		what: d.what,
		dial: { last: m.last, now: m.now, step: MONTH, rest: 'places', rise: m.rise },
		...stopsOf(draw, m),
		left: (place) => clamp(measured(place) / (part || 1), 0, 1),
		same: heldOrFree,
		there: Math.max(LEAST, part),
		courses: coursesOf(draw.course),
		post: postAt(m, told, clear),
		wheel: true,
		chained: true,
		coil: clear,
		gaps: [],
		day: null,
		age: (place) => Math.pow(clamp(m.past ? place / full : 0.35 + (0.65 * place) / full, 0, 1), 0.45),
		hour: (place) => {
			if (clear) return m.rise !== null && place >= m.rise ? 0.26 : 0.04;
			return place <= m.now ? -0.2 + 0.32 * (m.now ? place / m.now : 1) : 0.12 + (0.72 * (place - m.now)) / ahead;
		},
		card: null,
		built: part < 1 ? part : null
	};
}

/* ---------- a loan with no month on record ---------- */

/** A loan read more than once: a place is a day it was read on, and nothing is said of the days between. */
function readings(d: DebtDrawn, draw: LoanDraw): Held | null {
	const reads = draw.reads ?? [];
	if (reads.length < 2) return null;
	const last = reads.length - 1;
	const clear = draw.way === 'clear';
	const ys = reads.map((read) => read.leftY);
	const over = clear && ys[last] !== 0 ? [...ys, 0] : ys;
	const end = over.length - 1;
	const at = (place: number): number => over[clamp(place, 0, end)] ?? 0;
	return {
		...alone(d, draw),
		dial: { last: end, now: end, step: TAU / 9, rest: 'stops', rise: clear ? end : null },
		stops: over.map((_, i) => {
			const read = reads[i];
			return {
				id: read ? `read-${String(i)}` : 'end',
				at: i,
				name: read ? daySaid(read.day) : 'Paid off',
				short: read ? daySaid(read.day) : 'Paid off',
				done: true
			};
		}),
		left: (place) => mix(at(Math.floor(place)), at(Math.floor(place) + 1), clamp(place, 0, end) % 1),
		courses: coursesOf(draw.course),
		signs: clear ? [{ at: end, sign: 'gate' }] : [],
		same: heldOrFree,
		chained: true,
		coil: clear,
		day: null
	};
}

/** A payment that is known and does not clear it has a rate that is known too. */
function gapsOf(d: DebtDrawn, draw: LoanDraw): Gap[] {
	const pays = (draw.marks ?? []).some((mark) => mark.id === 'next');
	const gaps: Gap[] = pays ? [] : ['payment', 'rate'];
	if (d.end.recorded === undefined) gaps.push('ends');
	return gaps;
}

/** One stop: a loan with no end, whose rock nobody has measured, or one that is cleared and whose past is not known. */
function alone(d: DebtDrawn, draw: LoanDraw): Held {
	const clear = draw.way === 'clear';
	const day = draw.read ?? null;
	return {
		what: d.what,
		dial: { last: 0, now: 0, step: TAU, rest: 'stops', rise: clear ? 0 : null, ...(!clear && { whole: true }) },
		stops: [
			{
				id: 'today',
				at: 0,
				name: clear ? 'Nothing owed' : 'The balance on record',
				short: day ? daySaid(day) : 'Today',
				done: true
			}
		],
		left: clear ? () => 0 : null,
		same: clear ? () => 0 : () => 1,
		there: 1,
		courses: SAME_COURSES,
		post: () => null,
		wheel: false,
		signs: [],
		chained: !clear,
		coil: clear,
		gaps: clear ? [] : gapsOf(d, draw),
		day: clear || !day ? null : daySaid(day),
		age: () => (clear ? 1 : 0.6),
		hour: () => (clear ? 0.26 : 0.1),
		card: null,
		built: null
	};
}

/* ---------- a card ---------- */

/** What is left of its last statement today, as a part of it: a card that owes all of it, or nobody knows how much, is
 * dark to the top. */
function leftOfCard(draw: CardDraw): number {
	if (draw.state !== 'owed' && draw.state !== 'part') return 0;
	if (draw.statement?.paidDay) return 0;
	return draw.statement?.leftY ?? 1;
}

function cardOf(d: DebtDrawn, draw: CardDraw): Held {
	const { statement } = draw;
	const today = leftOfCard(draw);
	const unread = draw.state === 'none';
	// the rock is the statement: all of it dark on the day it came, and behind the card when that day is read
	const turned =
		(front: number) =>
		(place: number): number =>
			statement ? mix(front, 1, 0.5 - 0.5 * Math.cos(place * Math.PI)) : front;
	const stops: Stop[] = [{ id: 'today', at: 0, name: 'Owed today', short: shortDay(d.today), done: true }];
	if (statement)
		stops.push({
			id: 'statement',
			at: 1,
			name: `Statement, ${dayName(statement.day)}`,
			short: shortDay(statement.day),
			done: true
		});
	return {
		what: d.what,
		dial: statement
			? { last: 1, now: 0, step: Math.PI, whole: true, rest: 'stops' }
			: { last: 0, now: 0, step: TAU, rest: 'stops' },
		stops,
		left: unread ? null : turned(today),
		same: turned(today > 0 ? 1 : 0),
		there: 1,
		courses: 5,
		post: () => null,
		wheel: false,
		signs: [],
		chained: false,
		coil: false,
		gaps: [],
		day: null,
		age: () => 1,
		hour: () => 0.16,
		card: draw,
		built: null
	};
}

export function heldOf(d: DebtDrawn): Held {
	const { draw } = d;
	if (draw.kind === 'card') return cardOf(d, draw);
	const months = draw.way === 'open' ? null : monthsOf({ today: d.today, draw });
	return months ? paidOff(d, draw, months) : (readings(d, draw) ?? alone(d, draw));
}

/** The month a field of the wheel stands for while the island is at a place: the nearest one that falls on it. */
export const monthAt = (field: number, place: number): number => field + FIELDS * Math.round((place - field) / FIELDS);

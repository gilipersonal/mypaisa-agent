/** What a debt's own island is drawn from (MA-505): the document's months, days and lengths, put on a dial. A place is a
 * month, 0 the day it was borrowed, or today where its past is not on record; a card has two, its front and its back. Every
 * length is the api's: here they are looked up, never divided or added. Pure. */
import { debtOf } from '#lib/pictures/tone.ts';
import type { CardDraw, Day, DebtDrawn, LoanDraw, LoanMonth } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import { clamp, mix } from '../../through/sums.ts';
import type { DialSpec, Stop } from '../../through/types.ts';
import { dayName, monthName, shortDay } from '../card/days.ts';
import { knownOf, type Known } from '../known.ts';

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
	/** How much of the loan on a home still being built is drawn, and so how high its walls stand: 1 once all of it is. Null
	 * where no limit is on record, and for every other debt. */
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
	/** The place the chain lets go at; null for a loan that has no end on record, or was closed with a balance on it. */
	rise: number | null;
	/** The place of the last month there is a row of: what is left there is what was left from then on. */
	end: number;
	/** Its past is on record. */
	past: boolean;
	/** The row of a place, where there is one. */
	row: (place: number) => LoanMonth | undefined;
	placeOf: (day: Day) => number;
}

/** The dial of a loan: the page's ruler and the island count the same places. Null where no month is on record. */
export function monthsOf({ today, draw }: { today: Day; draw: LoanDraw }, over?: Known['over']): Months | null {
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
	// hidden, every length is 0: what the record says of its end goes before the drawing
	const ends = over === undefined || over === 'no' ? tail.leftY === 0 : over === 'nothing';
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
		end,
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
		// the day it was borrowed is on no record: only that it was by the month of its first payment
		const short = at === 0 && m.past ? `by ${monthSaid(m.first + 1)}` : monthSaid(m.first + at);
		stops.push({ id, at, name, short, done: at <= m.now, tall: sign ? 1.4 : 0.8 });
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

/** The share of its limit that is drawn: the home's own page has its walls as high (`Picture.floors`). */
const builtOf = ({ what }: DebtDrawn, { topIs, leftY }: LoanDraw): number | null =>
	debtOf(what) === 'home_loan_building' && topIs === 'sanctioned' ? clamp(leftY, 0, 1) : null;

const heldOrFree = (_place: number, free: number): number => (free > 0.5 ? 0 : 1);
/** The least a rock is drawn of, so that what little is owed is still seen. */
const LEAST = 0.12;

function paidOff(d: DebtDrawn, draw: LoanDraw, m: Months): Held {
	const clear = draw.way === 'clear';
	// closed with a balance still on its record, it is as it was last known: nothing says that its chain let go
	const freed = clear && m.rise !== null;
	const measured = leftAt(draw, m, d.end.lump !== undefined);
	const part = draw.topIs === 'sanctioned' && draw.undrawn ? measured(m.now) : 1;
	const told = (draw.months ?? []).some((row) => row.pay !== undefined);
	const [ahead, full] = [Math.max(1, m.last - m.now), Math.max(1, m.last)];
	return {
		what: debtOf(d.what),
		dial: { last: m.last, now: m.now, step: MONTH, rest: 'places', rise: m.rise },
		...stopsOf(draw, m),
		left: (place) => clamp(measured(place) / (part || 1), 0, 1),
		same: heldOrFree,
		there: Math.max(LEAST, part),
		courses: coursesOf(draw.course),
		post: postAt(m, told, clear),
		wheel: true,
		chained: true,
		coil: freed,
		gaps: [],
		day: null,
		age: (place) => Math.pow(clamp(m.past ? place / full : 0.35 + (0.65 * place) / full, 0, 1), 0.45),
		hour: (place) => {
			if (freed) return place >= m.end ? 0.26 : 0.04;
			return place <= m.now ? -0.2 + 0.32 * (m.now ? place / m.now : 1) : 0.12 + (0.72 * (place - m.now)) / ahead;
		},
		card: null,
		built: builtOf(d, draw)
	};
}

/* ---------- a loan with no month on record ---------- */

/** A balance that was read: what was left, and the day. One that is over and was last read with something left has nothing
 * left now, on no day there is a reading of. */
export interface Reading {
	day?: Day;
	left?: Fig;
	leftY: number;
}
/** The places of a loan that was read more than once, for its island and its words alike; none of one that was not. Asked of
 * the drawing as the api sent it: hidden, every reading is 0. */
export function readingsOf({ reads = [] }: LoanDraw, { over }: Pick<Known, 'over'>): readonly Reading[] {
	const last = reads.at(-1);
	if (!last || reads.length < 2) return [];
	return over === 'nothing' && last.leftY > 0 ? [...reads, { leftY: 0 }] : reads;
}

/** A loan read more than once: a place is a day it was read on, and nothing is said of the days between. */
function readings(d: DebtDrawn, draw: LoanDraw, known: Known): Held | null {
	const reads = readingsOf(draw, known);
	if (reads.length === 0) return null;
	const end = reads.length - 1;
	const freed = known.over === 'nothing';
	const at = (place: number): number => reads[clamp(place, 0, end)]?.leftY ?? 0;
	return {
		...alone(d, draw, known),
		dial: { last: end, now: end, step: TAU / 9, rest: 'stops', rise: freed ? end : null },
		stops: reads.map(({ day }, i) => {
			const said = day ? daySaid(day) : 'Nothing owed';
			// by its day, since an earlier reading may come before it; a second one of a day is told apart
			const nth = reads.slice(0, i).filter((one) => one.day === day).length;
			const id = `read-${day ?? ''}${nth ? `-${String(nth)}` : ''}`;
			return { id: day ? id : 'end', at: i, name: said, short: said, done: true };
		}),
		left: (place) => mix(at(Math.floor(place)), at(Math.floor(place) + 1), clamp(place, 0, end) % 1),
		courses: coursesOf(draw.course),
		signs: freed ? [{ at: end, sign: 'gate' }] : [],
		same: heldOrFree,
		chained: true,
		coil: freed,
		day: null
	};
}

/** What an open loan's record does not say. Its end may be a month the picture cannot walk to: it is on record all the same. */
function gapsOf({ end }: DebtDrawn, { over, rate, payment }: Known): Gap[] {
	if (over !== 'no') return [];
	const gaps: Gap[] = [];
	if (!payment) gaps.push('payment');
	if (!rate) gaps.push('rate');
	if (end.recorded === undefined && end.label === undefined) gaps.push('ends');
	return gaps;
}

/** One stop: a loan with no end, whose rock nobody has measured, or one that is over and whose past is not known. */
function alone(d: DebtDrawn, draw: LoanDraw, known: Known): Held {
	// closed with a balance still on its record, it is as it was last known, like any other that was read once
	const freed = known.over === 'nothing';
	const day = draw.read ?? null;
	return {
		what: debtOf(d.what),
		dial: { last: 0, now: 0, step: TAU, rest: 'stops', rise: freed ? 0 : null, ...(!freed && { whole: true }) },
		stops: [
			{
				id: 'today',
				at: 0,
				name: freed ? 'Nothing owed' : 'The balance on record',
				short: day ? daySaid(day) : 'Today',
				done: true
			}
		],
		left: freed ? () => 0 : null,
		same: freed ? () => 0 : () => 1,
		there: 1,
		courses: SAME_COURSES,
		post: () => null,
		wheel: false,
		signs: [],
		chained: !freed,
		coil: freed,
		gaps: gapsOf(d, known),
		day: freed || !day ? null : daySaid(day),
		age: () => (freed ? 1 : 0.6),
		hour: () => (freed ? 0.26 : 0.1),
		card: null,
		built: builtOf(d, draw)
	};
}

/* ---------- a card ---------- */

/** What is left of its last statement today, as a part of it: a card that owes all of it, or nobody knows how much, is
 * dark to the top. One with no statement is dark while anything is owed on it. */
function leftOfCard({ state, statement }: CardDraw, { bill, over }: Known): number {
	if (bill === 'owed' || bill === 'left') return statement?.leftY ?? 1;
	return bill === 'none' && (state === 'owed' || state === 'part' || over === 'left') ? 1 : 0;
}

function cardOf(d: DebtDrawn, draw: CardDraw, known: Known): Held {
	const { statement } = draw;
	const today = leftOfCard(draw, known);
	const unread = draw.state === 'none';
	// the rock is the statement: all of it dark on the day it came, and behind the card when that day is read; one that
	// asked for nothing was never dark
	const came = known.bill === 'nothing' ? 0 : 1;
	const turned =
		(front: number) =>
		(place: number): number =>
			statement ? mix(front, came, 0.5 - 0.5 * Math.cos(place * Math.PI)) : front;
	const stops: Stop[] = [
		{
			id: 'today',
			at: 0,
			name: known.over === 'left' ? 'Last on record' : 'Owed today',
			short: shortDay(d.today),
			done: true
		}
	];
	if (statement)
		stops.push({
			id: 'statement',
			at: 1,
			name: `Statement, ${dayName(statement.day)}`,
			short: shortDay(statement.day),
			done: true
		});
	return {
		what: debtOf(d.what),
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

/** `known` is asked of the whole sheet; a drawing that stands alone says what it can itself. */
export function heldOf(d: DebtDrawn, known: Known = knownOf({ drawn: d })): Held {
	const { draw } = d;
	if (draw.kind === 'card') return cardOf(d, draw, known);
	const months = draw.way === 'open' ? null : monthsOf({ today: d.today, draw }, known.over);
	return months ? paidOff(d, draw, months) : (readings(d, draw, known) ?? alone(d, draw, known));
}

/** The month a field of the wheel stands for while the island is at a place: the nearest one that falls on it. */
export const monthAt = (field: number, place: number): number => field + FIELDS * Math.round((place - field) / FIELDS);

/** The credit card's days (MA-496, MA-505): a statement with the days it asks for, and the next one where its day is on
 * record. Everything here is made from days the api sent, and nothing about money is worked out. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { CardDraw, Day } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { formatMoney } from '#lib/formatting/money.ts';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const A_DAY = 86_400_000;

const time = (day: Day): number => Date.parse(`${day}T00:00:00Z`);
export const between = (from: Day, to: Day): number => Math.round((time(to) - time(from)) / A_DAY);
export const dayAfter = (from: Day, n: number): Day => new Date(time(from) + n * A_DAY).toISOString().slice(0, 10);
export const weekday = (day: Day): string => WEEKDAYS[new Date(time(day)).getUTCDay()] ?? '';
export const monthName = (day: Day): string => MONTHS[new Date(time(day)).getUTCMonth()] ?? '';
/** "20 Nov" */
export const shortDay = (day: Day): string => `${String(new Date(time(day)).getUTCDate())} ${monthName(day)}`;
/** "Fri 20 Nov", as the api's own words have it. */
export const dayName = (day: Day): string => `${weekday(day).slice(0, 3)} ${shortDay(day)}`;
/** The fewest days a wave is drawn over, and what it is drawn over when the record has no due day. */
const LEAST = 5;
const USUAL = 19;
/** The dashed one stands clear of the one before it. */
const APART = 9;

/** One wave and its line of days. The boat's places are whole numbers from 0, the day it came, to `last`. */
export interface Swell {
	/** `last` is the statement on record, `next` the one that is not in, `balance` what is owed with no statement. */
	id: 'last' | 'next' | 'balance';
	/** The day it came, or is to come. */
	day?: Day;
	/** How many days after the first one it stands: a place in the picture. */
	from: number;
	/** How many days the wave is drawn over. */
	long: number;
	/** The place of its due day. */
	due?: number;
	/** The boat's last place. */
	last: number;
	/** The place it goes down at, once paid. */
	falls?: number;
	/** That place is no day: it was paid, and which day is not on record. */
	unknown?: boolean;
	/** Where the boat stands when nobody has moved it. */
	rest: number;
	/** The place of today, when it is one of them. */
	today?: number;
	/** How high it stands: a part of the picture's full height. */
	high: number;
	/** It was paid, on a day of record, and something new has been spent since: it is down, and the boat is at today. */
	since?: boolean;
	/** Part of it has been paid: the whole of what it asked stands behind it. */
	part?: boolean;
	/** The least it asks, on the same scale. */
	least?: number;
	/** The next one's day has gone, and it did not come. */
	late?: boolean;
}

/** The card's waves, in the order they came. While amounts are hidden every one is as high as the next. */
export function swellsOf(draw: CardDraw, today: Day, hidden: boolean): Swell[] {
	const out: Swell[] = [];
	const s = draw.statement;
	const owes = draw.state === 'owed' || draw.state === 'part';
	// the day it was paid says so, never what is left of it: that is 0 of every statement while amounts are hidden
	const since = owes && s?.paidDay !== undefined;
	const standing = owes && !since;
	if (s) {
		const gone = Math.max(0, between(s.day, today));
		const due = s.days ?? (s.due === undefined ? undefined : between(s.day, s.due));
		const base = { id: 'last' as const, day: s.day, from: 0, ...(due !== undefined && { due }) };
		const leftY = hidden ? undefined : s.leftY;
		if (standing) {
			const last = Math.max(due ?? 0, gone);
			const part = draw.state === 'part' && leftY !== undefined && leftY < 1;
			out.push({
				...base,
				long: Math.max(LEAST, last),
				last,
				rest: gone,
				high: part ? leftY : 1,
				...(part && { part }),
				...(!hidden && s.minY !== undefined && { least: s.minY })
			});
		} else {
			const paid = s.paidDay === undefined ? undefined : Math.max(0, between(s.day, s.paidDay));
			const long = Math.max(LEAST, paid ?? due ?? Math.min(gone, USUAL));
			const falls = paid ?? Math.max(due ?? 0, long) + 1;
			const rest = since ? Math.max(falls, gone) : falls;
			out.push({
				...base,
				long,
				falls,
				last: Math.max(due ?? 0, rest),
				rest,
				high: 1,
				...(since && { since }),
				...(paid === undefined && { unknown: true }),
				...(!hidden && s.minY !== undefined && { least: s.minY })
			});
		}
	} else if (standing) {
		out.push({ id: 'balance', from: 0, long: USUAL, last: 0, rest: 0, high: 1 });
	}
	const n = draw.next;
	if (n) {
		const before = out[0];
		const due = n.days ?? (n.due === undefined ? undefined : between(n.day, n.due));
		const last = due ?? 0;
		out.push({
			id: 'next',
			day: n.day,
			from: before
				? Math.max(
						before.day === undefined ? 0 : between(before.day, n.day),
						Math.max(before.long, before.last) + APART
					)
				: 0,
			long: Math.max(LEAST, due ?? before?.long ?? USUAL),
			last,
			rest: Math.min(last, Math.max(0, between(n.day, today))),
			high: 1,
			...(due !== undefined && { due }),
			...(n.late === true && { late: true })
		});
	}
	for (const w of out) {
		const at = w.day === undefined ? -1 : between(w.day, today);
		if (at >= 0 && at <= w.last && !(w.unknown && at === w.falls)) w.today = at;
	}
	return out;
}

/** Whether it asks to be paid at a place: it has come, and has not gone down. */
export function stands(w: Swell, at: number): boolean {
	return w.id !== 'next' && (w.falls === undefined || at < w.falls);
}

/** The day at a place; none where the place is not one. */
export function dayAt(w: Swell, at: number): Day | undefined {
	return w.day === undefined || (w.unknown && at === w.falls) ? undefined : dayAfter(w.day, at);
}

/** A calendar leaf: its name, what is large on it, and the line under that. */
export interface Leaf {
	name: string;
	big?: string;
	fig?: Fig;
	foot: string;
}

/** The three leaves at a place: the least it asks, the day it is due, and the days there are left. Once it is paid and
 * something new is spent, or it is in credit, what there is today (`now`) is not that statement's: no due day stands beside
 * it. */
export function leavesOf(draw: CardDraw, w: Swell, at: number, now?: Fig): Leaf[] {
	const s = draw.statement;
	if (w.id === 'last' && now && !stands(w, at)) {
		const none: Leaf = { name: 'Days left', big: 'None', foot: 'it is paid' };
		if (w.since && s?.paidDay !== undefined)
			return [
				{ name: 'Paid', big: shortDay(s.paidDay), foot: weekday(s.paidDay) },
				none,
				{ name: 'Spent since', fig: now, foot: 'owed today' }
			];
		if (draw.state === 'credit')
			return [
				{ name: 'To pay', big: 'Nothing', foot: 'is owed' },
				none,
				{ name: 'In credit', fig: now, foot: 'today' }
			];
	}
	const least: Leaf =
		w.id === 'next'
			? { name: 'Minimum', big: 'Not yet', foot: 'known' }
			: s?.minimum
				? { name: 'Minimum', fig: s.minimum, foot: 'at the least' }
				: { name: 'Minimum', big: 'None', foot: 'on record' };
	const day = w.due === undefined || w.day === undefined ? undefined : dayAfter(w.day, w.due);
	const due: Leaf =
		day === undefined
			? { name: 'Due', big: 'No day', foot: 'on record' }
			: { name: 'Due', big: shortDay(day), foot: weekday(day) };
	return [least, due, leftOf(w, at, s?.paidDay)];
}

function leftOf(w: Swell, at: number, paidDay: Day | undefined): Leaf {
	const name = 'Days left';
	const here = dayAt(w, at);
	if (w.id !== 'next' && !stands(w, at))
		return { name, big: 'None', foot: paidDay === undefined ? 'it is paid' : `paid ${shortDay(paidDay)}` };
	if (w.due === undefined || here === undefined) return { name, big: 'None set', foot: 'no due day' };
	const left = w.due - at;
	if (left < 0) return { name: 'Days late', big: String(-left), foot: `on ${shortDay(here)}` };
	return { name, big: String(left), foot: w.today === at ? 'from today' : `from ${shortDay(here)}` };
}

/** A sentence as it is heard: each amount written out, or "hidden". */
export function spoken(bits: readonly Bit[], hidden: boolean): string {
	return bits
		.map(({ fig, text }) =>
			fig
				? hidden
					? 'hidden'
					: `${fig.pre ?? ''}${formatMoney(fig.amount, fig.currency, { whole: !/\.\d*[1-9]/.test(fig.amount) })}${fig.post ?? ''}`
				: (text ?? '')
		)
		.join('');
}

/** The credit card's days (MA-496, 1d): each statement is a swell on the water with a line of days under it, and the boat
 * stands at one of them. Everything here is made from days the api sent: a day becomes a place on the line, and nothing
 * about money is worked out. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { CardDraw, Day } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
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
export const daysOf = (n: number): string => (n === 1 ? '1 day' : `${String(n)} days`);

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

/** What is on the boat's plate: "20 Nov", "Today, 2 Dec", or "Paid" where no day is on record. */
export function plateAt(w: Swell, at: number): string {
	const day = dayAt(w, at);
	if (day === undefined) return w.id === 'balance' ? 'Today' : 'Paid';
	return w.today === at ? `Today, ${shortDay(day)}` : shortDay(day);
}

/** What is asked at a place: what is left of it today, and all of it before. */
export function askedAt(draw: CardDraw, w: Swell, at: number): Fig | undefined {
	const s = draw.statement;
	if (!s || !stands(w, at)) return undefined;
	return draw.state === 'part' || at === w.rest ? (s.left ?? s.fig) : s.fig;
}

/** What is true at a place, in a sentence or two. At rest, on the wave the card's own state is about, the api says it. */
export function tellAt(draw: CardDraw, w: Swell | undefined, at: number, first: boolean): Bit[] {
	if (!w || (first && at === w.rest)) return [...draw.say];
	const day = dayAt(w, at);
	if (w.id === 'next') {
		const came = w.day === undefined ? '' : dayName(w.day);
		const due =
			w.due === undefined || w.day === undefined ? '' : ` It falls due on ${dayName(dayAfter(w.day, w.due))}.`;
		return [
			{
				text: `${w.late ? `Its day was ${came}. It is not in yet.` : `It comes on ${came}.`} What it asks is not known.`
			},
			...(due ? [{ text: due }] : [])
		];
	}
	const s = draw.statement;
	const asked = askedAt(draw, w, at);
	if (!s || !asked) {
		const paid = s?.paidDay === undefined ? '' : `, paid in full on ${dayName(s.paidDay)}`;
		return [{ text: `Nothing is owed on this statement${paid}.` }];
	}
	const bits: Bit[] = [
		...(day === undefined || w.unknown ? [{ text: `It asked for ` }] : [{ text: `On ${dayName(day)}: ` }]),
		{ fig: asked },
		{ text: w.unknown ? '' : draw.state === 'part' ? ' left to pay' : ' to pay' }
	];
	if (s.minimum) bits.push({ text: ', or ' }, { fig: s.minimum }, { text: ' at the least' });
	bits.push({ text: s.due === undefined ? '. No due day is on record.' : `, by ${dayName(s.due)}.` });
	if (w.unknown) bits.push({ text: ' It was paid in full; the day is not on record.' });
	return bits.filter((b) => b.fig !== undefined || b.text !== '');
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

/** The line under the card's name on a phone. */
export function lineOf(draw: CardDraw, w: Swell | undefined, at: number): string {
	if (!w) return '';
	if (w.id === 'balance') return 'No statement on record';
	const due = w.due === undefined || w.day === undefined ? undefined : dayName(dayAfter(w.day, w.due));
	if (w.id === 'next')
		return w.day === undefined ? '' : w.late ? `${dayName(w.day)}, not in yet` : `Next statement ${dayName(w.day)}`;
	if (stands(w, at)) {
		if (due === undefined || w.due === undefined) return 'No due day on record';
		return at > w.due ? `Was due ${due}` : `${daysOf(w.due - at)} left, due ${due}`;
	}
	if (draw.state === 'credit') return 'Nothing to pay';
	if (w.since && draw.statement?.paidDay !== undefined)
		return `Statement paid in full, ${dayName(draw.statement.paidDay)}`;
	return draw.statement?.paidDay === undefined ? 'Paid in full' : `Paid in full, ${dayName(draw.statement.paidDay)}`;
}

export interface Flag {
	/** The place its pole stands at. */
	at: number;
	head: string;
	foot?: string;
	/** It is paid: it carries a tick, never its colour alone. */
	paid?: boolean;
	/** The day the pole marks is not where it stands: it has none. */
	loose?: boolean;
}

/** The flag at the end of a wave's days: when it is due, or that it is paid. */
export function flagOf(draw: CardDraw, w: Swell, at: number): Flag | undefined {
	if (w.id === 'balance') return undefined;
	const due = w.due === undefined || w.day === undefined ? undefined : dayName(dayAfter(w.day, w.due));
	if (w.id === 'next' || stands(w, at)) {
		if (due === undefined || w.due === undefined) return undefined;
		return at > w.due ? { at: w.long, head: 'Was due', foot: due, loose: true } : { at: w.due, head: 'Due', foot: due };
	}
	const head = draw.state === 'credit' ? 'Nothing to pay' : 'Paid in full';
	if (draw.statement?.paidDay !== undefined && w.falls !== undefined)
		return { at: w.falls, head, foot: dayName(draw.statement.paidDay), paid: true };
	// no day on record: it stands past the last of them, where the boat is. A due day still to come is not one that was
	const gone = w.today === undefined || w.due === undefined || w.today > w.due;
	return { at: w.falls ?? w.long, head, paid: true, ...(due !== undefined && gone && { foot: `was due ${due}` }) };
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

/** What the slider says at a place. */
export function heard(draw: CardDraw, w: Swell | undefined, at: number, first: boolean, hidden: boolean): string {
	const words = spoken(tellAt(draw, w, at, first), hidden);
	const day = w && dayAt(w, at);
	// the sentence of a wave that stands begins with its day
	return day === undefined || words.startsWith(`On ${dayName(day)}`) ? words : `${dayName(day)}. ${words}`;
}

/** The name on the card, as cards have it: "Akash", for what is Akash’s. */
export function holderOf(who: string): string {
	return who.endsWith('’s') ? who.slice(0, -2) : who;
}

/** What stands on its back: the number and the bank the record holds, where it holds them (a private one never while amounts are hidden), and
 * what a card is. */
export function backOf(sheet: Pick<RecordSheet, 'sections'>, end: readonly Bit[], hidden: boolean): string[] {
	const out: string[] = [];
	for (const s of sheet.sections)
		if (s.kind === 'details')
			for (const r of s.rows)
				if (!r.blank && !(hidden && r.private) && (r.id === 'account_number' || r.id === 'held_with'))
					out.push(`${r.label} ${r.value}`);
	return [...out, ...end.flatMap((b) => (b.text ? [b.text] : []))];
}

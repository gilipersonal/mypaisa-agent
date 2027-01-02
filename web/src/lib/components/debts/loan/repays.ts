/** A loan whose months are on record, told place by place (MA-505, d2): one that repays, and one that stands level until the
 * day it is cleared. A place is a month, 0 the day it was borrowed, or today where its past is not on record. The api worked
 * out every figure; here they are looked up by month. Pure. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { LoanDraw, LoanMonth } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RulerMark } from '../../through/types.ts';
import { goneBy } from '../bits/ends.ts';
import { eventOf } from '../facts.ts';
import { knownOf } from '../known.ts';
import type { HoldPart } from '../hold/subject.ts';
import { monthsOf, type Months } from '../hold/places.ts';
import { openStory } from '../level/open.ts';
import { monthNo, monthWords, walkOf, type LoanDrawn } from '../level/walk.ts';
import { lineAt, thingOf } from '../level/words.ts';
import type { StoryModule } from './picture.ts';
import type { Fall } from './range.ts';
import {
	altPair,
	capital,
	longestOf,
	paymentsAct,
	SAME,
	some,
	words,
	type Act,
	type Move,
	type Pair,
	type PlateAsk,
	type Story,
	type StoryAsk,
	type Sum,
	type Tale
} from './story.ts';
import { besidePlan, sayingsOf, wayOf, type Said } from './walk.ts';

export interface LoanAsk extends StoryAsk {
	drawn: LoanDrawn;
	months: Months;
}

const count = (n: number, one: string): string => `${String(n)} ${one}${n === 1 ? '' : 's'}`;

/** "Mar 2024", of a place. */
export const monthOf = (m: Months, place: number): string => m.row(place)?.label ?? monthWords(m.first + place);
/** The day it was borrowed is on no record: only that it was by the month of its first payment. */
const byFirst = (m: Months): string => `by ${m.row(1)?.label ?? monthWords(m.first + 1)}`;
export const borrowedName = (m: Months): string => `Borrowed ${byFirst(m)}`;
export const firstMark = (m: Months): RulerMark => ({
	at: 0,
	short: 'Borrowed',
	sub: byFirst(m),
	done: true,
	weight: 3
});
/** "Still owed · Mar 2024". */
export const namedAt = (what: string, m: Months, place: number): string =>
	place === 0 && m.past ? `${what} at the start` : `${what} · ${monthOf(m, place)}`;

/** A payment with a rate on record that is still one sum is less than the interest. */
const UNDER = 'It does not cover the interest, so nothing comes off the loan.';

/** What the payment of a month was made of. */
export function payTale(o: LoanAsk, place: number, sums: readonly Sum[], all: readonly Act[]): Tale | null {
	const { months: m, drawn } = o;
	const row = m.row(place);
	if (!row?.pay) return null;
	const { fig, off, interest, over, offY, interestY } = row.pay;
	const made = drawn.draw.soFar?.payments ?? (m.past ? m.now : 0);
	const no = row.n === undefined ? 'Payment' : `Payment ${String(row.n)}`;
	const ahead = place > m.now;
	const parts = off !== undefined && interest !== undefined;
	const line: Bit[] = over
		? [words('The payment, and '), { fig: over }, words(' on top that all came off the loan.')]
		: !parts
			? [
					words(
						!knownOf(o.sheet).rate
							? 'What of it is interest is not on record: its rate is not.'
							: drawn.draw.way === 'level'
								? UNDER
								: 'What of it is interest is not on record.'
					)
				]
			: ahead
				? [words('The green comes off the loan. The gold is interest.')]
				: [words('The green came off the loan. The gold was interest.')];
	const pairs: Pair[] = parts
		? [
				{ label: 'Off the loan', fig: off, bed: 'off', ...(offY !== undefined && { y: offY }) },
				{ label: 'Interest', fig: interest, bed: 'interest', ...(interestY !== undefined && { y: interestY }) }
			]
		: [];
	return {
		name: `${no}${ahead ? ', still to come' : made > 0 && row.n !== undefined ? ` of ${String(made)}` : ''} · ${row.label}`,
		fig,
		line,
		...(!over && parts && { short: [] }),
		pairs,
		sums,
		acts: all
	};
}

/** The nearest payment to a place, its own first, then what is to come. */
export function payNear(m: Months, place: number): number | null {
	if (m.row(place)?.pay) return place;
	for (let by = 1; by <= m.last; by++) {
		if (m.row(place + by)?.pay) return place + by;
		if (m.row(place - by)?.pay) return place - by;
	}
	return null;
}

/** What it bought, and whose. */
export function thingTale(o: LoanAsk, place: number): Tale {
	const { drawn, hidden, months: m } = o;
	const { name, say } = thingOf(drawn, walkOf(drawn, hidden), m.first + place, knownOf(o.sheet));
	const bought = name !== drawn.title;
	return {
		name: bought ? 'What it bought' : 'The loan',
		text: name,
		line: [words(`${drawn.who}. ${capital(say)}.`)]
	};
}

/** The next stop, or the next payment while one is looked into. */
export function stepOf(m: Months, stops: readonly number[], place: number, by: 1 | -1, near: HoldPart | null) {
	if (near === 'pay') {
		for (let to = place + by; to >= 0 && to <= m.last; to += by) if (m.row(to)?.pay) return to;
		return null;
	}
	const on = stops.filter((at) => (by > 0 ? at > place : at < place));
	return (by > 0 ? on[0] : on.at(-1)) ?? null;
}

/** Where a row of the events is on the dial. */
export function eventsOf(m: Months, draw: LoanDraw): (id: string) => Move | undefined {
	const marks = new Map((draw.marks ?? []).map(({ id, day }) => [id, m.placeOf(day)]));
	return (id) => {
		const at = id === 'first' && m.past ? 0 : marks.get(id);
		return at === undefined || at < 0 || at > m.last ? undefined : { place: at };
	};
}

/** A January about half way between two places that are many years apart, so that the line is not bare. */
export function yearBetween(m: Months, from: number, to: number): RulerMark[] {
	if (to - from < 60) return [];
	const at = Math.round((m.first + (from + to) / 2) / 12) * 12 - m.first;
	return [{ at, short: String(Math.floor((m.first + at) / 12)), done: at <= m.now }];
}

/** What is left at a place, for the range: by its month, and evenly between two; level while amounts are hidden. */
export function fallOf(m: Months, draw: LoanDraw, hidden: boolean): Pick<Fall, 'from' | 'now' | 'to' | 'left'> {
	const start = m.past ? (draw.way === 'level' ? draw.leftY : 1) : draw.leftY;
	const values = [start];
	for (let place = 1; place <= m.last; place++) values.push(m.row(place)?.leftY ?? values[place - 1] ?? 0);
	const at = (place: number): number => values[Math.max(0, Math.min(m.last, place))] ?? 0;
	return {
		from: 0,
		now: m.now,
		to: m.last,
		left: (place) => {
			if (hidden) return m.rise !== null && place >= m.rise ? 0 : 0.5;
			const i = Math.floor(place);
			return at(i) + (at(i + 1) - at(i)) * (place - i);
		}
	};
}

/* ---------- a loan that is still owed ---------- */

const HOW = 'Dark stone is what is still owed, green ground what is paid off.';
const HOW_HIDDEN = `${HOW} With amounts hidden, the line between them is not drawn.`;
const SHORT_HIDDEN = 'With amounts hidden, the line between what is owed and what is yours is not drawn.';
const LEVEL = 'Dark stone is what is still owed. Nothing comes off it before the last month.';
/** Nobody has said how it comes down, which is not that it does not. */
const DRAWN_LEVEL = 'What comes off each month is not on record, so it is drawn level.';

export function loanStory(o: LoanAsk): Story {
	const { sheet, drawn, hidden, months: m } = o;
	const { draw, end } = drawn;
	const level = draw.way === 'level';
	const way = wayOf(sheet, drawn, hidden);
	const say = sayingsOf(sheet, drawn, way);
	const walk = walkOf(drawn, hidden);
	const said = (place: number): Said => say(m.first + place);
	const ends = end.label ?? monthOf(m, m.last);
	const all = paymentsAct(o);
	const stops = way.stops.map((stop) => stop.t - m.first);
	const eventAt = eventsOf(m, draw);
	const pays = eventOf(sheet, 'next')?.fig;
	const chip = sheet.chips.find((c) => c.tone === 'add')?.text;
	const interestAll = m.row(m.last)?.interest;
	const bought = thingOf(drawn, walk, m.first + m.last).name !== drawn.title;

	const nameAt = (place: number): string => {
		// today is its own month, whether or not that month's payment has gone out
		if (place === m.now) return `Left to pay today · ${monthWords(monthNo(drawn.today))}`;
		const month = monthOf(m, place);
		if (place === 0) return borrowedName(m);
		if (place === m.last && m.rise !== null) return `Nothing left · ${month}`;
		return `${place < m.now ? 'Left then' : 'Left by then'} · ${month}`;
	};

	function lineFor(place: number): Bit[] {
		if (level) {
			const line = lineAt(drawn, walk, m.first + place, pays);
			return [...line.title, words('. '), ...line.say];
		}
		const { line } = said(place);
		if (place === m.now)
			return [words(hidden ? HOW_HIDDEN : HOW), ...(end.recorded === undefined ? [] : [words(' '), ...end.say])];
		if (place === m.last && m.rise !== null) return [words('The chain lets go. '), ...line];
		if (place === 0) return [words('The whole rock is the lender’s. '), ...line];
		return [...line];
	}
	function shortFor(place: number): readonly Bit[] | undefined {
		if (place === m.now)
			return end.recorded !== undefined
				? end.say
				: [
						words(
							level
								? draw.toCome > 0
									? LEVEL
									: DRAWN_LEVEL
								: hidden
									? SHORT_HIDDEN
									: 'Dark stone is still owed, green ground is yours.'
						)
					];
		if (place === 0) return [words('The whole rock was the lender’s that day.')];
		return undefined;
	}

	/** Before the first payment, all there is to pay. */
	function toPay(): Pair[] {
		const out: Pair[] = [];
		if (draw.all && !level) out.push({ label: 'To pay in all', fig: draw.all });
		if (interestAll && (level || some(interestAll) || hidden))
			out.push({ label: level ? 'Interest to come' : 'Of it, interest', fig: interestAll, bed: 'to-come' });
		if (draw.undrawn) out.push({ label: 'Not drawn yet', fig: draw.undrawn });
		return out;
	}
	function pairsFor(place: number, row: LoanMonth | undefined): Pair[] {
		if (place === 0 || !row) return toPay();
		const then = place > m.now || !m.past ? ' by then' : '';
		const out: Pair[] = [];
		if (row.off && !level) out.push({ label: `Paid off${then}`, fig: row.off, bed: 'off' });
		if (row.interest)
			out.push({ label: then ? 'In interest by then' : 'Paid in interest', fig: row.interest, bed: 'interest' });
		if (out.length === 0 && row.paid) out.push({ label: `Paid${then}`, fig: row.paid });
		if (level && place === m.now && row.interestLeft)
			out.push({ label: 'Interest to come', fig: row.interestLeft, bed: 'to-come' });
		return out;
	}

	/** Hidden, neither its side nor that there is one is told. */
	function planPair(below: Fig | undefined): Pair[] {
		if (hidden) return below ? [{ label: 'From the first plan', fig: below }] : [];
		const plan = besidePlan(below);
		return plan ? [{ label: `${capital(plan.side)} the first plan`, fig: plan.fig }] : [];
	}

	/** What its payments leave for its last month, to be found beyond the payment: said today, and on the day. */
	const lumpPair = (place: number): Pair[] =>
		end.lump && !level && !goneBy(end) && (place === m.now || place === m.last)
			? [{ label: place === m.now ? `Left to clear in ${ends}` : 'Cleared at once', fig: end.lump }]
			: [];

	const sumsAt = (place: number): Sum[] => {
		const { paid, still } = said(place);
		return [paid, place >= m.now ? still : undefined].filter((sum) => sum !== undefined);
	};

	const look = payNear(m, m.now);
	const held = { place: m.last };
	const main: Act | null =
		look !== null
			? {
					does: 'move',
					text: 'Look inside',
					move: { near: 'pay' },
					say: 'Look inside: what a payment is made of'
				}
			: m.last > m.now
				? { does: 'move', text: `Turn to ${monthOf(m, m.last)}`, move: held }
				: null;

	const plan = way.plan?.t.map((t, i): [number, number] => [t - m.first, way.plan?.v[i] ?? 0]);
	const marks: RulerMark[] = [
		...(m.past ? [firstMark(m)] : []),
		...way.stops
			.filter((stop) => stop.event && stop.id !== 'start')
			.map((stop) => {
				const at = stop.t - m.first;
				return stop.id === 'fixed'
					? { at, short: monthOf(m, at), sub: 'fixed rate ends', done: at <= m.now, weight: 2 }
					: { at, done: at <= m.now };
			}),
		...yearBetween(m, m.now, m.last),
		{ at: m.last, short: monthOf(m, m.last), sub: bought ? 'yours' : 'cleared', done: false, weight: 3 }
	];

	return {
		noun: 'the loan',
		now: m.now,
		last: m.last,
		still: false,
		at(place) {
			const row = m.row(place);
			const short = shortFor(place);
			const facts = [...pairsFor(place, row), ...lumpPair(place)];
			return {
				name: nameAt(place),
				fig: place === m.now ? sheet.value : (row?.left ?? draw.top),
				line: lineFor(place),
				...(short && { short }),
				pairs: place === m.now ? [...facts, ...altPair(sheet)] : facts
			};
		},
		near(part, place) {
			const row = m.row(place);
			const fig = place === m.now ? sheet.value : (row?.left ?? draw.top);
			const of =
				draw.topIs === 'borrowed' ? [words(', of the '), { fig: draw.top }, words(' borrowed.')] : [words('.')];
			switch (part) {
				case 'pay':
					return payTale(o, payNear(m, place) ?? place, sumsAt(place), all);
				case 'owed':
					return place === m.last && m.rise !== null
						? null
						: {
								name: namedAt('Still owed', m, place),
								fig,
								line: [words('The dark stone is the lender’s'), ...of],
								pairs: [
									...(row?.interestLeft
										? [{ label: 'Interest still to come', fig: row.interestLeft, bed: 'to-come' as const }]
										: []),
									{ label: goneBy(end) ? 'Taken as cleared' : 'Ends', text: ends }
								]
							};
				case 'own':
					return row?.off && !level
						? {
								name: `Paid off · ${monthOf(m, place)}`,
								fig: row.off,
								line: [words(bought ? 'The green ground is yours' : 'The green ground is paid off'), ...of],
								pairs: [
									...(chip && place === m.now ? [{ label: 'By its first plan', text: capital(chip) }] : []),
									...planPair(row.below),
									...(draw.planEnd ? [{ label: 'The first plan ended', text: draw.planEnd.label }] : [])
								]
							}
						: null;
				case 'undrawn':
					return draw.undrawn
						? {
								name: 'Not drawn yet',
								fig: draw.undrawn,
								line: [
									words('Agreed and not paid out yet, so nothing is owed on it. '),
									words('The glass shows how much.')
								],
								pairs: [{ label: 'Agreed in all', fig: draw.top }]
							}
						: null;
				case 'thing':
					return thingTale(o, place);
				default:
					return null;
			}
		},
		lies: (part, place) => (part === 'pay' ? payNear(m, place) : null),
		plates(place) {
			const row = m.row(place);
			if (place === m.last && m.rise !== null)
				return [
					{
						id: 'own',
						part: 'own',
						text: bought ? 'All yours' : 'All paid',
						sub: ends,
						side: 'right',
						say: `${bought ? 'All yours' : 'All paid'}, ${ends}. Back to today`,
						go: { place: m.now },
						first: true
					}
				];
			const out: PlateAsk[] = [];
			if (row?.off && !level)
				out.push({
					id: 'own',
					part: 'own',
					text: 'Paid off',
					fig: row.off,
					side: 'right',
					say: 'Paid off. Go nearer',
					go: { near: 'own' }
				});
			out.push({
				id: 'owed',
				part: 'owed',
				text: 'Still owed',
				fig: place === m.now ? sheet.value : (row?.left ?? draw.top),
				side: 'right',
				say: 'Still owed. Go nearer',
				go: { near: 'owed' }
			});
			if (row?.pay)
				out.push({
					id: 'ring',
					part: 'ring',
					text: 'Look inside',
					sub: 'a payment',
					side: 'left',
					say: `Look inside the payment of ${row.label}`,
					go: { near: 'pay' },
					first: true
				});
			if (draw.undrawn)
				out.push({
					id: 'undrawn',
					part: 'undrawn',
					text: 'Not drawn yet',
					fig: draw.undrawn,
					side: 'left',
					say: 'Not drawn yet. Go nearer',
					go: { near: 'undrawn' },
					roomy: true
				});
			// low on the picture there is room for it only while the rock is dark there, which hidden does not say
			if (m.rise !== null && (hidden || (row?.leftY ?? 1) > 0.3))
				out.push({
					id: 'chain',
					part: 'chain',
					text: `Held until ${ends}`,
					side: 'right',
					say: `Held until ${ends}. Turn to the last payment`,
					go: held,
					roomy: true
				});
			return out;
		},
		step: (place, by, near) => stepOf(m, stops, place, by, near),
		press: (part) => (part === 'chain' || part === 'key' ? held : part === 'ring' ? { near: 'pay' } : null),
		rings(place, near) {
			if (near === 'pay') return ['payment'];
			if (near === 'owed') return ['interest'];
			if (near === 'undrawn') return ['sanctioned'];
			if (near === 'own') return ['repaid', 'below'];
			if (place === m.now) return m.past ? ['last'] : ['next', 'payment'];
			const stop = way.stops.find((s) => s.t === m.first + place);
			if (stop) return stop.rings;
			const next = eventAt('next');
			return typeof next === 'object' && 'place' in next && next.place === place ? ['next'] : [];
		},
		eventAt,
		main,
		longest: longestOf([sheet.value, ...(level ? [] : [draw.top])], draw.undrawn ? sheet.value : draw.top),
		dates: {
			...SAME,
			max: m.last,
			today: m.now,
			marks,
			label: m.past ? `Turn to another month of ${count(m.last, 'month')}` : 'Turn to a month to come',
			jump: 12,
			to: Math.max(m.last, plan?.at(-1)?.[0] ?? 0)
		},
		range: { ...fallOf(m, draw, hidden), ...(plan && { plan }) },
		hour: (place) =>
			place <= m.now
				? m.now
					? (0.4 * place) / m.now
					: 0.4
				: 0.4 + (0.6 * (place - m.now)) / Math.max(1, m.last - m.now),
		month: (place) => m.first + place
	};
}

export const storyOf: StoryModule['storyOf'] = (ask) => {
	const { drawn } = ask;
	const { draw } = drawn;
	if (draw.kind !== 'loan') return null;
	const loan = { ...drawn, draw };
	const months = monthsOf({ today: drawn.today, draw });
	// a payoff that is planned, with no payment on record: nothing says how it goes until then
	return months ? loanStory({ ...ask, drawn: loan, months }) : openStory({ ...ask, drawn: loan });
};

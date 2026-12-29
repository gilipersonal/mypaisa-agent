/** What is said where the walker stands on a loan that does not fall (MA-496, 1d). Every amount in it is a figure of the
 * api's, printed by the app's own `Money` and hidden with the rest; nothing is read out of the record's own words. */
import { maskedMoney } from '#lib/privacy/mask.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { DebtThing } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { goneBy, recordSays } from '../bits/ends.ts';
import type { MonthNo } from '../parts.ts';
import { dayWords, monthWords, rowAt, type LoanDrawn, type Walk } from './walk.ts';

export interface Line {
	title: Bit[];
	say: Bit[];
}

const count = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;
/** A figure in the middle of a sentence: its sum alone. */
const sum = ({ amount, currency }: Fig): Bit => ({ fig: { amount, currency } });
const nothing = (fig: Fig | undefined) => fig === undefined || Number(fig.amount) === 0;

/** What a loan of this kind bought, where the record has no name for it. */
const BOUGHT: Partial<Record<DebtThing, string>> = { mortgage: 'The home', home_loan: 'The home', car_loan: 'The car' };

/** What stands for the loan, and what it says of itself under its name. */
export function thingOf(drawn: LoanDrawn, walk: Walk, at: MonthNo): { name: string; say: string } {
	const { draw, end, on, kind } = drawn;
	const ends = end.label ?? (walk.end === null ? '' : monthWords(walk.end));
	// a record does not say what a personal loan was for, so nothing it bought is promised
	const bought = on ?? BOUGHT[kind];
	const name = bought ?? drawn.title;
	if (draw.way === 'clear') {
		// walked back to a day before that, its island is on its chain again; closed or paid off, nothing is owed on it
		const year = String(Math.floor(walk.now / 12));
		const then = at < walk.now;
		return bought
			? { name, say: then ? `yours in ${year}` : 'all yours' }
			: { name, say: then ? `nothing owed from ${year}` : 'nothing owed' };
	}
	if (walk.end === null) return { name, say: recordSays(end) ?? 'no end date on record' };
	if (goneBy(end)) return { name, say: `taken as cleared in ${ends}` };
	if (at >= walk.end) return { name, say: `free of this in ${ends}` };
	if (drawn.beingBuilt) return { name, say: 'under construction' };
	return { name, say: `${bought ? 'yours in' : 'ends'} ${ends}` };
}

/** `pays` is its payment, which on a level loan is interest alone. */
export function lineAt(drawn: LoanDrawn, walk: Walk, at: MonthNo, pays?: Fig): Line {
	const { end, draw } = drawn;
	if (draw.way === 'clear') return was(drawn, walk, at);
	if (walk.end === null) {
		const title = end.recorded ? 'How it comes down is not on record' : 'No end date is on record';
		return { title: [{ text: title }], say: [...end.say] };
	}
	if (goneBy(end)) return { title: [{ text: `Its planned payoff: ${end.recorded ?? ''}` }], say: [...end.say] };
	const ends = end.label ?? monthWords(walk.end);
	if (at >= walk.end) return freed(drawn, walk, ends);
	const month = rowAt(walk, at);
	const next = rowAt(walk, walk.now + 1);
	const name = month?.label ?? monthWords(at);
	/** Its rows count from its first payment, not from today's. */
	const past = walk.first < walk.now;
	// level and paying: what it pays is interest, and nothing comes off until its last month
	if (draw.toCome > 0) {
		if (at < walk.now) return before(drawn, walk, at);
		if (at === walk.now) {
			const interest = past ? pays : next?.interest;
			const day = draw.marks?.find((m) => m.id === 'next')?.day;
			const when = day?.length === 10 ? dayWords(day) : (next?.label ?? monthWords(walk.now + 1));
			const lump = end.lump ? ', when it is all cleared at once' : '';
			return {
				title: interest
					? [{ text: `${when}, ` }, sum(interest), { text: ' of interest' }]
					: [{ text: `${when}, the next payment` }],
				say: [{ text: `Nothing comes off the loan itself until ${ends}${lump}.` }]
			};
		}
		const still = 'The loan is still as high as today.';
		return {
			title: [{ text: `${name}, ${count(month?.n ?? at - walk.now, 'payment')} made` }],
			say: month?.interest
				? [sum(month.interest), { text: ` of interest ${past ? 'by then' : 'so far'}. ${still}` }]
				: [{ text: still }]
		};
	}
	const level = 'What comes off each month is not on record, so it is drawn level under mist.';
	return {
		title: [
			{ text: at <= walk.now ? `You’ll be free of this in ${ends}` : `${name}, ${count(walk.end - at, 'month')} to go` }
		],
		say: [{ text: level }]
	};
}

/** A month before today: the payments made by then, and what of them was interest. */
function before({ draw }: LoanDrawn, walk: Walk, at: MonthNo): Line {
	const month = rowAt(walk, at);
	if (!month) {
		const borrowed = draw.topIs === 'borrowed';
		return {
			title: [{ text: 'The start' }],
			say: borrowed ? [sum(draw.top), { text: ' borrowed.' }] : [{ text: 'Before its first payment.' }]
		};
	}
	// with amounts hidden every height is 0, and none says it was as high
	const high = draw.leftY > 0 && month.leftY === draw.leftY ? ' The loan was as high as it is today.' : '';
	return {
		title: [{ text: `${month.label}, ${count(month.n ?? at - walk.first, 'payment')} made` }],
		say: month.interest ? [sum(month.interest), { text: ` of interest paid by then.${high}` }] : [{ text: high.trim() }]
	};
}

/** What the wait costs, over the interest inside the hill: all of it, and of a loan that has been paid on, what is left. */
export function costOf(walk: Walk): Line {
	const all = walk.months.at(-1)?.interest;
	const left = walk.first < walk.now ? rowAt(walk, walk.now)?.interestLeft : undefined;
	const drawn = 'Drawn to the same scale as the loan. None of it comes off the loan itself.';
	return {
		title: all ? [sum(all), { text: left ? ' of interest in all' : ' of interest to come' }] : [],
		say: left ? [sum(left), { text: ` of it is still to come. ${drawn}` }] : [{ text: drawn }]
	};
}

/** The last month: it is cleared, all of it at once where the api says so. */
function freed({ end }: LoanDrawn, walk: Walk, ends: string): Line {
	const title = [{ text: `You are free of this in ${ends}` }];
	if (!end.lump) return { title, say: [{ text: 'Nothing more is owed on it after this month.' }] };
	const interest = walk.months.at(-1)?.interest;
	return {
		title,
		say: [
			{ text: 'All ' },
			sum(end.lump),
			{ text: ' is cleared at once' },
			...(end.frees ? [{ text: ' and the ' }, sum(end.frees), { text: ' a month stops' }] : []),
			...(interest && !nothing(interest) ? [{ text: ', after ' }, sum(interest), { text: ' of interest' }] : []),
			{ text: '.' }
		]
	};
}

/** A cleared loan: at its end what the api says of it, and before that what was left then. */
function was({ draw, end }: LoanDrawn, walk: Walk, at: MonthNo): Line {
	const month = rowAt(walk, at);
	const year = draw.years?.find((y) => y.year === Math.floor(at / 12));
	if (at >= walk.now) return { title: [{ text: 'You owe nothing on this' }], say: [...end.say] };
	if (month) return { title: [{ text: month.label }], say: [sum(month.left), { text: ' was left after it.' }] };
	return year
		? {
				title: [{ text: String(year.year) }],
				say: [sum(year.paid), { text: ' paid, and ' }, sum(year.left), { text: ' left at the end of it.' }]
			}
		: {
				title: [{ text: monthWords(at) }],
				say:
					draw.topIs === 'borrowed'
						? [sum(draw.top), { text: ' borrowed.' }]
						: [{ text: 'Before the first year on record.' }]
			};
}

/** The same said out loud, or in a name: with amounts hidden each is "hidden". */
export function spoken(bits: readonly Bit[], hidden: boolean): string {
	return bits
		.map((b) =>
			b.fig ? (hidden ? 'hidden' : maskedMoney(b.fig.amount, b.fig.currency, false, { whole: true })) : (b.text ?? '')
		)
		.join('');
}
export const lineSpoken = (line: Line, hidden: boolean): string =>
	`${spoken(line.title, hidden)}. ${spoken(line.say, hidden)}`;

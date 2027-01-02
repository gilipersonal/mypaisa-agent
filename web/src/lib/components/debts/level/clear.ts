/** A loan that is over, told place by place (MA-505, d2). Paid to nothing, its island is free and every course of it green;
 * turned back, the chain is fastened again and the stone goes dark, a course for each payment. Closed with a balance still on
 * its record, the island stands as it was last known: nobody has said that the rest was paid, so no word does. Where its past
 * is not on record there is one place, or one for each day it was read, and nothing is said between them. Pure. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { RulerMark } from '../../through/types.ts';
import { statOf } from '../facts.ts';
import { daySaid, monthsOf, type Months, type Reading } from '../hold/places.ts';
import { knownOf, type Known } from '../known.ts';
import type { StoryModule } from '../loan/picture.ts';
import {
	borrowedName,
	eventsOf,
	fallOf,
	firstMark,
	monthOf,
	namedAt,
	payNear,
	payTale,
	stepOf,
	thingTale,
	type LoanAsk
} from '../loan/repays.ts';
import {
	altPair,
	longestOf,
	paymentsAct,
	SAME,
	some,
	statPair,
	words,
	type Act,
	type PlateAsk,
	type Story,
	type StoryAsk,
	type Sum,
	type Tale
} from '../loan/story.ts';
import { oneDay, readDates, readsOf, readStep, readThen } from './reads.ts';
import { monthNo, type LoanDrawn } from './walk.ts';

type ClearAsk = StoryAsk & { drawn: LoanDrawn };

const nil = ({ sheet }: StoryAsk) => ({ amount: '0', currency: sheet.value.currency });
/** Something is still on its record. */
const kept = ({ over }: Known): boolean => over === 'left';
const UNSAID = 'What became of it is not on record.';
/** It was paid to its end, or only closed: the api says which. */
const overSay = ({ drawn }: ClearAsk, known: Known): Bit[] => [
	...drawn.end.say,
	words(kept(known) ? ' This is the last figure on its record.' : ' Nothing holds it now.')
];
/** The last figure, and the day it was read where the record says it. */
const lastName = ({ draw }: LoanDrawn): string => `Last on record${draw.read ? ` · ${daySaid(draw.read)}` : ''}`;

/** What a loan that is over says at its last place, whatever is known of the way there. */
const overTale = (o: ClearAsk, known: Known): Tale =>
	kept(known)
		? { name: lastName(o.drawn), fig: o.sheet.value, line: overSay(o, known) }
		: { name: 'Nothing owed today', fig: nil(o), line: overSay(o, known) };
const greenTale = (o: ClearAsk, acts: readonly Act[]): Tale => ({
	name: 'Paid off',
	fig: nil(o),
	line: [words('The green ground. None of the rock is the lender’s.')],
	acts
});
const darkTale = ({ sheet, drawn }: ClearAsk): Tale => ({
	name: lastName(drawn),
	fig: sheet.value,
	line: [words(`The dark stone is the last figure on its record. ${UNSAID}`)]
});
const darkPlate = ({ sheet }: ClearAsk): PlateAsk => ({
	id: 'owed',
	part: 'owed',
	text: 'Last on record',
	fig: sheet.value,
	side: 'right',
	say: 'The last figure on its record. Go nearer',
	go: { near: 'owed' },
	first: true
});

/* ---------- its past is not on record ---------- */

function alone(o: ClearAsk, known: Known): Story {
	const { drawn, sheet } = o;
	const { draw } = drawn;
	const now = monthNo(drawn.today);
	const all = paymentsAct(o);
	const left = kept(known);
	const day = draw.read === undefined ? undefined : daySaid(draw.read);
	return {
		noun: 'the loan',
		now: 0,
		last: 0,
		still: true,
		at: () => ({
			...overTale(o, known),
			pairs: draw.soFar ? [{ label: left ? 'Paid' : 'Paid, all of it', fig: draw.soFar.paid }] : []
		}),
		near(part) {
			if (!left) return part === 'own' ? greenTale(o, all) : null;
			if (part === 'date' && day !== undefined)
				return {
					name: 'The one day it was read',
					text: day,
					line: [{ fig: sheet.value }, words(` was left then. ${UNSAID}`)]
				};
			return part === 'owed' ? darkTale(o) : null;
		},
		plates: () => [],
		step: () => null,
		press: (part) => (left && day !== undefined && (part === 'owed' || part === 'chain') ? { near: 'date' } : null),
		rings: () => ['ends'],
		eventAt: () => undefined,
		main: all[0] ?? null,
		longest: longestOf([left ? sheet.value : nil(o)], sheet.value),
		dates:
			left && day !== undefined
				? oneDay(day, 'the last balance on record')
				: {
						...SAME,
						max: 1,
						from: -5,
						to: 1,
						today: 0,
						blank: true,
						marks: [],
						label: 'Its past is not on record',
						jump: 1
					},
		range: null,
		hour: () => (left ? 0.4 : 0.44),
		month: () => now
	};
}

/** It was read on more days than one: each of them is a place, as it is of a loan that is still owed. */
function read(o: ClearAsk, known: Known, reads: readonly Reading[]): Story {
	const { drawn, sheet } = o;
	const all = paymentsAct(o);
	const last = reads.length - 1;
	const left = kept(known);
	const now = monthNo(drawn.today);
	const back = reads[last - 1]?.day;
	const then = (place: number): Tale => readThen(reads[place] ?? { leftY: 0 });
	return {
		noun: 'the loan',
		now: last,
		last,
		still: false,
		at: (place) => (place >= last ? { ...overTale(o, known), pairs: [] } : then(place)),
		near(part, place) {
			if (part === 'own') return !left && place >= last ? greenTale(o, all) : null;
			if (part !== 'owed') return null;
			if (place < last) return { ...then(place), line: [words('The dark stone was still the lender’s.')] };
			return left ? darkTale(o) : null;
		},
		plates(place) {
			const fig = reads[place]?.left;
			if (place < last)
				return [
					{
						id: 'owed',
						part: 'owed',
						text: 'Left that day',
						...(fig && { fig }),
						side: 'right',
						say: 'Left that day. Go nearer',
						go: { near: 'owed' },
						first: true
					}
				];
			if (left) return [darkPlate(o)];
			return [
				{
					id: 'own',
					part: 'own',
					text: 'Paid off',
					side: 'right',
					say: 'Paid off. Go nearer',
					go: { near: 'own' },
					first: true
				},
				{
					id: 'coil',
					part: 'coil',
					text: 'The chain',
					side: 'left',
					say: `The chain that held it. Turn back to ${back ? daySaid(back) : 'the day before'}`,
					go: { place: last - 1 }
				}
			];
		},
		step: (place, by, near) => readStep(last, place, by, near),
		press: (part) => (part === 'coil' && !left ? { place: last - 1 } : null),
		rings: (place) => (place >= last ? ['ends'] : []),
		eventAt: () => undefined,
		main: all[0] ?? null,
		longest: longestOf(
			reads.flatMap((one) => one.left ?? []),
			sheet.value
		),
		dates: readDates(reads, 'Nothing owed'),
		range: null,
		hour: (place) => (place >= last && !left ? 0.44 : 0.4),
		month: () => now
	};
}

/* ---------- its months are on record ---------- */

function walked(o: LoanAsk, known: Known): Story {
	const { sheet, drawn, hidden, months: m } = o;
	const { draw } = drawn;
	/** The month of its last payment on record; `free`, the place from which nothing is owed. */
	const { end } = m;
	const free = m.rise ?? Number.POSITIVE_INFINITY;
	const left = kept(known);
	const closed = monthOf(m, end);
	/** "Paid off" beside a month reads as the end of the loan, which one that was only closed has none of. */
	const off = left ? 'Off the loan' : 'Paid off';
	const all = paymentsAct(o);
	const marks: RulerMark[] = [
		firstMark(m),
		{ at: end, short: closed, sub: left ? 'last payment' : 'paid off', done: true, weight: 3 }
	];
	for (let at = 12 - (m.first % 12); at < end; at += 12)
		if (at > 0) marks.push({ at, short: monthOf(m, at), done: true });
	marks.sort((a, b) => a.at - b.at);
	const stops = [...new Set([...marks.map(({ at }) => at), m.last])];
	const freed = left ? [] : statPair(statOf(sheet, 'frees'), 'It freed');
	const before = Math.max(0, end - 1);
	const last: Act | null =
		end < m.last ? { does: 'move', text: 'Turn to its last payment', move: { place: end } } : null;

	const nameAt = (place: number): string => {
		const month = monthOf(m, place);
		if (place === m.last) return left ? lastName(drawn) : `Nothing owed today · ${month}`;
		if (place === 0) return borrowedName(m);
		if (place === end) return `The last payment${left ? ' on record' : ''} · ${month}`;
		return `${place >= free ? 'Nothing owed' : 'Left then'} · ${month}`;
	};
	const rowAt = (place: number) => m.row(Math.min(end, place));
	// what its last payment left is what was left from then on, and no month after it says another
	const figAt = (place: number) => {
		if (place >= free) return nil(o);
		return place === m.last ? sheet.value : (rowAt(place)?.left ?? draw.top);
	};
	const sumAt = (place: number): Sum[] => {
		const row = m.row(place);
		return row?.paid && row.off && row.interest
			? [
					{
						label: place >= free ? 'Paid in all' : 'Paid by then',
						total: row.paid,
						parts: [
							{ bed: 'off', fig: row.off, say: 'off the loan', y: row.cut?.off },
							{ bed: 'interest', fig: row.interest, say: 'interest', y: row.cut?.interest }
						]
					}
				]
			: [];
	};
	const made = draw.soFar?.payments;
	function lineAt(place: number): Bit[] {
		if (place >= free || place === m.last) return overSay(o, known);
		if (place === 0)
			return [
				words(
					`The whole rock was the lender’s${made === undefined ? '' : `, in ${String(made)} courses: one for each payment`}.`
				)
			];
		if (place > end) return [words(`Its last payment on record was in ${closed}.`)];
		const n = m.row(place)?.n;
		if (n === undefined || made === undefined) return [];
		return [words(`Payment ${String(n)} of ${String(made)}. Each one turned some of the stone green.`)];
	}
	function greenLine(place: number): string {
		if (place >= free) return 'The green ground, which is all of it.';
		return `The green ground ${place === m.last ? 'is what was paid off it' : 'was paid off it by then'}.`;
	}
	const greenPlate = (fig: PlateAsk['fig']): PlateAsk => ({
		id: 'own',
		part: 'own',
		text: off,
		...(fig ? { fig } : { sub: closed }),
		side: 'right',
		say: `${off}. Go nearer`,
		go: { near: 'own' },
		first: true
	});

	return {
		noun: 'the loan',
		now: m.now,
		last: m.last,
		still: m.last === 0,
		at(place) {
			const row = rowAt(place);
			const over = place >= free || place === m.last;
			return {
				name: nameAt(place),
				fig: figAt(place),
				line: lineAt(place),
				pairs: over
					? [
							...(row?.paid ? [{ label: left ? 'Paid' : 'Paid, all of it', fig: row.paid }] : []),
							...(row?.interest ? [{ label: 'Of it, interest', fig: row.interest, bed: 'interest' as const }] : [])
						]
					: [
							...(row?.off ? [{ label: off, fig: row.off, bed: 'off' as const }] : []),
							...(row?.interest ? [{ label: 'Paid in interest', fig: row.interest, bed: 'interest' as const }] : [])
						]
			};
		},
		near(part, place) {
			if (part === 'pay') {
				const at = payNear(m, place) ?? place;
				return payTale(o, at, sumAt(at), all);
			}
			if (part === 'thing') return { ...thingTale(o, place), pairs: freed };
			const row = rowAt(place);
			if (part === 'own' && row?.off)
				return {
					name: `${off} · ${monthOf(m, place)}`,
					fig: row.off,
					line: [words(greenLine(place))],
					sums: sumAt(Math.min(end, place)),
					acts: all
				};
			if (part !== 'owed' || place >= free) return null;
			if (left && place === m.last) return darkTale(o);
			return {
				name: namedAt(place > end ? 'Left then' : 'Still owed', m, place),
				fig: figAt(place),
				line: [
					words(
						place > end
							? `The dark stone is what its last payment on record left, in ${closed}.`
							: 'The dark stone was still the lender’s.'
					)
				],
				pairs:
					row?.interestLeft && !left ? [{ label: 'Interest then to come', fig: row.interestLeft, bed: 'to-come' }] : []
			};
		},
		lies: (part, place) => (part === 'pay' ? payNear(m, place) : null),
		plates(place) {
			const paid = rowAt(place)?.off;
			if (place >= free)
				return [
					greenPlate(paid),
					{
						id: 'coil',
						part: 'coil',
						text: 'The chain',
						sub: `let go ${closed}`,
						side: 'left',
						say: `The chain that held it. Turn back to ${before === 0 ? 'before its one payment' : `${monthOf(m, before)}, before the last payment`}`,
						go: { place: before }
					}
				];
			const out: PlateAsk[] = paid ? [greenPlate(paid)] : [];
			if (left && place === m.last) return [...out, { ...darkPlate(o), first: false }];
			out.push({
				id: 'owed',
				part: 'owed',
				text: place > end ? 'Left then' : 'Still owed',
				fig: figAt(place),
				side: 'right',
				say: `${place > end ? 'Left then' : 'Still owed'}. Go nearer`,
				go: { near: 'owed' }
			});
			if (!left && (hidden || (m.row(place)?.leftY ?? 1) > 0.62))
				out.push({
					id: 'chain',
					part: 'chain',
					text: `Held until ${closed}`,
					side: 'right',
					say: `Held until ${closed}. Turn to the last payment`,
					go: { place: end },
					roomy: true
				});
			return out;
		},
		step: (place, by, near) => stepOf(m, stops, place, by, near),
		press(part) {
			if (part === 'ring') return { near: 'pay' };
			if (left) return null;
			if (part === 'chain' || part === 'key') return { place: end };
			return part === 'coil' ? { place: before } : null;
		},
		rings(place, near) {
			if (near === 'pay') return ['payment'];
			if (place === 0) return ['first'];
			return [...(place === end ? ['last'] : []), ...(place >= free || place === m.last ? ['ends'] : [])];
		},
		eventAt: eventsOf(m, draw),
		main: all[0] ?? last,
		longest: longestOf([draw.top], draw.top),
		dates: {
			...SAME,
			max: m.last,
			today: m.now,
			marks,
			label: 'Turn back to another month',
			jump: 6
		},
		range: fallOf(m, draw, hidden),
		hour: (place) => (place >= free ? 0.44 : 0.06 + ((left ? 0.34 : 0.26) * place) / Math.max(1, left ? m.last : end)),
		month: (place) => m.first + place
	};
}

export const clearStory = (o: ClearAsk): Story => {
	const known = knownOf(o.sheet);
	const months: Months | null = monthsOf({ today: o.drawn.today, draw: o.drawn.draw }, known.over);
	const reads = months ? [] : readsOf(o, known);
	const story = months ? walked({ ...o, months }, known) : reads.length > 0 ? read(o, known, reads) : alone(o, known);
	return { ...story, at: (place) => withAlt(story, place, o) };
};
/** Today also says it in the other currency. */
function withAlt(story: Story, place: number, { sheet }: StoryAsk) {
	const tale = story.at(place);
	return place === story.now && sheet.alt && some(sheet.alt)
		? { ...tale, pairs: [...(tale.pairs ?? []), ...altPair(sheet)] }
		: tale;
}

export const storyOf: StoryModule['storyOf'] = (ask) => {
	const { drawn } = ask;
	const { draw } = drawn;
	return draw.kind === 'loan' ? clearStory({ ...ask, drawn: { ...drawn, draw } }) : null;
};

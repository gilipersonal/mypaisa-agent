/** A loan nobody has measured (MA-505, d2): its balance was read on a day or two and how it comes down is not on record. What
 * is missing has an empty place in the ground, and going near to one says what it would bring. Nothing is said of a day
 * between two readings. Pure. */
import type { Bit } from '#lib/wealth/curve.ts';
import { eventOf, statOf } from '../facts.ts';
import { daySaid, heldOf, type Gap } from '../hold/places.ts';
import { knownOf } from '../known.ts';
import type { StoryModule } from '../loan/picture.ts';
import {
	altPair,
	longestOf,
	paymentsAct,
	statPair,
	words,
	type Act,
	type Pair,
	type PlateAsk,
	type Story,
	type StoryAsk,
	type Tale
} from '../loan/story.ts';
import { fieldOf } from './missing.ts';
import { oneDay, readDates, readsOf, readStep, readThen } from './reads.ts';
import { monthNo, type LoanDrawn } from './walk.ts';

const ASKS: readonly { id: Gap; plate: string; name: string; line: string; words: string; go: string }[] = [
	{
		id: 'payment',
		plate: 'Payment?',
		name: 'The payment',
		line: 'How much goes out each month, and on which day. With it, the stone is cut into payments.',
		words: 'the payment is ',
		go: 'Add its payment'
	},
	{
		id: 'rate',
		plate: 'Rate?',
		name: 'The rate',
		line: 'What the lender charges a year. With it, each payment shows what was interest.',
		words: 'the rate is ',
		go: 'Add its rate'
	},
	{
		id: 'ends',
		plate: 'End?',
		name: 'The end',
		line: 'The month of the last payment. With it, there is a gate to walk to, and a day the chain lets go.',
		words: 'the last payment is in ',
		go: 'Add its end'
	}
];

export function openStory(o: StoryAsk & { drawn: LoanDrawn }): Story {
	const { sheet, drawn } = o;
	const { draw, end } = drawn;
	const known = knownOf(sheet);
	const held = heldOf(drawn, known);
	const reads = readsOf(o, known);
	const last = Math.max(0, reads.length - 1);
	const dayOf = (place: number): string => reads[place]?.day ?? draw.read ?? drawn.today;
	// the island's own empty places, so that what the record already says is asked for by neither
	const gaps = ASKS.filter(({ id }) => held.gaps.includes(id));
	const all = paymentsAct(o);
	const admin = sheet.admin;

	function gapTale(id: string): Tale | null {
		const at = gaps.findIndex((gap) => gap.id === id);
		const gap = gaps[at];
		if (!gap) return null;
		const field = fieldOf(sheet, gap.id);
		const next = gaps[(at + 1) % gaps.length];
		const add: Act =
			field === undefined
				? { does: 'chat', text: gap.go, words: `${sheet.title}: ${gap.words}` }
				: { does: 'fill', text: gap.go, field };
		return {
			name: gap.name,
			text: 'Not on record',
			line: [words(gap.line), ...(admin ? [] : [words(' An admin can add it.')])],
			acts: [
				...(admin ? [add] : []),
				...(next && next !== gap
					? [{ does: 'move' as const, text: next.name, move: { near: next.id }, say: `On to: ${next.name}` }]
					: [])
			]
		};
	}
	const endsPair: Pair[] = end.label
		? [{ label: 'Ends', text: end.label }]
		: end.recorded
			? [{ label: 'Its end date on record', text: end.recorded }]
			: [];
	const next = eventOf(sheet, 'next');
	const facts: Pair[] = [
		...statPair(statOf(sheet, 'payment'), 'Payment'),
		...(next ? [{ label: 'The next one', text: next.title.replace(/^Next: /, '') }] : []),
		...endsPair
	];
	const why: Bit[] = [
		...end.say,
		words(
			gaps.length > 0
				? ' So the rock is not measured. Touch an empty place in the ground to fill it in.'
				: ' So the rock is not measured.'
		)
	];
	const short: Bit[] | undefined =
		gaps.length > 0 ? [words('Touch an empty place in the ground to fill it.')] : undefined;
	const main: Act | null = admin ? { does: 'chat', text: 'Add in chat', words: `${sheet.title}: ` } : null;
	const month = monthNo(drawn.today);

	return {
		noun: 'the loan',
		now: last,
		last,
		still: last === 0,
		at(place) {
			const then = reads[place];
			if (place < last && then) return readThen(then);
			return {
				name: draw.read ? `Left to pay on ${daySaid(dayOf(last))}` : 'Left to pay today',
				fig: sheet.value,
				line: why,
				...(short && { short }),
				pairs: [...facts, ...altPair(sheet)]
			};
		},
		near(part) {
			if (part === 'date')
				return {
					name: 'The one day it was read',
					text: daySaid(dayOf(last)),
					line: [{ fig: sheet.value }, words(' was left to pay then. What was paid since is not on record.')]
				};
			if (part === 'thing')
				return { name: 'The loan', text: drawn.title, line: [words(`${drawn.who}. ${sheet.over}.`)], pairs: endsPair };
			return gapTale(part);
		},
		plates: () =>
			gaps.map((gap): PlateAsk => ({
				id: gap.id,
				part: gap.id,
				text: gap.plate,
				side: gap.id === 'ends' ? 'right' : 'left',
				say: `${gap.name}, not on record. Go nearer`,
				go: { near: gap.id },
				first: gap.id !== 'rate',
				roomy: gap.id === 'rate'
			})),
		step: (place, by, near) => readStep(last, place, by, near),
		press: (part) => (part === 'owed' || part === 'chain' ? (held.day ? { near: 'date' } : null) : null),
		rings: (_place, near) => (near === null ? [] : [near]),
		eventAt: () => undefined,
		main: main ?? all[0] ?? null,
		longest: longestOf([sheet.value], sheet.value),
		dates: last > 0 ? readDates(reads) : oneDay(daySaid(dayOf(0)), 'the one balance on record'),
		range: null,
		hour: () => 0.4,
		month: () => month
	};
}

export const storyOf: StoryModule['storyOf'] = (ask) => {
	const { drawn } = ask;
	const { draw } = drawn;
	return draw.kind === 'loan' ? openStory({ ...ask, drawn: { ...drawn, draw } }) : null;
};

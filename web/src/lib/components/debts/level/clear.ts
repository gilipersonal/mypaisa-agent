/** A loan that is over, told place by place (MA-505, d2): its island is free and every course of it green. Turned back, the
 * chain is fastened again and the stone goes dark, a course for each payment. Where its past is not on record there is one
 * place, and nothing to turn back to. Pure. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { RulerMark } from '../../through/types.ts';
import { statOf } from '../facts.ts';
import { monthsOf, type Months } from '../hold/places.ts';
import type { StoryModule } from '../loan/picture.ts';
import { eventsOf, fallOf, monthOf, payNear, payTale, stepOf, thingTale, type LoanAsk } from '../loan/repays.ts';
import {
	altPair,
	longestOf,
	paymentsAct,
	SAME,
	some,
	statPair,
	words,
	type Act,
	type Pair,
	type Story,
	type StoryAsk,
	type Sum
} from '../loan/story.ts';
import { noteOf } from '../loan/page.ts';
import { monthNo, type LoanDrawn } from './walk.ts';

const nil = ({ sheet }: StoryAsk) => ({ amount: '0', currency: sheet.value.currency });

/** What its own record still holds, where that is not nothing. */
function onRecord({ sheet, hidden }: StoryAsk): Pair[] {
	return !hidden && some(sheet.value)
		? [{ label: 'On its record', fig: sheet.value, note: noteOf(sheet, hidden) }]
		: [];
}
/** It was paid to its end, or only closed: the api says which. */
const overSay = (drawn: LoanDrawn): Bit[] => [...drawn.end.say, words(' Nothing holds it now.')];

function alone(o: StoryAsk & { drawn: LoanDrawn }): Story {
	const { drawn, sheet } = o;
	const now = monthNo(drawn.today);
	const all = paymentsAct(o);
	return {
		now: 0,
		last: 0,
		still: true,
		at: () => ({
			name: 'Nothing owed today',
			fig: nil(o),
			line: overSay(drawn),
			pairs: [...(drawn.draw.soFar ? [{ label: 'Paid, all of it', fig: drawn.draw.soFar.paid }] : []), ...onRecord(o)]
		}),
		near: (part) =>
			part === 'own'
				? {
						name: 'Paid off',
						fig: nil(o),
						line: [words('The green ground. None of the rock is the lender’s.')],
						acts: all
					}
				: null,
		plates: () => [],
		step: () => null,
		press: () => null,
		rings: () => ['ends'],
		eventAt: () => undefined,
		main: all[0] ?? null,
		longest: longestOf([nil(o)], sheet.value),
		dates: {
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
		hour: () => 0.44,
		month: () => now
	};
}

function walked(o: LoanAsk): Story {
	const { sheet, drawn, hidden, months: m } = o;
	const { draw } = drawn;
	const end = m.rise ?? m.last;
	const closed = monthOf(m, end);
	const all = paymentsAct(o);
	const marks: RulerMark[] = [
		{ at: 0, short: monthOf(m, 0), sub: 'borrowed', done: true, weight: 3 },
		{ at: end, short: closed, sub: 'paid off', done: true, weight: 3 }
	];
	for (let at = 12 - (m.first % 12); at < end; at += 12)
		if (at > 0) marks.push({ at, short: monthOf(m, at), done: true });
	marks.sort((a, b) => a.at - b.at);
	const stops = [...new Set([...marks.map(({ at }) => at), m.last])];
	const freed = statPair(statOf(sheet, 'frees'), 'It freed');
	const last: Act = { does: 'move', text: 'Turn to its last payment', move: { place: Math.max(0, end - 1) } };

	const nameAt = (place: number): string => {
		const month = monthOf(m, place);
		if (place === m.last) return `Nothing owed today · ${month}`;
		if (place === 0) return `Borrowed · ${month}`;
		if (place === end) return `The last payment · ${month}`;
		return `${place > end ? 'Nothing owed' : 'Left then'} · ${month}`;
	};
	const figAt = (place: number) => (place >= end ? nil(o) : (m.row(place)?.left ?? draw.top));
	const rowAt = (place: number) => m.row(Math.min(end, place));
	const sumAt = (place: number): Sum[] => {
		const row = m.row(place);
		return row?.paid && row.off && row.interest
			? [
					{
						label: place >= end ? 'Paid in all' : 'Paid by then',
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
		if (place >= end) return overSay(drawn);
		if (place === 0)
			return [
				words(
					`The whole rock was the lender’s${made === undefined ? '' : `, in ${String(made)} courses: one for each payment`}.`
				)
			];
		const n = m.row(place)?.n;
		if (n === undefined || made === undefined) return [];
		return [words(`Payment ${String(n)} of ${String(made)}. Each one turned some of the stone green.`)];
	}

	return {
		now: m.now,
		last: m.last,
		still: m.last === 0,
		at(place) {
			const row = rowAt(place);
			return {
				name: nameAt(place),
				fig: figAt(place),
				line: lineAt(place),
				pairs:
					place >= end
						? [
								...(row?.paid ? [{ label: 'Paid, all of it', fig: row.paid }] : []),
								...(row?.interest ? [{ label: 'Of it, interest', fig: row.interest, bed: 'interest' as const }] : []),
								...onRecord(o)
							]
						: [
								...(row?.off ? [{ label: 'Paid off', fig: row.off, bed: 'off' as const }] : []),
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
					name: `Paid off · ${monthOf(m, place)}`,
					fig: row.off,
					line: [
						words(place >= end ? 'The green ground, which is all of it.' : 'The green ground was paid off by then.')
					],
					sums: sumAt(Math.min(end, place)),
					acts: all
				};
			if (part === 'owed' && place < end)
				return {
					name: `Still owed · ${monthOf(m, place)}`,
					fig: figAt(place),
					line: [words('The dark stone was still the lender’s.')],
					pairs: row?.interestLeft ? [{ label: 'Interest then to come', fig: row.interestLeft, bed: 'to-come' }] : []
				};
			return null;
		},
		plates(place) {
			const off = rowAt(place)?.off;
			if (place >= end)
				return [
					{
						id: 'own',
						part: 'own',
						text: 'Paid off',
						...(off ? { fig: off } : { sub: closed }),
						side: 'right',
						say: 'Paid off. Go nearer',
						go: { near: 'own' },
						first: true
					},
					{
						id: 'coil',
						part: 'coil',
						text: 'The chain',
						sub: `let go ${closed}`,
						side: 'left',
						say: 'The chain that held it. Turn back to the month before the last payment',
						go: { place: Math.max(0, end - 1) }
					}
				];
			return [
				...(off
					? [
							{
								id: 'own',
								part: 'own' as const,
								text: 'Paid off',
								fig: off,
								side: 'right' as const,
								say: 'Paid off. Go nearer',
								go: { near: 'own' as const },
								first: true
							}
						]
					: []),
				{
					id: 'owed',
					part: 'owed',
					text: 'Still owed',
					fig: figAt(place),
					side: 'right',
					say: 'Still owed. Go nearer',
					go: { near: 'owed' }
				},
				...(hidden || (m.row(place)?.leftY ?? 1) > 0.62
					? [
							{
								id: 'chain',
								part: 'chain' as const,
								text: `Held until ${closed}`,
								side: 'right' as const,
								say: `Held until ${closed}. Turn to the last payment`,
								go: { place: end },
								roomy: true
							}
						]
					: [])
			];
		},
		step: (place, by, near) => stepOf(m, stops, place, by, near),
		press: (part) =>
			part === 'chain' || part === 'key'
				? { place: end }
				: part === 'coil'
					? { place: Math.max(0, end - 1) }
					: part === 'ring'
						? { near: 'pay' }
						: null,
		rings: (place, near) =>
			near === 'pay'
				? ['payment']
				: place >= end
					? ['ends']
					: place === 0
						? ['first']
						: place === end - 1
							? ['last']
							: [],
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
		hour: (place) => (place >= end ? 0.44 : 0.06 + (0.26 * place) / Math.max(1, end)),
		month: (place) => m.first + place
	};
}

export const clearStory = (o: StoryAsk & { drawn: LoanDrawn }): Story => {
	const months: Months | null = monthsOf({ today: o.drawn.today, draw: o.drawn.draw });
	const story = months ? walked({ ...o, months }) : alone(o);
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

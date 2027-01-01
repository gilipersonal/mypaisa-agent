/** A credit card told side by side (MA-505, d2): its front is what is owed today, its back the last statement, and a hand
 * turns it over. The rock is that statement: dark on the day it came, green once it is paid. A card has no end, so nothing
 * holds it. The ruler counts days, and which side is seen goes by which of them is pressed. Pure. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { CardDraw, DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import type { RulerMark } from '../../through/types.ts';
import { statOf } from '../facts.ts';
import type { StoryModule } from '../loan/picture.ts';
import type { Fall } from '../loan/range.ts';
import {
	altPair,
	longestOf,
	statPair,
	words,
	type Dates,
	type Pair,
	type PlateAsk,
	type Story,
	type StoryAsk
} from '../loan/story.ts';
import { monthNo } from '../hold/places.ts';
import { saidOf } from './credit.ts';
import { between, dayName, leavesOf, shortDay, swellsOf } from './days.ts';

export type CardAsk = StoryAsk & { drawn: DebtDrawn & { draw: CardDraw } };

/** 0 is its front, 1 its back, however often it was turned. */
export const sideOf = (place: number): 0 | 1 => (Math.abs(Math.round(place)) % 2 === 1 ? 1 : 0);

/** Every day it speaks of, counted from the day the statement came, or from today where there is none. */
function daysOn({ drawn }: CardAsk) {
	const { draw, today } = drawn;
	const { statement, next } = draw;
	const from = statement?.day ?? today;
	const at = (day: string | undefined): number | undefined => (day === undefined ? undefined : between(from, day));
	return {
		today: at(today) ?? 0,
		paid: at(statement?.paidDay),
		due: at(statement?.due),
		next: at(next?.day),
		nextDue: at(next?.due)
	};
}

function datesOf(o: CardAsk, clear: boolean): Dates {
	const { statement, next } = o.drawn.draw;
	const day = daysOn(o);
	const marks: RulerMark[] = [];
	const put = (at: number | undefined, mark: Omit<RulerMark, 'at' | 'done'>) => {
		if (at !== undefined && at >= 0 && !marks.some((one) => one.at === at))
			marks.push({ at, done: at <= day.today, ...mark });
	};
	if (statement) put(0, { short: shortDay(statement.day), sub: 'statement', weight: 3 });
	if (statement?.paidDay) put(day.paid, { short: shortDay(statement.paidDay), sub: 'paid in full', weight: 2 });
	if (statement?.due) put(day.due, clear ? {} : { short: shortDay(statement.due), sub: 'due', weight: 3 });
	if (next) put(day.next, { short: shortDay(next.day), sub: 'next statement' });
	if (next?.due) put(day.nextDue, { short: shortDay(next.due), sub: 'next due', weight: 2 });
	const max = Math.max(1, day.today, ...marks.map(({ at }) => at));
	// the back is what stood before it was paid; with nothing paid, before today
	const turns = Math.max(1, day.paid ?? day.today);
	return {
		max,
		today: day.today,
		marks: marks.toSorted((a, b) => a.at - b.at),
		label: statement ? 'The days of the last statement' : 'The days to come',
		jump: Math.max(1, day.today),
		...(!statement && { from: -max / 4, blank: true }),
		on(place) {
			const q = ((place % 2) + 2) % 2;
			return day.today * (q <= 1 ? 1 - q : q - 1);
		},
		back: (at) => (statement && at < turns ? 1 : 0)
	};
}

/** What was owed on the statement from day to day: all of it, and then what is left of it. */
function fallOf(o: CardAsk, left: number): Fall | null {
	const { statement } = o.drawn.draw;
	const { today, paid } = daysOn(o);
	if (!statement || today < 1) return null;
	const falls = Math.min(today, paid ?? today) - 0.01;
	return {
		from: 0,
		now: today,
		to: today,
		steps: left === 1 ? [0, today] : [0, falls, falls + 0.01, today],
		left: (place) => (o.hidden ? 0.5 : place <= falls ? 1 : left)
	};
}

export function cardStory(o: CardAsk): Story {
	const { sheet, drawn, hidden } = o;
	const { draw, today } = drawn;
	const { statement, next } = draw;
	const said = saidOf(sheet.value, 'owed today', draw.state === 'credit');
	const owes = draw.state === 'owed' || draw.state === 'part';
	const standing = owes && statement?.paidDay === undefined;
	const paid = statement?.paidDay === undefined ? '' : dayName(statement.paidDay);
	const [swell] = swellsOf(draw, today, hidden);

	/** The least, the day and the days left, while a statement asks for them; what there is today once it is paid. */
	const leaves: Pair[] =
		standing && statement && swell
			? leavesOf(draw, swell, swell.rest, said.fig).map((leaf) => ({
					label: leaf.name,
					...(leaf.fig ? { fig: leaf.fig } : { text: leaf.big ?? '' }),
					...(leaf.name === 'Minimum' ? {} : { note: leaf.foot })
				}))
			: [];
	const nextPair: Pair[] = next
		? [
				{
					label: 'Next statement',
					text: dayName(next.day),
					...(next.late ? { note: 'not in yet' } : next.due ? { note: `due ${dayName(next.due)}` } : {})
				}
			]
		: [];
	const front: Pair[] = [
		...leaves,
		...(statement && !standing
			? [{ label: 'Last statement', fig: statement.fig, ...(paid && { note: `paid ${paid}` }) }]
			: []),
		...nextPair,
		...altPair(sheet)
	];
	const turn: Bit[] = statement ? [words(' Turn the card over to read it.')] : [];

	const backLine = (): Bit[] => {
		if (standing)
			return [
				words(
					draw.state === 'part' && !hidden
						? 'The rock is the statement: green for what is paid of it, dark for what is left.'
						: 'The rock is the statement, dark until it is paid.'
				),
				words(' '),
				...drawn.end.say
			];
		const since = paid ? `green since ${paid}, when it was paid in full` : 'green once it was paid in full';
		return [words(`The rock is the statement: dark on the day it came, ${since}. `), ...drawn.end.say];
	};
	const minimum = statPair(statOf(sheet, 'minimum'), 'Minimum then');
	const paidPair = statPair(statOf(sheet, 'paid'), 'Paid', 'off');
	const left: Pair[] =
		draw.state === 'part' && statement?.left ? [{ label: 'Left of it', fig: statement.left, bed: 'left' }] : [];

	const turnPlate = (side: 0 | 1): PlateAsk[] =>
		statement
			? [
					{
						id: 'turn',
						part: 'turn',
						text: 'Turn it over',
						side: 'left',
						say: side ? 'Turn the card over, to what is owed today' : 'Turn the card over, to the last statement',
						go: 'turn'
					}
				]
			: [];
	const rockPlate = (side: 0 | 1): PlateAsk[] => {
		if (!statement) return [];
		if (side || standing)
			return [
				{
					id: 'owed',
					part: 'owed',
					text: side ? 'Owed then' : 'Still owed',
					fig: side ? statement.fig : (statement.left ?? statement.fig),
					side: 'right',
					say: side ? 'Owed then. Go nearer' : 'Still owed on the statement. Go nearer',
					go: { near: 'owed' },
					first: true
				}
			];
		return [
			{
				id: 'own',
				part: 'own',
				text: 'Paid in full',
				...(paid && { sub: paid }),
				side: 'right',
				say: 'Paid in full. Go nearer',
				go: { near: 'own' },
				first: true
			}
		];
	};

	return {
		now: 0,
		last: statement ? 1 : 0,
		...(statement && { side: sideOf }),
		still: !statement,
		at: (place) =>
			sideOf(place) && statement
				? {
						name: `On the last statement · ${dayName(statement.day)}`,
						fig: statement.fig,
						line: backLine(),
						short: [words('The rock is the statement: dark when it came, green once paid.')],
						pairs: [...minimum, ...paidPair, ...left]
					}
				: {
						name: `${said.credit ? 'In credit' : 'Owed'} today · ${shortDay(today)}`,
						fig: said.fig,
						line: [...draw.say, ...turn],
						// a phone has the label that says so close under it
						...(statement && { short: draw.say }),
						pairs: front
					},
		near(part, place) {
			if (!statement) return null;
			if (part === 'own' && (standing ? draw.state === 'part' : !sideOf(place)))
				return {
					name: paid ? `Paid in full · ${paid}` : standing ? 'Paid of it so far' : 'Paid in full',
					fig: statOf(sheet, 'paid')?.fig ?? statement.fig,
					line: [
						words(
							standing
								? 'The green ground is what is paid of the statement.'
								: 'The whole rock turned green when it was paid.'
						)
					],
					pairs: minimum
				};
			if (part === 'owed')
				return {
					name: `The last statement · ${dayName(statement.day)}`,
					fig: sideOf(place) || !standing ? statement.fig : (statement.left ?? statement.fig),
					line: [
						words(sideOf(place) ? 'The whole rock was dark that day.' : 'The dark stone is what is left of it to pay.')
					],
					pairs: [...minimum, ...(statement.due ? [{ label: 'Due', text: dayName(statement.due) }] : [])]
				};
			return null;
		},
		plates: (place) => [...turnPlate(sideOf(place)), ...rockPlate(sideOf(place))],
		step: () => null,
		press: (part) => (statement && (part === 'thing' || part === 'turn') ? 'turn' : null),
		rings: (place) => (sideOf(place) ? ['statement', 'minimum'] : standing ? ['next'] : ['paid']),
		eventAt: (id) => (!statement ? undefined : id === 'statement' ? { place: 1 } : { place: 0 }),
		main: statement ? { does: 'move', text: 'Turn it over', move: 'turn' } : null,
		longest: longestOf([said.fig], statement?.fig ?? said.fig),
		dates: datesOf(o, !standing),
		range: fallOf(o, standing ? (statement?.leftY ?? 1) : 0),
		hour: () => 0.4,
		month: (place) => monthNo(sideOf(place) && statement ? statement.day : today)
	};
}

export const storyOf: StoryModule['storyOf'] = (ask) => {
	const { drawn } = ask;
	const { draw } = drawn;
	return draw.kind === 'card' ? cardStory({ ...ask, drawn: { ...drawn, draw } }) : null;
};

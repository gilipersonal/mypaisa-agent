/** For the tests and the pictures only (MA-496): the card in every state its document can be in, from the made-up
 * household's Harbour card. Today is Wed 2 Dec 2026 in all of them. */
import { SAMPLES } from '#lib/components/debts/samples/samples.ts';
import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { DrawnSheet } from '../loan/picture.ts';

const gbp = (amount: string): Fig => ({ amount, currency: 'GBP' });
const base = SAMPLES.card;

function card(draw: Omit<CardDraw, 'kind'>, more: Partial<DrawnSheet> = {}): DrawnSheet {
	return { ...base, ...more, drawn: { ...base.drawn, draw: { kind: 'card', ...draw } } };
}
const asked = { fig: gbp('1458'), minimum: gbp('25'), minY: 0.0171, left: gbp('1458'), leftY: 1 };
const owed = { value: gbp('1458'), chips: [], sub: 'Owed today' };
const toCome = { day: '2026-12-22', due: '2027-01-10', days: 19 };

export const CASES = {
	/** Paid in full, on no day the record has; the next one is late. */
	clear: base,
	/** The same, with a dated payment, before it was due. */
	paidDay: card({
		state: 'clear',
		say: [{ text: 'Nothing is owed. The statement was paid in full on Wed 18 Nov.' }],
		statement: { day: '2026-11-01', due: '2026-11-20', days: 19, paidDay: '2026-11-18', ...asked, leftY: 0 },
		next: toCome
	}),
	owed: card(
		{
			state: 'owed',
			say: [{ fig: gbp('1458') }, { text: ' is owed, by Sun 13 Dec.' }],
			statement: { day: '2026-11-24', due: '2026-12-13', days: 19, ...asked },
			next: { day: '2026-12-24', due: '2027-01-12', days: 19 }
		},
		owed
	),
	part: card(
		{
			state: 'part',
			say: [{ fig: gbp('458') }, { text: ' of the ' }, { fig: gbp('1458') }, { text: ' is left, by Sun 13 Dec.' }],
			statement: {
				day: '2026-11-24',
				due: '2026-12-13',
				days: 19,
				...asked,
				minY: 0.14,
				left: gbp('458'),
				leftY: 0.3141
			},
			next: { day: '2026-12-24', due: '2027-01-12', days: 19 }
		},
		{ ...owed, value: gbp('458') }
	),
	/** Its due day has gone, and it is still owed. */
	late: card(
		{
			state: 'owed',
			say: [{ fig: gbp('1458') }, { text: ' is owed. It was due on Fri 20 Nov.' }],
			statement: { day: '2026-11-01', due: '2026-11-20', days: 19, ...asked },
			next: { day: '2026-12-01', due: '2026-12-20', days: 19, late: true }
		},
		owed
	),
	/** No due day, no minimum, and nothing known of the next. */
	noDue: card(
		{
			state: 'owed',
			say: [{ fig: gbp('1458') }, { text: ' is owed. No due day is on record.' }],
			statement: { day: '2026-11-24', fig: gbp('1458'), left: gbp('1458'), leftY: 1 }
		},
		owed
	),
	/** A balance with no statement. */
	balance: card({ state: 'owed', say: [{ fig: gbp('1458') }, { text: ' is owed. No statement is on record.' }] }, owed),
	/** Its statement was paid, before it was due, and something new has been spent. */
	spentSince: card(
		{
			state: 'owed',
			say: [
				{ fig: gbp('85') },
				{ text: ' is owed today. The Sat 14 Nov statement’s ' },
				{ fig: gbp('1458') },
				{ text: ' was paid in full on Tue 24 Nov.' }
			],
			statement: {
				day: '2026-11-14',
				due: '2026-12-03',
				days: 19,
				paidDay: '2026-11-24',
				...asked,
				left: gbp('0'),
				leftY: 0
			},
			next: { day: '2026-12-14', due: '2027-01-02', days: 19 }
		},
		{ value: gbp('85'), chips: [], sub: 'Owed today' }
	),
	/** What the api sends of a card in credit: its own amount is under nothing, and its due day may be still to come. */
	credit: card(
		{
			state: 'credit',
			say: [{ fig: gbp('40') }, { text: ' is in credit, so nothing is owed.' }],
			statement: { day: '2026-11-20', due: '2026-12-09', days: 19, ...asked, left: gbp('0'), leftY: 0 },
			next: toCome
		},
		{ value: gbp('-40'), chips: [], sub: 'Owed today' }
	),
	none: card(
		{ state: 'none', say: [{ text: 'Nothing is owed, and no statement is on record yet.' }] },
		{ chips: [], sub: 'Clear today' }
	),
	/** No statement yet, and its first one to come, on a card with a long name. */
	first: card(
		{
			state: 'none',
			say: [{ text: 'Nothing is owed. The first statement comes on Tue 22 Dec.' }],
			next: { day: '2026-12-22' }
		},
		{ title: 'The Harbour and Lighthouse Travellers’ Everyday Rewards card', chips: [] }
	)
} satisfies Record<string, DrawnSheet>;
export type CaseName = keyof typeof CASES;

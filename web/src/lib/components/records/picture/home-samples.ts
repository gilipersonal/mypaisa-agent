/** For the tests only (MA-489): made-up records with the pictures of a home, a flat being built and one figure, in the
 * shapes the api sends (`#lib/wealth/picture.ts`). Every name and amount is invented. */
import type { Currency } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { FlatDraw, HomeDraw, Picture, SliceDraw } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { WhatIf } from '#lib/wealth/trail.ts';

export type Sampled = RecordSheet & { picture: Picture & { draw: FlatDraw | HomeDraw | SliceDraw } };

const inr = (amount: string): Fig => ({ amount, currency: 'INR' });
const gbp = (amount: string): Fig => ({ amount, currency: 'GBP' });

const sheet = (id: string, over: string, title: string, value: Fig, picture: Sampled['picture']): Sampled => ({
	id,
	kind: 'asset',
	over,
	title,
	sub: '',
	value,
	chips: [],
	sections: [],
	admin: true,
	ask: `Ask about ${title}`,
	update: `Update ${title}`,
	picture
});

/** A What if on a value: each stop's value and what of it is owned, 0 to 1 of the largest. */
function tryValues(
	values: readonly number[],
	at: number,
	owed: number,
	paid: number | undefined,
	ccy: Currency
): WhatIf {
	const most = Math.max(...values);
	const fig = (n: number): Fig => ({ amount: String(n), currency: ccy });
	return {
		label: 'If it were valued at',
		at,
		real: true,
		stops: values.map((v) => ({
			say: { fig: fig(v) },
			outs: [
				{ label: 'Owned', fig: fig(v - owed), key: 'own' },
				...(paid === undefined
					? []
					: [{ label: v < paid ? 'Loss' : 'Gain', fig: fig(Math.abs(v - paid)), up: v >= paid, key: 'gain' }])
			],
			heights: [v / most, (v - owed) / most]
		}))
	};
}

export const HOME: Sampled = {
	...sheet('home', 'Property · UK · Akash and Mashu, half each', 'Home, Northgate', gbp('412000'), {
		today: '2026-12-27',
		rest: [
			{ fig: gbp('190600') },
			{ text: ' is owned. It has gained ' },
			{ fig: gbp('84000') },
			{ text: ' on paper.' }
		],
		says: [
			{
				key: 'own',
				text: [{ fig: gbp('190600') }, { text: ' is owned: the valuation less the mortgage.' }],
				apart: true
			},
			{ key: 'loan', text: [{ fig: gbp('221400') }, { text: ' is owed.' }], apart: true },
			{ key: 'bought', text: [{ text: 'Bought for ' }, { fig: gbp('328000') }, { text: ' on Fri 18 Jun 2021.' }] },
			{
				key: 'value:1',
				text: [{ text: 'It was valued at ' }, { fig: gbp('371000') }, { text: ' on Thu 14 Mar 2024.' }]
			}
		],
		facts: [
			{ id: 'mortgage', label: 'Mortgage on it', fig: gbp('221400'), lights: ['loan'] },
			{
				id: 'gain',
				label: 'Gain on paper',
				change: {
					way: 'up',
					good: true,
					fig: gbp('84000'),
					pct: '25.6%',
					size: 'medium',
					note: [{ text: 'On paper.' }]
				},
				lights: ['gain']
			}
		],
		draw: {
			kind: 'home',
			owned: 0.463,
			owed: 0.537,
			owners: [
				{ name: 'Akash', share: 0.5, fig: gbp('206000') },
				{ name: 'Mashu', share: 0.5, fig: gbp('206000') }
			],
			values: [
				{ day: '2021-06-18', label: 'Fri 18 Jun 2021', fig: gbp('328000'), y: 0.796, bought: true },
				{ day: '2024-03-14', label: 'Thu 14 Mar 2024', fig: gbp('371000'), y: 0.9 },
				{ day: '2026-04-30', label: 'Thu 30 Apr 2026', fig: gbp('412000'), y: 1 }
			],
			due: 'Sun 3 Jan 2027'
		}
	}),
	trail: {
		title: 'Try another figure',
		whatIf: tryValues([312000, 362000, 412000, 462000, 512000], 2, 221400, 328000, 'GBP')
	}
};

/** A home in India with one value on record, no loan and one owner. */
export const PLOT: Sampled = sheet('property_1', 'Property · India · Akash’s', 'Flat, Hill View', inr('3150000'), {
	today: '2026-12-27',
	rest: [{ text: 'It is worth ' }, { fig: inr('3150000') }, { text: ', and all of it is Akash’s.' }],
	draw: {
		kind: 'home',
		owned: 1,
		owners: [{ name: 'Akash', share: 1, fig: inr('3150000') }],
		values: [{ day: '2026-11-25', label: 'Wed 25 Nov 2026', fig: inr('3150000'), y: 1 }]
	}
});

export const FLAT: Sampled = {
	...sheet(
		'property_under_construction_1',
		'Flat being built · India · Akash, Mashu and Mani, a third each',
		'Flat, Lake View (Park Road)',
		inr('8400000'),
		{
			today: '2026-12-27',
			rest: [{ fig: inr('6510000') }, { text: ' of its ' }, { fig: inr('8400000') }, { text: ' is owned.' }],
			facts: [
				{ id: 'loan', label: 'Loan on it', fig: inr('1890000'), lights: ['loan', 'drawn'] },
				{
					id: 'sanctioned',
					label: 'Sanctioned',
					fig: inr('6300000'),
					sub: [{ fig: inr('4410000') }, { text: ' not drawn' }],
					lights: ['drawn'],
					drawn: true
				}
			],
			draw: {
				kind: 'flat',
				owned: 0.775,
				owed: 0.225,
				owners: ['Akash', 'Mashu', 'Mani'].map((name) => ({ name, share: 0.333, fig: inr('2800000') })),
				drawn: 0.3,
				handover: 'May 2029',
				months: 29,
				done: inr('7200000')
			}
		}
	),
	trail: {
		title: 'Try another figure',
		whatIf: tryValues([6300000, 7350000, 8400000, 9450000, 10500000], 2, 1890000, undefined, 'INR')
	}
};

export const SAVINGS: Sampled = {
	...sheet(
		'savings_account_1',
		'Savings account · India · Mani and Akash, half each',
		'Savings, Lotus Bank',
		inr('64250'),
		{
			today: '2026-12-27',
			rest: [{ text: 'This account is 30% of the cash the household can use now.' }],
			facts: [
				{
					id: 'taken',
					label: 'Balance as of',
					text: 'Thu 16 Apr 2026',
					sub: [{ text: '8 months ago' }],
					lights: ['age']
				}
			],
			draw: {
				kind: 'slice',
				share: 0.3,
				of: 'the cash the household can use now',
				total: inr('214250'),
				count: 4,
				others: inr('150000'),
				owners: [
					{ name: 'Mani', share: 0.5, fig: inr('32125') },
					{ name: 'Akash', share: 0.5, fig: inr('32125') }
				],
				taken: '2026-04-16',
				takenLabel: 'Thu 16 Apr 2026'
			}
		}
	),
	valueNote: 'as recorded'
};

/** A fund with one figure and two pieces missing. */
export const BARE: Sampled = {
	...sheet('mutual_fund_2', 'Mutual fund · India · Mashu’s', 'Mutual funds, Mashu', inr('196000'), {
		today: '2026-12-27',
		rest: [{ text: 'This is 12% of everything in Investments. Two pieces are missing.' }],
		says: [{ key: 'from', text: [{ fig: inr('196000') }, { text: ' is the only figure here.' }] }],
		asks: [
			{
				title: 'Say what was put in, and when',
				note: 'Then it shows its gain or its loss.',
				ask: 'What was put in was'
			},
			{
				title: 'Send the consolidated statement',
				note: 'Then each fund gets its own units and price.',
				ask: 'Here it is'
			}
		],
		draw: {
			kind: 'slice',
			share: 0.121,
			of: 'everything in Investments',
			total: gbp('13373'),
			count: 4,
			others: gbp('11753'),
			owners: [{ name: 'Mashu', share: 1, fig: inr('196000') }],
			pieces: ['What was put in, and when', 'The consolidated statement']
		}
	}),
	valueNote: 'the newest consolidated statement'
};

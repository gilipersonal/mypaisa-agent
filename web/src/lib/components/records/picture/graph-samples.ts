/** Made-up records for the tests of the holding, the monthly fund and the two graphs (MA-489), in the api's own shapes. */
import type { CurveSection } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { GrewPoint, GrewSection } from '#lib/wealth/pension.ts';
import type { GraphCol, GraphDraw, HoldingDraw, Picture, PlanDraw } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { SheetTrail, WhatIfStop } from '#lib/wealth/trail.ts';

export type HeldSheet = RecordSheet & { picture: Picture & { draw: HoldingDraw | PlanDraw | GraphDraw } };

const inr = (n: number | string, pre?: string): Fig => ({
	amount: String(n),
	currency: 'INR',
	...(pre === undefined ? {} : { pre })
});
const gbp = (n: number, pre?: string): Fig => ({ ...inr(n, pre), currency: 'GBP' });

function sheetOf<D extends HeldSheet['picture']['draw']>(
	value: Fig,
	draw: D,
	more: Partial<Picture> = {},
	sections: RecordSheet['sections'] = [],
	stops?: WhatIfStop[]
): HeldSheet & { picture: { draw: D } } {
	const trail: SheetTrail | undefined = stops && {
		title: '',
		steps: [],
		whatIf: { label: 'If it were', at: 1, real: true, stops }
	};
	return {
		id: 'made_up',
		kind: 'asset',
		over: '',
		title: 'Lotus record',
		sub: '',
		value,
		chips: [],
		sections,
		admin: true,
		ask: '',
		update: '',
		picture: { today: '2026-12-21', rest: [{ text: 'At rest.' }], ...more, draw },
		...(trail ? { trail } : {})
	};
}

/** 220 shares bought at ₹1,000, now at ₹1,400, or at ₹800. */
export function shares(up = true) {
	const [price, worth, moved] = up ? [1400, 308_000, 88_000] : [800, 176_000, 44_000];
	return sheetOf<HoldingDraw>(
		inr(worth),
		{
			kind: 'holding',
			held: '220',
			noun: 'shares',
			price: inr(price),
			priceY: price / 2000,
			put: inr(1000),
			putY: 0.5,
			up
		},
		{
			facts: [
				{ id: 'put', label: 'Put in', fig: inr(220_000), lights: ['put'] },
				{
					id: 'gain',
					label: up ? 'Gain' : 'Loss',
					lights: ['gain'],
					change: { way: up ? 'up' : 'down', good: up, fig: inr(moved), note: [] }
				}
			]
		},
		[],
		[700, price, 2000].map((p) => ({
			say: { fig: inr(p) },
			now: inr(p * 220),
			outs: [
				{ label: 'Worth', fig: inr(p * 220), key: 'value' },
				{ label: 'Gain', fig: inr(Math.abs(p - 1000) * 220), up: p >= 1000, key: 'gain' }
			],
			heights: [p / 2000, 0.5]
		}))
	);
}

/** Shares whose cost is not on record. */
export const uncosted = () =>
	sheetOf<HoldingDraw>(gbp(512), { kind: 'holding', held: '0.4983', noun: 'units', price: gbp(1027), priceY: 0.66 });

const iso = (y: number, m: number, d: number): string => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** ₹10,000 a month from Jan 2024: worth more than went in from the fourth month on, and less before it. */
export function fund(count: number) {
	const top = count * 13_000;
	return sheetOf<PlanDraw>(
		inr(count * 11_000),
		{
			kind: 'plan',
			count,
			months: Array.from({ length: count }, (_, i) => {
				const [paid, worth] = [(i + 1) * 10_000, (i + 1) * (i < 3 ? 9000 : 11_000)];
				return {
					day: iso(2024, i, 10),
					label: `Month ${String(i + 1)}`,
					paidIn: inr(paid),
					worth: inr(worth),
					inY: paid / top,
					y: worth / top
				};
			})
		},
		{ facts: [{ id: 'put', label: 'Put in', fig: inr(count * 10_000), lights: ['put'] }] },
		[],
		[8000, 11_000, 13_000].map((each) => ({
			say: { fig: inr(each / 100) },
			now: inr(count * each),
			outs: [{ label: 'Gain', fig: inr(Math.abs(each - 10_000) * count), up: each >= 10_000 }],
			heights: [each / 13_000, 10_000 / 13_000]
		}))
	);
}

const BALANCES = [
	['2025-06-30', 'Mon 30 Jun 2025', 4000, 4200],
	['2025-12-31', 'Wed 31 Dec 2025', 8000, 7600],
	['2026-06-30', 'Tue 30 Jun 2026', 9000, 10_000]
] as const;

const cols = (put: number, out: number, now: number, foot: number, tall: number, base = 0): GraphCol[] => {
	const at = (n: number) => Math.max(0, (n - foot) / tall);
	const left = base + put - out;
	const up = now >= left;
	return [
		...(base ? [{ key: 'then' as const, label: 'Then', fig: gbp(base), low: 0, high: at(base) }] : []),
		{ key: 'in', label: base ? 'Paid in' : 'Put in', fig: gbp(put), low: at(base), high: at(base + put) },
		{ key: 'out', label: 'Withdrawn', fig: gbp(out), low: at(left), high: at(base + put) },
		{
			key: 'gain',
			label: up ? 'Rose' : 'Fell',
			fig: gbp(Math.abs(now - left), up ? '▲ ' : '▼ '),
			...(up ? { good: true } : {}),
			low: at(Math.min(left, now)),
			high: at(Math.max(left, now))
		},
		{ key: 'now', label: 'Now', fig: gbp(now), low: 0, high: at(now) }
	];
};

const curve: CurveSection = {
	kind: 'curve',
	title: 'The balance',
	points: BALANCES.map(([day, label, put, now]) => ({
		day,
		label,
		balance: gbp(now),
		moneyIn: gbp(put),
		y: now / 10_000,
		inY: put / 10_000
	})),
	steps: BALANCES.map(([day, , put]) => ({ day, y: put / 10_000 })),
	marks: [
		{ day: '2025-06-01', way: 'in' },
		{ day: '2026-03-01', way: 'out' }
	],
	start: 'all',
	ranges: [
		{ id: '1m', label: '1M', off: 'one balance in the last month', from: '', to: '', low: 0, high: 1, xs: [], ys: [] },
		{
			id: '6m',
			label: '6M',
			from: '2025-12-31',
			to: '2026-06-30',
			low: 0.7,
			high: 1.1,
			xs: [{ label: 'Jan', at: 0 }],
			ys: [{ label: '£8k', at: 0.25, amount: true }]
		},
		{
			id: 'all',
			label: 'All',
			from: '2025-06-01',
			to: '2026-06-30',
			low: 0,
			high: 1.25,
			xs: [{ label: 'Jun 2025', at: 0 }],
			ys: [
				{ label: '£0', at: 0, amount: true },
				{ label: '£5k', at: 0.4, amount: true }
			]
		}
	],
	putLabel: 'Money in, net',
	legend: [
		{ key: 'balance', text: 'Balance' },
		{ key: 'in', text: 'Money in, net of what came out' }
	],
	foot: '',
	aria: 'The balance over time'
};

/** An account: £10,000 in, £1,000 out, £10,000 there, with `runs` payments on its short list. */
export function account(parts = 2) {
	const draw: GraphDraw = {
		kind: 'graph',
		of: 'account',
		reads: [
			{ range: '6m', cols: cols(2000, 1000, 10_000, 7000, 4000, 7600) },
			{ range: 'all', cols: cols(10_000, 1000, 10_000, 0, 12_500) },
			...BALANCES.map(([day, , put, now]) => ({ range: 'all', day, cols: cols(put, 0, now, 0, 12_500) }))
		]
	};
	const says = [
		{ key: 'rest:6m', text: [{ text: 'Six months.' }] },
		{ key: 'rest:all', text: [{ text: 'All of it.' }] }
	];
	const share = 1 / parts;
	return sheetOf<GraphDraw>(
		gbp(10_000),
		draw,
		{ says },
		[
			curve,
			{
				kind: 'ledger',
				title: 'Payments and balances',
				aside: '',
				payments: {
					label: 'Payments',
					runs: [
						{
							id: 'run.1',
							title: [{ fig: gbp(500) }, { text: ' a month, 18 times' }],
							note: [{ text: 'Tue 1 Jul 2025 to Tue 1 Dec 2026' }],
							fig: gbp(9000, '+'),
							way: 'in'
						},
						{
							id: 'run.2',
							title: [{ text: 'Withdrawn' }],
							note: [{ text: 'Sun 1 Mar 2026' }],
							fig: gbp(1000, '−'),
							way: 'out'
						}
					]
				},
				balances: {
					label: 'Balances',
					first: 3,
					rows: [...BALANCES].reverse().map(([day, label, , now]) => ({
						id: day,
						title: [{ text: label }],
						note: [],
						fig: gbp(now)
					}))
				}
			},
			{
				kind: 'inside',
				title: 'Inside this account',
				rows: Array.from({ length: parts }, (_, i) => ({
					name: i === parts - 1 ? 'Cash in the account' : `Fund ${String(i + 1)}`,
					fig: gbp(10_000 * share),
					share,
					shareText: `${String(Math.round(100 * share))}%`
				}))
			}
		],
		[6000, 10_000, 16_000].map((now) => ({
			say: { fig: gbp(now) },
			now: gbp(now),
			outs: [
				{ label: 'Gain', fig: gbp(Math.abs(now - 9000)), up: now >= 9000 },
				{ label: 'Of what went in', text: '10.0%' }
			],
			heights: [10_000 / 16_000, 9000 / 16_000, now / 16_000, 12_500 / 16_000]
		}))
	);
}

const VALUES = [
	['2024-12-23', 'Mon 23 Dec 2024', 2000],
	['2025-06-23', 'Mon 23 Jun 2025', 5000],
	['2025-12-23', 'Tue 23 Dec 2025', 6000],
	['2026-12-23', 'Wed 23 Dec 2026', 8000]
] as const;

/** A pension's values from the `from`th on; `foot` and `tall` are its scale. */
const valuesFrom = (from: number, foot: number, tall: number): GrewPoint[] => {
	const kept = VALUES.slice(from);
	const first = Date.parse(kept[0]?.[0] ?? '');
	const span = Date.parse('2026-12-23') - first;
	return kept.map(([day, label, n]) => ({
		day,
		label,
		x: (Date.parse(day) - first) / span,
		y: (n - foot) / tall,
		fig: gbp(n),
		note: 'that day'
	}));
};

const pensionCols = (then: number, foot: number, tall: number): GraphCol[] => [
	{ key: 'then', label: 'Dec', fig: gbp(then), low: 0, high: (then - foot) / tall },
	{ key: 'gain', label: 'More', fig: gbp(8000 - then, '+'), low: (then - foot) / tall, high: (8000 - foot) / tall },
	{ key: 'now', label: 'Now', fig: gbp(8000), low: 0, high: (8000 - foot) / tall }
];

/** A pension worth £8,000, whose payments are not on record. */
export function pension() {
	const grew: GrewSection = {
		kind: 'grew',
		title: 'How it grew',
		start: '3y',
		aria: 'Its value over time',
		ranges: [
			{
				id: '3m',
				label: '3M',
				off: 'no value on record near then',
				over: '',
				said: [],
				xs: [],
				ys: [],
				foot: [],
				points: []
			},
			{
				id: '1y',
				label: '1Y',
				over: 'In 1 year',
				change: gbp(2000),
				word: 'more',
				said: [],
				xs: [{ label: '2026', at: 0 }],
				ys: [{ label: '£5k', at: 0, amount: true }],
				foot: [],
				points: valuesFrom(2, 5000, 5000)
			},
			{
				id: '3y',
				label: '3Y',
				over: 'In 3 years',
				change: gbp(6000),
				word: 'more',
				said: [],
				xs: [{ label: '2025', at: 0 }],
				ys: [
					{ label: '£0', at: 0, amount: true },
					{ label: '£5k', at: 0.5, amount: true }
				],
				foot: [],
				points: valuesFrom(0, 0, 10_000)
			}
		]
	};
	return sheetOf<GraphDraw>(
		gbp(8000),
		{
			kind: 'graph',
			of: 'pension',
			reads: [
				{ range: '1y', cols: pensionCols(6000, 5000, 5000) },
				{ range: '3y', cols: pensionCols(2000, 0, 10_000) }
			],
			years: [
				{ label: '2026', change: { way: 'up', good: true, fig: gbp(2000), note: [] }, y: 0.5 },
				{ label: '2025', change: { way: 'down', good: false, fig: gbp(4000), note: [] }, y: 1 }
			]
		},
		{
			facts: [
				{ id: 'years', label: 'Each year to 23 Dec', text: '2 years', lights: ['years'], drawn: true },
				{ id: 'growth', label: 'Yearly growth', text: 'Not worked out', lights: ['growth'] },
				{ id: 'later', label: 'May pay later', fig: { ...gbp(5200), post: ' a year' }, lights: ['later'] }
			]
		},
		[grew],
		[0, 5, 10].map((rate) => ({
			say: { text: `${String(rate)}%` },
			outs: [
				{ label: 'In 10 years', fig: gbp(8000 + 800 * rate) },
				{ label: 'Of it, growth', fig: gbp(800 * rate), ...(rate ? { up: true } : {}) }
			],
			heights: [0.5, (8000 + 800 * rate) / 16_000, 10_000 / 16_000]
		}))
	);
}

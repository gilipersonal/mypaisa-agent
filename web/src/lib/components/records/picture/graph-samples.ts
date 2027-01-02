/** Made-up records for the tests of the two graphs (MA-489, MA-501), in the api's own shapes. */
import type { CurveSection } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { GrewPoint, GrewSection } from '#lib/wealth/pension.ts';
import type { GraphCol, GraphDraw, Picture } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';

export type HeldSheet = RecordSheet & { picture: Picture & { draw: GraphDraw } };

const gbp = (n: number, pre?: string): Fig => ({
	amount: String(n),
	currency: 'GBP',
	...(pre === undefined ? {} : { pre })
});

const sheetOf = (
	value: Fig,
	draw: GraphDraw,
	more: Partial<Picture>,
	sections: RecordSheet['sections']
): HeldSheet => ({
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
	picture: { today: '2026-12-21', rest: [{ text: 'At rest.' }], ...more, draw }
});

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

/** An account: £10,000 in, £1,000 out, £10,000 there, with so many parts inside it. */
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
		{ key: 'rest:all', text: [{ text: 'All of it.' }] },
		{ key: 'at:2025-12-31', text: [{ text: 'On that day.' }] },
		{ key: 'in', text: [{ text: 'What went in.' }] }
	];
	const share = 1 / parts;
	return sheetOf(gbp(10_000), draw, { says }, [
		curve,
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
	]);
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
	return sheetOf(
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
		{},
		[grew]
	);
}

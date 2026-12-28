/** For the tests only (MA-491): what `TagCases.svelte` can draw, and a made-up household's page of assets, whose every
 * amount is its own, so a figure the door added up would be one the page never sent. */
import type { Change } from '#lib/wealth/change.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { AssetsPage, ListGroup, ListRow, SummaryHero } from '#lib/wealth/records.ts';
import type { LiquidityId, TagTotal, Tags } from '#lib/wealth/tags.ts';
import type { TrailPart } from '#lib/wealth/trail.ts';
import type { Meaning } from './meaning.ts';
import type { TagView } from './view.svelte.ts';

export type TagCase =
	| { kind: 'list'; groups: readonly ListGroup[]; view?: TagView; open?: string; base?: '/assets' | '/debts' }
	| { kind: 'few'; groups: readonly ListGroup[]; view: TagView }
	| { kind: 'all'; group: ListGroup; view: TagView; page: AssetsPage; base?: '/assets' | '/debts' }
	| { kind: 'hero'; hero: SummaryHero; view?: TagView; change?: Change }
	| { kind: 'key'; view: TagView }
	| { kind: 'row'; row: ListRow; view?: TagView; part?: TrailPart }
	| { kind: 'chip'; tags: Tags; which: 'nature' | 'liquidity' }
	| { kind: 'meanings'; meanings: readonly Meaning[] };

export const gbp = (amount: string): Fig => ({ amount, currency: 'GBP' });

const row = (id: string, name: string, amount: string, tags: Tags, more: Partial<ListRow> = {}): ListRow => ({
	id,
	href: `/assets/${id}`,
	lead: 'AA',
	name,
	note: 'Akash · UK · as it was',
	about: 'Akash · UK',
	fig: gbp(amount),
	tags,
	...more
});
const fixed = (when: string, day: string): Tags => ({
	nature: 'movable',
	liquidity: 'fixed_term',
	when,
	says: `Pays on ${day}.`
});
const locked = (when: string, says: string): Tags => ({ nature: 'movable', liquidity: 'locked_in', when, says });
const split = (id: LiquidityId, count: number, amount: string, share: number) => ({
	id,
	count,
	fig: gbp(amount),
	share
});

const home: Tags = { nature: 'immovable', liquidity: 'illiquid' };
const rose: Change = {
	way: 'up',
	good: true,
	fig: gbp('1207'),
	pct: '12.4%',
	size: 'medium',
	words: 'gained',
	note: [{ text: 'On ' }, { fig: gbp('9733') }, { text: ' put in' }]
};
const FIXED = Array.from({ length: 6 }, (_, i) =>
	row(
		`fd_${String(i)}`,
		`Fixed deposit ${String(i)} · Northgate`,
		String(3101 + i),
		fixed('9 Apr 2028', 'Sun 9 Apr 2028')
	)
);

const GROUPS: ListGroup[] = [
	{
		id: 'property',
		label: 'Property · 2',
		tone: 'c1',
		total: gbp('540011'),
		bar: { kept: 0.5, up: 0.1, down: 0, rest: 0, rose: gbp('40007') },
		split: [split('illiquid', 2, '540011', 1)],
		rows: [row('home', 'Home, Reading', '430005', home), row('flat', 'Flat, Pune', '110006', home)]
	},
	{
		id: 'pensions',
		label: 'Pensions · 1',
		tone: 'c2',
		total: gbp('86413'),
		split: [split('locked_in', 1, '86413', 1)],
		rows: [row('pension_1', 'Workplace pension', '86413', locked('until 57', 'Opens at 57.'))]
	},
	{
		id: 'deposits',
		label: 'Deposits · 10',
		tone: 'c4',
		total: gbp('31337'),
		noun: { one: 'deposit', many: 'deposits' },
		bar: { kept: 0.3, up: 0.02, down: 0, rest: 0, rose: gbp('911') },
		split: [split('fixed_term', 6, '19553', 0.6), split('locked_in', 4, '11784', 0.4)],
		rest: { label: 'The other 7 deposits', total: gbp('21027') },
		all: { label: 'Show all 10 deposits', href: '/assets/kind/deposits' },
		rows: [
			...FIXED.map((r, i) => (i === 0 ? { ...r, change: rose } : r)),
			row('ppf_1', 'PPF · Lotus Bank', '6172', locked('until Mar 2031', 'Pays on Mon 31 Mar 2031, not before.')),
			row('policy_1', 'Policy, first', '2701', locked('until Dec 2045', 'Pays on Fri 1 Dec 2045, not before.')),
			row('policy_2', 'Policy, second', '1902', locked('until Mar 2041', 'Pays on Fri 1 Mar 2041, not before.')),
			row('policy_3', 'Policy, third', '1009', locked('no date', 'No date is on record, so it counts as locked.'))
		]
	},
	{
		id: 'cash',
		label: 'Cash · 2',
		tone: 'c5',
		total: gbp('21709'),
		split: [split('liquid', 2, '21709', 1)],
		rows: [
			row('cash_1', 'Current account · Northgate', '20605', { nature: 'movable', liquidity: 'liquid' }),
			row('cash_2', 'Savings · Lotus Bank', '1104', {
				nature: 'movable',
				liquidity: 'liquid',
				when: 'matured',
				says: 'It has matured, so it is cash now.'
			})
		]
	}
];
const total = (id: TagTotal['id'], count: number, amount: string): TagTotal => ({ id, count, total: gbp(amount) });

/** Fifteen records: 2 homes, a pension, 10 deposits and 2 accounts. */
export const PAGE = {
	groups: GROUPS,
	tags: [
		total('immovable', 2, '540012'),
		total('movable', 13, '139461'),
		total('liquid', 2, '21710'),
		total('marketable', 0, '0'),
		total('fixed_term', 6, '19554'),
		total('locked_in', 5, '98198'),
		total('illiquid', 2, '540013')
	],
	summary: {
		hero: {
			over: 'What we own · Household',
			aside: '15 records',
			total: gbp('679470'),
			line: 'UK and India, in pounds',
			parts: [
				{ id: 'liquid', label: 'Liquid now', fig: gbp('21711'), note: '2 records' },
				{ id: 'fixed', label: 'Fixed term', fig: gbp('19555'), note: '6 pay out at maturity' },
				{ id: 'locked', label: 'Locked', fig: gbp('638211'), note: '2 homes, 1 pension' }
			]
		} satisfies SummaryHero
	}
};

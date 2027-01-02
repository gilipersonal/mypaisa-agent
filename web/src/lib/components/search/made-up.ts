/** For the tests only (MA-502): a made-up household as the api says it with everything the search can ask for, small enough
 * to know by heart, and as many records as are wanted. */
import type { Isle, Isles, IsleThing } from '#lib/wealth/isles.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { KindId } from '#lib/wealth/records.ts';
import type { LiquidityId } from '#lib/wealth/tags.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { assetsSource } from './assets.ts';
import type { FindSource } from './types.ts';

const pounds = (n: number): Fig => ({ amount: String(n), currency: 'GBP' });
const rupees = (n: number): Fig => ({ amount: String(n), currency: 'INR' });
const MEMBERS = { akash: 'Akash', mashu: 'Mashu', mani: 'Mani' };
type Who = keyof typeof MEMBERS;

interface Made extends Partial<Omit<IsleThing, 'who' | 'what'>> {
	id: string;
	name: string;
	what: AssetWhat;
	worth: number;
	who?: Who[];
	soon: LiquidityId;
	when?: string;
}
function thing({ worth, soon, when, who = ['akash'], ...rest }: Made): IsleThing {
	const own = rest.where === 'IN';
	const whose = who.length > 1 ? 'Joint' : MEMBERS[who[0] ?? 'akash'];
	return {
		short: rest.name,
		href: `/assets/${rest.id}`,
		// what is in India is in rupees, with what that is in pounds beside it
		fig: own ? rupees(worth * 100) : pounds(worth),
		...(own ? { alt: pounds(worth) } : {}),
		part: 1,
		note: `${whose} · ${own ? 'India' : 'UK'}`,
		who,
		where: 'GB',
		tags: { nature: 'movable', liquidity: soon, ...(when === undefined ? {} : { when }) },
		...rest
	};
}

const THINGS: Record<KindId, IsleThing[]> = {
	property: [
		thing({ id: 'home', name: 'Home, Elm Street', what: 'house', worth: 400000, who: ['akash', 'mashu'], soon: 'illiquid' }),
		thing({ id: 'hill', name: 'Flat, Hill View', what: 'flat', worth: 90000, who: ['akash', 'mashu', 'mani'], where: 'IN', soon: 'illiquid' }),
		thing({ id: 'lake', name: 'Flat, Lake View', what: 'flat', worth: 30000, where: 'IN', built: false, handover: '2028', soon: 'illiquid' })
	],
	pensions: [
		thing({ id: 'work', name: 'Workplace pension · Oakwood', held: 'Oakwood', what: 'workplace_pension', worth: 80000, soon: 'locked_in', when: 'until 57' }),
		thing({ id: 'nps', name: 'NPS', what: 'nps', worth: 4000, where: 'IN', soon: 'locked_in', when: 'no date' })
	],
	investments: [
		thing({ id: 'isa', name: 'Stocks and shares', note: 'Akash · ISA', what: 'share', worth: 37000, soon: 'marketable' }),
		thing({ id: 'growth', name: 'Growth fund', what: 'mutual_fund', worth: 9000, who: ['mashu'], where: 'IN', soon: 'marketable' }),
		thing({ id: 'world', name: 'World fund', what: 'oeic', worth: 22000, soon: 'marketable' }),
		thing({ id: 'silver', name: 'Silver bees', what: 'commodity', form: 'silver', worth: 800, where: 'IN', soon: 'marketable' })
	],
	deposits: [
		thing({ id: 'fd1', name: 'Fixed Deposit 5 yrs · Lotus Bank', held: 'Lotus Bank', what: 'fixed_deposit', worth: 11000, who: ['mani'], where: 'IN', pays: '2028-04-09', soon: 'fixed_term' }),
		thing({ id: 'fd2', name: 'Fixed Deposit 1 yr · Lotus Bank', held: 'Lotus Bank', what: 'fixed_deposit', worth: 2000, who: ['mani'], where: 'IN', pays: '2027-03-12', soon: 'fixed_term' }),
		thing({ id: 'saver', name: 'Saver · Northgate', held: 'Northgate', what: 'fixed_saver', worth: 10000, who: ['mashu'], pays: '2027-09-14', soon: 'fixed_term' }),
		thing({ id: 'old', name: 'Old term · Northgate', held: 'Northgate', what: 'fixed_saver', worth: 500, pays: '2026-10-01', soon: 'fixed_term', when: 'matured' }),
		thing({ id: 'ppf', name: 'PPF · Banyan Bank', held: 'Banyan Bank', what: 'ppf', worth: 6000, where: 'IN', pays: '2031-03-31', soon: 'locked_in', when: 'until Mar 2031' })
	],
	cash: [
		thing({ id: 'pot', name: 'Savings · Akash', what: 'cash', worth: 7000, soon: 'liquid' }),
		thing({ id: 'current', name: 'Current account · Harbour', held: 'Harbour', what: 'savings_account', worth: 1500, who: ['mashu'], soon: 'liquid' })
	]
}; // prettier-ignore

const TONES = { property: 'c1', pensions: 'c2', cash: 'c3', investments: 'c4', deposits: 'c5' } as const;
const LABELS = {
	property: 'Property',
	pensions: 'Pensions',
	cash: 'Cash',
	investments: 'Investments',
	deposits: 'Deposits'
};

function isle(id: KindId, things: IsleThing[], types: NonNullable<Isle['types']>, worth: number): Isle {
	return {
		id,
		tone: TONES[id],
		label: LABELS[id],
		count: `${String(things.length)} records`,
		fig: pounds(worth),
		brief: '£1k',
		pct: '20%',
		part: 1,
		changes: [],
		who: [],
		where: [],
		soon: [],
		href: `/assets/kind/${id}`,
		things,
		types
	};
}

const TYPES: Record<KindId, NonNullable<Isle['types']>> = {
	property: [
		{ what: 'house', count: 1, fig: pounds(400000) },
		{ what: 'flat', count: 1, fig: pounds(90000) },
		{ what: 'building', count: 1, fig: pounds(30000) }
	],
	pensions: [
		{ what: 'workplace_pension', count: 1, fig: pounds(80000) },
		{ what: 'nps', count: 1, fig: pounds(4000) }
	],
	investments: [
		{ what: 'share', count: 1, fig: pounds(37000) },
		{ what: 'oeic', count: 1, fig: pounds(22000) },
		{ what: 'mutual_fund', count: 1, fig: pounds(9000) },
		{ what: 'commodity', count: 1, fig: pounds(800) }
	],
	deposits: [
		{ what: 'fixed_deposit', count: 2, fig: pounds(13000) },
		{ what: 'fixed_saver', count: 2, fig: pounds(10500) },
		{ what: 'ppf', count: 1, fig: pounds(6000) }
	],
	cash: [
		{ what: 'cash', count: 1, fig: pounds(7000) },
		{ what: 'savings_account', count: 1, fig: pounds(1500) }
	]
};
const WORTH: Record<KindId, number> = {
	property: 520000,
	pensions: 84000,
	investments: 68800,
	deposits: 29500,
	cash: 8500
};

const whole = (id: string, label: string) => ({
	id, label, fig: pounds(1), pct: '50%', share: 0.5, count: '9 records', kinds: []
}); // prettier-ignore

export const ISLES: Isles = {
	kinds: (['property', 'pensions', 'investments', 'deposits', 'cash'] as const).map((id) =>
		isle(id, THINGS[id], TYPES[id], WORTH[id])
	),
	members: Object.entries(MEMBERS).map(([id, label]) => whole(id, label)),
	places: [whole('GB', 'United Kingdom'), whole('IN', 'India')]
};

export const source = (o: { hidden?: boolean; isles?: Isles } = {}): FindSource =>
	assetsSource({ isles: o.isles ?? ISLES, currency: 'GBP' }, { hidden: o.hidden ?? false, year: 2026 });

/** The same household with its deposits over and over, until there are `n` records. */
export function manyOf(n: number): FindSource {
	const more = n - source().records.length;
	const again = Array.from({ length: more }, (_, i) => {
		const was = THINGS.deposits[i % THINGS.deposits.length];
		return was ? [{ ...was, id: `${was.id}-${String(i)}`, name: `${was.name} ${String(i)}` }] : [];
	}).flat();
	const kinds = ISLES.kinds.map((k) => (k.id === 'deposits' ? { ...k, things: [...k.things, ...again] } : k));
	return source({ isles: { ...ISLES, kinds } });
}

/** What is owed, as the search reads it (MA-502): the loans and the cards of the range, each with the words that find it.
 * No framework. */
import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import { pictured } from '#lib/world/debt-plots.ts';
import { tint } from '../debts/bits/tint.ts';
import { looksOf } from '../debts/isle/look.ts';
import { monthOf, sayMonth, shortName, yearOf } from '../debts/page/months.ts';
import type { RangePage } from '../debts/page/walk.svelte.ts';
import type { DebtLook } from '../debts/parts.ts';
import type { FindFacet, FindPic, FindRecord, FindSource, FindTag, FindType } from './types.ts';
import { ASKS, DEBT_TYPES, ON_ASSETS, placeOf } from './words.ts';

const picOf = (look: DebtLook): FindPic => ({
	what: look.what,
	look: pictured(look),
	paint: tint(look),
	debt: look
});

/** The members by their names: the page's own table of them, or the one a debt that is theirs alone is under. */
function namesOf({ summary, drawn }: RangePage): (id: string) => string {
	const parts = summary.chart?.switches.find((s) => s.id === 'member')?.parts ?? [];
	const alone = drawn.debts.flatMap((d) => (d.owners.length === 1 ? [{ id: d.owners[0], label: d.who }] : []));
	return (id) => [...parts, ...alone].find((p) => p.id === id)?.label ?? id.slice(0, 1).toUpperCase() + id.slice(1);
}

/** Nothing is owed on it: said only where an amount may be, for a hidden one is 0 too. */
const isClear = ({ end, now }: DebtOnPage, hidden: boolean): boolean =>
	end.how === 'clear' || (end.how === 'revolving' && !hidden && !/[1-9]/.test(now.amount));

function endOf({ end }: DebtOnPage): FindRecord['end'] {
	if (end.month === undefined) return undefined;
	const month = monthOf(end.month);
	const verb = end.how === 'payoff' ? 'To be paid off' : 'Ends';
	return {
		year: String(yearOf(month)),
		month: month % 12,
		on: end.month,
		say: `${verb} ${end.label ?? sayMonth(month)}`
	};
}

function tagsOf(debt: DebtOnPage, hidden: boolean): FindTag[] {
	const said: Record<string, FindTag | undefined> = {
		pay: debt.pay && { id: 'pay', words: 'monthly payment', say: 'A payment each month' },
		clear: isClear(debt, hidden) ? { id: 'clear', words: 'paid full clear', say: 'Paid in full' } : undefined,
		open: debt.end.how === 'none' ? { id: 'open', words: 'open', say: 'No end date on record' } : undefined
	};
	return ASKS.flatMap(({ id }) => said[id] ?? []);
}

function stateOf(debt: DebtOnPage, tags: readonly FindTag[]): string {
	const said = tags.find((t) => t.id !== 'pay')?.say;
	return said ?? (debt.end.how === 'revolving' ? 'A card has no end date' : '');
}

function recordOf(debt: DebtOnPage, look: DebtLook, names: (id: string) => string, hidden: boolean): FindRecord {
	const end = endOf(debt);
	const tags = tagsOf(debt, hidden);
	const place = placeOf(debt.where);
	const state = stateOf(debt, tags);
	const facts: FindRecord['facts'] = [
		{ label: 'Whose', text: [debt.who, place.name].filter(Boolean).join(', ') },
		end
			? { label: debt.end.how === 'payoff' ? 'Planned payoff' : 'Ends', text: end.say.split(' ').slice(-2).join(' ') }
			: { label: 'Ends', text: state || 'Not on record' },
		...(debt.pay ? [{ label: 'Each month', fig: debt.pay.fig }] : [])
	];
	return {
		id: debt.id,
		type: look.what,
		name: shortName(debt),
		held: debt.held,
		who: debt.owners.map(names),
		whose: debt.who,
		where: place.name,
		end,
		tags,
		state: end ? '' : state,
		also: [debt.title, debt.by, place.words, debt.beingBuilt ? 'building' : ''].filter(Boolean).join(' '),
		fig: debt.now,
		facts,
		pic: picOf(look)
	};
}

/** In the order of the words of `What`. A type is drawn as its largest, or, while amounts are hidden, as its first by id. */
function typesOf({ drawn }: RangePage, looks: ReadonlyMap<string, DebtLook>, hidden: boolean): FindType[] {
	const debts = hidden ? drawn.debts.toSorted((a, b) => (a.id < b.id ? -1 : 1)) : drawn.debts;
	return (Object.keys(DEBT_TYPES) as DebtPicWhat[]).flatMap((what): FindType[] => {
		const mine = debts.flatMap((d) => looks.get(d.id) ?? []).filter((look) => look.what === what);
		const [first] = mine;
		if (!first) return [];
		const told = drawn.types?.find((t) => t.what === what);
		return [
			{
				...DEBT_TYPES[what],
				id: what,
				count: mine.length,
				...(told?.count === mine.length ? { fig: told.fig } : {}),
				pic: picOf(first)
			}
		];
	});
}

const FACETS: readonly FindFacet[] = [
	{ id: 'type', narrow: true },
	{ id: 'year', title: 'When it ends', narrow: true },
	{ id: 'tag', title: 'What it asks', values: ASKS },
	{ id: 'who', title: 'Whose', narrow: true },
	{ id: 'where', title: 'Where', narrow: true },
	{ id: 'held', title: 'Who holds it' }
];

/** `page` as it is drawn: in its hidden form while amounts are hidden. */
export function debtsSource(page: RangePage, { hidden }: { hidden: boolean }): FindSource {
	const { debts, today } = page.drawn;
	const looks = looksOf(debts);
	const names = namesOf(page);
	return {
		page: 'debts',
		one: 'debt',
		many: 'debts',
		hints: {
			wide: 'Find a debt, a type, a bank, a year',
			phone: 'Find a debt, type, bank or year',
			small: 'Find a debt'
		},
		year: Number(today.slice(0, 4)),
		types: typesOf(page, looks, hidden),
		subs: [],
		records: debts.flatMap((d) => {
			const look = looks.get(d.id);
			return look ? [recordOf(d, look, names, hidden)] : [];
		}),
		facets: FACETS,
		other: ON_ASSETS,
		shows: false
	};
}

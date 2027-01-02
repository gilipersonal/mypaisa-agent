/** What is owed, as the search reads it (MA-502): the loans and the cards of the range, each with the words that find it.
 * No framework. */
import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import { pictured } from '#lib/world/debt-plots.ts';
import { goneBy, recordSays } from '../debts/bits/ends.ts';
import { tint } from '../debts/bits/tint.ts';
import { looksOf } from '../debts/isle/look.ts';
import { endWord, monthOf, monthSaid, sayMonth, shortName, yearOf } from '../debts/page/months.ts';
import type { RangePage } from '../debts/page/walk.svelte.ts';
import type { DebtLook } from '../debts/parts.ts';
import { household } from './people.ts';
import type { FindFacet, FindPic, FindRecord, FindSource, FindTag, FindType } from './types.ts';
import { ASKS, DEBT_TYPES, ON_ASSETS, placeOf } from './words.ts';

const picOf = (look: DebtLook): FindPic => ({
	what: look.what,
	look: pictured(look),
	paint: tint(look),
	debt: look
});

/** The members by their names: the page's own table of them, the one a debt that is theirs alone is under, or the
 * household's. */
function namesOf({ summary, drawn }: RangePage): (id: string) => string {
	const parts = summary.chart?.switches.find((s) => s.id === 'member')?.parts ?? [];
	const alone = drawn.debts.flatMap((d) => (d.owners.length === 1 ? [{ id: d.owners[0], label: d.who }] : []));
	const all = [...parts, ...alone, ...household()];
	return (id) => all.find((p) => p.id === id)?.label ?? id.slice(0, 1).toUpperCase() + id.slice(1);
}

/** Nothing is owed on it, as on a card in credit: said only where an amount may be, for a hidden one is 0 too. */
const isClear = ({ end, now }: DebtOnPage, hidden: boolean): boolean =>
	end.how === 'clear' || (end.how === 'revolving' && !hidden && !(Number(now.amount) > 0));

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** Its end in the page's own words (`endWord`): the month its payments make, or, with none to lead to it, the record's own. */
function endOf({ end }: DebtOnPage): FindRecord['end'] {
	const month = end.month === undefined ? monthSaid(end.recorded) : monthOf(end.month);
	if (month === undefined) return undefined;
	return {
		year: String(yearOf(month)),
		month: month % 12,
		on: end.month ?? `${String(yearOf(month))}-${String((month % 12) + 1).padStart(2, '0')}`,
		say: endWord(end, end.month === undefined ? undefined : (end.label ?? sayMonth(month)))
	};
}
/** The record's own end beside that one, where it says another month. */
function plannedOf({ end }: DebtOnPage): FindRecord['planned'] {
	if (end.month === undefined || end.recorded === undefined) return undefined;
	return {
		words: end.recorded,
		say: goneBy(end) ? `Planned for ${end.recorded}` : capital(recordSays(end) ?? '')
	};
}

function tagsOf(debt: DebtOnPage, hidden: boolean): FindTag[] {
	const undated = debt.end.how === 'none' && debt.end.recorded === undefined;
	const said: Record<string, Omit<FindTag, 'id' | 'words'> | undefined> = {
		pay: debt.pay && { say: 'A payment each month' },
		clear: isClear(debt, hidden) ? { say: 'Nothing owed', weak: 'owed' } : undefined,
		open: undated ? { say: 'No end date on record' } : undefined
	};
	return ASKS.flatMap(({ id, words }) => (said[id] ? [{ id, words, ...said[id] }] : []));
}

function stateOf(debt: DebtOnPage, tags: readonly FindTag[]): string {
	const said = tags.find((t) => t.id !== 'pay')?.say;
	return said ?? (debt.end.how === 'revolving' ? 'A card has no end date' : '');
}

/** When it ends, as the card of the one in front has it (`FrontBody`). */
function endFact({ end }: DebtOnPage, state: string, clear: boolean): FindRecord['facts'][number] {
	if (clear) return { label: 'Today', text: state };
	const label = end.how === 'payoff' && !goneBy(end) ? 'Planned payoff' : 'Ends';
	if (end.month === undefined)
		return { label, text: end.recorded ? `${end.recorded}, its end date on record` : state || 'Not on record' };
	const on = end.label ?? sayMonth(monthOf(end.month));
	const too = goneBy(end) ? `taken as cleared; planned for ${end.recorded ?? ''}` : recordSays(end);
	return { label, text: too ? `${on}, ${too}` : on };
}

function recordOf(debt: DebtOnPage, look: DebtLook, names: (id: string) => string, hidden: boolean): FindRecord {
	const end = endOf(debt);
	const tags = tagsOf(debt, hidden);
	const place = placeOf(debt.where);
	const state = stateOf(debt, tags);
	const facts: FindRecord['facts'] = [
		{ label: 'Whose', text: [debt.who, place.name].filter(Boolean).join(', ') },
		endFact(debt, state, isClear(debt, hidden)),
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
		planned: plannedOf(debt),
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
	// how much of a loan is repaid is in the page's rows, in their hidden form too
	const looks = looksOf(debts, hidden ? undefined : page.groups.flatMap((g) => g.rows));
	const names = namesOf(page);
	return {
		page: 'debts',
		hidden,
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
		other: ON_ASSETS
	};
}

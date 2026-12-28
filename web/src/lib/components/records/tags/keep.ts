/** Keeping the page to a word (MA-491, option 2a, picked 27 Dec 2026): which of the records already sent carry it, how
 * many they are and what they come to. A count is a count of records; every amount is the api's own (a word's total, a
 * kind's split, the dark card's three), and none is added to another. No framework, no Intl. */
import type { Fig } from '#lib/wealth/overview.ts';
import type { ListGroup, ListRow, Stat } from '#lib/wealth/records.ts';
import { LIQUIDITIES, TAG_WORDS, type LiquidityId, type TagId, type TagTotal } from '#lib/wealth/tags.ts';
import { kindCount, kindName } from '../kinds.ts';

/** What a page is kept to: a word, or two of the dark card's totals, each the sum of two words. */
export type Choice = TagId | 'now' | 'locked';

const TWO: Readonly<Record<'now' | 'locked', { of: readonly LiquidityId[]; word: string; means: string }>> = {
	now: { of: ['liquid', 'marketable'], word: 'Liquid now', means: 'Cash today, or cash in a few days by a sale.' },
	locked: { of: ['locked_in', 'illiquid'], word: 'Locked', means: 'Not before a date or an age, or only by a sale.' }
};
/** The dark card's three figures, by their ids, and what a press on each keeps the page to. */
const TOTALS: Readonly<Record<string, Choice>> = { liquid: 'now', fixed: 'fixed_term', locked: 'locked' };

const isTwo = (choice: Choice): choice is 'now' | 'locked' => choice === 'now' || choice === 'locked';

export const isLiquid = (id: TagId): boolean => id === 'liquid' || id === 'marketable';

export const totalOf = (part: Stat): Choice | undefined => TOTALS[part.id];

export const wordsOf = (choice: Choice): readonly TagId[] => (isTwo(choice) ? TWO[choice].of : [choice]);

export const nameOf = (choice: Choice): string => (isTwo(choice) ? TWO[choice].word : TAG_WORDS[choice].word);

export const meaningOf = (choice: Choice): string => (isTwo(choice) ? TWO[choice].means : TAG_WORDS[choice].means);

/** The total of the dark card a word counts in, when it is only a part of it. */
export function partOf(choice: Choice): 'now' | 'locked' | undefined {
	if (isTwo(choice)) return undefined;
	return (['now', 'locked'] as const).find((two) => wordsOf(two).includes(choice));
}

export function holds(row: ListRow, choice: Choice): boolean {
	if (!row.tags) return false;
	const words = wordsOf(choice);
	return words.includes(row.tags.nature) || words.includes(row.tags.liquidity);
}

export function countOf(choice: Choice, totals: readonly TagTotal[]): number {
	const words = wordsOf(choice);
	return totals.reduce((n, t) => (words.includes(t.id) ? n + t.count : n), 0);
}

/** What the records with it come to: the dark card's own figure where it has one for it, since the two stand on one page
 * and the api rounds each by itself, or the word's total. */
export function figOf(choice: Choice, totals: readonly TagTotal[], parts: readonly Stat[]): Fig | undefined {
	return parts.find((p) => totalOf(p) === choice)?.fig ?? totals.find((t) => t.id === choice)?.total;
}

/** A kind's records that carry the word. */
export interface Kept {
	rows: readonly ListRow[];
	/** All of the kind carries it: the kind is drawn as it is. */
	whole: boolean;
	/** What they come to: the kind's total, or its split's own figure for each word that is there. */
	figs: readonly Fig[];
	/** What the kind rose and fell by is all theirs. */
	moved: boolean;
}

export function keptIn(group: ListGroup, choice: Choice): Kept {
	const rows = group.rows.filter((r) => holds(r, choice));
	if (rows.length === group.rows.length) return { rows, whole: true, figs: [group.total], moved: true };
	const words = wordsOf(choice);
	const changed = group.rows.filter((r) => r.change ?? r.gain);
	return {
		rows,
		whole: false,
		figs: (group.split ?? []).filter((p) => words.includes(p.id)).map((p) => p.fig),
		moved: changed.length > 0 && changed.every((r) => rows.includes(r))
	};
}

/** Whether the word kept to is why the kind an address names is not in the list: the word then gives way to it, so a
 * link beside the list always finds its kind. */
export const hides = (choice: Choice | undefined, groups: readonly Pick<ListGroup, 'id'>[], asked?: string): boolean =>
	choice !== undefined && asked !== undefined && !groups.some((g) => g.id === asked);

/** The smallest household's kinds, whose list has no lines to press, with the records that carry the word: a kind with
 * none is left out, and one that carries two words in part is listed under each, since each has its own figure. */
export function keptGroups(groups: readonly ListGroup[], choice: Choice): ListGroup[] {
	return groups.flatMap((g) => {
		const kept = keptIn(g, choice);
		if (kept.whole) return [g];
		return (g.split ?? [])
			.filter((p) => wordsOf(choice).includes(p.id))
			.map((p) => {
				const rows = kept.rows.filter((r) => r.tags?.liquidity === p.id);
				const label = `${kindName(g)} · ${TAG_WORDS[p.id].word} · ${String(rows.length)} of ${String(kindCount(g))}`;
				const { id, tone, name, noun } = g;
				return {
					id: `${id}-${p.id}`,
					label,
					tone,
					total: p.fig,
					rows,
					...(name ? { name } : {}),
					...(noun ? { noun } : {})
				};
			});
	});
}

/** The key's three rows: the question it answers, or the side of it. */
export const KEY: readonly { id: string; label: string; words: readonly TagId[] }[] = [
	{ id: 'nat', label: 'Can it be moved?', words: ['immovable', 'movable'] },
	{ id: 'now', label: 'Liquid now', words: LIQUIDITIES.filter(isLiquid) },
	{ id: 'non', label: 'Non-liquid', words: LIQUIDITIES.filter((w) => !isLiquid(w)) }
];

export const recordsText = (n: number): string => `${String(n)} ${n === 1 ? 'record' : 'records'}`;

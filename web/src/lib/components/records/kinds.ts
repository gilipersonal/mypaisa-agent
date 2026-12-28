/** The kinds of Assets and Debts (MA-381, board Web v5 · Lists 1a): the orders a kind's rows take in its
 * full list, and its words. The rows come largest first from the data; an order only reorders them, and works out no
 * figure. */
import type { ListGroup, ListRow } from '#lib/wealth/records.ts';
import { TAG_WORDS } from '#lib/wealth/tags.ts';

export type RowOrder = 'largest' | 'soonest' | 'name';

export const ORDER_TITLE: Readonly<Record<RowOrder, string>> = {
	largest: 'Largest first',
	soonest: 'Matures soonest',
	name: 'By name'
};

/** The orders a kind's rows can take: "Matures soonest" only when its rows carry the day they mature. */
export function ordersFor(rows: readonly ListRow[]): RowOrder[] {
	return rows.some((r) => r.when !== undefined) ? ['largest', 'soonest', 'name'] : ['largest', 'name'];
}

/** The rows in an order. Largest first is the data's own order; Matures soonest puts the undated last, keeping theirs;
 * By name is A to Z. */
export function inOrder(rows: readonly ListRow[], order: RowOrder): ListRow[] {
	if (order === 'soonest') {
		return rows
			.map((r, i) => ({ r, i }))
			.sort((a, b) => {
				if (a.r.when === b.r.when) return a.i - b.i;
				if (a.r.when === undefined) return 1;
				if (b.r.when === undefined) return -1;
				return a.r.when < b.r.when ? -1 : 1;
			})
			.map((x) => x.r);
	}
	if (order === 'name') return [...rows].sort((a, b) => a.name.localeCompare(b.name, 'en-GB'));
	return [...rows];
}

/** What a search reads of a row: its name and the line under it, its tags' words with it (MA-491). */
export function rowText(row: ListRow): string {
	const { name, note, tags } = row;
	if (!tags) return `${name} ${note}`;
	return `${name} ${note} ${TAG_WORDS[tags.liquidity].word} ${tags.when ?? ''} ${TAG_WORDS[tags.nature].word}`;
}

/** The kind's name alone ("Deposits"), from its own field or its label ("Deposits · 34"). */
export function kindName(group: ListGroup): string {
	return group.name ?? group.label.split(' · ')[0] ?? group.label;
}

/** What one and many of the kind are called, or "record" and "records". */
export function kindNoun(group: ListGroup): { one: string; many: string } {
	return group.noun ?? { one: 'record', many: 'records' };
}

/** How many it holds. */
export function kindCount(group: ListGroup): number {
	return group.count ?? group.rows.length;
}

/** The kinds with an address of their own, which opens the kind's list over the page: Home's five on Assets, loans and cards on Debts. */
export const ASSET_KINDS = ['property', 'pensions', 'investments', 'deposits', 'cash'] as const;
export const DEBT_KINDS = ['loans', 'cards'] as const;

export function isAssetKind(kind: string): kind is (typeof ASSET_KINDS)[number] {
	return (ASSET_KINDS as readonly string[]).includes(kind);
}

export function isDebtKind(kind: string): kind is (typeof DEBT_KINDS)[number] {
	return (DEBT_KINDS as readonly string[]).includes(kind);
}

/** The kinds of Assets and Debts (MA-381, board Web v5 · Lists 1a): the orders a kind's rows take in its
 * full list, and its words. The rows come largest first from the data; an order only reorders them, and works out no
 * figure. */
import { keptCount } from '#lib/components/lists/paging.ts';
import type { GroupRest, ListGroup, ListRow } from '#lib/wealth/records.ts';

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

/** What a search reads of a row: its name and the line under it. */
export function rowText(row: ListRow): string {
	return `${row.name} ${row.note}`;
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

/** The line for the rows of a kind left off the page (MA-217 S14, MA-465): the group's own, or, while the chosen record
 * sits past the first rows and is shown after them, the line that row's document says is then left. The door works out no
 * figure. */
export function restOf(group: ListGroup, chosen: string | undefined): GroupRest | undefined {
	const at = chosen === undefined ? -1 : group.rows.findIndex((r) => r.id === chosen);
	return at >= keptCount(group.rows.length) ? group.rows[at]?.restIf : group.rest;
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

/** The group a record sits in, to open it while that record is open beside the list. */
export function groupOf(groups: readonly ListGroup[], id: string | undefined): string | undefined {
	if (id === undefined) return undefined;
	return groups.find((g) => g.rows.some((r) => r.id === id))?.id;
}

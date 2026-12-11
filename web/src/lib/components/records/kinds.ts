/** The kinds of Assets and Debts (MA-381, board Web v5 · Lists 1a): the orders a kind's rows take, and the words of a
 * kind's page of its own. The rows come largest first from the data; an order only reorders them, and works out no
 * figure. */
import { shownCount } from '#lib/components/lists/paging.ts';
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

/** A kind's name from its address alone ("deposits" is "Deposits"), shown at once while its page is read (MA-390 1c,
 * t4: what the app already knows is never a placeholder). */
export function kindTitle(kind: string): string {
	return kind.charAt(0).toUpperCase() + kind.slice(1);
}

/** What one and many of the kind are called, or "record" and "records". */
export function kindNoun(group: ListGroup): { one: string; many: string } {
	return group.noun ?? { one: 'record', many: 'records' };
}

/** How many it holds. */
export function kindCount(group: ListGroup): number {
	return group.count ?? group.rows.length;
}

/** Under a kind page's title: "34 deposits · grouped by when they mature". Never "Illustrative figures" (MA-217
 * Q3). */
export function kindHead(group: ListGroup, grouped: boolean, order: RowOrder): string {
	const n = kindCount(group);
	const noun = kindNoun(group);
	const how = grouped ? 'grouped by when they mature' : ORDER_TITLE[order].toLowerCase();
	return `${String(n)} ${n === 1 ? noun.one : noun.many} · ${how}`;
}

/** An opened kind's rest line at a width (MA-381; MA-217 S14): the group's own, or, while the chosen record sits past
 * the first rows and is shown above the fold, the line that row's document says its group then leaves (absent when
 * nothing is left). The door works out no figure. */
export function restOf(group: ListGroup, narrow: boolean, chosen: string | undefined): GroupRest | undefined {
	const width = narrow ? 'narrow' : 'wide';
	const pick = chosen === undefined ? undefined : group.rows.slice(shownCount(narrow)).find((r) => r.id === chosen);
	return pick ? pick.restIf?.[width] : group.rest?.[width];
}

/** The kinds a page of its own can be for: Home's five on Assets, loans and cards on Debts. */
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

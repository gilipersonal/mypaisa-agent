/** Long lists read at a glance (MA-381, board Web v5 · Lists 1a): the one rule any list page keeps. A list opens on its
 * groups; an opened group shows its first rows in the page's own flow (8, or 5 under 600 px), then one line for the
 * rest and "Show all", a page of its own that adds the next 20 in the page on request. Never a box with its own
 * scrollbar, never a list that runs on. These are the counts and the plain words of that rule; they work out no
 * amount, which the data brings. Shared by every list page: Assets and Debts, Budget, Audit, Activity, Files. */

/** An opened group's rows before its rest line, by the page's width. */
export const SHOW_WIDE = 8;
export const SHOW_NARROW = 5;
/** The page width, in CSS pixels, under which a group shows its narrow count. */
export const NARROW_UNDER = 600;
/** How many rows a page of its own adds each time it is asked for more. */
export const PAGE_STEP = 20;

/** How many rows an opened group shows at a width. */
export function shownCount(narrow: boolean): number {
	return narrow ? SHOW_NARROW : SHOW_WIDE;
}

/** An opened group's rows as shown: its first `count`, and the chosen row too when it sits past them, so the record
 * open beside the list is always marked in it. */
export function firstRows<T extends { id: string }>(rows: readonly T[], count: number, chosen?: string): T[] {
	const first = rows.slice(0, count);
	const pick = chosen === undefined ? undefined : rows.slice(count).find((r) => r.id === chosen);
	return pick ? [...first, pick] : first;
}

/** The words of a search, lower case, with no empty ones. */
export function searchWords(query: string): string[] {
	return query
		.toLowerCase()
		.split(/\s+/)
		.filter((w) => w.length > 0);
}

/** The rows whose text holds every word of the query, in any case; an empty query keeps them all. */
export function matching<T>(rows: readonly T[], query: string, text: (row: T) => string): T[] {
	const words = searchWords(query);
	if (words.length === 0) return [...rows];
	return rows.filter((r) => {
		const t = text(r).toLowerCase();
		return words.every((w) => t.includes(w));
	});
}

/** The next step's words: "Show the next 20", or "Show the last 6" when fewer are left. */
export function nextLabel(left: number, step = PAGE_STEP): string {
	return left > step ? `Show the next ${String(step)}` : `Show the last ${String(left)}`;
}

/** The line under it: "26 more deposits · they join this page". */
export function nextNote(left: number, noun: { one: string; many: string }): string {
	return `${String(left)} more ${left === 1 ? noun.one : noun.many} · they join this page`;
}

/** How many rows a page of its own shows after `asked` more steps. */
export function pageCount(asked: number, total: number, step = PAGE_STEP): number {
	return Math.min(total, step * (asked + 1));
}

/** Rows laid out under their groups, in the groups' order, keeping each row's order within its group; a row whose
 * group is unknown goes under none, last. */
export function underGroups<T, G extends { id: string }>(
	rows: readonly T[],
	groups: readonly G[],
	groupOf: (row: T) => string | undefined
): { group: G | undefined; rows: T[] }[] {
	const out: { group: G | undefined; rows: T[] }[] = groups.map((group) => ({ group, rows: [] }));
	const none: T[] = [];
	for (const row of rows) {
		const id = groupOf(row);
		const at = out.find((o) => o.group?.id === id);
		if (at) at.rows.push(row);
		else none.push(row);
	}
	const filled = out.filter((o) => o.rows.length > 0);
	return none.length > 0 ? [...filled, { group: undefined, rows: none }] : filled;
}

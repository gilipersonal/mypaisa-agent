/** Long lists read at a glance (MA-381, board Web v5 · Lists 1a): the one rule any list page keeps. A list opens on its
 * groups; an opened group shows its first rows in the page's own flow, then one line for the rest. Never a list that runs
 * on. On Assets, Debts and a record (MA-465, the pick 1a) five rows or fewer stay whole; a longer list shows its first
 * three and "Show all", which opens it over the page and adds a dozen rows at a time as the reader scrolls. Since MA-504
 * Home's loans, largest and payouts each open whole in a sheet over the page; only MA-477's page, drawn where Home's
 * picture cannot be fetched, keeps the rule for its loans. Budget still shows 8, or 5 under 600 px (MA-381). These are
 * the counts of that rule; they work out no amount, which the data brings. */

/** A list of this many rows or fewer stays whole, with no button. */
export const WHOLE_ROWS = 5;
/** What a longer one shows on the page. */
export const FIRST_ROWS = 3;
/** How many rows join a list over the page each time the reader nears its end. */
export const SCROLL_STEP = 12;

/** How many of a list's rows stay on the page. */
export function keptCount(total: number): number {
	return total > WHOLE_ROWS ? FIRST_ROWS : total;
}

/** A list over the page: rows under a heading ("December 2026", "Akash"), or one group with none. */
export interface LongGroup<T> {
	id: string;
	label?: string | undefined;
	/** The jump's words, when the heading's are long. */
	short?: string | undefined;
	rows: readonly T[];
}

/** Rows under the headings they carry, in their own order; one group with no heading when any row has none. */
export function headed<T>(rows: readonly T[], under: (row: T) => string | undefined): LongGroup<T>[] {
	const out: { id: string; label: string; rows: T[] }[] = [];
	for (const row of rows) {
		const label = under(row);
		if (label === undefined) return [{ id: 'all', rows }];
		const at = out.find((g) => g.label === label);
		if (at) at.rows.push(row);
		else out.push({ id: label, label, rows: [row] });
	}
	return out;
}

/** The first `count` rows of the groups together; a group none of whose rows are reached yet is left out. */
export function upTo<T>(groups: readonly LongGroup<T>[], count: number): LongGroup<T>[] {
	const out: LongGroup<T>[] = [];
	let left = count;
	for (const g of groups) {
		if (left <= 0) break;
		if (g.rows.length === 0) continue;
		out.push({ ...g, rows: g.rows.slice(0, left) });
		left -= g.rows.length;
	}
	return out;
}

/** What `upTo` leaves: the rows after the first `count`, under the same headings. */
export function after<T>(groups: readonly LongGroup<T>[], count: number): LongGroup<T>[] {
	const out: LongGroup<T>[] = [];
	let left = count;
	for (const g of groups) {
		if (left < g.rows.length) out.push({ ...g, rows: g.rows.slice(left) });
		left = Math.max(0, left - g.rows.length);
	}
	return out;
}

/** How many rows must be drawn for a jump to a group to bring its heading to the top: all of it, and a step after. */
export function reaching(groups: readonly LongGroup<unknown>[], id: string): number {
	const at = groups.findIndex((g) => g.id === id);
	return groups.slice(0, at + 1).reduce((n, g) => n + g.rows.length, 0) + SCROLL_STEP;
}

/** Under the list: "12 of 34, more as you scroll", then "All 34". */
export function footOf(shown: number, total: number): string {
	return shown < total ? `${String(shown)} of ${String(total)}, more as you scroll` : `All ${String(total)}`;
}

/** Budget's rows before its rest line, by the page's width (MA-381). */
export const SHOW_WIDE = 8;
export const SHOW_NARROW = 5;
/** The page width, in CSS pixels, under which a group shows its narrow count. */
export const NARROW_UNDER = 600;
/** How many rows an opened group shows at a width. */
export function shownCount(narrow: boolean): number {
	return narrow ? SHOW_NARROW : SHOW_WIDE;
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

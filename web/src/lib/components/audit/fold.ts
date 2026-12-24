/** How a long list folds (MA-381, option a; Web v5 · Lists 1a board 6): a list in time opens on today, and every day
 * before it is one line saying how many entries and by whom until it is opened; a statement's rows are one run, opened
 * on request; an opened group shows at most eight rows (five on a phone), then the rest as one line and "Show all". No
 * list scrolls inside a box of its own: the page scrolls. Audit, Activity, Files, Plans and the Admin center fold this
 * way. Plain functions, tested without a page. */
import type { DayGroup, FileItem, RowItem } from '#lib/api/audit.ts';

/** An opened group shows this many rows, then the rest as one line. */
export const OPEN_ROWS = 8;
/** On a phone (a page under 600 px) it shows five. */
export const OPEN_ROWS_PHONE = 5;
export const PHONE_BELOW = 600;
/** With this many or fewer there is nothing to fold: the list shows them all (board 7, the smallest household). */
export const FOLD_OVER = 12;

/** How many rows an opened group shows on a page this wide. */
export function capOf(pageWidth: number): number {
	return pageWidth < PHONE_BELOW ? OPEN_ROWS_PHONE : OPEN_ROWS;
}

/** One line of an opened day: a row, or a run of rows one file wrote, folded as one. */
export type Piece<T> = { kind: 'row'; item: T } | { kind: 'run'; id: string; title: string; items: readonly T[] };

/** A day's rows as the list draws them: the rows of one run together, as one piece where the first of them stood. A run
 * of one row is a row. */
export function piecesOf<T>(
	items: readonly T[],
	runOf: (item: T) => { id: string; title: string } | undefined
): Piece<T>[] {
	const pieces: Piece<T>[] = [];
	const runs = new Map<string, { kind: 'run'; id: string; title: string; items: T[] }>();
	for (const item of items) {
		const run = runOf(item);
		if (!run || items.filter((i) => runOf(i)?.id === run.id).length < 2) {
			pieces.push({ kind: 'row', item });
			continue;
		}
		const seen = runs.get(run.id);
		if (seen) {
			seen.items.push(item);
			continue;
		}
		const piece = { kind: 'run' as const, id: run.id, title: run.title, items: [item] };
		runs.set(run.id, piece);
		pieces.push(piece);
	}
	return pieces;
}

/** The first `cap` of a group, and how many more there are; all of them once the member asked for all. */
export function capped<T>(all: readonly T[], cap: number, showAll: boolean): { shown: readonly T[]; rest: number } {
	if (showAll || all.length <= cap) return { shown: all, rest: 0 };
	return { shown: all.slice(0, cap), rest: all.length - cap };
}

/** "Akash 2 · Mashu 1 · the schedule 3": who wrote a day's rows, the members in the order they first appear, then the
 * schedule, which is never a member. */
export function tally(names: readonly string[], last = 'the schedule'): string {
	const counts = new Map<string, number>();
	for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
	const order = [...counts.keys()].sort((a, b) => Number(a === last) - Number(b === last));
	return order.map((n) => `${n} ${String(counts.get(n) ?? 0)}`).join(' · ');
}

/** The first letter up, for a line that starts with "the schedule". */
export function capitalised(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Who a row names in a day's line: a member by name, the schedule as "the schedule". */
export function whoOf(row: Pick<RowItem, 'who' | 'how'>): string {
	return row.how === 'schedule' ? 'the schedule' : row.who;
}

/** A folded day's one line in Audit: who wrote its rows, and each statement read as one run:
 * "Akash 3 · 2 from CAS-Oct-2026.pdf". */
export function changesLine(day: DayGroup<RowItem>): string {
	const runs = piecesOf(day.items, (r) => r.run).flatMap((p) =>
		p.kind === 'run' ? [`${String(p.items.length)} from ${p.title}`] : []
	);
	return capitalised([tally(day.items.map(whoOf)), ...runs].join(' · '));
}

/** A folded day's one line in Files: the files it holds, "CAS-Oct-2026.pdf and 2 more". */
export function filesLine(day: DayGroup<FileItem>): string {
	return namesLine(day.items.map((f) => f.name));
}

/** "Signed in · and 2 more": the first thing a folded group holds, and how many more. */
export function namesLine(names: readonly string[]): string {
	const [first = '', ...more] = names;
	return more.length ? `${first} and ${String(more.length)} more` : first;
}

/** Whether a group is open: the member's own choice once made; until then, open when it is today's or holds a row to be
 * seen at once, as the security log's new lines are. */
export function isOpen(chosen: boolean | undefined, today: boolean, holds: boolean): boolean {
	return chosen ?? (today || holds);
}

/** The groups of a list, in the order their first item comes: a plan's start year, an alert's day. */
export function groupsOf<T>(items: readonly T[], keyOf: (item: T) => string): { key: string; items: T[] }[] {
	const groups: { key: string; items: T[] }[] = [];
	for (const item of items) {
		const key = keyOf(item);
		const group = groups.find((g) => g.key === key);
		if (group) group.items.push(item);
		else groups.push({ key, items: [item] });
	}
	return groups;
}

/** An alert stays open while it is the newest or asks something of the admin; every other one is one line until it is
 * opened (the Admin center's Alerts: what needs a look first, the rest folded). */
export function alertOpen(index: number, asks: boolean): boolean {
	return index === 0 || asks;
}

/** "3 more · 24 rows in all": the line under an opened group that holds more than it shows (a folded run is one). */
export function moreWords(rest: number, total: string): string {
	return `${String(rest)} more · ${total} in all`;
}

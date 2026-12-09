/** What the What changed card (MA-40; board Web v4 · What changed this week, d1) works out at the door from Audit's own
 * list of the last seven days, kept apart from its markup so a test reads it: which rows are changes (a file kept folds
 * into its change; a file opened changes nothing, so it is counted, not listed), the head's count and who made them,
 * the fold over six, where a row opens, the foot's count of what Audit holds, and Technical. It works out no figure. */
import type { ChangeList, DayGroup, RowItem } from '#lib/api/audit.ts';
import type { CardAction } from '#lib/chat/transport.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { HOW } from '#lib/components/audit/view.ts';

/** Over six changes the list folds to the four newest, then "Show the other N · <days>" (d1, a longer week). */
export const FOLD_OVER = 6;
export const FOLDED = 4;

/** A day of changes, under Audit's own heading: "Today · Mon 26 Oct", "Yesterday · Sun 25 Oct", "Sat 24 Oct". */
export interface WeekDay {
	label: string;
	/** The heading's date alone: "Sun 25 Oct". */
	date: string;
	/** "2 changes". */
	count: string;
	rows: readonly RowItem[];
}

export interface Week {
	/** Every change, newest first. */
	changes: readonly RowItem[];
	days: readonly WeekDay[];
	/** The rows a file was kept in: each folds into the change it fed. */
	kept: readonly RowItem[];
	/** Files opened: counted, never listed. */
	openings: number;
	/** Every row in the seven days the member may see. */
	total: number;
	/** "6 changes in the household’s records". */
	head: string;
	/** "Thu 26 Nov to Wed 2 Dec · 4 by you · 1 by Mashu · 1 by the schedule". */
	sub: string;
	/** What a screen reader hears: the head and the sub as one sentence. */
	plain: string;
	/** "Tue 20 to Mon 26 Oct". */
	span: string;
	/** "9 rows there: these 6 changes, the statement’s file kept and 2 file openings". */
	foot: string;
	/** "From the audit log, rows #1838 to #1846". */
	source: string;
	tech: readonly { label: string; value: string }[];
}

/** A file's own row (kept or opened) names its file as `file:<id>`. */
const isFileRow = (r: Pick<RowItem, 'record'>): boolean => r.record?.startsWith('file:') === true;

/** A change to the records: not a file opened, and not a file's own row. */
export function isChange(r: Pick<RowItem, 'opening' | 'record'>): boolean {
	return !r.opening && !isFileRow(r);
}

/** "3 changes", "1 change". */
export function counted(n: number, one: string, many = `${one}s`): string {
	return `${String(n)} ${n === 1 ? one : many}`;
}

/** "A", "A and B", "A, B and C". */
export function andList(items: readonly string[]): string {
	if (items.length <= 1) return items[0] ?? '';
	return `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`;
}

/** "Tue 20 to Mon 26 Oct"; with the first month too when the two differ: "Thu 26 Nov to Wed 2 Dec". */
export function spanLabel(from: string, to: string): string {
	if (from === to) return dayLabel(to);
	const year = from.slice(0, 4) !== to.slice(0, 4);
	const first = dayLabel(from, year);
	return `${from.slice(0, 7) === to.slice(0, 7) ? first.replace(/ \S+$/, '') : first} to ${dayLabel(to, year)}`;
}

/** A day heading's date alone: "Today · Mon 26 Oct" is "Mon 26 Oct". */
export function dateOf(label: string): string {
	return label.replace(/^(?:Today|Yesterday) · /, '');
}

/** Who a row names: "You" for the member reading it, the schedule's rows as MyPaisa's, as Audit draws them. */
export function whoWords(r: Pick<RowItem, 'who' | 'mine'>): string {
	return r.mine ? 'You' : r.who;
}

/** How it came to be: Audit's words, or the file a statement's rows were read from: "from CAS-Oct-2026.pdf". */
export function howWords(r: Pick<RowItem, 'how' | 'run'>): string {
	return r.how === 'file' && r.run ? `from ${r.run.title}` : HOW[r.how].words;
}

/** "4 by you · 1 by Mashu · 1 by the schedule": you first, then the members as they first come, the schedule last. */
export function whoLine(rows: readonly RowItem[]): string {
	const name = (r: RowItem) => (r.mine ? 'you' : r.how === 'schedule' ? 'the schedule' : r.who);
	const counts = new Map<string, number>();
	for (const r of rows) counts.set(name(r), (counts.get(name(r)) ?? 0) + 1);
	const rank = (n: string) => (n === 'you' ? 0 : n === 'the schedule' ? 2 : 1);
	return [...counts.keys()]
		.sort((a, b) => rank(a) - rank(b))
		.map((n) => `${String(counts.get(n) ?? 0)} by ${n}`)
		.join(' · ');
}

function rowsWord(ids: readonly number[]): string {
	const lo = Math.min(...ids);
	const hi = Math.max(...ids);
	return lo === hi ? `row #${String(lo)}` : `rows #${String(lo)} to #${String(hi)}`;
}

/** The week as the card draws it, from Audit's list of the last seven days. */
export function weekOf(list: ChangeList, admin: boolean): Week {
	const items = list.days.flatMap((d) => d.items);
	const days: WeekDay[] = list.days.flatMap((d: DayGroup<RowItem>) => {
		const rows = d.items.filter(isChange);
		return rows.length ? [{ label: d.label, date: dateOf(d.label), count: counted(rows.length, 'change'), rows }] : [];
	});
	const changes = days.flatMap((d) => d.rows);
	const kept = items.filter((r) => !r.opening && isFileRow(r));
	const openings = items.filter((r) => r.opening).length;
	const span = spanLabel(list.menus.from, list.menus.to);
	const n = changes.length;
	const whose = admin ? 'in the household’s records' : 'to your records and the household’s';
	const head =
		n === 0
			? `Nothing changed ${admin ? 'in the household’s records' : 'in your records or the household’s'}`
			: `${counted(n, 'change')} ${whose}`;
	const who = n === 0 ? 'no record added, corrected or deleted, and no check-in answered' : whoLine(changes);
	const ids = items.map((r) => r.id);
	const keptWords =
		kept.length === 1 && kept[0]?.run ? 'the statement’s file kept' : counted(kept.length, 'file kept', 'files kept');
	const parts = [
		...(n ? [n === 1 ? 'this change' : `these ${counted(n, 'change')}`] : []),
		...(kept.length ? [keptWords] : []),
		...(openings ? [counted(openings, 'file opening')] : [])
	];
	const tech = [
		{ label: 'Read by', value: 'get_audit(range: last_7_days)' },
		{ label: 'Range', value: list.asOf ? `${span}, to ${list.asOf}` : span },
		{
			label: 'Rows',
			value: ids.length ? `${rowsWord(ids).replace(/^rows? /, '')} · ${counted(ids.length, 'row')}` : 'none'
		},
		{ label: 'Listed', value: `${counted(n, 'change')} from ${counted(n + kept.length, 'row')}` },
		...(openings ? [{ label: 'Not listed', value: `${counted(openings, 'file opening')}, which change nothing` }] : []),
		{
			label: 'Who sees',
			value: admin ? 'every row (an admin)' : 'the rows for your records and the household’s (a member)'
		},
		...(list.chain
			? [
					{
						label: 'Chain',
						value: list.chain.ok ? `intact at the last check, ${list.chain.on}` : `failed the check of ${list.chain.on}`
					}
				]
			: [])
	];
	return {
		changes,
		days,
		kept,
		openings,
		total: items.length,
		head,
		sub: `${span} · ${who}`,
		plain: n === 0 ? `${head}, ${span}: ${who}.` : `${head}, ${span}: ${who.replaceAll(' · ', ', ')}.`,
		span,
		foot: ids.length ? `${counted(ids.length, 'row')} there: ${andList(parts)}` : '',
		source: ids.length
			? n
				? `From the audit log, ${rowsWord(ids)}`
				: `From the audit log, ${rowsWord(ids)} · none of them a change`
			: 'From the audit log · no rows in these 7 days',
		tech
	};
}

/** Whether the list folds: over six changes. */
export function folds(week: Pick<Week, 'changes'>): boolean {
	return week.changes.length > FOLD_OVER;
}

/** The days as shown: every change once the fold is opened, or the four newest while it is folded. */
export function daysShown(week: Pick<Week, 'changes' | 'days'>, open: boolean): WeekDay[] {
	if (open || !folds(week)) return [...week.days];
	const shown = new Set(week.changes.slice(0, FOLDED).map((r) => r.id));
	return week.days.flatMap((d) => {
		const rows = d.rows.filter((r) => shown.has(r.id));
		return rows.length ? [{ ...d, rows }] : [];
	});
}

/** "Show the other 3 · Sat 24 Oct and Tue 20 Oct", or "Show fewer" once open; none when nothing folds. */
export function foldLabel(week: Pick<Week, 'changes' | 'days'>, open: boolean): string | undefined {
	if (!folds(week)) return undefined;
	if (open) return 'Show fewer';
	const hidden = new Set(week.changes.slice(FOLDED).map((r) => r.id));
	const dates = week.days.filter((d) => d.rows.some((r) => hidden.has(r.id))).map((d) => d.date);
	return `Show the other ${String(hidden.size)} · ${andList(dates)}`;
}

/** Where a row opens: its record's page, while it has one, or its own row in Audit (a preference, the pause, a deleted
 * record). */
export function rowAction(r: Pick<RowItem, 'id' | 'page'>): CardAction {
	return r.page ? `go.${r.page}` : `go.audit?row=${String(r.id)}`;
}

/** "Opens Assets", "Opens its row in Audit", for the row's hint. */
export function rowHint(r: Pick<RowItem, 'page'>): string {
	if (r.page?.startsWith('assets/')) return 'Opens it on Assets';
	if (r.page?.startsWith('debts/')) return 'Opens it on Debts';
	return 'Opens its row in Audit';
}

/** Audit on the same seven days, its default; or all time, from a quiet week, whose seven days would be empty too. */
export const AUDIT_WEEK: CardAction = 'go.audit';
export const AUDIT_ALL: CardAction = 'go.audit?range=all';
export const HOME: CardAction = 'go.home';

/** A quiet week's pointer to the last change ever, from Audit's list of all time. */
export function lastChange(list: ChangeList | undefined): string {
	for (const day of list?.days ?? []) {
		const r = day.items.find(isChange);
		if (r) {
			const who = r.mine ? 'you' : r.how === 'schedule' ? 'the schedule' : r.who;
			return `The last change was on ${dateOf(day.label)}, ${r.time}: ${r.title}, by ${who}, ${howWords(r)}.`;
		}
	}
	return 'No change is recorded yet: the first one comes from the chat.';
}

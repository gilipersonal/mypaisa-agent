/** What Audit, Files and Activity keep in the address (MA-184, 1a): the view, the filters and the chosen row, file or
 * run. The same address holds at every width: a row's own page at 1024 is the chosen row at 1440, so a link, Back and a
 * resize all keep the row. Plain functions, tested without a page. */
import type { AuditFilters, DateRange, How, Money } from '#lib/api/audit.ts';
import { currencySymbol, formatMoney } from '#lib/formatting/money.ts';
import { MASK } from '#lib/privacy/mask.ts';
import { dayLabel } from '#lib/stub/dates.ts';

/** The list and its detail stand side by side while the page is 900 px wide or more; under it the list is the page and
 * the chosen row is pushed as its own page. */
export const SPLIT_FROM = 900;
/** The sidebar's width, from a window of 1024 px; the page is the window less it. */
export const SIDEBAR = 248;
export const SIDEBAR_FROM = 1024;

/** The page's width before it can be measured: the window, less the sidebar from 1024 px. */
export function pageWidthOf(windowWidth: number): number {
	return windowWidth >= SIDEBAR_FROM ? windowWidth - SIDEBAR : windowWidth;
}

export type AuditTab = 'changes' | 'files';

export interface AuditPlace {
	tab: AuditTab;
	filters: AuditFilters;
	row: number | null;
	file: string | null;
	/** The file opened in the viewer over the page. */
	open: string | null;
}

const KINDS = ['today', 'week', 'month', 'all'] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function rangeOf(params: Pick<URLSearchParams, 'get'>, tab: AuditTab): DateRange {
	const kind = params.get('range');
	const from = params.get('from') ?? '';
	const to = params.get('to') ?? '';
	if (kind === 'dates' && DAY.test(from) && DAY.test(to)) return { kind: 'dates', from, to };
	const known = KINDS.find((k) => k === kind);
	if (known) return { kind: known };
	// Changes open on the last 7 days (the round's question 6); Files on all time, as the board draws them
	return { kind: tab === 'files' ? 'all' : 'week' };
}

/** A value the address gives, or null when it gives none or an empty one. */
export function present(value: string | null): string | null {
	return value === null || value === '' ? null : value;
}

export function readPlace(params: Pick<URLSearchParams, 'get'>): AuditPlace {
	const tab: AuditTab = params.get('view') === 'files' ? 'files' : 'changes';
	const row = Number(params.get('row'));
	return {
		tab,
		filters: { who: present(params.get('who')), record: present(params.get('record')), range: rangeOf(params, tab) },
		row: Number.isInteger(row) && row > 0 ? row : null,
		file: present(params.get('file')),
		open: present(params.get('open'))
	};
}

/** The address's query for a place, with no `?`: only what differs from how the page opens. */
export function placeQuery(place: AuditPlace): string {
	const q = new URLSearchParams();
	if (place.tab === 'files') q.set('view', 'files');
	if (place.filters.who) q.set('who', place.filters.who);
	if (place.filters.record) q.set('record', place.filters.record);
	const r = place.filters.range;
	if (r.kind !== (place.tab === 'files' ? 'all' : 'week')) q.set('range', r.kind);
	if (r.kind === 'dates') {
		q.set('from', r.from);
		q.set('to', r.to);
	}
	if (place.tab === 'changes' && place.row !== null) q.set('row', String(place.row));
	if (place.tab === 'files' && place.file !== null) q.set('file', place.file);
	if (place.open !== null) q.set('open', place.open);
	return q.toString();
}

/** How many filters are set, for the Filters pill's number under 600 px: the date counts once it is not the default. */
export function setCount(filters: AuditFilters, tab: AuditTab): number {
	const base = tab === 'files' ? 'all' : 'week';
	return [filters.who, filters.record, filters.range.kind === base ? null : filters.range].filter((f) => f !== null)
		.length;
}

export function sameRange(a: DateRange, b: DateRange): boolean {
	if (a.kind !== b.kind) return false;
	return a.kind !== 'dates' || b.kind !== 'dates' || (a.from === b.from && a.to === b.to);
}

/** A figure as it was recorded: £415,000, ₹4,60,000, $0.03, $0.012. */
export function figure(m: Money): string {
	const places = m.places ?? 0;
	if (places === 3) {
		const [whole = '0', fraction = ''] = m.amount.split('.');
		return `${currencySymbol(m.currency)}${whole}.${fraction.padEnd(3, '0').slice(0, 3)}`;
	}
	return formatMoney(m.amount, m.currency, { whole: places === 0 });
}

/** The mask Hide amounts draws in a figure's place: its currency, then the dots, never the figure or its length. */
export function maskOf(m: Money): string {
	return `${currencySymbol(m.currency)}${MASK}`;
}

/** The chip a row's way in wears in the list, and the words that follow its who on a phone. */
export const HOW: Record<How, { chip: string; words: string }> = {
	opened: { chip: 'Opened', words: 'opened' },
	in_place: { chip: 'In place', words: 'in place' },
	chat: { chip: 'In the chat', words: 'in the chat' },
	file: { chip: 'From a file', words: 'from a file' },
	check_in: { chip: 'Check-in', words: 'a check-in' },
	schedule: { chip: 'Schedule', words: 'the schedule' }
};

/** Up and down move the choice, Home and End go to the first and last; anything else is not the list's key. */
export function nextIndex(key: string, at: number, length: number): number | null {
	if (length === 0) return null;
	if (key === 'ArrowDown') return Math.min(length - 1, at + 1);
	if (key === 'ArrowUp') return Math.max(0, at - 1);
	if (key === 'Home') return 0;
	if (key === 'End') return length - 1;
	return null;
}

/** A date field's value, when it is a whole ISO day. */
export function isoDay(value: string): string | null {
	return DAY.test(value) ? value : null;
}

/** What the Date pill says it is set to: "Last 7 days", "Today", "Tue 20 to Thu 22 Oct". */
export function rangeText(range: DateRange): string {
	switch (range.kind) {
		case 'today':
			return 'Today';
		case 'week':
			return 'Last 7 days';
		case 'month':
			return 'This month';
		case 'all':
			return 'All time';
		case 'dates': {
			const [a, b] = range.from <= range.to ? [range.from, range.to] : [range.to, range.from];
			return a === b ? dayLabel(a) : `${dayLabel(a)} to ${dayLabel(b)}`;
		}
	}
}

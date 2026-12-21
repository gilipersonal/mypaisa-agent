/** A correction in place on a record's sheet (MA-217, MA-214; ARCHITECTURE §4.10), checked before Save: a rate, a whole
 * amount, a full date or a number of shares, typed as it is written. The rate and the amount are the Projection's own
 * rules (`./correct.ts`); a full date and shares are new to the field (board Web v4 · Assets and debts 1a, "Each kind
 * of editable figure"). The door and whatever stands behind the seam check with the same rules. Plain string work, so
 * an amount is never a float. */
import { formatMoney } from '#lib/formatting/money.ts';
import { parseAmount, parseRate } from './correct.ts';
import type { RecordEdit } from './records.ts';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY = /^(\d{1,2})\s+([a-z]{3,9})\.?\s+(\d{4})$/;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHARES = /^\d{1,9}(\.\d{1,4})?$/;

/** A day as it is written, "12 Mar 2026" (or "2026-03-12"), sent as "2026-03-12"; a real day from 2000 to 2099. */
export function parseDay(typed: string): string | undefined {
	const t = typed.trim().toLowerCase();
	let y = 0;
	let m = 0;
	let d = 0;
	const named = DAY.exec(t);
	const iso = ISO.exec(t);
	if (named) {
		d = Number(named[1]);
		m = MONTHS.findIndex((x) => (named[2] ?? '').startsWith(x)) + 1;
		y = Number(named[3]);
	} else if (iso) {
		y = Number(iso[1]);
		m = Number(iso[2]);
		d = Number(iso[3]);
	}
	if (y < 2000 || y > 2099 || m < 1 || m > 12 || d < 1) return undefined;
	const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
	if (d > days) return undefined;
	return `${String(y)}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "Thu 12 Mar 2026", from "2026-03-12". */
export function dayText(iso: string): string {
	const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
	const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
	return `${weekday} ${String(d)} ${SHORT[m - 1] ?? ''} ${String(y)}`;
}

/** A number of shares or units above nothing, with up to four decimals; noughts that say nothing are dropped. */
export function parseShares(typed: string): string | undefined {
	const t = typed.trim().replace(/,/g, '');
	if (!SHARES.test(t) || Number(t) <= 0) return undefined;
	const [whole = '0', fraction = ''] = t.split('.');
	const kept = fraction.replace(/0+$/, '');
	return `${String(Number(whole))}${kept ? `.${kept}` : ''}`;
}

/** The longest key detail kept as words (MA-452): a society's name, the names a slip gives. */
export const TEXT_MAX = 200;

/** A key detail typed as words (MA-452): its spaces run together and trimmed, 1 to `TEXT_MAX` characters. */
export function parseText(typed: string): string | undefined {
	const t = typed.trim().replace(/\s+/g, ' ');
	return t.length > 0 && t.length <= TEXT_MAX ? t : undefined;
}

/** An account number as it is typed (MA-452): the digits alone, spaces dropped, 6 to 34 of them. The record keeps
 * the digits; the spaces are put in for reading. */
export function parseAccountNumber(typed: string): string | undefined {
	const t = typed.replace(/\s+/g, '');
	return /^\d{6,34}$/.test(t) ? t : undefined;
}

export function parseRecordValue(kind: RecordEdit['kind'], typed: string): string | undefined {
	if (kind === 'text') return parseText(typed);
	if (kind === 'rate') return parseRate(typed);
	if (kind === 'date') return parseDay(typed);
	if (kind === 'shares') return parseShares(typed);
	return parseAmount(typed);
}

/** Whether Save has something to save: a value the figure can take, and not the figure as it stands. */
export function recordChanges(edit: Pick<RecordEdit, 'kind' | 'current'>, typed: string): boolean {
	const value = parseRecordValue(edit.kind, typed);
	return value !== undefined && value !== edit.current;
}

/** What to say while what is typed cannot be saved; nothing while the field is still empty. */
export function recordProblem(kind: RecordEdit['kind'], typed: string): string | undefined {
	if (typed.trim() === '' || parseRecordValue(kind, typed) !== undefined) return undefined;
	if (kind === 'rate') return 'Type a rate from 0 to 100, with up to two decimals: 4.8';
	if (kind === 'date') return 'Type a day as it is written: 12 Mar 2026';
	if (kind === 'shares') return 'Type a number above nothing, with up to four decimals: 24.0506';
	if (kind === 'text') return `Type up to ${String(TEXT_MAX)} characters`;
	return 'Type a whole amount above nothing: 35,000';
}

/** A value as the sheet writes it: "7.25%", "Thu 12 Mar 2026", "25.0506 shares" or the amount. */
export function recordValueText(edit: Pick<RecordEdit, 'kind' | 'currency' | 'unit'>, value: string): string {
	if (edit.kind === 'rate') return `${value}%`;
	if (edit.kind === 'date') return dayText(value);
	if (edit.kind === 'shares') return value;
	return edit.currency ? formatMoney(value, edit.currency, { whole: true }) : value;
}

/** The change in an amount, for the chip beside before → after: "▲ £13,000". */
export function recordDelta(
	edit: Pick<RecordEdit, 'kind' | 'currency' | 'current'>,
	value: string
): string | undefined {
	if (edit.kind !== 'amount' || !edit.currency) return undefined;
	const diff = BigInt(value) - BigInt(edit.current);
	if (diff === 0n) return undefined;
	const abs = diff < 0n ? -diff : diff;
	return `${diff > 0n ? '▲' : '▼'} ${formatMoney(abs.toString(), edit.currency, { whole: true })}`;
}

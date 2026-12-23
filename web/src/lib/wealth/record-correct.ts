/** A correction in place on a record's sheet (MA-217, MA-214; ARCHITECTURE §4.10), checked before Save: a rate, an
 * amount with up to two places (MA-459), a full date or a number of shares, typed as it is written. The rate is the Projection's own rule
 * (`./correct.ts`), and so is an amount's whole part; its pence, a full date and shares are new to the field (board Web v4 · Assets and debts 1a, "Each kind
 * of editable figure"). The door and whatever stands behind the seam check with the same rules. Plain string work, so
 * an amount is never a float. */
import { formatMoney, type Currency, type Decimal } from '#lib/formatting/money.ts';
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

/** Twelve figures and their commas, with room for noughts before them. */
const MONEY_LONGEST = 20;
const MONEY = /^([\d,]+)(?:\.(\d{0,2}))?$/;

/** An amount on a record (MA-459): above nothing, with or without its commas, up to two places; noughts that say
 * nothing are dropped, so it reads as the api writes one: "512.50" is "512.5". */
export function parseMoney(typed: string): Decimal | undefined {
	const [, whole = '', fraction = ''] = MONEY.exec(typed.trim()) ?? [];
	const kept = fraction.replace(/0+$/, '');
	if (whole.length > MONEY_LONGEST) return undefined;
	const units = /^0+$/.test(whole) ? '0' : parseAmount(whole);
	if (units === undefined || (units === '0' && !kept)) return undefined;
	return `${units}${kept ? `.${kept}` : ''}`;
}

/** An amount written out with its pence when it has any, whole when it has none: "£512.37", "£415,000". */
export function moneyText(amount: Decimal, currency: Currency): string {
	return formatMoney(amount, currency).replace(/\.00$/, '');
}

/** Whether two amounts are the same money, however their noughts are written. */
export function sameMoney(a: Decimal, b: Decimal): boolean {
	return difference(a, b) === '0';
}

/** `a` less `b`, exactly, on whole numbers of their smallest place: never a float. */
function difference(a: Decimal, b: Decimal): Decimal {
	const places = Math.max(...[a, b].map((x) => x.split('.')[1]?.length ?? 0));
	const units = (x: Decimal) => {
		const [whole = '0', fraction = ''] = x.split('.');
		return BigInt(whole + fraction.padEnd(places, '0'));
	};
	const diff = units(a) - units(b);
	if (diff === 0n) return '0';
	const digits = (diff < 0n ? -diff : diff).toString().padStart(places + 1, '0');
	const cut = digits.length - places;
	return `${diff < 0n ? '-' : ''}${digits.slice(0, cut)}${places ? `.${digits.slice(cut)}` : ''}`;
}

/** The change in an amount, for the chip beside before → after: "▲ £13,000", "▼ £0.63"; nothing for no change. */
export function moneyDelta(before: Decimal, after: Decimal, currency: Currency): string | undefined {
	const diff = difference(after, before);
	if (diff === '0') return undefined;
	return `${diff.startsWith('-') ? '▼' : '▲'} ${moneyText(diff.replace('-', ''), currency)}`;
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

/** A number that has letters on record, a pension's or a policy's, as it is written (MA-471): "NG 4410 2278",
 * "HB-77120-4". 6 to 34 characters, a digit among them, one space, hyphen or slash at most between any two. */
export function parseWrittenNumber(typed: string): string | undefined {
	const t = typed.trim().replace(/\s+/g, ' ');
	if (t.length < 6 || t.length > 34 || !/\d/.test(t)) return undefined;
	return /^[A-Za-z0-9]+(?:[ /-][A-Za-z0-9]+)*$/.test(t) ? t : undefined;
}

export function parseRecordValue(kind: RecordEdit['kind'], typed: string): string | undefined {
	if (kind === 'text') return parseText(typed);
	if (kind === 'rate') return parseRate(typed);
	if (kind === 'date') return parseDay(typed);
	if (kind === 'shares') return parseShares(typed);
	return parseMoney(typed);
}

/** Whether Save has something to save: a value the figure can take, and not the figure as it stands. */
export function recordChanges(edit: Pick<RecordEdit, 'kind' | 'current'>, typed: string): boolean {
	const value = parseRecordValue(edit.kind, typed);
	if (value === undefined) return false;
	return edit.kind === 'amount' ? !sameMoney(value, edit.current) : value !== edit.current;
}

/** What to say of an amount on a record that cannot be saved as typed. */
export const MONEY_PROBLEM = 'Type an amount above nothing, with up to two decimals: 512.37';

/** What to say while what is typed cannot be saved; nothing while the field is still empty. */
export function recordProblem(kind: RecordEdit['kind'], typed: string): string | undefined {
	if (typed.trim() === '' || parseRecordValue(kind, typed) !== undefined) return undefined;
	if (kind === 'rate') return 'Type a rate from 0 to 100, with up to two decimals: 4.8';
	if (kind === 'date') return 'Type a day as it is written: 12 Mar 2026';
	if (kind === 'shares') return 'Type a number above nothing, with up to four decimals: 24.0506';
	if (kind === 'text') return `Type up to ${String(TEXT_MAX)} characters`;
	return MONEY_PROBLEM;
}

/** A value as the sheet writes it: "7.25%", "Thu 12 Mar 2026", "25.0506 shares" or the amount. */
export function recordValueText(edit: Pick<RecordEdit, 'kind' | 'currency' | 'unit'>, value: string): string {
	if (edit.kind === 'rate') return `${value}%`;
	if (edit.kind === 'date') return dayText(value);
	if (edit.kind === 'shares') return value;
	return edit.currency ? moneyText(value, edit.currency) : value;
}

/** The change in an amount, for the chip beside before → after: "▲ £13,000". */
export function recordDelta(
	edit: Pick<RecordEdit, 'kind' | 'currency' | 'current'>,
	value: string
): string | undefined {
	if (edit.kind !== 'amount' || !edit.currency) return undefined;
	return moneyDelta(edit.current, value, edit.currency);
}

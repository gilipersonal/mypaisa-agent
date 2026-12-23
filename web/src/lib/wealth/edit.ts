/** One correction in place, the same on every page (MA-201; board Web v4 · Correct in place, f1; ARCHITECTURE §4.10):
 * whatever a page corrects (a record's figure, a Projection assumption, a plan item, a Budget plan) is drawn by one
 * editor from this one shape. The field opens holding the figure, selected; what is typed is checked against the
 * figure's type as it is typed; before → after shows the change; Save sends the value with the figure the screen
 * showed. Under Hide amounts a money figure is never put into the field until the member asks to see it. Plain string
 * work, so an amount is never a float; no door's framework, so the iOS shell can read it too. */
import { formatMoney, type Currency } from '#lib/formatting/money.ts';
import { MASK, maskAmounts } from '#lib/privacy/mask.ts';
import { monthLabel, parseAmount, parseMonth, parseRate } from './correct.ts';
import type { Fig } from './overview.ts';
import type { EditSpec, EditValue, Saved } from './projection.ts';
import {
	dayText,
	MONEY_PROBLEM,
	moneyDelta,
	moneyText,
	parseAccountNumber,
	parseDay,
	parseMoney,
	parseShares,
	parseText,
	parseWrittenNumber,
	sameMoney
} from './record-correct.ts';
import type { Kept, RecordEdit } from './records.ts';

/** `money` is a record's amount, up to two places (MA-459); `amount` is a whole one (the Projection, Plans and Budget).
 * `text` and `account` are MA-452's key details: words, and an account number's digits, set in fours for reading;
 * `written` is a number with letters in it, a pension's, kept as it is written (MA-471). */
export type FigureKind = 'amount' | 'money' | 'rate' | 'date' | 'shares' | 'month' | 'text' | 'account' | 'written';

/** A figure an admin may correct where it stands. */
export interface FigureEdit {
	kind: FigureKind;
	/** Over the field, in bold: "Home, Reading · value". */
	title: string;
	/** The quieter line under it: "Valued Thu 30 Apr 2026, a valuation". */
	sub?: string;
	/** The figure as it stands, in the form a correction sends ("415000", "4.17", "2026-03-10"); absent when there is
	 * none yet, and then the field opens empty. */
	current?: string;
	/** The figure as it stands, written out for Before: "£415,000", "4.17%", "No growth". */
	before: string;
	/** What stands before the typed digits ("£", "−£") and after them ("%", "% a year"). */
	lead?: string;
	unit?: string;
	/** An amount's currency, which makes it money: hidden under Hide amounts. */
	currency?: Currency;
	/** An amount's sign, which a correction keeps: a spend stays a spend. */
	sign?: string;
	/** What follows a Save, under before → after. */
	note?: string;
}

/** The value a correction would send for what is typed, or nothing while it cannot be one. */
export function parseFigure(kind: FigureKind, typed: string): string | undefined {
	if (kind === 'rate') return parseRate(typed);
	if (kind === 'date') return parseDay(typed);
	if (kind === 'shares') return parseShares(typed);
	if (kind === 'month') return parseMonth(typed);
	if (kind === 'text') return parseText(typed);
	if (kind === 'account') return parseAccountNumber(typed);
	if (kind === 'written') return parseWrittenNumber(typed);
	if (kind === 'money') return parseMoney(typed);
	return parseAmount(typed);
}

/** What to say while what is typed cannot be saved (the door's check of the type); nothing while the field is empty. */
export function figureProblem(kind: FigureKind, typed: string): string | undefined {
	if (typed.trim() === '' || parseFigure(kind, typed) !== undefined) return undefined;
	if (kind === 'rate') return 'Type a rate from 0 to 100, with up to two decimals: 4.8';
	if (kind === 'date') return 'Type a day as it is written: 12 Mar 2026';
	if (kind === 'shares') return 'Type a number above nothing, with up to four decimals: 24.0506';
	if (kind === 'month') return 'Type a month and its year: Jul 2040';
	if (kind === 'text') return 'Type up to 200 characters';
	if (kind === 'account') return 'Type the account number’s digits, 6 to 34 of them: 5566 7700 1234';
	if (kind === 'written') return 'Type the number as it is written, 6 to 34 letters and digits: NG 4410 2278';
	if (kind === 'money') return MONEY_PROBLEM;
	return 'Type a whole amount above nothing: 35,000';
}

/** Whether a value is the figure as it stands: "512.50" and "512.5" are the same money. */
export function isCurrent(edit: Pick<FigureEdit, 'kind' | 'current'>, value: string): boolean {
	if (edit.kind === 'money' && edit.current !== undefined) return sameMoney(value, edit.current);
	return value === edit.current;
}

/** Whether Save has something to save: a value the figure can take, and not the figure as it stands. */
export function figureChanges(edit: Pick<FigureEdit, 'kind' | 'current'>, typed: string): boolean {
	const value = parseFigure(edit.kind, typed);
	return value !== undefined && !isCurrent(edit, value);
}

/** A value as the editor writes it after "After": "£428,000", "4.8% a year", "Wed 10 Mar 2027", "Jul 2041". */
export function figureText(edit: Pick<FigureEdit, 'kind' | 'unit' | 'currency' | 'sign'>, value: string): string {
	if (edit.kind === 'date') return dayText(value);
	if (edit.kind === 'month') return monthLabel(value);
	if (edit.kind === 'account') return inFours(value);
	if (edit.kind === 'money' && edit.currency) return `${edit.sign ?? ''}${moneyText(value, edit.currency)}`;
	if (edit.kind === 'amount' && edit.currency)
		return `${edit.sign ?? ''}${formatMoney(value, edit.currency, { whole: true })}`;
	return `${value}${edit.unit ?? ''}`;
}

/** An account number set in fours for reading, its own spaces dropped: "5566 7700 1234" (MA-452). */
export function inFours(n: string): string {
	return (n.replace(/\s+/g, '').match(/.{1,4}/g) ?? []).join(' ');
}

/** The change in an unsigned amount, for the chip beside before → after: "▲ £13,000"; nothing for anything else. */
export function figureDelta(
	edit: Pick<FigureEdit, 'kind' | 'currency' | 'current' | 'sign'>,
	value: string
): string | undefined {
	if (edit.kind !== 'amount' && edit.kind !== 'money') return undefined;
	if (!edit.currency || edit.sign || edit.current === undefined) return undefined;
	return moneyDelta(edit.current, value, edit.currency);
}

/** Whether the figure is money, which Hide amounts hides: an amount, or a number of units that gives a value away (as
 * the sheet hides them). A rate or a date is not, and opens at once. */
export function isMoney(edit: Pick<FigureEdit, 'kind' | 'currency'>): boolean {
	return edit.kind === 'shares' || edit.kind === 'money' || (edit.kind === 'amount' && edit.currency !== undefined);
}

/** The figure as the field opens holding it, written the way it is typed ("415,000", "10 Mar 2026", "Jul 2041"), so a
 * small change is a small edit. While the figure is hidden the field holds nothing: a hidden amount never reaches it. */
export function typedStart(edit: FigureEdit, hidden: boolean): string {
	if (hidden || edit.current === undefined) return '';
	if (edit.kind === 'amount')
		return formatMoney(edit.current, edit.currency ?? 'GBP', { whole: true }).replace(/[^\d,]/g, '');
	if (edit.kind === 'money') return moneyText(edit.current, edit.currency ?? 'GBP').replace(/[^\d,.-]/g, '');
	if (edit.kind === 'date') return dayText(edit.current).replace(/^\w+ /, '');
	if (edit.kind === 'month') return monthLabel(edit.current);
	if (edit.kind === 'account') return inFours(edit.current);
	return edit.current;
}

/** Whether the editor must first offer "Show this figure": Hide amounts is on and the figure is money, or an account
 * number, which Hide amounts hides with them (MA-452). */
export function startsHidden(edit: Pick<FigureEdit, 'kind' | 'currency'>, privacy: boolean): boolean {
	return privacy && (isMoney(edit) || edit.kind === 'account' || edit.kind === 'written');
}

const lowerFirst = (s: string) => `${s.charAt(0).toLowerCase()}${s.slice(1)}`;
const upperFirst = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** A record's figure (an asset's or a debt's), as a sheet or Home offers it: `record` is the record's name and `sub`
 * the line under the figure ("valued Thu 30 Apr"). */
export function fromRecord(e: RecordEdit, record: string, sub?: string): FigureEdit {
	const field = e.field === 'value' ? 'value' : lowerFirst(e.label.replace(/, a year$/, ''));
	// MA-452: an account number is typed as its digits; a key detail the record has none of opens empty, and Before
	// reads "Not applicable", as its row does.
	// MA-459: a record's amounts carry their pence.
	// MA-471: a number with letters on record, a pension's, is typed as it is written.
	const kind: FigureKind =
		e.kind === 'amount'
			? 'money'
			: e.kind === 'text' && e.field === 'account_number'
				? /[A-Za-z]/.test(e.current)
					? 'written'
					: 'account'
				: e.kind;
	const none = e.current === '' && (kind === 'text' || kind === 'account' || kind === 'date');
	return {
		kind,
		title: `${record} · ${field}`,
		...(sub ? { sub: upperFirst(sub) } : {}),
		...(none ? {} : { current: e.current }),
		before: none
			? 'Not applicable'
			: figureText(
					{
						kind,
						unit: e.kind === 'shares' ? '' : (e.unit ?? ''),
						...(e.currency ? { currency: e.currency } : {})
					},
					e.current
				),
		...(e.lead ? { lead: e.lead } : {}),
		...(e.unit ? { unit: e.unit } : {}),
		...(e.currency ? { currency: e.currency } : {}),
		note: e.note
	};
}

function written(v: EditValue): string {
	if ('text' in v) return v.text;
	return writtenFig(v.fig);
}

/** A figure written out plainly, never masked: the editor only shows it once the member asked to see it. */
export function writtenFig(f: Fig): string {
	return `${f.pre ?? ''}${formatMoney(f.amount, f.currency, { whole: true })}${f.post ?? ''}`;
}

/** A Projection, Plans or Budget figure (`EditSpec`). */
export function fromSpec(s: EditSpec): FigureEdit {
	return {
		kind: s.kind,
		title: s.title,
		sub: s.field,
		...(s.current !== undefined ? { current: s.current } : {}),
		before: written(s.before),
		...(s.lead ? { lead: s.lead } : {}),
		...(s.unit ? { unit: s.unit } : {}),
		...(s.currency ? { currency: s.currency } : {}),
		...(s.sign ? { sign: s.sign } : {}),
		...(s.hint ? { note: s.hint } : {})
	};
}

/** The one audit line a correction in place writes, whichever page it came from, as the Audit row reads: "Audit ·
 * Home, Reading · value £415,000 → £428,000, your estimate · <who> · <day> 09:52 · in place". From the chat the
 * same change ends "in the chat". */
export function auditLine(a: {
	record: string;
	field?: string;
	before: string;
	after: string;
	/** After the change, its basis or its reach: "your estimate", "a month from November". */
	note?: string;
	who: string;
	/** "Mon 26 Oct". */
	day: string;
	at: Date;
	how?: 'in place' | 'in the chat';
}): string {
	const time = `${String(a.at.getHours()).padStart(2, '0')}:${String(a.at.getMinutes()).padStart(2, '0')}`;
	const change = `${a.field ? `${a.field} ` : ''}${a.before} → ${a.after}${a.note ? `, ${a.note}` : ''}`;
	return auditText(`${a.record} · ${change}`, a.who, a.day, time, a.how ?? 'in place');
}

const auditText = (what: string, who: string, day: string, time: string, how: string) =>
	`Audit · ${what} · ${who} · ${day} ${time} · ${how}`;

/** A correction in words, before and after its Save: the figure ("Home, Reading · value"), the change ("£415,000 →
 * £428,000.50") and the record's field, which says how its figures hide. */
export interface Change {
	title: string;
	words: string;
	field: string;
}

/** The change a Save makes to a record's figure, `record` being the record's name. */
export function changeOf(e: RecordEdit, record: string, value: string): Change {
	const f = fromRecord(e, record);
	return { title: f.title, words: `${f.before} → ${figureText(f, value)}`, field: e.field };
}

/** Fields whose figures carry no currency sign and still hide under Hide amounts: a number held gives its value away,
 * and an account number hides with the amounts (MA-452). */
const UNSIGNED = new Set(['units', 'account_number']);

/** A change's words under Hide amounts. */
export function hiddenWords(words: string, field?: string): string {
	return field !== undefined && UNSIGNED.has(field) ? `${MASK} → ${MASK}` : maskAmounts(words, true);
}

/** The saved line written from the api's answer. Audit still reads stub data, so this line offers no way there. */
export interface KeptLine extends Saved {
	fromApi: true;
	/** The same line under Hide amounts. */
	hidden: string;
}

/** The saved line for a correction the api took (MA-459): the audit row's own line, with who and when as the api
 * answered. When nothing needed writing it says so, and claims no audit row. */
export function keptLine(c: Change, kept: Kept): KeptLine {
	const say = (words: string) =>
		kept.changed
			? auditText(`${c.title} ${words}`, kept.by, kept.day, kept.time, 'in place')
			: `${c.title} ${words} was already on record`;
	return { fromApi: true, audit: say(c.words), hidden: say(hiddenWords(c.words, c.field)) };
}

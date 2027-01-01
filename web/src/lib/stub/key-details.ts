/** A record's key details from the stub household (MA-452, board Web v4 · Key details), as the api composes them
 * (`backend/src/mypaisa_agent/wealth/key_details.py`): the section just above Files on every asset's and every debt's
 * sheet (last on a sheet with none), its rows always present and in one order, each "Not applicable" where the record
 * has none. An admin gets each row's pencil (Read from excepted), a Not applicable row's too, wherever the record's kind
 * corrects the field in place (`KIND_DATES`, read from `backend/src/mypaisa_agent/seed/kinds.json` and held equal to it
 * by `key-details.test.ts`). The stub keeps no files (they come with MA-80's chat), so Read from is always Not
 * applicable here, as the api writes it for a record with no kept file the reader may open. Every person and figure in
 * household-v5 is made up. */
import type { KeyDetail, RecordEdit, SheetSection } from '#lib/wealth/records.ts';
import { dayLabel } from './dates.ts';
import type { StubAsset, StubDebt } from './household.ts';

export const TITLE = 'Key details';
export const NOT_APPLICABLE = 'Not applicable';
const ADMIN_ASIDE = 'tap a detail to correct it';
const READER_ASIDE = 'as the record holds them';
const GROUP = 4;
const SAVE_NOTE = 'Save writes a correction with its audit row. Nothing else on the record changes.';
const ACCOUNT_NOTE =
	'Digits only; the spaces are put in for reading. Save writes a correction with its audit row; nothing else on the record changes.';
const DATE_NOTE = 'Save writes a correction with its audit row. Anything worked out from the date follows it.';
/** The line under the section while the record holds an account number; Hide amounts swaps it on the sheet. */
export const SHOWN_IN_FULL =
	'The account number shows in full to everyone who can open this record; Hide amounts hides it.';
const NOTHING_READ = 'No document was read for these details.';
const BOUGHT_NOTE = 'the day it was bought';
const FORM_NOTE =
	'One word: house, flat, villa or plot. Save writes a correction with its audit row. Nothing else on the record changes.';
const MONTH_NAMES = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

/** The key details' text fields, which every kind holds and corrects in place (Nominee on an asset only). */
export const TEXT_FIELDS = ['account_number', 'held_with', 'scheme', 'holders', 'nominee'] as const;
export type KeyTextField = (typeof TEXT_FIELDS)[number];

/** Each kind's day fields the key details read, as kinds.json's newest version holds them: `date` corrected in place,
 * `month` shown only (a BNPL's last month). A kind with none of a field has no entry for it. */
export const KIND_DATES: Record<
	string,
	Partial<Record<'opened' | 'bought_on' | 'maturity_date' | 'ends', 'date' | 'month'>>
> = {
	bnpl: { ends: 'month' },
	car_loan: { ends: 'date' },
	cash: {},
	commodity_etc: { opened: 'date' },
	credit_card: {},
	endowment: { opened: 'date', maturity_date: 'date' },
	etf: { opened: 'date' },
	fixed_deposit: { opened: 'date', maturity_date: 'date' },
	fixed_saver: { opened: 'date', maturity_date: 'date' },
	home_loan: { ends: 'date' },
	investment_account: { opened: 'date' },
	kvp: { opened: 'date', maturity_date: 'date' },
	mis: { opened: 'date', maturity_date: 'date' },
	mortgage: { ends: 'date' },
	mutual_fund: { opened: 'date' },
	nps: {},
	oeic: { opened: 'date' },
	personal_loan: { ends: 'date' },
	ppf: { opened: 'date', maturity_date: 'date' },
	property: { bought_on: 'date' },
	property_under_construction: { bought_on: 'date' },
	rent_deposit: {},
	savings_account: {},
	share: { opened: 'date' },
	sipp: {},
	ulip: { opened: 'date', maturity_date: 'date' },
	workplace_pension: {}
};

type Rec = (StubAsset | StubDebt) & { nominee?: string };

/** An account number set in fours for reading, its own spaces dropped: "5566 7700 1234". */
export function groupedNumber(n: string): string {
	const kept = n.replace(/\s+/g, '');
	const parts: string[] = [];
	for (let i = 0; i < kept.length; i += GROUP) parts.push(kept.slice(i, i + GROUP));
	return parts.join(' ');
}

/** A maturity or an end as the sheets write it: "Tue 2 Apr 2030", or "April 2030" for a month. */
function endWords(day: string): string {
	if (day.length === 'YYYY-MM'.length) return `${MONTH_NAMES[Number(day.slice(5, 7)) - 1] ?? ''} ${day.slice(0, 4)}`;
	return dayLabel(day, true);
}

function textEdit(
	r: Rec,
	admin: boolean,
	field: KeyTextField,
	label: string,
	note = SAVE_NOTE
): RecordEdit | undefined {
	if (!admin) return undefined;
	return { recordId: r.id, field, kind: 'text', label, current: r[field] ?? '', note };
}

function dateEdit(r: Rec, admin: boolean, field: string, label: string, current: string | undefined) {
	if (!admin || KIND_DATES[r.kind]?.[field as 'opened'] !== 'date') return undefined;
	return { recordId: r.id, field, kind: 'date', label, current: current ?? '', note: DATE_NOTE } satisfies RecordEdit;
}

type Extra = Partial<Omit<KeyDetail, 'edit'>> & { edit?: RecordEdit | undefined };

function row(id: string, label: string, value: string | undefined, extra: Extra = {}): KeyDetail {
	const { edit, ...rest } = extra;
	return {
		id,
		label,
		value: value ?? NOT_APPLICABLE,
		...(value === undefined ? { blank: true as const } : {}),
		...rest,
		...(edit ? { edit } : {})
	};
}

function textRow(r: Rec, admin: boolean, field: KeyTextField, label: string): KeyDetail {
	return row(field, label, r[field], { edit: textEdit(r, admin, field, label) });
}

/** The words a property's `form` takes (MA-503), and those in a name that say one. */
export const HOME_FORMS: readonly string[] = ['house', 'flat', 'villa', 'plot'];
const SAID = new Map([...HOME_FORMS.map((f) => [f, f] as const), ['apartment', 'flat'] as const]);

/** What a property is, as its picture is drawn (MA-503), and what says so when its record does not: its name, else its
 * country (`backend/src/mypaisa_agent/wealth/what.py`). */
function formRow(a: StubAsset, admin: boolean): KeyDetail {
	const named = a.name
		.toLowerCase()
		.split(/[^a-z]+/)
		.map((word) => SAID.get(word))
		.find((form) => form !== undefined);
	const form = a.form ?? named ?? (a.country === 'IN' ? 'flat' : 'house');
	const note = a.form ? undefined : named ? 'from its name' : 'from its country';
	return row('form', 'Kind of home', form.charAt(0).toUpperCase() + form.slice(1), {
		...(note ? { note } : {}),
		edit: admin
			? { recordId: a.id, field: 'form', kind: 'text', label: 'Kind of home', current: a.form ?? '', note: FORM_NOTE }
			: undefined
	});
}

/** The record's key details, for a reader who corrects in place (`admin`) or not. */
export function keyDetails(r: StubAsset | StubDebt, side: 'asset' | 'debt', admin: boolean): SheetSection {
	const rec = r as Rec;
	const a = r as StubAsset;
	const number = rec.account_number;
	const opened = side === 'asset' ? a.opened : undefined;
	const bought = side === 'asset' ? a.bought?.[0] : undefined;
	const openField = opened === undefined && KIND_DATES[r.kind]?.bought_on !== undefined ? 'bought_on' : 'opened';
	const openDay = openField === 'opened' ? opened : bought;
	const endField = side === 'asset' ? 'maturity_date' : 'ends';
	const endDay = side === 'asset' ? a.matures : (r as StubDebt).ends;
	const rows: KeyDetail[] = [
		row('account_number', 'Account number', number === undefined ? undefined : groupedNumber(number), {
			...(number === undefined ? {} : { private: true as const }),
			edit: textEdit(rec, admin, 'account_number', 'Account number', ACCOUNT_NOTE)
		}),
		textRow(rec, admin, 'held_with', 'Held with'),
		textRow(rec, admin, 'scheme', 'Scheme or type'),
		...(r.kind === 'property' ? [formRow(a, admin)] : []),
		textRow(rec, admin, 'holders', 'In the names of'),
		row('opened', 'Opened', openDay === undefined ? undefined : dayLabel(openDay, true), {
			...(openField === 'bought_on' && openDay !== undefined ? { note: BOUGHT_NOTE } : {}),
			edit: dateEdit(rec, admin, openField, 'Opened', openDay)
		}),
		row('matures', 'Matures or ends', endDay === undefined ? undefined : endWords(endDay), {
			edit: dateEdit(rec, admin, endField, 'Matures or ends', endDay)
		})
	];
	if (side === 'asset') rows.push(textRow(rec, admin, 'nominee', 'Nominee'));
	rows.push(row('read_from', 'Read from', undefined));
	const foot = [...(number === undefined ? [] : [SHOWN_IN_FULL]), NOTHING_READ].join(' ');
	return { kind: 'details', title: TITLE, aside: admin ? ADMIN_ASIDE : READER_ASIDE, rows, foot };
}

/** A sheet's sections with its key details just above Files, or last on a sheet with no Files section. */
export function beforeFiles(sections: readonly SheetSection[], details: SheetSection): SheetSection[] {
	const at = sections.findIndex((s) => s.kind === 'files');
	const i = at < 0 ? sections.length : at;
	return [...sections.slice(0, i), details, ...sections.slice(i)];
}

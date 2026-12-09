/** Where Audit, Files and Activity read from (MA-184, with MA-79, MA-149, MA-196 and MA-40). Today a stub of the round's
 * ledger stands behind it (`#lib/stub/audit.ts`; the owner, 1 Dec 2026: "complete the UI implementation end to end with stub
 * data"); the api's audit, files and runs routes take its place behind the same seam, and no page changes. Every member
 * reads these pages; nothing is created, corrected or deleted through them, except that opening a file is itself a row
 * (ARCHITECTURE 4.6, 4.10). Shared by both doors: types and plain query definitions only, no framework import. */
import type { Currency, Decimal } from '../formatting/money.ts';

/** A figure of money as it was recorded: in its own currency, whatever the header's currency pill says (the round's
 * question 4). `places` is 0 for a record's figure, 2 for a run's cost, 3 for one model call's. */
export interface Money {
	amount: Decimal;
	currency: Currency;
	places?: 0 | 2 | 3;
}

/** A line of words with figures of money in it, so Hide amounts can mask each figure and nothing else. */
export type Words = readonly (string | Money)[];

/** A before or an after: words ("No record", "46", "After 9 pm") or a figure of money. */
export type Value = string | Money;

/** How a row came to be, as the list's chip names it. */
export type How = 'opened' | 'in_place' | 'chat' | 'file' | 'check_in' | 'schedule';

/** A range of days: one of the four the Date menu offers, or two dates chosen (ISO days, both included). */
export type DateRange = { kind: 'today' | 'week' | 'month' | 'all' } | { kind: 'dates'; from: string; to: string };

export interface AuditFilters {
	/** Who made the row: a member's id, `mypaisa` for the schedule and the jobs, or null for everyone. */
	who: string | null;
	/** A record's or a file's id, or null for every record. */
	record: string | null;
	range: DateRange;
}

/** One row of the list: its time, what changed, before and after when there is one, who, and how. */
export interface RowItem {
	id: number;
	time: string;
	title: string;
	/** A file opened is a row too, drawn in lighter type so the changes lead (the round's question 2). */
	opening: boolean;
	/** The words before the who when there is no before and after: "From Audit", "PDF · 4 pages · 212 KB". */
	line?: string | undefined;
	change?: { label?: string | undefined; before: Value; after: Value } | undefined;
	who: string;
	how: How;
	/** The row's record has since been deleted: the row and its file are kept for good. */
	deleted: boolean;
	/** MA-381: the run that wrote it, when a file it came from wrote more rows than one: the rows of one statement fold
	 * as one run in the list. `title` names what the run read: "CAS-Oct-2026.pdf". */
	run?: { id: string; title: string } | undefined;
	/** MA-40: the record the row is about, by id (`file:<id>` for a file's own rows: kept, opened), so the chat's week
	 * can tell a change from a file's row. */
	record?: string | undefined;
	/** MA-40: the record's own page, `assets/<id>` or `debts/<id>`, while it has one; none for a preference, the
	 * household's pause, a file or a deleted record, whose row opens in Audit instead. */
	page?: string | undefined;
	/** MA-40: the row was made by the member reading it, whom the chat calls "you". */
	mine?: boolean | undefined;
}

export interface DayGroup<T> {
	/** "Today · Mon 26 Oct", "Yesterday · Sun 25 Oct", "Sat 24 Oct". */
	label: string;
	/** "3 rows", "1 file". */
	count: string;
	items: readonly T[];
	/** MA-381: the day is today, so the list opens it; every day before it is one line until it is opened. */
	today?: boolean | undefined;
}

/** A choice in one of the filters' menus, with the rows it holds in the range. */
export interface MenuChoice {
	id: string;
	label: string;
	sub?: string | undefined;
	count?: number | undefined;
}

export interface FilterMenus {
	/** "Who made the change · rows in the last 7 days". */
	whoHeading: string;
	who: readonly MenuChoice[];
	/** "Changed by Akash in the last 7 days". */
	recordsHeading: string;
	records: readonly MenuChoice[];
	/** Every record and file the member may see, for the full list behind "All 21 records and 5 files". */
	everything: readonly MenuChoice[];
	everythingLabel: string;
	ranges: readonly { range: DateRange; label: string; sub: string }[];
	/** The range's first and last day, for the two date fields. */
	from: string;
	to: string;
}

/** What a page says when it has nothing to show, and the ways on. */
export interface Nothing {
	kind: 'filtered' | 'none-yet';
	title: string;
	text: string;
	/** Widen the range to the last 7 days, or to all time when it already is the last 7 days. */
	widen?: { label: string; range: DateRange } | undefined;
	clear: boolean;
	/** Open the chat: for an admin only, since only admins write. */
	chat: boolean;
}

/** The weekly check of the chain failed (ARCHITECTURE 4.6, 9.6): said above the list on every view of it. */
export interface ChainAlert {
	title: string;
	text: string;
	row: number;
}

export interface ChangeList {
	/** "Every change to the records, newest first · Mon 26 Oct, 10:05 · Illustrative". */
	sub: string;
	/** "9 rows · newest first", "7 rows by Akash · newest first", "No rows yet". */
	count: string;
	/** Under 600 px, beside the Filters pill: "Last 7 days · 9 rows". */
	short: string;
	total: number;
	days: readonly DayGroup<RowItem>[];
	nothing?: Nothing | undefined;
	alert?: ChainAlert | undefined;
	menus: FilterMenus;
	/** The first row in the list: the one chosen when none is asked for, beside the list. */
	first?: number | undefined;
	/** MA-40: the time the list was read to, on the household's clock ("10:05"). */
	asOf?: string | undefined;
	/** MA-40: the chain's weekly check: whether the last one passed, and its day ("Sun 29 Nov"). */
	chain?: { ok: boolean; on: string } | undefined;
}

/** A file behind a change, as a detail shows it, with Open. */
export interface FileCard {
	id: string;
	name: string;
	/** "PDF", "XLSX"; a picture shows itself. */
	tile: string;
	picture: boolean;
	/** "PDF · 4 pages · 212 KB". */
	facts: string;
	/** "Sent by Akash in the chat · Sun 25 Oct, 19:18". */
	sent: string;
}

/** The run that made a row: its name, one line on it and its tools; or why it is no longer kept. */
export type RunCard =
	{ id: string; title: string; line: Words; tools?: string | undefined } | { gone: string; title: string };

export interface RowDetail {
	id: number;
	heading: string;
	about: string;
	/** The record has been deleted: when, and what is kept. */
	deleted?: string | undefined;
	fields: readonly { field: string; before: Value; after: Value }[];
	/** Words under the table: a figure code works out, or how a payment was assumed. */
	note?: Words | undefined;
	/** Who, When, Through, Recorded as, Chain. */
	facts: readonly { label: string; value: string; code?: boolean; bad?: boolean }[];
	run: RunCard;
	file?: FileCard | undefined;
	/** "No file is behind this change: the figure was typed." */
	noFile?: string | undefined;
	/** MA-309: a deleted record, for an admin: the words "Restore it in the chat" drafts in the composer
	 * ("restore Car loan · Close Brothers"). Audit itself has no Restore button. */
	restore?: string;
}

export interface FileItem extends FileCard {
	time: string;
	/** "PDF · 4 pages · 212 KB · sent by Akash, 19:18". */
	line: string;
	/** "Fed: 46 SIP instalments added to Parag Parikh Flexi Cap", or "Fed nothing: its card was cancelled". */
	fed: string;
	/** "Opened twice", "Opened once", or nothing. */
	opened?: string | undefined;
}

export interface FileList {
	sub: string;
	/** "5 files · 2.7 MB kept · newest first". */
	count: string;
	short: string;
	total: number;
	days: readonly DayGroup<FileItem>[];
	nothing?: Nothing | undefined;
	alert?: ChainAlert | undefined;
	menus: FilterMenus;
	first?: string | undefined;
}

/** What was read from a file, by code, then confirmed: the lines, the rest in one line, and the total. */
export interface ReadFromFile {
	by: string;
	lines: readonly { label: string; value: Value }[];
	more?: { label: string; each: Words } | undefined;
	total?: { label: string; value: Value } | undefined;
	/** In place of lines: "Nothing was confirmed from it: ...". */
	text?: string | undefined;
}

export interface FileDetail extends FileCard {
	/** "PDF", "Screenshot", "Photo", "Spreadsheet". */
	kind: string;
	/** The image of each page, or of the picture; none for a file a browser page cannot show. */
	pages: readonly string[];
	/** "4 pages", "1170 × 2532", "2 sheets". */
	shape: string;
	facts2: readonly { label: string; value: string }[];
	/** "What it fed", the change and its row; or the words for a file that fed nothing. */
	fed: { text: string; row?: number | undefined; title: string };
	openings: readonly { row: number; text: string }[];
	openingsTitle: string;
	read: ReadFromFile;
	/** "Sent by Akash, Sun 25 Oct 19:18", for the viewer's head. */
	viewerFacts: string;
	/** "Row #1842 · Sun 25 Oct, 19:20 · Parag Parikh Flexi Cap, Mashu’s · confirmed by Akash". */
	fedLine?: string | undefined;
	/** The second block of a file that fed nothing: "Kept all the same". */
	kept?: { title: string; text: string } | undefined;
	/** MA-37: a member's file kept and not read: who was told, and whether this member may read it into a card (an
	 * admin only). */
	unread?: { text: string; canRead: boolean } | undefined;
}

/** A five-minute link, made only after the member's role is checked; the opening is itself a row. */
export interface FileOpening {
	row: number;
	/** "10:02", "10:07". */
	at: string;
	until: string;
	/** How long until the link ends, from now; 0 when it has ended already. */
	msLeft: number;
	/** The file itself, through the link: what Download saves. */
	url: string;
}

/** A file the member may not open: the page says so without naming the file, its record or its owner. */
export class NotYours extends Error {
	constructor() {
		super('not_yours');
		this.name = 'NotYours';
	}
}

export type Outcome = 'Done' | 'Saved' | 'Due' | 'Failed' | 'Alarm';

export interface RunItem {
	id: string;
	time: string;
	name: string;
	sub: Words;
	/** "No model · 21 s", "Sonnet 5.5 · 2 calls · 3.0k tokens", "Due at 21:00". */
	meta: string;
	tools?: string | undefined;
	cost?: Money | undefined;
	out: Outcome;
}

export interface Spend {
	used: Money;
	ceiling: Money;
	percent: number;
	renews: string;
	step: string;
	stepNote: string;
	aws: { used: Money; cap: Money; percent: number };
}

export interface Activity {
	sub: string;
	/** "11 runs, as the day went · costs from the API’s own token counts". */
	count: string;
	day: string;
	/** The day's date: "Mon 26 Oct". */
	date: string;
	listHead: Words;
	runs: readonly RunItem[];
	alarms: readonly { title: string; text: string; out: string }[];
	spend: Spend;
	jobs: readonly { name: string; last: string; next: string }[];
	jobsNote: string;
	prices: readonly { name: string; where: string; when: string; stale: boolean }[];
	pricesHead: string;
	pricesNote: readonly string[];
}

export interface RunStep {
	at: string;
	name: string;
	code: boolean;
	took?: string | undefined;
	text: string;
}

export interface RunDetail {
	id: string;
	heading: string;
	about: string;
	out: Outcome;
	summary: readonly { label: string; value: Words }[];
	error?: { title: string; text: string; code: string } | undefined;
	steps?: { head: string; items: readonly RunStep[] } | undefined;
	next?: { link?: { label: string; run: string } | undefined; items: readonly RunStep[] } | undefined;
	calls?:
		| {
				total: Money;
				items: readonly { title: string; cost: Money; line: string }[];
		  }
		| undefined;
	proposed?: { head: string; rows: readonly { label: string; value: Words }[] } | undefined;
	lines?: { head: string; items: readonly { label: string; value: Money }[]; total: Money } | undefined;
	changed: { rows: readonly { row: number; text: Words }[]; none?: string | undefined };
}

export interface AuditSource {
	/** Audit's Changes: the rows in the range, newest first, in days, for the header's view (household or a member). */
	changes(view: string, filters: AuditFilters): Promise<ChangeList>;
	/** One row's whole story. */
	row(id: number): Promise<RowDetail>;
	/** Audit's Files: every file a member sent, with the change it fed. */
	files(view: string, filters: AuditFilters): Promise<FileList>;
	/** One file's facts and what was read from it; refused with `NotYours` for a file that is not the member's. */
	file(id: string): Promise<FileDetail>;
	/** A five-minute link to the file, made after the role is checked; the opening is a row. Refused with `NotYours`. */
	open(id: string): Promise<FileOpening>;
	/** Activity: the day's runs (everyone's, or the member's own), the spend, the jobs and the prices. */
	activity(mine: boolean): Promise<Activity>;
	run(id: string): Promise<RunDetail>;
}

/** Everything under `all` is read again when the stream says the records changed, or a file is opened. */
export const auditKeys = {
	all: ['audit'] as const,
	changes: (view: string, filters: AuditFilters) => ['audit', 'changes', view, filters] as const,
	row: (id: number) => ['audit', 'row', id] as const,
	files: (view: string, filters: AuditFilters) => ['audit', 'files', view, filters] as const,
	file: (id: string) => ['audit', 'file', id] as const,
	activity: (mine: boolean) => ['audit', 'activity', mine] as const,
	run: (id: string) => ['audit', 'run', id] as const
};

/** A page that could not be read says so at once and offers Try again; it is not tried again behind the member's back. */
const once = { retry: false } as const;

export function changesQuery(source: AuditSource, view: string, filters: AuditFilters) {
	return { queryKey: auditKeys.changes(view, filters), queryFn: () => source.changes(view, filters), ...once };
}

export function rowQuery(source: AuditSource, id: number) {
	return { queryKey: auditKeys.row(id), queryFn: () => source.row(id), ...once };
}

export function filesQuery(source: AuditSource, view: string, filters: AuditFilters) {
	return { queryKey: auditKeys.files(view, filters), queryFn: () => source.files(view, filters), ...once };
}

export function fileQuery(source: AuditSource, id: string) {
	return { queryKey: auditKeys.file(id), queryFn: () => source.file(id), ...once };
}

export function activityQuery(source: AuditSource, mine: boolean) {
	return { queryKey: auditKeys.activity(mine), queryFn: () => source.activity(mine), ...once };
}

export function runQuery(source: AuditSource, id: string) {
	return { queryKey: auditKeys.run(id), queryFn: () => source.run(id), ...once };
}

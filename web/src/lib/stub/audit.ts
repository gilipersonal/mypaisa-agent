/** The stub behind Audit, Files and Activity (MA-184): every answer is worked out from `./audit-ledger.ts` when it is
 * asked for, as the member signed in may see it. An admin sees every row; a member sees the rows for their own records
 * and the household's (ARCHITECTURE 4.6), and a file that is not theirs is refused without naming it. Opening a file
 * makes a five-minute link and is itself a row. `?audit=` in the address opens the stub on one of the board's moments
 * or states (`auditScenarioOf`). MA-380: the ledger is the stub household's (household-v5 and its scenes by default),
 * on the scenes' day. */
import {
	NotYours,
	type Activity,
	type AuditFilters,
	type AuditSource,
	type ChainAlert,
	type ChangeList,
	type DateRange,
	type DayGroup,
	type FileCard,
	type FileDetail,
	type FileItem,
	type FileList,
	type FileOpening,
	type FilterMenus,
	type MenuChoice,
	type Money,
	type Nothing,
	type ReadFromFile,
	type RowDetail,
	type RowItem,
	type RunDetail,
	type Value,
	type Words
} from '#lib/api/audit.ts';
import { dayLabel } from './dates.ts';
import {
	MYPAISA,
	ledgerOf,
	momentClock,
	usd,
	type Ledger,
	type LedgerFile,
	type LedgerMember,
	type LedgerRow,
	type LedgerRun,
	type Moment
} from './audit-ledger.ts';
import type { HouseholdClock } from './clock.ts';
import type { FileInbox, InboxFile } from './file-inbox.ts';
import { StubHousehold, ownerOf } from './household.ts';

export interface AuditScenario {
	moment: Moment;
	/** The page never finishes reading: its skeletons stay. */
	loading: boolean;
	/** The first read of the list (`list`) or of one row's story (`row`) fails; Try again reads it. */
	failOnce: 'list' | 'row' | null;
	/** MA-40: the lists are read ten days on, after a week with no row, so the chat's week is a quiet one. */
	quiet?: boolean;
}

/** MA-37: a file the chat keeps: what Files lists, the household's day and time it was sent, and its words. */
export interface KeptFile {
	name: string;
	kind: string;
	shape: string;
	kb: number;
	sentBy: string;
	/** The household's day and time, "2026-12-02T09:30". */
	at: string;
	words?: string;
	pages?: readonly string[];
}

/** MA-37: the change a Confirm wrote from a file, as its row and the file's "Fed:" line say it. */
export interface FedChange {
	at: string;
	who: string;
	/** "Balanced (BlackRock MyMap 5) · added". */
	title: string;
	heading: string;
	about: string;
	field: string;
	before: Value;
	after: Value;
	record: string;
	owners: readonly string[];
	/** "Balanced (BlackRock MyMap 5) added to ISA · Monzo". */
	what: string;
	/** "Balanced (BlackRock MyMap 5), Akash’s". */
	line: string;
	read: ReadFromFile;
}

/** MA-37: the same file kept before: when, by whom, and the value it fed. */
export interface SameFile {
	id: string;
	at: string;
	sentBy: string;
	/** "2 pages", "1170 × 2532". */
	shape: string;
	record?: string | undefined;
	after?: Value | undefined;
}

/** MA-37: a file sent in the chat, as the chat names it. */
export interface ChatFile {
	id: string;
	name: string;
	kind: string;
	meta: string;
	sentBy: string;
	at: string;
	words: string;
	unread: boolean;
}

/** MA-37: what the chat asks of Files: keep a file, feed a change from it, find one sent before, and the member's files
 * that wait for an admin. The api's documents and audit routes take its place. */
export interface FileLedger {
	keep(f: KeptFile): string;
	feed(id: string, change: FedChange): number;
	same(name: string, kb: number): SameFile | undefined;
	unread(): ChatFile[];
	chatFile(id: string): ChatFile | undefined;
}

const READER = 'The file reader · no tools';
const ALREADY_FED = 'This file already fed a change.';

/** A file's facts joined as Files lists them; a part it has none of (an unknown PDF's pages) is left out (R1-f14). */
const facts = (...parts: string[]): string => parts.filter((p) => p !== '').join(' · ');

/** Eight hex digits from the browser's random source, which works without a secure context (a preview on the LAN). */
function uniquePart(): string {
	const n = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
	return n.toString(16).padStart(8, '0');
}
const UNREAD_TEXT = 'Nothing has been read from it yet: only an admin reads a file into a card.';

/** `?files=told` (MA-37): the household's first member who is not an admin sent a screenshot this morning. */
export function filesSeedOf(search: string): 'told' | undefined {
	return new URLSearchParams(search).get('files') === 'told' ? 'told' : undefined;
}

/** `?audit=later` (10:15: the spreadsheet opened, Infosys deleted), `evening` (21:04: the Prices run failed and was
 * tried again), `chain` (the next Sunday: the weekly check failed), `ended` (10:09: the 10:02 link has ended), `loading`,
 * `error` (the list could not be read), `row-error` (one row's story could not be) or `quiet` (MA-40: ten days on, a
 * week with no row). Anything else is 10:05. */
export function auditScenarioOf(search: string): AuditScenario {
	const value = new URLSearchParams(search).get('audit');
	const moments: readonly Moment[] = ['later', 'evening', 'chain', 'ended'];
	const moment = moments.find((m) => m === value) ?? 'now';
	return {
		moment,
		loading: value === 'loading',
		failOnce: value === 'error' ? 'list' : value === 'row-error' ? 'row' : null,
		...(value === 'quiet' ? { quiet: true } : {})
	};
}

const FIVE_MINUTES = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The ISO day `n` days from an ISO day, with no time zone: a calendar day is the same day everywhere. */
export function addDays(iso: string, n: number): string {
	const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}

/** "3 rows", "1 row", "2 files". */
export function counted(n: number, one: string, many = `${one}s`): string {
	return `${String(n)} ${n === 1 ? one : many}`;
}

/** Kilobytes as the lists write them: "388 KB", "2.7 MB" (one place, from 1,000 KB). */
export function sizeLabel(kb: number): string {
	return kb >= 1000 ? `${(Math.round(kb / 100) / 10).toFixed(1)} MB` : `${String(kb)} KB`;
}

/** Money as a whole number of the currency's smallest units, from its decimal string, with no float. */
function units(m: Money, places: number): bigint {
	const [whole = '0', fraction = ''] = m.amount.split('.');
	return BigInt(whole + fraction.padEnd(places, '0').slice(0, places));
}

/** The sum of figures in one currency, as a decimal string with `places` places. */
export function sumMoney(figures: readonly Money[], places: 2 | 3): string {
	const total = figures.reduce((t, m) => t + units(m, places), 0n);
	const s = total.toString().padStart(places + 1, '0');
	return `${s.slice(0, -places)}.${s.slice(-places)}`;
}

function time(iso: string): string {
	return iso.slice(11, 16);
}

/** "Tue 1 Dec 2026, 19:20". */
function when(iso: string): string {
	return `${dayLabel(iso, true)}, ${time(iso)}`;
}

/** "Tue 1 Dec, 19:18". */
function whenShort(iso: string): string {
	return `${dayLabel(iso)}, ${time(iso)}`;
}

function rangeDays(range: DateRange, today: string): { from: string; to: string } {
	switch (range.kind) {
		case 'today':
			return { from: today, to: today };
		case 'week':
			return { from: addDays(today, -6), to: today };
		case 'month':
			return { from: `${today.slice(0, 8)}01`, to: today };
		case 'all':
			return { from: '0000-01-01', to: today };
		case 'dates':
			return range.from <= range.to ? { from: range.from, to: range.to } : { from: range.to, to: range.from };
	}
}

function inRange(iso: string, range: DateRange, today: string): boolean {
	const { from, to } = rangeDays(range, today);
	const day = iso.slice(0, 10);
	return day >= from && day <= to;
}

/** "Last 7 days", "Today", "Thu 26 Nov to Wed 2 Dec". */
export function rangeLabel(range: DateRange, today: string): string {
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
			const { from, to } = rangeDays(range, today);
			return from === to ? dayLabel(from) : `${dayLabel(from)} to ${dayLabel(to)}`;
		}
	}
}

/** The words a count gives the range: "today", "this month", "from Mon 30 Nov to Tue 1 Dec"; none for the default. */
function rangePhrase(range: DateRange, today: string): string {
	if (range.kind === 'today') return ' today';
	if (range.kind === 'month') return ' this month';
	if (range.kind === 'dates') return ` from ${rangeLabel(range, today)}`;
	return '';
}

/** "in the last 7 days", for a menu's heading. */
function rangeHeading(range: DateRange, today: string): string {
	if (range.kind === 'week') return 'in the last 7 days';
	if (range.kind === 'all') return 'ever';
	return rangePhrase(range, today).trim();
}

function ranges(today: string): FilterMenus['ranges'] {
	const week = rangeDays({ kind: 'week' }, today);
	const p = (iso: string) => iso.slice(8, 10).replace(/^0/, '');
	return [
		{ range: { kind: 'today' }, label: 'Today', sub: dayLabel(today) },
		{
			range: { kind: 'week' },
			label: 'Last 7 days',
			sub: `${dayLabel(week.from).replace(/ \w+$/, '')} to ${dayLabel(today)}`
		},
		{ range: { kind: 'month' }, label: 'This month', sub: `1 to ${p(today)} ${dayLabel(today).slice(-3)}` },
		{ range: { kind: 'all' }, label: 'All time', sub: 'from the first row' }
	];
}

/** "Today · Wed 2 Dec", "Yesterday · Tue 1 Dec", "Mon 30 Nov". */
function dayHeading(day: string, today: string): string {
	if (day === today) return `Today · ${dayLabel(day)}`;
	if (day === addDays(today, -1)) return `Yesterday · ${dayLabel(day)}`;
	return dayLabel(day, day.slice(0, 4) !== today.slice(0, 4));
}

function byDay<T>(items: readonly T[], at: (t: T) => string, today: string, unit: string): DayGroup<T>[] {
	const groups: { day: string; items: T[] }[] = [];
	for (const item of items) {
		const day = at(item).slice(0, 10);
		const last = groups.at(-1);
		if (last?.day === day) last.items.push(item);
		else groups.push({ day, items: [item] });
	}
	return groups.map((g) => ({
		label: dayHeading(g.day, today),
		count: counted(g.items.length, unit),
		items: g.items,
		today: g.day === today
	}));
}

const NOT_FOUND = 'not_found';
/** MA-37: a member's file kept and not read, as Files lists it. */
export const UNREAD_LINE = 'Not read yet: only an admin reads a file into a card';
/** MA-40: how far on `?audit=quiet` reads the lists: past the ledger's last row by more than a week. */
const QUIET_DAYS = 10;
/** MA-35: the record a pause's rows are about: the household's own switch, no record of the figure set's. */
const PAUSE_RECORD = 'household:pause';

export class StubAuditSource implements AuditSource, FileLedger {
	readonly moment: Moment;
	readonly #household: StubHousehold;
	readonly #meId: string;
	readonly #clocks: Readonly<Record<Moment, string>>;
	/** MA-35 R2-f2: the household's clock the chat writes pauses on, and the time now; the lists' today moves with it. */
	readonly #days: HouseholdClock | undefined;
	readonly #now: () => Date;
	/** The ledger, built when it is first read, so a set it cannot be built from fails the read, not the page. */
	#built: Ledger | undefined;
	readonly #empty: boolean;
	readonly #scenario: AuditScenario;
	/** Rows written while the page is open: each file opened through Audit. */
	readonly #opened: LedgerRow[] = [];
	/** MA-35: rows the chat writes while the page is open: the household's pause and its resume. */
	readonly #written: LedgerRow[] = [];
	/** The board's own openings, given out once each: the 10:02 link to the CAS, and the 10:06 one to the spreadsheet. */
	readonly #scripted = new Map<string, { row: number; at: string; until: string; ended: boolean }>();
	#failed = false;
	/** MA-37: files sent in the chat while the page is open. */
	readonly #sent: LedgerFile[] = [];
	readonly #inbox: FileInbox | undefined;
	readonly #seed: 'told' | undefined;

	constructor(
		options: {
			me?: string | undefined;
			empty?: boolean;
			scenario?: AuditScenario;
			/** The household whose ledger this is: the stub's own unless one is given. */
			household?: StubHousehold;
			/** The household's clock shared with the chat (MA-35): past its midnight, the lists' today is the next day. */
			days?: HouseholdClock;
			now?: () => Date;
			/** MA-37: a member's files kept and not read, shared through this browser's storage. */
			inbox?: FileInbox;
			/** MA-37: `?files=told`: the household's first member who is not an admin sent a screenshot at 10:12. */
			seed?: 'told' | undefined;
		} = {}
	) {
		this.#inbox = options.inbox;
		this.#seed = options.seed;
		this.#household = options.household ?? new StubHousehold();
		const { members } = this.#household;
		this.#meId = members.find((m) => m.id === options.me)?.id ?? ownerOf(members);
		this.#clocks = momentClock(this.#household.scenes.clock.today);
		this.#days = options.days;
		this.#now = options.now ?? (() => new Date());
		this.#empty = options.empty ?? false;
		this.#scenario = options.scenario ?? { moment: 'now', loading: false, failOnce: null };
		this.moment = this.#scenario.moment;
		if (this.moment === 'now' || this.moment === 'ended')
			this.#scripted.set('cas', { row: 1846, at: '10:02', until: '10:07', ended: this.moment === 'ended' });
		if (this.moment === 'later') this.#scripted.set('xlsx', { row: 1847, at: '10:06', until: '10:11', ended: false });
	}

	get clock(): string {
		return this.#clocks[this.moment];
	}

	/** The household's ledger, built once, on the first read. */
	get #l(): Ledger {
		this.#built ??= ledgerOf(this.#household.figures, this.#household.scenes);
		return this.#built;
	}

	/** The member signed in: one of the household's, or its admin. */
	get #me(): LedgerMember {
		return this.#l.members.find((m) => m.id === this.#meId) ?? this.#l.owner;
	}

	get today(): string {
		return this.clock.slice(0, 10);
	}

	/** The day the lists and their ranges end on: the moment's day, or the household's clock's once it has moved past it
	 * (R2-f2: a resume after midnight, "Thu 3 Dec 00:10", is in Today and the last 7 days). */
	get #listDay(): string {
		const today = this.#scenario.quiet ? addDays(this.today, QUIET_DAYS) : this.today;
		const day = this.#days?.wall(this.#now()).date;
		return day !== undefined && day > today ? day : today;
	}

	/** MA-40: the time the lists are read to: the moment's, or the household's clock's once its day is past the moment's. */
	get #listTime(): string {
		const wall = this.#days?.wall(this.#now());
		return wall !== undefined && wall.date > this.today && !this.#scenario.quiet ? wall.time : time(this.clock);
	}

	// ---------- what the member may see ----------

	#sees(owners: readonly string[]): boolean {
		return this.#me.admin || owners.includes(this.#me.id);
	}

	#here(item: { from?: Moment }): boolean {
		return item.from === undefined || item.from === this.moment;
	}

	/** Every row the member may see at this moment, newest first. */
	#rows(): LedgerRow[] {
		const written = this.#written.filter((r) => this.#sees(r.owners));
		if (this.#empty) return [...written].sort((a, b) => b.id - a.id);
		return [...this.#opened, ...written, ...this.#l.rows.filter((r) => this.#here(r) && this.#sees(r.owners))].sort(
			(a, b) => b.id - a.id
		);
	}

	/** The next row's number, after every row there is: the ledger's, the files opened and the pauses written (R2-f1:
	 * one counter for both lists, so a pause and an opening never share a number). A ledger that cannot be built leaves
	 * its own rows out here: its read fails on its own, and the row written now is kept (R2-f11). */
	#nextRow(): number {
		const ids = [...this.#ledgerIds(), ...this.#opened.map((r) => r.id), ...this.#written.map((r) => r.id)];
		return Math.max(0, ...ids) + 1;
	}

	#ledgerIds(): number[] {
		try {
			return this.#l.rows.filter((r) => this.#here(r)).map((r) => r.id);
		} catch {
			return [];
		}
	}

	/** The next run's number, after every run there is: the ledger's (today's runs, the drawn ones, the rows' runs), the
	 * files opened and the pauses written, one count for both lists, as the rows' numbers are (R2-f1). */
	#nextRun(): string {
		const runs = [...this.#opened, ...this.#written].map((r) => ('id' in r.run ? r.run.id : ''));
		try {
			runs.push(
				...this.#l.runsToday.map((r) => r.id),
				...Object.keys(this.#l.runDetails),
				...this.#l.rows.map((r) => ('id' in r.run ? r.run.id : ''))
			);
		} catch {
			// a ledger that cannot be built fails its own read (R2-f11)
		}
		const n = runs.map((id) => Number(/^r-(\d+)$/.exec(id)?.[1] ?? 0));
		return `r-${String(Math.max(1244, ...n) + 1)}`;
	}

	/** MA-309: a delete, a restore, a close or its Undo, as the chat wrote it on an admin's Confirm: one row on the
	 * record, made by `who` at `at` (the household's day and time). A deleted record's rows and files are kept, and the
	 * row says it can be restored in the chat. */
	recorded(
		what: 'deleted' | 'restored' | 'closed' | 'reopened',
		record: string,
		name: string,
		who: string,
		at: string
	): void {
		const h = this.#household;
		const found = [
			...h.assets,
			...h.debts,
			...h.closed,
			...h.deleted.flatMap((d) => (d.record ? [d.record] : []))
		].find((r) => r.id === record);
		const owners = found ? found.owners.map(([id]) => id) : h.members.map((m) => m.id);
		const id = this.#nextRow();
		const run = this.#nextRun();
		const by = h.member(who)?.name ?? who;
		const pairs: Record<typeof what, [string, string]> = {
			deleted: ['Open', 'Deleted'],
			restored: ['Deleted', 'Open'],
			closed: ['Open', 'Closed'],
			reopened: ['Closed', 'Open']
		};
		const [before, after] = pairs[what];
		const counted: [string, string] = what === 'deleted' || what === 'closed' ? ['Yes', 'No'] : ['No', 'Yes'];
		const checked = what === 'deleted' || what === 'restored';
		this.#written.push({
			id,
			at,
			who,
			how: 'chat',
			title: `${name} · ${what === 'reopened' ? 'close undone' : what}`,
			change: { before, after },
			record,
			owners,
			heading: {
				deleted: 'Record deleted',
				restored: 'Record restored',
				closed: 'Record closed',
				reopened: 'Close undone'
			}[what],
			about: `${name} · ${by}`,
			fields: [
				{ field: 'Status', before, after },
				{ field: 'Counted in the totals', before: counted[0], after: counted[1] }
			],
			note: [
				{
					deleted:
						'Hidden from every view, total and Projection run. Its events, its rows and its files are kept, and it can be restored in the chat.',
					restored: 'Back in every view, total and Projection run, with every row it had before the delete.',
					closed:
						'Paid off and closed: off Home, What’s due and every total. Its payments and rows stay in its history.',
					reopened: 'Its close was undone: it counts again, as it did before.'
				}[what]
			],
			through: checked
				? 'Asked for in the chat, Confirm, then the second check'
				: 'Asked for in the chat, then Confirm',
			run: {
				id: run,
				title: `Run ${run} · Chat · ${by}`,
				line: [
					checked
						? `The ${what === 'deleted' ? 'delete' : 'restore'} drafted, proposed, and confirmed behind the second check`
						: 'The change drafted, proposed, and confirmed'
				],
				tools: 'propose_change'
			},
			noFile: 'No file is behind this change: it was asked for in the chat.',
			gist: `${name} ${what}`
		});
	}

	/** MA-35 (b1: "pause and resume keep theirs"): the household's pause, or its resume, as the chat made it: one row,
	 * the household's, made by `who` at `at` (the household's day and time, "2026-12-02T21:10"). Hide amounts writes none:
	 * it is a browser's own setting. */
	paused(what: 'paused' | 'resumed', who: string, at: string): void {
		const id = this.#nextRow();
		const [before, after] = what === 'paused' ? ['On', 'Paused'] : ['Paused', 'On'];
		const run = this.#nextRun();
		// the household's own name for who did it: a ledger that cannot be built must not fail the pause (R2-f11)
		const name = this.#household.member(who)?.name ?? who;
		this.#written.push({
			id,
			at,
			who,
			how: 'chat',
			title: `MyPaisa ${what} for the household`,
			change: { label: 'Scheduled runs', before, after },
			record: PAUSE_RECORD,
			owners: this.#household.members.map((m) => m.id),
			heading: what === 'paused' ? 'Paused' : 'Resumed',
			about: 'The household’s scheduled runs · check-ins, alerts, the digest, the nightly prices and Projection run',
			fields: [{ field: 'Scheduled runs', before, after }],
			through: `“${what === 'paused' ? 'pause' : 'resume'}” in the chat, at once, with no Confirm`,
			run: {
				id: run,
				title: `Run ${run} · Chat · ${name}`,
				line: [`No model was involved. The api checked ${name}’s role, then set the flag.`]
			},
			noFile: 'No file is behind this change: it was asked for in the chat.',
			gist: `MyPaisa ${what}`
		});
	}

	#files(): LedgerFile[] {
		const all = this.#empty ? this.#chatFiles() : this.#allFiles();
		return all
			.filter((f) => this.#here(f) && this.#sees(f.owners))
			.sort((a, b) => b.at.localeCompare(a.at) || b.keptRow - a.keptRow);
	}

	// ---------- MA-37: a file in the chat ----------

	/** Every file: the ledger's, then those sent in the chat. */
	#allFiles(): LedgerFile[] {
		return [...this.#l.files, ...this.#chatFiles()];
	}

	/** The files sent in the chat: this page's, then a member's kept on this browser and not yet read, then the seed. */
	#chatFiles(): LedgerFile[] {
		const here = new Set(this.#sent.map((f) => f.id));
		const waiting = [...(this.#inbox?.list() ?? []), ...this.#seeded()].filter((f) => !here.has(f.id));
		return [...this.#sent, ...waiting.map((f) => this.#fromInbox(f))];
	}

	/** `?files=told`: the first member who is not an admin sent a screenshot of their SIPP at 10:12 on the day. */
	#seeded(): InboxFile[] {
		if (this.#seed !== 'told') return [];
		const member = this.#household.members.find((m) => !m.admin);
		const sipp = this.#household.assets.find((a) => a.kind === 'sipp' && a.owners.some(([id]) => id === member?.id));
		if (!member || !sipp) return [];
		const provider = sipp.name.split(' · ')[1] ?? 'SIPP';
		const month = dayLabel(addDays(`${this.#household.today.slice(0, 8)}01`, -1)).split(' ')[2] ?? '';
		return [
			{
				id: 'told',
				name: `SIPP-${provider}-${month}.png`,
				kind: 'Screenshot',
				shape: '1170 × 2532',
				kb: 402,
				sentBy: member.id,
				at: `${this.#household.today}T10:12`,
				words: `My SIPP’s value this month`,
				pages: ['/audit/sipp.svg']
			}
		];
	}

	#fromInbox(f: InboxFile): LedgerFile {
		return {
			id: f.id,
			name: f.name,
			kind: f.kind,
			tile: f.kind === 'PDF' ? 'PDF' : '',
			picture: f.kind !== 'PDF',
			shape: f.shape,
			kb: f.kb,
			sentBy: f.sentBy,
			at: f.at,
			keptRow: 0,
			owners: [f.sentBy],
			pages: f.pages ?? [],
			read: { by: 'not read yet', lines: [], text: UNREAD_TEXT },
			chat: { readBy: this.#notAdmin(f.sentBy), words: f.words, unread: true }
		};
	}

	#notAdmin(id: string): string {
		return `Not read yet · ${this.#name(id)} is not an admin`;
	}

	#anyRow(id: number): LedgerRow | undefined {
		return [...this.#written, ...this.#l.rows].find((r) => r.id === id);
	}

	/** What the chosen file says while it waits: who was told, and, for an admin, Read it into a card. */
	#unread(f: LedgerFile): NonNullable<FileDetail['unread']> {
		const at = time(f.at);
		const admin = this.#l.owner.name;
		return {
			text: this.#me.admin
				? `Only an admin reads a file into a card. You were told in your chat at ${at}.`
				: `Only an admin reads a file into a card. ${admin}, the household’s admin, was told in the chat at ${at}.`,
			canRead: this.#me.admin
		};
	}

	/** Keeps a file sent in the chat, before anything reads it, with its row; returns its id. A member who is not an
	 * admin has it kept and not read, and it waits on this browser for the admin. */
	keep(f: KeptFile): string {
		// unique across members and page loads (R1-f3): a file waiting in this browser's storage is never replaced by
		// another with the same name, as every paste is "Pasted image.png"
		const id = `chat-${uniquePart()}-${f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
		const row = this.#nextRow();
		const run = this.#nextRun();
		const admin = this.#member(f.sentBy)?.admin ?? false;
		const size = sizeLabel(f.kb);
		this.#written.push({
			id: row,
			at: f.at,
			who: f.sentBy,
			how: 'file',
			title: `${f.name} · kept`,
			line: `${facts(f.kind, f.shape, size)} · sent in the chat`,
			record: `file:${id}`,
			owners: [f.sentBy],
			heading: 'File kept',
			about: facts(f.name, f.kind, f.shape, size),
			through: 'Sent in the chat; kept before anything read it',
			run: {
				id: run,
				title: `Run ${run} · Chat · ${this.#name(f.sentBy)}`,
				line: ['No model was involved. The file was kept before anything read it.']
			},
			file: id,
			gist: `${f.name} kept`
		});
		this.#sent.push({
			id,
			name: f.name,
			kind: f.kind,
			tile: f.kind === 'PDF' ? 'PDF' : '',
			picture: f.kind !== 'PDF',
			shape: f.shape,
			kb: f.kb,
			sentBy: f.sentBy,
			at: f.at,
			keptRow: row,
			fedNothing: 'nothing was confirmed from it',
			owners: [f.sentBy],
			pages: f.pages ?? [],
			read: admin
				? { by: 'by the file reader, no tools', lines: [], text: 'Nothing was confirmed from it.' }
				: { by: 'not read yet', lines: [], text: UNREAD_TEXT },
			chat: { readBy: admin ? READER : this.#notAdmin(f.sentBy), words: f.words ?? '', unread: !admin }
		});
		if (!admin)
			this.#inbox?.add({
				id,
				name: f.name,
				kind: f.kind,
				shape: f.shape,
				kb: f.kb,
				sentBy: f.sentBy,
				at: f.at,
				words: f.words ?? '',
				...(f.pages ? { pages: f.pages } : {})
			});
		return id;
	}

	/** Confirm wrote a change read from a file: its row names the file ("From a file"), and the file lists what it fed.
	 * Returns the row's number. */
	feed(id: string, change: FedChange): number {
		const f = this.#chatFiles().find((x) => x.id === id);
		if (!f) throw new Error(NOT_FOUND);
		// a file feeds one change: a second Confirm from it would write the same value twice (R1-f52)
		if (f.fed) throw new Error(ALREADY_FED);
		const row = this.#nextRow();
		const run = this.#nextRun();
		const owners = [...new Set([...f.owners, ...change.owners])];
		this.#written.push({
			id: row,
			at: change.at,
			who: change.who,
			how: 'file',
			title: change.title,
			change: { before: change.before, after: change.after },
			record: change.record,
			owners: change.owners,
			heading: change.heading,
			about: change.about,
			fields: [{ field: change.field, before: change.before, after: change.after }],
			through: 'A file sent in the chat, then Confirm',
			run: {
				id: run,
				title: `Run ${run} · A file read in the chat · ${this.#name(change.who)}`,
				line: ['The file reader read it with no tools; nothing was written until Confirm.'],
				tools: 'read_file, draft_record'
			},
			file: id,
			gist: change.title
		});
		const fed: LedgerFile = {
			...f,
			owners,
			fed: { row, what: change.what, line: `${change.line} · confirmed by ${this.#name(change.who)}` },
			read: change.read,
			chat: { readBy: READER, words: f.chat?.words ?? '', unread: false }
		};
		const at = this.#sent.findIndex((x) => x.id === id);
		if (at === -1) this.#sent.push(fed);
		else this.#sent[at] = fed;
		this.#inbox?.remove(id);
		return row;
	}

	/** The same file kept before, by its name and size: it is kept once and not read again. Only a file the sender may
	 * see counts (R1-f1): another member's copy is not hers to be told of or opened, so hers is kept as a new file. */
	same(name: string, kb: number): SameFile | undefined {
		if (this.#empty) return undefined;
		const f = this.#allFiles().find(
			(x) => this.#here(x) && this.#sees(x.owners) && x.name === name && Math.abs(x.kb - kb) <= 1
		);
		if (!f) return undefined;
		const fed = f.fed ? this.#anyRow(f.fed.row) : undefined;
		return { id: f.id, at: f.at, sentBy: f.sentBy, shape: f.shape, record: fed?.record, after: fed?.change?.after };
	}

	/** A member's files kept and not read, for the admin's chat: each tells him once he arrives. */
	unread(): ChatFile[] {
		if (!this.#me.admin) return [];
		return this.#chatFiles()
			.filter((f) => f.chat?.unread === true)
			.map((f) => this.#chatFile(f));
	}

	/** A file sent in the chat, by id, for Read it into a card. */
	chatFile(id: string): ChatFile | undefined {
		const f = this.#chatFiles().find((x) => x.id === id);
		return f ? this.#chatFile(f) : undefined;
	}

	#chatFile(f: LedgerFile): ChatFile {
		return {
			id: f.id,
			name: f.name,
			kind: f.kind,
			meta: facts(f.kind, f.shape, sizeLabel(f.kb)),
			sentBy: f.sentBy,
			at: f.at,
			words: f.chat?.words ?? '',
			unread: f.chat?.unread ?? false
		};
	}

	#member(id: string): LedgerMember | undefined {
		return this.#l.members.find((m) => m.id === id);
	}

	#name(id: string): string {
		return this.#member(id)?.name ?? id;
	}

	#recordName(id: string): string {
		if (id === PAUSE_RECORD) return 'The household’s pause';
		if (id.startsWith('file:')) return this.#allFiles().find((f) => `file:${f.id}` === id)?.name ?? id;
		return [...this.#l.records, ...this.#l.preferences].find((r) => r.id === id)?.name ?? id;
	}

	#deleted(record: string): boolean {
		return (this.moment === 'later' && record === 'infosys') || this.#household.isDeleted(record);
	}

	/** MA-309: the row that deleted a record the chat deleted, the newest. */
	#deletedBy(record: string): LedgerRow | undefined {
		return this.#written.findLast((r) => r.record === record && r.heading === 'Record deleted');
	}

	#gate<T>(read: () => T, failing: 'list' | 'row'): Promise<T> {
		if (this.#scenario.loading) return new Promise<T>(() => undefined);
		if (this.#scenario.failOnce === failing && !this.#failed) {
			this.#failed = true;
			return Promise.reject(new Error('could not be read'));
		}
		return new Promise<T>((resolve) => {
			resolve(read());
		});
	}

	// ---------- Audit: Changes ----------

	changes(view: string, filters: AuditFilters): Promise<ChangeList> {
		return this.#gate(() => this.#changes(view, filters), 'list');
	}

	#inView(owners: readonly string[], view: string): boolean {
		return view === 'household' || owners.includes(view);
	}

	#changes(view: string, filters: AuditFilters): ChangeList {
		const today = this.#listDay;
		const all = this.#rows();
		const viewed = all.filter((r) => this.#inView(r.owners, view));
		const ranged = viewed.filter((r) => inRange(r.at, filters.range, today));
		const byWho = ranged.filter((r) => filters.who === null || r.who === filters.who);
		const rows = byWho.filter((r) => filters.record === null || r.record === filters.record);
		const items = rows.map((r) => this.#item(r));
		const phrase = this.#phrase(filters, today);
		const sub = `${this.#me.admin ? 'Every change to the records, newest first' : 'Every change to your records and the household’s'} · ${this.#clockLabel()} · Illustrative`;
		return {
			sub,
			count:
				all.length === 0
					? 'No rows yet'
					: `${counted(rows.length, 'row')}${phrase}${rows.length ? ' · newest first' : ''}`,
			short: `${rangeLabel(filters.range, today)} · ${counted(rows.length, 'row')}`,
			total: rows.length,
			days: byDay(items, (i) => this.#atOf(i.id), today, 'row'),
			nothing: this.#nothing(all.length, rows.length, filters, viewed, 'row'),
			alert: this.#alert(),
			menus: this.#menus(ranged, byWho, filters, 'row'),
			first: rows[0]?.id,
			asOf: this.#listTime,
			chain: this.#chainCheck()
		};
	}

	/** MA-40: the chain's weekly check, as the chat's Technical says it: passed at the last one, or failed at the next. */
	#chainCheck(): ChangeList['chain'] {
		const { last, next } = this.#l.checks;
		return this.moment === 'chain' ? { ok: false, on: dayLabel(next) } : { ok: true, on: dayLabel(last) };
	}

	/** MA-40: the page a row's record opens on, while the household holds it and it is not deleted. */
	#pageOf(record: string): string | undefined {
		if (this.#deleted(record)) return undefined;
		if (this.#household.assets.some((a) => a.id === record)) return `assets/${record}`;
		if (this.#household.debts.some((d) => d.id === record)) return `debts/${record}`;
		return undefined;
	}

	#atOf(id: number): string {
		return this.#rows().find((r) => r.id === id)?.at ?? '';
	}

	#clockLabel(): string {
		return `${dayLabel(this.clock)}, ${time(this.clock)}`;
	}

	#phrase(filters: AuditFilters, today: string): string {
		const by = filters.who === null ? '' : ` by ${this.#name(filters.who)}`;
		const of = filters.record === null ? '' : ` for ${this.#recordName(filters.record)}`;
		return `${by}${of}${rangePhrase(filters.range, today)}`;
	}

	#item(r: LedgerRow): RowItem {
		return {
			id: r.id,
			time: time(r.at),
			title: r.title,
			opening: r.opening ?? false,
			line: r.line,
			change: r.change,
			who: this.#name(r.who),
			how: r.how,
			deleted: this.#deleted(r.record),
			run: this.#runOf(r),
			record: r.record,
			page: this.#pageOf(r.record),
			mine: r.who === this.#me.id
		};
	}

	/** MA-381: the run a file's rows share, when that file wrote more than one row the member may see; the list folds
	 * them as one run. A file opened writes its own run each time, so an opening never joins one. */
	#runOf(r: LedgerRow): RowItem['run'] {
		if (r.how !== 'file' || !r.file || !('id' in r.run)) return undefined;
		const id = r.run.id;
		const shared = this.#rows().filter((o) => o.how === 'file' && 'id' in o.run && o.run.id === id).length;
		if (shared < 2) return undefined;
		return { id, title: this.#allFiles().find((f) => f.id === r.file)?.name ?? r.run.title };
	}

	#nothing(
		ever: number,
		shown: number,
		filters: AuditFilters,
		viewed: readonly LedgerRow[],
		unit: 'row' | 'file'
	): Nothing | undefined {
		if (shown > 0) return undefined;
		const chat = this.#me.admin;
		if (ever === 0)
			return unit === 'row'
				? {
						kind: 'none-yet',
						title: 'No changes yet',
						text: 'Every change to the records leaves a row here: who made it, when, what it was before and after, the run that made it and the file behind it. A row is never edited or deleted. The first one comes from the chat.',
						clear: false,
						chat
					}
				: {
						kind: 'none-yet',
						title: 'No files yet',
						text: 'Every file or photo sent in the chat is kept here before anything reads it, with the change it fed. Each one opens through a link that lasts five minutes.',
						clear: false,
						chat
					};
		const today = this.#listDay;
		const set = [filters.who, filters.record, filters.range.kind === 'week' ? null : filters.range].filter(
			(f) => f !== null
		).length;
		const things = unit === 'row' ? 'rows' : 'files';
		const by =
			filters.who === null
				? ''
				: unit === 'row'
					? ` by ${this.#name(filters.who)}`
					: ` sent by ${this.#name(filters.who)}`;
		const of = filters.record === null ? '' : ` for ${this.#recordName(filters.record)}`;
		const title = `No ${things}${by}${of}${rangePhrase(filters.range, today)}`;
		let pointer = '';
		if (filters.who !== null && unit === 'row') {
			const last = viewed.find((r) => r.who === filters.who);
			const member = this.#member(filters.who);
			if (last && member)
				pointer = `${member.name}’s last row is #${String(last.id)}, on ${dayLabel(last.at)}: ${last.gist}. `;
		}
		const matches =
			set > 1 ? `these ${set === 2 ? 'two' : 'three'} filters match no ${unit}` : `this filter matches no ${unit}`;
		const widen: Nothing['widen'] =
			filters.range.kind === 'week'
				? { label: 'Show all time', range: { kind: 'all' } }
				: filters.range.kind === 'all'
					? undefined
					: { label: 'Show the last 7 days', range: { kind: 'week' } };
		return {
			kind: 'filtered',
			title,
			text: `${pointer}Nothing is hidden; ${matches}.`,
			widen,
			clear: true,
			chat: false
		};
	}

	#alert(): ChainAlert | undefined {
		if (this.moment !== 'chain' || this.#empty) return undefined;
		return {
			title: 'The audit chain did not pass its weekly check',
			text: `${dayLabel(this.#l.checks.next)}, 03:00: row #1843 does not follow row #1842 as recorded, so a row may have been edited or removed. Rows up to #1842 are intact. ${this.#l.owner.name} has been told in the chat and by email.`,
			row: 1843
		};
	}

	#menus(
		ranged: readonly { who: string; record: string }[],
		byWho: readonly { record: string }[],
		filters: AuditFilters,
		unit: 'row' | 'file'
	): FilterMenus {
		const today = this.#listDay;
		const heading = rangeHeading(filters.range, today);
		const people = this.#l.members.filter((m) => unit === 'row' || m.id !== MYPAISA.id);
		const who: MenuChoice[] = [
			{ id: '', label: 'Everyone', count: ranged.length },
			...people.map((m) => ({
				id: m.id,
				label: m.name,
				sub: m.menuRole,
				count: ranged.filter((r) => r.who === m.id).length
			}))
		];
		const counts = new Map<string, number>();
		for (const r of byWho) counts.set(r.record, (counts.get(r.record) ?? 0) + 1);
		const records = [...counts.entries()]
			.sort(([a], [b]) => Number(a.startsWith('file:')) - Number(b.startsWith('file:')))
			.map(([id, count]) => ({ id, label: this.#recordName(id), count }));
		const mine = this.#l.records.filter((r) => this.#sees(r.owners));
		const files = this.#files();
		const everything: MenuChoice[] = [
			// MA-309: a deleted record stays in this list, with its rows and files, for good
			...mine.map((r) => ({ id: r.id, label: this.#household.isDeleted(r.id) ? `${r.name} · deleted` : r.name })),
			...files.map((f) => ({ id: `file:${f.id}`, label: f.name }))
		];
		const changed = unit === 'row' ? 'Changed' : 'Sent';
		const { from, to } = rangeDays(filters.range, today);
		return {
			whoHeading: `${unit === 'row' ? 'Who made the change' : 'Who sent the file'} · ${unit}s ${heading}`,
			who,
			recordsHeading: `${changed}${filters.who === null ? '' : ` by ${this.#name(filters.who)}`} ${heading}`,
			records,
			everything,
			everythingLabel: `All ${counted(mine.length, 'record')} and ${counted(files.length, 'file')}`,
			ranges: ranges(today),
			from: from === '0000-01-01' ? (this.#rows().at(-1)?.at.slice(0, 10) ?? today) : from,
			to
		};
	}

	// ---------- Audit: one row ----------

	row(id: number): Promise<RowDetail> {
		return this.#gate(() => this.#row(id), 'row');
	}

	#row(id: number): RowDetail {
		const r = this.#rows().find((x) => x.id === id);
		if (!r) {
			if (this.#l.rows.some((x) => x.id === id && this.#here(x))) throw new NotYours();
			throw new Error(NOT_FOUND);
		}
		const member = this.#member(r.who);
		const facts: RowDetail['facts'] = [
			{ label: 'Who', value: `${member?.name ?? r.who} · ${member?.role ?? ''}` },
			{ label: 'When', value: when(r.at) },
			{ label: 'Through', value: r.through },
			...(r.recordedAs ? [{ label: 'Recorded as', value: r.recordedAs, code: true }] : []),
			this.#chain(r.id)
		];
		const gone = this.#household.isDeleted(r.record) ? this.#deletedBy(r.record) : undefined;
		const deleted = gone
			? gone.id === r.id
				? undefined
				: `This record was deleted on ${dayLabel(gone.at)}, row #${String(gone.id)}. Its rows and its files are kept for good, and its files still open.`
			: this.#deleted(r.record) && r.id !== 1848
				? `This record was deleted on ${dayLabel(this.today)}, row #1848. Its rows and its file are kept for good, and the file still opens.`
				: undefined;
		// MA-309: an admin restores a deleted record in the chat, never here: the chat opens with the restore drafted
		const restore = gone && this.#me.admin ? `restore ${this.#recordName(r.record)}` : undefined;
		const file = r.file ? this.#allFiles().find((f) => f.id === r.file) : undefined;
		return {
			id: r.id,
			heading: r.heading,
			about: r.about,
			deleted,
			fields: r.fields ?? [],
			note: r.note,
			facts,
			run: r.run,
			file: file && this.#sees(file.owners) ? this.#card(file) : undefined,
			noFile: r.noFile,
			...(restore ? { restore } : {})
		};
	}

	#chain(id: number): RowDetail['facts'][number] {
		const prev = `#${String(id - 1)}`;
		const { last, next } = this.#l.checks;
		if (this.moment !== 'chain')
			return { label: 'Chain', value: `Follows ${prev} · intact at the last check, ${dayLabel(last)}` };
		if (id === 1843)
			return { label: 'Chain', value: `Does not follow ${prev} · failed the check of ${dayLabel(next)}`, bad: true };
		if (id < 1843) return { label: 'Chain', value: `Follows ${prev} · intact at the check of ${dayLabel(next)}` };
		return { label: 'Chain', value: `Follows ${prev} · after the break at #1843` };
	}

	#facts(f: LedgerFile): string {
		return facts(f.kind, f.shape, sizeLabel(f.kb));
	}

	#card(f: LedgerFile): FileCard {
		return {
			id: f.id,
			name: f.name,
			tile: f.tile,
			picture: f.picture,
			facts: this.#facts(f),
			sent: `Sent by ${this.#name(f.sentBy)} in the chat · ${whenShort(f.at)}`
		};
	}

	// ---------- Audit: Files ----------

	files(view: string, filters: AuditFilters): Promise<FileList> {
		return this.#gate(() => this.#filesList(view, filters), 'list');
	}

	#fileRecords(f: LedgerFile): string[] {
		const fed = f.fed ? this.#anyRow(f.fed.row)?.record : undefined;
		return [`file:${f.id}`, ...(fed ? [fed] : [])];
	}

	#filesList(view: string, filters: AuditFilters): FileList {
		const today = this.#listDay;
		const all = this.#files();
		const viewed = all.filter((f) => this.#inView(f.owners, view));
		const ranged = viewed.filter((f) => inRange(f.at, filters.range, today));
		const byWho = ranged.filter((f) => filters.who === null || f.sentBy === filters.who);
		const files = byWho.filter((f) => filters.record === null || this.#fileRecords(f).includes(filters.record));
		const kb = files.reduce((t, f) => t + f.kb, 0);
		const items = files.map((f) => this.#fileItem(f));
		const by = filters.who === null ? '' : ` sent by ${this.#name(filters.who)}`;
		const of = filters.record === null ? '' : ` for ${this.#recordName(filters.record)}`;
		const phrase = `${by}${of}${rangePhrase(filters.range, today)}`;
		const sub = `${this.#me.admin ? 'Every change to the records, newest first' : 'Every change to your records and the household’s'} · ${this.#clockLabel()} · Illustrative`;
		const records = byWho.flatMap((f) => this.#fileRecords(f).map((record) => ({ record })));
		return {
			sub,
			count:
				all.length === 0
					? 'No files yet'
					: `${counted(files.length, 'file')}${phrase}${files.length ? ` · ${sizeLabel(kb)} kept · newest first` : ''}`,
			short: `${rangeLabel(filters.range, today)} · ${counted(files.length, 'file')}${files.length ? ` · ${sizeLabel(kb)}` : ''}`,
			total: files.length,
			days: byDay(items, (i) => all.find((f) => f.id === i.id)?.at ?? '', today, 'file'),
			nothing: this.#nothing(all.length, files.length, filters, [], 'file'),
			alert: this.#alert(),
			menus: this.#menus(
				ranged.map((f) => ({ who: f.sentBy, record: `file:${f.id}` })),
				records,
				filters,
				'file'
			),
			first: files[0]?.id
		};
	}

	#openings(f: LedgerFile): LedgerRow[] {
		return this.#rows().filter((r) => r.how === 'opened' && r.file === f.id);
	}

	#openedLabel(n: number): string {
		if (n === 0) return 'Not opened yet';
		if (n === 1) return 'Opened once';
		if (n === 2) return 'Opened twice';
		return `Opened ${String(n)} times`;
	}

	#fileItem(f: LedgerFile): FileItem {
		const n = this.#openings(f).length;
		return {
			...this.#card(f),
			time: time(f.at),
			line: `${facts(f.kind, f.shape, sizeLabel(f.kb))} · sent by ${this.#name(f.sentBy)}, ${time(f.at)}`,
			fed: f.fed ? `Fed: ${f.fed.what}` : f.chat?.unread ? UNREAD_LINE : `Fed nothing: ${f.fedNothing ?? ''}`,
			opened: n > 0 ? this.#openedLabel(n) : undefined
		};
	}

	file(id: string): Promise<FileDetail> {
		return this.#gate(() => this.#file(id), 'row');
	}

	#visibleFile(id: string): LedgerFile {
		const f = (this.#empty ? this.#chatFiles() : this.#allFiles()).find((x) => x.id === id && this.#here(x));
		if (!f) throw new Error(NOT_FOUND);
		if (!this.#sees(f.owners)) throw new NotYours();
		return f;
	}

	#file(id: string): FileDetail {
		const f = this.#visibleFile(id);
		const sender = this.#member(f.sentBy);
		const openings = this.#openings(f);
		const fedRow = f.fed ? this.#anyRow(f.fed.row) : undefined;
		return {
			...this.#card(f),
			kind: f.kind,
			pages: f.pages,
			shape: f.shape,
			facts2: [
				{ label: 'Sent by', value: `${sender?.name ?? f.sentBy} · ${sender?.role ?? ''}` },
				{ label: 'When', value: when(f.at) },
				{
					label: 'Where',
					value: `In the chat · kept before anything read it${f.keptRow > 0 ? `, row #${String(f.keptRow)}` : ''}`
				},
				...(f.chat ? [{ label: 'Read by', value: f.chat.readBy }] : [])
			],
			fed: f.fed
				? { title: 'What it fed', text: f.fed.what, row: f.fed.row }
				: f.chat?.unread
					? { title: 'What it fed', text: 'Nothing yet' }
					: { title: 'What it fed', text: `Nothing: ${f.fedNothing ?? ''}` },
			...(f.chat?.unread ? { unread: this.#unread(f) } : {}),
			openings: openings.map((r) => ({ row: r.id, text: `${whenShort(r.at)} · ${this.#name(r.who)}` })),
			openingsTitle: this.#openedLabel(openings.length),
			read: f.read,
			viewerFacts: `${this.#facts(f)} · sent by ${this.#name(f.sentBy)}, ${dayLabel(f.at)} ${time(f.at)}`,
			fedLine: f.fed && fedRow ? `Row #${String(f.fed.row)} · ${whenShort(fedRow.at)} · ${f.fed.line}` : undefined,
			kept:
				f.fed || f.chat?.unread
					? undefined
					: {
							title: 'Kept all the same',
							text: `Row #${String(f.keptRow)} · ${whenShort(f.at)} · kept before anything read it, as every file is.`
						}
		};
	}

	/** The stub's own copy of the file, drawn for the design (static/audit/files/). */
	#url(f: LedgerFile): string {
		return `/audit/files/${f.name}`;
	}

	open(id: string): Promise<FileOpening> {
		if (this.#scenario.loading) return new Promise<FileOpening>(() => undefined);
		return new Promise<FileOpening>((resolve) => {
			const f = this.#visibleFile(id);
			const scripted = this.#scripted.get(id);
			if (scripted) {
				this.#scripted.delete(id);
				resolve({
					row: scripted.row,
					at: scripted.at,
					until: scripted.until,
					msLeft: scripted.ended ? 0 : FIVE_MINUTES,
					url: this.#url(f)
				});
				return;
			}
			const row = this.#nextRow();
			const run = this.#nextRun();
			const at = this.clock;
			const [h = 0, m = 0] = time(at).split(':').map(Number);
			const end = h * 60 + m + 5;
			const until = `${String(Math.floor(end / 60) % 24).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
			this.#opened.push({
				id: row,
				at,
				who: this.#me.id,
				how: 'opened',
				title: `${f.name} · opened`,
				opening: true,
				line: 'From Audit',
				record: `file:${f.id}`,
				owners: f.owners,
				heading: 'File opened',
				about: `${f.name} · ${this.#facts(f)}`,
				through: `Audit, through a five-minute link (to ${until})`,
				run: {
					id: run,
					title: `Run ${run} · a file link`,
					line: [`No model was involved. The api checked ${this.#me.name}’s role, then made the link.`]
				},
				file: f.id,
				gist: `${f.name} opened`
			});
			resolve({ row, at: time(at), until, msLeft: FIVE_MINUTES, url: this.#url(f) });
		});
	}

	// ---------- Activity ----------

	#runs(): LedgerRun[] {
		const runs = this.#l.runsToday.filter((r) => this.#here(r) && r.until !== this.moment);
		if (!this.#empty) return runs;
		return runs.filter((r) => r.id === 'r-1230' || r.out === 'Due');
	}

	/** Another member's words never show: only the cost and the tools of their run. */
	#shown(r: LedgerRun): LedgerRun {
		if (!r.words || r.by === this.#me.id || r.by === undefined) return r;
		return { ...r, sub: ['Their words stay theirs; the cost and the tools show'] };
	}

	activity(mine: boolean): Promise<Activity> {
		return this.#gate(() => this.#activity(mine), 'list');
	}

	#activity(mine: boolean): Activity {
		const all = this.#runs();
		const runs = (mine ? all.filter((r) => r.by === this.#me.id) : all).map((r) => this.#shown(r));
		const done = runs.filter((r) => r.out === 'Done' || r.out === 'Saved').length;
		const failed = runs.filter((r) => r.out === 'Failed').length;
		const due = runs.filter((r) => r.out === 'Due').length;
		const cost = usd(
			sumMoney(
				runs.flatMap((r) => (r.cost ? [r.cost] : [])),
				2
			)
		);
		const parts = [
			`${String(done)} done`,
			...(failed ? [`${String(failed)} failed`] : []),
			...(due ? [`${String(due)} due`] : [])
		];
		const evening = this.moment === 'evening';
		const l = this.#l;
		const alarms = evening
			? [
					{
						title: 'A job failed: Prices',
						text: `${dayLabel(l.today)}, 21:00 · closed 33 s later by the second try · sent to ${l.owner.name} in the chat and by email`,
						out: 'Closed'
					}
				]
			: [];
		const day = this.moment === 'chain' ? l.today : this.today;
		return {
			sub: `What MyPaisa did today, ${dayLabel(day)}, to ${time(this.#clocks[this.moment === 'chain' ? 'now' : this.moment])} · UK time · Illustrative`,
			count: `${counted(runs.length, 'run')}${mine ? ' of yours' : ''}, as the day went · costs from the API’s own token counts`,
			day: 'Today',
			date: dayLabel(day),
			listHead: [`${parts.join(' · ')} · `, cost, ' so far'],
			runs,
			alarms,
			spend: l.spend,
			jobs: evening ? l.jobs.evening : l.jobs.now,
			jobsNote: alarms.length
				? `${counted(alarms.length, 'alarm')} in the last 7 days`
				: 'no alarms in the last 7 days',
			prices: this.#empty ? [] : l.prices,
			pricesHead: this.#empty ? 'none yet' : `${String(l.prices.length)} of ${String(l.prices.length)} current`,
			pricesNote: this.#empty
				? ['No holding with a market price is recorded yet. Prices are read at 07:00 and 21:00.']
				: [
						'Read today at 07:00; next today at 21:00. A price older than its last session is marked {stale} with its date, and raises an alarm after two days.',
						`The other ${String(l.records.length - l.prices.length)} records are not priced by these runs: they are valued by hand, by their contract or from a statement.`
					]
		};
	}

	run(id: string): Promise<RunDetail> {
		return this.#gate(() => this.#run(id), 'row');
	}

	#run(id: string): RunDetail {
		const today = this.#runs().find((r) => r.id === id);
		const drawn = this.#l.runDetails[id];
		const rows = this.#rows().filter((r) => 'id' in r.run && r.run.id === id);
		if (!today && rows.length === 0) {
			if (this.#l.rows.some((r) => 'id' in r.run && r.run.id === id && this.#here(r)) || drawn) throw new NotYours();
			throw new Error(NOT_FOUND);
		}
		if (drawn && (today?.by === undefined || today.by === this.#me.id || !today.words)) return drawn;
		if (today) return this.#runFromList(this.#shown(today), rows);
		return this.#runFromRows(id, rows);
	}

	#changed(rows: readonly LedgerRow[]): RunDetail['changed'] {
		const changes = rows.filter((r) => !r.opening);
		if (changes.length === 0) return { rows: [], none: 'No audit row: nothing in the records changed.' };
		return {
			rows: changes.map((r) => ({
				row: r.id,
				text: [
					`Row #${String(r.id)} · ${r.title}`,
					...(r.change ? [' · ', ...this.#value(r.change.before), ' → ', ...this.#value(r.change.after)] : [])
				]
			}))
		};
	}

	#value(v: string | Money): Words {
		return [v];
	}

	#runFromList(r: LedgerRun, rows: readonly LedgerRow[]): RunDetail {
		const job = r.by === undefined;
		const summary: RunDetail['summary'] = [
			{ label: 'Trigger', value: [job ? `The ${r.time} schedule` : `${this.#name(r.by ?? '')} at ${r.time}`] },
			...(r.meta ? [{ label: 'Model and time', value: [r.meta] }] : []),
			...(r.tools ? [{ label: 'Tools', value: [r.tools] }] : []),
			{ label: 'Outcome', value: [r.out === 'Due' ? 'Not run yet' : r.out] },
			...(r.cost ? [{ label: 'Cost', value: [r.cost] }] : [])
		];
		return {
			id: r.id,
			heading: `${r.name}, ${r.time}`,
			about: `${dayLabel(this.today)} · ${r.out === 'Due' ? 'scheduled' : `run ${r.id}`}`,
			out: r.out,
			summary,
			changed: rows.length > 0 ? this.#changed(rows) : { rows: [], none: this.#noRows(r) }
		};
	}

	#noRows(r: LedgerRun): string {
		if (r.by === undefined) return 'No audit row: a job rebuilds views and reads prices; it changes no record.';
		const hidden = this.#l.rows.some((x) => this.#here(x) && 'id' in x.run && x.run.id === r.id);
		return hidden
			? 'Its rows are for another member’s own records, so they are not listed here.'
			: 'No audit row: nothing in the records changed.';
	}

	#runFromRows(id: string, rows: readonly LedgerRow[]): RunDetail {
		const first = rows.at(-1);
		if (!first) throw new Error(NOT_FOUND);
		const line = 'id' in first.run ? first.run : undefined;
		const title = line?.title.replace(/^Run r-\d+ · /, '') ?? 'Run';
		return {
			id,
			heading: `${title}, ${time(first.at)}`,
			about: `${dayLabel(first.at)} · run ${id}`,
			out: 'Saved',
			summary: [
				{ label: 'When', value: [whenShort(first.at)] },
				{ label: 'What it did', value: line?.line ?? [] },
				...(line?.tools ? [{ label: 'Tools', value: [line.tools] }] : []),
				{
					label: 'Outcome',
					value: [`Saved · audit row${rows.length > 1 ? 's' : ''} ${rows.map((r) => `#${String(r.id)}`).join(' and ')}`]
				}
			],
			changed: this.#changed(rows)
		};
	}
}

/** The ledger behind Audit, Files and Activity on stub data (MA-184): `docs/design/reviews/MA-184/audit/ledger.json`
 * (the nine rows of the last 7 days, the five files, the day's eleven runs, runs r-1235, r-1227 and r-1238), with the
 * illustrative additions `Web v4 · Audit, activity and files 1a` names on its first page (the spreadsheet, run r-1227's
 * calls, row #1402, Infosys deleted, the 21:00 Prices run failing once, the chain failing its next weekly check). The
 * household and every figure are `docs/design/figures/household-v4.json`'s; the clock is Mon 26 Oct 2026, 10:05.
 * Every name, figure, file and run here is illustrative. `./audit.test.ts` holds the sums the boards state. */
import type { How, Money, ReadFromFile, RunDetail, RunItem, Value, Words } from '#lib/api/audit.ts';

export const gbp = (amount: string): Money => ({ amount, currency: 'GBP' });
export const inr = (amount: string): Money => ({ amount, currency: 'INR' });
export const usd = (amount: string, places: 0 | 2 | 3 = 2): Money => ({ amount, currency: 'USD', places });

/** Which of the board's moments the stub opens on (`?audit=` in the address, `./audit.ts`). */
export type Moment = 'now' | 'later' | 'evening' | 'chain' | 'ended';

export interface LedgerMember {
	id: string;
	name: string;
	/** "owner", "member", "the schedule". */
	role: string;
	/** The menu's second line: "owner", "member", "the schedule and the jobs". */
	menuRole: string;
	admin: boolean;
	/** For the empty state's pointer: "Her last row is #1840". */
	pronoun: string;
}

/** The household's owner and its one admin: whom the stub signs in as when it is told no one else. */
export const OWNER: LedgerMember = {
	id: 'arun',
	name: 'Arun',
	role: 'owner',
	menuRole: 'owner',
	admin: true,
	pronoun: 'His'
};

export const MEMBERS: readonly LedgerMember[] = [
	OWNER,
	{ id: 'asha', name: 'Asha', role: 'member', menuRole: 'member', admin: false, pronoun: 'Her' },
	{
		id: 'mypaisa',
		name: 'MyPaisa',
		role: 'the schedule',
		menuRole: 'the schedule and the jobs',
		admin: false,
		pronoun: 'Its'
	}
];

/** The household's 21 records (household-v4.json's 20 and the Monzo savings added at 09:41), by the short name the
 * Record menu lists, with whose they are. */
export const RECORDS: readonly { id: string; name: string; owners: readonly string[] }[] = [
	{ id: 'balanced', name: 'Balanced (BlackRock MyMap 5)', owners: ['arun'] },
	{ id: 'nasdaq', name: 'NASDAQ 100 ETF', owners: ['asha'] },
	{ id: 'robotics', name: 'Robotics ETF', owners: ['arun'] },
	{ id: 'silver', name: 'Silver ETC', owners: ['arun'] },
	{ id: 'pot', name: 'Monzo pot', owners: ['arun', 'asha'] },
	{ id: 'home', name: 'Home, Reading', owners: ['arun', 'asha'] },
	{ id: 'saver', name: 'Fixed-rate saver · Nationwide', owners: ['asha'] },
	{ id: 'pension_arun', name: 'Workplace pension · Aviva', owners: ['arun'] },
	{ id: 'sipp_asha', name: 'SIPP · Vanguard', owners: ['asha'] },
	{ id: 'pune', name: 'Flat, Pune', owners: ['arun', 'asha'] },
	{ id: 'sbi_fd', name: 'Fixed deposit · SBI', owners: ['arun'] },
	{ id: 'ppf', name: 'PPF · SBI', owners: ['arun'] },
	{ id: 'lic', name: 'LIC Jeevan Anand', owners: ['asha'] },
	{ id: 'ppfas', name: 'Parag Parikh Flexi Cap', owners: ['asha'] },
	{ id: 'infosys', name: 'Infosys', owners: ['arun'] },
	{ id: 'nre', name: 'NRE savings · HDFC', owners: ['arun'] },
	{ id: 'monzo_savings', name: 'Instant access savings · Monzo', owners: ['arun'] },
	{ id: 'mortgage', name: 'Mortgage · Nationwide', owners: ['arun', 'asha'] },
	{ id: 'car', name: 'Car loan · Close Brothers', owners: ['arun'] },
	{ id: 'hdfc', name: 'Home loan · HDFC (Pune flat)', owners: ['arun'] },
	{ id: 'card', name: 'Barclaycard', owners: ['arun'] }
];

/** Preferences are rows too; they are not records, so the full list does not count them. */
export const PREFERENCES: readonly { id: string; name: string; owners: readonly string[] }[] = [
	{ id: 'quiet_asha', name: 'Quiet hours', owners: ['asha'] }
];

export type RunLine = { id: string; title: string; line: Words; tools?: string } | { gone: string; title: string };

export interface LedgerRow {
	id: number;
	at: string;
	who: string;
	how: How;
	title: string;
	opening?: boolean;
	line?: string;
	change?: { label?: string; before: Value; after: Value };
	/** A record's id, or `file:<id>` for a file's own rows. */
	record: string;
	owners: readonly string[];
	heading: string;
	about: string;
	fields?: readonly { field: string; before: Value; after: Value }[];
	note?: Words;
	through: string;
	recordedAs?: string;
	run: RunLine;
	file?: string;
	noFile?: string;
	/** For the empty state's pointer: "her quiet hours". */
	gist: string;
	/** Only from this moment on (the spreadsheet and Infosys deleted are a few minutes on). */
	from?: Moment;
}

const FILE_LINK_RUN = (id: string, who: string): RunLine => ({
	id,
	title: `Run ${id} · a file link`,
	line: [`No model was involved. The api checked ${who}’s role, then made the link.`]
});

const CAS_RUN: RunLine = {
	id: 'r-1227',
	title: 'Run r-1227 · Chat · Arun',
	line: ['Sun 25 Oct, 19:18 to 19:20 · the statement read, drafted and proposed'],
	tools: 'extract_document → draft_record → propose_change'
};

const INFY_RUN: RunLine = {
	id: 'r-1166',
	title: 'Run r-1166 · Chat · Arun',
	line: ['Sat 17 Oct, 11:32 to 11:33 · the screenshot read, drafted and proposed'],
	tools: 'extract_document → draft_record → propose_change'
};

export const ROWS: readonly LedgerRow[] = [
	{
		id: 1848,
		at: '2026-10-26T10:12',
		who: 'arun',
		how: 'chat',
		title: 'Infosys · deleted',
		change: { before: 'Active', after: 'Deleted' },
		record: 'infosys',
		owners: ['arun'],
		heading: 'Record deleted',
		about: 'Infosys · share · Demat · Zerodha · Arun, all of it',
		fields: [
			{ field: 'Status', before: 'Active', after: 'Deleted' },
			{ field: 'Counted in the totals', before: 'Yes', after: 'No' }
		],
		note: [
			'Hidden from every view, total and Projection run. Its events, its rows and its file are kept, and it can be restored in the chat.'
		],
		through: 'Asked for in the chat, Confirm, then the second check',
		run: {
			id: 'r-1243',
			title: 'Run r-1243 · Chat · Arun',
			line: ['Mon 26 Oct, 10:11 to 10:12 · the delete drafted, proposed, and confirmed behind the second check'],
			tools: 'propose_change'
		},
		noFile: 'No file is behind this change: it was asked for in the chat.',
		gist: 'Infosys deleted',
		from: 'later'
	},
	{
		id: 1847,
		at: '2026-10-26T10:06',
		who: 'arun',
		how: 'opened',
		title: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · opened',
		opening: true,
		line: 'From Audit',
		record: 'file:xlsx',
		owners: ['arun'],
		heading: 'File opened',
		about: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · Spreadsheet · 2 sheets · 64 KB',
		through: 'Audit, through a five-minute link (to 10:11)',
		run: FILE_LINK_RUN('r-1241', 'Arun'),
		file: 'xlsx',
		gist: 'the Zerodha spreadsheet opened',
		from: 'later'
	},
	{
		id: 1846,
		at: '2026-10-26T10:02',
		who: 'arun',
		how: 'opened',
		title: 'CAS-Oct-2026.pdf · opened',
		opening: true,
		line: 'From Audit',
		record: 'file:cas',
		owners: ['asha'],
		heading: 'File opened',
		about: 'CAS-Oct-2026.pdf · PDF · 4 pages · 212 KB',
		through: 'Audit, through a five-minute link (to 10:07)',
		run: FILE_LINK_RUN('r-1240', 'Arun'),
		file: 'cas',
		gist: 'CAS-Oct-2026.pdf opened'
	},
	{
		id: 1845,
		at: '2026-10-26T09:52',
		who: 'arun',
		how: 'in_place',
		title: 'Home, Reading · value',
		change: { before: gbp('415000'), after: gbp('428000') },
		record: 'home',
		owners: ['arun', 'asha'],
		heading: 'Value corrected',
		about: 'Home, Reading · property · joint, 50% each',
		fields: [
			{ field: 'Value', before: gbp('415000'), after: gbp('428000') },
			{ field: 'Basis', before: 'Valuation, Thu 30 Apr 2026', after: 'Your estimate, Mon 26 Oct 2026' }
		],
		through: 'Corrected in place on Assets, then Save',
		recordedAs: 'via: inline_edit',
		run: {
			id: 'r-1238',
			title: 'Run r-1238 · the write service',
			line: ['No model was involved. The figure was checked against the property kind, then saved with this row.']
		},
		noFile: 'No file is behind this change: the figure was typed.',
		gist: 'Home, Reading corrected'
	},
	{
		id: 1844,
		at: '2026-10-26T09:41',
		who: 'arun',
		how: 'chat',
		title: 'Instant access savings · Monzo · added',
		change: { before: 'No record', after: gbp('5000') },
		record: 'monzo_savings',
		owners: ['arun'],
		heading: 'Record added',
		about: 'Instant access savings · Monzo · savings account · Arun, all of it',
		fields: [{ field: 'Balance', before: 'No record', after: gbp('5000') }],
		through: 'A typed sentence in the chat, then Confirm',
		run: {
			id: 'r-1235',
			title: 'Run r-1235 · Chat · Arun',
			line: ['Sonnet 5.5 · 3 calls · 4.3k tokens · ', usd('0.03'), ' · 68 s, 61 of them waiting for Arun'],
			tools: 'draft_record → ask_user → propose_change'
		},
		noFile: 'No file is behind this change: the figure was typed.',
		gist: 'the Monzo savings added'
	},
	{
		id: 1843,
		at: '2026-10-25T19:24',
		who: 'arun',
		how: 'opened',
		title: 'CAS-Oct-2026.pdf · opened',
		opening: true,
		line: 'From the chat’s Source button',
		record: 'file:cas',
		owners: ['asha'],
		heading: 'File opened',
		about: 'CAS-Oct-2026.pdf · PDF · 4 pages · 212 KB',
		through: 'The Source button on the chat’s card, through a five-minute link',
		run: FILE_LINK_RUN('r-1228', 'Arun'),
		file: 'cas',
		gist: 'CAS-Oct-2026.pdf opened'
	},
	{
		id: 1842,
		at: '2026-10-25T19:20',
		who: 'arun',
		how: 'file',
		title: 'Parag Parikh Flexi Cap · 46 SIP instalments',
		change: { label: 'Invested:', before: 'Not recorded', after: inr('460000') },
		record: 'ppfas',
		owners: ['asha'],
		heading: '46 SIP instalments added',
		about: 'Parag Parikh Flexi Cap · Direct Growth · Asha’s · MF folio · CAMS',
		fields: [
			{ field: 'SIP instalments', before: '0', after: '46' },
			{ field: 'Invested', before: 'Not recorded', after: inr('460000') }
		],
		note: [
			inr('10000'),
			' on the 10th of each month, Tue 10 Jan 2023 to Sat 10 Oct 2026. 46 × ',
			inr('10000'),
			' = ',
			inr('460000'),
			'.'
		],
		through: 'A statement sent in the chat, then Confirm',
		run: CAS_RUN,
		file: 'cas',
		gist: 'the CAS statement’s 46 instalments'
	},
	{
		id: 1841,
		at: '2026-10-25T19:18',
		who: 'arun',
		how: 'file',
		title: 'CAS-Oct-2026.pdf · kept',
		line: 'PDF · 4 pages · 212 KB · sent in the chat',
		record: 'file:cas',
		owners: ['asha'],
		heading: 'File kept',
		about: 'CAS-Oct-2026.pdf · PDF · 4 pages · 212 KB',
		through: 'Sent in the chat; kept before anything read it',
		run: CAS_RUN,
		file: 'cas',
		gist: 'CAS-Oct-2026.pdf kept'
	},
	{
		id: 1840,
		at: '2026-10-24T21:14',
		who: 'asha',
		how: 'chat',
		title: 'Quiet hours · Asha’s preference',
		change: { before: 'None set', after: 'After 9 pm' },
		record: 'quiet_asha',
		owners: ['asha'],
		heading: 'Preference set',
		about: 'Quiet hours · Asha’s own preference',
		fields: [{ field: 'No notifications', before: 'None set', after: 'After 9 pm' }],
		through: 'A typed sentence in the chat, then Confirm',
		run: {
			id: 'r-1221',
			title: 'Run r-1221 · Chat · Asha',
			line: ['Her words stay hers; the run’s cost and tools are in Activity.']
		},
		noFile: 'No file is behind this change: it was asked for in the chat.',
		gist: 'her quiet hours'
	},
	{
		id: 1839,
		at: '2026-10-20T09:14',
		who: 'arun',
		how: 'check_in',
		title: 'Barclaycard · balance owed',
		change: { before: gbp('1240'), after: gbp('0') },
		record: 'card',
		owners: ['arun'],
		heading: 'Check-in answered',
		about: 'Barclaycard · credit card · Arun',
		fields: [{ field: 'Balance owed', before: gbp('1240'), after: gbp('0') }],
		note: ['The 1 Oct statement, answered Paid in full.'],
		through: 'A check-in card’s answer in the chat',
		run: {
			id: 'r-1198',
			title: 'Run r-1198 · Check-ins',
			line: ['No model was involved. The card’s answer was saved with this row.']
		},
		noFile: 'No file is behind this change: it was a check-in’s answer.',
		gist: 'the Barclaycard paid in full'
	},
	{
		id: 1838,
		at: '2026-10-20T09:00',
		who: 'mypaisa',
		how: 'schedule',
		title: 'Car loan · Close Brothers · balance owed',
		change: { before: gbp('9232'), after: gbp('8939') },
		record: 'car',
		owners: ['arun'],
		heading: 'Payment assumed',
		about: 'Car loan · Close Brothers · car loan · Arun',
		fields: [
			{ field: 'Balance owed', before: gbp('9232'), after: gbp('8939') },
			{ field: 'Payments made', before: '19 of 48', after: '20 of 48' }
		],
		note: [gbp('347'), ' on the 20th, assumed paid because the loan is on autopay.'],
		through: 'The schedule: an autopay payment assumed paid',
		run: {
			id: 'r-1197',
			title: 'Run r-1197 · Autopay',
			line: ['No model was involved. The schedule assumed the payment made, as the loan is on autopay.']
		},
		noFile: 'No file is behind this change: the schedule made it.',
		gist: 'the car loan’s autopay'
	},
	{
		id: 1837,
		at: '2026-10-18T16:40',
		who: 'arun',
		how: 'file',
		title: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · kept',
		line: 'Spreadsheet · 2 sheets · 64 KB · sent in the chat',
		record: 'file:xlsx',
		owners: ['arun'],
		heading: 'File kept',
		about: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · Spreadsheet · 2 sheets · 64 KB',
		note: ['Nothing was confirmed from it: Arun cancelled the card made from it, so no record changed.'],
		through: 'Sent in the chat; kept before anything read it',
		run: {
			id: 'r-1181',
			title: 'Run r-1181 · Chat · Arun',
			line: ['Sun 18 Oct, 16:40 to 16:42 · the spreadsheet read and drafted; the card was cancelled'],
			tools: 'extract_document → draft_record'
		},
		file: 'xlsx',
		gist: 'the Zerodha spreadsheet kept',
		from: 'later'
	},
	{
		id: 1836,
		at: '2026-10-17T11:33',
		who: 'arun',
		how: 'file',
		title: 'Infosys · added',
		change: { before: 'No record', after: '120' },
		record: 'infosys',
		owners: ['arun'],
		heading: 'Record added',
		about: 'Infosys · share · Demat · Zerodha · Arun, all of it',
		fields: [{ field: 'Shares', before: 'No record', after: '120' }],
		through: 'A screenshot sent in the chat, then Confirm',
		run: INFY_RUN,
		file: 'infy',
		gist: 'Infosys added'
	},
	{
		id: 1835,
		at: '2026-10-17T11:32',
		who: 'arun',
		how: 'file',
		title: 'Infosys-holding.png · kept',
		line: 'Screenshot · 1170 × 2532 · 384 KB · sent in the chat',
		record: 'file:infy',
		owners: ['arun'],
		heading: 'File kept',
		about: 'Infosys-holding.png · Screenshot · 1170 × 2532 · 384 KB',
		through: 'Sent in the chat; kept before anything read it',
		run: INFY_RUN,
		file: 'infy',
		gist: 'Infosys-holding.png kept'
	},
	{
		id: 1813,
		at: '2026-10-01T20:09',
		who: 'arun',
		how: 'file',
		title: 'SIPP · Vanguard · valued at 30 Sep',
		change: { label: 'Value:', before: 'Not recorded', after: gbp('31250') },
		record: 'sipp_asha',
		owners: ['asha'],
		heading: 'Value recorded',
		about: 'SIPP · Vanguard · Asha’s · UK, pounds',
		fields: [
			{ field: 'Value', before: 'Not recorded', after: gbp('31250') },
			{ field: 'Valued', before: 'Not set', after: 'Wed 30 Sep 2026' }
		],
		through: 'A statement sent in the chat, then Confirm',
		run: {
			id: 'r-1052',
			title: 'Run r-1052 · Chat · Arun',
			line: ['Thu 1 Oct, 20:09 to 20:10 · the statement read, drafted and proposed'],
			tools: 'extract_document → draft_record → propose_change'
		},
		file: 'vanguard',
		gist: 'the Vanguard SIPP valued'
	},
	{
		id: 1812,
		at: '2026-10-01T20:09',
		who: 'arun',
		how: 'file',
		title: 'Vanguard-SIPP-Sep-2026.pdf · kept',
		line: 'PDF · 3 pages · 176 KB · sent in the chat',
		record: 'file:vanguard',
		owners: ['asha'],
		heading: 'File kept',
		about: 'Vanguard-SIPP-Sep-2026.pdf · PDF · 3 pages · 176 KB',
		through: 'Sent in the chat; kept before anything read it',
		run: {
			id: 'r-1052',
			title: 'Run r-1052 · Chat · Arun',
			line: ['Thu 1 Oct, 20:09 to 20:10 · the statement read, drafted and proposed'],
			tools: 'extract_document → draft_record → propose_change'
		},
		file: 'vanguard',
		gist: 'Vanguard-SIPP-Sep-2026.pdf kept'
	},
	{
		id: 1811,
		at: '2026-10-01T20:05',
		who: 'arun',
		how: 'file',
		title: 'Workplace pension · Aviva · valued at 30 Sep',
		change: { label: 'Value:', before: 'Not recorded', after: gbp('86400') },
		record: 'pension_arun',
		owners: ['arun'],
		heading: 'Value recorded',
		about: 'Workplace pension · Aviva · Arun’s · UK, pounds',
		fields: [
			{ field: 'Value', before: 'Not recorded', after: gbp('86400') },
			{ field: 'Valued', before: 'Not set', after: 'Wed 30 Sep 2026' }
		],
		through: 'A statement sent in the chat, then Confirm',
		run: {
			id: 'r-1051',
			title: 'Run r-1051 · Chat · Arun',
			line: ['Thu 1 Oct, 20:05 to 20:06 · the statement read, drafted and proposed'],
			tools: 'extract_document → draft_record → propose_change'
		},
		file: 'aviva',
		gist: 'the Aviva pension valued'
	},
	{
		id: 1810,
		at: '2026-10-01T20:05',
		who: 'arun',
		how: 'file',
		title: 'Aviva-pension-Sep-2026.pdf · kept',
		line: 'PDF · 2 pages · 148 KB · sent in the chat',
		record: 'file:aviva',
		owners: ['arun'],
		heading: 'File kept',
		about: 'Aviva-pension-Sep-2026.pdf · PDF · 2 pages · 148 KB',
		through: 'Sent in the chat; kept before anything read it',
		run: {
			id: 'r-1051',
			title: 'Run r-1051 · Chat · Arun',
			line: ['Thu 1 Oct, 20:05 to 20:06 · the statement read, drafted and proposed'],
			tools: 'extract_document → draft_record → propose_change'
		},
		file: 'aviva',
		gist: 'Aviva-pension-Sep-2026.pdf kept'
	},
	{
		id: 1402,
		at: '2026-03-10T18:42',
		who: 'arun',
		how: 'file',
		title: 'Fixed deposit · SBI · added',
		change: { label: 'Principal:', before: 'No record', after: inr('500000') },
		record: 'sbi_fd',
		owners: ['arun'],
		heading: 'Record added',
		about: 'Fixed deposit · SBI · fixed deposit · Arun, all of it · India, rupees',
		fields: [
			{ field: 'Principal', before: 'No record', after: inr('500000') },
			{ field: 'Rate', before: 'Not set', after: '7.1% a year' },
			{ field: 'Compounding', before: 'Not set', after: 'Quarterly' },
			{ field: 'Opened', before: 'Not set', after: 'Tue 10 Mar 2026' },
			{ field: 'Matures', before: 'Not set', after: 'Sat 10 Mar 2029' },
			{ field: 'At maturity', before: 'Not set', after: 'Ask me' }
		],
		note: [
			'At 7.1% a year, compounded quarterly, ',
			inr('500000'),
			' becomes ',
			inr('617538'),
			' on Sat 10 Mar 2029. Code works that out from the fields above, so it is not a field.'
		],
		through: 'A photo sent in the chat, then Confirm',
		run: {
			gone: 'A run’s record is kept for 90 days, and this row is 230 days old. The row, its figures and its file are kept for good.',
			title: 'The run is no longer kept'
		},
		file: 'fd',
		gist: 'the SBI fixed deposit added'
	},
	{
		id: 1401,
		at: '2026-03-10T18:40',
		who: 'arun',
		how: 'file',
		title: 'SBI-FD-receipt.jpg · kept',
		line: 'Photo · 3024 × 4032 · 1.8 MB · sent in the chat',
		record: 'file:fd',
		owners: ['arun'],
		heading: 'File kept',
		about: 'SBI-FD-receipt.jpg · Photo · 3024 × 4032 · 1.8 MB',
		through: 'Sent in the chat; kept before anything read it',
		run: {
			gone: 'A run’s record is kept for 90 days, and this row is 230 days old. The row, its figures and its file are kept for good.',
			title: 'The run is no longer kept'
		},
		file: 'fd',
		gist: 'SBI-FD-receipt.jpg kept'
	}
];

export interface LedgerFile {
	id: string;
	name: string;
	/** "PDF", "Screenshot", "Photo", "Spreadsheet". */
	kind: string;
	tile: string;
	picture: boolean;
	/** "4 pages", "1170 × 2532", "2 sheets". */
	shape: string;
	/** In KB, as the list writes it; the totals are worked from these. */
	kb: number;
	sentBy: string;
	at: string;
	keptRow: number;
	fed?: { row: number; what: string; line: string };
	/** For a file that fed nothing: the words the list and the detail use. */
	fedNothing?: string;
	owners: readonly string[];
	/** The image of each page, drawn for the stub (static/audit/); none for a file a browser page cannot show. */
	pages: readonly string[];
	read: ReadFromFile;
	from?: Moment;
}

const sip = (month: string): { label: string; value: Money } => ({
	label: `10 ${month} · SIP instalment`,
	value: inr('10000')
});

export const FILES: readonly LedgerFile[] = [
	{
		id: 'cas',
		name: 'CAS-Oct-2026.pdf',
		kind: 'PDF',
		tile: 'PDF',
		picture: false,
		shape: '4 pages',
		kb: 212,
		sentBy: 'arun',
		at: '2026-10-25T19:18',
		keptRow: 1841,
		fed: {
			row: 1842,
			what: '46 SIP instalments added to Parag Parikh Flexi Cap',
			line: 'Parag Parikh Flexi Cap, Asha’s · confirmed by Arun'
		},
		owners: ['asha'],
		pages: ['/audit/cas-1.svg', '/audit/cas-2.svg', '/audit/cas-3.svg', '/audit/cas-4.svg'],
		read: {
			by: 'by code, then confirmed',
			lines: ['Jan 2023', 'Feb 2023', 'Mar 2023', 'Apr 2023', 'May 2023'].map(sip),
			more: { label: 'and 41 more, to 10 Oct 2026', each: [inr('10000'), ' each'] },
			total: { label: '46 instalments', value: inr('460000') }
		}
	},
	{
		id: 'xlsx',
		name: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx',
		kind: 'Spreadsheet',
		tile: 'XLSX',
		picture: false,
		shape: '2 sheets',
		kb: 64,
		sentBy: 'arun',
		at: '2026-10-18T16:40',
		keptRow: 1837,
		fedNothing: 'its card was cancelled',
		owners: ['arun'],
		pages: [],
		read: {
			by: 'by code',
			lines: [],
			text: 'Nothing was confirmed from it: Arun cancelled the card made from it on Sun 18 Oct, so no record changed.'
		},
		from: 'later'
	},
	{
		id: 'infy',
		name: 'Infosys-holding.png',
		kind: 'Screenshot',
		tile: '',
		picture: true,
		shape: '1170 × 2532',
		kb: 384,
		sentBy: 'arun',
		at: '2026-10-17T11:32',
		keptRow: 1835,
		fed: { row: 1836, what: 'Infosys added: 120 shares, Demat · Zerodha', line: 'Infosys, Arun’s · confirmed by Arun' },
		owners: ['arun'],
		pages: ['/audit/infy.svg'],
		read: {
			by: 'by code, then confirmed',
			lines: [
				{ label: 'Infosys · Demat · Zerodha', value: '120 shares' },
				{ label: 'Whose', value: 'Arun, all of it' }
			]
		}
	},
	{
		id: 'vanguard',
		name: 'Vanguard-SIPP-Sep-2026.pdf',
		kind: 'PDF',
		tile: 'PDF',
		picture: false,
		shape: '3 pages',
		kb: 176,
		sentBy: 'arun',
		at: '2026-10-01T20:09',
		keptRow: 1812,
		fed: { row: 1813, what: 'SIPP · Vanguard valued at 30 Sep', line: 'SIPP · Vanguard, Asha’s · confirmed by Arun' },
		owners: ['asha'],
		pages: ['/audit/vanguard-1.svg', '/audit/vanguard-2.svg', '/audit/vanguard-3.svg'],
		read: {
			by: 'by code, then confirmed',
			lines: [{ label: 'Value at Wed 30 Sep 2026', value: gbp('31250') }]
		}
	},
	{
		id: 'aviva',
		name: 'Aviva-pension-Sep-2026.pdf',
		kind: 'PDF',
		tile: 'PDF',
		picture: false,
		shape: '2 pages',
		kb: 148,
		sentBy: 'arun',
		at: '2026-10-01T20:05',
		keptRow: 1810,
		fed: {
			row: 1811,
			what: 'Workplace pension · Aviva valued at 30 Sep',
			line: 'Workplace pension · Aviva, Arun’s · confirmed by Arun'
		},
		owners: ['arun'],
		pages: ['/audit/aviva-1.svg', '/audit/aviva-2.svg'],
		read: {
			by: 'by code, then confirmed',
			lines: [{ label: 'Value at Wed 30 Sep 2026', value: gbp('86400') }]
		}
	},
	{
		id: 'fd',
		name: 'SBI-FD-receipt.jpg',
		kind: 'Photo',
		tile: '',
		picture: true,
		shape: '3024 × 4032',
		kb: 1800,
		sentBy: 'arun',
		at: '2026-03-10T18:40',
		keptRow: 1401,
		fed: { row: 1402, what: 'Fixed deposit · SBI added', line: 'Fixed deposit · SBI, Arun’s · confirmed by Arun' },
		owners: ['arun'],
		pages: ['/audit/fd.svg'],
		read: {
			by: 'by code, then confirmed',
			lines: [
				{ label: 'Principal', value: inr('500000') },
				{ label: 'Rate', value: '7.1% a year' },
				{ label: 'Compounding', value: 'Quarterly' },
				{ label: 'Opened', value: 'Tue 10 Mar 2026' },
				{ label: 'Matures', value: 'Sat 10 Mar 2029' }
			]
		}
	}
];

export interface LedgerRun extends RunItem {
	/** The member the run was for, when it was a member's own (a chat, an edit, a file link). */
	by?: string;
	/** Whose words started it: another member never reads them. */
	words?: boolean;
	from?: Moment;
	/** Replaced from this moment on (the 21:00 Prices run, Due until it runs). */
	until?: Moment;
}

/** The day's runs (ledger.json's runs_today), with the 21:00 Prices run's three runs from the evening on. */
export const RUNS_TODAY: readonly LedgerRun[] = [
	{
		id: 'r-1230',
		time: '01:00',
		name: 'Nightly views',
		sub: ['Net worth, the budget month and what is due, rebuilt from the events'],
		meta: 'No model · 21 s',
		cost: usd('0.00'),
		out: 'Done'
	},
	{
		id: 'r-1231',
		time: '07:00',
		name: 'Prices',
		sub: ['6 of 6 priced at the Fri 23 Oct close, and the ECB rate'],
		meta: 'No model · 9 s',
		cost: usd('0.00'),
		out: 'Done'
	},
	{
		id: 'r-1232',
		time: '08:12',
		name: 'Chat · Asha',
		// the ledger never holds her words: only the cost and the tools of her run are on any board
		sub: ['Her words stay hers; the cost and the tools show'],
		meta: 'Sonnet 5.5 · 2 calls · 3.0k tokens',
		tools: 'get_commitments',
		cost: usd('0.02'),
		out: 'Done',
		by: 'asha'
	},
	{
		id: 'r-1233',
		time: '09:00',
		name: 'Check-ins',
		sub: ['2 cards: Home, Reading and Flat, Pune · sent with push, no amount'],
		meta: 'No model · 2 s',
		cost: usd('0.00'),
		out: 'Done'
	},
	{
		id: 'r-1235',
		time: '09:40',
		name: 'Chat · Arun',
		sub: ['“', gbp('5000'), ' in Monzo savings” · saved 09:41'],
		meta: 'Sonnet 5.5 · 3 calls · 4.3k tokens',
		tools: 'draft_record, ask_user, propose_change',
		cost: usd('0.03'),
		out: 'Saved',
		by: 'arun',
		words: true
	},
	{
		id: 'r-1236',
		time: '09:41',
		name: 'Views',
		sub: ['Rebuilt after the new record; Home moved at every door'],
		meta: 'No model · 2 s',
		cost: usd('0.00'),
		out: 'Done'
	},
	{
		id: 'r-1237',
		time: '09:43',
		name: 'Chat · Arun',
		sub: ['“What can we get at quickly now?”'],
		meta: 'Sonnet 5.5 · 2 calls · 2.9k tokens',
		tools: 'get_networth',
		cost: usd('0.02'),
		out: 'Done',
		by: 'arun',
		words: true
	},
	{
		id: 'r-1238',
		time: '09:52',
		name: 'In place · Arun',
		sub: ['Home, Reading corrected on Assets; no model was involved'],
		meta: 'No model · 0.2 s',
		cost: usd('0.00'),
		out: 'Saved',
		by: 'arun'
	},
	{
		id: 'r-1239',
		time: '09:52',
		name: 'Views',
		sub: ['Rebuilt after the correction; Home moved at every door'],
		meta: 'No model · 2 s',
		cost: usd('0.00'),
		out: 'Done'
	},
	{
		id: 'r-1240',
		time: '10:02',
		name: 'File link · Arun',
		sub: ['CAS-Oct-2026.pdf, a five-minute link'],
		meta: 'No model · 0.1 s',
		cost: usd('0.00'),
		out: 'Done',
		by: 'arun'
	},
	{
		id: 'due-2100',
		time: '21:00',
		name: 'Prices',
		sub: ['Scheduled, not run yet'],
		meta: 'Due at 21:00',
		out: 'Due',
		until: 'evening'
	},
	{
		id: 'r-1251',
		time: '21:00',
		name: 'Prices',
		sub: ['5 of 6 priced. The feed for Infosys did not answer in 10 s'],
		meta: 'No model · 12 s',
		cost: usd('0.00'),
		out: 'Failed',
		from: 'evening'
	},
	{
		id: 'r-1252',
		time: '21:00',
		name: 'Alarm · a job failed',
		sub: ['Prices, try 1 of 5 · sent to Arun in the chat and by email'],
		meta: '',
		out: 'Alarm',
		from: 'evening'
	},
	{
		id: 'r-1253',
		time: '21:00',
		name: 'Prices · second try',
		sub: ['Infosys priced: 6 of 6. The alarm closed'],
		meta: 'No model · 3 s',
		cost: usd('0.00'),
		out: 'Done',
		from: 'evening'
	}
];

/** The runs the board draws whole; any other run's detail is worked out from its line in the list. */
export const RUN_DETAILS: Readonly<Record<string, RunDetail>> = {
	'r-1235': {
		id: 'r-1235',
		heading: 'Chat · Arun, 09:40',
		about: 'Mon 26 Oct · “£5,000 in Monzo savings” · run r-1235',
		out: 'Saved',
		summary: [
			{ label: 'Trigger', value: ['Arun’s message at 09:40:12'] },
			{ label: 'Start → end', value: ['09:40:12 → 09:41:20 · 68 s'] },
			{ label: 'Where the time went', value: ['6.3 s model, 0.2 s tools, 61 s for Arun'] },
			{ label: 'Outcome', value: ['Saved · audit row #1844 · nothing retried'] },
			{ label: 'Cost', value: [usd('0.03'), ' · 4.3k tokens, 23.4k cached'] }
		],
		steps: {
			head: 'Steps · 7',
			items: [
				{ at: '09:40:12', name: 'Trigger', code: false, text: 'Arun wrote “£5,000 in Monzo savings”.' },
				{
					at: '09:40:15',
					name: 'draft_record',
					code: true,
					took: '80 ms',
					text: 'Code typed the draft against the savings account kind: Monzo, £5,000 in pounds, UK, instant access. Missing: whose.'
				},
				{
					at: '09:40:16',
					name: 'ask_user',
					code: true,
					took: '20 ms, then 42 s for Arun',
					text: '“Whose is it?” with Arun, Asha and Joint.'
				},
				{ at: '09:40:58', name: 'Answer', code: false, text: 'Arun tapped his own name.' },
				{
					at: '09:41:01',
					name: 'propose_change',
					code: true,
					took: '110 ms',
					text: 'The draft, hashed and held, owner Arun, all of it. The Confirm card went to the chat.'
				},
				{
					at: '09:41:20',
					name: 'Confirm',
					code: false,
					text: 'Arun tapped Confirm. The write service checked the hash, then saved the record, its first event and the audit row.'
				},
				{ at: '09:41:20', name: 'Stream', code: false, text: 'records.changed went out; Home moved at every door.' }
			]
		},
		calls: {
			total: usd('0.026', 3),
			items: [
				{ title: '1 · Sonnet 5.5 · drafted', cost: usd('0.012', 3), line: 'in 2,310 · cached 6,120 · out 196 · 2.5 s' },
				{
					title: '2 · Sonnet 5.5 · asked whose',
					cost: usd('0.005', 3),
					line: 'in 410 · cached 8,430 · out 92 · 1.2 s'
				},
				{ title: '3 · Sonnet 5.5 · proposed', cost: usd('0.009', 3), line: 'in 1,060 · cached 8,840 · out 238 · 2.6 s' }
			]
		},
		proposed: {
			head: '1 card · confirmed by Arun at 09:41:20',
			rows: [
				{ label: 'Record', value: ['Instant access savings · Monzo'] },
				{ label: 'Whose', value: ['Arun, all of it'] },
				{ label: 'Balance', value: [gbp('5000'), ', from his message'] },
				{ label: 'Where', value: ['UK · pounds'] },
				{ label: 'Get at it', value: ['any time'] }
			]
		},
		changed: {
			rows: [{ row: 1844, text: ['Row #1844 · Instant access savings · Monzo added · No record → ', gbp('5000')] }]
		}
	},
	'r-1227': {
		id: 'r-1227',
		heading: 'Chat · Arun, 19:18',
		about: 'Sun 25 Oct · CAS-Oct-2026.pdf sent in the chat · run r-1227',
		out: 'Saved',
		summary: [
			{ label: 'Trigger', value: ['A file from Arun at 19:18:04'] },
			{ label: 'Start → end', value: ['19:18:04 → 19:20:31 · 147 s'] },
			{ label: 'Where the time went', value: ['8.7 s model, 12.5 s tools, 125 s for Arun'] },
			{ label: 'Outcome', value: ['Saved · audit rows #1841 and #1842 · nothing retried'] },
			{ label: 'Cost', value: [usd('0.05'), ' · 8.7k tokens, 27.3k cached'] }
		],
		steps: {
			head: 'Steps · 6',
			items: [
				{ at: '19:18:04', name: 'Trigger', code: false, text: 'Arun sent CAS-Oct-2026.pdf in the chat.' },
				{
					at: '19:18:05',
					name: 'Kept',
					code: false,
					text: 'The file was kept before anything read it: audit row #1841.'
				},
				{
					at: '19:18:21',
					name: 'extract_document',
					code: true,
					took: '12.2 s',
					text: 'Read 4 pages: one folio, 46 SIP instalments.'
				},
				{
					at: '19:18:24',
					name: 'draft_record',
					code: true,
					took: '140 ms',
					text: 'Code typed 46 instalments against the mutual fund kind: ₹10,000 each.'
				},
				{
					at: '19:18:26',
					name: 'propose_change',
					code: true,
					took: '120 ms',
					text: 'The draft, hashed and held. The Confirm card went to the chat.'
				},
				{
					at: '19:20:31',
					name: 'Confirm',
					code: false,
					text: 'Arun tapped Confirm. The write service saved the 46 instalments and audit row #1842.'
				}
			]
		},
		calls: {
			total: usd('0.047', 3),
			items: [
				{
					title: '1 · Sonnet 5.5 · asked for the file to be read',
					cost: usd('0.011', 3),
					line: 'in 2,480 · cached 6,120 · out 148 · 3.6 s'
				},
				{ title: '2 · Sonnet 5.5 · drafted', cost: usd('0.023', 3), line: 'in 3,960 · cached 8,600 · out 540 · 2.9 s' },
				{
					title: '3 · Sonnet 5.5 · proposed',
					cost: usd('0.013', 3),
					line: 'in 1,240 · cached 12,560 · out 356 · 2.2 s'
				}
			]
		},
		proposed: {
			head: '1 card · confirmed by Arun at 19:20:31',
			rows: [
				{ label: 'Record', value: ['Parag Parikh Flexi Cap · Direct Growth'] },
				{ label: 'Whose', value: ['Asha, all of it'] },
				{ label: 'What', value: ['46 SIP instalments'] },
				{ label: 'Each', value: [inr('10000'), ', on the 10th'] },
				{ label: 'From → to', value: ['Tue 10 Jan 2023 → Sat 10 Oct 2026'] },
				{ label: 'Invested', value: [inr('460000'), ', from the statement'] }
			]
		},
		lines: { head: 'read by code from 4 pages', items: instalments(), total: inr('460000') },
		changed: {
			rows: [
				{ row: 1841, text: ['Row #1841 · CAS-Oct-2026.pdf kept, before anything read it'] },
				{
					row: 1842,
					text: [
						'Row #1842 · Parag Parikh Flexi Cap · 46 SIP instalments added · Invested: Not recorded → ',
						inr('460000')
					]
				}
			]
		}
	},
	'r-1238': {
		id: 'r-1238',
		heading: 'In place · Arun, 09:52',
		about: 'Mon 26 Oct · Home, Reading corrected on Assets · run r-1238',
		out: 'Saved',
		summary: [
			{ label: 'Trigger', value: ['Arun’s Save on Assets at 09:52:07'] },
			{ label: 'Start → end', value: ['09:52:07 → 09:52:09 · 0.2 s of work'] },
			{ label: 'Outcome', value: ['Saved · audit row #1845 · nothing retried'] },
			{ label: 'Cost', value: [usd('0.00'), ' · no model'] }
		],
		steps: {
			head: 'Steps · 3',
			items: [
				{
					at: '09:52:07',
					name: 'Save',
					code: false,
					text: 'Arun typed £428,000 over £415,000 on Assets and pressed Save.'
				},
				{
					at: '09:52:07',
					name: 'Write service',
					code: false,
					text: 'The figure was checked against the property kind, then saved as a correction with audit row #1845. No model was involved.'
				},
				{
					at: '09:52:09',
					name: 'Stream',
					code: false,
					text: 'records.changed went out; Home and Assets moved at every door.'
				}
			]
		},
		changed: {
			rows: [{ row: 1845, text: ['Row #1845 · Home, Reading value corrected · ', gbp('415000'), ' → ', gbp('428000')] }]
		}
	},
	'r-1251': {
		id: 'r-1251',
		heading: 'Prices, 21:00',
		about: 'Mon 26 Oct · the schedule · run r-1251 · tried again and done',
		out: 'Failed',
		summary: [
			{ label: 'Trigger', value: ['The 21:00 schedule'] },
			{ label: 'Start → end', value: ['21:00:00 → 21:00:12 · 12 s'] },
			{ label: 'Outcome', value: ['Failed · 5 of 6 priced · nothing saved for Infosys'] },
			{ label: 'Tried again', value: ['21:00:42, try 2 of 5 · run r-1253 · done'] },
			{ label: 'Cost', value: [usd('0.00'), ' · no model'] }
		],
		error: {
			title: 'What went wrong',
			text: 'The feed for Infosys did not answer within 10 s.',
			code: 'error class: Timeout · job: price ingest · holding: Infosys · try 1 of 5'
		},
		next: {
			link: { label: 'Open the second try', run: 'r-1253' },
			items: [
				{
					at: '21:00:12',
					name: 'Back on the queue',
					code: false,
					text: 'The job went back on the work queue, to wait 30 s. Nothing was lost.'
				},
				{
					at: '21:00:12',
					name: 'Alarm',
					code: false,
					text: 'A job failed: run r-1252 told Arun in the chat and by email.'
				},
				{ at: '21:00:42', name: 'Second try', code: false, text: 'Run r-1253 priced Infosys: 6 of 6, in 3 s.' },
				{ at: '21:00:45', name: 'Closed', code: false, text: 'The alarm closed, 33 s after it rang.' }
			]
		},
		changed: { rows: [], none: 'No audit row. A price is a dated reading, not a change to the records.' }
	}
};

function instalments(): { label: string; value: Money }[] {
	const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	const out: { label: string; value: Money }[] = [];
	for (let i = 0; i < 46; i++) {
		const month = months[i % 12] ?? '';
		out.push({ label: `10 ${month} ${String(2023 + Math.floor(i / 12))} · SIP instalment`, value: inr('10000') });
	}
	return out;
}

export const JOBS = {
	now: [
		{ name: 'Nightly views', last: 'Last: Today 01:00 · 21 s', next: 'Next: Tue 27 Oct 01:00' },
		{ name: 'Prices', last: 'Last: Today 07:00 · 6 of 6 at the Fri 23 Oct close', next: 'Next: Today 21:00' },
		{ name: 'Check-ins', last: 'Last: Today 09:00 · 2 cards', next: 'Next: Tue 27 Oct 09:00' },
		{ name: 'Audit chain check', last: 'Last: Sun 25 Oct 03:00 · intact', next: 'Next: Sun 1 Nov 03:00' }
	],
	evening: [
		{ name: 'Nightly views', last: 'Last: Today 01:00 · 21 s', next: 'Next: Tue 27 Oct 01:00' },
		{ name: 'Prices', last: 'Last: Today 21:00 · 6 of 6 on the second try', next: 'Next: Tue 27 Oct 07:00' },
		{ name: 'Check-ins', last: 'Last: Today 09:00 · 2 cards', next: 'Next: Tue 27 Oct 09:00' },
		{ name: 'Audit chain check', last: 'Last: Sun 25 Oct 03:00 · intact', next: 'Next: Sun 1 Nov 03:00' }
	]
} as const;

/** The six holdings with a market price (Browser · Activity, prices holding by holding); the other 15 records are
 * valued by hand or by their contract. */
export const PRICES: readonly { name: string; where: string; when: string; stale: boolean }[] = [
	{ name: 'Balanced (BlackRock MyMap 5)', where: 'ISA · Monzo', when: 'NAV of Fri 23 Oct', stale: false },
	{ name: 'NASDAQ 100 ETF', where: 'ISA', when: 'Close of Fri 23 Oct', stale: false },
	{ name: 'Robotics ETF', where: 'GIA', when: 'Close of Fri 23 Oct', stale: false },
	{ name: 'Silver ETC', where: 'GIA', when: 'Close of Fri 23 Oct', stale: false },
	{ name: 'Parag Parikh Flexi Cap · Direct Growth', where: 'MF folio · CAMS', when: 'NAV of Fri 23 Oct', stale: false },
	{ name: 'Infosys', where: 'Demat · Zerodha', when: 'Close of Fri 23 Oct', stale: false }
];

/** Claude this cycle and AWS (Web v4 · Shell and chat, Browser · Activity). */
export const SPEND = {
	used: usd('18', 0),
	ceiling: usd('160', 0),
	percent: 11.25,
	renews: 'renews 3 Nov',
	step: 'Step: Normal,',
	stepNote: ' under 70%. Nothing is held back.',
	aws: { used: gbp('3'), cap: gbp('50'), percent: 6 }
} as const;

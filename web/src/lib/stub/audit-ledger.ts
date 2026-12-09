/** The ledger behind Audit, Files and Activity on stub data (MA-184): `docs/design/reviews/MA-184/audit/ledger.json`
 * (the rows of the last 7 days, the five files, the day's eleven runs, runs r-1235, r-1227 and r-1238), with the
 * illustrative additions `Web v4 · Audit, activity and files 1a` names on its first page (the spreadsheet, run r-1227's
 * calls, row #1402, Infosys deleted, the 21:00 Prices run failing once, the chain failing its next weekly check).
 *
 * MA-380: the ledger is built from the household it is read for (household-v5 by default) and its scenes
 * (`scenes-v5.json`). Its day is the scenes' (Wed 2 Dec): the first record at 09:41 and the correction at 09:52 are
 * the scenes' own; the statement and its link are the day before, the quiet hours the day before that. Every figure is
 * read from its host record by id (the Monzo savings from the scenes' first record), never typed here, and a row dated
 * by its record keeps that record's day: the card's statement answered and the car loan's payment on the 20th, the
 * pension and the SIPP valued on 30 Sep, the deposit opened on 10 Mar. Who made each row and whose it is are the
 * household's members: its admin, and the first member who is not one; no name is written here. Every name, figure,
 * file and run is illustrative. `./audit.test.ts` holds the sums the boards state. */
import { addDays, daysBetween, renewalDates } from '#lib/api/admin.ts';
import type { How, Money, ReadFromFile, RunDetail, RunItem, Value, Words } from '#lib/api/audit.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { LIMITS, THIS_CYCLE, inOrder } from './admin-figures.ts';
import { dayLabel, shortDay } from './dates.ts';
import type { Scenes } from './figures-v5.ts';
import type { FigureSet, Share, StubAsset, StubDebt, StubMember } from './household.ts';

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
}

/** The schedule and the jobs, who make rows too. */
export const MYPAISA: LedgerMember = {
	id: 'mypaisa',
	name: 'MyPaisa',
	role: 'the schedule',
	menuRole: 'the schedule and the jobs',
	admin: false
};

export interface LedgerRecord {
	id: string;
	name: string;
	owners: readonly string[];
}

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
	/** For the empty state's pointer: "quiet hours set". */
	gist: string;
	/** Only from this moment on (the spreadsheet and Infosys deleted are a few minutes on). */
	from?: Moment;
}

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
	/** MA-37: sent in the chat while the page is open: who read it, the words sent with it, and whether it still waits,
	 * kept and not read, for an admin to read it into a card. */
	chat?: { readBy: string; words: string; unread: boolean };
}

export interface LedgerRun extends RunItem {
	/** The member the run was for, when it was a member's own (a chat, an edit, a file link). */
	by?: string;
	/** Whose words started it: another member never reads them. */
	words?: boolean;
	from?: Moment;
	/** Replaced from this moment on (the 21:00 Prices run, Due until it runs). */
	until?: Moment;
}

export interface LedgerJob {
	name: string;
	last: string;
	next: string;
}

export interface LedgerPrice {
	name: string;
	where: string;
	when: string;
	stale: boolean;
}

export interface LedgerSpend {
	used: Money;
	ceiling: Money;
	percent: number;
	renews: string;
	step: string;
	stepNote: string;
	aws: { used: Money; cap: Money; percent: number };
}

/** The whole ledger for one household: who, what, the rows, the files, the day's runs and its jobs. */
export interface Ledger {
	/** The scenes' day, ISO: "2026-12-02". */
	today: string;
	/** Each moment's clock, ISO without a zone. */
	clock: Readonly<Record<Moment, string>>;
	/** The weekly chain check before today, and the one the `chain` moment is the morning of. */
	checks: { last: string; next: string };
	/** The household's admin: whom the stub signs in as when it is told no one else. */
	owner: LedgerMember;
	/** The household's members, the admin first, then MyPaisa. */
	members: readonly LedgerMember[];
	/** Every record the household counts, with the first record added at 09:41, by the name the Record menu lists. */
	records: readonly LedgerRecord[];
	/** Preferences are rows too; they are not records, so the full list does not count them. */
	preferences: readonly LedgerRecord[];
	rows: readonly LedgerRow[];
	files: readonly LedgerFile[];
	runsToday: readonly LedgerRun[];
	runDetails: Readonly<Record<string, RunDetail>>;
	jobs: { now: readonly LedgerJob[]; evening: readonly LedgerJob[] };
	prices: readonly LedgerPrice[];
	spend: LedgerSpend;
}

/** The records the ledger's rows are about, by id: what the household must hold for the ledger to be built. */
export const HOSTS = [
	'balanced',
	'nasdaq',
	'robotics',
	'silver',
	'home',
	'pension_arun',
	'sipp_asha',
	'sbi_fd',
	'ppfas',
	'infosys',
	'car',
	'card'
] as const;

/** The six holdings the Prices run reads, as Browser · Activity lists them, holding by holding. */
const PRICED = ['balanced', 'nasdaq', 'robotics', 'silver', 'ppfas', 'infosys'] as const;

/** The hosts a household lacks, and the members it lacks: an admin, and a member who is not one. Empty when the ledger
 * can be built from it. */
export function ledgerMisses(set: Pick<FigureSet, 'assets' | 'debts' | 'members'>, scenes: Scenes): string[] {
	const held = new Set([...set.assets, ...set.debts].map((r) => r.id));
	held.add(scenes.first_record.record.id);
	const misses: string[] = HOSTS.filter((id) => !held.has(id));
	if (!set.members.some((m) => m.admin)) misses.push('an admin');
	if (!set.members.some((m) => !m.admin)) misses.push('a member who is not the admin');
	return misses;
}

/** A host's figure as the rows write it: whole, or to the penny. */
function amount(n: number): string {
	return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

/** "₹10,000", for a step's words. */
function said(m: Money): string {
	return formatMoney(m.amount, m.currency, { whole: !m.amount.includes('.') });
}

/** The weekly chain check: 03:00 each Sunday. The one on or before a day, and the one after it. */
export function chainChecks(today: string): { last: string; next: string } {
	const [y = 0, m = 1, d = 1] = today.split('-').map(Number);
	const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
	const last = addDays(today, -weekday);
	return { last, next: addDays(last, 7) };
}

/** Each moment's clock on a day (MA-380: the scenes' day): 10:05 as the board opens, 10:09 once the 10:02 link has
 * ended, 10:15 a few minutes on, 21:04 in the evening, and 08:00 on the morning of the next weekly chain check. */
export function momentClock(today: string): Readonly<Record<Moment, string>> {
	return {
		now: `${today}T10:05`,
		later: `${today}T10:15`,
		evening: `${today}T21:04`,
		chain: `${chainChecks(today).next}T08:00`,
		ended: `${today}T10:09`
	};
}

/** "YYYY-MM-DD" some months on from another, keeping its day. */
function monthsOn(iso: string, k: number): string {
	const [y = 0, m = 1] = iso.split('-').map(Number);
	const at = y * 12 + (m - 1) + k;
	return `${String(Math.floor(at / 12))}-${String((at % 12) + 1).padStart(2, '0')}-${iso.slice(8, 10)}`;
}

/** Builds the ledger for a household's figure set and scenes. Throws, naming what is missing, when the set lacks a host
 * record or a member the rows need (`ledgerMisses`). */
export function ledgerOf(set: FigureSet, scenes: Scenes): Ledger {
	const misses = ledgerMisses(set, scenes);
	if (misses.length > 0) throw new Error(`The ledger needs ${misses.join(', ')}, which the figure set does not hold.`);
	const today = scenes.clock.today;
	const yesterday = addDays(today, -1);
	const twoAgo = addDays(today, -2);
	const at = (day: string, time: string) => `${day}T${time}`;
	const todayLabel = dayLabel(today);
	const checks = chainChecks(today);

	// ---------- who ----------
	const people: StubMember[] = inOrder(set.members);
	const [adminMember] = people;
	const otherMember = people.find((m) => !m.admin);
	if (!adminMember || !otherMember) throw new Error('The ledger needs an admin and a member who is not one.');
	const asLedger = (m: StubMember): LedgerMember => ({
		id: m.id,
		name: m.name,
		role: m.admin ? 'owner' : 'member',
		menuRole: m.admin ? 'owner' : 'member',
		admin: m.admin
	});
	const owner = asLedger(adminMember);
	const members = [...people.map(asLedger), MYPAISA];
	const admin = owner.name;
	const nameOf = (id: string) => people.find((m) => m.id === id)?.name ?? id;
	const ids = (owners: readonly Share[]) => owners.map(([id]) => id);
	/** "Akash, all of it", "joint, 50% each", "Akash 74.51%, Mashu 25.49%". */
	const whose = (owners: readonly Share[]): string => {
		const [first] = owners;
		if (owners.length === 1 && first) return `${nameOf(first[0])}, all of it`;
		if (first && owners.every(([, p]) => p === first[1])) return `joint, ${String(first[1])}% each`;
		return owners.map(([id, p]) => `${nameOf(id)} ${String(p)}%`).join(', ');
	};
	/** "Mashu’s", for a record one member holds; "joint" for one held together. */
	const theirs = (owners: readonly Share[]): string => {
		const [first] = owners;
		return owners.length === 1 && first ? `${nameOf(first[0])}’s` : 'joint';
	};

	// ---------- the host records ----------
	const firstRecord = scenes.first_record.record;
	const assets: readonly StubAsset[] = [
		...set.assets,
		...(set.assets.some((a) => a.id === firstRecord.id) ? [] : [firstRecord])
	];
	const asset = (id: string): StubAsset => {
		const found = assets.find((a) => a.id === id);
		if (!found) throw new Error(`The ledger needs the record ${id}, which the figure set does not hold.`);
		return found;
	};
	const debt = (id: string): StubDebt => {
		const found = set.debts.find((d) => d.id === id);
		if (!found) throw new Error(`The ledger needs the record ${id}, which the figure set does not hold.`);
		return found;
	};
	const home = asset(scenes.correction.record);
	const monzo = asset(firstRecord.id);
	const ppfas = asset('ppfas');
	const infosys = asset('infosys');
	const sipp = asset('sipp_asha');
	const pension = asset('pension_arun');
	const fd = asset('sbi_fd');
	const car = debt('car');
	const card = debt('card');

	// The statement's SIP instalments: the fund's monthly amount, on its day, from its first to as many as were invested.
	const [sipEach = 0, sipDay = 1] = ppfas.sip ?? [];
	const sipFirst = ppfas.growth?.from ?? '';
	const sipCount = sipEach > 0 ? Math.round((ppfas.invested ?? 0) / sipEach) : 0;
	const sipLast = monthsOn(sipFirst, sipCount - 1);
	const sipMoney = inr(amount(sipEach));
	const invested = inr(amount(ppfas.invested ?? 0));
	const instalments = Array.from({ length: sipCount }, (_, i) => {
		const day = monthsOn(sipFirst, i);
		return { label: `${shortDay(day)} ${day.slice(0, 4)} · SIP instalment`, value: sipMoney };
	});

	// The car loan's last payment, on its day: the balance after it is the record's, the one before it worked back.
	const carPaid = car.payments_made ?? 0;
	const carDay = monthsOn(car.first_payment ?? today, carPaid - 1);
	const carAfter = car.balance;
	const carBefore = (carAfter + (car.payment ?? 0)) / (1 + (car.rate ?? 0) / 12);

	// The card's statement before the one due now, answered on its due day.
	const statement = card.statement;
	const cardDue = statement?.due ?? today;

	const correction = scenes.correction;
	const registered = scenes.first_record.registered;
	const corrected = correction.at;

	// ---------- the records the menus list ----------
	const records: LedgerRecord[] = [...assets, ...set.debts]
		.filter((r) => r.stale !== true)
		.map((r) => ({ id: r.id, name: r.name, owners: ids(r.owners) }));
	const quiet = `quiet_${otherMember.id}`;
	const preferences: LedgerRecord[] = [{ id: quiet, name: 'Quiet hours', owners: [otherMember.id] }];

	// ---------- the runs the rows share ----------
	const fileLink = (id: string): RunLine => ({
		id,
		title: `Run ${id} · a file link`,
		line: [`No model was involved. The api checked ${admin}’s role, then made the link.`]
	});
	const casRun: RunLine = {
		id: 'r-1227',
		title: `Run r-1227 · Chat · ${admin}`,
		line: [`${dayLabel(yesterday)}, 19:18 to 19:20 · the statement read, drafted and proposed`],
		tools: 'extract_document → draft_record → propose_change'
	};
	const infyRun: RunLine = {
		id: 'r-1166',
		title: `Run r-1166 · Chat · ${admin}`,
		line: ['Sat 17 Oct, 11:32 to 11:33 · the screenshot read, drafted and proposed'],
		tools: 'extract_document → draft_record → propose_change'
	};
	const valuedRun = (id: string, day: string, time: string, end: string): RunLine => ({
		id,
		title: `Run ${id} · Chat · ${admin}`,
		line: [`${dayLabel(day)}, ${time} to ${end} · the statement read, drafted and proposed`],
		tools: 'extract_document → draft_record → propose_change'
	});
	const gone = (day: string): RunLine => ({
		gone: `A run’s record is kept for 90 days, and this row is ${String(daysBetween(day, today))} days old. The row, its figures and its file are kept for good.`,
		title: 'The run is no longer kept'
	});
	const valuedOn = (r: StubAsset) => r.valued ?? today;
	const sentOn = (r: StubAsset) => addDays(valuedOn(r), 1);
	const kindWords = (kind: string) => kind.replace(/_/g, ' ');
	const where = (r: StubAsset) => (r.country === 'UK' ? 'UK, pounds' : 'India, rupees');
	const money = (r: { ccy: string }, n: number): Money => (r.ccy === 'INR' ? inr(amount(n)) : gbp(amount(n)));
	const fdOpened = fd.opened ?? today;
	const fdMatures = fd.matures ?? today;

	const rows: LedgerRow[] = [
		{
			id: 1848,
			at: at(today, '10:12'),
			who: owner.id,
			how: 'chat',
			title: `${infosys.name} · deleted`,
			change: { before: 'Active', after: 'Deleted' },
			record: infosys.id,
			owners: ids(infosys.owners),
			heading: 'Record deleted',
			about: `${infosys.name} · ${kindWords(infosys.kind)} · ${infosys.account ?? ''} · ${whose(infosys.owners)}`,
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
				title: `Run r-1243 · Chat · ${admin}`,
				line: [`${todayLabel}, 10:11 to 10:12 · the delete drafted, proposed, and confirmed behind the second check`],
				tools: 'propose_change'
			},
			noFile: 'No file is behind this change: it was asked for in the chat.',
			gist: `${infosys.name} deleted`,
			from: 'later'
		},
		{
			id: 1847,
			at: at(today, '10:06'),
			who: owner.id,
			how: 'opened',
			title: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · opened',
			opening: true,
			line: 'From Audit',
			record: 'file:xlsx',
			owners: ids(infosys.owners),
			heading: 'File opened',
			about: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · Spreadsheet · 2 sheets · 64 KB',
			through: 'Audit, through a five-minute link (to 10:11)',
			run: fileLink('r-1241'),
			file: 'xlsx',
			gist: 'the Zerodha spreadsheet opened',
			from: 'later'
		},
		{
			id: 1846,
			at: at(today, '10:02'),
			who: owner.id,
			how: 'opened',
			title: 'CAS-Oct-2026.pdf · opened',
			opening: true,
			line: 'From Audit',
			record: 'file:cas',
			owners: ids(ppfas.owners),
			heading: 'File opened',
			about: 'CAS-Oct-2026.pdf · PDF · 4 pages · 212 KB',
			through: 'Audit, through a five-minute link (to 10:07)',
			run: fileLink('r-1240'),
			file: 'cas',
			gist: 'CAS-Oct-2026.pdf opened'
		},
		{
			id: 1845,
			at: corrected,
			who: owner.id,
			how: 'in_place',
			title: `${home.name} · value`,
			change: { before: money(home, correction.from), after: money(home, correction.to) },
			record: home.id,
			owners: ids(home.owners),
			heading: 'Value corrected',
			about: `${home.name} · ${kindWords(home.kind)} · ${whose(home.owners)}`,
			fields: [
				{ field: 'Value', before: money(home, correction.from), after: money(home, correction.to) },
				{
					field: 'Basis',
					before: `Valuation, ${dayLabel(valuedOn(home), true)}`,
					after: `${correction.label.charAt(0).toUpperCase()}${correction.label.slice(1)}, ${dayLabel(corrected, true)}`
				}
			],
			through: 'Corrected in place on Assets, then Save',
			recordedAs: `via: ${correction.via}`,
			run: {
				id: 'r-1238',
				title: 'Run r-1238 · the write service',
				line: [
					`No model was involved. The figure was checked against the ${kindWords(home.kind)} kind, then saved with this row.`
				]
			},
			noFile: 'No file is behind this change: the figure was typed.',
			gist: `${home.name} corrected`
		},
		{
			id: 1844,
			at: registered,
			who: owner.id,
			how: 'chat',
			title: `${monzo.name} · added`,
			change: { before: 'No record', after: money(monzo, monzo.value) },
			record: monzo.id,
			owners: ids(monzo.owners),
			heading: 'Record added',
			about: `${monzo.name} · ${kindWords(monzo.kind)} · ${whose(monzo.owners)}`,
			fields: [{ field: 'Balance', before: 'No record', after: money(monzo, monzo.value) }],
			through: 'A typed sentence in the chat, then Confirm',
			run: {
				id: 'r-1235',
				title: `Run r-1235 · Chat · ${admin}`,
				line: ['Sonnet 5.5 · 3 calls · 4.3k tokens · ', usd('0.03'), ` · 68 s, 61 of them waiting for ${admin}`],
				tools: 'draft_record → ask_user → propose_change'
			},
			noFile: 'No file is behind this change: the figure was typed.',
			gist: 'the Monzo savings added'
		},
		{
			id: 1843,
			at: at(yesterday, '19:24'),
			who: owner.id,
			how: 'opened',
			title: 'CAS-Oct-2026.pdf · opened',
			opening: true,
			line: 'From the chat’s Source button',
			record: 'file:cas',
			owners: ids(ppfas.owners),
			heading: 'File opened',
			about: 'CAS-Oct-2026.pdf · PDF · 4 pages · 212 KB',
			through: 'The Source button on the chat’s card, through a five-minute link',
			run: fileLink('r-1228'),
			file: 'cas',
			gist: 'CAS-Oct-2026.pdf opened'
		},
		{
			id: 1842,
			at: at(yesterday, '19:20'),
			who: owner.id,
			how: 'file',
			title: `Parag Parikh Flexi Cap · ${String(sipCount)} SIP instalments`,
			change: { label: 'Invested:', before: 'Not recorded', after: invested },
			record: ppfas.id,
			owners: ids(ppfas.owners),
			heading: `${String(sipCount)} SIP instalments added`,
			about: `${ppfas.name} · ${theirs(ppfas.owners)} · ${ppfas.account ?? ''}`,
			fields: [
				{ field: 'SIP instalments', before: '0', after: String(sipCount) },
				{ field: 'Invested', before: 'Not recorded', after: invested }
			],
			note: [
				sipMoney,
				` on the ${ordinalDay(sipDay)} of each month, ${dayLabel(sipFirst, true)} to ${dayLabel(sipLast, true)}. ${String(sipCount)} × `,
				sipMoney,
				' = ',
				invested,
				'.'
			],
			through: 'A statement sent in the chat, then Confirm',
			run: casRun,
			file: 'cas',
			gist: `the CAS statement’s ${String(sipCount)} instalments`
		},
		{
			id: 1841,
			at: at(yesterday, '19:18'),
			who: owner.id,
			how: 'file',
			title: 'CAS-Oct-2026.pdf · kept',
			line: 'PDF · 4 pages · 212 KB · sent in the chat',
			record: 'file:cas',
			owners: ids(ppfas.owners),
			heading: 'File kept',
			about: 'CAS-Oct-2026.pdf · PDF · 4 pages · 212 KB',
			through: 'Sent in the chat; kept before anything read it',
			run: casRun,
			file: 'cas',
			gist: 'CAS-Oct-2026.pdf kept'
		},
		{
			id: 1840,
			at: at(twoAgo, '21:14'),
			who: otherMember.id,
			how: 'chat',
			title: `Quiet hours · ${otherMember.name}’s preference`,
			change: { before: 'None set', after: 'After 9 pm' },
			record: quiet,
			owners: [otherMember.id],
			heading: 'Preference set',
			about: `Quiet hours · ${otherMember.name}’s own preference`,
			fields: [{ field: 'No notifications', before: 'None set', after: 'After 9 pm' }],
			through: 'A typed sentence in the chat, then Confirm',
			run: {
				id: 'r-1221',
				title: `Run r-1221 · Chat · ${otherMember.name}`,
				line: ['Their words stay theirs; the run’s cost and tools are in Activity.']
			},
			noFile: 'No file is behind this change: it was asked for in the chat.',
			gist: 'quiet hours set'
		},
		{
			id: 1839,
			at: at(cardDue, '09:14'),
			who: owner.id,
			how: 'check_in',
			title: `${card.name} · balance owed`,
			change: { before: money(card, statement?.balance ?? 0), after: money(card, card.balance) },
			record: card.id,
			owners: ids(card.owners),
			heading: 'Check-in answered',
			about: `${card.name} · ${kindWords(card.kind)} · ${card.owners.map(([id]) => nameOf(id)).join(' and ')}`,
			fields: [
				{ field: 'Balance owed', before: money(card, statement?.balance ?? 0), after: money(card, card.balance) }
			],
			note: [`The ${shortDay(statement?.date ?? cardDue)} statement, answered Paid ${statement?.paid ?? 'in full'}.`],
			through: 'A check-in card’s answer in the chat',
			run: {
				id: 'r-1198',
				title: 'Run r-1198 · Check-ins',
				line: ['No model was involved. The card’s answer was saved with this row.']
			},
			noFile: 'No file is behind this change: it was a check-in’s answer.',
			gist: `the ${card.name} paid in full`
		},
		{
			id: 1838,
			at: at(carDay, '09:00'),
			who: MYPAISA.id,
			how: 'schedule',
			title: `${car.name} · balance owed`,
			change: { before: money(car, round2(carBefore)), after: money(car, carAfter) },
			record: car.id,
			owners: ids(car.owners),
			heading: 'Payment assumed',
			about: `${car.name} · ${kindWords(car.kind)} · ${car.owners.map(([id]) => nameOf(id)).join(' and ')}`,
			fields: [
				{ field: 'Balance owed', before: money(car, round2(carBefore)), after: money(car, carAfter) },
				{
					field: 'Payments made',
					before: `${String(carPaid - 1)} of ${String(car.term_months ?? 0)}`,
					after: `${String(carPaid)} of ${String(car.term_months ?? 0)}`
				}
			],
			note: [
				money(car, car.payment ?? 0),
				` on the ${ordinalDay(car.payment_day ?? 1)}, assumed paid because the loan is on autopay.`
			],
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
			who: owner.id,
			how: 'file',
			title: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · kept',
			line: 'Spreadsheet · 2 sheets · 64 KB · sent in the chat',
			record: 'file:xlsx',
			owners: ids(infosys.owners),
			heading: 'File kept',
			about: 'Zerodha-holdings-statement-as-on-18-Oct-2026.xlsx · Spreadsheet · 2 sheets · 64 KB',
			note: [`Nothing was confirmed from it: ${admin} cancelled the card made from it, so no record changed.`],
			through: 'Sent in the chat; kept before anything read it',
			run: {
				id: 'r-1181',
				title: `Run r-1181 · Chat · ${admin}`,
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
			who: owner.id,
			how: 'file',
			title: `${infosys.name} · added`,
			change: { before: 'No record', after: String(infosys.units ?? 0) },
			record: infosys.id,
			owners: ids(infosys.owners),
			heading: 'Record added',
			about: `${infosys.name} · ${kindWords(infosys.kind)} · ${infosys.account ?? ''} · ${whose(infosys.owners)}`,
			fields: [{ field: 'Shares', before: 'No record', after: String(infosys.units ?? 0) }],
			through: 'A screenshot sent in the chat, then Confirm',
			run: infyRun,
			file: 'infy',
			gist: `${infosys.name} added`
		},
		{
			id: 1835,
			at: '2026-10-17T11:32',
			who: owner.id,
			how: 'file',
			title: 'Infosys-holding.png · kept',
			line: 'Screenshot · 1170 × 2532 · 384 KB · sent in the chat',
			record: 'file:infy',
			owners: ids(infosys.owners),
			heading: 'File kept',
			about: 'Infosys-holding.png · Screenshot · 1170 × 2532 · 384 KB',
			through: 'Sent in the chat; kept before anything read it',
			run: infyRun,
			file: 'infy',
			gist: 'Infosys-holding.png kept'
		},
		{
			id: 1813,
			at: at(sentOn(sipp), '20:09'),
			who: owner.id,
			how: 'file',
			title: `${sipp.name} · valued at ${shortDay(valuedOn(sipp))}`,
			change: { label: 'Value:', before: 'Not recorded', after: money(sipp, sipp.value) },
			record: sipp.id,
			owners: ids(sipp.owners),
			heading: 'Value recorded',
			about: `${sipp.name} · ${theirs(sipp.owners)} · ${where(sipp)}`,
			fields: [
				{ field: 'Value', before: 'Not recorded', after: money(sipp, sipp.value) },
				{ field: 'Valued', before: 'Not set', after: dayLabel(valuedOn(sipp), true) }
			],
			through: 'A statement sent in the chat, then Confirm',
			run: valuedRun('r-1052', sentOn(sipp), '20:09', '20:10'),
			file: 'vanguard',
			gist: 'the Vanguard SIPP valued'
		},
		{
			id: 1812,
			at: at(sentOn(sipp), '20:09'),
			who: owner.id,
			how: 'file',
			title: 'Vanguard-SIPP-Sep-2026.pdf · kept',
			line: 'PDF · 3 pages · 176 KB · sent in the chat',
			record: 'file:vanguard',
			owners: ids(sipp.owners),
			heading: 'File kept',
			about: 'Vanguard-SIPP-Sep-2026.pdf · PDF · 3 pages · 176 KB',
			through: 'Sent in the chat; kept before anything read it',
			run: valuedRun('r-1052', sentOn(sipp), '20:09', '20:10'),
			file: 'vanguard',
			gist: 'Vanguard-SIPP-Sep-2026.pdf kept'
		},
		{
			id: 1811,
			at: at(sentOn(pension), '20:05'),
			who: owner.id,
			how: 'file',
			title: `${pension.name} · valued at ${shortDay(valuedOn(pension))}`,
			change: { label: 'Value:', before: 'Not recorded', after: money(pension, pension.value) },
			record: pension.id,
			owners: ids(pension.owners),
			heading: 'Value recorded',
			about: `${pension.name} · ${theirs(pension.owners)} · ${where(pension)}`,
			fields: [
				{ field: 'Value', before: 'Not recorded', after: money(pension, pension.value) },
				{ field: 'Valued', before: 'Not set', after: dayLabel(valuedOn(pension), true) }
			],
			through: 'A statement sent in the chat, then Confirm',
			run: valuedRun('r-1051', sentOn(pension), '20:05', '20:06'),
			file: 'aviva',
			gist: 'the Aviva pension valued'
		},
		{
			id: 1810,
			at: at(sentOn(pension), '20:05'),
			who: owner.id,
			how: 'file',
			title: 'Aviva-pension-Sep-2026.pdf · kept',
			line: 'PDF · 2 pages · 148 KB · sent in the chat',
			record: 'file:aviva',
			owners: ids(pension.owners),
			heading: 'File kept',
			about: 'Aviva-pension-Sep-2026.pdf · PDF · 2 pages · 148 KB',
			through: 'Sent in the chat; kept before anything read it',
			run: valuedRun('r-1051', sentOn(pension), '20:05', '20:06'),
			file: 'aviva',
			gist: 'Aviva-pension-Sep-2026.pdf kept'
		},
		{
			id: 1402,
			at: at(fdOpened, '18:42'),
			who: owner.id,
			how: 'file',
			title: `${fd.name} · added`,
			change: { label: 'Principal:', before: 'No record', after: money(fd, fd.principal ?? 0) },
			record: fd.id,
			owners: ids(fd.owners),
			heading: 'Record added',
			about: `${fd.name} · ${kindWords(fd.kind)} · ${whose(fd.owners)} · ${where(fd)}`,
			fields: [
				{ field: 'Principal', before: 'No record', after: money(fd, fd.principal ?? 0) },
				{ field: 'Rate', before: 'Not set', after: ratePercent(fd.rate ?? 0) },
				{ field: 'Compounding', before: 'Not set', after: capitalised(fd.compounding ?? '') },
				{ field: 'Opened', before: 'Not set', after: dayLabel(fdOpened, true) },
				{ field: 'Matures', before: 'Not set', after: dayLabel(fdMatures, true) },
				{
					field: 'At maturity',
					before: 'Not set',
					after: fd.on_maturity === 'ask' ? 'Ask me' : capitalised(fd.on_maturity ?? '')
				}
			],
			note: [
				`At ${ratePercent(fd.rate ?? 0)}, compounded ${fd.compounding ?? ''}, `,
				money(fd, fd.principal ?? 0),
				' becomes ',
				money(fd, fd.at_maturity ?? 0),
				` on ${dayLabel(fdMatures, true)}. Code works that out from the fields above, so it is not a field.`
			],
			through: 'A photo sent in the chat, then Confirm',
			run: gone(fdOpened),
			file: 'fd',
			gist: 'the SBI fixed deposit added'
		},
		{
			id: 1401,
			at: at(fdOpened, '18:40'),
			who: owner.id,
			how: 'file',
			title: 'SBI-FD-receipt.jpg · kept',
			line: 'Photo · 3024 × 4032 · 1.8 MB · sent in the chat',
			record: 'file:fd',
			owners: ids(fd.owners),
			heading: 'File kept',
			about: 'SBI-FD-receipt.jpg · Photo · 3024 × 4032 · 1.8 MB',
			through: 'Sent in the chat; kept before anything read it',
			run: gone(fdOpened),
			file: 'fd',
			gist: 'SBI-FD-receipt.jpg kept'
		}
	];

	const confirmed = (r: StubAsset) => `${r.name}, ${theirs(r.owners)} · confirmed by ${admin}`;
	const files: LedgerFile[] = [
		{
			id: 'cas',
			name: 'CAS-Oct-2026.pdf',
			kind: 'PDF',
			tile: 'PDF',
			picture: false,
			shape: '4 pages',
			kb: 212,
			sentBy: owner.id,
			at: at(yesterday, '19:18'),
			keptRow: 1841,
			fed: {
				row: 1842,
				what: `${String(sipCount)} SIP instalments added to Parag Parikh Flexi Cap`,
				line: `Parag Parikh Flexi Cap, ${theirs(ppfas.owners)} · confirmed by ${admin}`
			},
			owners: ids(ppfas.owners),
			pages: ['/audit/cas-1.svg', '/audit/cas-2.svg', '/audit/cas-3.svg', '/audit/cas-4.svg'],
			read: {
				by: 'by code, then confirmed',
				lines: instalments.slice(0, 5),
				more: {
					label: `and ${String(Math.max(sipCount - 5, 0))} more, to ${shortDay(sipLast)} ${sipLast.slice(0, 4)}`,
					each: [sipMoney, ' each']
				},
				total: { label: `${String(sipCount)} instalments`, value: invested }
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
			sentBy: owner.id,
			at: '2026-10-18T16:40',
			keptRow: 1837,
			fedNothing: 'its card was cancelled',
			owners: ids(infosys.owners),
			pages: [],
			read: {
				by: 'by code',
				lines: [],
				text: `Nothing was confirmed from it: ${admin} cancelled the card made from it on Sun 18 Oct, so no record changed.`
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
			sentBy: owner.id,
			at: '2026-10-17T11:32',
			keptRow: 1835,
			fed: {
				row: 1836,
				what: `${infosys.name} added: ${String(infosys.units ?? 0)} shares, ${infosys.account ?? ''}`,
				line: confirmed(infosys)
			},
			owners: ids(infosys.owners),
			pages: ['/audit/infy.svg'],
			read: {
				by: 'by code, then confirmed',
				lines: [
					{ label: `${infosys.name} · ${infosys.account ?? ''}`, value: `${String(infosys.units ?? 0)} shares` },
					{ label: 'Whose', value: whose(infosys.owners) }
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
			sentBy: owner.id,
			at: at(sentOn(sipp), '20:09'),
			keptRow: 1812,
			fed: { row: 1813, what: `${sipp.name} valued at ${shortDay(valuedOn(sipp))}`, line: confirmed(sipp) },
			owners: ids(sipp.owners),
			pages: ['/audit/vanguard-1.svg', '/audit/vanguard-2.svg', '/audit/vanguard-3.svg'],
			read: {
				by: 'by code, then confirmed',
				lines: [{ label: `Value at ${dayLabel(valuedOn(sipp), true)}`, value: money(sipp, sipp.value) }]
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
			sentBy: owner.id,
			at: at(sentOn(pension), '20:05'),
			keptRow: 1810,
			fed: {
				row: 1811,
				what: `${pension.name} valued at ${shortDay(valuedOn(pension))}`,
				line: confirmed(pension)
			},
			owners: ids(pension.owners),
			pages: ['/audit/aviva-1.svg', '/audit/aviva-2.svg'],
			read: {
				by: 'by code, then confirmed',
				lines: [{ label: `Value at ${dayLabel(valuedOn(pension), true)}`, value: money(pension, pension.value) }]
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
			sentBy: owner.id,
			at: at(fdOpened, '18:40'),
			keptRow: 1401,
			fed: { row: 1402, what: `${fd.name} added`, line: confirmed(fd) },
			owners: ids(fd.owners),
			pages: ['/audit/fd.svg'],
			read: {
				by: 'by code, then confirmed',
				lines: [
					{ label: 'Principal', value: money(fd, fd.principal ?? 0) },
					{ label: 'Rate', value: ratePercent(fd.rate ?? 0) },
					{ label: 'Compounding', value: capitalised(fd.compounding ?? '') },
					{ label: 'Opened', value: dayLabel(fdOpened, true) },
					{ label: 'Matures', value: dayLabel(fdMatures, true) }
				]
			}
		}
	];

	// ---------- the day's runs ----------
	const close = scenes.clock.prices_as_of;
	const closeLabel = dayLabel(close);
	const cards = scenes.check_ins.filter((c) => c.when.slice(0, 10) === today && c.record !== undefined);
	const cardNames = cards.map((c) => asset(c.record ?? '').name);
	const typed = money(monzo, monzo.value);
	const registeredAt = registered.slice(11, 16);
	const correctedAt = corrected.slice(11, 16);
	const priced = PRICED.map((id) => asset(id));
	const runsToday: LedgerRun[] = [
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
			sub: [`${String(priced.length)} of ${String(priced.length)} priced at the ${closeLabel} close, and the ECB rate`],
			meta: 'No model · 9 s',
			cost: usd('0.00'),
			out: 'Done'
		},
		{
			id: 'r-1232',
			time: '08:12',
			name: `Chat · ${otherMember.name}`,
			// the ledger never holds their words: only the cost and the tools of their run are on any board
			sub: ['Their words stay theirs; the cost and the tools show'],
			meta: 'Sonnet 5.5 · 2 calls · 3.0k tokens',
			tools: 'get_commitments',
			cost: usd('0.02'),
			out: 'Done',
			by: otherMember.id
		},
		{
			id: 'r-1233',
			time: '09:00',
			name: 'Check-ins',
			sub: [`${String(cards.length)} cards: ${cardNames.join(' and ')} · sent with push, no amount`],
			meta: 'No model · 2 s',
			cost: usd('0.00'),
			out: 'Done'
		},
		{
			id: 'r-1235',
			time: '09:40',
			name: `Chat · ${admin}`,
			sub: ['“', typed, ` in Monzo savings” · saved ${registeredAt}`],
			meta: 'Sonnet 5.5 · 3 calls · 4.3k tokens',
			tools: 'draft_record, ask_user, propose_change',
			cost: usd('0.03'),
			out: 'Saved',
			by: owner.id,
			words: true
		},
		{
			id: 'r-1236',
			time: registeredAt,
			name: 'Views',
			sub: ['Rebuilt after the new record; Home moved at every door'],
			meta: 'No model · 2 s',
			cost: usd('0.00'),
			out: 'Done'
		},
		{
			id: 'r-1237',
			time: '09:43',
			name: `Chat · ${admin}`,
			sub: ['“What can we get at quickly now?”'],
			meta: 'Sonnet 5.5 · 2 calls · 2.9k tokens',
			tools: 'get_networth',
			cost: usd('0.02'),
			out: 'Done',
			by: owner.id,
			words: true
		},
		{
			id: 'r-1238',
			time: correctedAt,
			name: `In place · ${admin}`,
			sub: [`${home.name} corrected on Assets; no model was involved`],
			meta: 'No model · 0.2 s',
			cost: usd('0.00'),
			out: 'Saved',
			by: owner.id
		},
		{
			id: 'r-1239',
			time: correctedAt,
			name: 'Views',
			sub: ['Rebuilt after the correction; Home moved at every door'],
			meta: 'No model · 2 s',
			cost: usd('0.00'),
			out: 'Done'
		},
		{
			id: 'r-1240',
			time: '10:02',
			name: `File link · ${admin}`,
			sub: ['CAS-Oct-2026.pdf, a five-minute link'],
			meta: 'No model · 0.1 s',
			cost: usd('0.00'),
			out: 'Done',
			by: owner.id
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
			sub: [
				`${String(priced.length - 1)} of ${String(priced.length)} priced. The feed for ${infosys.name} did not answer in 10 s`
			],
			meta: 'No model · 12 s',
			cost: usd('0.00'),
			out: 'Failed',
			from: 'evening'
		},
		{
			id: 'r-1252',
			time: '21:00',
			name: 'Alarm · a job failed',
			sub: [`Prices, try 1 of 5 · sent to ${admin} in the chat and by email`],
			meta: '',
			out: 'Alarm',
			from: 'evening'
		},
		{
			id: 'r-1253',
			time: '21:00',
			name: 'Prices · second try',
			sub: [`${infosys.name} priced: ${String(priced.length)} of ${String(priced.length)}. The alarm closed`],
			meta: 'No model · 3 s',
			cost: usd('0.00'),
			out: 'Done',
			from: 'evening'
		}
	];

	// ---------- the runs the board draws whole ----------
	const whoseChoices = [...people.map((m) => m.name), 'Joint'];
	const choices = `${whoseChoices.slice(0, -1).join(', ')} and ${whoseChoices.at(-1) ?? ''}`;
	const runDetails: Record<string, RunDetail> = {
		'r-1235': {
			id: 'r-1235',
			heading: `Chat · ${admin}, 09:40`,
			about: `${todayLabel} · “${said(typed)} in Monzo savings” · run r-1235`,
			out: 'Saved',
			summary: [
				{ label: 'Trigger', value: [`${admin}’s message at 09:40:12`] },
				{ label: 'Start → end', value: [`09:40:12 → ${registeredAt}:20 · 68 s`] },
				{ label: 'Where the time went', value: [`6.3 s model, 0.2 s tools, 61 s for ${admin}`] },
				{ label: 'Outcome', value: ['Saved · audit row #1844 · nothing retried'] },
				{ label: 'Cost', value: [usd('0.03'), ' · 4.3k tokens, 23.4k cached'] }
			],
			steps: {
				head: 'Steps · 7',
				items: [
					{ at: '09:40:12', name: 'Trigger', code: false, text: `${admin} wrote “${said(typed)} in Monzo savings”.` },
					{
						at: '09:40:15',
						name: 'draft_record',
						code: true,
						took: '80 ms',
						text: `Code typed the draft against the ${kindWords(monzo.kind)} kind: Monzo, ${said(typed)} in pounds, UK, instant access. Missing: whose.`
					},
					{
						at: '09:40:16',
						name: 'ask_user',
						code: true,
						took: `20 ms, then 42 s for ${admin}`,
						text: `“Whose is it?” with ${choices}.`
					},
					{ at: '09:40:58', name: 'Answer', code: false, text: `${admin} tapped their own name.` },
					{
						at: '09:41:01',
						name: 'propose_change',
						code: true,
						took: '110 ms',
						text: `The draft, hashed and held, owner ${whose(monzo.owners)}. The Confirm card went to the chat.`
					},
					{
						at: `${registeredAt}:20`,
						name: 'Confirm',
						code: false,
						text: `${admin} tapped Confirm. The write service checked the hash, then saved the record, its first event and the audit row.`
					},
					{
						at: `${registeredAt}:20`,
						name: 'Stream',
						code: false,
						text: 'records.changed went out; Home moved at every door.'
					}
				]
			},
			calls: {
				total: usd('0.026', 3),
				items: [
					{
						title: '1 · Sonnet 5.5 · drafted',
						cost: usd('0.012', 3),
						line: 'in 2,310 · cached 6,120 · out 196 · 2.5 s'
					},
					{
						title: '2 · Sonnet 5.5 · asked whose',
						cost: usd('0.005', 3),
						line: 'in 410 · cached 8,430 · out 92 · 1.2 s'
					},
					{
						title: '3 · Sonnet 5.5 · proposed',
						cost: usd('0.009', 3),
						line: 'in 1,060 · cached 8,840 · out 238 · 2.6 s'
					}
				]
			},
			proposed: {
				head: `1 card · confirmed by ${admin} at ${registeredAt}:20`,
				rows: [
					{ label: 'Record', value: [monzo.name] },
					{ label: 'Whose', value: [whose(monzo.owners)] },
					{ label: 'Balance', value: [typed, ', from their message'] },
					{ label: 'Where', value: ['UK · pounds'] },
					{ label: 'Get at it', value: ['any time'] }
				]
			},
			changed: {
				rows: [{ row: 1844, text: [`Row #1844 · ${monzo.name} added · No record → `, typed] }]
			}
		},
		'r-1227': {
			id: 'r-1227',
			heading: `Chat · ${admin}, 19:18`,
			about: `${dayLabel(yesterday)} · CAS-Oct-2026.pdf sent in the chat · run r-1227`,
			out: 'Saved',
			summary: [
				{ label: 'Trigger', value: [`A file from ${admin} at 19:18:04`] },
				{ label: 'Start → end', value: ['19:18:04 → 19:20:31 · 147 s'] },
				{ label: 'Where the time went', value: [`8.7 s model, 12.5 s tools, 125 s for ${admin}`] },
				{ label: 'Outcome', value: ['Saved · audit rows #1841 and #1842 · nothing retried'] },
				{ label: 'Cost', value: [usd('0.05'), ' · 8.7k tokens, 27.3k cached'] }
			],
			steps: {
				head: 'Steps · 6',
				items: [
					{ at: '19:18:04', name: 'Trigger', code: false, text: `${admin} sent CAS-Oct-2026.pdf in the chat.` },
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
						text: `Read 4 pages: one folio, ${String(sipCount)} SIP instalments.`
					},
					{
						at: '19:18:24',
						name: 'draft_record',
						code: true,
						took: '140 ms',
						text: `Code typed ${String(sipCount)} instalments against the ${kindWords(ppfas.kind)} kind: ${said(sipMoney)} each.`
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
						text: `${admin} tapped Confirm. The write service saved the ${String(sipCount)} instalments and audit row #1842.`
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
					{
						title: '2 · Sonnet 5.5 · drafted',
						cost: usd('0.023', 3),
						line: 'in 3,960 · cached 8,600 · out 540 · 2.9 s'
					},
					{
						title: '3 · Sonnet 5.5 · proposed',
						cost: usd('0.013', 3),
						line: 'in 1,240 · cached 12,560 · out 356 · 2.2 s'
					}
				]
			},
			proposed: {
				head: `1 card · confirmed by ${admin} at 19:20:31`,
				rows: [
					{ label: 'Record', value: [ppfas.name] },
					{ label: 'Whose', value: [whose(ppfas.owners)] },
					{ label: 'What', value: [`${String(sipCount)} SIP instalments`] },
					{ label: 'Each', value: [sipMoney, `, on the ${ordinalDay(sipDay)}`] },
					{ label: 'From → to', value: [`${dayLabel(sipFirst, true)} → ${dayLabel(sipLast, true)}`] },
					{ label: 'Invested', value: [invested, ', from the statement'] }
				]
			},
			lines: { head: 'read by code from 4 pages', items: instalments, total: invested },
			changed: {
				rows: [
					{ row: 1841, text: ['Row #1841 · CAS-Oct-2026.pdf kept, before anything read it'] },
					{
						row: 1842,
						text: [
							`Row #1842 · Parag Parikh Flexi Cap · ${String(sipCount)} SIP instalments added · Invested: Not recorded → `,
							invested
						]
					}
				]
			}
		},
		'r-1238': {
			id: 'r-1238',
			heading: `In place · ${admin}, ${correctedAt}`,
			about: `${todayLabel} · ${home.name} corrected on Assets · run r-1238`,
			out: 'Saved',
			summary: [
				{ label: 'Trigger', value: [`${admin}’s Save on Assets at ${correctedAt}:07`] },
				{ label: 'Start → end', value: [`${correctedAt}:07 → ${correctedAt}:09 · 0.2 s of work`] },
				{ label: 'Outcome', value: ['Saved · audit row #1845 · nothing retried'] },
				{ label: 'Cost', value: [usd('0.00'), ' · no model'] }
			],
			steps: {
				head: 'Steps · 3',
				items: [
					{
						at: `${correctedAt}:07`,
						name: 'Save',
						code: false,
						text: `${admin} typed ${said(money(home, correction.to))} over ${said(money(home, correction.from))} on Assets and pressed Save.`
					},
					{
						at: `${correctedAt}:07`,
						name: 'Write service',
						code: false,
						text: `The figure was checked against the ${kindWords(home.kind)} kind, then saved as a correction with audit row #1845. No model was involved.`
					},
					{
						at: `${correctedAt}:09`,
						name: 'Stream',
						code: false,
						text: 'records.changed went out; Home and Assets moved at every door.'
					}
				]
			},
			changed: {
				rows: [
					{
						row: 1845,
						text: [
							`Row #1845 · ${home.name} value corrected · `,
							money(home, correction.from),
							' → ',
							money(home, correction.to)
						]
					}
				]
			}
		},
		'r-1251': {
			id: 'r-1251',
			heading: 'Prices, 21:00',
			about: `${todayLabel} · the schedule · run r-1251 · tried again and done`,
			out: 'Failed',
			summary: [
				{ label: 'Trigger', value: ['The 21:00 schedule'] },
				{ label: 'Start → end', value: ['21:00:00 → 21:00:12 · 12 s'] },
				{
					label: 'Outcome',
					value: [
						`Failed · ${String(priced.length - 1)} of ${String(priced.length)} priced · nothing saved for ${infosys.name}`
					]
				},
				{ label: 'Tried again', value: ['21:00:42, try 2 of 5 · run r-1253 · done'] },
				{ label: 'Cost', value: [usd('0.00'), ' · no model'] }
			],
			error: {
				title: 'What went wrong',
				text: `The feed for ${infosys.name} did not answer within 10 s.`,
				code: `error class: Timeout · job: price ingest · holding: ${infosys.name} · try 1 of 5`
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
						text: `A job failed: run r-1252 told ${admin} in the chat and by email.`
					},
					{
						at: '21:00:42',
						name: 'Second try',
						code: false,
						text: `Run r-1253 priced ${infosys.name}: ${String(priced.length)} of ${String(priced.length)}, in 3 s.`
					},
					{ at: '21:00:45', name: 'Closed', code: false, text: 'The alarm closed, 33 s after it rang.' }
				]
			},
			changed: { rows: [], none: 'No audit row. A price is a dated reading, not a change to the records.' }
		}
	};

	// ---------- the jobs, the prices and the spend ----------
	const tomorrow = dayLabel(addDays(today, 1));
	const chain = {
		name: 'Audit chain check',
		last: `Last: ${dayLabel(checks.last)} 03:00 · intact`,
		next: `Next: ${dayLabel(checks.next)} 03:00`
	};
	const views = { name: 'Nightly views', last: 'Last: Today 01:00 · 21 s', next: `Next: ${tomorrow} 01:00` };
	const checkIns = {
		name: 'Check-ins',
		last: `Last: Today 09:00 · ${String(cards.length)} cards`,
		next: `Next: ${tomorrow} 09:00`
	};
	const jobs = {
		now: [
			views,
			{
				name: 'Prices',
				last: `Last: Today 07:00 · ${String(priced.length)} of ${String(priced.length)} at the ${closeLabel} close`,
				next: 'Next: Today 21:00'
			},
			checkIns,
			chain
		],
		evening: [
			views,
			{
				name: 'Prices',
				last: `Last: Today 21:00 · ${String(priced.length)} of ${String(priced.length)} on the second try`,
				next: `Next: ${tomorrow} 07:00`
			},
			checkIns,
			chain
		]
	};
	const prices: LedgerPrice[] = priced.map((r) => ({
		name: r.name,
		where: r.account ?? '',
		when: r.kind === 'oeic' || r.kind === 'mutual_fund' ? `NAV of ${closeLabel}` : `Close of ${closeLabel}`,
		stale: false
	}));
	const used = Math.round(THIS_CYCLE.members.reduce((t, n) => t + n, THIS_CYCLE.jobs));
	const percent = (used / LIMITS.ceiling) * 100;
	const awsPercent = Math.round((THIS_CYCLE.aws.spent / LIMITS.awsCap) * 100);
	const spend: LedgerSpend = {
		used: usd(String(used), 0),
		ceiling: usd(String(LIMITS.ceiling), 0),
		percent,
		renews: `renews ${shortDay(renewalDates(LIMITS.renewalDay, today).next)}`,
		step: 'Step: Normal,',
		stepNote: ` under ${String(LIMITS.steps.heads)}%. Nothing is held back.`,
		aws: { used: gbp(String(THIS_CYCLE.aws.spent)), cap: gbp(String(LIMITS.awsCap)), percent: awsPercent }
	};

	return {
		today,
		clock: momentClock(today),
		checks,
		owner,
		members,
		records,
		preferences,
		rows,
		files,
		runsToday,
		runDetails,
		jobs,
		prices,
		spend
	};
}

function round2(n: number): number {
	return Math.round(n * 100) / 100;
}

/** "7.1% a year", from a rate held as a fraction. */
function ratePercent(rate: number): string {
	return `${String(Math.round(rate * 1000) / 10)}% a year`;
}

function capitalised(s: string): string {
	return `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
}

/** "10th", "20th", "1st": a day of the month as a schedule says it. */
function ordinalDay(n: number): string {
	const tens = n % 100;
	const ones = n % 10;
	const suffix = tens >= 11 && tens <= 13 ? 'th' : ones === 1 ? 'st' : ones === 2 ? 'nd' : ones === 3 ? 'rd' : 'th';
	return `${String(n)}${suffix}`;
}
